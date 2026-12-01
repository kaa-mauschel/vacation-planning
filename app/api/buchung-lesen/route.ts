import type Anthropic from "@anthropic-ai/sdk";
import { clientFor, askJson, errorResponse, AiError } from "@/lib/server/claude";

// Buchungsbestätigung auslesen: E-Mail-Text, PDF oder Foto -> strukturierte Buchungen
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const STR = { type: "string" };
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["buchungen"],
  properties: {
    buchungen: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["typ", "titel", "datum", "zeit", "bisDatum", "bisZeit", "von", "nach", "anbieter", "verbindung", "sitz", "nummer", "storno", "checkin", "details", "telefon", "link", "unterkunft"],
        properties: {
          typ: { type: "string", enum: ["flug", "zug", "faehre", "bus", "mietwagen", "ticket", "buchung", "unterkunft"] },
          titel: { ...STR, description: "kurzer Titel, z. B. 'Hinflug' oder Hotelname" },
          datum: { ...STR, description: "YYYY-MM-DD Abfahrt/Abholung/Check-in, sonst leer" },
          zeit: { ...STR, description: "HH:MM oder leer" },
          bisDatum: { ...STR, description: "YYYY-MM-DD Ankunft/Rückgabe/Check-out oder leer" },
          bisZeit: { ...STR, description: "HH:MM oder leer" },
          von: { ...STR, description: "Abflughafen/Startort/Abholort (IATA-Code bei Flügen ok)" },
          nach: { ...STR, description: "Ziel/Rückgabeort" },
          anbieter: STR, verbindung: { ...STR, description: "Flug-/Zugnummer" }, sitz: STR,
          nummer: { ...STR, description: "Buchungs-/Reservierungsnummer" },
          storno: { ...STR, description: "YYYY-MM-DD bis wann kostenlos stornierbar, sonst leer" },
          checkin: { ...STR, description: "YYYY-MM-DD ab wann Online-Check-in, sonst leer" },
          details: { ...STR, description: "wichtige Hinweise in 1–2 Sätzen (Gepäck, Adresse, Treffpunkt), Deutsch" },
          telefon: STR, link: STR,
          unterkunft: { type: "object", additionalProperties: false, required: ["name", "ort", "land", "verpflegung"], properties: { name: STR, ort: STR, land: STR, verpflegung: STR }, description: "nur bei typ=unterkunft, sonst leere Strings" },
        },
      },
    },
  },
};

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null) as { text?: string; file?: { data: string; type: string }; userKey?: string } | null;
    if (!body?.text?.trim() && !body?.file?.data) throw new AiError("Bitte Text einfügen oder eine Datei wählen.");
    if (body.file && body.file.data.length > 4_000_000) throw new AiError("Die Datei ist zu groß (max. ca. 3 MB).");
    const client = await clientFor(req, body.userKey);
    const content: Anthropic.Beta.BetaContentBlockParam[] = [];
    if (body.file?.data) {
      if (body.file.type === "application/pdf") content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: body.file.data } });
      else if (/^image\/(jpeg|png|webp|gif)$/.test(body.file.type)) content.push({ type: "image", source: { type: "base64", media_type: body.file.type as "image/jpeg", data: body.file.data } });
      else throw new AiError("Bitte ein PDF oder Foto wählen.");
    }
    content.push({ type: "text", text: `${body.text ? `Bestätigung:\n${body.text.slice(0, 20000)}\n\n` : ""}Lies alle Buchungen aus (Hin- und Rückflug getrennt). Unbekannte Felder leer lassen, nichts erfinden.` });
    const out = await askJson<{ buchungen: unknown[] }>(client, {
      system: "Du liest Buchungsbestätigungen (Flug, Bahn, Fähre, Mietwagen, Hotel, Tickets) aus und gibst die Daten strukturiert zurück. Datumsangaben im Format YYYY-MM-DD, Uhrzeiten HH:MM (Ortszeit wie angegeben).",
      messages: [{ role: "user", content }],
      schema: SCHEMA,
      effort: "low",
    });
    return Response.json(out);
  } catch (e) {
    return errorResponse(e);
  }
}
