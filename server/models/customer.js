import mongoose from "mongoose";

const customerInstrumentSchema = new mongoose.Schema(
  {
    instrumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Instrument",
      required: true,
    },

    serialNo: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ["owned", "rental"],
      default: "owned",
    },

    installDate: {
      type: Date,
      default: null,
    },

    warrantyExpiresAt: {
      type: Date,
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { _id: true },
);


const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    contactPerson: {
      type: String,
      trim: true,
      required: true,
    },
    notes: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    instruments: {
      type: [customerInstrumentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

export const Customer = mongoose.model("Customer", customerSchema);
