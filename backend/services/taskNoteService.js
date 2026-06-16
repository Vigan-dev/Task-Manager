import Note from "../models/Note.js";
import { addHistoryItem } from "./historyService.js";
import { createId } from "./idService.js";

const getTaskDescription = (task) => {
  return typeof task.description === "string" ? task.description.trim() : "";
};

const getTaskText = (task) => {
  return typeof task.text === "string" && task.text.trim()
    ? task.text.trim()
    : "Untitled task";
};

export const syncTaskNote = async (task) => {
  const description = getTaskDescription(task);
  const existingNote = await Note.findOne({ taskId: task.id }).lean();

  if (!description) {
    if (!existingNote) return null;

    const deletedNote = await Note.findOneAndDelete({ taskId: task.id }).lean();
    await addHistoryItem({
      entityType: "note",
      entityId: deletedNote.id,
      action: "deleted",
      message: `Deleted linked note for task "${getTaskText(task)}".`,
      before: deletedNote,
      after: null,
    });

    return null;
  }

  const now = new Date().toISOString();

  if (!existingNote) {
    const note = await Note.create({
      id: createId(),
      taskId: task.id,
      text: getTaskText(task),
      description,
      createdAt: now,
      updatedAt: now,
    });

    await addHistoryItem({
      entityType: "note",
      entityId: note.id,
      action: "created",
      message: `Created linked note for task "${note.text}".`,
      before: null,
      after: note,
    });

    return note;
  }

  const updatedNote = await Note.findOneAndUpdate(
    { taskId: task.id },
    {
      text: getTaskText(task),
      description,
      updatedAt: now,
    },
    { new: true }
  ).lean();

  await addHistoryItem({
    entityType: "note",
    entityId: updatedNote.id,
    action:
      existingNote.description !== updatedNote.description
        ? "description_updated"
        : "updated",
    message: `Updated linked note for task "${updatedNote.text}".`,
    before: existingNote,
    after: updatedNote,
  });

  return updatedNote;
};

export const deleteTaskNote = async (task) => {
  const deletedNote = await Note.findOneAndDelete({ taskId: task.id }).lean();

  if (!deletedNote) return null;

  await addHistoryItem({
    entityType: "note",
    entityId: deletedNote.id,
    action: "deleted",
    message: `Deleted linked note for task "${getTaskText(task)}".`,
    before: deletedNote,
    after: null,
  });

  return deletedNote;
};
