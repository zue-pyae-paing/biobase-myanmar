import reagentQCService from "../services/reagentQC.service.js";

const getUserId = (user) => {
  if (!user || typeof user !== "object") return null;
  const rawId = user.id ?? user._id ?? user.userId ?? user.sub ?? null;
  return rawId ? String(rawId) : null;
};

const reagentQCController = {
  // GET /reagent-qc?limit=10&cursor=...&search=...&reagentLotId=...
  getAllReagentQC: async (req, res, next) => {
    try {
      const { limit, cursor, search, reagentLotId } =
        req.validated?.query ?? req.query;

      const result = await reagentQCService.getAllReagentQC({
        limit,
        cursor,
        search,
        reagentLotId,
      });

      return res.status(200).json({
        success: true,
        message: "Reagent QC records retrieved successfully",
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },

  // GET /reagent-qc/:qcId
  getReagentQCById: async (req, res, next) => {
    try {
      const { qcId } = req.validated?.params ?? req.params;

      const result = await reagentQCService.getReagentQCById(qcId);

      return res.status(200).json({
        success: true,
        message: "Reagent QC record retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // POST /reagent-qc
  createReagentQC: async (req, res, next) => {
    try {
      const rawBody = req.validated?.body ?? req.body;
      const userId = getUserId(req.user);
console.log(rawBody,userId, 'this is request data')
      const qcData = {
        ...rawBody,
        createdBy: userId ?? rawBody.createdBy,
      };

      const result = await reagentQCService.createReagentQC(qcData);

      return res.status(201).json({
        success: true,
        message: "Reagent QC record created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // PATCH /reagent-qc/:qcId
  updateReagentQC: async (req, res, next) => {
    try {
      const { qcId } = req.validated?.params ?? req.params;
      const updateData = req.validated?.body ?? req.body;

      const result = await reagentQCService.updateReagentQC(qcId, updateData);

      return res.status(200).json({
        success: true,
        message: "Reagent QC record updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // DELETE /reagent-qc/:qcId
  deleteReagentQC: async (req, res, next) => {
    try {
      const { qcId } = req.validated?.params ?? req.params;

      const result = await reagentQCService.deleteReagentQC(qcId);

      return res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },
};

export default reagentQCController;