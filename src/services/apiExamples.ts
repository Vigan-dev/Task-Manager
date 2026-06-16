import { loginUser, signupUser } from "../features/auth/services/authService";
import { apiClient } from "./apiClient";
import type { ApiTask } from "./dataService";

export const loginExample = () => {
  return loginUser({
    username: "admin",
    password: "password",
  });
};

export const signupExample = () => {
  return signupUser({
    username: "new-user",
    email: "new-user@example.com",
    password: "password",
  });
};

export const createTaskExample = () => {
  return apiClient<ApiTask>("/tasks", {
    method: "POST",
    body: {
      text: "Example task",
      description: "Created from the frontend.",
      status: "assigned",
      priority: "medium",
    },
  });
};

export const fetchTasksExample = () => {
  return apiClient<ApiTask[]>("/tasks");
};

export const deleteTaskExample = (taskId: string | number) => {
  return apiClient<{ id: string }>(`/tasks/${taskId}`, {
    method: "DELETE",
  });
};
