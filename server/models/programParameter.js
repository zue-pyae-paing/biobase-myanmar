import mongoose from "mongoose";

const programParameterSchema = new mongoose.Schema(
  {
    lotNumberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ReagentLot",
      required: true,
    },
    method: {
      type: String,
      required: true,
      trim: true,
    },
    priWave: {
      type: String,
      required: true,
      trim: true,
    },
    senWave: {
      type: String,
      trim: true,
      default: "",
    },
    startPoint: {
      type: Number,
      required: true,
    },
    endPoint: {
      type: Number,
      required: true,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
    },
    sampleVolume: {
      type: Number,
      required: true,
    },
    r1Vol: {
      type: Number,
      required: true,
    },
    r2Vol: {
      type: Number,
      default: 0,
    },
    zeroSetting: {
      type: String,
      required: true,
      trim: true,
    },
    temperature: {
      type: Number,
      required: true,
    },
  },
  { timestamps: true },
);

programParameterSchema.index({
  createdAt: -1,
  _id: -1,
});

const ProgramParameter = mongoose.model(
  "ProgramParameter",
  programParameterSchema,
);

export default ProgramParameter;