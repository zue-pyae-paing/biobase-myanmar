
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import createError from "http-errors";

import User from "../models/user.js";
import UserSession from "../models/userSession.js";

const ACCESS_TOKEN_EXPIRES_IN = "15m";

const REFRESH_TOKEN_LIFETIME =
  30 * 24 * 60 * 60 * 1000;

const INACTIVITY_LIMIT =
  7 * 24 * 60 * 60 * 1000;

const SECURITY_AUDIT_RETENTION =
  24 * 60 * 60 * 1000;

const BCRYPT_ROUNDS = 12;
const REFRESH_TOKEN_HISTORY_LIMIT = 5;

// --------------------------------------------------
// Helpers
// --------------------------------------------------

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return secret;
};

const hashToken = (token) =>
  crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

const createRefreshToken = (sessionId) => {
  const secret = crypto.randomBytes(48).toString("hex");

  return `${sessionId}.${secret}`;
};

const createAccessToken = (user, sessionId) =>
  jwt.sign(
    {
      id: user._id.toString(),
      sid: sessionId,
      ver: user.tokenVersion ?? 0,
    },
    getJwtSecret(),
    {
      expiresIn: ACCESS_TOKEN_EXPIRES_IN,
      algorithm: "HS256",
    },
  );

const getSafeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const computeActiveCleanupDate = (now, expiresAt) => {
  const inactivityExpiry = new Date(
    now.getTime() + INACTIVITY_LIMIT,
  );

  return inactivityExpiry < expiresAt
    ? inactivityExpiry
    : expiresAt;
};

const getAuditCleanupDate = (now = new Date()) =>
  new Date(
    now.getTime() + SECURITY_AUDIT_RETENTION,
  );

const validateSessionUser = async (userId, sessionId) => {
  const user = await User.findById(userId);

  if (!user || !user.isActive) {
    throw createError(
      401,
      "Account is unavailable. Please login again.",
    );
  }

  if (user.activeSessionId !== sessionId) {
    throw createError(
      401,
      "Session is no longer active. Please login again.",
    );
  }

  return user;
};

// --------------------------------------------------
// Session Management
// --------------------------------------------------

const revokeSession = async (session, reason) => {
  if (!session || session.revokedAt) {
    return;
  }

  const now = new Date();

  const result = await UserSession.updateOne(
    {
      _id: session._id,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: now,
        revokeReason: reason,
        cleanupAt: getAuditCleanupDate(now),
      },
    },
  );

  if (result.modifiedCount > 0) {
    await User.updateOne(
      {
        _id: session.userId,
        activeSessionId: session.sessionId,
      },
      {
        $set: {
          activeSessionId: null,
        },
      },
    );
  }
};

const revokeAllSessions = async (
  userId,
  reason = "security",
) => {
  const now = new Date();

  // Invalidate access tokens immediately.

  await User.updateOne(
    {
      _id: userId,
    },
    {
      $set: {
        activeSessionId: null,
      },
      $inc: {
        tokenVersion: 1,
      },
    },
  );

  await UserSession.updateMany(
    {
      userId,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: now,
        revokeReason: reason,
        cleanupAt: getAuditCleanupDate(now),
      },
    },
  );
};

// --------------------------------------------------
// Auth Service
// --------------------------------------------------

