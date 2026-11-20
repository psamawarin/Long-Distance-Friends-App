// frontend/src/components/Pigeon.jsx
export default function Pigeon({ className }) {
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