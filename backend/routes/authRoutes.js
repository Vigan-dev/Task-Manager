import { validateBody } from "../middleware/validationMiddleware.js";
import express from "express";
import User from "../models/User.js";
import { createId } from "../services/idService.js";
import { createPasswordHash, verifyPassword } from "../services/passwordService.js";
import {
  normalize,
  validateLogin,
  validateSignup,
} from "../services/validationService.js";

const router = express.Router();

const escapeRegex = (value) =>
  String(value ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const findUserByUsernameOrEmail = async ({ username, email }) => {
  const clauses = [];

  if (username) {
    clauses.push({
      username: {
        $regex: `^${escapeRegex(username)}$`,
        $options: "i",
      },
    });
  }

  if (email) {
    clauses.push({
      email: {
        $regex: `^${escapeRegex(email)}$`,
        $options: "i",
      },
    });
  }

  if (clauses.length === 0) return null;
  return User.findOne({ $or: clauses });
};

router.post(
  "/signup",
  validateBody(["username", "email", "password"]),
  async (req, res, next) => {
    try {
      const validationError = validateSignup(req.body);

      if (validationError) {
        return res.status(400).json({ message: validationError });
      }

      const username = normalize(req.body.username);
      const email = normalize(req.body.email);
      const existingUser = await findUserByUsernameOrEmail({
        username,
        email,
      });

      if (existingUser) {
        return res.status(409).json({
          message: "That username or email is already signed up.",
        });
      }

      const user = await User.create({
        id: createId(),
        username,
        email,
        passwordHash: createPasswordHash(String(req.body.password)),
        createdAt: new Date(),
      });

      return res.status(201).json({
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.post(
  "/login",
  validateBody(["username", "password"]),
  async (req, res, next) => {
    try {
      const validationError = validateLogin(req.body);

      if (validationError) {
        return res.status(400).json({ message: validationError });
      }

      const username = normalize(req.body.username);
      const user = await User.findOne({
        username: {
          $regex: `^${escapeRegex(username)}$`,
          $options: "i",
        },
      });

      if (!user || !verifyPassword(String(req.body.password), user.passwordHash)) {
        return res.status(401).json({
          message:
            "No matching account found. Sign up first or check your password.",
        });
      }

      return res.json({
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
);

export default router;
