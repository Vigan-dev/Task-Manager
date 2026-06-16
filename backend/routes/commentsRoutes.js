import express from "express";
import Comment from "../models/Comment.js";
import { addHistoryItem } from "../services/historyService.js";
import { createId } from "../services/idService.js";
import { validateRequired } from "../services/validationService.js";

const router = express.Router();

const getCommentText = (comment) => {
  return typeof comment.text === "string" && comment.text.trim()
    ? comment.text.trim()
    : "No comment text";
};

const getCommentHistoryMessage = (action, comment) => {
  if (action === "created") {
    return `${comment.userName} commented on task "${comment.taskId}".`;
  }

  return `${comment.userName} updated a comment.`;
};

router.get("/", async (req, res, next) => {
  try {
    const query = {};
    if (typeof req.query.taskId === "string") {
      query.taskId = req.query.taskId;
    }

    const comments = await Comment.find(query).sort({ createdAt: -1 }).lean();
    res.json(comments);
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const validationError = validateRequired(req.body, ["taskId", "text", "userName"]);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const now = new Date().toISOString();
    const comment = {
      id: req.body.id ?? createId(),
      taskId: String(req.body.taskId),
      userId: typeof req.body.userId === "string" ? req.body.userId : undefined,
      userName: String(req.body.userName).trim(),
      text: String(req.body.text).trim(),
      createdAt: now,
    };

    const createdComment = await Comment.create(comment);
    await addHistoryItem({
      entityType: "comment",
      entityId: createdComment.id,
      action: "created",
      message: getCommentHistoryMessage("created", createdComment),
      before: null,
      after: createdComment,
    });

    const io = req.app.get("io");
    io?.emit("comment.created", createdComment);

    return res.status(201).json(createdComment);
  } catch (error) {
    return next(error);
  }
});

export default router;
