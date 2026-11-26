import Envelope from "./Envelope.jsx";
import Pigeon from "./Pigeon.jsx";

// Page shared by sign-up and login: the purple header (brand and "← Home" both
// go back to the landing page), then the form on the left and the pigeon
// mascot with a speech bubble on the right.
export default function AuthLayout({
  title,
  subtitle,
  bubbleLabel,
  bubbleText,
  onShowHome,
  children,
}) {
  return (
    <div className="auth-shell">
      <header className="app-header">
        <p className="app-brand">
          <button type="button" className="link app-brand-link" onClick={onShowHome}>
            <Envelope className="app-logo" />
            Long-Distance Friends
          </button>
        </p>
        <button type="button" className="link" onClick={onShowHome}>
          ← Home
        </button>
      </header>

      <div className="auth-page">
        <main className="auth-form-col">
          <div className="auth-form">
            <h1>{title}</h1>
            <p className="auth-subtitle">{subtitle}</p>
            <div className="auth-divider">
              {/* Small envelope doodle in the middle of the divider line */}
              <Envelope className="auth-doodle" />
            </div>
            {children}
          </div>
        </main>

        <aside className="auth-mascot-col" aria-label="Mascot">
          {/* Dashed flight path ending behind the pigeon's head */}
          <svg
            className="auth-flight-path"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M 34 0 C 34 8, 22 10, 18 14 C 12 20, 18 28, 26 24 C 34 20, 30 10, 22 10 C 12 10, 6 22, 8 36 C 10 52, 6 70, 16 82 C 30 96, 70 98, 100 100"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="speech-bubble">
            <p className="speech-label">{bubbleLabel}</p>
            <p className="speech-text">{bubbleText}</p>
          </div>
          <Pigeon className="auth-pigeon" />
        </aside>
      </div>
    </div>
  );
}
