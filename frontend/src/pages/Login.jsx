import { useState } from "react";

import { login } from "../api.js";

export default function Login({ notice, warning, onLoggedIn, onShowSignup }) {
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
    <main className="card">
      <h1>Log in</h1>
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
        <button type="submit" disabled={loading}>
          {loading ? "Logging in…" : "Log in"}
        </button>
      </form>
      <p>
        No account yet?{" "}
        <button type="button" className="link" onClick={onShowSignup}>
          Sign up
        </button>
      </p>
    </main>
  );
}
