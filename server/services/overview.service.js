import User from "../models/user.js";
import Reagents from "../models/reagent.js";
import QcReagent from "../models/qcReagent.js";
import { Customer } from "../models/customer.js";
import { Instrument } from "../models/instrument.js";
import { ServiceRecord } from "../models/serviceRecord.js";

const getOverview = async () => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    totalUsers,
    totalReagents,
    totalQcRecords,
    totalCustomers,
    totalInstruments,
    totalServiceRecords,
    usersThisMonth,
    reagentsThisMonth,
    customersThisMonth,
    instrumentsThisMonth,
    serviceRecordsThisMonth,
    serviceStatusBreakdown,
    byEngineer,
    byCustomer,
  ] = await Promise.all([
    User.countDocuments(),
    Reagents.countDocuments(),
    QcReagent.countDocuments(),
    Customer.countDocuments(),
    Instrument.countDocuments(),
    ServiceRecord.countDocuments(),

    User.countDocuments({ createdAt: { $gte: startOfMonth } }),
    Reagents.countDocuments({ createdAt: { $gte: startOfMonth } }),
    Customer.countDocuments({ createdAt: { $gte: startOfMonth } }),
    Instrument.countDocuments({ createdAt: { $gte: startOfMonth } }),
    ServiceRecord.countDocuments({ servicedAt: { $gte: startOfMonth } }),

    // ServiceRecord status အလိုက် စုစုပေါင်းအရေအတွက်
    ServiceRecord.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]),

    // Engineer အလိုက် service record analytics (overall + thisMonth + status breakdown)
    ServiceRecord.aggregate([
      { $unwind: { path: "$engineerIds", preserveNullAndEmptyArrays: false } },
      {
        $group: {
          _id: "$engineerIds",
          totalServices: { $sum: 1 },
          thisMonthServices: {
            $sum: {
              $cond: [{ $gte: ["$servicedAt", startOfMonth] }, 1, 0],
            },
          },
          completedCount: {
            $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
          },
          inProgressCount: {
            $sum: { $cond: [{ $eq: ["$status", "in_progress"] }, 1, 0] },
          },
          waitingSpareCount: {
            $sum: { $cond: [{ $eq: ["$status", "waiting-spare"] }, 1, 0] },
          },
          cancelledCount: {
            $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
          },
          lastServicedAt: { $max: "$servicedAt" },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "engineer",
        },
      },
      { $unwind: { path: "$engineer", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          engineerId: "$_id",
          engineerName: { $ifNull: ["$engineer.name", "Unknown Engineer"] },
          email: "$engineer.email",
          role: "$engineer.role",
          totalServices: 1,
          thisMonthServices: 1,
          completedCount: 1,
          inProgressCount: 1,
          waitingSpareCount: 1,
          cancelledCount: 1,
          lastServicedAt: 1,
        },
      },
      { $sort: { totalServices: -1, engineerName: 1 } },
    ]),

    // Customer အလိုက် service record + installed instruments analytics
    ServiceRecord.aggregate([
      {
        $group: {
          _id: "$customerId",
          totalServices: { $sum: 1 },
          thisMonthServices: {
            $sum: {
              $cond: [{ $gte: ["$servicedAt", startOfMonth] }, 1, 0],
            },
          },
          completedCount: {
            $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
          },
          waitingSpareCount: {
            $sum: { $cond: [{ $eq: ["$status", "waiting-spare"] }, 1, 0] },
          },
          lastServicedAt: { $max: "$servicedAt" },
        },
      },
      {
        $lookup: {
          from: "customers",
          localField: "_id",
          foreignField: "_id",
          as: "customer",
        },
      },
      { $unwind: { path: "$customer", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          customerId: "$_id",
          customerName: { $ifNull: ["$customer.name", "Unknown Customer"] },
          customerCode: "$customer.code",
          city: "$customer.city",
          instrumentCount: { $size: { $ifNull: ["$customer.instruments", []] } },
          totalServices: 1,
          thisMonthServices: 1,
          completedCount: 1,
          waitingSpareCount: 1,
          lastServicedAt: 1,
        },
      },
      { $sort: { totalServices: -1, customerName: 1 } },
    ]),
  ]);

  const statusMap = {
    "waiting-spare": 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
  };
  for (const row of serviceStatusBreakdown) {
    if (row._id && Object.prototype.hasOwnProperty.call(statusMap, row._id)) {
      statusMap[row._id] = row.count;
    }
  }

  return {
    period: {
      startOfMonth,
      asOf: now,
    },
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
    customers: {
      total: totalCustomers,
      thisMonth: customersThisMonth,
    },
    instruments: {
      total: totalInstruments,
      thisMonth: instrumentsThisMonth,
    },
    serviceRecords: {
      total: totalServiceRecords,
      thisMonth: serviceRecordsThisMonth,
      byStatus: statusMap,
    },
    analytics: {
      byEngineer,
      byCustomer,
    },
  };
};

export default getOverview;