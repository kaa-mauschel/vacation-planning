"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { FONT_DISPLAY } from "@/lib/style";

// Einheitliches "Bottom Sheet" für alle Dialoge (Neuer Urlaub, Bearbeiten, Beitreten …).
// Schließt per X, Tipp auf den Hintergrund oder Escape-Taste.
export default function Sheet({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  // Direkt in <body> rendern: so liegt der Dialog immer über Navigation & Inhalt,
  // auch wenn er aus einem animierten Bereich heraus geöffnet wird.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  if (!mounted) return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(10,16,14,0.45)", backdropFilter: "blur(2px)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 100 }}
    >
      <div
        className="sheet"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--card)", borderRadius: "24px 24px 0 0", width: "100%", maxWidth: 480,
          padding: "10px 20px calc(20px + env(safe-area-inset-bottom))", maxHeight: "92vh", overflowY: "auto",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        <div style={{ width: 36, height: 4, borderRadius: 4, background: "var(--line)", margin: "0 auto 14px" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 21, margin: 0 }}>{title}</h2>
          <button onClick={onClose} aria-label="Schließen" style={{ width: 34, height: 34, borderRadius: "50%", border: "none", background: "var(--bg2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <X size={18} color="var(--sub)" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
