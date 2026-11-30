"use client";

import { useState } from "react";

// Das kleine Herz zum Merken – mit einem kurzen "Pop", wenn man es antippt.
export default function HeartButton({
  active, onToggle, label, onPhoto = false, size = 40,
}: {
  active: boolean;
  onToggle: () => void;
  label: string;
  onPhoto?: boolean;
  size?: number;
}) {
  const [pop, setPop] = useState(0);
  return (
    <button
      onClick={(e) => { e.stopPropagation(); setPop((n) => n + 1); onToggle(); }}
      onKeyDown={(e) => e.stopPropagation()}
      aria-label={label}
      aria-pressed={active}
      style={{
        width: size, height: size, borderRadius: "50%", flexShrink: 0, padding: 0,
        display: "flex", alignItems: "center", justifyContent: "center",
        border: onPhoto ? "1px solid rgba(255,255,255,0.25)" : "none",
        background: onPhoto ? "rgba(10,21,32,0.35)" : active ? "color-mix(in srgb, var(--heart) 14%, transparent)" : "var(--chip)",
        backdropFilter: onPhoto ? "blur(10px)" : undefined,
        WebkitBackdropFilter: onPhoto ? "blur(10px)" : undefined,
      }}
    >
      <svg key={pop} className={pop ? "heart-pop" : undefined} width={size * 0.45} height={size * 0.45} viewBox="0 0 24 24" aria-hidden="true"
        fill={active ? "var(--heart)" : "none"} stroke={active ? "var(--heart)" : onPhoto ? "#FFFFFF" : "var(--muted)"} strokeWidth="2.2" strokeLinejoin="round">
        <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />
      </svg>
    </button>
  );
}
