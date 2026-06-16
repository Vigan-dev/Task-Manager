import type { AuthField, AuthFieldErrors, AuthMode } from "../types";

export type AuthFormState = {
  mode: AuthMode;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  rememberMe: boolean;
  showPassword: boolean;
  fieldErrors: AuthFieldErrors;
  message: string;
  messageType: "error" | "success";
  isLoading: boolean;
};

export type AuthFormAction =
  | { type: "mode/reset"; mode: AuthMode }
  | { type: "field/set"; field: AuthField; value: string }
  | { type: "remember/set"; value: boolean }
  | { type: "showPassword/toggle" }
  | { type: "validation/error"; errors: AuthFieldErrors; message?: string }
  | { type: "submit/start" }
  | { type: "submit/success"; message: string }
  | { type: "submit/error"; message: string }
  | { type: "message/clear" };

export const initialAuthFormState: AuthFormState = {
  mode: "login",
  username: "",
  email: "",
  password: "",
  confirmPassword: "",
  rememberMe: true,
  showPassword: false,
  fieldErrors: {},
  message: "",
  messageType: "error",
  isLoading: false,
};

export const authFormReducer = (
  state: AuthFormState,
  action: AuthFormAction
): AuthFormState => {
  switch (action.type) {
    case "mode/reset":
      return {
        ...initialAuthFormState,
        mode: action.mode,
        rememberMe: state.rememberMe,
      };

    case "field/set": {
      const nextErrors = { ...state.fieldErrors };
      delete nextErrors[action.field];

      return {
        ...state,
        [action.field]: action.value,
        fieldErrors: nextErrors,
        message: "",
      };
    }

    case "remember/set":
      return { ...state, rememberMe: action.value };

    case "showPassword/toggle":
      return { ...state, showPassword: !state.showPassword };

    case "validation/error":
      return {
        ...state,
        fieldErrors: action.errors,
        message: action.message ?? "Check the highlighted fields.",
        messageType: "error",
      };

    case "submit/start":
      return {
        ...state,
        isLoading: true,
        fieldErrors: {},
        message: "",
      };

    case "submit/success":
      return {
        ...state,
        isLoading: false,
        message: action.message,
        messageType: "success",
      };

    case "submit/error":
      return {
        ...state,
        isLoading: false,
        message: action.message,
        messageType: "error",
      };

    case "message/clear":
      return state.message ? { ...state, message: "" } : state;

    default:
      return state;
  }
};
