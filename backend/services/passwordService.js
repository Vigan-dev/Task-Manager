import bcrypt from "bcryptjs";
import crypto from "node:crypto";

export const createPasswordHash = (password) => {
  return bcrypt.hashSync(password, 10);
};


export const verifyPassword = (password, PasswordHash) => {
  return bcrypt.compareSync(password, PasswordHash);
};