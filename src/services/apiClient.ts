const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

type ApiOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  isFormData?: boolean;
};

type ApiRequest = {
  endpoint: string;
} & ApiOptions;

type ApiErrorResponse = {
  message?: string;
};

export const apiClient = async <T>(
  endpointOrOptions: string | ApiRequest,
  options: ApiOptions = {}
): Promise<T> => {
  const request =
    typeof endpointOrOptions === "string"
      ? { endpoint: endpointOrOptions, ...options }
      : endpointOrOptions;

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${request.endpoint}`, {
      method: request.method ?? "GET",
      headers: request.isFormData
        ? undefined
        : { "Content-Type": "application/json" },
      body: request.body
        ? request.isFormData
          ? (request.body as FormData)
          : JSON.stringify(request.body)
        : undefined,
    });
  } catch {
    throw new Error("API server is unavailable. Start the Express server and try again.");
  }

  const data = (await response.json().catch(() => ({}))) as ApiErrorResponse;

  if (!response.ok) {
    throw new Error(data.message ?? "Request failed. Please try again.");
  }

  return data as T;
};
