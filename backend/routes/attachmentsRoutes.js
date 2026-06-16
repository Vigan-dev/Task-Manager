import express from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs/promises";
import Attachment from "../models/Attachment.js";
import { addHistoryItem } from "../services/historyService.js";
import { createId } from "../services/idService.js";

const router = express.Router();
const uploadDirectory = path.join(process.cwd(), "backend", "uploads");
const storage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    await fs.mkdir(uploadDirectory, { recursive: true });
    cb(null, uploadDirectory);
  },
  filename: (_req, file, cb) => {
    const timestamp = Date.now();
    cb(null, `${timestamp}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
});

router.get("/", async (req, res, next) => {
  try {
    const query = {};
    if (typeof req.query.taskId === "string") {
      query.taskId = req.query.taskId;
    }

    const attachments = await Attachment.find(query).sort({ createdAt: -1 }).lean();
    res.json(attachments);
  } catch (error) {
    next(error);
  }
});

router.post("/upload", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "File upload failed." });
    }

    const { taskId, userName, category } = req.body;
    if (!taskId || !userName) {
      return res.status(400).json({ message: "taskId and userName are required." });
    }

    const url = `/uploads/${req.file.filename}`;
    const attachment = await Attachment.create({
      id: createId(),
      taskId: String(taskId),
      uploadedBy: typeof userName === "string" ? userName : "unknown",
      filename: req.file.originalname,
      mimeType: req.file.mimetype,
      url,
      category: ["screenshot", "pdf", "document"].includes(category)
        ? category
        : "other",
      size: req.file.size,
      createdAt: new Date().toISOString(),
    });

    await addHistoryItem({
      entityType: "attachment",
      entityId: attachment.id,
      action: "uploaded",
      message: `${attachment.uploadedBy} uploaded ${attachment.filename} to task ${attachment.taskId}.`,
      before: null,
      after: attachment,
    });

    const io = req.app.get("io");
    io?.emit("attachment.created", attachment);

    res.status(201).json(attachment);
  } catch (error) {
    next(error);
  }
});

export default router;
