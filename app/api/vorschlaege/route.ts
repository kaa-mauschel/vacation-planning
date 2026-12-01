import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";

// KI-Vorschläge serverseitig: Der zentrale Schlüssel (ANTHROPIC_API_KEY in Vercel)
// bleibt auf dem Server und ist nur für angemeldete Nutzer nutzbar. Ohne zentralen
// Schlüssel kann weiterhin der eigene Key aus den Einstellungen mitgeschickt werden.

export const dynamic = "force-dynamic";

const KINDS = {
  essen: "Restaurants, Cafés, Bäckereien und Eisdielen",
  aktivitaet: "Freizeitaktivitäten (z. B. Freibäder, Kletterparks, Reiten, Wasseraktivitäten)",
  mustdo: "Sehenswürdigkeiten und Programmpunkte (Must-Dos)",
  geheimtipp: "echte Geheimtipps abseits der Touristenmassen: versteckte Buchten, kleine Dörfer, ruhige Aussichtspunkte, lokale Lieblingsorte und besondere Erlebnisse (z. B. Sonnenuntergang-Spot, Markt der Einheimischen). Keine bekannten Hauptattraktionen. In 'note' kurz begründen, warum es ein Geheimtipp ist und wann man am besten hingeht",
} as const;
type Kind = keyof typeof KINDS;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["suggestions"],
  properties: {
    suggestions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "type", "group", "context", "note"],
        properties: {
          name: { type: "string" },
          type: { type: "string" },
          group: { type: "string", description: "Ort/Region, zu dem der Vorschlag gehört" },
          context: { type: "string", description: "Ort, Land (für die Kartensuche)" },
          note: { type: "string", description: "1-2 Sätze Beschreibung" },
        },
      },
    },
  },
};

// Ist ein zentraler Schlüssel hinterlegt? (für den Hinweis in den Einstellungen)
export async function GET() {
  return Response.json({ central: Boolean(process.env.ANTHROPIC_API_KEY) });
}

async function isSignedIn(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return false;
  const sb = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.getUser(token);
  return !error && Boolean(data.user);
}

export async function POST(req: Request) {
  let body: { projectName?: string; routeContext?: string; kind?: string; userKey?: string; vorlieben?: string };
  try { body = await req.json(); } catch { return Response.json({ error: "Ungültige Anfrage." }, { status: 400 }); }

  const kind = body.kind as Kind;
  if (!(kind in KINDS)) return Response.json({ error: "Unbekannte Kategorie." }, { status: 400 });

  const central = process.env.ANTHROPIC_API_KEY;
  let apiKey = body.userKey?.trim() || "";
  if (central) {
    if (!(await isSignedIn(req))) return Response.json({ error: "Bitte melde dich an, um KI-Vorschläge zu nutzen." }, { status: 401 });
    apiKey = central;
  }
  if (!apiKey) return Response.json({ error: "Kein API-Key hinterlegt. Trag ihn in den Einstellungen ein." }, { status: 400 });

  const projectName = String(body.projectName || "").slice(0, 200);
  const routeContext = String(body.routeContext || "").slice(0, 1000);
  const vorlieben = String(body.vorlieben || "").slice(0, 600);
  const prompt = `Für einen Urlaub namens "${projectName}" mit dieser Route: ${routeContext || "(keine Route hinterlegt)"}.
Nenne 6-10 konkrete, realistische Vorschläge für: ${KINDS[kind]}.${vorlieben ? `\nBerücksichtige die Vorlieben der Reisenden: ${vorlieben}.` : ""}
"type" ist eine kurze Kategorie (z. B. "Restaurant", "Eisdiele", "Freibad"), "group" der Ort oder die Region, "context" "Ort, Land" für die Kartensuche, "note" 1-2 Sätze, warum es sich lohnt. Antworte auf Deutsch.`;

  const client = new Anthropic({ apiKey });
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal") return Response.json({ error: "Dazu kann die KI leider keine Vorschläge machen." }, { status: 422 });
    const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const parsed = JSON.parse(text);
    return Response.json({ suggestions: Array.isArray(parsed?.suggestions) ? parsed.suggestions : [] });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "Der API-Key ist ungültig." }, { status: 401 });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "Gerade zu viele Anfragen – bitte gleich nochmal versuchen." }, { status: 429 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: `KI-Fehler (${e.status ?? "?"}). Bitte später nochmal versuchen.` }, { status: 502 });
    if (e instanceof SyntaxError) return Response.json({ error: "Die KI hat keine verwertbare Liste geliefert. Bitte nochmal versuchen." }, { status: 502 });
    return Response.json({ error: "Die KI ist gerade nicht erreichbar." }, { status: 502 });
  }
}
