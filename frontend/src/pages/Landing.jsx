import Envelope from "../components/Envelope.jsx";
import Pigeon from "../components/Pigeon.jsx";

// Logged-out home page: what the app is, with Sign up and Log in buttons and
// an example postcard next to the pigeon.
export default function Landing({ onShowSignup, onShowLogin }) {
  return (
    <div className="app-page landing-page">
      <header className="app-header">
        <p className="app-brand">
          <Envelope className="app-logo" />
          Long-Distance Friends
        </p>
        <button type="button" className="link landing-login-link" onClick={onShowLogin}>
          Log in
        </button>
      </header>

      <main className="landing-main">
        <section className="landing-intro">
          <h1>Stay close, wherever you are.</h1>
          <p className="landing-lede">
            Connect privately with a faraway friend and share little updates,
            with times shown in both your time zones.
          </p>
          <div className="landing-actions">
            <button type="button" className="send" onClick={onShowSignup}>
              Sign up
            </button>
            <button type="button" className="soft" onClick={onShowLogin}>
              Log in
            </button>
          </div>
        </section>

        <figure className="landing-example">
          <figcaption className="visually-hidden">Example postcard</figcaption>
          <article className="postcard postcard-theirs">
            <span className="stamp" aria-hidden="true">M</span>
            <p className="postcard-body">Morning! Just tried the noodle place you told me about.</p>
            {/* Same format as Timeline's postmark: friend's time and city, then yours */}
            <p className="postmark">Sent 9:00 AM Bangkok · 2:00 AM your time</p>
          </article>
        </figure>
      </main>

      <Pigeon className="landing-pigeon" />
    </div>
  );
}
