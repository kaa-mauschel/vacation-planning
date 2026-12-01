import { clientFor, askJson, errorResponse, AiError } from "@/lib/server/claude";

// „Perfekter Urlaubstag“: kompletter Tagesplan aus Wetter, Unterkunft, Favoriten,
// offenen Highlights, Restaurants in der Nähe und gewünschtem Aktivitätsniveau.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["titel", "ueberblick", "eintraege"],
  properties: {
    titel: { type: "string", description: "kurzer, schöner Titel für den Tag, z. B. 'Küste & Tapas'" },
    ueberblick: { type: "string", description: "1–2 Sätze, warum der Plan so ist (Wetter, Wege)" },
    eintraege: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["uhrzeit", "titel", "art", "refId", "ort", "notiz", "kategorie"],
        properties: {
          uhrzeit: { type: "string", description: "HH:MM" },
          titel: { type: "string" },
          art: { type: "string", enum: ["programm", "essen", "pause"] },
          refId: { type: "string", description: "ID aus den Kandidaten (Highlight-ID oder osm:…), sonst leer" },
          ort: { type: "string", description: "Ort, Land – bei neuen Vorschlägen für die Karte" },
          notiz: { type: "string", description: "1 kurzer Satz (Tipp, Dauer)" },
          kategorie: { type: "string", enum: ["mustdo", "aktivitaet", "essen", ""] },
        },
      },
    },
  },
};

export async function POST(req: Request) {
  try {
    const b = await req.json().catch(() => null) as { kontext?: string; niveau?: string; wunsch?: string; userKey?: string } | null;
    if (!b?.kontext) throw new AiError("Es fehlen Angaben zum Tag.");
    const client = await clientFor(req, b.userKey);
    const niveau = { entspannt: "entspannt: 2 Programmpunkte, lange Pausen, ausschlafen", ausgewogen: "ausgewogen: 3 Programmpunkte mit Pausen", aktiv: "aktiv: 4–5 Programmpunkte, früher Start" }[b.niveau || "ausgewogen"] || "ausgewogen";
    const system = `Du planst einen perfekten Urlaubstag für eine Reise-App. Antworte auf Deutsch.
Regeln:
- Aktivitätsniveau: ${niveau}.
- Plane Frühstück (wenn sinnvoll), Mittagessen und Abendessen ein. Bevorzuge Restaurants aus den Kandidaten (refId "osm:…"), achte auf Ernährungsvorlieben.
- Nutze vorrangig Favoriten (♥) und offene Highlights aus den Kandidaten mit ihrer refId. Neue Orte nur, wenn sie wirklich passen (dann refId leer und "ort" ausfüllen) – nur real existierende Orte.
- Kurze Wege: Orte in einer geografisch sinnvollen Reihenfolge (Entfernungen zur Unterkunft stehen dabei).
- Wetter: Bei Regen drinnen; bei Hitze ab 30 °C Aktivitäten draußen morgens und abends, mittags Schatten/drinnen/Pause; bei Wind keine Bootstouren.
- Bereits geplante Einträge des Tages respektieren (nicht doppelt planen, Zeiten freihalten).
- 5–9 Einträge, chronologisch, realistische Uhrzeiten mit Fahrzeit.`;
    const content = `${b.kontext.slice(0, 12000)}${b.wunsch ? `\n\nBesondere Wünsche: ${b.wunsch.slice(0, 400)}` : ""}`;
    const out = await askJson(client, { system, messages: [{ role: "user", content }], schema: SCHEMA, effort: "medium" });
    return Response.json(out);
  } catch (e) {
    return errorResponse(e);
  }
}
