import { apiClient } from "./apiClient";

type TestApiResponse = {
  message: string;
};

export const getApiTestMessage = async () => {
  const response = await apiClient<TestApiResponse>("/test");
  return response.message;
};
