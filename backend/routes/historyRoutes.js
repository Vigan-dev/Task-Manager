import express from "express";
import History from "../models/History.js";
import { createId } from "../services/idService.js";

const router = express.Router();

router.get("/", async (_req, res, next) => {
  try {
    const history = await History.find({}).lean();
    res.json(history);
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const historyItem = await History.create({
      id: createId(),
      ...req.body,
      createdAt: new Date().toISOString(),
    });

    return res.status(201).json(historyItem);
  } catch (error) {
    return next(error);
  }
});

export default router;
