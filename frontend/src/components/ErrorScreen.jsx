import { useEffect, useState } from "react";

// Animated ASCII error scenes. Every scene shares a bobbing error code and
// twinkling stars; the messenger bird below acts out what went wrong.

const W = 56;
const H = 15;
const FPS = 12;
const LOOP_SECONDS = 9;
const DROP_AT = 0.4; // fraction of the loop when the bird lets go (404)
const FALL_SECONDS = 1.8;

const GLYPHS = {
  0: ["█████", "█   █", "█   █", "█   █", "█████"],
  3: ["█████", "    █", "█████", "    █", "█████"],
  4: ["█   █", "█   █", "█████", "    █", "    █"],
  5: ["█████", "█    ", "█████", "    █", "█████"],
  "!": ["  █  ", "  █  ", "  █  ", "     ", "  █  "],
};
const TWINKLE = [".", "·", "+", "*", "+", "·"];
const LETTER = "[\\/]";

// Small deterministic PRNG so the star field is the same on every render.
function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const rand = seeded(7);
const STARS = Array.from({ length: 22 }, () => ({
  x: Math.floor(rand() * W),
  y: Math.floor(rand() * 8),
  phase: rand() * TWINKLE.length,
  speed: 1 + rand() * 2,
}));

// --- Scenes: each draws the bird and returns the status text -----------------

// 404 and crashes: the bird flies past and drops its letter.
function lostLetter({ put, text, t, ground }) {
  const p = (t % LOOP_SECONDS) / LOOP_SECONDS;
  const birdX = Math.round(-4 + (W + 8) * p);
  const birdY = 9 + Math.round(Math.sin(t * 3) * 0.6);
  if (Math.floor(t * 6) % 2 === 0) text(birdX, birdY - 1, "\\ /", "bird");
  else text(birdX, birdY + 1, "/ \\", "bird");
  text(birdX, birdY, "(o", "bird");
  put(birdX + 2, birdY, ">", "beak");

  const dropX = Math.round(-4 + (W + 8) * DROP_AT);
  const sinceDrop = (p - DROP_AT) * LOOP_SECONDS;
  if (sinceDrop < 0) {
    put(birdX + 1, birdY + 1, "|", "string");
    text(birdX, birdY + 2, LETTER, "letter");
    return "in transit";
  }
  const fall = Math.min(sinceDrop / FALL_SECONDS, 1);
  const startY = 11;
  const y = Math.round(startY + (ground - 1 - startY) * fall * fall);
  const sway = fall < 1 ? Math.round(Math.sin(sinceDrop * 5) * 1.5) : 0;
  text(dropX + sway, y, LETTER, "letter");
  if (fall < 1) return "letter dropped";
  if (Math.floor(t * 1.5) % 2 === 0) put(dropX + 1, ground - 2, "?", "gap");
  return "letter lost";
}

// 403: the bird guards the letter and shakes its head.
function notYourLetter({ put, text, t, ground }) {
  const x = 22;
  const y = ground - 2;
  const shaking = t % 3 < 1.2;
  const facingLeft = shaking && Math.floor(t * 5) % 2 === 0;
  if (facingLeft) {
    put(x, y, "<", "beak");
    text(x + 1, y, "o)", "bird");
  } else {
    text(x, y, "(o", "bird");
    put(x + 2, y, ">", "beak");
  }
  text(x, y + 1, "/ \\", "bird");
  text(x + 5, y + 1, LETTER, "letter");
  if (shaking) text(x - 1, y - 1, "nope!", "gap");
  return "not your letter";
}

// 500: the bird spins, tangled in its own string.
function tangled({ put, text, t, ground }) {
  const x = 25;
  const y = ground - 3;
  for (let k = 0; k < 12; k++) {
    const angle = t * 3 + (k * Math.PI * 2) / 12;
    put(x + 1 + Math.round(Math.cos(angle) * 5), y + Math.round(Math.sin(angle) * 1.6), "~", "string");
  }
  const frames = ["(o>", "(o)", "<o)", "(o)"];
  const frame = frames[Math.floor(t * 4) % frames.length];
  text(x, y, frame, "bird");
  if (frame[0] === "<") put(x, y, "<", "beak");
  if (frame[2] === ">") put(x + 2, y, ">", "beak");
  if (Math.floor(t * 3) % 3 === 0) put(x + 7, y - 2, "*", "gap");
  if (Math.floor(t * 3) % 3 === 1) put(x - 5, y + 1, "*", "gap");
  text(x + 9, ground - 1, LETTER, "letter");
  return "tangled up";
}

// 503: the bird naps in its nest, using the letter as a pillow.
function resting({ put, text, t, ground }) {
  const x = 16;
  text(x, ground - 1, "\\_____/", "string");
  text(x + 2, ground - 2, "(-", "bird");
  put(x + 4, ground - 2, ">", "beak");
  text(x + 8, ground - 1, LETTER, "letter");
  for (let k = 0; k < 3; k++) {
    const phase = (t * 0.6 + k / 3) % 1;
    const step = Math.floor(phase * 3);
    put(x + 5 + step, ground - 3 - step, phase < 0.5 ? "z" : "Z", "status");
  }
  return "messenger resting";
}

