"use client";

import Spot from "./Illustrations";
import HeartButton from "./HeartButton";
import { DEST_TINTS } from "./DestinationSheet";
import { artOf, type Merk } from "@/lib/merkliste";
import { DESTINATIONS } from "@/lib/destinations";
import { photoScrimBottom } from "@/lib/style";

// Karte eines Merkliste-Eintrags: Foto, sonst farbige Fläche mit Illustration
export default function MerkCard({ m, onOpen, onRemove, width = 168, height = 200 }: { m: Merk; onOpen: () => void; onRemove?: () => void; width?: number | string; height?: number }) {
  const art = artOf(m.art);
  const dest = m.destId ? DESTINATIONS.find((d) => d.id === m.destId) : undefined;
  const tintKey = dest?.kategorie || (art.spot === "kultur" ? "kultur" : art.spot === "strand" ? "strand" : art.spot === "natur" ? "natur" : art.spot === "roadtrip" ? "roadtrip" : art.spot === "essen" ? "wellness" : "stadt");
  return (
    <div className="lift" role="link" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === "Enter") onOpen(); }}
      style={{ position: "relative", width, height, borderRadius: 22, overflow: "hidden", cursor: "pointer", color: "#FFFFFF", background: m.image ? "var(--bg2)" : DEST_TINTS[tintKey] || DEST_TINTS.stadt, boxShadow: "var(--shadow)", flexShrink: 0 }}>
      {m.image ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          <span style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
        </>
      ) : (
        <span aria-hidden style={{ position: "absolute", right: 10, top: 44, display: "flex" }}><Spot name={dest?.kategorie || art.spot} size={64} /></span>
      )}
      <span style={{ position: "absolute", top: 10, left: 10, right: 10, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
        <span style={{ background: "rgba(10,21,32,0.45)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)", fontSize: 11, fontWeight: 800, padding: "4px 8px", borderRadius: 99, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "70%" }}>{art.label}</span>
        {onRemove && <HeartButton active onToggle={onRemove} label="Von der Merkliste entfernen" onPhoto size={34} />}
      </span>
      <span style={{ position: "absolute", left: 12, right: 12, bottom: 12 }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: 15, lineHeight: 1.2 }}>{m.name}</span>
        <span style={{ display: "block", fontSize: 12, opacity: 0.88, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {[m.ort, m.von ? `von ${m.von}` : ""].filter(Boolean).join(" · ") || "Gemerkt"}
        </span>
      </span>
    </div>
  );
}
