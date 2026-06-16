import { logger } from "../services/loggerService.js";

export const errorHandler = (error, _req, res, _next) => {
  logger.error(error);
  res.status(500).json({ message: "Server error" });
};