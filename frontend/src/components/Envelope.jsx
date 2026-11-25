// Envelope outline drawn in the current text colour.
export default function Envelope({ className }) {
  return (
    <svg className={className} viewBox="0 0 32 22" aria-hidden="true">
      <rect x="1.5" y="1.5" width="29" height="19" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M2.5 3 L16 13 L29.5 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
