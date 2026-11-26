import { useState } from "react";

import { login } from "../api.js";
import AuthLayout from "../components/AuthLayout.jsx";

export default function Login({ notice, warning, onLoggedIn, onShowSignup, onShowHome }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(username.trim(), password);
      onLoggedIn(user);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to see what your friends are up to."
      bubbleLabel="Stay connected!"
      bubbleText="Good to see you again!"
      onShowHome={onShowHome}
    >
      {notice && <p className="notice">{notice}</p>}
      {warning && <p className="error" role="alert">{warning}</p>}
      <form onSubmit={handleSubmit}>
        <label>
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="auth-submit" disabled={loading}>
          {loading ? "Logging in…" : "Log in"}
        </button>
      </form>
      <p className="auth-switch">
        New here?{" "}
        <button type="button" className="link" onClick={onShowSignup}>
          Create an account
        </button>
      </p>
    </AuthLayout>
  );
}
