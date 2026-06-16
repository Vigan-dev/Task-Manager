import { useReducer, type FormEvent } from "react";
import {
  authFormReducer,
  initialAuthFormState,
} from "../reducers/authFormReducer";
import { loginUser, signupUser } from "../services/authService";
import type { AuthField, AuthMode } from "../types";
import { validateAuthForm } from "../validation";

type UseAuthFormOptions = {
  onAuthenticated: (username: string, rememberMe: boolean) => void;
};

export const useAuthForm = ({ onAuthenticated }: UseAuthFormOptions) => {
  const [state, dispatch] = useReducer(authFormReducer, initialAuthFormState);

  const isSignup = state.mode === "signup";
  const canSubmit = Boolean(
    state.username.trim() &&
      state.password.trim() &&
      (!isSignup || (state.email.trim() && state.confirmPassword.trim()))
  );

  const setMode = (mode: AuthMode) => {
    dispatch({ type: "mode/reset", mode });
  };

  const setField = (field: AuthField, value: string) => {
    dispatch({ type: "field/set", field, value });
  };

  const setRememberMe = (value: boolean) => {
    dispatch({ type: "remember/set", value });
  };

  const toggleShowPassword = () => {
    dispatch({ type: "showPassword/toggle" });
  };

  const setMessage = (message: string) => {
    dispatch({ type: "submit/error", message });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const errors = validateAuthForm(state.mode, state);

    if (Object.keys(errors).length > 0) {
      dispatch({ type: "validation/error", errors });
      return;
    }

    dispatch({ type: "submit/start" });

    try {
      const result = isSignup
        ? await signupUser({
            username: state.username,
            email: state.email,
            password: state.password,
          })
        : await loginUser({
            username: state.username,
            password: state.password,
          });

      dispatch({
        type: "submit/success",
        message: isSignup ? "Account created. Signing you in." : "Login successful.",
      });

      window.setTimeout(() => {
        onAuthenticated(result.username, state.rememberMe);
      }, 300);
    } catch (error) {
      dispatch({
        type: "submit/error",
        message:
          error instanceof Error
            ? error.message
            : "Authentication failed. Please try again.",
      });
    }
  };

  return {
    state,
    isSignup,
    canSubmit,
    setMode,
    setField,
    setRememberMe,
    toggleShowPassword,
    setMessage,
    handleSubmit,
  };
};
