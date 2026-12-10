
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import createError from "http-errors";

import User from "../models/user.js";
import UserSession from "../models/userSession.js";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const BCRYPT_ROUNDS = 12;

const SESSION_HISTORY_RETENTION =
  7 * 24 * 60 * 60 * 1000;

const ALLOWED_ROLES = [
  "admin",
  "engineer",
  "user",
  "staff",
];

// --------------------------------------------------
// Helpers
// --------------------------------------------------

const parseLimit = (value) => {
  const limit = Number.parseInt(value, 10);

  if (!Number.isInteger(limit) || limit < 1) {
    return DEFAULT_LIMIT;
  }

  return Math.min(limit, MAX_LIMIT);
};

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validateUserId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError(400, "Invalid user ID");
  }
};

const getSafeUser = (user) => {
  const result = user.toObject
    ? user.toObject()
    : { ...user };

  delete result.password;
  delete result.__v;

  return result;
};

const encodeCursor = (user) =>
  Buffer.from(
    JSON.stringify({
      id: user._id.toString(),
      createdAt: user.createdAt.toISOString(),
    }),
  ).toString("base64url");

const decodeCursor = (cursor) => {
  if (!cursor) return null;

  try {
    const value = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );

    if (
      !mongoose.isValidObjectId(value.id) ||
      typeof value.createdAt !== "string" ||
      Number.isNaN(Date.parse(value.createdAt))
    ) {
      throw new Error("Invalid cursor");
    }

    return {
      id: new mongoose.Types.ObjectId(value.id),
      createdAt: new Date(value.createdAt),
    };
  } catch {
    throw createError(400, "Invalid pagination cursor");
  }
};

const revokeUserSessions = async (userId, reason) => {
  const now = new Date();

  await UserSession.updateMany(
    {
      userId,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: now,
        revokeReason: reason,
        cleanupAt: new Date(
          now.getTime() + SESSION_HISTORY_RETENTION,
        ),
      },
    },
  );
};

const ensureAnotherActiveAdminExists = async (userId) => {
  const adminCount = await User.countDocuments({
    role: "admin",
    isActive: true,
    _id: { $ne: userId },
  });

  if (adminCount === 0) {
    throw createError(
      400,
      "Cannot remove or deactivate the last active admin",
    );
  }
};

// --------------------------------------------------
// User Service
// --------------------------------------------------

