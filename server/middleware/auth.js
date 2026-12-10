
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import User from "../models/user.js";
import UserSession from "../models/userSession.js";

const INACTIVITY_LIMIT =
  7 * 24 * 60 * 60 * 1000;

const SESSION_HISTORY_RETENTION =
  7 * 24 * 60 * 60 * 1000;

// --------------------------------------------------
// Helpers
// --------------------------------------------------

const unauthorized = (res, message, code) => {
  return res.status(401).json({
    success: false,
    message,
    code,
  });
};

const getCleanupDate = (date = new Date()) => {
  return new Date(
    date.getTime() + SESSION_HISTORY_RETENTION,
  );
};

// --------------------------------------------------
// Revoke Session
// --------------------------------------------------

const revokeSession = async (
  session,
  userId,
  sessionId,
  reason,
) => {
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
        cleanupAt: getCleanupDate(now),
      },
    },
  );

  if (result.modifiedCount > 0) {
    await User.updateOne(
      {
        _id: userId,
        activeSessionId: sessionId,
      },
      {
        $set: {
          activeSessionId: null,
        },
      },
    );
  }

  return result.modifiedCount > 0;
};

// --------------------------------------------------
// Authentication Middleware
// --------------------------------------------------

const authMiddleware = async (req, res, next) => {
  try {
    // 1. Authorization header

    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      return unauthorized(
        res,
        "Access token is required.",
        "UNAUTHORIZED",
      );
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
      return unauthorized(
        res,
        "Access token is required.",
        "UNAUTHORIZED",
      );
    }

    // 2. JWT secret

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET is not configured.");
    }

    // 3. Verify access token

    let decoded;

    try {
      decoded = jwt.verify(token, secret, {
        algorithms: ["HS256"],
      });
    } catch (error) {
      if (error.name === "TokenExpiredError") {
        return unauthorized(
          res,
          "Access token expired.",
          "ACCESS_TOKEN_EXPIRED",
        );
      }

      if (
        error.name === "JsonWebTokenError" ||
        error.name === "NotBeforeError"
      ) {
        return unauthorized(
          res,
          "Invalid access token.",
          "INVALID_TOKEN",
        );
      }

      throw error;
    }

    // 4. Validate JWT payload

    if (
      !decoded ||
      typeof decoded !== "object" ||
      typeof decoded.id !== "string" ||
      !mongoose.isValidObjectId(decoded.id) ||
      typeof decoded.sid !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(decoded.sid) ||
      typeof decoded.ver !== "number" ||
      !Number.isSafeInteger(decoded.ver) ||
      decoded.ver < 0 ||
      typeof decoded.exp !== "number"
    ) {
      return unauthorized(
        res,
        "Invalid access token payload.",
        "INVALID_TOKEN",
      );
    }

    // 5. Find user

    const user = await User.findById(decoded.id).select(
      "_id name email role isActive tokenVersion activeSessionId",
    );

    if (!user) {
      return unauthorized(
        res,
        "User account was not found.",
        "USER_NOT_FOUND",
      );
    }

    // 6. Check account status

    if (!user.isActive) {
      return unauthorized(
        res,
        "Your account is inactive.",
        "ACCOUNT_INACTIVE",
      );
    }

    // 7. Validate active session ID

    if (user.activeSessionId !== decoded.sid) {
      return unauthorized(
        res,
        "Session is no longer active. Please login again.",
        "SESSION_EXPIRED",
      );
    }

    // 8. Validate token version

    if ((user.tokenVersion ?? 0) !== decoded.ver) {
      return unauthorized(
        res,
        "Access token is no longer valid. Please login again.",
        "TOKEN_VERSION_MISMATCH",
      );
    }

    // 9. Find UserSession

    const now = new Date();

    const inactivityCutoff = new Date(
      now.getTime() - INACTIVITY_LIMIT,
    );

    const session = await UserSession.findOne({
      userId: user._id,
      sessionId: decoded.sid,
    }).select(
      "_id userId sessionId revokedAt expiresAt lastActiveAt",
    );

    if (!session) {
      return unauthorized(
        res,
        "Login session was not found. Please login again.",
        "SESSION_NOT_FOUND",
      );
    }

    // 10. Check revoked session

    if (session.revokedAt) {
      return unauthorized(
        res,
        "Session has been revoked. Please login again.",
        "SESSION_REVOKED",
      );
    }

    // 11. Check refresh token/session expiration

    if (session.expiresAt <= now) {
      await revokeSession(
        session,
        user._id,
        decoded.sid,
        "expired",
      );

      return unauthorized(
        res,
        "Session has expired. Please login again.",
        "SESSION_EXPIRED",
      );
    }

    // 12. Check inactivity expiration

    if (session.lastActiveAt <= inactivityCutoff) {
      await revokeSession(
        session,
        user._id,
        decoded.sid,
        "inactive",
      );

      return unauthorized(
        res,
        "Session expired due to inactivity. Please login again.",
        "SESSION_INACTIVE",
      );
    }

    // 13. Update last active time
    // Atomic condition prevents updating revoked or expired sessions.

    const activityResult = await UserSession.updateOne(
      {
        _id: session._id,
        userId: user._id,
        sessionId: decoded.sid,
        revokedAt: null,
        expiresAt: { $gt: now },
        lastActiveAt: { $gt: inactivityCutoff },
      },
      {
        $set: {
          lastActiveAt: now,
        },
      },
    );

    if (activityResult.modifiedCount === 0) {
      return unauthorized(
        res,
        "Session is no longer active. Please login again.",
        "SESSION_EXPIRED",
      );
    }

    // 14. Attach authenticated user

    req.user = {
      id: user._id.toString(),
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      sessionId: decoded.sid,
      tokenVersion: user.tokenVersion ?? 0,
    };

    return next();
  } catch (error) {
    console.error(
      "[AUTH MIDDLEWARE ERROR]",
      error,
    );

    return next(error);
  }
};

export default authMiddleware;
