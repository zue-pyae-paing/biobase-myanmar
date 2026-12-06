import mongoose from "mongoose";

const todoItemSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const meetingRecordSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    notes: { type: String, default: "", trim: true },
    meetingDate: { type: Date, required: true, index: true },
    todos: { type: [todoItemSchema], default: [] },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
  },
  { timestamps: true }
);

meetingRecordSchema.index({ title: "text", notes: "text", "todos.text": "text" });

export const MeetingRecord = mongoose.model("MeetingRecord", meetingRecordSchema);