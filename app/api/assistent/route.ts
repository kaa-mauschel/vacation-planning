import { clientFor, askJson, errorResponse, AiError } from "@/lib/server/claude";

// KI-Reiseassistent: beantwortet Fragen zur Reise (der Kontext kommt vom Gerät)
// und schlägt auf Wunsch konkrete Änderungen vor, die man mit einem Tipp übernimmt.

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["antwort", "aktionen"],
  properties: {
    antwort: { type: "string", description: "Antwort an die Reisenden, Deutsch, freundlich, knapp (max. ca. 150 Wörter), einfache Aufzählungen erlaubt" },
    aktionen: {
      type: "array",
      description: "Nur wenn sinnvoll: konkrete Vorschläge zum Übernehmen in die Reise. Sonst leer.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["typ", "kategorie", "name", "ort", "notiz", "datum", "uhrzeit"],
        properties: {
          typ: { type: "string", enum: ["highlight", "tagesplan"], description: "highlight = zur Ideenliste hinzufügen; tagesplan = an einem Tag einplanen" },
          kategorie: { type: "string", enum: ["mustdo", "aktivitaet", "essen"] },
          name: { type: "string" },
          ort: { type: "string", description: "Ort, Land – für die Karte" },
          notiz: { type: "string", description: "1 Satz, warum" },
          datum: { type: "string", description: "YYYY-MM-DD bei typ=tagesplan, sonst leer" },
          uhrzeit: { type: "string", description: "HH:MM oder leer" },
        },
      },
    },
  },
};

type Msg = { role: "user" | "assistant"; content: string };

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null) as { messages?: Msg[]; kontext?: string; standort?: { lat: number; lon: number } | null; heute?: string; userKey?: string } | null;
    if (!body?.messages?.length) throw new AiError("Keine Nachricht.");
    const client = await clientFor(req, body.userKey);
    const messages = body.messages.slice(-12).map((m) => ({ role: m.role === "assistant" ? "assistant" as const : "user" as const, content: String(m.content).slice(0, 4000) }));
    if (messages[0].role !== "user") messages.shift();
    const standort = body.standort ? `\nAktueller Standort der Reisenden: ${body.standort.lat.toFixed(4)}, ${body.standort.lon.toFixed(4)} (für Vorschläge in der Nähe).` : "";
    const system = `Du bist der Reiseassistent in einer Urlaubsplaner-App. Du kennst die Reiseplanung unten und hilfst bei Fragen, Empfehlungen (Restaurants, Ausflüge, Alternativen bei schlechtem Wetter), Tagesplänen und Routen.
Regeln:
- Antworte auf Deutsch, konkret und kurz. Nenne echte, existierende Orte. Wenn du unsicher bist (Öffnungszeiten, Preise), sag das.
- Berücksichtige Vorlieben, Ernährung, Kinder und Unterkünfte aus der Planung.
- Wenn die Reisenden etwas planen, ändern oder vorgeschlagen haben möchten, liefere passende "aktionen" (höchstens 8). Bei reinen Fragen bleibt "aktionen" leer.
- Für Routen-Optimierung: schlage eine sinnvolle Reihenfolge vor (kurze Wege) und gib die Tagesplan-Einträge als aktionen mit Datum und Uhrzeit zurück.
- Heute ist ${body.heute || new Date().toISOString().slice(0, 10)}.${standort}

Reiseplanung:
${String(body.kontext || "(keine Daten)").slice(0, 14000)}`;
    const out = await askJson<{ antwort: string; aktionen: unknown[] }>(client, { system, messages, schema: SCHEMA, effort: "medium" });
    return Response.json(out);
  } catch (e) {
    return errorResponse(e);
  }
}
