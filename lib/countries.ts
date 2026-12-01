// Länder-Infopaket: Notruf, Währung, Zeitzone, Steckdose, Trinkgeld und ein paar
// Sätze in der Landessprache. Schlüssel = Ländername (deutsch, kleingeschrieben).

export type CountryInfo = {
  name: string; iso2: string; notruf: string; extra?: string; waehrung: string; tz: string;
  stecker: string; trinkgeld: string; sprache: string;
  saetze: [string, string][]; // [Deutsch, Landessprache]
};

const P = (hallo: string, danke: string, bitte: string, sorry: string, rechnung: string, englisch: string): [string, string][] => [
  ["Hallo", hallo], ["Danke", danke], ["Bitte", bitte], ["Entschuldigung", sorry], ["Die Rechnung, bitte", rechnung], ["Sprechen Sie Englisch?", englisch],
];
const ES = P("Hola", "Gracias", "Por favor", "Perdón", "La cuenta, por favor", "¿Habla inglés?");
const IT = P("Ciao / Buongiorno", "Grazie", "Per favore", "Scusi", "Il conto, per favore", "Parla inglese?");
const FR = P("Bonjour", "Merci", "S'il vous plaît", "Pardon", "L'addition, s'il vous plaît", "Parlez-vous anglais ?");
const PT = P("Olá", "Obrigado/a", "Por favor", "Desculpe", "A conta, por favor", "Fala inglês?");
const DE = P("Hallo", "Danke", "Bitte", "Entschuldigung", "Die Rechnung, bitte", "Sprechen Sie Englisch?");
const EN = P("Hello", "Thank you", "Please", "Sorry", "The bill, please", "—");