const userService = {
  // ----------------------------------------------
  // Get All Users
  // ----------------------------------------------

  getAllUsers: async ({
    limit,
    cursor,
    search,
    role,
  } = {}) => {
    const pageLimit = parseLimit(limit);
    const cursorData = decodeCursor(cursor);

    const query = {};

    // Role filter

    if (role) {
      if (!ALLOWED_ROLES.includes(role)) {
        throw createError(400, "Invalid user role");
      }

      query.role = role;
    }

    // Search by name or email

    if (typeof search === "string" && search.trim()) {
      const keyword = escapeRegex(
        search.trim().slice(0, 100),
      );

      const regex = new RegExp(keyword, "i");

      query.$or = [
        { name: regex },
        { email: regex },
      ];
    }

    // Cursor pagination

    if (cursorData) {
      query.$and = [
        {
          $or: [
            {
              createdAt: {
                $lt: cursorData.createdAt,
              },
            },
            {
              createdAt: cursorData.createdAt,
              _id: {
                $lt: cursorData.id,
              },
            },
          ],
        },
      ];
    }

    const users = await User.find(query)
      .select("-password -__v")
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .limit(pageLimit + 1)
      .lean();

    const hasMore = users.length > pageLimit;

    const data = hasMore
      ? users.slice(0, pageLimit)
      : users;

    return {
      data,
      pagination: {
        limit: pageLimit,
        hasMore,
        nextCursor:
          hasMore && data.length
            ? encodeCursor(data[data.length - 1])
            : null,
      },
    };
  },

  // ----------------------------------------------
  // Get User By ID
  // ----------------------------------------------

  getUserById: async (userId) => {
    validateUserId(userId);

    const user = await User.findById(userId)
      .select("-password -__v")
      .lean();

    if (!user) {
      throw createError(404, "User not found");
    }

    return user;
  },

  // ----------------------------------------------
  // Create User
  // ----------------------------------------------

  createUser: async (userData) => {
    const {
      name,
      email,
      password,
      role = "staff",
    } = userData;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string"
    ) {
      throw createError(
        400,
        "Name, email and password are required",
      );
    }

    if (password.length < 8) {
      throw createError(
        400,
        "Password must be at least 8 characters",
      );
    }

    if (!ALLOWED_ROLES.includes(role)) {
      throw createError(400, "Invalid user role");
    }

    const normalizedEmail = email.trim().toLowerCase();

    try {
      const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password: await bcrypt.hash(
          password,
          BCRYPT_ROUNDS,
        ),
        role,
        isActive: true,
      });

      return getSafeUser(user);
    } catch (error) {
      if (error.code === 11000) {
        throw createError(
          409,
          "Email is already registered",
        );
      }

      throw error;
    }
  },

  // ----------------------------------------------
  // Assign Role
  // ----------------------------------------------

  assignRoleToUser: async (
    userId,
    role,
    currentAdminId,
  ) => {
    validateUserId(userId);

    if (!ALLOWED_ROLES.includes(role)) {
      throw createError(400, "Invalid user role");
    }

    if (String(userId) === String(currentAdminId)) {
      throw createError(
        400,
        "You cannot change your own role",
      );
    }

    const user = await User.findById(userId);

    if (!user) {
      throw createError(404, "User not found");
    }

    if (
      user.role === "admin" &&
      user.isActive &&
      role !== "admin"
    ) {
      await ensureAnotherActiveAdminExists(userId);
    }

    user.role = role;
    await user.save();

    // Role changes should invalidate the old session.
    // The user must login again to receive the new role.

    await revokeUserSessions(userId, "security");

    await User.updateOne(
      { _id: userId },
      {
        $set: {
          activeSessionId: null,
        },
        $inc: {
          tokenVersion: 1,
        },
      },
    );

    return getSafeUser(user);
  },

  // ----------------------------------------------
  // Update User
  // ----------------------------------------------

  updateUser: async (userId, updateData) => {
    validateUserId(userId);

    const allowedFields = [
      "name",
      "email",
      "isActive",
    ];

    const keys = Object.keys(updateData || {});

    if (!keys.length) {
      throw createError(
        400,
        "At least one field is required",
      );
    }

    const invalidFields = keys.filter(
      (key) => !allowedFields.includes(key),
    );

    if (invalidFields.length) {
      throw createError(
        400,
        `Fields cannot be updated here: ${invalidFields.join(", ")}`,
      );
    }

    const user = await User.findById(userId);

    if (!user) {
      throw createError(404, "User not found");
    }

    const safeData = {};

    if (updateData.name !== undefined) {
      if (
        typeof updateData.name !== "string" ||
        !updateData.name.trim()
      ) {
        throw createError(400, "Name is required");
      }

      safeData.name = updateData.name.trim();
    }

    if (updateData.email !== undefined) {
      if (
        typeof updateData.email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          updateData.email.trim(),
        )
      ) {
        throw createError(400, "Invalid email address");
      }

      safeData.email = updateData.email
        .trim()
        .toLowerCase();

      const existingUser = await User.exists({
        email: safeData.email,
        _id: { $ne: userId },
      });

      if (existingUser) {
        throw createError(
          409,
          "Email is already registered",
        );
      }
    }

    if (updateData.isActive !== undefined) {
      if (typeof updateData.isActive !== "boolean") {
        throw createError(
          400,
          "isActive must be a boolean",
        );
      }

      if (
        user.role === "admin" &&
        user.isActive &&
        updateData.isActive === false
      ) {
        await ensureAnotherActiveAdminExists(userId);
      }

      safeData.isActive = updateData.isActive;
    }

    try {
      const updatedUser = await User.findByIdAndUpdate(
        userId,
        {
          $set: safeData,
        },
        {
          returnDocument: "after",
          runValidators: true,
        },
      ).select("-password -__v");

      if (!updatedUser) {
        throw createError(404, "User not found");
      }

      // Deactivated users must lose all active sessions.

      if (
        safeData.isActive === false &&
        user.isActive
      ) {
        await revokeUserSessions(
          userId,
          "account_deactivated",
        );

        await User.updateOne(
          { _id: userId },
          {
            $set: {
              activeSessionId: null,
            },
            $inc: {
              tokenVersion: 1,
            },
          },
        );
      }

      return updatedUser;
    } catch (error) {
      if (error.code === 11000) {
        throw createError(
          409,
          "Email is already registered",
        );
      }

      throw error;
    }
  },

  // ----------------------------------------------
  // Delete User
  // ----------------------------------------------

  deleteUser: async (userId, currentAdminId) => {
    validateUserId(userId);

    if (String(userId) === String(currentAdminId)) {
      throw createError(
        400,
        "You cannot delete your own account",
      );
    }

    const user = await User.findById(userId);

    if (!user) {
      throw createError(404, "User not found");
    }

    if (user.role === "admin" && user.isActive) {
      await ensureAnotherActiveAdminExists(userId);
    }

    // Revoke sessions before deleting the user.

    await revokeUserSessions(
      userId,
      "account_deactivated",
    );

    await user.deleteOne();

    return {
      message: "User deleted successfully",
    };
  },

  // ----------------------------------------------
  // Update Current User Name
  // ----------------------------------------------

  updateCurrentUserName: async (
    currentUserId,
    updateData = {},
  ) => {
    validateUserId(currentUserId);

    if (
      typeof updateData.name !== "string" ||
      !updateData.name.trim()
    ) {
      throw createError(400, "Name is required");
    }

    const trimmedName = updateData.name.trim();

    if (
      trimmedName.length < 2 ||
      trimmedName.length > 80
    ) {
      throw createError(
        400,
        "Name must be between 2 and 80 characters",
      );
    }

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: currentUserId,
        isActive: true,
      },
      {
        $set: {
          name: trimmedName,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    ).select("-password -__v");

    if (!updatedUser) {
      throw createError(404, "User not found");
    }

    return updatedUser;
  },
};

export default userService;
