export const SESSION_KEY = "task-app-user";

export const readSessionUser = (): string | null => {
  const stored = localStorage.getItem(SESSION_KEY);
  if (!stored) return null;
  const trimmed = stored.trim();
  return trimmed ? trimmed : null;
};

export const persistSessionUser = (username: string) => {
  localStorage.setItem(SESSION_KEY, username);
};

export const clearSessionUser = () => {
  localStorage.removeItem(SESSION_KEY);
};

