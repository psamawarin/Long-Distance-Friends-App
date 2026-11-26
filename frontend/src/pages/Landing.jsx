import Envelope from "../components/Envelope.jsx";
import Pigeon from "../components/Pigeon.jsx";

// Example postcards as seen by someone in London, using the same postmark
// format as Timeline: the sender's time first, then the other person's.
const EXAMPLE_CARDS = [
  {
    stamp: "M",
    body: "Morning! Just tried the noodle place you told me about.",
    postmark: "Sent 9:00 AM Bangkok · 2:00 AM your time",
  },
  {
    mine: true,
    stamp: "You",
    body: "Save me a seat! Off to bed now.",
    postmark: "Sent 2:05 AM your time · 9:05 AM Bangkok",
  },
  {
    stamp: "J",
    body: "Snow day here, building a snowman later.",
    postmark: "Sent 8:10 PM New York · 1:10 AM your time",
  },
];

const STEPS = [
  { title: "Sign up", text: "Create an account and pick your time zone." },
  { title: "Invite a friend", text: "Send an invite by username. Once they accept, you're connected." },
  {
    title: "Send postcards",
    text: "Share updates of up to 100 characters that only the two of you can see, with times in both your zones.",
  },
];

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
          <figcaption className="visually-hidden">Example postcards</figcaption>
          <ul className="landing-cards">
            {EXAMPLE_CARDS.map((card) => (
              <li key={card.body} className="landing-card">
                <article className={`postcard ${card.mine ? "postcard-mine" : "postcard-theirs"}`}>
                  <span className="stamp" aria-hidden="true">{card.stamp}</span>
                  <p className="postcard-body">{card.body}</p>
                  <p className="postmark">{card.postmark}</p>
                </article>
              </li>
            ))}
          </ul>
        </figure>

        <section className="landing-steps" aria-labelledby="how-it-works">
          <h2 id="how-it-works">How it works</h2>
          <ol>
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="landing-step-number" aria-hidden="true">{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <Pigeon className="landing-pigeon" />
    </div>
  );
}
