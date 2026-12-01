import type { SpotName } from "@/components/Illustrations";
import { MORE_DESTINATIONS, MORE_META } from "./destinations2";

// Eingebauter Reiseführer: typische Reiseziele mit Highlights, Gerichten und Tipps.
// Die Daten liegen direkt in der App (keine Datenbank nötig) und können hier
// jederzeit ergänzt werden. Genutzt in der Suche, auf der Startseite und beim
// Anlegen einer Reise (Highlights landen dann direkt unter "Entdecken").

export type Highlight = { name: string; art: "mustdo" | "aktivitaet"; info: string };

export type Destination = {
  id: string;
  name: string;
  land: string;
  iso2: string;
  region: "Europa" | "Weltweit";
  kategorie: SpotName;
  emoji: string;
  kurz: string;
  reisezeit: string;
  highlights: Highlight[];
  essen: string[];
  tipp: string;
  stichworte?: string[]; // weitere Suchbegriffe
};

const BASE_DESTINATIONS: Destination[] = [
  // ---------- Spanien & Portugal ----------
  {
    id: "mallorca", name: "Mallorca", land: "Spanien", iso2: "es", region: "Europa", kategorie: "strand", emoji: "🏝️",
    kurz: "Buchten mit türkisem Wasser, Bergdörfer in der Tramuntana und lebendiges Palma.",
    reisezeit: "Mai–Juni, September–Oktober",
    highlights: [
      { name: "Kathedrale La Seu in Palma", art: "mustdo", info: "Gotische Kathedrale direkt am Meer" },
      { name: "Serra de Tramuntana", art: "aktivitaet", info: "Wandern im UNESCO-Gebirge, z. B. ab Sóller" },
      { name: "Cala Mondragó", art: "mustdo", info: "Badebucht im Naturpark an der Ostküste" },
      { name: "Bergdorf Valldemossa", art: "mustdo", info: "Steingassen und Kartause" },
    ],
    essen: ["Ensaïmada", "Pa amb oli", "Tumbet"],
    tipp: "Im Juli/August früh zu den Buchten fahren – die Parkplätze sind schnell voll.",
    stichworte: ["balearen", "palma"],
  },
  {
    id: "andalusien", name: "Andalusien", land: "Spanien", iso2: "es", region: "Europa", kategorie: "kultur", emoji: "🏛️",
    kurz: "Maurische Paläste, weiße Dörfer, Flamenco und Tapas unter südlicher Sonne.",
    reisezeit: "März–Mai, Oktober–November",
    highlights: [
      { name: "Alhambra in Granada", art: "mustdo", info: "Maurische Palastanlage – Tickets lange vorher buchen" },
      { name: "Mezquita in Córdoba", art: "mustdo", info: "Moschee-Kathedrale mit Säulenwald" },
      { name: "Plaza de España in Sevilla", art: "mustdo", info: "Prachtplatz mit Kachelbänken" },
      { name: "Weiße Dörfer bei Ronda", art: "aktivitaet", info: "Rundfahrt durch die Pueblos Blancos" },
    ],
    essen: ["Gazpacho", "Salmorejo", "Jamón ibérico"],
    tipp: "Im Hochsommer wird es im Landesinneren über 40 °C heiß – Frühjahr und Herbst sind ideal.",
    stichworte: ["sevilla", "granada", "malaga", "córdoba", "cordoba"],
  },
  {
    id: "barcelona", name: "Barcelona", land: "Spanien", iso2: "es", region: "Europa", kategorie: "stadt", emoji: "🏙️",
    kurz: "Gaudí-Architektur, Stadtstrand und katalanische Küche.",
    reisezeit: "April–Juni, September–Oktober",
    highlights: [
      { name: "Sagrada Família", art: "mustdo", info: "Gaudís Basilika – Zeitfenster-Tickets buchen" },
      { name: "Park Güell", art: "mustdo", info: "Mosaike und Blick über die Stadt" },
      { name: "Gotisches Viertel", art: "aktivitaet", info: "Durch die Altstadtgassen schlendern" },
      { name: "Markthalle La Boqueria", art: "aktivitaet", info: "Frische Säfte, Tapas und Obst" },
    ],
    essen: ["Pan con tomate", "Crema catalana", "Paella"],
    tipp: "Auf den Ramblas gut auf Taschen und Handys achten.",
    stichworte: ["katalonien"],
  },
  {
    id: "teneriffa", name: "Teneriffa", land: "Spanien", iso2: "es", region: "Europa", kategorie: "natur", emoji: "🏔️",
    kurz: "Ganzjährig mildes Klima, Vulkanlandschaften und schwarze Strände.",
    reisezeit: "ganzjährig",
    highlights: [
      { name: "Nationalpark Teide", art: "mustdo", info: "Spaniens höchster Berg, Seilbahn bis fast zum Gipfel" },
      { name: "Anaga-Gebirge", art: "aktivitaet", info: "Wandern im Lorbeerwald" },
      { name: "Masca-Schlucht", art: "aktivitaet", info: "Spektakuläres Bergdorf und Schlucht" },
      { name: "Whale-Watching ab Los Gigantes", art: "aktivitaet", info: "Grindwale und Delfine vor der Steilküste" },
    ],
    essen: ["Papas arrugadas mit Mojo", "Gofio", "Queso asado"],
    tipp: "Für den Teide-Gipfel braucht es eine kostenlose Genehmigung – rechtzeitig beantragen.",
    stichworte: ["kanaren", "kanarische inseln"],
  },
  {
    id: "algarve", name: "Algarve", land: "Portugal", iso2: "pt", region: "Europa", kategorie: "strand", emoji: "🏖️",
    kurz: "Goldene Felsenküste, Grotten und kleine Fischerorte im Süden Portugals.",
    reisezeit: "Mai–Juni, September–Oktober",
    highlights: [
      { name: "Benagil-Höhle", art: "mustdo", info: "Felsengrotte, am schönsten per Boot oder Kajak" },
      { name: "Ponta da Piedade bei Lagos", art: "mustdo", info: "Felsformationen und Klippenpfade" },
      { name: "Praia da Marinha", art: "mustdo", info: "Einer der schönsten Strände Portugals" },
      { name: "Kap São Vicente", art: "aktivitaet", info: "Südwestlichster Punkt Europas – Sonnenuntergang" },
    ],
    essen: ["Cataplana", "Gegrillte Sardinen", "Pastel de nata"],
    tipp: "Der Atlantik bleibt auch im Sommer frisch – ideal zum Surfen an der Westküste.",
    stichworte: ["lagos", "faro"],
  },
  {
    id: "lissabon", name: "Lissabon", land: "Portugal", iso2: "pt", region: "Europa", kategorie: "stadt", emoji: "🚆",
    kurz: "Hügelige Altstadt, gelbe Straßenbahnen, Fado und Blick über den Tejo.",
    reisezeit: "März–Juni, September–Oktober",
    highlights: [
      { name: "Straßenbahn 28", art: "aktivitaet", info: "Historische Tram durch Alfama und Graça" },
      { name: "Torre de Belém", art: "mustdo", info: "Wahrzeichen am Tejo-Ufer" },
      { name: "Aussichtspunkt Miradouro da Senhora do Monte", art: "mustdo", info: "Bester Blick über die Stadt" },
      { name: "Ausflug nach Sintra", art: "aktivitaet", info: "Märchenschlösser in den Bergen" },
    ],
    essen: ["Pastéis de Belém", "Bacalhau", "Bifana"],
    tipp: "Bequeme Schuhe – die Gassen sind steil und das Kopfsteinpflaster glatt.",
    stichworte: ["sintra"],
  },
  // ---------- Italien ----------
  {
    id: "toskana", name: "Toskana", land: "Italien", iso2: "it", region: "Europa", kategorie: "natur", emoji: "🏔️",
    kurz: "Zypressenalleen, Weinberge, mittelalterliche Städte und Renaissance-Kunst.",
    reisezeit: "April–Juni, September–Oktober",
    highlights: [
      { name: "Florenz mit Dom und Uffizien", art: "mustdo", info: "Renaissance pur – Museumstickets vorab" },
      { name: "Siena und die Piazza del Campo", art: "mustdo", info: "Muschelförmiger Platz im Herzen der Stadt" },
      { name: "Val d'Orcia", art: "aktivitaet", info: "Die typischen Postkarten-Hügel mit Zypressen" },
      { name: "San Gimignano", art: "mustdo", info: "Stadt der Geschlechtertürme" },
    ],
    essen: ["Bistecca alla fiorentina", "Pici", "Cantucci mit Vin Santo"],
    tipp: "Mit dem Auto die kleinen Dörfer erkunden – in historischen Zentren gelten aber Fahrverbote (ZTL).",
    stichworte: ["florenz", "siena", "pisa"],
  },
  {
    id: "rom", name: "Rom", land: "Italien", iso2: "it", region: "Europa", kategorie: "kultur", emoji: "🏛️",
    kurz: "Antike auf Schritt und Tritt, Piazzas, Pasta und Dolce Vita.",
    reisezeit: "April–Juni, September–Oktober",
    highlights: [
      { name: "Kolosseum und Forum Romanum", art: "mustdo", info: "Kombiticket online buchen" },
      { name: "Vatikanische Museen & Sixtinische Kapelle", art: "mustdo", info: "Früh morgens kommen" },
      { name: "Trevi-Brunnen", art: "mustdo", info: "Münze werfen – am ruhigsten frühmorgens" },
      { name: "Trastevere am Abend", art: "aktivitaet", info: "Gassen, Trattorien und Aperitivo" },
    ],
    essen: ["Cacio e pepe", "Carbonara", "Supplì"],
    tipp: "Kostenloses Trinkwasser gibt's an den vielen Brunnen (Nasoni).",
  },
  {
    id: "gardasee", name: "Gardasee", land: "Italien", iso2: "it", region: "Europa", kategorie: "natur", emoji: "⛺",
    kurz: "Italiens größter See zwischen Alpen und Zitronengärten – ideal für Familien und Sportler.",
    reisezeit: "Mai–September",
    highlights: [
      { name: "Sirmione mit Scaligerburg", art: "mustdo", info: "Halbinsel mit Wasserburg" },
      { name: "Monte Baldo", art: "aktivitaet", info: "Drehgondel ab Malcesine, Aussicht über den See" },
      { name: "Riva del Garda", art: "aktivitaet", info: "Surfen, Segeln und Bummeln im Norden" },
      { name: "Schifffahrt über den See", art: "aktivitaet", info: "Linienschiffe verbinden die Orte" },
    ],
    essen: ["Risotto mit Barsch", "Olivenöl vom Gardasee", "Gelato"],
    tipp: "Am Nordufer weht nachmittags verlässlich die Ora – perfekt zum Surfen.",
    stichworte: ["lago di garda"],
  },
  {
    id: "amalfi", name: "Amalfiküste", land: "Italien", iso2: "it", region: "Europa", kategorie: "strand", emoji: "🚢",
    kurz: "Bunte Orte an Steilklippen, Zitronenhaine und eine der schönsten Küstenstraßen.",
    reisezeit: "Mai–Juni, September",
    highlights: [
      { name: "Positano", art: "mustdo", info: "Pastellfarbene Häuser am Hang" },
      { name: "Sentiero degli Dei", art: "aktivitaet", info: "Wanderweg der Götter hoch über dem Meer" },
      { name: "Ravello", art: "mustdo", info: "Villengärten mit Panorama" },
      { name: "Bootstour nach Capri", art: "aktivitaet", info: "Blaue Grotte und Faraglioni-Felsen" },
    ],
    essen: ["Limoncello", "Scialatielli ai frutti di mare", "Delizia al limone"],
    tipp: "Auto lieber stehen lassen – Fähren und Busse sind entspannter als die enge Küstenstraße.",
    stichworte: ["positano", "capri", "neapel"],
  },
  {
    id: "sardinien", name: "Sardinien", land: "Italien", iso2: "it", region: "Europa", kategorie: "strand", emoji: "🏝️",
    kurz: "Karibisch anmutende Strände, raue Berge und uralte Nuraghen.",
    reisezeit: "Mai–Juni, September",
    highlights: [
      { name: "La-Maddalena-Archipel", art: "aktivitaet", info: "Bootstour zu Inselbuchten" },
      { name: "Cala Goloritzé", art: "mustdo", info: "Traumbucht, nur zu Fuß oder per Boot" },
      { name: "Nuraghe Su Nuraxi", art: "mustdo", info: "Bronzezeitliche Turmanlage (UNESCO)" },
      { name: "Altstadt von Alghero", art: "aktivitaet", info: "Katalanisch geprägte Hafenstadt" },
    ],
    essen: ["Culurgiones", "Porceddu", "Seadas"],
    tipp: "Viele Strände haben im Sommer Besucherlimits – vorher online reservieren.",
  },
  {
    id: "dolomiten", name: "Südtirol & Dolomiten", land: "Italien", iso2: "it", region: "Europa", kategorie: "natur", emoji: "🏔️",
    kurz: "Bleiche Felstürme, Almwiesen, Hüttenkultur und mediterranes Flair.",
    reisezeit: "Juni–September (Wandern), Dezember–März (Ski)",
    highlights: [
      { name: "Drei Zinnen", art: "mustdo", info: "Rundwanderung um die berühmten Gipfel" },
      { name: "Seiser Alm", art: "aktivitaet", info: "Europas größte Hochalm" },
      { name: "Pragser Wildsee", art: "mustdo", info: "Smaragdgrüner Bergsee" },
      { name: "Meran mit den Gärten von Trauttmansdorff", art: "aktivitaet", info: "Palmen vor Bergkulisse" },
    ],
    essen: ["Knödel", "Schlutzkrapfen", "Apfelstrudel"],
    tipp: "Zu beliebten Spots wie dem Pragser Wildsee im Sommer früh fahren – Zufahrt teils nur mit Reservierung.",
    stichworte: ["südtirol", "suedtirol", "meran", "bozen"],
  },
  // ---------- Frankreich ----------
  {
    id: "paris", name: "Paris", land: "Frankreich", iso2: "fr", region: "Europa", kategorie: "stadt", emoji: "🏙️",
    kurz: "Eiffelturm, Boulevards, Museen und Cafés – die Stadt der Liebe.",
    reisezeit: "April–Juni, September–Oktober",
    highlights: [
      { name: "Eiffelturm", art: "mustdo", info: "Tickets vorab, Sonnenuntergang ist besonders schön" },
      { name: "Louvre", art: "mustdo", info: "Zeitfenster buchen, Eingang Carrousel nutzen" },
      { name: "Montmartre & Sacré-Cœur", art: "aktivitaet", info: "Künstlerviertel mit Aussicht" },
      { name: "Bootsfahrt auf der Seine", art: "aktivitaet", info: "Am schönsten abends" },
    ],
    essen: ["Croissant", "Crêpes", "Croque Monsieur"],
    tipp: "Der Paris Museum Pass lohnt sich bei mehreren Museen.",
  },
  {
    id: "cote-azur", name: "Côte d'Azur", land: "Frankreich", iso2: "fr", region: "Europa", kategorie: "strand", emoji: "🏖️",
    kurz: "Glamour, Promenaden, Bergdörfer und das tiefblaue Mittelmeer.",
    reisezeit: "Mai–Juni, September",
    highlights: [
      { name: "Promenade des Anglais in Nizza", art: "aktivitaet", info: "Spaziergang am Meer, Altstadt Vieux Nice" },
      { name: "Èze", art: "mustdo", info: "Adlernest-Dorf hoch über dem Meer" },
      { name: "Îles d'Hyères & Porquerolles", art: "aktivitaet", info: "Fähre, Fahrrad und einsame Buchten" },
      { name: "Monaco", art: "mustdo", info: "Hafen, Casino und Fürstenpalast" },
    ],
    essen: ["Socca", "Salade niçoise", "Ratatouille"],
    tipp: "Mit der Regionalbahn TER zwischen den Küstenorten pendeln – günstig und ohne Parkplatzsuche.",
    stichworte: ["nizza", "cannes", "hyères", "hyeres", "südfrankreich"],
  },
  {
    id: "provence", name: "Provence", land: "Frankreich", iso2: "fr", region: "Europa", kategorie: "natur", emoji: "🚐",
    kurz: "Lavendelfelder, Märkte, Weinberge und Dörfer aus hellem Stein.",
    reisezeit: "Juni–Juli (Lavendel), September",
    highlights: [
      { name: "Lavendelfelder bei Valensole", art: "mustdo", info: "Blüte etwa Mitte Juni bis Mitte Juli" },
      { name: "Gorges du Verdon", art: "aktivitaet", info: "Europas größter Canyon – Kajak oder Tretboot" },
      { name: "Gordes", art: "mustdo", info: "Dorf am Felsen im Luberon" },
      { name: "Pont du Gard", art: "mustdo", info: "Römisches Aquädukt" },
    ],
    essen: ["Tapenade", "Bouillabaisse", "Calissons"],
    tipp: "Wochenmärkte besuchen – jeder Ort hat seinen eigenen Markttag.",
    stichworte: ["avignon", "luberon", "südfrankreich"],
  },
  // ---------- Südosteuropa & Griechenland ----------
  {
    id: "dalmatien", name: "Dalmatien", land: "Kroatien", iso2: "hr", region: "Europa", kategorie: "strand", emoji: "🚢",
    kurz: "Glasklares Wasser, Inseln, Altstädte aus weißem Stein und Nationalparks.",
    reisezeit: "Mai–Juni, September",
    highlights: [
      { name: "Altstadt von Dubrovnik", art: "mustdo", info: "Stadtmauer-Rundgang früh oder spät" },
      { name: "Diokletianpalast in Split", art: "mustdo", info: "Römischer Palast mitten in der Altstadt" },
      { name: "Nationalpark Krka", art: "aktivitaet", info: "Wasserfälle und Holzstege" },
      { name: "Inselhopping Hvar & Brač", art: "aktivitaet", info: "Fähren und Katamarane ab Split" },
    ],
    essen: ["Peka", "Črni rižot", "Pašticada"],
    tipp: "Badeschuhe einpacken – viele Strände sind steinig, das Wasser dafür besonders klar.",
    stichworte: ["kroatien", "split", "dubrovnik", "plitvice"],
  },
  {
    id: "kreta", name: "Kreta", land: "Griechenland", iso2: "gr", region: "Europa", kategorie: "strand", emoji: "🏝️",
    kurz: "Griechenlands größte Insel: Lagunen, Schluchten, Minoer-Paläste und herzliche Gastfreundschaft.",
    reisezeit: "Mai–Juni, September–Oktober",
    highlights: [
      { name: "Balos-Lagune", art: "mustdo", info: "Türkise Lagune im Nordwesten" },
      { name: "Samaria-Schlucht", art: "aktivitaet", info: "16 km Wanderung bis ans Libysche Meer" },
      { name: "Palast von Knossos", art: "mustdo", info: "Zentrum der minoischen Kultur" },
      { name: "Elafonissi", art: "mustdo", info: "Strand mit rosa schimmerndem Sand" },
    ],
    essen: ["Dakos", "Gyros", "Raki"],
    tipp: "Ein Mietwagen lohnt sich – die schönsten Strände liegen abseits.",
    stichworte: ["griechenland", "chania", "heraklion"],
  },
  {
    id: "santorini", name: "Santorini", land: "Griechenland", iso2: "gr", region: "Europa", kategorie: "wellness", emoji: "🧘",
    kurz: "Weiße Häuser mit blauen Kuppeln über der Caldera – berühmt für Sonnenuntergänge.",
    reisezeit: "Mai–Juni, September–Oktober",
    highlights: [
      { name: "Sonnenuntergang in Oia", art: "mustdo", info: "Rechtzeitig einen Platz suchen" },
      { name: "Kraterwanderung Fira–Oia", art: "aktivitaet", info: "Ca. 10 km entlang der Caldera" },
      { name: "Bootstour zum Vulkan", art: "aktivitaet", info: "Mit Bad in heißen Quellen" },
      { name: "Red Beach", art: "mustdo", info: "Strand vor roten Klippen" },
    ],
    essen: ["Tomatokeftedes", "Fava", "Assyrtiko-Wein"],
    tipp: "Wenn Kreuzfahrtschiffe anlegen, wird es in Fira und Oia sehr voll – Unterkunft außerhalb wählen.",
    stichworte: ["griechenland", "kykladen"],
  },
  // ---------- Mittel- & Nordeuropa ----------
  {
    id: "norwegen", name: "Norwegische Fjorde", land: "Norwegen", iso2: "no", region: "Europa", kategorie: "natur", emoji: "🚢",
    kurz: "Steile Fjorde, Wasserfälle, Mitternachtssonne im Sommer und Polarlichter im Winter.",
    reisezeit: "Juni–August, Polarlichter September–März",
    highlights: [
      { name: "Geirangerfjord", art: "mustdo", info: "UNESCO-Fjord mit Wasserfällen" },
      { name: "Preikestolen", art: "aktivitaet", info: "Wanderung zur Felskanzel über dem Lysefjord" },
      { name: "Bergen", art: "mustdo", info: "Bunte Hansehäuser von Bryggen" },
      { name: "Lofoten", art: "aktivitaet", info: "Fischerdörfer vor Bergkulisse" },
    ],
    essen: ["Lachs", "Brunost", "Kanelboller"],
    tipp: "Wetterfeste Kleidung im Zwiebellook – das Wetter wechselt schnell.",
    stichworte: ["fjord", "lofoten", "polarlichter"],
  },
  {
    id: "island", name: "Island", land: "Island", iso2: "is", region: "Europa", kategorie: "natur", emoji: "🏔️",
    kurz: "Vulkane, Gletscher, Geysire und heiße Quellen – Natur in Superlativen.",
    reisezeit: "Juni–August, Polarlichter September–März",
    highlights: [
      { name: "Golden Circle", art: "mustdo", info: "Þingvellir, Geysir und Gullfoss" },
      { name: "Gletscherlagune Jökulsárlón", art: "mustdo", info: "Eisberge und Diamond Beach" },
      { name: "Wasserfall Seljalandsfoss", art: "mustdo", info: "Man kann hinter dem Wasser entlanggehen" },
      { name: "Baden in heißen Quellen", art: "aktivitaet", info: "Blue Lagoon oder Sky Lagoon" },
    ],
    essen: ["Skyr", "Lammsuppe Kjötsúpa", "Hot Dog (Pylsur)"],
    tipp: "Wetter und Straßenzustand vor jeder Fahrt auf vedur.is und umferdin.is prüfen.",
    stichworte: ["reykjavik"],
  },
  {
    id: "schottland", name: "Schottische Highlands", land: "Vereinigtes Königreich", iso2: "gb", region: "Europa", kategorie: "natur", emoji: "🚐",
    kurz: "Dramatische Landschaften, Burgen, Lochs und Whisky.",
    reisezeit: "Mai–September",
    highlights: [
      { name: "Isle of Skye", art: "aktivitaet", info: "Old Man of Storr und Fairy Pools" },
      { name: "Edinburgh Castle & Royal Mile", art: "mustdo", info: "Altstadt der Hauptstadt" },
      { name: "Loch Ness & Urquhart Castle", art: "mustdo", info: "Burgruine am berühmten See" },
      { name: "Glencoe", art: "aktivitaet", info: "Wildes Tal für Wanderungen" },
    ],
    essen: ["Haggis", "Shortbread", "Single Malt Whisky"],
    tipp: "Mückenspray für den Sommer – die Midges sind berüchtigt.",
    stichworte: ["schottland", "edinburgh", "skye"],
  },
  {
    id: "amsterdam", name: "Amsterdam", land: "Niederlande", iso2: "nl", region: "Europa", kategorie: "stadt", emoji: "🚲",
    kurz: "Grachten, Giebelhäuser, Fahrräder und Weltklasse-Museen.",
    reisezeit: "April–Mai (Tulpen), Juni–September",
    highlights: [
      { name: "Rijksmuseum", art: "mustdo", info: "Rembrandts Nachtwache" },
      { name: "Anne Frank Haus", art: "mustdo", info: "Tickets nur online, Wochen vorher" },
      { name: "Grachtenfahrt", art: "aktivitaet", info: "Am schönsten im kleinen offenen Boot" },
      { name: "Keukenhof", art: "aktivitaet", info: "Tulpenpark, nur im Frühling geöffnet" },
    ],
    essen: ["Stroopwafels", "Poffertjes", "Bitterballen"],
    tipp: "Fahrradwege nicht als Gehweg nutzen – hier haben Radler Vorrang.",
    stichworte: ["holland", "niederlande"],
  },
  {
    id: "prag", name: "Prag", land: "Tschechien", iso2: "cz", region: "Europa", kategorie: "kultur", emoji: "🏛️",
    kurz: "Die Goldene Stadt: Burg, Brücken, Türme und gemütliche Bierkeller.",
    reisezeit: "April–Juni, September–Oktober, Advent",
    highlights: [
      { name: "Prager Burg", art: "mustdo", info: "Größtes geschlossenes Burgareal der Welt" },
      { name: "Karlsbrücke", art: "mustdo", info: "Bei Sonnenaufgang fast menschenleer" },
      { name: "Astronomische Uhr", art: "mustdo", info: "Zur vollen Stunde am Altstädter Ring" },
      { name: "Kleinseite", art: "aktivitaet", info: "Barocke Gassen unterhalb der Burg" },
    ],
    essen: ["Svíčková", "Trdelník", "Pilsner"],
    tipp: "Nur an offiziellen Wechselstuben oder am Automaten Geld tauschen.",
  },
  {
    id: "wien", name: "Wien", land: "Österreich", iso2: "at", region: "Europa", kategorie: "kultur", emoji: "🏛️",
    kurz: "Kaiserliche Pracht, Kaffeehauskultur, Musik und Heurige.",
    reisezeit: "April–Oktober, Advent",
    highlights: [
      { name: "Schloss Schönbrunn", art: "mustdo", info: "Habsburger Sommerresidenz mit Park" },
      { name: "Stephansdom", art: "mustdo", info: "Turm besteigen für den Blick" },
      { name: "Naschmarkt", art: "aktivitaet", info: "Marktstände und Lokale" },
      { name: "Heuriger in Grinzing", art: "aktivitaet", info: "Wein am Stadtrand" },
    ],
    essen: ["Wiener Schnitzel", "Sachertorte", "Kaiserschmarrn"],
    tipp: "Im Kaffeehaus ruhig länger sitzen – zum Kaffee gibt's immer ein Glas Wasser.",
  },
  {
    id: "alpen-schweiz", name: "Schweizer Alpen", land: "Schweiz", iso2: "ch", region: "Europa", kategorie: "natur", emoji: "⛷️",
    kurz: "Ikonische Gipfel, Panoramazüge, Bergseen und perfekte Wanderwege.",
    reisezeit: "Juni–September, Dezember–April (Ski)",
    highlights: [
      { name: "Matterhorn & Zermatt", art: "mustdo", info: "Autofreier Ort mit Blick aufs Matterhorn" },
      { name: "Jungfraujoch", art: "aktivitaet", info: "Zug aufs Top of Europe" },
      { name: "Glacier Express", art: "aktivitaet", info: "Panoramazug Zermatt–St. Moritz" },
      { name: "Oeschinensee", art: "mustdo", info: "Türkiser Bergsee bei Kandersteg" },
    ],
    essen: ["Käsefondue", "Raclette", "Rösti"],
    tipp: "Der Swiss Travel Pass lohnt sich bei vielen Zug- und Bergbahnfahrten.",
    stichworte: ["schweiz", "zermatt", "interlaken"],
  },
  {
    id: "ostsee", name: "Ostseeküste", land: "Deutschland", iso2: "de", region: "Europa", kategorie: "strand", emoji: "🏖️",
    kurz: "Weite Sandstrände, Strandkörbe, Kreidefelsen und Seebäder mit Bäderarchitektur.",
    reisezeit: "Juni–September",
    highlights: [
      { name: "Kreidefelsen auf Rügen", art: "mustdo", info: "Nationalpark Jasmund und Königsstuhl" },
      { name: "Seebrücke Ahlbeck auf Usedom", art: "mustdo", info: "Bäderarchitektur und Promenade" },
      { name: "Darß", art: "aktivitaet", info: "Weststrand und Urwald per Rad" },
      { name: "Hansestadt Wismar oder Stralsund", art: "aktivitaet", info: "Backsteingotik und Hafen" },
    ],
    essen: ["Fischbrötchen", "Sanddorn-Torte", "Räucherfisch"],
    tipp: "Strandkörbe in der Hochsaison vorab reservieren.",
    stichworte: ["rügen", "ruegen", "usedom"],
  },

  // ---------- Geheimtipps & Winter ----------
  {
    id: "azoren", name: "Azoren", land: "Portugal", iso2: "pt", region: "Europa", kategorie: "natur", emoji: "🏔️",
    kurz: "Grüne Vulkaninseln mitten im Atlantik: Kraterseen, heiße Quellen und Wale.",
    reisezeit: "Mai–September",
    highlights: [
      { name: "Kraterseen Sete Cidades", art: "mustdo", info: "Zwillingsseen in Blau und Grün auf São Miguel" },
      { name: "Thermalbad Terra Nostra", art: "aktivitaet", info: "Baden im eisenhaltigen warmen Wasser" },
      { name: "Whale-Watching", art: "aktivitaet", info: "Pottwale und Delfine fast ganzjährig" },
      { name: "Teeplantage Gorreana", art: "mustdo", info: "Europas älteste Teeplantage" },
    ],
    essen: ["Cozido das Furnas", "Ananas der Azoren", "Queijo de São Jorge"],
    tipp: "Das Wetter wechselt mehrmals am Tag – Regenjacke immer dabei haben.",
    stichworte: ["são miguel", "sao miguel"],
  },
  {
    id: "madeira", name: "Madeira", land: "Portugal", iso2: "pt", region: "Europa", kategorie: "natur", emoji: "🏔️",
    kurz: "Blumeninsel mit Levadas, Lorbeerwäldern und milden Temperaturen das ganze Jahr.",
    reisezeit: "ganzjährig",
    highlights: [
      { name: "Levada-Wanderung 25 Fontes", art: "aktivitaet", info: "Entlang alter Wasserkanäle zu Wasserfällen" },
      { name: "Pico do Arieiro", art: "mustdo", info: "Sonnenaufgang über den Wolken" },
      { name: "Korbschlittenfahrt in Funchal", art: "aktivitaet", info: "Traditionelle Abfahrt ab Monte" },
      { name: "Naturpools von Porto Moniz", art: "mustdo", info: "Baden in Lavabecken" },
    ],
    essen: ["Espetada", "Bolo do caco", "Poncha"],
    tipp: "Silvester in Funchal mit dem großen Feuerwerk ist ein echtes Erlebnis.",
    stichworte: ["funchal"],
  },
  {
    id: "albanien", name: "Albanische Riviera", land: "Albanien", iso2: "al", region: "Europa", kategorie: "strand", emoji: "🏖️",
    kurz: "Türkisfarbene Buchten, günstige Preise und noch wenig Massentourismus.",
    reisezeit: "Juni, September",
    highlights: [
      { name: "Strand von Ksamil", art: "mustdo", info: "Karibisch wirkende Inselchen vor der Küste" },
      { name: "Antikes Butrint", art: "mustdo", info: "Ruinenstadt im Nationalpark (UNESCO)" },
      { name: "Blaues Auge (Syri i Kaltër)", art: "mustdo", info: "Leuchtend blaue Karstquelle" },
      { name: "Llogara-Pass", art: "aktivitaet", info: "Panoramastraße hoch über dem Meer" },
    ],
    essen: ["Byrek", "Tavë kosi", "Frischer Fisch"],
    tipp: "Bargeld (Lek) mitnehmen – in kleineren Orten wird selten Karte akzeptiert.",
    stichworte: ["ksamil", "saranda"],
  },
  {
    id: "kotor", name: "Bucht von Kotor", land: "Montenegro", iso2: "me", region: "Europa", kategorie: "kultur", emoji: "🏛️",
    kurz: "Fjordartige Bucht mit venezianischen Altstädten zwischen steilen Bergen.",
    reisezeit: "Mai–Juni, September–Oktober",
    highlights: [
      { name: "Altstadt von Kotor", art: "mustdo", info: "Verwinkelte Gassen (UNESCO)" },
      { name: "Festungsaufstieg San Giovanni", art: "aktivitaet", info: "1.350 Stufen mit Blick über die Bucht" },
      { name: "Perast & Inselkirche", art: "mustdo", info: "Bootsfahrt zur Kirche Gospa od Škrpjela" },
      { name: "Nationalpark Lovćen", art: "aktivitaet", info: "Serpentinenstraße und Mausoleum" },
    ],
    essen: ["Njeguški pršut", "Muscheln aus der Bucht", "Krempita"],
    tipp: "Wenn Kreuzfahrtschiffe anlegen, die Altstadt am frühen Morgen oder Abend besuchen.",
    stichworte: ["montenegro"],
  },
  {
    id: "slowenien", name: "Slowenien: Bled & Soča", land: "Slowenien", iso2: "si", region: "Europa", kategorie: "natur", emoji: "⛺",
    kurz: "Bergseen, smaragdgrüne Flüsse und Outdoor-Abenteuer auf kleinem Raum.",
    reisezeit: "Mai–September",
    highlights: [
      { name: "Bleder See mit Inselkirche", art: "mustdo", info: "Mit der Pletna-Gondel zur Insel" },
      { name: "Vintgar-Klamm", art: "aktivitaet", info: "Holzstege durch eine Schlucht" },
      { name: "Rafting auf der Soča", art: "aktivitaet", info: "Smaragdgrüner Wildfluss" },
      { name: "Höhle von Postojna", art: "mustdo", info: "Mit der Höhlenbahn ins Erdinnere" },
    ],
    essen: ["Bleder Cremeschnitte", "Štruklji", "Kranjska klobasa"],
    tipp: "Ideal mit dem Auto ab Deutschland – für Autobahnen braucht es eine digitale Vignette.",
    stichworte: ["bled", "ljubljana"],
  },
  {
    id: "lappland", name: "Finnisch-Lappland", land: "Finnland", iso2: "fi", region: "Europa", kategorie: "roadtrip", emoji: "⛷️",
    kurz: "Winterwunderland mit Polarlichtern, Huskys, Rentieren und Glas-Iglus.",
    reisezeit: "Dezember–März",
    highlights: [
      { name: "Polarlichter beobachten", art: "mustdo", info: "Klare, dunkle Nächte abseits der Orte" },
      { name: "Husky-Safari", art: "aktivitaet", info: "Mit dem Schlittengespann durch verschneite Wälder" },
      { name: "Weihnachtsmanndorf in Rovaniemi", art: "mustdo", info: "Direkt am Polarkreis" },
      { name: "Nacht im Glas-Iglu", art: "aktivitaet", info: "Polarlichter vom Bett aus" },
    ],
    essen: ["Rentiereintopf (Poronkäristys)", "Lachssuppe", "Leipäjuusto mit Moltebeeren"],
    tipp: "Bei bis zu −30 °C ist Thermokleidung Pflicht – viele Unterkünfte verleihen sie.",
    stichworte: ["rovaniemi", "polarlichter", "weihnachten"],
  },
  // ---------- Weltweit ----------
  {
    id: "marrakesch", name: "Marrakesch", land: "Marokko", iso2: "ma", region: "Weltweit", kategorie: "kultur", emoji: "✈️",
    kurz: "Souks, Riads, Gärten und das Atlasgebirge vor der Haustür.",
    reisezeit: "März–Mai, Oktober–November",
    highlights: [
      { name: "Platz Djemaa el Fna", art: "mustdo", info: "Gaukler und Garküchen am Abend" },
      { name: "Jardin Majorelle", art: "mustdo", info: "Blauer Garten von Yves Saint Laurent" },
      { name: "Souks der Medina", art: "aktivitaet", info: "Handeln gehört dazu" },
      { name: "Ausflug ins Atlasgebirge", art: "aktivitaet", info: "Berberdörfer und Ourika-Tal" },
    ],
    essen: ["Tajine", "Couscous", "Minztee"],
    tipp: "Im Riad übernachten – ruhige Innenhöfe mitten in der Altstadt.",
    stichworte: ["marokko"],
  },
  {
    id: "new-york", name: "New York", land: "USA", iso2: "us", region: "Weltweit", kategorie: "stadt", emoji: "🏙️",
    kurz: "Skyline, Broadway, Central Park und Viertel mit eigenem Charakter.",
    reisezeit: "April–Juni, September–November",
    highlights: [
      { name: "Central Park", art: "aktivitaet", info: "Mit dem Rad oder zu Fuß" },
      { name: "Aussicht vom Top of the Rock", art: "mustdo", info: "Mit Blick aufs Empire State Building" },
      { name: "Brooklyn Bridge", art: "aktivitaet", info: "Zu Fuß nach DUMBO" },
      { name: "Freiheitsstatue", art: "mustdo", info: "Fähre ab Battery Park" },
    ],
    essen: ["Bagel", "New York Pizza", "Cheesecake"],
    tipp: "Für die Einreise vorab die ESTA beantragen.",
    stichworte: ["usa", "nyc", "manhattan"],
  },
  {
    id: "thailand", name: "Thailands Inseln", land: "Thailand", iso2: "th", region: "Weltweit", kategorie: "strand", emoji: "🏝️",
    kurz: "Kalksteinfelsen, Traumstrände, Garküchen und Tempel.",
    reisezeit: "November–April",
    highlights: [
      { name: "Phi-Phi-Inseln", art: "aktivitaet", info: "Longtail-Bootstour und Schnorcheln" },
      { name: "Railay Beach bei Krabi", art: "mustdo", info: "Nur per Boot erreichbar, Kletterfelsen" },
      { name: "Koh Samui & Ang Thong", art: "aktivitaet", info: "Nationalpark mit 42 Inseln" },
      { name: "Tempel Wat Arun in Bangkok", art: "mustdo", info: "Als Stopover vor dem Inselurlaub" },
    ],
    essen: ["Pad Thai", "Green Curry", "Mango Sticky Rice"],
    tipp: "Für Tempel Schultern und Knie bedecken.",
    stichworte: ["phuket", "krabi", "bangkok", "koh samui"],
  },
  {
    id: "bali", name: "Bali", land: "Indonesien", iso2: "id", region: "Weltweit", kategorie: "wellness", emoji: "🧘",
    kurz: "Reisterrassen, Tempel, Yoga, Surfstrände und tropische Wasserfälle.",
    reisezeit: "April–Oktober",
    highlights: [
      { name: "Reisterrassen von Tegallalang", art: "mustdo", info: "Früh morgens im schönsten Licht" },
      { name: "Ubud", art: "aktivitaet", info: "Yoga, Affenwald und Kunsthandwerk" },
      { name: "Tempel Uluwatu", art: "mustdo", info: "Klippentempel mit Kecak-Tanz bei Sonnenuntergang" },
      { name: "Nusa Penida", art: "aktivitaet", info: "Kelingking Beach und Manta-Schnorcheln" },
    ],
    essen: ["Nasi Goreng", "Babi Guling", "Smoothie Bowl"],
    tipp: "Für die Einreise ist ein Visum on Arrival bzw. e-Visum nötig – vorher informieren.",
    stichworte: ["indonesien", "ubud"],
  },
  {
    id: "japan", name: "Japan", land: "Japan", iso2: "jp", region: "Weltweit", kategorie: "kultur", emoji: "✈️",
    kurz: "Neonmetropolen, stille Tempel, Kirschblüte und die beste Küche der Welt.",
    reisezeit: "März–Mai (Kirschblüte), Oktober–November",
    highlights: [
      { name: "Tokio: Shibuya & Asakusa", art: "aktivitaet", info: "Moderne trifft Tradition" },
      { name: "Kyoto: Fushimi Inari", art: "mustdo", info: "Tausende rote Tore – früh hingehen" },
      { name: "Hiroshima & Miyajima", art: "mustdo", info: "Friedenspark und schwimmendes Tor" },
      { name: "Fuji-Region", art: "aktivitaet", info: "Blick auf den Fuji vom Kawaguchiko-See" },
    ],
    essen: ["Sushi", "Ramen", "Okonomiyaki"],
    tipp: "Eine IC-Karte (Suica/Pasmo) fürs Handy einrichten – damit fährt und bezahlt man fast überall.",
    stichworte: ["tokio", "kyoto", "kirschblüte"],
  },
  {
    id: "kanada", name: "Kanadische Rockies", land: "Kanada", iso2: "ca", region: "Weltweit", kategorie: "natur", emoji: "🏕️",
    kurz: "Türkise Gletscherseen, endlose Wälder, Bären und Elche.",
    reisezeit: "Juni–September",
    highlights: [
      { name: "Lake Louise & Moraine Lake", art: "mustdo", info: "Zufahrt im Sommer nur per Shuttle" },
      { name: "Icefields Parkway", art: "aktivitaet", info: "Traumstraße zwischen Banff und Jasper" },
      { name: "Banff", art: "mustdo", info: "Bergort im ältesten Nationalpark Kanadas" },
      { name: "Kanutour", art: "aktivitaet", info: "Auf den Gletscherseen paddeln" },
    ],
    essen: ["Poutine", "Ahornsirup-Pancakes", "Nanaimo Bars"],
    tipp: "Für die Einreise eine eTA beantragen und Bärenspray für Wanderungen mitnehmen.",
    stichworte: ["banff", "jasper"],
  },
  {
    id: "malediven", name: "Malediven", land: "Malediven", iso2: "mv", region: "Weltweit", kategorie: "wellness", emoji: "🏝️",
    kurz: "Atolle mit Überwasserbungalows, Hausriffen und puderweißem Sand.",
    reisezeit: "November–April",
    highlights: [
      { name: "Schnorcheln am Hausriff", art: "aktivitaet", info: "Rochen, Schildkröten und Riffhaie" },
      { name: "Sandbank-Picknick", art: "aktivitaet", info: "Per Boot auf eine einsame Sandbank" },
      { name: "Mantas & Walhaie im Süd-Ari-Atoll", art: "mustdo", info: "Ganzjährig gute Chancen auf Walhaie" },
      { name: "Hauptstadt Malé", art: "aktivitaet", info: "Fischmarkt und Freitagsmoschee" },
    ],
    essen: ["Mas Huni", "Garudhiya", "Frischer Thunfisch"],
    tipp: "Auf bewohnten Inseln gelten Kleidungsregeln – Bikini nur an ausgewiesenen Stränden.",
  },
];

