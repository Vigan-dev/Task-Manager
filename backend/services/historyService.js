import History from "../models/History.js";
import { createId } from "./idService.js";

export const addHistoryItem = async ({
  entityType,
  entityId,
  action,
  message,
  before,
  after,
}) => {
  const historyItem = await History.create({
    id: createId(),
    entityType,
    entityId,
    action,
    message,
    before,
    after,
    createdAt: new Date().toISOString(),
  });

  return historyItem;
};
