// Leitet aus einem Wettercode + Temperatur einen kurzen, hilfreichen Packliste-Hinweis ab.

export function hintForWeather(code: number, tempMax: number): string | null {
  // Regen/Schauer/Gewitter
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(code)) {
    return "🌧️ Regen erwartet – Regenjacke oder Schirm nicht vergessen.";
  }
  // Schnee
  if ([71, 73, 75].includes(code)) {
    return "❄️ Schnee erwartet – warme, wasserdichte Kleidung einpacken.";
  }
  // Nebel
  if ([45, 48].includes(code)) {
    return "🌫️ Nebel möglich – auf der Fahrt vorsichtig sein.";
  }
  // Hitze
  if (tempMax >= 28) {
    return "☀️ Es wird heiß – Sonnencreme, Kopfbedeckung und viel Wasser einplanen.";
  }
  // Kälte
  if (tempMax <= 8) {
    return "🧥 Es wird kalt – warme Kleidung nicht vergessen.";
  }
  return null;
}
