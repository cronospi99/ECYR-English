/* The Airport — a long terminal at night: one concourse with moving walkways, rooms on both sides that
   connect behind it, three gates and a service tunnel that links them to the hangar. */
import type { Door, Furniture, MapSpec, Room } from "../map";

const V = (x: number, y: number, w: number, h: number): Door => ({ x, y, w, h, v: true });
const H = (x: number, y: number, w: number, h: number): Door => ({ x, y, w, h, v: false });
const F = (kind: string, x: number, y: number, w: number, h: number, label?: string, c?: string): Furniture => ({ kind, x, y, w, h, label, c });
const grid = (kind: string, x: number, y: number, w: number, h: number, nx: number, ny: number, dx: number, dy: number, c?: string): Furniture[] =>
  Array.from({ length: nx * ny }, (_, i) => F(kind, x + (i % nx) * dx, y + Math.floor(i / nx) * dy, w, h, undefined, c));

const rooms: Room[] = [
  { id: "checkin", en: "Check-in Hall", es: "Mostradores", about: "Show your passport, drop your bags and get your boarding pass.", clue: ["You show your passport and leave your bags here.", "It's where you go first when you arrive at the airport.", "Long queues form here as soon as the desks open."], r: { x: 120, y: 220, w: 1000, h: 860 }, floor: "terrazzo", accent: "#4fb7e8" },
  { id: "security", en: "Security", es: "Seguridad", about: "Laptops out, liquids out, and please don't joke.", clue: ["You take off your shoes and your belt here.", "It's where they check what is inside your bag.", "Forget to empty your bottle and it will be confiscated here."], r: { x: 1220, y: 220, w: 620, h: 860 }, floor: "tile", accent: "#f5c518" },
  { id: "duty", en: "Duty-free Shop", es: "Tienda Duty-free", about: "Perfume, chocolate and things nobody needs.", clue: ["You buy perfume and chocolate here.", "It's the shop where you don't pay tax.", "Passengers splash out here while they kill time."], r: { x: 1940, y: 220, w: 640, h: 400 }, floor: "marble", accent: "#ef8fc4" },
  { id: "lost", en: "Lost Luggage", es: "Equipaje Perdido", about: "Every suitcase here has a story, and no owner.", clue: ["Your suitcase isn't here? Ask in this office!", "It's the office that looks for bags which didn't arrive.", "Unclaimed suitcases gather dust in this office."], r: { x: 1940, y: 720, w: 640, h: 360 }, floor: "wood", accent: "#2fb3a0" },
  { id: "lounge", en: "VIP Lounge", es: "Sala VIP", about: "Free snacks, soft sofas and people who fly too much.", clue: ["There are sofas and free drinks. It's for special passengers.", "It's where passengers can relax before their flight.", "Frequent flyers unwind here, away from the crowds."], r: { x: 2680, y: 220, w: 560, h: 860 }, floor: "carpet", accent: "#c9a227" },
  { id: "tower", en: "Control Tower", es: "Torre de Control", about: "\"Cleared for take-off\" is said here two hundred times a day.", clue: ["People here talk to the pilots.", "It's where they tell the planes when to land.", "Nothing takes off without the say-so of the people in here."], r: { x: 3340, y: 220, w: 520, h: 380 }, floor: "lab", accent: "#8fd14f" },
  { id: "crew", en: "Crew Room", es: "Sala de Tripulación", about: "Pilots and flight attendants plan the next flight here.", clue: ["Pilots rest and drink coffee here.", "It's where the flight attendants get ready for the next flight.", "Those who fly the planes are briefed in here."], r: { x: 3340, y: 700, w: 520, h: 380 }, floor: "wood", accent: "#3a5bc7" },
  { id: "restaurant", en: "Food Court", es: "Plaza de Comidas", about: "Burgers, sushi and coffee at airport prices.", clue: ["You eat here before your flight.", "It's where you can have a meal while you wait.", "Overpriced sandwiches are its speciality."], r: { x: 3960, y: 220, w: 1120, h: 860 }, floor: "check", accent: "#e94f64" },
  { id: "baggage", en: "Baggage Claim", es: "Entrega de Equipaje", about: "Round and round go the suitcases.", clue: ["You wait for your suitcase here.", "It's where you pick up your bags after the flight.", "Weary travellers stare at a moving belt here."], r: { x: 120, y: 1820, w: 900, h: 860 }, floor: "terrazzo", accent: "#f07a1a" },
  { id: "customs", en: "Immigration", es: "Inmigración", about: "\"What is the purpose of your visit?\"", clue: ["An officer looks at your passport and asks questions.", "It's where they ask how long you are going to stay.", "Your documents had better be in order when you get here."], r: { x: 1120, y: 1820, w: 520, h: 860 }, floor: "tile", accent: "#9b6bd3" },
  { id: "gatea", en: "Gate A", es: "Puerta A", about: "Now boarding: London.", clue: ["The plane to London leaves from here. It's the first gate.", "It's the gate which is closest to immigration.", "Of the three, this one borders on the officers' booths."], r: { x: 1740, y: 1820, w: 620, h: 600 }, floor: "carpet", accent: "#e23d4f" },
  { id: "gateb", en: "Gate B", es: "Puerta B", about: "Now boarding: Toronto. Please have your passport ready.", clue: ["The plane to Toronto leaves from here. It's the gate in the middle.", "It's the gate that is between the other two.", "Flanked by its two twins, this one serves Canada."], r: { x: 2460, y: 1820, w: 620, h: 600 }, floor: "carpet", accent: "#3f8f4a" },
  { id: "gatec", en: "Gate C", es: "Puerta C", about: "Now boarding: Sydney. It's a very long flight.", clue: ["The plane to Sydney leaves from here. It's the last gate.", "It's the gate you should go to if you're flying to Australia.", "Those facing the longest haul of all board here."], r: { x: 3180, y: 1820, w: 620, h: 600 }, floor: "carpet", accent: "#f5c518" },
  { id: "medical", en: "First Aid", es: "Primeros Auxilios", about: "For headaches, nerves and people who run too fast.", clue: ["You go here when you feel ill.", "It's where you should go if you've hurt yourself.", "Anyone taken ill before boarding is seen to here."], r: { x: 3900, y: 1820, w: 440, h: 400 }, floor: "tile", accent: "#ef8fc4" },
  { id: "bath", en: "Restrooms", es: "Baños", about: "Wash your hands! (When they are open…)", clue: ["You wash your hands here.", "It's where you go when you need to freshen up.", "You'd excuse yourself politely before heading here."], r: { x: 4440, y: 1820, w: 640, h: 400 }, floor: "tile", accent: "#4fb7e8" },
  { id: "hangar", en: "Hangar", es: "Hangar", about: "Engineers check every screw before a plane goes back to work.", clue: ["People repair planes here.", "It's where planes are checked before they fly again.", "Aircraft are overhauled here, bolt by bolt."], r: { x: 3900, y: 2320, w: 1180, h: 360 }, floor: "concrete", accent: "#8b969c" }
];

