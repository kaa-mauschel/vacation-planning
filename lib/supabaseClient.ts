import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;

// Optional: Die App kann ein bestehendes Supabase-Projekt mitbenutzen. Dann liegen ihre
// Tabellen in einem eigenen Bereich ("Schema", z. B. "urlaub") und kommen anderen Apps
// im selben Projekt nicht in die Quere. Ohne Angabe wird wie bisher "public" genutzt.
export const DB_SCHEMA = process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || "public";
// Speicherbereich für Profil- und Titelbilder
export const STORAGE_BUCKET = process.env.NEXT_PUBLIC_SUPABASE_BUCKET || "avatars";

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "Supabase-Umgebungsvariablen fehlen. Prüfe deine Vercel Environment Variables (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY)."
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  db: { schema: DB_SCHEMA as "public" },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
  },
});
