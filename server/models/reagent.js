import mongoose from "mongoose";

const reagentSchema = new mongoose.Schema(
  {
    reagentName: {
      type: String,
      required: true,
      trim: true,
    },
    shortName: {
      type: String,
      required: true,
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

const Reagent = mongoose.model("Reagent", reagentSchema);

export default Reagent;
