import { apiClient } from "../../../services/apiClient";
import type { AuthCredentials, AuthResult } from "../types";

type AuthApiResponse = {
  user: AuthResult & {
    email?: string;
  };
};

export const loginUser = async (
  credentials: Pick<AuthCredentials, "username" | "password">
): Promise<AuthResult> => {
  const response = await apiClient<AuthApiResponse>("/auth/login", {
    method: "POST",
    body: credentials,
  });

  return { username: response.user.username };
};

export const signupUser = async (
  credentials: Pick<AuthCredentials, "username" | "email" | "password">
): Promise<AuthResult> => {
  const response = await apiClient<AuthApiResponse>("/auth/signup", {
    method: "POST",
    body: credentials,
  });

  return { username: response.user.username };
};


