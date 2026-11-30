"use client";

import { useEffect, useState } from "react";
import { getDocument, type DocFile } from "@/lib/documents";
import { btnPrimary, btnSecondary } from "@/lib/style";
import Sheet from "./Sheet";
import { Download, Share2, CheckCircle2, Loader2 } from "lucide-react";

// Zeigt ein angehängtes Dokument (Foto direkt, PDF eingebettet) – vom Gerät,
// wenn es dort schon liegt, sonst wird es geladen und für offline gespeichert.
export default function DocViewer({ file, onClose }: { file: DocFile; onClose: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let objectUrl = "";
    getDocument(file)
      .then((b) => { const typed = b.type ? b : new Blob([b], { type: file.type }); setBlob(typed); objectUrl = URL.createObjectURL(typed); setUrl(objectUrl); })
      .catch((e) => setError(e.message));
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [file]);

  const canShare = typeof navigator !== "undefined" && !!blob && "canShare" in navigator && navigator.canShare?.({ files: [new File([blob], file.name, { type: file.type })] });
  const share = async () => {
    if (!blob) return;
    try { await navigator.share({ files: [new File([blob], file.name, { type: file.type })], title: file.name }); } catch {}
  };
  const isImage = file.type.startsWith("image/");

  return (
    <Sheet title={file.name} onClose={onClose}>
      {!url && !error && <div style={{ display: "flex", justifyContent: "center", padding: 40, color: "var(--muted)" }}><Loader2 className="animate-spin" /></div>}
      {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 14.5 }}>{error}</p>}
      {url && (
        <>
          {isImage ? (
            <img src={url} alt={file.name} style={{ width: "100%", borderRadius: 14, display: "block" }} />
          ) : (
            <iframe src={url} title={file.name} style={{ width: "100%", height: "60vh", border: "1px solid var(--line)", borderRadius: 14, background: "#fff" }} />
          )}
          <p style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--muted)", margin: "10px 0 0" }}>
            <CheckCircle2 size={14} color="var(--aqua)" /> Auf diesem Gerät gespeichert – klappt auch offline.
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
            {canShare && <button onClick={share} style={{ ...btnPrimary, flex: 1 }}><Share2 size={17} /> Teilen / Sichern</button>}
            <a href={url} download={file.name} style={{ ...(canShare ? btnSecondary : btnPrimary), flex: 1, textDecoration: "none" }}><Download size={17} /> {isImage ? "Speichern" : "PDF öffnen"}</a>
          </div>
        </>
      )}
    </Sheet>
  );
}
