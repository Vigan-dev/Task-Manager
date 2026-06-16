import express from "express";
import Note from "../models/Note.js";
import { addHistoryItem } from "../services/historyService.js";
import { createId } from "../services/idService.js";
import { validateRequired } from "../services/validationService.js";

const router = express.Router();

const getNoteTitle = (note) => {
  return typeof note.text === "string" && note.text.trim()
    ? note.text.trim()
    : "Untitled note";
};

const getNoteUpdateAction = (before, after) => {
  if (before.description !== after.description) return "description_updated";
  return "updated";
};

const getNoteHistoryMessage = (action, before, after) => {
  const noteTitle = getNoteTitle(after ?? before);

  if (action === "created") return `Created note "${noteTitle}."`;
  if (action === "deleted") return `Deleted note "${noteTitle}."`;
  if (action === "description_updated") {
    return `Updated the description for note "${noteTitle}."`;
  }

  return `Updated note "${noteTitle}."`;
};

router.get("/", async (_req, res, next) => {
  try {
    const notes = await Note.find({}).lean();
    res.json(notes);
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
    const note = {
      id: req.body.id ?? createId(),
      text: String(req.body.text).trim(),
      description:
        typeof req.body.description === "string" ? req.body.description.trim() : "",
      createdAt: req.body.createdAt ?? now,
      updatedAt: now,
    };
    const action = "created";

    const createdNote = await Note.create(note);
    await addHistoryItem({
      entityType: "note",
      entityId: createdNote.id,
      action,
      message: getNoteHistoryMessage(action, null, createdNote),
      before: null,
      after: createdNote,
    });

    return res.status(201).json(createdNote);
  } catch (error) {
    return next(error);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const currentNote = await Note.findOne({ id: req.params.id }).lean();

    if (!currentNote) {
      return res.status(404).json({ message: "Note not found." });
    }

    const now = new Date().toISOString();
    const updatedNote = {
      ...currentNote,
      ...req.body,
      id: currentNote.id,
      text:
        typeof req.body.text === "string" ? req.body.text.trim() : currentNote.text,
      description:
        typeof req.body.description === "string"
          ? req.body.description.trim()
          : currentNote.description ?? "",
      updatedAt: now,
    };
    const action = getNoteUpdateAction(currentNote, updatedNote);

    const nextNote = await Note.findOneAndUpdate({ id: req.params.id }, updatedNote, {
      new: true,
    }).lean();

    await addHistoryItem({
      entityType: "note",
      entityId: nextNote.id,
      action,
      message: getNoteHistoryMessage(action, currentNote, nextNote),
      before: currentNote,
      after: nextNote,
    });

    return res.json(nextNote);
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const deletedNote = await Note.findOneAndDelete({ id: req.params.id }).lean();

    if (!deletedNote) {
      return res.status(404).json({ message: "Note not found." });
    }

    const action = "deleted";
    await addHistoryItem({
      entityType: "note",
      entityId: deletedNote.id,
      action,
      message: getNoteHistoryMessage(action, deletedNote, null),
      before: deletedNote,
      after: null,
    });

    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

export default router;
