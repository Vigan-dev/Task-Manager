import { apiClient } from "./apiClient";

export type ApiTask = {
  id?: number | string;
  text?: string;
  description?: string;
  assignee?: string;
  createdAt?: string;
  startedAt?: string;
  completedAt?: string;
  dueDate?: string;
  lastUpdatedAt?: string;
  updatedAt?: string;
  status?: string;
  priority?: string;
  [key: string]: unknown;
};

export type ApiHistoryItem = {
  id?: number | string;
  entityType?: "task" | "note" | "comment" | "attachment" | string;
  entityId?: number | string;
  action?: string;
  message?: string;
  createdAt?: string;
  before?: unknown;
  after?: unknown;
  [key: string]: unknown;
};

export type ApiComment = {
  id?: number | string;
  taskId?: number | string;
  userId?: string;
  userName?: string;
  text?: string;
  createdAt?: string;
};

export type ApiAttachment = {
  id?: number | string;
  taskId?: number | string;
  uploadedBy?: string;
  filename?: string;
  mimeType?: string;
  url?: string;
  category?: string;
  size?: number;
  createdAt?: string;
};

export const getTasks = (): Promise<ApiTask[]> => {
  return apiClient<ApiTask[]>({ endpoint: "/tasks" });
};

export const createTask = (task: Omit<ApiTask, "id">): Promise<ApiTask> => {
  return apiClient<ApiTask>({
    endpoint: "/tasks",
    method: "POST",
    body: task,
  });
};

export const updateTask = (
  taskId: string | number,
  task: Partial<ApiTask>
): Promise<ApiTask> => {
  return apiClient<ApiTask>({
    endpoint: `/tasks/${taskId}`,
    method: "PUT",
    body: task,
  });
};

export const deleteTask = (taskId: string | number): Promise<{ id: string }> => {
  return apiClient<{ id: string }>({
    endpoint: `/tasks/${taskId}`,
    method: "DELETE",
  });
};

export const getComments = (taskId?: string): Promise<ApiComment[]> => {
  return apiClient<ApiComment[]>({
    endpoint: taskId ? `/comments?taskId=${encodeURIComponent(taskId)}` : "/comments",
  });
};

export const createComment = (
  comment: Omit<ApiComment, "id">
): Promise<ApiComment> => {
  return apiClient<ApiComment>({
    endpoint: "/comments",
    method: "POST",
    body: comment,
  });
};

export const getAttachments = (taskId?: string): Promise<ApiAttachment[]> => {
  return apiClient<ApiAttachment[]>({
    endpoint: taskId ? `/attachments?taskId=${encodeURIComponent(taskId)}` : "/attachments",
  });
};

export const uploadAttachment = (
  formData: FormData
): Promise<ApiAttachment> => {
  return apiClient<ApiAttachment>({
    endpoint: "/attachments/upload",
    method: "POST",
    body: formData,
    isFormData: true,
  });
};

export const getHistory = (): Promise<ApiHistoryItem[]> => {
  return apiClient<ApiHistoryItem[]>({ endpoint: "/history" });
};

export const createHistoryItem = (
  historyItem: Omit<ApiHistoryItem, "id">
): Promise<ApiHistoryItem> => {
  return apiClient<ApiHistoryItem>({
    endpoint: "/history",
    method: "POST",
    body: historyItem,
  });
};
