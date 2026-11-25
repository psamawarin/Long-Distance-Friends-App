import Envelope from "./Envelope.jsx";
import Pigeon from "./Pigeon.jsx";

// Two-column page shared by sign-up and login: form on the left, the pigeon
// mascot with a speech bubble on the right.
export default function AuthLayout({ title, subtitle, bubbleLabel, bubbleText, children }) {
  return (
    <div className="auth-page">
      <p className="auth-brand">Long-Distance Friends</p>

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
        <div className="speech-bubble">
          <p className="speech-label">{bubbleLabel}</p>
          <p className="speech-text">{bubbleText}</p>
        </div>
        <Pigeon className="auth-pigeon" />
      </aside>
    </div>
  );
}
