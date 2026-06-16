import type { AuthCredentials, AuthFieldErrors, AuthMode } from "./types";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateAuthForm = (
  mode: AuthMode,
  values: AuthCredentials
): AuthFieldErrors => {
  const errors: AuthFieldErrors = {};
  const username = values.username.trim();
  const email = values.email.trim();

  if (!username) {
    errors.username = "Username is required.";
  }

  if (mode === "signup") {
    if (!email) {
      errors.email = "Email is required.";
    } else if (!emailPattern.test(email)) {
      errors.email = "Enter a valid email address.";
    }

    if (!values.confirmPassword.trim()) {
      errors.confirmPassword = "Confirm your password.";
    } else if (values.password !== values.confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }
  }

  if (!values.password.trim()) {
    errors.password = "Password is required.";
  } else if (mode === "signup" && values.password.length < 6) {
    errors.password = "Password must be at least 6 characters.";
  }

  return errors;
};
