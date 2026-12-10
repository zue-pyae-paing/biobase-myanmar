import mongoose from "mongoose";

const userSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    sessionId: {
      type: String,
      required: true,
      unique: true,
    },

    refreshTokenHash: {
      type: String,
      required: true,
      select: false,
    },

    // နောက်ဆုံး rotate လုပ်ခဲ့တဲ့ token hash 1 ခုသာ သိမ်းထားမည်
    usedRefreshTokenHashes: {
      type: [String],
      default: [],
      select: false,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    cleanupAt: {
      type: Date,
      required: true,
    },

    lastActiveAt: {
      type: Date,
      required: true,
      default: Date.now,
    },

    revokedAt: {
      type: Date,
      default: null,
    },

    revokeReason: {
      type: String,
      enum: ["token_reuse", "admin_revoked", "security"],
      default: null,
    },

    deviceName: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },

    userAgent: {
      type: String,
      default: null,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  },
);

userSessionSchema.index({ userId: 1, createdAt: -1 });
userSessionSchema.index({ userId: 1, revokedAt: 1 });
userSessionSchema.index({ cleanupAt: 1 }, { expireAfterSeconds: 0 });

const UserSession = mongoose.model("UserSession", userSessionSchema);

export default UserSession;