import mongoose from "mongoose";

const partReplacedSchema = new mongoose.Schema(
  {
    partName: {
      type: String,
      required: true,
      trim: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },

    note: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    _id: true,
  },
);

const serviceRecordSchema = new mongoose.Schema(
  {
    serviceCode: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      index: true,
    },

    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },

    instrumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Instrument",
      required: true,
      index: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    engineerIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    serviceType: {
      type: String,
      enum: [
        "installation",
        "maintenance",
        "onlineRemote",
        "other-error",
      ],
      required: true,
      default: "maintenance",
    },

    status: {
      type: String,
      enum: [
        "waiting-spare",
        "in_progress",
        "completed",
        "cancelled",
      ],
      required: true,
      default: "in_progress",
      index: true,
    },

    startTime: {
      type: Date,
      required: true,
    },

    endTime: {
      type: Date,
      default: null,
    },

    complain: {
      type: String,
      required: true,
      trim: true,
    },

    actionTaken: {
      type: String,
      required: true,
      trim: true,
    },

    recommendation: {
      type: String,
      trim: true,
      default: "",
    },

    partsReplaced: {
      type: [partReplacedSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

serviceRecordSchema.index({
  instrumentId: 1,
  startTime: -1,
});

serviceRecordSchema.index({
  customerId: 1,
  startTime: -1,
});

serviceRecordSchema.index({
  status: 1,
  _id: -1,
});

export const ServiceRecord = mongoose.model(
  "ServiceRecord",
  serviceRecordSchema,
);