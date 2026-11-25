// frontend/src/components/Pigeon.jsx
// By default the pigeon is tilted and runs off the bottom (the sign-up/login
// "peeking" pose). `upright` draws a straight, whole rounded rectangle instead.
export default function Pigeon({ className, upright = false }) {
  if (upright) {
    return (
      <svg viewBox="0 0 300 360" className={className} aria-hidden="true">
        {/* body */}
        <rect x="40" y="20" width="220" height="320" rx="40" fill="#C5B5CF" />
        {/* left eye */}
        <circle cx="110" cy="120" r="26" fill="#2D1B3D" />
        <circle cx="102" cy="111" r="11" fill="#E8E2EA" />
        {/* right eye */}
        <circle cx="190" cy="120" r="26" fill="#2D1B3D" />
        <circle cx="182" cy="111" r="11" fill="#E8E2EA" />
        {/* beak */}
        <polygon points="128,160 172,160 150,198" fill="#2D1B3D" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 300 360" className={className} aria-hidden="true">
      <g transform="rotate(-15 150 200)">
        {/* body */}
        <rect x="60" y="40" width="220" height="420" rx="40" fill="#C5B5CF" />
        {/* left eye */}
        <circle cx="115" cy="130" r="26" fill="#2D1B3D" />
        <circle cx="107" cy="121" r="11" fill="#E8E2EA" />
        {/* right eye */}
        <circle cx="215" cy="115" r="26" fill="#2D1B3D" />
        <circle cx="207" cy="106" r="11" fill="#E8E2EA" />
        {/* beak */}
        <polygon points="140,165 195,155 172,205" fill="#2D1B3D" />
      </g>
    </svg>
  );
}