const LIST: CountryInfo[] = [
  { name: "Deutschland", iso2: "de", notruf: "112", extra: "Polizei 110", waehrung: "EUR", tz: "Europe/Berlin", stecker: "C/F (wie zu Hause)", trinkgeld: "5–10 %", sprache: "Deutsch", saetze: DE },
  { name: "Österreich", iso2: "at", notruf: "112", extra: "Polizei 133 · Bergrettung 140", waehrung: "EUR", tz: "Europe/Vienna", stecker: "C/F (wie zu Hause)", trinkgeld: "5–10 %, aufrunden", sprache: "Deutsch", saetze: P("Grüß Gott / Servus", "Danke", "Bitte", "Entschuldigung", "Zahlen, bitte", "Sprechen Sie Englisch?") },
  { name: "Schweiz", iso2: "ch", notruf: "112", extra: "Polizei 117 · Rega 1414", waehrung: "CHF", tz: "Europe/Zurich", stecker: "J – Adapter nötig (flache Eurostecker passen)", trinkgeld: "inklusive, aufrunden üblich", sprache: "Deutsch, Französisch, Italienisch", saetze: P("Grüezi", "Merci / Danke", "Bitte", "Entschuldigung", "Zahle, bitte", "Sprechen Sie Englisch?") },
  { name: "Italien", iso2: "it", notruf: "112", extra: "Polizei 113 · Rettung 118", waehrung: "EUR", tz: "Europe/Rome", stecker: "C/F/L (Eurostecker passen meist)", trinkgeld: "Coperto oft inklusive, 5–10 % für guten Service", sprache: "Italienisch", saetze: IT },
  { name: "Spanien", iso2: "es", notruf: "112", waehrung: "EUR", tz: "Europe/Madrid", stecker: "C/F (wie zu Hause)", trinkgeld: "5–10 %, aufrunden", sprache: "Spanisch", saetze: ES },
  { name: "Frankreich", iso2: "fr", notruf: "112", extra: "Rettung 15 · Polizei 17", waehrung: "EUR", tz: "Europe/Paris", stecker: "C/E (Eurostecker passen)", trinkgeld: "Service inklusive, aufrunden", sprache: "Französisch", saetze: FR },
  { name: "Portugal", iso2: "pt", notruf: "112", waehrung: "EUR", tz: "Europe/Lisbon", stecker: "C/F (wie zu Hause)", trinkgeld: "5–10 %", sprache: "Portugiesisch", saetze: PT },
  { name: "Griechenland", iso2: "gr", notruf: "112", extra: "Touristenpolizei 1571", waehrung: "EUR", tz: "Europe/Athens", stecker: "C/F (wie zu Hause)", trinkgeld: "5–10 %", sprache: "Griechisch", saetze: P("Jássas", "Efcharistó", "Parakaló", "Signómi", "To logariasmó, parakaló", "Miláte angliká?") },
  { name: "Kroatien", iso2: "hr", notruf: "112", waehrung: "EUR", tz: "Europe/Zagreb", stecker: "C/F (wie zu Hause)", trinkgeld: "10 %", sprache: "Kroatisch", saetze: P("Dobar dan", "Hvala", "Molim", "Oprostite", "Račun, molim", "Govorite li engleski?") },
  { name: "Slowenien", iso2: "si", notruf: "112", waehrung: "EUR", tz: "Europe/Ljubljana", stecker: "C/F (wie zu Hause)", trinkgeld: "5–10 %", sprache: "Slowenisch", saetze: P("Dober dan", "Hvala", "Prosim", "Oprostite", "Račun, prosim", "Govorite angleško?") },
  { name: "Montenegro", iso2: "me", notruf: "112", waehrung: "EUR", tz: "Europe/Podgorica", stecker: "C/F (wie zu Hause)", trinkgeld: "10 %", sprache: "Montenegrinisch", saetze: P("Dobar dan", "Hvala", "Molim", "Izvinite", "Račun, molim", "Govorite li engleski?") },
  { name: "Albanien", iso2: "al", notruf: "112", extra: "Polizei 129 · Rettung 127", waehrung: "ALL", tz: "Europe/Tirane", stecker: "C/F (wie zu Hause)", trinkgeld: "10 %", sprache: "Albanisch", saetze: P("Përshëndetje", "Faleminderit", "Ju lutem", "Më falni", "Llogarinë, ju lutem", "Flisni anglisht?") },
  { name: "Niederlande", iso2: "nl", notruf: "112", waehrung: "EUR", tz: "Europe/Amsterdam", stecker: "C/F (wie zu Hause)", trinkgeld: "5–10 %", sprache: "Niederländisch", saetze: P("Hallo", "Dank je wel", "Alstublieft", "Sorry", "De rekening, alstublieft", "Spreekt u Engels?") },
  { name: "Belgien", iso2: "be", notruf: "112", waehrung: "EUR", tz: "Europe/Brussels", stecker: "C/E (Eurostecker passen)", trinkgeld: "inklusive, aufrunden", sprache: "Niederländisch, Französisch", saetze: FR },
  { name: "Dänemark", iso2: "dk", notruf: "112", waehrung: "DKK", tz: "Europe/Copenhagen", stecker: "C/F/K (Eurostecker passen)", trinkgeld: "inklusive", sprache: "Dänisch", saetze: P("Hej", "Tak", "Vær så venlig", "Undskyld", "Regningen, tak", "Taler du engelsk?") },
  { name: "Schweden", iso2: "se", notruf: "112", waehrung: "SEK", tz: "Europe/Stockholm", stecker: "C/F (wie zu Hause)", trinkgeld: "inklusive, aufrunden", sprache: "Schwedisch", saetze: P("Hej", "Tack", "Snälla", "Ursäkta", "Notan, tack", "Pratar du engelska?") },
  { name: "Norwegen", iso2: "no", notruf: "112", extra: "Polizei 112 · Rettung 113", waehrung: "NOK", tz: "Europe/Oslo", stecker: "C/F (wie zu Hause)", trinkgeld: "inklusive, aufrunden", sprache: "Norwegisch", saetze: P("Hei", "Takk", "Vær så snill", "Unnskyld", "Regningen, takk", "Snakker du engelsk?") },
  { name: "Finnland", iso2: "fi", notruf: "112", waehrung: "EUR", tz: "Europe/Helsinki", stecker: "C/F (wie zu Hause)", trinkgeld: "inklusive", sprache: "Finnisch", saetze: P("Hei / Moi", "Kiitos", "Ole hyvä", "Anteeksi", "Lasku, kiitos", "Puhutteko englantia?") },
  { name: "Island", iso2: "is", notruf: "112", waehrung: "ISK", tz: "Atlantic/Reykjavik", stecker: "C/F (wie zu Hause)", trinkgeld: "inklusive", sprache: "Isländisch", saetze: P("Halló", "Takk", "Gjörðu svo vel", "Afsakið", "Reikninginn, takk", "Talar þú ensku?") },
  { name: "Vereinigtes Königreich", iso2: "gb", notruf: "999", extra: "auch 112", waehrung: "GBP", tz: "Europe/London", stecker: "G – Adapter nötig", trinkgeld: "10–12,5 % (oft schon auf der Rechnung)", sprache: "Englisch", saetze: EN },
  { name: "Irland", iso2: "ie", notruf: "112", extra: "auch 999", waehrung: "EUR", tz: "Europe/Dublin", stecker: "G – Adapter nötig", trinkgeld: "10 %", sprache: "Englisch", saetze: EN },
  { name: "Tschechien", iso2: "cz", notruf: "112", waehrung: "CZK", tz: "Europe/Prague", stecker: "C/E (Eurostecker passen)", trinkgeld: "10 %", sprache: "Tschechisch", saetze: P("Dobrý den", "Děkuji", "Prosím", "Promiňte", "Zaplatím, prosím", "Mluvíte anglicky?") },
  { name: "Polen", iso2: "pl", notruf: "112", waehrung: "PLN", tz: "Europe/Warsaw", stecker: "C/E (Eurostecker passen)", trinkgeld: "10 %", sprache: "Polnisch", saetze: P("Dzień dobry", "Dziękuję", "Proszę", "Przepraszam", "Rachunek, proszę", "Czy mówi pan/pani po angielsku?") },
  { name: "Ungarn", iso2: "hu", notruf: "112", waehrung: "HUF", tz: "Europe/Budapest", stecker: "C/F (wie zu Hause)", trinkgeld: "10–15 %", sprache: "Ungarisch", saetze: P("Jó napot", "Köszönöm", "Kérem", "Elnézést", "A számlát, kérem", "Beszél angolul?") },
  { name: "Türkei", iso2: "tr", notruf: "112", waehrung: "TRY", tz: "Europe/Istanbul", stecker: "C/F (wie zu Hause)", trinkgeld: "5–10 %", sprache: "Türkisch", saetze: P("Merhaba", "Teşekkürler", "Lütfen", "Pardon", "Hesap, lütfen", "İngilizce biliyor musunuz?") },
  { name: "Marokko", iso2: "ma", notruf: "19", extra: "Rettung 15 · Gendarmerie 177", waehrung: "MAD", tz: "Africa/Casablanca", stecker: "C/E (Eurostecker passen)", trinkgeld: "10 %", sprache: "Arabisch, Französisch", saetze: P("Salam / Bonjour", "Shukran / Merci", "Afak", "Smeh li", "L'addition, s'il vous plaît", "Parlez-vous anglais ?") },
  { name: "USA", iso2: "us", notruf: "911", waehrung: "USD", tz: "America/New_York", stecker: "A/B – Adapter nötig (110 V)", trinkgeld: "18–20 % im Restaurant", sprache: "Englisch", saetze: EN },
  { name: "Kanada", iso2: "ca", notruf: "911", waehrung: "CAD", tz: "America/Edmonton", stecker: "A/B – Adapter nötig (110 V)", trinkgeld: "15–20 %", sprache: "Englisch, Französisch", saetze: EN },
  { name: "Thailand", iso2: "th", notruf: "191", extra: "Touristenpolizei 1155 · Rettung 1669", waehrung: "THB", tz: "Asia/Bangkok", stecker: "A/C/O (Eurostecker passen meist)", trinkgeld: "aufrunden, ca. 10 %", sprache: "Thai", saetze: P("Sawasdee (khrap/kha)", "Khop khun (khrap/kha)", "Karuna", "Kho thot", "Check bin", "Phut phasa angkrit dai mai?") },
  { name: "Indonesien", iso2: "id", notruf: "112", extra: "Polizei 110 · Rettung 118", waehrung: "IDR", tz: "Asia/Makassar", stecker: "C/F (wie zu Hause)", trinkgeld: "5–10 %", sprache: "Indonesisch", saetze: P("Halo / Selamat pagi", "Terima kasih", "Tolong", "Maaf", "Minta bon", "Bisa bahasa Inggris?") },
  { name: "Japan", iso2: "jp", notruf: "110", extra: "Rettung/Feuer 119", waehrung: "JPY", tz: "Asia/Tokyo", stecker: "A – Adapter nötig (100 V)", trinkgeld: "unüblich", sprache: "Japanisch", saetze: P("Konnichiwa", "Arigatō", "Onegaishimasu", "Sumimasen", "Okaikei onegaishimasu", "Eigo o hanasemasu ka?") },
  { name: "Malediven", iso2: "mv", notruf: "119", extra: "Rettung 102", waehrung: "MVR", tz: "Indian/Maldives", stecker: "G – Adapter nötig", trinkgeld: "10 % oft inklusive", sprache: "Dhivehi, Englisch", saetze: EN },
];

