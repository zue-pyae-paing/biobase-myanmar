import { programParameterService } from "../services/programParameter.service.js";
import {
  createProgramParameterSchema,
  updateProgramParameterSchema,
  listProgramParametersQuerySchema,
} from "../validations/programParameter.validation.js";

const handleError = (res, error) => {
  if (error?.name === "ZodError") {
    return res.status(400).json({
      success: false,
      message: error.issues?.[0]?.message || "Validation failed",
      errors: error.issues,
    });
  }

  const statusCode = error?.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message: error?.message || "Internal server error",
  });
};

const programParameterController = {
  create: async (req, res) => {
    try {
      const parsed = createProgramParameterSchema.parse(req.body);
      const data = await programParameterService.createProgramParameter(parsed);

      return res.status(201).json({
        success: true,
        message: "Program parameter created successfully",
        data,
      });
    } catch (error) {
      return handleError(res, error);
    }
  },

  getAll: async (req, res) => {
    try {
      const query = listProgramParametersQuerySchema.parse(req.query);
      const result = await programParameterService.getProgramParameters(query);

      return res.status(200).json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error) {
      return handleError(res, error);
    }
  },

  getById: async (req, res) => {
    try {
      const data = await programParameterService.getProgramParameterById(
        req.params.id,
      );
      console.log(data, "getById");
      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      return handleError(res, error);
    }
  },

  getByLotId: async (req, res) => {
    try {
      const data = await programParameterService.getProgramParameterByLotId(
        req.params.lotNumberId,
      );
      console.log(data, "getByLotId");
      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      return handleError(res, error);
    }
  },

  update: async (req, res) => {
    try {
      const parsed = updateProgramParameterSchema.parse(req.body);
      const data = await programParameterService.updateProgramParameter(
        req.params.id,
        parsed,
      );

      return res.status(200).json({
        success: true,
        message: "Program parameter updated successfully",
        data,
      });
    } catch (error) {
      return handleError(res, error);
    }
  },

  remove: async (req, res) => {
    try {
      await programParameterService.deleteProgramParameter(req.params.id);

      return res.status(200).json({
        success: true,
        message: "Program parameter deleted successfully",
      });
    } catch (error) {
      return handleError(res, error);
    }
  },
};

export default programParameterController;
