import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  taskId: { type: String, required: true },
  uploadedBy: { type: String, required: false },
  filename: { type: String, required: true },
  mimeType: { type: String, required: true },
  url: { type: String, required: true },
  category: {
    type: String,
    enum: ["screenshot", "pdf", "document", "other"],
    default: "other",
  },
  size: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Attachment", attachmentSchema);
