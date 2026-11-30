"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { STYLE } from "@/lib/style";
import { loadProfiles, type Profile } from "@/lib/profiles";
import { X, Copy, Check, Users, PenLine, User as UserIcon } from "lucide-react";

export default function ShareProject({ inviteCode, projectId, onClose }: { inviteCode: string; projectId: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [activeCount, setActiveCount] = useState<number | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);

  useEffect(() => {
    (async () => {
      const { data: memberRows, count } = await supabase
        .from("project_members")
        .select("user_id", { count: "exact" })
        .eq("project_id", projectId);
      setMemberCount(count ?? null);

      const userIds = (memberRows || []).map((r: any) => r.user_id).filter(Boolean);
      const profileMap = await loadProfiles(userIds);
      setMembers(userIds.map((id: string) => profileMap[id] || { id, display_name: null, avatar_url: null }));

      const { data: rows } = await supabase.from("items").select("created_by").eq("project_id", projectId);
      const distinctContributors = new Set((rows || []).map((r: any) => r.created_by).filter(Boolean));
      setActiveCount(distinctContributors.size);
    })();
  }, [projectId]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(32,48,43,0.4)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: STYLE.paper, borderRadius: "20px 20px 0 0", padding: 22, width: "100%", maxWidth: 420, boxSizing: "border-box" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <span style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18 }}>Mitreisende einladen</span>
          <button onClick={onClose} style={{ background: "none", border: "none" }}><X size={20} color="var(--muted)" /></button>
        </div>

        {memberCount !== null && (
          <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
            <div style={{ flex: 1, background: STYLE.paperDim, borderRadius: 12, padding: "12px 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--sub)" }}>
                <Users size={14} />
                <span style={{ fontSize: 11.5, fontWeight: 600 }}>Beigetreten</span>
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800, marginTop: 4 }}>{memberCount}</div>
            </div>
            <div style={{ flex: 1, background: STYLE.paperDim, borderRadius: 12, padding: "12px 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--sub)" }}>
                <PenLine size={14} />
                <span style={{ fontSize: 11.5, fontWeight: 600 }}>Haben eingetragen</span>
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800, marginTop: 4 }}>{activeCount ?? "…"}</div>
            </div>
          </div>
        )}

        {members.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
            {members.map((m) => (
              <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {m.avatar_url ? (
                  <img src={m.avatar_url} alt="" style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
                ) : (
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: STYLE.paperDim, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <UserIcon size={15} color="var(--faint)" />
                  </div>
                )}
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>{m.display_name || "Noch kein Name hinterlegt"}</span>
              </div>
            ))}
          </div>
        )}

        <p style={{ fontSize: 13.5, color: "var(--sub)", marginBottom: 14 }}>
          Teile diesen Code – jede Person meldet sich in der App an, tippt auf "Beitreten" und gibt ihn ein.
          Alle sehen dann dieselben Inhalte und können sie gemeinsam bearbeiten.
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: STYLE.paperDim, borderRadius: 12, padding: "14px 16px" }}>
          <span style={{ fontFamily: "inherit", fontSize: 20, fontWeight: 700, flex: 1, letterSpacing: 1 }}>{inviteCode}</span>
          <button onClick={handleCopy} style={{ background: "var(--primary)", border: "none", color: "var(--primary-t)", borderRadius: 8, padding: "8px 12px", display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600 }}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Kopiert" : "Kopieren"}
          </button>
        </div>
      </div>
    </div>
  );
}
