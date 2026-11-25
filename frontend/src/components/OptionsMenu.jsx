import { useEffect, useRef, useState } from "react";

// A "⋯" button that opens a small list of actions.
// Closes on an outside click or Escape (which returns focus to the button).
// items: [{ label, onSelect, danger? }]
export default function OptionsMenu({ label, items, disabled = false, className = "" }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className={`options-menu ${className}`.trim()} ref={rootRef}>
      <button
        ref={toggleRef}
        type="button"
        className="menu-toggle"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        disabled={disabled}
      >
        ⋯
      </button>
      {open && (
        <div className="menu-popover">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              className={item.danger ? "danger" : undefined}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