const BATH: Door = V(4680, 1650, 160, 180);
const doors: Door[] = [
  // north side
  V(420, 1070, 180, 180), V(800, 1070, 180, 180), H(1110, 560, 120, 160), V(1440, 1070, 180, 180), H(1830, 340, 120, 140), H(1830, 840, 120, 140), V(2180, 610, 140, 120), V(2180, 1070, 160, 180),
  H(2570, 340, 120, 140), V(2880, 1070, 160, 180), H(3230, 340, 120, 140), H(3230, 840, 120, 140), V(3520, 590, 140, 120), V(3520, 1070, 160, 180), H(3850, 340, 120, 140), H(3850, 840, 120, 140), V(4260, 1070, 180, 180), V(4760, 1070, 180, 180),
  // south side
  V(480, 1650, 180, 180), H(1010, 2180, 120, 160), V(1290, 1650, 180, 180), H(1630, 2520, 120, 160), V(1960, 1650, 180, 180), V(2680, 1650, 180, 180), V(3400, 1650, 180, 180),
  V(1960, 2410, 160, 120), V(2680, 2410, 160, 120), V(3400, 2410, 160, 120), H(3790, 2520, 120, 160), V(4040, 1650, 160, 180), H(4330, 1960, 120, 140), BATH, V(4040, 2210, 160, 120), V(4700, 2210, 160, 120)
];

