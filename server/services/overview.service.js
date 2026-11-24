
import User from "../models/user.js";
import Reagents from "../models/reagent.js";
import QcReagent from "../models/qcReagent.js";

const getOverview = async () => {
  const now = new Date();

  const startOfMonth = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  );

  const [
    totalUsers,
    totalReagents,
    totalQcRecords,
    usersThisMonth,
    reagentsThisMonth,
  ] = await Promise.all([
    User.countDocuments(),

    Reagents.countDocuments(),

    QcReagent.countDocuments(),

    User.countDocuments({
      createdAt: { $gte: startOfMonth },
    }),

    Reagents.countDocuments({
      createdAt: { $gte: startOfMonth },
    }),
  ]);

  return {
    users: {
      total: totalUsers,
      thisMonth: usersThisMonth,
    },
    reagents: {
      total: totalReagents,
      thisMonth: reagentsThisMonth,
    },
    qcRecords: {
      total: totalQcRecords,
    },
  };
};

export default getOverview;
