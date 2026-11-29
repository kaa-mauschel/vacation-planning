"use client";

import { useAppTheme } from "@/lib/appTheme";

// Hält das Farbschema app-weit synchron (z. B. wenn das Gerät abends in den
// Dunkelmodus wechselt und "Automatisch" gewählt ist).
export default function ThemeSync() {
  useAppTheme();
  return null;
}
