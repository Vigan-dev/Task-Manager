import mongoose from "mongoose";

const taskSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  text: { type: String, required: true },
  description: { type: String, default: "" },
  assignee: { type: String, default: "" },
  status: {
    type: String,
    enum: [
      "assigned",
      "processRequested",
      "inProcess",
      "completionRequested",
      "completed",
    ],
    default: "assigned",
  },
  priority: { type: String, default: "medium" },
  createdAt: { type: Date, default: Date.now },
  startedAt: { type: Date },
  completedAt: { type: Date },
  dueDate: { type: Date },
  lastUpdatedAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

export default mongoose.model("Task", taskSchema);
