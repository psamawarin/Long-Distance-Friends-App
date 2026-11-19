import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import { getCurrentUser } from "./api.js";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import "./styles.css";

// Minimal page switching without a router library. Logged-in users see Home;
// everyone else sees Login or Signup.
function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("loading");
  const [notice, setNotice] = useState("");
  const [warning, setWarning] = useState("");

  useEffect(() => {
    getCurrentUser()
      .then((current) => {
        setUser(current);
        setPage(current ? "home" : "login");
      })
      .catch((err) => {
        // If the session can't be checked, treat the user as logged out but
        // keep the pages usable and say why.
        setWarning(`Could not check your login: ${err.message}`);
        setPage("login");
      });
  }, []);

  function showPage(next, message = "") {
    setNotice(message);
    setWarning("");
    setPage(next);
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

  if (page === "signup") {
    return (
      <Signup
        onSignedUp={() => showPage("login", "Account created. Please log in.")}
        onShowLogin={() => showPage("login")}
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
    />
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
