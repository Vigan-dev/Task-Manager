import express from "express";
import Task from "../models/Task.js";
import { addHistoryItem } from "../services/historyService.js";
import { createId } from "../services/idService.js";
import { deleteTaskNote, syncTaskNote } from "../services/taskNoteService.js";
import { validateRequired } from "../services/validationService.js";

const router = express.Router();

const taskStatusLabels = {
  assigned: "Assigned",
  processRequested: "Start Requested",
  inProcess: "In Process",
  completionRequested: "Pending approval",
  completed: "Completed",
};

const getTaskTitle = (task) => {
  return typeof task.text === "string" && task.text.trim()
    ? task.text.trim()
    : "Untitled task";
};

const getOptionalDateValue = (value) => {
  return typeof value === "string" && !value.trim() ? undefined : value;
};

const getTaskUpdateAction = (before, after) => {
  if (before.status !== after.status) {
    if (after.status === "inProcess") return "moved_to_in_process";
    if (after.status === "processRequested") return "process_requested";
    if (after.status === "completionRequested") return "completion_requested";
    if (after.status === "completed") return "completed";
    if (after.status === "assigned") return "moved_to_assigned";
  }

  if (before.description !== after.description) return "description_updated";

  return "updated";
};

const getTaskHistoryMessage = (action, before, after) => {
  const taskTitle = getTaskTitle(after ?? before);

  if (action === "created") return `Created task "${taskTitle}."`;
  if (action === "deleted") return `Deleted task "${taskTitle}."`;
  if (action === "description_updated") {
    return `Updated the description for task "${taskTitle}."`;
  }
  if (action === "process_requested") {
    return `Task "${taskTitle}" is waiting for admin approval to start.`;
  }
  if (action === "completion_requested") {
    return `Task "${taskTitle}" is awaiting admin approval.`;
  }
  if (action.startsWith("moved_to_") || action === "completed") {
    const statusLabel = taskStatusLabels[after.status] ?? after.status;
    return `Moved task "${taskTitle}" to ${statusLabel}.`;
  }

  return `Updated task "${taskTitle}."`;
};

router.get("/", async (_req, res, next) => {
  try {
    const tasks = await Task.find({}).lean();
    res.json(tasks);
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const validationError = validateRequired(req.body, ["text"]);

    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const now = new Date().toISOString();
    const task = {
      id: req.body.id ?? createId(),
      text: String(req.body.text).trim(),
      description:
        typeof req.body.description === "string" ? req.body.description.trim() : "",
      assignee: typeof req.body.assignee === "string" ? req.body.assignee.trim() : "",
      status: req.body.status ?? "assigned",
      priority: req.body.priority ?? "medium",
      startedAt: getOptionalDateValue(req.body.startedAt),
      completedAt: getOptionalDateValue(req.body.completedAt),
      dueDate: getOptionalDateValue(req.body.dueDate),
      createdAt: req.body.createdAt ?? now,
      lastUpdatedAt: req.body.lastUpdatedAt ?? now,
      updatedAt: now,
    };
    const action = "created";

    const createdTask = await Task.create(task);
    await syncTaskNote(createdTask.toObject());
    await addHistoryItem({
      entityType: "task",
      entityId: createdTask.id,
      action,
      message: getTaskHistoryMessage(action, null, createdTask),
      before: null,
      after: createdTask,
    });

    const io = req.app.get("io");
    io?.emit("task.created", createdTask);

    return res.status(201).json(createdTask);
  } catch (error) {
    return next(error);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const currentTask = await Task.findOne({ id: req.params.id }).lean();

    if (!currentTask) {
      return res.status(404).json({ message: "Task not found." });
    }

    const now = new Date().toISOString();
    const updatedTask = {
      ...currentTask,
      ...req.body,
      id: currentTask.id,
      text:
        typeof req.body.text === "string" ? req.body.text.trim() : currentTask.text,
      description:
        typeof req.body.description === "string"
          ? req.body.description.trim()
          : currentTask.description ?? "",
      assignee:
        typeof req.body.assignee === "string"
          ? req.body.assignee.trim()
          : currentTask.assignee ?? "",
      startedAt: getOptionalDateValue(req.body.startedAt ?? currentTask.startedAt),
      completedAt:
        req.body.status && req.body.status !== "completed"
          ? undefined
          : getOptionalDateValue(req.body.completedAt ?? currentTask.completedAt),
      dueDate: getOptionalDateValue(req.body.dueDate ?? currentTask.dueDate),
      lastUpdatedAt: req.body.lastUpdatedAt ?? now,
      updatedAt: now,
    };
    const action = getTaskUpdateAction(currentTask, updatedTask);

    const nextTask = await Task.findOneAndUpdate(
      { id: req.params.id },
      updatedTask,
      { new: true }
    ).lean();

    await syncTaskNote(nextTask);
    await addHistoryItem({
      entityType: "task",
      entityId: nextTask.id,
      action,
      message: getTaskHistoryMessage(action, currentTask, nextTask),
      before: currentTask,
      after: nextTask,
    });

    const io = req.app.get("io");
    io?.emit("task.updated", nextTask);

    return res.json(nextTask);
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const deletedTask = await Task.findOneAndDelete({ id: req.params.id }).lean();

    if (!deletedTask) {
      return res.status(404).json({ message: "Task not found." });
    }

    await deleteTaskNote(deletedTask);
    const action = "deleted";
    await addHistoryItem({
      entityType: "task",
      entityId: deletedTask.id,
      action,
      message: getTaskHistoryMessage(action, deletedTask, null),
      before: deletedTask,
      after: null,
    });

    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

export default router;
