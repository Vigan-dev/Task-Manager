import Login from "../components/Login";

type AuthPageProps = {
  theme: "light" | "dark";
  onToggleTheme: () => void;
};

const AuthPage = ({ theme, onToggleTheme }: AuthPageProps) => {
  return <Login theme={theme} onToggleTheme={onToggleTheme} />;
};

export default AuthPage;
