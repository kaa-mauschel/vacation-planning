// Wach-Halter: Vercel ruft diese Adresse einmal täglich auf (siehe vercel.json).
// Eine winzige Anfrage an Supabase sorgt dafür, dass das kostenlose Projekt nicht
// wegen Inaktivität pausiert wird. Es werden keine Daten gelesen (die Sicherheits-
// regeln liefern ohne Anmeldung ohnehin nichts zurück).
export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const schema = process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || "public";
  if (!url || !key) return Response.json({ ok: false, reason: "Supabase nicht konfiguriert" }, { status: 500 });
  try {
    const res = await fetch(`${url}/rest/v1/projects?select=id&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Accept-Profile": schema },
      cache: "no-store",
    });
    return Response.json({ ok: res.ok, status: res.status, at: new Date().toISOString() });
  } catch (e) {
    return Response.json({ ok: false, reason: String(e) }, { status: 502 });
  }
}
