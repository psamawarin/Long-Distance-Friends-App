import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import { checkHealth, getCurrentUser } from "./api.js";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { ERROR_CODES, ErrorPage } from "./components/ErrorScreen.jsx";
import Home from "./pages/Home.jsx";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import "./styles.css";

// Minimal page switching without a router library. Logged-in users see Home;
// everyone else starts on Landing and can go to Login or Signup.
function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("loading");
  const [notice, setNotice] = useState("");
  const [warning, setWarning] = useState("");
  const [errorCode, setErrorCode] = useState(null);

  useEffect(() => {
    getCurrentUser()
      .then((current) => {
        setUser(current);
        setPage(current ? "home" : "landing");
      })
      .catch(async (err) => {
        if (err.status === 404) {
          // The login check endpoint doesn't exist yet; keep the pages usable.
          setWarning(`Could not check your login: ${err.message}`);
          setPage("login");
          return;
        }
        // Server down or database unreachable -> 503; otherwise the backend broke -> 500.
        try {
          await checkHealth();
          setErrorCode("500");
        } catch {
          setErrorCode("503");
        }
      });
  }, []);

  function showPage(next, message = "") {
    setNotice(message);
    setWarning("");
    setPage(next);
  }

  if (errorCode) {
    return <ErrorPage code={errorCode} />;
  }

  if (page === "loading") {
    return <main className="card muted">Loading…</main>;
  }

  if (page === "home" && user) {
    return (
      <Home
        user={user}
        onLoggedOut={() => {
          setUser(null);
          showPage("login", "You have been logged out.");
        }}
      />
    );
  }

  if (page === "landing") {
    return (
      <Landing
        onShowSignup={() => showPage("signup")}
        onShowLogin={() => showPage("login")}
      />
    );
  }

  if (page === "signup") {
    return (
      <Signup
        onSignedUp={() => showPage("login", "Account created. Please log in.")}
        onShowLogin={() => showPage("login")}
        onShowHome={() => showPage("landing")}
      />
    );
  }

  return (
    <Login
      notice={notice}
      warning={warning}
      onLoggedIn={(loggedIn) => {
        setUser(loggedIn);
        showPage("home");
      }}
      onShowSignup={() => showPage("signup")}
      onShowHome={() => showPage("landing")}
    />
  );
}

// The app lives at "/"; any other address gets the 404 screen. During
// development, /error/<code> previews each error page (e.g. /error/503).
function Root() {
  const path = window.location.pathname;
  if (path === "/") return <App />;

  const preview = path.match(/^\/error\/(.+)$/);
  if (import.meta.env.DEV && preview && ERROR_CODES.includes(decodeURIComponent(preview[1]))) {
    return <ErrorPage code={decodeURIComponent(preview[1])} />;
  }
  return <ErrorPage code="404" />;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <Root />
    </ErrorBoundary>
  </StrictMode>,
);
