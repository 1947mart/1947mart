import { useState, useEffect } from "react";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem("1947mart_user");
    if (saved) setUser(JSON.parse(saved));
  }, []);

  function handleLogin(staffRecord) {
    localStorage.setItem("1947mart_user", JSON.stringify(staffRecord));
    setUser(staffRecord);
  }

  function handleLogout() {
    localStorage.removeItem("1947mart_user");
    setUser(null);
  }

  if (!user) return <Login onLogin={handleLogin} />;
  return <Dashboard user={user} onLogout={handleLogout} />;
}
