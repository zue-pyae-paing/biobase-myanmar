import reagentService from "../services/reagent.service.js";

const reagentController = {
  getAllReagents: async (req, res, next) => {
    try {
      const { limit, cursor, search } = req.query;

      const result = await reagentService.getAllReagents(limit, cursor, search);

      return res.status(200).json({
        success: true,
        statusCode: 200,
        message: "Reagents retrieved successfully",

        ...result,
      });
    } catch (error) {
      next(error);
    }
  },

  getReagentById: async (req, res, next) => {
    try {
      const { reagentId } = req.params;
      const { limit, cursor, search } = req.query;

      const result = await reagentService.getReagentById(
        reagentId,
        limit,
        cursor,
        search,
      );

      return res.status(200).json({
        success: true,
        statusCode: 200,
        message: "Reagent retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  createReagent: async (req, res, next) => {
  try {
    const result = await reagentService.createReagent(
      req.body,
      req.user.id,
    );

    return res.status(201).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
},

  createReagentLot: async (req, res, next) => {
    try {
      const { reagentId } = req.validated.params;
      const lotData = req.validated.body;

     console.log("Creating reagent lot with data:", lotData, "for reagentId:", reagentId);
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

      const result = await reagentService.createReagentLot(reagentId, {
        ...lotData,
        userId,
      });

      return res.status(201).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },

  updateReagent: async (req, res, next) => {
    try {
      const { reagentId } = req.params;

      // TODO: updateReagentSchema ချိတ်ရန်။
      const result = await reagentService.updateReagent(reagentId, req.body);

      return res.status(200).json({
        success: true,
        message: "Reagent updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  updateReagentLot: async (req, res, next) => {
    try {
      const { lotId } = req.validated.params;
      const updateData = req.validated.body;

      const result = await reagentService.updateReagentLot(lotId, updateData);

      return res.status(200).json({
        success: true,
        message: "Reagent lot updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  deleteReagent: async (req, res, next) => {
    try {
      const { reagentId } = req.params;

      const result = await reagentService.deleteReagent(reagentId);

      return res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },

  deleteReagentLot: async (req, res, next) => {
    try {
      const { lotId } = req.validated.params;

      const result = await reagentService.deleteReagentLotById(lotId);

      return res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },
};

export default reagentController;
