import Envelope from "./Envelope.jsx";

// Header shared by the logged-in pages: logo and name on the left, Log out on the right.
export default function AppHeader({ onLogout, loggingOut }) {
  return (
    <header className="app-header">
      <p className="app-brand">
        <Envelope className="app-logo" />
        Long-Distance Friends
      </p>
      <button
        type="button"
        className="button-secondary"
        onClick={onLogout}
        disabled={loggingOut}
      >
        {loggingOut ? "Logging out…" : "Log out"}
      </button>
    </header>
  );
}
