import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import createError from "http-errors";

import User from "../models/user.js";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const ALLOWED_ROLES = ["admin", "engineer", "user", "staff"];

const parseLimit = (value) => {
  const limit = Number.parseInt(value, 10);

  if (!Number.isInteger(limit) || limit < 1) {
    return DEFAULT_LIMIT;
  }

  return Math.min(limit, MAX_LIMIT);
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
    const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));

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

const validateUserId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError(400, "Invalid user ID");
  }
};

const userService = {
  // GET /users?limit=10&cursor=...&search=...
  getAllUsers: async ({ limit, cursor, search, role } = {}) => {
    const pageLimit = parseLimit(limit);
    const cursorData = decodeCursor(cursor);
    const query = {};

    // Filter by role
    const allowedRoles = ["admin", "engineer", "user", "staff"];

    if (role) {
      if (!allowedRoles.includes(role)) {
        throw createError(400, "Invalid user role");
      }

      query.role = role;
    }

    // Search by name or email
    if (typeof search === "string" && search.trim()) {
      const keyword = escapeRegex(search.trim().slice(0, 100));
      const regex = new RegExp(keyword, "i");

      query.$or = [{ name: regex }, { email: regex }];
    }

    // Cursor pagination
    if (cursorData) {
      query.$and = [
        {
          $or: [
            { createdAt: { $lt: cursorData.createdAt } },
            {
              createdAt: cursorData.createdAt,
              _id: { $lt: cursorData.id },
            },
          ],
        },
      ];
    }

    const users = await User.find(query)
      .select("-password -__v")
      .sort({ createdAt: -1, _id: -1 })
      .limit(pageLimit + 1)
      .lean();

    const hasMore = users.length > pageLimit;
    const data = hasMore ? users.slice(0, pageLimit) : users;

    return {
      data,
      pagination: {
        limit: pageLimit,
        hasMore,
        nextCursor:
          hasMore && data.length ? encodeCursor(data[data.length - 1]) : null,
      },
    };
  },

  // GET /users/:userId
  getUserById: async (userId) => {
    validateUserId(userId);

    const user = await User.findById(userId).select("-password -__v").lean();

    if (!user) {
      throw createError(404, "User not found");
    }

    return user;
  },

  // POST /users
  // Admin creates a user account.
  createUser: async (userData) => {
    const { name, email, password, role = "staff" } = userData;

    if (!name?.trim() || !email?.trim() || !password) {
      throw createError(400, "Name, email and password are required");
    }

    if (typeof password !== "string" || password.length < 8) {
      throw createError(400, "Password must be at least 8 characters");
    }

    if (!ALLOWED_ROLES.includes(role)) {
      throw createError(400, "Invalid user role");
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.exists({
      email: normalizedEmail,
    });

    if (existingUser) {
      throw createError(409, "Email is already registered");
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role,
      isActive: true,
    });

    // Never return the password hash.
    const result = user.toObject();
    delete result.password;
    delete result.__v;

    return result;
  },

  // PATCH /users/:userId/role
  assignRoleToUser: async (userId, role, currentAdminId) => {
    validateUserId(userId);

    if (!ALLOWED_ROLES.includes(role)) {
      throw createError(400, "Invalid user role");
    }

    // Prevent the admin from accidentally changing their own role.
    if (String(userId) === String(currentAdminId)) {
      throw createError(400, "You cannot change your own role");
    }

    const user = await User.findById(userId);

    if (!user) {
      throw createError(404, "User not found");
    }

    user.role = role;
    await user.save();

    const result = user.toObject();
    delete result.password;
    delete result.__v;

    return result;
  },

  // PATCH /users/:userId
  // Role changes must go through assignRoleToUser.
  updateUser: async (userId, updateData) => {
    validateUserId(userId);

    const allowedFields = ["name", "email", "isActive"];
    const keys = Object.keys(updateData || {});

    if (!keys.length) {
      throw createError(400, "At least one field is required");
    }

    const invalidFields = keys.filter((key) => !allowedFields.includes(key));

    if (invalidFields.length) {
      throw createError(
        400,
        `Fields cannot be updated here: ${invalidFields.join(", ")}`,
      );
    }

    const safeData = {};

    if (updateData.name !== undefined) {
      if (typeof updateData.name !== "string" || !updateData.name.trim()) {
        throw createError(400, "Name is required");
      }

      safeData.name = updateData.name.trim();
    }

    if (updateData.email !== undefined) {
      if (
        typeof updateData.email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updateData.email.trim())
      ) {
        throw createError(400, "Invalid email address");
      }

      safeData.email = updateData.email.trim().toLowerCase();

      const existingUser = await User.exists({
        email: safeData.email,
        _id: { $ne: userId },
      });

      if (existingUser) {
        throw createError(409, "Email is already registered");
      }
    }

    if (updateData.isActive !== undefined) {
      if (typeof updateData.isActive !== "boolean") {
        throw createError(400, "isActive must be a boolean");
      }

      safeData.isActive = updateData.isActive;
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: safeData },
      {
        new: true,
        runValidators: true,
      },
    ).select("-password -__v");

    if (!updatedUser) {
      throw createError(404, "User not found");
    }

    return updatedUser;
  },

  // DELETE /users/:userId
  deleteUser: async (userId, currentAdminId) => {
    validateUserId(userId);

    if (String(userId) === String(currentAdminId)) {
      throw createError(400, "You cannot delete your own account");
    }

    const user = await User.findById(userId);

    if (!user) {
      throw createError(404, "User not found");
    }

    // Do not remove the last admin account.
    if (user.role === "admin") {
      const adminCount = await User.countDocuments({
        role: "admin",
        isActive: true,
      });

      if (adminCount <= 1 && user.isActive) {
        throw createError(400, "Cannot delete the last active admin");
      }
    }

    await user.deleteOne();

    return {
      message: "User deleted successfully",
    };
  },
};

export default userService;
