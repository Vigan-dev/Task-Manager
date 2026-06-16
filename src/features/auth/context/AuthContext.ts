import { createContext } from "react";

export type AuthStatus = "bootstrapping" | "anonymous" | "authenticated";

export type AuthContextValue = {
  user: string | null;
  status: AuthStatus;
  login: (username: string, rememberMe: boolean) => void;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