const authService = {
  // ----------------------------------------------
  // Register
  // ----------------------------------------------

  register: async (userData) => {
    const { name, email, password } = userData;

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      throw createError(409, "User already exists.");
    }

    const hashedPassword = await bcrypt.hash(
      password,
      BCRYPT_ROUNDS,
    );

    try {
      const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
      });

      return getSafeUser(user);
    } catch (error) {
      if (error.code === 11000) {
        throw createError(409, "User already exists.");
      }

      throw error;
    }
  },

  // ----------------------------------------------
  // Login
  // ----------------------------------------------

  login: async (userData, deviceInfo = {}) => {
    const { email, password } = userData;

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password");

    if (!user) {
      throw createError(401, "Invalid credentials.");
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password,
    );

    if (!isMatch) {
      throw createError(401, "Invalid credentials.");
    }

    if (!user.isActive) {
      throw createError(403, "Your account is inactive.");
    }

    const sessionId = crypto.randomUUID();

    const refreshToken = createRefreshToken(sessionId);
    const refreshTokenHash = hashToken(refreshToken);

    const now = new Date();

    const expiresAt = new Date(
      now.getTime() + REFRESH_TOKEN_LIFETIME,
    );

    const cleanupAt = computeActiveCleanupDate(
      now,
      expiresAt,
    );

    let newSession;

    try {
      // Create new session.

      newSession = await UserSession.create({
        userId: user._id,
        sessionId,
        refreshTokenHash,
        usedRefreshTokenHashes: [],
        expiresAt,
        cleanupAt,
        lastActiveAt: now,
        deviceName: deviceInfo.deviceName
          ? String(deviceInfo.deviceName).slice(0, 100)
          : null,
        userAgent: deviceInfo.userAgent
          ? String(deviceInfo.userAgent).slice(0, 500)
          : null,
      });

      // Atomically switch active session.

      const updatedUser = await User.findOneAndUpdate(
        {
          _id: user._id,
          isActive: true,
        },
        {
          $set: {
            activeSessionId: sessionId,
          },
        },
        {
          returnDocument: "after",
        },
      );

      if (!updatedUser) {
        throw createError(
          403,
          "Your account is inactive.",
        );
      }

      // Revoke previous sessions but retain their audit history.

      await UserSession.updateMany(
        {
          userId: user._id,
          sessionId: { $ne: sessionId },
          revokedAt: null,
        },
        {
          $set: {
            revokedAt: now,
            revokeReason: "new_login",
            cleanupAt: getAuditCleanupDate(now),
          },
        },
      );

      const accessToken = createAccessToken(
        updatedUser,
        sessionId,
      );

      return {
        accessToken,
        refreshToken,
        user: getSafeUser(updatedUser),
      };
    } catch (error) {
      if (newSession) {
        await UserSession.deleteOne({
          _id: newSession._id,
          sessionId,
        }).catch((cleanupError) => {
          console.error(
            "Login session cleanup failed:",
            cleanupError.message,
          );
        });

        await User.updateOne(
          {
            _id: user._id,
            activeSessionId: sessionId,
          },
          {
            $set: {
              activeSessionId: null,
            },
          },
        ).catch((cleanupError) => {
          console.error(
            "Login user cleanup failed:",
            cleanupError.message,
          );
        });
      }

      throw error;
    }
  },

  // ----------------------------------------------
  // Refresh Token
  // ----------------------------------------------

  refresh: async (providedRefreshToken) => {
    if (
      typeof providedRefreshToken !== "string" ||
      !providedRefreshToken.includes(".")
    ) {
      throw createError(401, "Invalid refresh token.");
    }

    const separatorIndex = providedRefreshToken.indexOf(".");

    const sessionId = providedRefreshToken.slice(
      0,
      separatorIndex,
    );

    if (!/^[0-9a-f-]{36}$/i.test(sessionId)) {
      throw createError(401, "Invalid refresh token.");
    }

    const currentHash = hashToken(providedRefreshToken);

    const session = await UserSession.findOne({
      sessionId,
    }).select(
      "+refreshTokenHash +usedRefreshTokenHashes",
    );

    if (!session) {
      throw createError(401, "Invalid refresh token.");
    }

    if (session.revokedAt) {
      throw createError(
        401,
        "Session has been revoked. Please login again.",
      );
    }

    const now = new Date();

    const inactivityCutoff = new Date(
      now.getTime() - INACTIVITY_LIMIT,
    );

    // Absolute expiration.

    if (session.expiresAt <= now) {
      await revokeSession(session, "expired");

      throw createError(
        401,
        "Refresh token expired. Please login again.",
      );
    }

    // Inactivity expiration.

    if (session.lastActiveAt <= inactivityCutoff) {
      await revokeSession(session, "inactive");

      throw createError(
        401,
        "Session expired due to inactivity. Please login again.",
      );
    }

    const user = await validateSessionUser(
      session.userId,
      sessionId,
    );

    // Detect reuse of a recently rotated token.

    if (
      session.usedRefreshTokenHashes?.includes(currentHash)
    ) {
      await revokeSession(session, "token_reuse");

      throw createError(
        401,
        "Refresh token reuse detected. Please login again.",
      );
    }

    // Reject unknown tokens.

    if (session.refreshTokenHash !== currentHash) {
      throw createError(
        401,
        "Refresh token is invalid or has already been used.",
      );
    }

    const newRefreshToken = createRefreshToken(sessionId);

    const newRefreshTokenHash = hashToken(
      newRefreshToken,
    );

    const nextCleanupAt = computeActiveCleanupDate(
      now,
      session.expiresAt,
    );

    // Atomic rotation.

    const rotatedSession = await UserSession.findOneAndUpdate(
      {
        _id: session._id,
        sessionId,
        refreshTokenHash: currentHash,
        revokedAt: null,
        expiresAt: { $gt: now },
        lastActiveAt: { $gt: inactivityCutoff },
      },
      {
        $set: {
          refreshTokenHash: newRefreshTokenHash,
          lastActiveAt: now,
          cleanupAt: nextCleanupAt,
        },
        $push: {
          usedRefreshTokenHashes: {
            $each: [currentHash],
            $slice: -REFRESH_TOKEN_HISTORY_LIMIT,
          },
        },
      },
      {
        returnDocument: "after",
      },
    );

    if (!rotatedSession) {
      const latestSession = await UserSession.findById(
        session._id,
      ).select(
        "+refreshTokenHash +usedRefreshTokenHashes",
      );

      if (
        latestSession &&
        !latestSession.revokedAt &&
        latestSession.usedRefreshTokenHashes?.includes(
          currentHash,
        )
      ) {
        await revokeSession(
          latestSession,
          "token_reuse",
        );
      }

      throw createError(
        401,
        "Refresh token is invalid or has already been used.",
      );
    }

    const accessToken = createAccessToken(
      user,
      sessionId,
    );

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user: getSafeUser(user),
    };
  },

  // ----------------------------------------------
  // Get Current User
  // ----------------------------------------------

  me: async (userId, sessionId) => {
    const user = await validateSessionUser(
      userId,
      sessionId,
    );

    return {
      user: getSafeUser(user),
    };
  },

  // ----------------------------------------------
  // Logout
  // ----------------------------------------------

  logout: async (userId, sessionId) => {
    const session = await UserSession.findOne({
      userId,
      sessionId,
    });

    if (session && !session.revokedAt) {
      await revokeSession(session, "logout");
    }

    return {
      success: true,
    };
  },

  // ----------------------------------------------
  // Revoke All Sessions
  // ----------------------------------------------

  revokeAllSessions: async (userId) => {
    await revokeAllSessions(userId, "security");

    return {
      success: true,
    };
  },

  // ----------------------------------------------
  // Change Password
  // ----------------------------------------------

  changePassword: async (
    userId,
    currentPassword,
    newPassword,
  ) => {
    const user = await User.findById(userId).select(
      "+password",
    );

    if (!user) {
      throw createError(404, "User not found.");
    }

    const isMatch = await bcrypt.compare(
      currentPassword,
      user.password,
    );

    if (!isMatch) {
      throw createError(
        400,
        "Current password is incorrect.",
      );
    }

    if (currentPassword === newPassword) {
      throw createError(
        400,
        "New password must be different from current password.",
      );
    }

    const hashedPassword = await bcrypt.hash(
      newPassword,
      BCRYPT_ROUNDS,
    );

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        password: user.password,
      },
      {
        $set: {
          password: hashedPassword,
          activeSessionId: null,
        },
        $inc: {
          tokenVersion: 1,
        },
      },
      {
        returnDocument: "after",
      },
    );

    if (!updatedUser) {
      throw createError(
        409,
        "Password was changed by another request. Please try again.",
      );
    }

    await UserSession.updateMany(
      {
        userId,
        revokedAt: null,
      },
      {
        $set: {
          revokedAt: new Date(),
          revokeReason: "password_changed",
          cleanupAt: getAuditCleanupDate(),
        },
      },
    );

    return {
      success: true,
    };
  },
};

export default authService;
