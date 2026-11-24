import mongoose from "mongoose";

const reagentLotSchema = new mongoose.Schema(
  {
    reagentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reagent",
      required: true,
    },
    lotNumber: {
      type: String,
      required: true,
      trim: true,
    },
    assemblyDate: {
      type: Date,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [0, "Quantity cannot be negative"],
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", 
      required: true,
    },
  },
  { timestamps: true }, 
);
reagentLotSchema.index({
  reagentId: 1,
  createdAt: -1,
  _id: -1,
});
reagentLotSchema.index({
  reagentId: 1,
  expirationDate: 1,
});

const ReagentLot = mongoose.model("ReagentLot", reagentLotSchema);

export default ReagentLot;
