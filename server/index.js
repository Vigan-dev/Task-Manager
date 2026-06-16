import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { connectDB } from "./config/db.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const PORT = Number(process.env.PORT ?? 4000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
const TASKS_FILE = path.join(DATA_DIR, "tasks.json");
const NOTES_FILE = path.join(DATA_DIR, "notes.json");
const HISTORY_FILE = path.join(DATA_DIR, "history.json");

const app = express();

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

const normalize = (value) => String(value ?? "").trim();
const normalizeLookup = (value) => normalize(value).toLowerCase();

const hashPassword = (password, salt) => {
  return crypto
    .createHash("sha256")
    .update(`${salt}:${password}`)
    .digest("hex");
};

const readUsers = async () => {
  try {
    const content = await readFile(USERS_FILE, "utf8");
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
};

const readJsonFile = async (filePath, fallback = []) => {
  try {
    const content = await readFile(filePath, "utf8");
    const parsed = JSON.parse(content);
    return parsed;
  } catch (error){
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
};

const writeUsers = async (users) => {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(USERS_FILE, JSON.stringify(users, null, 2));
};

const sendError = (res, status, message) => {
  return res.status(status).json({ message });
};

const validateLogin = ({ username, password } = {}) => {
  if (!normalize(username)) return "Username is required.";
  if (!normalize(password)) return "Password is required.";
  return "";
};

const validateSignup = ({ username, email, password } = {}) => {
  if (!normalize(username)) return "Username is required.";
  if (!normalize(email)) return "Email is required.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalize(email))) {
    return "Enter a valid email address.";
  }
  if (!normalize(password)) return "Password is required.";
  if (String(password).length < 6) return "Password must be at least 6 characters.";
  return "";
};

app.get("/", (_req, res) => {
  res.send(`Backend running on port ${PORT}`);
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/test", (_req, res) => {
  res.json({ message: "API works" });
});

app.post("/api/auth/signup", async (req, res, next) => {
  try {
    const validationError = validateSignup(req.body);

    if (validationError) {
      return sendError(res, 400, validationError);
    }

    const username = normalize(req.body.username);
    const email = normalize(req.body.email);
    const users = await readUsers();
    const userAlreadyExists = users.some(
      (user) =>
        normalizeLookup(user.username) === normalizeLookup(username) ||
        normalizeLookup(user.email) === normalizeLookup(email)
    );

    if (userAlreadyExists) {
      return sendError(res, 409, "That username or email is already signed up.");
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(String(req.body.password), salt);
    const user = {
      id: crypto.randomUUID(),
      username,
      email,
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    await writeUsers([...users, user]);

    return res.status(201).json({
      user: {
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const validationError = validateLogin(req.body);

    if (validationError) {
      return sendError(res, 400, validationError);
    }

    const users = await readUsers();
    const user = users.find(
      (storedUser) =>
        normalizeLookup(storedUser.username) === normalizeLookup(req.body.username)
    );

    if (!user) {
      return sendError(
        res,
        401,
        "No matching account found. Sign up first or check your password."
      );
    }

    const passwordHash = hashPassword(String(req.body.password), user.salt);

    if (passwordHash !== user.passwordHash) {
      return sendError(
        res,
        401,
        "No matching account found. Sign up first or check your password."
      );
    }

    return res.json({
      user: {
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    return next(error);
  }
});


app.get("/api/tasks", async (_req, res, next) => { 
  try {
    const tasks = await readJsonFile(TASKS_FILE, []);
    res.json(tasks);
  } catch (error) {
    next(error);
  }
});

app.get("/api/notes", async (_req, res, next) => {
  try {
    const notes = await readJsonFile(NOTES_FILE, []);
    res.json(notes);
  } catch (error) {
    next(error);
  }
});


app.get("/api/history", async (_req, res, next) => {
  try {
    const history = await readJsonFile(HISTORY_FILE, []);
    res.json(history);
  } catch (error) {
    next(error);
  }
});


app.use((_req, res) => {
  res.status(404).json({ message: "Route not found." });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: "Server error. Please try again." });
});

const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`API server listening on http://localhost:${PORT}`);
  });
};

startServer();
