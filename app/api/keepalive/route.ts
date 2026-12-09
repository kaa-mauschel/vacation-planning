// Wach-Halter: Vercel ruft diese Adresse einmal täglich auf (siehe vercel.json).
// Zwei kleine Anfragen an Supabase (Datenbank + Anmeldedienst) sorgen dafür, dass
// das kostenlose Projekt nicht wegen Inaktivität pausiert wird. Es werden keine Daten
// gelesen (die Sicherheitsregeln liefern ohne Anmeldung ohnehin nichts zurück).
// Schlägt etwas fehl, antwortet die Route mit Fehlerstatus – so taucht es in den
// Vercel-Logs auf, statt unbemerkt zu bleiben. Zweite Absicherung:
// .github/workflows/keepalive.yml
export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const schema = process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || "public";
  if (!url || !key) return Response.json({ ok: false, reason: "Supabase nicht konfiguriert" }, { status: 500 });
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  try {
    const [db, auth] = await Promise.all([
      fetch(`${url}/rest/v1/projects?select=id&limit=1`, { headers: { ...headers, "Accept-Profile": schema }, cache: "no-store" }),
      fetch(`${url}/auth/v1/health`, { headers, cache: "no-store" }),
    ]);
    const ok = db.ok && auth.ok;
    const body = { ok, db: db.status, auth: auth.status, at: new Date().toISOString() };
    if (!ok) console.error("Keepalive fehlgeschlagen", body);
    return Response.json(body, { status: ok ? 200 : 502 });
  } catch (e) {
    console.error("Keepalive nicht erreichbar", e);
    return Response.json({ ok: false, reason: String(e) }, { status: 502 });
  }
}
