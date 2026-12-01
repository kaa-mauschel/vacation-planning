// Eingebaute Liste beliebter Regionen, Inseln und Städte – sofort und offline
// durchsuchbar (die Online-Suche ergänzt weitere Orte).
// Format: [Name, Land (ISO), Breite, Länge, Typ, weitere Suchbegriffe]
type Row = [string, string, number, number, "Region" | "Insel" | "Stadt" | "Küste", string?];

const R: Row[] = [
  // Italien
  ["Südtirol", "it", 46.73, 11.36, "Region", "alto adige dolomiten bozen"], ["Toskana", "it", 43.35, 11.0, "Region", "tuscany florenz siena"], ["Sizilien", "it", 37.5, 14.1, "Insel", "sicily palermo"], ["Sardinien", "it", 40.1, 9.0, "Insel", "sardegna"],
  ["Apulien", "it", 41.0, 16.6, "Region", "puglia bari salento"], ["Amalfiküste", "it", 40.63, 14.6, "Küste", "amalfi positano"], ["Cinque Terre", "it", 44.12, 9.71, "Küste", "ligurien"], ["Gardasee", "it", 45.65, 10.65, "Region", "lago di garda"],
  ["Comer See", "it", 46.0, 9.26, "Region", "lago di como"], ["Venetien", "it", 45.5, 11.9, "Region", "veneto"], ["Kalabrien", "it", 39.0, 16.5, "Region", "calabria"], ["Elba", "it", 42.78, 10.25, "Insel"], ["Ischia", "it", 40.73, 13.9, "Insel"], ["Capri", "it", 40.55, 14.24, "Insel"],
  ["Rom", "it", 41.9, 12.5, "Stadt", "roma"], ["Florenz", "it", 43.77, 11.25, "Stadt", "firenze"], ["Venedig", "it", 45.44, 12.33, "Stadt", "venezia"], ["Mailand", "it", 45.46, 9.19, "Stadt", "milano"], ["Neapel", "it", 40.85, 14.27, "Stadt", "napoli"], ["Bologna", "it", 44.49, 11.34, "Stadt"], ["Verona", "it", 45.44, 10.99, "Stadt"],
  // Spanien
  ["Andalusien", "es", 37.39, -5.98, "Region", "andalucia sevilla granada malaga"], ["Katalonien", "es", 41.8, 1.5, "Region", "catalunya"], ["Costa Brava", "es", 41.9, 3.15, "Küste"], ["Baskenland", "es", 43.1, -2.6, "Region", "pais vasco san sebastian"],
  ["Galicien", "es", 42.8, -8.0, "Region", "galicia"], ["Mallorca", "es", 39.62, 2.98, "Insel", "balearen"], ["Menorca", "es", 39.95, 4.05, "Insel"], ["Ibiza", "es", 38.98, 1.43, "Insel"], ["Teneriffa", "es", 28.29, -16.63, "Insel", "tenerife kanaren"],
  ["Gran Canaria", "es", 27.92, -15.6, "Insel", "kanaren"], ["Lanzarote", "es", 29.05, -13.63, "Insel", "kanaren"], ["Fuerteventura", "es", 28.36, -14.05, "Insel", "kanaren"], ["La Palma", "es", 28.68, -17.86, "Insel", "kanaren"], ["Kanarische Inseln", "es", 28.3, -15.8, "Region", "kanaren"],
  ["Barcelona", "es", 41.39, 2.17, "Stadt"], ["Madrid", "es", 40.42, -3.7, "Stadt"], ["Sevilla", "es", 37.39, -5.98, "Stadt"], ["Valencia", "es", 39.47, -0.38, "Stadt"], ["Málaga", "es", 36.72, -4.42, "Stadt", "malaga"],
  // Frankreich
  ["Korsika", "fr", 42.15, 9.1, "Insel", "corse corsica"], ["Provence", "fr", 43.95, 5.05, "Region"], ["Côte d'Azur", "fr", 43.7, 7.26, "Küste", "nizza cote azur"], ["Bretagne", "fr", 48.2, -2.9, "Region", "brittany"], ["Normandie", "fr", 49.1, 0.2, "Region"],
  ["Elsass", "fr", 48.3, 7.4, "Region", "alsace"], ["Dordogne", "fr", 44.9, 0.7, "Region", "perigord"], ["Loiretal", "fr", 47.4, 0.7, "Region", "loire"], ["Paris", "fr", 48.86, 2.35, "Stadt"], ["Lyon", "fr", 45.76, 4.84, "Stadt"], ["Marseille", "fr", 43.3, 5.37, "Stadt"], ["Nizza", "fr", 43.7, 7.26, "Stadt", "nice"],
  // Kroatien & Nachbarn
  ["Istrien", "hr", 45.2, 13.9, "Region", "istra rovinj"], ["Dalmatien", "hr", 43.51, 16.44, "Küste", "split"], ["Pag", "hr", 44.45, 15.05, "Insel"], ["Krk", "hr", 45.08, 14.6, "Insel"], ["Hvar", "hr", 43.17, 16.6, "Insel"], ["Brač", "hr", 43.32, 16.6, "Insel", "brac"],
  ["Korčula", "hr", 42.95, 16.9, "Insel", "korcula"], ["Kvarner-Bucht", "hr", 45.1, 14.4, "Küste", "kvarner rab cres losinj"], ["Plitvicer Seen", "hr", 44.88, 15.62, "Region", "plitvice"], ["Dubrovnik", "hr", 42.65, 18.09, "Stadt"], ["Split", "hr", 43.51, 16.44, "Stadt"], ["Zadar", "hr", 44.12, 15.23, "Stadt"],
  ["Bucht von Kotor", "me", 42.42, 18.77, "Küste", "montenegro"], ["Bled", "si", 46.37, 14.11, "Region", "slowenien"], ["Ljubljana", "si", 46.05, 14.51, "Stadt"],
  // Griechenland
  ["Kreta", "gr", 35.24, 24.81, "Insel", "crete"], ["Santorini", "gr", 36.39, 25.46, "Insel"], ["Korfu", "gr", 39.62, 19.92, "Insel", "corfu"], ["Rhodos", "gr", 36.43, 28.22, "Insel", "rhodes"], ["Naxos", "gr", 37.1, 25.38, "Insel"], ["Mykonos", "gr", 37.45, 25.33, "Insel"],
  ["Peloponnes", "gr", 37.5, 22.3, "Region"], ["Chalkidiki", "gr", 40.3, 23.5, "Region", "halkidiki"], ["Zakynthos", "gr", 37.79, 20.9, "Insel"], ["Athen", "gr", 37.98, 23.73, "Stadt", "athens"],
  // Portugal
  ["Algarve", "pt", 37.09, -8.25, "Küste"], ["Madeira", "pt", 32.65, -16.91, "Insel"], ["Azoren", "pt", 37.78, -25.5, "Insel", "acores"], ["Douro-Tal", "pt", 41.16, -7.79, "Region", "douro"], ["Lissabon", "pt", 38.72, -9.14, "Stadt", "lisboa lisbon"], ["Porto", "pt", 41.15, -8.61, "Stadt"],
  // Deutschland, Österreich, Schweiz
  ["Bayern", "de", 48.8, 11.5, "Region"], ["Allgäu", "de", 47.6, 10.3, "Region"], ["Schwarzwald", "de", 48.1, 8.2, "Region"], ["Bodensee", "de", 47.6, 9.4, "Region"], ["Sylt", "de", 54.9, 8.32, "Insel"], ["Rügen", "de", 54.42, 13.4, "Insel"], ["Usedom", "de", 53.95, 14.0, "Insel"],
  ["Sächsische Schweiz", "de", 50.92, 14.1, "Region"], ["Mosel", "de", 49.95, 7.1, "Region"], ["Harz", "de", 51.75, 10.6, "Region"], ["Berlin", "de", 52.52, 13.4, "Stadt"], ["Hamburg", "de", 53.55, 9.99, "Stadt"], ["München", "de", 48.14, 11.58, "Stadt", "munich"], ["Dresden", "de", 51.05, 13.74, "Stadt"], ["Köln", "de", 50.94, 6.96, "Stadt"],
  ["Tirol", "at", 47.25, 11.4, "Region", "tyrol innsbruck"], ["Salzburger Land", "at", 47.4, 13.1, "Region", "salzburg"], ["Kärnten", "at", 46.7, 14.0, "Region"], ["Wien", "at", 48.21, 16.37, "Stadt", "vienna"],
  ["Berner Oberland", "ch", 46.62, 8.04, "Region", "interlaken"], ["Wallis", "ch", 46.2, 7.6, "Region", "zermatt"], ["Tessin", "ch", 46.2, 8.9, "Region", "ticino lugano"], ["Zürich", "ch", 47.37, 8.54, "Stadt"],
  // Nord- & Westeuropa
  ["Lofoten", "no", 68.2, 13.9, "Insel"], ["Norwegische Fjorde", "no", 61.2, 7.1, "Region", "fjorde geiranger"], ["Oslo", "no", 59.91, 10.75, "Stadt"], ["Bergen", "no", 60.39, 5.32, "Stadt"], ["Stockholm", "se", 59.33, 18.07, "Stadt"], ["Kopenhagen", "dk", 55.68, 12.57, "Stadt", "copenhagen"],
  ["Finnisch-Lappland", "fi", 67.8, 25.0, "Region", "lappland"], ["Helsinki", "fi", 60.17, 24.94, "Stadt"], ["Schottische Highlands", "gb", 57.12, -4.71, "Region", "schottland"], ["Cornwall", "gb", 50.3, -5.0, "Region"], ["London", "gb", 51.51, -0.13, "Stadt"], ["Edinburgh", "gb", 55.95, -3.19, "Stadt"],
  ["Irland Westküste", "ie", 53.3, -9.5, "Küste", "wild atlantic way"], ["Dublin", "ie", 53.35, -6.26, "Stadt"], ["Amsterdam", "nl", 52.37, 4.9, "Stadt"], ["Brügge", "be", 51.21, 3.22, "Stadt", "brugge"], ["Island Südküste", "is", 63.6, -19.5, "Küste"], ["Reykjavík", "is", 64.15, -21.94, "Stadt", "reykjavik"],
  // Osteuropa & Türkei
  ["Prag", "cz", 50.08, 14.44, "Stadt", "praha"], ["Budapest", "hu", 47.5, 19.04, "Stadt"], ["Krakau", "pl", 50.06, 19.94, "Stadt", "krakow"], ["Danzig", "pl", 54.35, 18.65, "Stadt", "gdansk"], ["Masuren", "pl", 53.8, 21.6, "Region"],
  ["Istanbul", "tr", 41.01, 28.98, "Stadt"], ["Kappadokien", "tr", 38.64, 34.83, "Region", "cappadocia"], ["Türkische Riviera", "tr", 36.6, 30.5, "Küste", "antalya lykien"], ["Malta", "mt", 35.9, 14.45, "Insel"], ["Zypern", "cy", 34.9, 33.0, "Insel", "cyprus"],
  // Welt
  ["Marrakesch", "ma", 31.63, -7.99, "Stadt"], ["Dubai", "ae", 25.2, 55.27, "Stadt"], ["New York", "us", 40.71, -74.0, "Stadt", "nyc"], ["Kalifornien", "us", 36.8, -119.4, "Region", "california"], ["Florida", "us", 27.8, -81.7, "Region"], ["Hawaii", "us", 20.8, -156.3, "Insel"],
  ["Kanadische Rockies", "ca", 51.18, -115.57, "Region", "banff jasper"], ["Thailands Inseln", "th", 7.88, 98.39, "Insel", "phuket koh samui krabi"], ["Bangkok", "th", 13.76, 100.5, "Stadt"], ["Bali", "id", -8.4, 115.19, "Insel"], ["Tokio", "jp", 35.68, 139.69, "Stadt", "tokyo"], ["Kyoto", "jp", 35.01, 135.77, "Stadt"],
  ["Malediven", "mv", 3.2, 73.22, "Insel"], ["Mauritius", "mu", -20.3, 57.58, "Insel"], ["Seychellen", "sc", -4.68, 55.49, "Insel"], ["Sri Lanka", "lk", 7.87, 80.77, "Insel"], ["Vietnam Nord", "vn", 21.0, 105.85, "Region", "hanoi halong"], ["Costa Rica", "cr", 9.75, -83.75, "Region"], ["Kapstadt", "za", -33.92, 18.42, "Stadt", "cape town"],
];

export type LocalRegion = { name: string; land: string; lat: number; lon: number; typ: string };
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export const LOCAL_REGIONS: LocalRegion[] = R.map(([name, land, lat, lon, typ]) => ({ name, land, lat, lon, typ }));

export function searchLocalRegions(q: string, land?: string, limit = 8): LocalRegion[] {
  const n = norm(q.trim());
  if (n.length < 2) return [];
  return R.filter(([name, l, , , , alt]) => (!land || l === land) && (norm(name).includes(n) || (alt && norm(alt).includes(n))))
    .sort((a, b) => Number(!norm(a[0]).startsWith(n)) - Number(!norm(b[0]).startsWith(n)))
    .slice(0, limit)
    .map(([name, l, lat, lon, typ]) => ({ name, land: l, lat, lon, typ }));
}
