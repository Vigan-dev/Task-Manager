import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const readJsonFile = async (filePath, fallback = []) => {
  try {
    const content = await readFile(filePath, "utf8");
    const trimmedContent = content.trim();

    if (!trimmedContent) {
      await writeJsonFile(filePath, fallback);
      return fallback;
    }

    const parsed = JSON.parse(trimmedContent);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (error) {
    if (error.code === "ENOENT") {
      await writeJsonFile(filePath, fallback);
      return fallback;
    }

    if (error instanceof SyntaxError) {
      await writeJsonFile(filePath, fallback);
      return fallback;
    }

    throw error;
  }
};

export const writeJsonFile = async (filePath, data) => {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(data, null, 2));
};
