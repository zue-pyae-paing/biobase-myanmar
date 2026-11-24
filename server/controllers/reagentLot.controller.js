import reagentLotService from "../services/reagentLot.service.js";

const reagentLotController = {
  // GET /reagent-lots
  getAllReagentsLots: async (req, res, next) => {
    try {
      const query = req.validated?.query ?? req.query;
      const { limit, search, reagentId } = query;

      const lots = await reagentLotService.getAllReagentsLots({
        limit,
        search,
        reagentId,
      });

      return res.status(200).json({
        success: true,
        message: "Reagent lots retrieved successfully",
        data: lots,
      });
    } catch (error) {
      next(error);
    }
  },

  // GET /reagent-lots/:lotId
  getReagentLotById: async (req, res, next) => {
    try {
      const { lotId } = req.validated?.params ?? req.params;

      const lot = await reagentLotService.getReagentLotById(lotId);

      return res.status(200).json({
        success: true,
        message: "Reagent lot retrieved successfully",
        data: lot,
      });
    } catch (error) {
      next(error);
    }
  },
};

export default reagentLotController;