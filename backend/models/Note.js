import mongoose from "mongoose";

const noteSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  taskId: { type: String },
  text: { type: String, required: true },
  description: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

export default mongoose.model("Note", noteSchema);
