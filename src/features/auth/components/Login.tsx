import "./Login.css";
import { useAuth } from "../hooks/useAuth";
import { useAuthForm } from "../hooks/useAuthForm";

interface Props {
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

const Login = ({ theme, onToggleTheme }: Props) => {
  const auth = useAuth();
  const {
    state,
    isSignup,
    canSubmit,
    setMode,
    setField,
    setRememberMe,
    toggleShowPassword,
    setMessage,
    handleSubmit,
  } = useAuthForm({
    onAuthenticated: auth.login,
  });

  const handleForgotPassword = () => {
    setMessage("Password reset is not connected yet. Create a new local account for now.");
  };

  return (
    <div className={`App App--login App--${theme}`}>
      <button
        type="button"
        className="login-theme-toggle"
        onClick={onToggleTheme}
        aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
      >
        {theme === "light" ? "Dark" : "Light"}
      </button>

      <main className="login-panel">
        <div className="login-logo" aria-hidden="true">
          TM
        </div>

        <div className="login-panel__header">
          <span className="login-panel__eyebrow">Task Manager</span>
          <h1>{isSignup ? "Create account" : "Welcome back"}</h1>
          <p>
            {isSignup
              ? "Sign up to start managing your task board."
              : "Log in to continue planning and tracking your work."}
          </p>
        </div>

        <div className="auth-tabs" aria-label="Authentication mode">
          <button
            type="button"
            className={state.mode === "login" ? "auth-tabs__button active" : "auth-tabs__button"}
            onClick={() => setMode("login")}
          >
            Login
          </button>
          <button
            type="button"
            className={state.mode === "signup" ? "auth-tabs__button active" : "auth-tabs__button"}
            onClick={() => setMode("signup")}
          >
            Sign Up
          </button>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <label className="login-form__field">
            <span>Username</span>
            <input
              type="text"
              value={state.username}
              onChange={(e) => setField("username", e.target.value)}
              placeholder="Enter your username"
              autoComplete="username"
              aria-invalid={Boolean(state.fieldErrors.username)}
            />
            {state.fieldErrors.username && (
              <small className="login-form__error">{state.fieldErrors.username}</small>
            )}
          </label>

          {isSignup && (
            <label className="login-form__field">
              <span>Email</span>
              <input
                type="email"
                value={state.email}
                onChange={(e) => setField("email", e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                aria-invalid={Boolean(state.fieldErrors.email)}
              />
              {state.fieldErrors.email && (
                <small className="login-form__error">{state.fieldErrors.email}</small>
              )}
            </label>
          )}

          <label className="login-form__field">
            <span>Password</span>
            <div className="password-control">
              <input
                type={state.showPassword ? "text" : "password"}
                value={state.password}
                onChange={(e) => setField("password", e.target.value)}
                placeholder="Enter your password"
                autoComplete={isSignup ? "new-password" : "current-password"}
                aria-invalid={Boolean(state.fieldErrors.password)}
              />
              <button
                type="button"
                className="password-control__toggle"
                onClick={toggleShowPassword}
              >
                {state.showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {state.fieldErrors.password && (
              <small className="login-form__error">{state.fieldErrors.password}</small>
            )}
          </label>

          {isSignup && (
            <label className="login-form__field">
              <span>Confirm Password</span>
              <input
                type={state.showPassword ? "text" : "password"}
                value={state.confirmPassword}
                onChange={(e) => setField("confirmPassword", e.target.value)}
                placeholder="Confirm your password"
                autoComplete="new-password"
                aria-invalid={Boolean(state.fieldErrors.confirmPassword)}
              />
              {state.fieldErrors.confirmPassword && (
                <small className="login-form__error">
                  {state.fieldErrors.confirmPassword}
                </small>
              )}
            </label>
          )}

          <div className="login-options">
            <label className="remember-me">
              <input
                type="checkbox"
                checked={state.rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Remember me</span>
            </label>

            {!isSignup && (
              <button type="button" className="text-button" onClick={handleForgotPassword}>
                Forgot password?
              </button>
            )}
          </div>

          {state.message && (
            <p className={`login-form__message login-form__message--${state.messageType}`}>
              {state.message}
            </p>
          )}

          <button className="login-form__submit" type="submit" disabled={!canSubmit || state.isLoading}>
            {state.isLoading ? (
              <>
                <span className="spinner" aria-hidden="true" />
                Working...
              </>
            ) : isSignup ? (
              "Create Account"
            ) : (
              "Log In"
            )}
          </button>
        </form>
      </main>
    </div>
  );
};

export default Login;
