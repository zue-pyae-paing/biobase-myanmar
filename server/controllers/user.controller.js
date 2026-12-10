
import userService from "../services/user.service.js";

const userController = {
  // GET /users?limit=10&cursor=...&search=...
  getAllUsers: async (req, res, next) => {
    try {
      const { limit, cursor, search, role } = req.query;

      const result = await userService.getAllUsers({
        limit,
        cursor,
        search,
        role,
      });

      return res.status(200).json({
        success: true,
        message: "Users retrieved successfully",
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },

  // GET /users/:userId
  getUserById: async (req, res, next) => {
    try {
      const { userId } = req.params;

      const result = await userService.getUserById(userId);

      return res.status(200).json({
        success: true,
        message: "User retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // PATCH /users/:userId/role
  assignRoleToUser: async (req, res, next) => {
    try {
      const { userId } = req.params;
      const { role } = req.validated?.body ?? req.body;
    
      // auth middleware must set req.user
      const currentAdminId = req.user?._id ?? req.user?.id;

      if (!currentAdminId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

      const result = await userService.assignRoleToUser(
        userId,
        role,
        currentAdminId
      );

      return res.status(200).json({
        success: true,
        message: "User role updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // PATCH /users/:userId
  updateUser: async (req, res, next) => {
    try {
      const { userId } = req.params;
      const updateData = req.validated?.body ?? req.body;

      const result = await userService.updateUser(
        userId,
        updateData
      );

      return res.status(200).json({
        success: true,
        message: "User updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // DELETE /users/:userId
  deleteUser: async (req, res, next) => {
    try {
      const { userId } = req.params;
      const currentAdminId = req.user?._id ?? req.user?.id;

      if (!currentAdminId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

      const result = await userService.deleteUser(
        userId,
        currentAdminId
      );

      return res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },
  // GET /users/me
  getCurrentUser: async (req, res, next) => {
    try {
      const currentUserId = req.user?._id ?? req.user?.id;

      const result = await userService.getUserById(currentUserId);

      return res.status(200).json({
        success: true,
        message: "Current user retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },// PATCH /users/me
  updateCurrentUserName: async (req, res, next) => {
    try {
      const currentUserId = req.user?._id ?? req.user?.id;

      if (!currentUserId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

      const updateData = req.validated?.body ?? req.body;
      const result = await userService.updateCurrentUserName(
        currentUserId,
        updateData,
      );

      return res.status(200).json({
        success: true,
        message: "Name updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },
};

export default userController;
