import authService from "../services/auth.service.js";

const getUserId = (req) => req.user?.id || req.user?._id;
const getSessionId = (req) => req.user?.sessionId || req.user?.sid;

const authController = {
  register: async (req, res, next) => {
    try {
      const user = await authService.register(req.body);

      return res.status(201).json({
        success: true,
        statusCode: 201,
        message: "User registered successfully.",
        data: user,
      });
    } catch (error) {
      next(error);
    }
  },

  login: async (req, res, next) => {
    try {
      const data = await authService.login(req.body, {
        deviceName: req.body.deviceName,
        userAgent: req.headers["user-agent"],
      });

      return res.status(200).json({
        success: true,
        statusCode: 200,
        message: "Login successful.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  refresh: async (req, res, next) => {
    try {
      const data = await authService.refresh(req.body.refreshToken);

      return res.status(200).json({
        success: true,
        statusCode: 200,
        message: "Token refreshed successfully.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  me: async (req, res, next) => {
    try {
      const data = await authService.me(
        getUserId(req),
        getSessionId(req),
      );

      return res.status(200).json({
        success: true,
        statusCode: 200,
        message: "User fetched successfully.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  logout: async (req, res, next) => {
    try {
      await authService.logout(
        getUserId(req),
        getSessionId(req),
      );

      return res.status(200).json({
        success: true,
        statusCode: 200,
        message: "Logout successful.",
      });
    } catch (error) {
      next(error);
    }
  },

  changePassword: async (req, res, next) => {
    try {
      await authService.changePassword(
        getUserId(req),
        req.body.currentPassword,
        req.body.newPassword,
      );

      return res.status(200).json({
        success: true,
        statusCode: 200,
        message: "Password changed successfully. Please login again.",
      });
    } catch (error) {
      next(error);
    }
  },
};

export default authController;