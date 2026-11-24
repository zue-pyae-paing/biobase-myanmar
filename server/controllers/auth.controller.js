import authService from "../services/auth.service.js";

const authController = {
  register: (req, res, next) => {
    authService
      .register(req.body)
      .then((user) => {
        res.status(201).json({
          success: true,
          statusCode: 201,
          message: "User registered successfully",
          data: user,
        });
      })
      .catch((error) => {
        next(error);
      });
  },
  login: (req, res, next) => {
    authService
      .login(req.body)
      .then((data) => {
        res.json({
          success: true,
          statusCode: 200,
          message: "Login successful",
          data,
        });
      })
      .catch((error) => {
        next(error);
      });
  },
  me: async (req, res, next) => {
    try {
      const data = await authService.me(req.user.id);
      res.json({
        success: true,
        statusCode: 200,
        message: "User fetched successfully",
        data,
      });
    } catch (error) {
      next(error);
    }
  },
};

export default authController;
