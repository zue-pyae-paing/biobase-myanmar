import mongoose from "mongoose";

const reagentQCRecordSchema = new mongoose.Schema(
  {
    reagentLotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ReagentLot",
      required: true,
    },
    qcDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    qcValue: {
      type: Number,
      required: true,
      default: 0,
    },
    qcResult: {
      type: Number,
      required: true,
      default: 0,
    },
    knownSampleValue: {
      type: String, 
      required: true,
      trim: true,
    },
    knownSampleResult: {
      type: Number,
      required: true,
      default: 0,
    },
    precision: [
      {
        type: Number,
      },
    ],
    remarks: {
      type: String,
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },

  { timestamps: true },
);

const ReagentQCRecord = mongoose.model(
  "ReagentQCRecord",
  reagentQCRecordSchema,
);

export default ReagentQCRecord;
