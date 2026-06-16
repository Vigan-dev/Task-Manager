import crypto from "node:crypto";

export const createId = () => {
  return crypto.randomUUID();
};
