"use client";

import { useEffect, useState } from "react";
import { flushQueue, getQueue, QUEUE_EVENT } from "@/lib/offline";
import { CloudOff, RefreshCw, Check } from "lucide-react";

// Gleicht offline gemachte Änderungen automatisch ab und zeigt einen kleinen Hinweis,
// solange kein Netz da ist oder noch Änderungen ausstehen.
export default function OfflineSync() {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [justSynced, setJustSynced] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    setPending(getQueue().length);
    const sync = async () => {
      const before = getQueue().length;
      if (!before) return;
      const left = await flushQueue();
      if (before && !left) { setJustSynced(true); setTimeout(() => setJustSynced(false), 2500); }
    };
    const onOnline = () => { setOnline(true); sync(); };
    const onOffline = () => setOnline(false);
    const onQueue = () => setPending(getQueue().length);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(QUEUE_EVENT, onQueue);
    // beim Start und zusätzlich regelmäßig nachsehen (iOS meldet "online" nicht immer zuverlässig)
    sync();
    const t = setInterval(() => { if (navigator.onLine) sync(); }, 30000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(QUEUE_EVENT, onQueue);
      clearInterval(t);
    };
  }, []);

  if (online && !pending && !justSynced) return null;
  const text = !online
    ? pending ? `Offline – ${pending} ${pending === 1 ? "Änderung wird" : "Änderungen werden"} später gespeichert` : "Offline – du siehst den zuletzt geladenen Stand"
    : justSynced ? "Alles abgeglichen" : `${pending} ${pending === 1 ? "Änderung wird" : "Änderungen werden"} gespeichert…`;
  const Icon = !online ? CloudOff : justSynced ? Check : RefreshCw;

  return (
    <div style={{ position: "fixed", top: "calc(10px + env(safe-area-inset-top))", left: 0, right: 0, zIndex: 200, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
    <div role="status" aria-live="polite" className="fade-up"
      style={{
        display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 99, maxWidth: "calc(100% - 32px)",
        background: !online ? "#3A2A1C" : "var(--ink)", color: !online ? "#FFD8B0" : "var(--bg)", fontSize: 13, fontWeight: 700, boxShadow: "var(--shadow-lg)" }}>
      <Icon size={15} className={online && !justSynced ? "animate-spin" : undefined} />
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{text}</span>
    </div>
    </div>
  );
}
