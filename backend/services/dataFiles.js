import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, "..", "data");

export const dataFiles = {
  users: path.join(DATA_DIR, "users.json"),
  tasks: path.join(DATA_DIR, "tasks.json"),
  notes: path.join(DATA_DIR, "notes.json"),
  history: path.join(DATA_DIR, "history.json"),
};
