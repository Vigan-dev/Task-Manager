import { useMemo, useReducer, type ReactNode } from "react";
import { AuthContext, type AuthContextValue, type AuthStatus } from "./AuthContext";
import { clearSessionUser, persistSessionUser, readSessionUser } from "../storage/session";

type AuthState = {
  user: string | null;
  status: AuthStatus;
};

type AuthAction =
  | { type: "bootstrap"; user: string | null }
  | { type: "login"; user: string }
  | { type: "logout" };

const authReducer = (_state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case "bootstrap": {
      return {
        user: action.user,
        status: action.user ? "authenticated" : "anonymous",
      };
    }
    case "login": {
      return { user: action.user, status: "authenticated" };
    }
    case "logout": {
      return { user: null, status: "anonymous" };
    }
  }
};

const getInitialAuthState = (): AuthState => {
  const user = readSessionUser();
  return { user, status: user ? "authenticated" : "anonymous" };
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(authReducer, undefined, getInitialAuthState);

  const value = useMemo<AuthContextValue>(() => {
    return {
      user: state.user,
      status: state.status,
      login: (username: string, rememberMe: boolean) => {
        const cleanUsername = username.trim();
        if (rememberMe) persistSessionUser(cleanUsername);
        else clearSessionUser();
        dispatch({ type: "login", user: cleanUsername });
      },
      logout: () => {
        clearSessionUser();
        dispatch({ type: "logout" });
      },
    };
  }, [state.user, state.status]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