// Weitere Ziele (Regionen, Inseln, Städte) – siehe lib/destinations2.ts
export const DESTINATIONS: Destination[] = [...BASE_DESTINATIONS, ...MORE_DESTINATIONS];


// ---------- Zusatzmerkmale für Filter & Empfehlungen ----------
// monate: beste Reisemonate (1–12) · budget: 1 günstig – 3 teuer ·
// anreise: ungefähre Reisezeit ab Berlin in Stunden · familie: gut mit Kindern
export type Interesse = "natur" | "strand" | "kultur" | "aktiv" | "kulinarik" | "wellness" | "roadtrip" | "abenteuer";
export type DestMeta = { monate: number[]; budget: 1 | 2 | 3; anreise: number; familie: boolean; interessen: Interesse[]; label?: "Top Tipp" | "Beliebt" | "Geheimtipp" };

const M = (monate: number[], budget: 1 | 2 | 3, anreise: number, familie: boolean, interessen: Interesse[], label?: DestMeta["label"]): DestMeta => ({ monate, budget, anreise, familie, interessen, label });

const BASE_META: Record<string, DestMeta> = {
  mallorca: M([5, 6, 9, 10], 2, 2.5, true, ["strand", "natur", "aktiv"], "Beliebt"),
  andalusien: M([3, 4, 5, 10, 11], 2, 3.5, true, ["kultur", "kulinarik", "roadtrip"], "Top Tipp"),
  barcelona: M([4, 5, 6, 9, 10], 2, 2.5, true, ["kultur", "strand", "kulinarik"], "Beliebt"),
  teneriffa: M([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 2, 5, true, ["natur", "strand", "aktiv"]),
  algarve: M([5, 6, 9, 10], 2, 4, true, ["strand", "aktiv", "roadtrip"], "Beliebt"),
  lissabon: M([3, 4, 5, 6, 9, 10], 2, 3.5, true, ["kultur", "kulinarik"], "Top Tipp"),
  toskana: M([4, 5, 6, 9, 10], 3, 10, true, ["kultur", "kulinarik", "roadtrip", "natur"], "Top Tipp"),
  rom: M([4, 5, 6, 9, 10], 2, 2, true, ["kultur", "kulinarik"]),
  gardasee: M([5, 6, 7, 8, 9], 2, 9, true, ["natur", "aktiv", "wellness"], "Beliebt"),
  amalfi: M([5, 6, 9], 3, 2.5, false, ["strand", "kulinarik", "aktiv"]),
  sardinien: M([5, 6, 9], 2, 2.5, true, ["strand", "natur"], "Geheimtipp"),
  dolomiten: M([1, 2, 3, 6, 7, 8, 9, 12], 3, 9, true, ["natur", "aktiv", "abenteuer"], "Top Tipp"),
  paris: M([4, 5, 6, 9, 10, 12], 3, 2, true, ["kultur", "kulinarik"]),
  "cote-azur": M([5, 6, 9], 3, 2.5, true, ["strand", "kulinarik", "kultur"]),
  provence: M([6, 7, 9], 2, 12, true, ["natur", "kulinarik", "roadtrip"], "Geheimtipp"),
  dalmatien: M([5, 6, 9], 2, 2, true, ["strand", "natur", "kultur"], "Beliebt"),
  kreta: M([5, 6, 9, 10], 1, 3.5, true, ["strand", "natur", "aktiv"]),
  santorini: M([5, 6, 9, 10], 3, 4, false, ["wellness", "strand"], "Top Tipp"),
  norwegen: M([1, 2, 3, 6, 7, 8, 9, 12], 3, 4, true, ["natur", "roadtrip", "abenteuer"], "Top Tipp"),
  island: M([1, 2, 3, 6, 7, 8, 9, 12], 3, 4, false, ["natur", "abenteuer", "roadtrip"], "Top Tipp"),
  schottland: M([5, 6, 7, 8, 9], 2, 2.5, false, ["natur", "roadtrip", "kultur"], "Geheimtipp"),
  amsterdam: M([4, 5, 6, 7, 8, 9, 12], 3, 6, true, ["kultur", "aktiv"]),
  prag: M([4, 5, 6, 9, 10, 12], 1, 4.5, true, ["kultur", "kulinarik"], "Beliebt"),
  wien: M([4, 5, 6, 7, 8, 9, 10, 12], 2, 8, true, ["kultur", "kulinarik"]),
  "alpen-schweiz": M([1, 2, 3, 6, 7, 8, 9, 12], 3, 10, true, ["natur", "aktiv", "abenteuer"]),
  ostsee: M([6, 7, 8, 9], 2, 3, true, ["strand", "natur", "wellness"]),
  azoren: M([5, 6, 7, 8, 9], 2, 7, true, ["natur", "abenteuer", "aktiv"], "Geheimtipp"),
  madeira: M([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 2, 5, true, ["natur", "aktiv", "wellness"], "Geheimtipp"),
  albanien: M([6, 9], 1, 2.5, true, ["strand", "abenteuer"], "Geheimtipp"),
  kotor: M([5, 6, 9, 10], 1, 2.5, true, ["kultur", "strand"], "Geheimtipp"),
  slowenien: M([5, 6, 7, 8, 9], 1, 9, true, ["natur", "aktiv", "abenteuer"], "Geheimtipp"),
  lappland: M([12, 1, 2, 3], 3, 4, true, ["abenteuer", "natur"], "Top Tipp"),
  marrakesch: M([3, 4, 5, 10, 11], 1, 4.5, false, ["kultur", "kulinarik", "abenteuer"]),
  "new-york": M([4, 5, 6, 9, 10, 11, 12], 3, 9, true, ["kultur", "kulinarik"], "Beliebt"),
  thailand: M([11, 12, 1, 2, 3, 4], 1, 13, true, ["strand", "kulinarik", "abenteuer"], "Beliebt"),
  bali: M([4, 5, 6, 7, 8, 9, 10], 1, 17, true, ["wellness", "strand", "kultur"], "Beliebt"),
  japan: M([3, 4, 5, 10, 11], 3, 14, true, ["kultur", "kulinarik"], "Top Tipp"),
  kanada: M([6, 7, 8, 9], 3, 12, true, ["natur", "roadtrip", "abenteuer"]),
  malediven: M([11, 12, 1, 2, 3, 4], 3, 11, false, ["wellness", "strand"], "Top Tipp"),
};
export const META: Record<string, DestMeta> = { ...BASE_META, ...MORE_META };


export const metaOf = (d: Destination): DestMeta => META[d.id] || M([], 2, 5, true, []);

// Themenwelten für "Entdecken"
export const THEMES: { id: string; title: string; sub: string; spot: SpotName; ids: string[] }[] = [
  { id: "buchten", title: "Die schönsten Buchten Europas", sub: "Türkises Wasser, feiner Sand", spot: "strand", ids: ["sardinien", "korsika", "menorca", "pag", "albanien", "algarve", "mallorca", "kreta", "dalmatien", "amalfi", "naxos"] },
  { id: "weihnachten", title: "Besondere Ziele für Weihnachten", sub: "Winterzauber oder Sonne tanken", spot: "ski", ids: ["lappland", "elsass", "wien", "prag", "budapest", "madeira", "teneriffa", "gran-canaria", "dubai", "new-york", "kapstadt"] },
  { id: "roadtrips", title: "Die schönsten Roadtrips", sub: "Unterwegs ist das Ziel", spot: "roadtrip", ids: ["island", "irland-west", "schottland", "norwegen", "bretagne", "peloponnes", "kalifornien", "kapstadt", "provence", "kanada", "toskana", "andalusien"] },
  { id: "geheim", title: "Geheimtipps abseits der Massen", sub: "Noch nicht überlaufen", spot: "karte", ids: ["azoren", "pag", "albanien", "kotor", "slowenien", "peloponnes", "naxos", "baskenland", "elsass", "sri-lanka", "madeira", "schottland"] },
  { id: "wasserfaelle", title: "Naturhighlights & Wasserfälle", sub: "Für Naturliebhaber", spot: "natur", ids: ["island", "plitvice", "lofoten", "slowenien", "azoren", "norwegen", "costa-rica", "madeira", "kanada", "kappadokien"] },
  { id: "familie", title: "Besondere Orte für Familien", sub: "Kurze Wege, viel zu erleben", spot: "camping", ids: ["gardasee", "kvarner", "ostsee", "allgaeu", "fuerteventura", "mallorca", "kreta", "teneriffa", "tirol", "slowenien"] },
  { id: "neu", title: "Neue Reiseinspirationen", sub: "Einmal im Leben", spot: "ideen", ids: ["japan", "vietnam", "costa-rica", "bali", "mauritius", "seychellen", "marrakesch", "kanada", "malediven", "thailand", "lappland"] },
];

const MONATE = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
export const monatName = (m: number) => MONATE[(m - 1 + 12) % 12];

// Ziele, die in den nächsten Wochen Saison haben (für saisonale Empfehlungen)
export function inSaison(d: Destination, date = new Date()): boolean {
  const m = date.getMonth() + 1;
  const next = (m % 12) + 1;
  const mo = metaOf(d).monate;
  return mo.includes(m) || mo.includes(next);
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function searchDestinations(q: string): Destination[] {
  const n = norm(q.trim());
  if (n.length < 2) return [];
  return DESTINATIONS.filter((d) =>
    [d.name, d.land, ...(d.stichworte || [])].some((v) => norm(v).includes(n))
  );
}
