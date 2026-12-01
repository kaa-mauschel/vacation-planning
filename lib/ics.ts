// Erinnerungen: Minuten vor Beginn (negativ = nach Beginn, z. B. -540 = 9 Uhr am ganztägigen Termin)
// Kalender-Export (.ics) für Buchungen, Fristen und die Reise selbst – mit
// Erinnerungen. Das Handy übernimmt die Termine in den eigenen Kalender und
// erinnert dann zuverlässig, auch ohne dass die App offen ist.

export type CalEvent = { uid: string; title: string; date: string; time?: string; endDate?: string; endTime?: string; location?: string; note?: string; alarmsMin?: number[] };

const pad = (n: number) => String(n).padStart(2, "0");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (m) => `\\${m}`);
const d8 = (iso: string) => iso.replace(/-/g, "");
const nextDay = (iso: string) => { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + 1); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; };
const addHour = (iso: string, t: string) => { const d = new Date(`${iso}T${t}:00`); d.setHours(d.getHours() + 1); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`; };

export function buildIcs(events: CalEvent[], calName = "Urlaubsplaner") {
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Urlaubsplaner//DE", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${esc(calName)}`];
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.uid}@urlaubsplaner`, `DTSTAMP:${stamp}`, `SUMMARY:${esc(e.title)}`);
    if (e.time) {
      lines.push(`DTSTART:${d8(e.date)}T${e.time.replace(":", "")}00`);
      lines.push(`DTEND:${e.endTime ? `${d8(e.endDate || e.date)}T${e.endTime.replace(":", "")}00` : addHour(e.date, e.time)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${d8(e.date)}`, `DTEND;VALUE=DATE:${nextDay(e.endDate || e.date)}`);
    }
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`);
    if (e.note) lines.push(`DESCRIPTION:${esc(e.note)}`);
    for (const m of e.alarmsMin || []) lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, m >= 0 ? `TRIGGER:-PT${m}M` : `TRIGGER:PT${-m}M`, "END:VALARM");
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadIcs(filename: string, ics: string) {
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename.replace(/[^\w.\- äöüÄÖÜß]/g, "_");
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Buchung -> Kalendertermine (inkl. Stornofrist & Online-Check-in)
export function bookingEvents(id: string, d: Record<string, any>, title: string): CalEvent[] {
  const out: CalEvent[] = [];
  const nr = d.nummer ? `Buchungsnr. ${d.nummer}` : "";
  const note = [d.anbieter, d.verbindung, nr, d.sitz && `Platz ${d.sitz}`, d.details].filter(Boolean).join("\n");
  if (d.datum && d.typ === "mietwagen") {
    out.push({ uid: `${id}-ab`, title: `🚗 Abholung: ${title}`, date: d.datum, time: d.zeit, location: d.von, note, alarmsMin: d.zeit ? [120] : [1440 - 540] });
    if (d.bisDatum) out.push({ uid: `${id}-rueck`, title: `🚗 Rückgabe: ${title}`, date: d.bisDatum, time: d.bisZeit, location: d.nach || d.von, note, alarmsMin: d.bisZeit ? [180] : [1440 - 540] });
  } else if (d.datum) {
    const icon = { flug: "✈️", zug: "🚆", faehre: "⛴️", bus: "🚌", ticket: "🎟️" }[d.typ as string] || "📌";
    out.push({ uid: id, title: `${icon} ${title}`, date: d.datum, time: d.zeit, endDate: d.bisDatum, endTime: d.bisZeit, location: d.von && d.nach ? `${d.von} → ${d.nach}` : d.von, note, alarmsMin: d.zeit ? [24 * 60, d.typ === "flug" ? 180 : 60] : [1440 - 540] });
  }
  if (d.storno) out.push({ uid: `${id}-storno`, title: `⏰ Letzter Tag kostenlos stornieren: ${title}`, date: d.storno, note: nr, alarmsMin: [3 * 1440 - 540, 1440 - 540] }); // 3 Tage und 1 Tag vorher, jeweils 9 Uhr
  if (d.checkin) out.push({ uid: `${id}-checkin`, title: `✈️ Online-Check-in: ${title}`, date: d.checkin, note: nr, alarmsMin: [-540] }); // am Tag um 9 Uhr
  return out;
}