const SCENES = { 403: notYourLetter, 500: tangled, 503: resting };

function buildFrame(code, t) {
  const grid = Array.from({ length: H }, () =>
    Array.from({ length: W }, () => ({ ch: " ", cls: "" })),
  );
  const put = (x, y, ch, cls) => {
    if (x >= 0 && x < W && y >= 0 && y < H) grid[y][x] = { ch, cls };
  };
  const text = (x, y, str, cls) =>
    [...str].forEach((ch, i) => ch !== " " && put(x + i, y, ch, cls));

  const glyphs = [...code].map((c) => GLYPHS[c] || GLYPHS["!"]);
  const width = glyphs.length * 5 + (glyphs.length - 1) * 2;
  const left = Math.floor((W - width) / 2);

  // Stars twinkle by cycling through characters at their own speed; none sit
  // in the area the error code bobs through.
  for (const star of STARS) {
    if (star.x >= left - 2 && star.x <= left + width + 2) continue;
    const index = Math.floor(t * star.speed + star.phase) % TWINKLE.length;
    put(star.x, star.y, TWINKLE[index], "star");
  }

  // Big error code; each glyph bobs on its own sine wave, with a drop shadow.
  glyphs.forEach((glyph, i) => {
    const x0 = left + i * 7;
    const y0 = 1 + Math.round(Math.sin(t * 2 + i * 0.9));
    const color = `digit${i % 3}`;
    glyph.forEach((row, dy) =>
      [...row].forEach((ch, dx) => {
        if (ch === " ") return;
        if (grid[y0 + dy + 1]?.[x0 + dx + 1]?.cls !== color) {
          put(x0 + dx + 1, y0 + dy + 1, "░", "shade");
        }
        put(x0 + dx, y0 + dy, ch, color);
      }),
    );
  });

  const ground = H - 1;
  for (let x = 0; x < W; x++) put(x, ground, "─", "ground");

  const scene = SCENES[code] || lostLetter;
  const status = `${scene({ put, text, t, ground })}${".".repeat(Math.floor(t * 1.5) % 4).padEnd(3)}`;
  text(W - status.length - 2, ground - 1, status, "status");

  // Merge neighbouring cells with the same colour into spans.
  return grid.map((row) =>
    row.reduce((spans, cell) => {
      const last = spans[spans.length - 1];
      if (last && last.cls === cell.cls) last.text += cell.ch;
      else spans.push({ cls: cell.cls, text: cell.ch });
      return spans;
    }, []),
  );
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function AsciiScene({ code }) {
  // Without animation, show a representative moment (the 404 letter mid-fall).
  const [t, setT] = useState(LOOP_SECONDS * DROP_AT + FALL_SECONDS / 2);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    let frame;
    let last = 0;
    const start = performance.now();
    const tick = (now) => {
      if (now - last >= 1000 / FPS) {
        last = now;
        setT((now - start) / 1000);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <pre className="ascii-scene" aria-hidden="true">
      {buildFrame(code, t).map((spans, y) => (
        <span key={y}>
          {spans.map((span, i) => (
            <span key={i} className={span.cls ? `a-${span.cls}` : undefined}>
              {span.text}
            </span>
          ))}
          {"\n"}
        </span>
      ))}
    </pre>
  );
}

export default function ErrorScreen({ code, title, message, action }) {
  return (
    <main className="error-screen">
      <AsciiScene code={code} />
      <h1>{title}</h1>
      <p>{message}</p>
      {action}
    </main>
  );
}

// --- Ready-made pages ----------------------------------------------------------

const homeLink = (
  <a className="error-action" href="/">
    ← Back home
  </a>
);
const retryButton = (
  <button type="button" className="error-action" onClick={() => window.location.reload()}>
    Try again
  </button>
);

const PAGES = {
  404: {
    title: "Page not found",
    message: "This page got lost somewhere between time zones.",
    action: homeLink,
  },
  403: {
    title: "Not your letter",
    message: "This belongs to a connection you're not part of.",
    action: homeLink,
  },
  500: {
    title: "Something went wrong on our end",
    message: "Our messenger got tangled up. Please try again in a moment.",
    action: retryButton,
  },
  503: {
    title: "Can't reach the server",
    message: "Our messenger is resting. The server isn't available right now.",
    action: retryButton,
  },
  "!": {
    title: "Something went wrong",
    message: "Our messenger dropped this one. Please try again.",
    action: retryButton,
  },
};

export const ERROR_CODES = Object.keys(PAGES);

export function ErrorPage({ code }) {
  const page = PAGES[code] || PAGES[404];
  return <ErrorScreen code={PAGES[code] ? code : "404"} {...page} />;
}