const ALIASES: Record<string, string> = {
  germany: "deutschland", austria: "österreich", switzerland: "schweiz", suisse: "schweiz", svizzera: "schweiz", italia: "italien", italy: "italien",
  españa: "spanien", spain: "spanien", france: "frankreich", portugal: "portugal", greece: "griechenland", "ελλάδα": "griechenland", hrvatska: "kroatien", croatia: "kroatien",
  slovenija: "slowenien", slovenia: "slowenien", "crna gora": "montenegro", shqipëria: "albanien", nederland: "niederlande", netherlands: "niederlande", belgië: "belgien", belgique: "belgien",
  danmark: "dänemark", sverige: "schweden", norge: "norwegen", suomi: "finnland", ísland: "island", "united kingdom": "vereinigtes königreich", großbritannien: "vereinigtes königreich", england: "vereinigtes königreich", schottland: "vereinigtes königreich",
  ireland: "irland", éire: "irland", česko: "tschechien", "czech republic": "tschechien", polska: "polen", magyarország: "ungarn", türkiye: "türkei", turkey: "türkei", maroc: "marokko", morocco: "marokko",
  "united states": "usa", "vereinigte staaten": "usa", "vereinigte staaten von amerika": "usa", canada: "kanada", "ประเทศไทย": "thailand", indonesia: "indonesien", "日本": "japan", maldives: "malediven",
};

export function countryInfo(name?: string): CountryInfo | null {
  if (!name) return null;
  const k = name.trim().toLowerCase();
  const key = ALIASES[k] || k;
  return LIST.find((c) => c.name.toLowerCase() === key) || null;
}
