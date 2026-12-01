import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";

// Gemeinsame Basis aller KI-Funktionen auf dem Server:
// - zentraler Schlüssel ANTHROPIC_API_KEY (dann nur für angemeldete Nutzer)
// - sonst der eigene Schlüssel aus den Einstellungen (vom Gerät mitgeschickt)
// - einheitliche, verständliche Fehlermeldungen

export const MODEL = "claude-opus-5-5";

export async function isSignedIn(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return false;
  const sb = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.getUser(token);
  return !error && Boolean(data.user);
}

export class AiError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export async function clientFor(req: Request, userKey?: string) {
  const central = process.env.ANTHROPIC_API_KEY;
  if (central) {
    if (!(await isSignedIn(req))) throw new AiError("Bitte melde dich an, um die KI zu nutzen.", 401);
    return new Anthropic({ apiKey: central });
  }
  if (!userKey?.trim()) throw new AiError("Kein API-Key hinterlegt. Trag ihn im Profil unter „KI-Vorschläge“ ein.", 400);
  return new Anthropic({ apiKey: userKey.trim() });
}

// Anfrage mit strukturierter JSON-Antwort (Schema), Ablehnungs-Fallback und Fehlerübersetzung
export async function askJson<T>(client: Anthropic, opts: { system: string; messages: Anthropic.Beta.BetaMessageParam[]; schema: Record<string, unknown>; effort?: "low" | "medium" | "high"; maxTokens?: number }): Promise<T> {
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: opts.maxTokens || 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: opts.system,
      output_config: { effort: opts.effort || "low", format: { type: "json_schema", schema: opts.schema } },
      messages: opts.messages,
    });
    if (response.stop_reason === "refusal") throw new AiError("Dazu kann die KI leider nicht helfen.", 422);
    const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    return JSON.parse(text) as T;
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new AiError("Der API-Key ist ungültig.", 401);
    if (e instanceof Anthropic.RateLimitError) throw new AiError("Gerade zu viele Anfragen – bitte gleich nochmal versuchen.", 429);
    if (e instanceof Anthropic.BadRequestError) throw new AiError("Die Anfrage war zu groß oder ungültig.", 400);
    if (e instanceof Anthropic.APIError) throw new AiError(`KI-Fehler (${e.status ?? "?"}). Bitte später nochmal versuchen.`, 502);
    if (e instanceof SyntaxError) throw new AiError("Die KI-Antwort war unvollständig. Bitte nochmal versuchen.", 502);
    throw new AiError("Die KI ist gerade nicht erreichbar.", 502);
  }
}

export function errorResponse(e: unknown) {
  if (e instanceof AiError) return Response.json({ error: e.message }, { status: e.status });
  return Response.json({ error: "Unerwarteter Fehler." }, { status: 500 });
}
