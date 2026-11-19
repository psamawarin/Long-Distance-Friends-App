import { useMemo, useState } from "react";

import { signup } from "../api.js";

function browserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function timeZoneOptions(current) {
  const zones = Intl.supportedValuesOf ? Intl.supportedValuesOf("timeZone") : [];
  return [...new Set(["UTC", current, ...zones])];
}

export default function Signup({ onSignedUp, onShowLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [timezone, setTimezone] = useState(browserTimeZone);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const zones = useMemo(() => timeZoneOptions(browserTimeZone()), []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      // Sign-up does not log the user in; they log in on the next screen.
      await signup(username.trim(), password, timezone);
      onSignedUp();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <main className="card">
      <h1>Sign up</h1>
      <form onSubmit={handleSubmit}>
        <label>
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            minLength={3}
            maxLength={30}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
          />
        </label>
        <label>
          Time zone
          <select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </select>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p>
        Already have an account?{" "}
        <button type="button" className="link" onClick={onShowLogin}>
          Log in
        </button>
      </p>
    </main>
  );
}
