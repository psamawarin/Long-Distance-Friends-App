import Pigeon from "./Pigeon.jsx";

// Small envelope doodle that sits in the middle of the divider line.
function EnvelopeDoodle() {
  return (
    <svg className="auth-doodle" viewBox="0 0 32 22" aria-hidden="true">
      <rect x="1.5" y="1.5" width="29" height="19" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M2.5 3 L16 13 L29.5 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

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
            <EnvelopeDoodle />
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