const furniture: Furniture[] = [
  // check-in
  ...grid("checkin", 200, 330, 150, 60, 4, 1, 220, 0), ...grid("barrier", 260, 560, 200, 20, 3, 2, 270, 110), F("trolley", 160, 860, 70, 50), F("plant", 1050, 240, 60, 60), F("plant", 140, 1000, 60, 60), F("salesdesk", 960, 780, 120, 50),
  // security
  F("xray", 1270, 460, 160, 90), F("xray", 1620, 460, 160, 90), F("barrier", 1300, 740, 180, 20), F("barrier", 1580, 740, 180, 20), F("crate", 1240, 980, 80, 60),
  // duty free
  F("shopshelf", 2000, 260, 200, 50), F("shopshelf", 2300, 260, 200, 50), F("perfume", 2040, 440, 90, 70), F("perfume", 2380, 470, 90, 70), F("counter", 2170, 500, 120, 50),
  // lost luggage
  F("rack", 1960, 730, 180, 50), F("rack", 2380, 730, 180, 50), F("suitcases", 1960, 960, 110, 80), F("counter2", 2160, 830, 180, 50, "CLAIMS"), F("suitcases", 2440, 980, 110, 70),
  // lounge
  F("bar", 2900, 250, 300, 60), F("sofa", 2760, 480, 180, 60), F("sofa", 2760, 720, 180, 60), F("coffeetable", 2790, 600, 120, 60), F("sofaV", 3140, 540, 60, 180), F("piano", 3080, 860, 130, 90), F("plant", 2700, 990, 60, 60),
  // tower
  F("console", 3420, 280, 360, 60), F("console", 3400, 470, 120, 50), F("radar", 3700, 460, 90, 90),
  // crew
  F("bigtable", 3470, 830, 220, 100), F("lockers", 3350, 740, 40, 80), F("coffeebar", 3680, 710, 160, 50),
  // food court
  F("counter", 4060, 250, 260, 60, undefined, "#b4441f"), F("counter", 4400, 250, 260, 60, undefined, "#1d7d70"), F("counter", 4740, 250, 260, 60, undefined, "#6c45a0"),
  ...grid("cafetable", 4080, 480, 100, 90, 4, 1, 250, 0), ...grid("cafetable", 4080, 760, 100, 90, 4, 1, 250, 0), F("vending", 5000, 640, 70, 50), F("plant", 3980, 1000, 60, 60),
  // concourse
  F("bell", 2480, 1370, 160, 160), F("kiosk", 640, 1390, 130, 90, "INFO"), F("planter", 300, 1390, 110, 100), F("planter", 4400, 1390, 110, 100), F("planter", 4860, 1390, 110, 100), F("bench", 4560, 1420, 180, 40),
  F("bench", 1180, 1430, 200, 40), F("bench", 1680, 1430, 200, 40), F("bench", 3180, 1430, 200, 40), F("bench", 3680, 1430, 200, 40),
  // baggage claim
  F("carousel", 260, 2010, 480, 140), F("carousel", 260, 2380, 480, 140), F("trolley", 880, 1860, 70, 50), F("trolley", 880, 1940, 70, 50), F("suitcases", 140, 2590, 110, 70), F("plant", 940, 2600, 60, 60),
  // immigration
  F("booth", 1180, 2060, 120, 80), F("booth", 1460, 2060, 120, 80), F("barrier", 1180, 2300, 160, 20), F("barrier", 1420, 2300, 160, 20), F("flag", 1130, 1830, 40, 30), F("salesdesk", 1180, 2520, 120, 50),
  // gates
  ...[1740, 2460, 3180].flatMap((x, i) => [F("gatedesk", x + 440, 1910, 120, 50, "ABC"[i]), ...grid("gateseats", x + 50, 2040, 200, 50, 1, 3, 0, 110), ...grid("gateseats", x + 390, 2090, 180, 50, 1, 2, 0, 130)]),
  // first aid
  F("bedN", 4220, 1870, 100, 150), F("filing", 3910, 1830, 120, 40), F("scale", 3920, 2150, 50, 40),
  // restrooms
  F("stallsH", 4880, 1824, 190, 90), F("sinksH", 4460, 1824, 200, 40), F("stallsH", 4880, 2120, 190, 90),
  // hangar
  F("engine", 4300, 2400, 240, 140), F("toolcart", 4060, 2400, 90, 60), F("crate", 4960, 2340, 90, 70), F("crate", 4960, 2560, 90, 80), F("wing", 4640, 2420, 220, 90), F("barrels", 3920, 2600, 70, 60),
  // service tunnel
  F("barrels", 1800, 2540, 60, 40), F("crate", 2380, 2620, 80, 50), F("barrels", 3140, 2540, 60, 40)
];

