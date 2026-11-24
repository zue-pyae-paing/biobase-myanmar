import getOverview from "../services/overview.service.js";

const getOverviewController = async (req, res, next) => {
  try {
    const result = await getOverview();
    console.log(result, "this is result");
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export default getOverviewController;
