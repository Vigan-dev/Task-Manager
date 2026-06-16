export type AuthMode = "login" | "signup";

export type AuthCredentials = {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  rememberMe: boolean;
};

export type AuthField = keyof Pick<
  AuthCredentials,
  "username" | "email" | "password" | "confirmPassword"
>;

export type AuthFieldErrors = Partial<Record<AuthField, string>>;

export type AuthResult = {
  username: string;
};