export const airport: MapSpec = {
  id: "airport", en: "The Airport", es: "El aeropuerto",
  blurbEn: "A long terminal with moving walkways, three gates and a service tunnel behind them. Fast and full of witnesses.",
  blurbEs: "Una terminal larga con bandas transportadoras, tres puertas de embarque y un túnel de servicio detrás. Rápido y lleno de testigos.",
  size: [6, 20], theme: "airport",
  hall: { id: "hall", en: "Main Concourse", es: "Terminal", about: "Two moving walkways carry you from one end to the other.", accent: "#4fb7e8" },
  w: 5200, h: 3160,
  areas: [
    { x: 120, y: 1240, w: 4960, h: 420, floor: "terrazzo" },
    { x: 1740, y: 2520, w: 2060, h: 160, floor: "steel" }
  ],
  rooms, doors, furniture,
  belts: [
    { x: 940, y: 1270, w: 1300, h: 100, vx: 250, vy: 0 }, { x: 940, y: 1530, w: 1300, h: 100, vx: -250, vy: 0 },
    { x: 2900, y: 1270, w: 1300, h: 100, vx: 250, vy: 0 }, { x: 2900, y: 1530, w: 1300, h: 100, vx: -250, vy: 0 }
  ],
  decals: [
    { kind: "arrow", x: 440, y: 1100, w: 140, h: 100 }, { kind: "rug", x: 2730, y: 450, w: 260, h: 360, c: "#6b4a2e" }, { kind: "yellowline", x: 1180, y: 2220, w: 400, h: 14 },
    { kind: "yellowline", x: 230, y: 1980, w: 540, h: 10 }, { kind: "yellowline", x: 230, y: 2180, w: 540, h: 10 }, { kind: "yellowline", x: 230, y: 2550, w: 540, h: 10 },
    { kind: "letter", x: 1980, y: 1850, w: 140, h: 140, label: "A" }, { kind: "letter", x: 2700, y: 1850, w: 140, h: 140, label: "B" }, { kind: "letter", x: 3420, y: 1850, w: 140, h: 140, label: "C" },
    { kind: "hazardbox", x: 4260, y: 2360, w: 640, h: 220 }
  ],
  stations: [
    { id: "a-checkin", room: "checkin", x: 720, y: 460, mission: "phone", fits: ["dialogue"], label: "Check in a passenger" },
    { id: "a-test", room: "checkin", x: 1000, y: 900, mission: "gap", fits: ["exam"], label: "Language check" },
    { id: "a-guard", room: "security", x: 1500, y: 900, mission: "security", fits: ["judge"], label: "Security check" },
    { id: "a-xray", room: "security", x: 1520, y: 380, mission: "sort", fits: ["match", "judge"], label: "Read the X-ray labels" },
    { id: "a-duty", room: "duty", x: 2250, y: 400, mission: "order", fits: ["gap", "match"], label: "Price the products" },
    { id: "a-lost", room: "lost", x: 2250, y: 950, mission: "errand", fits: [], label: "Return a suitcase" },
    { id: "a-lounge", room: "lounge", x: 3040, y: 460, mission: "reply", fits: ["dialogue"], label: "Small talk" },
    { id: "a-books", room: "lounge", x: 3000, y: 780, mission: "books", fits: [], label: "Find the missing books" },
    { id: "a-tower", room: "tower", x: 3600, y: 410, mission: "listen", fits: ["listen"], label: "Radio the pilot" },
    { id: "a-crew", room: "crew", x: 3580, y: 1000, mission: "unscramble", fits: ["build"], label: "Write the flight plan" },
    { id: "a-menu", room: "restaurant", x: 4530, y: 390, mission: "picture", fits: ["spell", "gap"], label: "Rewrite the menu" },
    { id: "a-order", room: "restaurant", x: 4700, y: 940, mission: "order", fits: ["gap", "dialogue"], label: "Take the order" },
    { id: "a-baggage", room: "baggage", x: 500, y: 2270, mission: "sort", fits: ["match"], label: "Sort the luggage" },
    { id: "a-declare", room: "baggage", x: 860, y: 2480, mission: "spot", fits: ["fix"], label: "Check the declaration" },
    { id: "a-customs", room: "customs", x: 1380, y: 2220, mission: "grammar", fits: ["fix"], label: "Correct the visa form" },
    { id: "a-gatea", room: "gatea", x: 2060, y: 2290, mission: "unscramble", fits: ["build"], label: "Boarding announcement" },
    { id: "a-gateb", room: "gateb", x: 2780, y: 2290, mission: "listen", fits: ["listen"], label: "Last call" },
    { id: "a-gatec", room: "gatec", x: 3500, y: 2290, mission: "levels", fits: ["spell"], label: "Fix the departures board" },
    { id: "a-medical", room: "medical", x: 4120, y: 2050, mission: "reply", fits: ["dialogue", "fix"], label: "Talk to the patient" },
    { id: "a-bath", room: "bath", x: 4600, y: 2030, mission: "sign", fits: ["spell"], label: "Fix the restroom sign" },
    { id: "a-hangar", room: "hangar", x: 4600, y: 2600, mission: "spot", fits: ["judge", "fix"], label: "Safety checklist" },
    { id: "a-ac", room: "hangar", x: 4110, y: 2540, mission: "ac", fits: [], label: "Fix the AC" },
    { id: "a-info", room: "hall", x: 700, y: 1580, mission: "errand", fits: [], label: "Deliver a passport" }
  ],
  vents: [
    { id: "v-checkin", x: 200, y: 740, room: "checkin", links: ["v-baggage", "v-lost"] },
    { id: "v-baggage", x: 840, y: 2620, room: "baggage", links: ["v-checkin", "v-customs"] },
    { id: "v-customs", x: 1540, y: 2440, room: "customs", links: ["v-baggage", "v-gateb"] },
    { id: "v-gateb", x: 2520, y: 1880, room: "gateb", links: ["v-customs", "v-hangar"] },
    { id: "v-hangar", x: 4240, y: 2620, room: "hangar", links: ["v-gateb"] },
    { id: "v-lost", x: 2100, y: 1040, room: "lost", links: ["v-checkin", "v-lounge"] },
    { id: "v-lounge", x: 2740, y: 920, room: "lounge", links: ["v-lost", "v-tower"] },
    { id: "v-tower", x: 3800, y: 560, room: "tower", links: ["v-lounge", "v-restaurant"] },
    { id: "v-restaurant", x: 4960, y: 940, room: "restaurant", links: ["v-tower", "v-medical"] },
    { id: "v-medical", x: 3960, y: 2000, room: "medical", links: ["v-restaurant"] }
  ],
  bell: { x: 2560, y: 1450 },
  fuse: { x: 4980, y: 2480, room: "hangar" },
  panels: [{ id: "A", x: 1060, y: 400, room: "checkin" }, { id: "B", x: 3780, y: 760, room: "crew" }],
  router: { x: 3420, y: 420, room: "tower" },
  board: { x: 1280, y: 400, room: "security" },
  guard: { x: 1680, y: 1000 },
  scanner: { x: 1440, y: 1100, w: 180, h: 40 },
  bathDoor: BATH,
  bookSpots: [
    { x: 160, y: 480 }, { x: 1760, y: 660 }, { x: 2540, y: 580 }, { x: 3180, y: 1040 }, { x: 5040, y: 1040 }, { x: 160, y: 1600 }, { x: 4980, y: 1600 }, { x: 960, y: 2320 },
    { x: 1180, y: 1940 }, { x: 1800, y: 2380 }, { x: 3020, y: 2380 }, { x: 3740, y: 1880 }, { x: 5020, y: 2050 }, { x: 2560, y: 2600 }, { x: 4200, y: 640 }
  ]
};
