import express from "express";
import User from "../models/User.js";

const router = express.Router();

router.get("/", async (_req, res, next) => {
  try {
    const users = await User.find({}, { passwordHash: 0, __v: 0 }).lean();
    res.json(users);
  } catch (error) {
    next(error);
  }
});

export default router;
