import helmet from "helmet";
import cors from "cors";
import dotenv from "dotenv";
dotenv.config();
console.log("ENV PORT:", process.env.PORT);
import express from "express";
import http from "node:http";
import path from "node:path";
import { Server } from "socket.io";
import authRoutes from "./routes/authRoutes.js";
import commentsRoutes from "./routes/commentsRoutes.js";
import attachmentsRoutes from "./routes/attachmentsRoutes.js";
import historyRoutes from "./routes/historyRoutes.js";
import notesRoutes from "./routes/notesRoutes.js";
import tasksRoutes from "./routes/tasksRoutes.js";
import usersRoutes from "./routes/usersRoutes.js";
import { errorHandler } from "./middleware/errorHandler.js";
import rateLimit from "express-rate-limit";
import { validateEnv } from "./services/envService.js";
import { connectDB } from "./config/db.js";
validateEnv();

const PORT = 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CLIENT_ORIGIN },
});

app.set("io", io);

app.use(helmet());
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());
app.use("/uploads", express.static(path.join(process.cwd(), "backend", "uploads")));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

app.get("/", (_req, res) => {
  res.json({
    message: `Backend running on port ${PORT}`,
    routes: ["/auth", "/users", "/tasks", "/notes", "/history"],
  });
});

app.get("/test", (_req, res) => {
  res.json({ message: "API works" });
});

app.use("/auth", authRoutes);
app.use("/users", usersRoutes);
app.use("/tasks", tasksRoutes);
app.use("/notes", notesRoutes);
app.use("/comments", commentsRoutes);
app.use("/attachments", attachmentsRoutes);
app.use("/history", historyRoutes);

const notFoundHandler = (req, res) => {
  res.status(404).json({ error: "Not found" });
};

app.use(notFoundHandler);
app.use(errorHandler);

const startServer = async () => {
  await connectDB();
  server.listen(PORT, () => {
    console.log(`API server listening on http://localhost:${PORT}`);
  });
};

startServer();
