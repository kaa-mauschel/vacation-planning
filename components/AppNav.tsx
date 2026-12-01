"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Home, Compass, Luggage, Heart, User } from "lucide-react";
import FloatingNav from "./FloatingNav";

// Allgemeine Hauptnavigation – auf allen Hauptseiten gleich.
// Innerhalb einer Reise gibt es eine eigene Reise-Navigation.
export const APP_TABS = [
  { id: "start", label: "Start", href: "/projects", icon: Home },
  { id: "entdecken", label: "Entdecken", href: "/entdecken", icon: Compass },
  { id: "reisen", label: "Meine Reisen", href: "/reisen", icon: Luggage },
  { id: "merkliste", label: "Merkliste", href: "/merkliste", icon: Heart },
  { id: "profil", label: "Profil", href: "/settings", icon: User },
];

export default function AppNav() {
  const router = useRouter();
  const path = usePathname() || "";
  // Alle Tabs vorab laden, damit der Wechsel sofort passiert
  useEffect(() => { APP_TABS.forEach((t) => router.prefetch(t.href)); }, [router]);
  return (
    <FloatingNav
      label="Hauptnavigation"
      items={APP_TABS.map((t) => ({
        id: t.id,
        label: t.label,
        icon: t.icon,
        active: path === t.href || path.startsWith(t.href + "/") || (t.id === "reisen" && path.startsWith("/welt")),
        onClick: () => { if (path !== t.href) router.push(t.href); else window.scrollTo({ top: 0, behavior: "smooth" }); },
      }))}
    />
  );
}
