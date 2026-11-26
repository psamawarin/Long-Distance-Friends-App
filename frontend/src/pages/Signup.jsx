import { useMemo, useState } from "react";

import { signup } from "../api.js";
import AuthLayout from "../components/AuthLayout.jsx";

function browserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function timeZoneOptions(current) {
  const zones = Intl.supportedValuesOf ? Intl.supportedValuesOf("timeZone") : [];
  return [...new Set(["UTC", current, ...zones])];
}

export default function Signup({ onSignedUp, onShowLogin, onShowHome }) {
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
    <AuthLayout
      title="Connect with your friends"
      subtitle="Create your free account."
      bubbleLabel="Stay connected!"
      bubbleText="Nice to meet you :D"
      onShowHome={onShowHome}
    >
      <form onSubmit={handleSubmit}>
        <label>
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            minLength={3}
            maxLength={30}
            pattern="[A-Za-z0-9_]+"
            title="3–30 letters, numbers, or underscores"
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
            maxLength={64}
            title="8–64 characters"
            aria-describedby="password-hint"
            required
          />
          <span id="password-hint" className="field-hint">
            8–64 characters.
          </span>
        </label>

        {/* Required by the backend; preselected to the browser's time zone. */}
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
        <button type="submit" className="auth-submit" disabled={loading}>
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="auth-switch">
        Already have an account?{" "}
        <button type="button" className="link" onClick={onShowLogin}>
          Log in
        </button>
      </p>
    </AuthLayout>
  );
}
