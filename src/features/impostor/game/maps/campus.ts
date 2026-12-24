/* The Campus — an open-air map: seven buildings around a plaza, a hedge garden and a canal with five bridges.
   Every building has at least two ways out, so nobody can be cornered and there is always another route. */
import type { Door, Furniture, MapSpec, Rect, Room } from "../map";

const V = (x: number, y: number, w: number, h: number): Door => ({ x, y, w, h, v: true });
const H = (x: number, y: number, w: number, h: number): Door => ({ x, y, w, h, v: false });
const F = (kind: string, x: number, y: number, w: number, h: number, label?: string, c?: string): Furniture => ({ kind, x, y, w, h, label, c });
/* a grid of equal pieces */
const grid = (kind: string, x: number, y: number, w: number, h: number, nx: number, ny: number, dx: number, dy: number, c?: string): Furniture[] =>
  Array.from({ length: nx * ny }, (_, i) => F(kind, x + (i % nx) * dx, y + Math.floor(i / nx) * dy, w, h, undefined, c));

const rooms: Room[] = [
  { id: "library", en: "Library", es: "Biblioteca", about: "Two floors of books, and one rule: silence.", clue: ["It has a lot of books. Be quiet!", "It's where you go when you want to borrow a book.", "Raise your voice in here and somebody will shush you."], r: { x: 200, y: 220, w: 700, h: 820 }, floor: "parquet", accent: "#d0552a" },
  { id: "complab", en: "Computer Lab", es: "Sala de Cómputo", about: "Headphones on: this is where students train their ear.", clue: ["There are computers and headphones here.", "It's the room where students practise listening online.", "Rows of screens, not a single book in sight."], r: { x: 1000, y: 220, w: 360, h: 360 }, floor: "lab", accent: "#4fb7e8" },
  { id: "radio", en: "Radio Station", es: "Emisora", about: "Students run a weekly show in English from this studio.", clue: ["You can speak on the radio here.", "It's the studio that students use to record their show.", "Whatever you say in here may well be broadcast."], r: { x: 1000, y: 700, w: 360, h: 340 }, floor: "carpet", accent: "#e23d4f" },
  { id: "lab", en: "Science Lab", es: "Laboratorio", about: "Experiments, goggles and a lot of careful instructions.", clue: ["You do experiments here.", "It's the place where you have to wear goggles.", "Hypotheses are tested here, occasionally with a bang."], r: { x: 1720, y: 220, w: 560, h: 380 }, floor: "tile", accent: "#8fd14f" },
  { id: "greenhouse", en: "Greenhouse", es: "Invernadero", about: "Plants from five continents, all with labels in English.", clue: ["It's hot. There are plants and flowers inside.", "It's a glass building that is used for growing plants.", "Tropical species thrive under its glass roof all year round."], r: { x: 1720, y: 700, w: 560, h: 340 }, floor: "deck", accent: "#3f8f4a" },
  { id: "lecture", en: "Lecture Hall", es: "Auditorio de Clases", about: "The biggest classroom on campus: a hundred seats and one screen.", clue: ["A big classroom with many, many chairs.", "It's where one professor speaks to a hundred students.", "Large audiences sit through long talks in here."], r: { x: 2380, y: 220, w: 480, h: 820 }, floor: "carpet", accent: "#9b6bd3" },
  { id: "gym", en: "Gym", es: "Gimnasio", about: "Basketball, volleyball and the loudest corner of the campus.", clue: ["You play basketball here.", "It's the place where people do sport indoors.", "You'd work up a sweat here even in the rain."], r: { x: 3460, y: 220, w: 780, h: 840 }, floor: "court", accent: "#f07a1a" },
  { id: "locker", en: "Locker Room", es: "Vestuario", about: "Students change their clothes and leave their bags here.", clue: ["You change your clothes here before sport.", "It's where players leave their bags during a match.", "Teams come here at half-time to rethink their tactics."], r: { x: 4340, y: 220, w: 260, h: 840 }, floor: "tile", accent: "#8b969c" },
  { id: "garden", en: "Hedge Garden", es: "Jardín de Setos", about: "Tall hedges, quiet corners… and nobody can see you.", clue: ["It's outside. The green walls are tall.", "It's the garden that looks like a labyrinth.", "It's all too easy to lose your way between these green walls."], r: { x: 200, y: 1300, w: 1160, h: 960 }, floor: "grass", accent: "#5f9a2b" },
  { id: "plaza", en: "Main Plaza", es: "Plaza Central", about: "The heart of the campus. The emergency bell is here.", clue: ["It's in the centre. There is a big bell.", "It's the open space where everyone meets.", "All paths lead here, and so does every emergency."], r: { x: 1800, y: 1380, w: 1060, h: 800 }, floor: "plaza", accent: "#f5c518" },
  { id: "cafe", en: "Cafeteria", es: "Cafetería", about: "Hot food, long queues and a lot of small talk.", clue: ["You have lunch here.", "It's where students go when they are hungry.", "The queue here gets unbearable around noon."], r: { x: 3460, y: 1480, w: 740, h: 760 }, floor: "check", accent: "#e94f64" },
  { id: "kitchen", en: "Kitchen", es: "Cocina", about: "Where the cafeteria food is prepared. Careful, it's hot!", clue: ["A chef cooks here.", "It's where the food is prepared before lunch.", "If you can't stand the heat, stay out of here."], r: { x: 4300, y: 1480, w: 300, h: 340 }, floor: "tile", accent: "#f5c518" },
  { id: "nurse", en: "Nurse's Office", es: "Enfermería", about: "A bed, a scale and somebody who asks how you feel.", clue: ["You go here when you are ill.", "It's where you should go if you've hurt yourself.", "You'd be sent here if you came down with something."], r: { x: 4300, y: 1920, w: 300, h: 320 }, floor: "tile", accent: "#ef8fc4" },
  { id: "registrar", en: "Registrar", es: "Registro", about: "Forms, more forms and the timetable of every class.", clue: ["You pay for your course and get your timetable here.", "It's the office where you enrol on a course.", "Every bit of student paperwork ends up on these desks."], r: { x: 200, y: 2580, w: 640, h: 340 }, floor: "marble", accent: "#3a5bc7" },
  { id: "lost", en: "Lost & Found", es: "Objetos Perdidos", about: "Umbrellas, keys and one very old sandwich.", clue: ["Did you lose your keys? Go here!", "It's where you can ask about something you've lost.", "Forgotten umbrellas come here to be claimed, or not."], r: { x: 940, y: 2580, w: 420, h: 340 }, floor: "wood", accent: "#2fb3a0" },
  { id: "director", en: "Director's Office", es: "Dirección", about: "The director signs certificates and meets parents here.", clue: ["The director works here.", "It's where parents meet the person who runs the school.", "Certificates aren't official until they've been signed here."], r: { x: 200, y: 3020, w: 520, h: 320 }, floor: "carpet", accent: "#c9a227" },
  { id: "staff", en: "Teachers' Room", es: "Sala de Profesores", about: "Coffee, tests to mark and a plan for tomorrow.", clue: ["Teachers drink coffee and plan lessons here.", "It's where teachers mark tests between classes.", "Students are seldom invited into this coffee-scented refuge."], r: { x: 820, y: 3020, w: 540, h: 320 }, floor: "wood", accent: "#4fb39a" },
  { id: "art", en: "Art Studio", es: "Taller de Arte", about: "Paint on the floor, paint on the walls, paint everywhere.", clue: ["You draw and paint here.", "It's where students make paintings and sculptures.", "Expect to leave with stains you can't wash off."], r: { x: 1720, y: 2580, w: 480, h: 340 }, floor: "concrete", accent: "#e98fc0" },
  { id: "music", en: "Music Room", es: "Sala de Música", about: "A piano, a drum kit and very thick walls.", clue: ["There is a piano here.", "It's the room that students use to practise their instruments.", "Mercifully, its walls are soundproof."], r: { x: 2300, y: 2580, w: 560, h: 340 }, floor: "wood", accent: "#9b6bd3" },
  { id: "theatre", en: "Theatre", es: "Teatro", about: "The drama club rehearses here every Thursday.", clue: ["Actors work here. There is a stage.", "It's the place where the drama club puts on plays.", "The curtain goes up here twice a year."], r: { x: 1720, y: 3020, w: 1140, h: 320 }, floor: "carpet", accent: "#b4441f" },
  { id: "lounge", en: "Student Lounge", es: "Sala de Estudiantes", about: "Sofas, table football and no homework.", clue: ["There are sofas and games. You relax here.", "It's where students hang out after class.", "Hardly any studying ever gets done on these sofas."], r: { x: 3460, y: 2580, w: 620, h: 760 }, floor: "rug", accent: "#ef8fc4" },
  { id: "mail", en: "Mail Room", es: "Correo", about: "Every parcel on campus passes through here.", clue: ["You get letters and parcels here.", "It's where you pick up something that was sent to you.", "Parcels pile up here waiting to be collected."], r: { x: 4180, y: 2580, w: 420, h: 340 }, floor: "concrete", accent: "#a8774a" },
  { id: "laundry", en: "Laundry", es: "Lavandería", about: "Lost socks are never found again.", clue: ["You wash your clothes here.", "It's where you go when you've got nothing clean to wear.", "Socks go in as pairs and come out single."], r: { x: 4180, y: 3020, w: 420, h: 320 }, floor: "tile", accent: "#4fb7e8" }
];

const doors: Door[] = [
  // library building
  H(890, 340, 120, 140), H(890, 800, 120, 140), V(460, 1030, 180, 60), H(1350, 320, 60, 160), V(1100, 1030, 160, 60), V(1110, 570, 140, 140),
  // science building
  H(2270, 320, 120, 140), H(2270, 800, 120, 140), V(1920, 590, 140, 120), H(1670, 340, 60, 160), V(1920, 1030, 160, 60), V(2540, 1030, 160, 60),
  // sports hall
  H(3410, 560, 60, 180), H(4230, 320, 120, 140), H(4230, 820, 120, 140), V(3760, 1050, 180, 60),
  // cafeteria building
  H(3410, 1760, 60, 180), V(3760, 1370, 180, 120), V(3760, 2230, 180, 60), H(4190, 1560, 120, 140), H(4190, 2020, 120, 140), V(4380, 1810, 140, 120),
  // administration
  V(440, 2470, 180, 120), H(830, 2680, 120, 140), V(380, 2910, 140, 120), V(1080, 2910, 140, 120), H(710, 3110, 120, 140), H(1350, 2680, 60, 160), H(1350, 3110, 60, 160),
  // arts building
  V(1880, 2470, 160, 120), V(2500, 2470, 160, 120), H(2190, 2680, 120, 140), V(1880, 2910, 140, 120), V(2580, 2910, 140, 120), H(1670, 3110, 60, 160), H(2850, 3110, 60, 160),
  // student house
  H(3410, 2860, 60, 180), V(3640, 2470, 180, 120), H(4070, 2680, 120, 140), H(4070, 3110, 120, 140), V(4300, 2910, 140, 120)
];

const blocks: Rect[] = [
  { x: 160, y: 120, w: 1240, h: 960 }, { x: 1680, y: 120, w: 1220, h: 960 }, { x: 3420, y: 120, w: 1220, h: 980 },
  { x: 3420, y: 1380, w: 1220, h: 900 }, { x: 160, y: 2480, w: 1240, h: 900 }, { x: 1680, y: 2480, w: 1220, h: 900 }, { x: 3420, y: 2480, w: 1220, h: 900 }
];

const hedges: Rect[] = [
  // frame with four gaps
  { x: 200, y: 1300, w: 460, h: 40 }, { x: 860, y: 1300, w: 500, h: 40 }, { x: 200, y: 2220, w: 360, h: 40 }, { x: 760, y: 2220, w: 600, h: 40 },
  { x: 1320, y: 1300, w: 40, h: 360 }, { x: 1320, y: 1860, w: 40, h: 400 }, { x: 200, y: 1300, w: 40, h: 960 },
  // rings
  { x: 400, y: 1500, w: 300, h: 40 }, { x: 880, y: 1500, w: 280, h: 40 }, { x: 400, y: 1500, w: 40, h: 240 }, { x: 400, y: 1900, w: 40, h: 160 },
  { x: 1120, y: 1500, w: 40, h: 200 }, { x: 1120, y: 1880, w: 40, h: 180 }, { x: 400, y: 2040, w: 260, h: 40 }, { x: 840, y: 2040, w: 320, h: 40 }
];

const furniture: Furniture[] = [
  // library
  F("shelf", 220, 300, 40, 260), F("shelf", 220, 660, 40, 300), ...grid("bookcase", 340, 300, 180, 40, 1, 3, 0, 130), ...grid("bookcase", 620, 300, 180, 40, 1, 2, 0, 130),
  F("readtable", 600, 600, 200, 90), F("readtable", 340, 760, 200, 90), F("globe", 660, 800, 60, 60), F("plant", 830, 960, 50, 50),
  // computer lab
  F("labdesk", 1040, 280, 280, 50), F("labdesk", 1020, 430, 80, 50), F("labdesk", 1240, 400, 100, 50),
  // radio
  F("radiodesk", 1080, 780, 200, 60), F("speakers", 1010, 710, 50, 70), F("plant", 1300, 980, 50, 50),
  // science lab
  F("chemtable", 1800, 300, 200, 70), F("chemtable", 2070, 300, 150, 70), F("chemtable", 1800, 480, 90, 70), F("skeleton", 2220, 520, 50, 50), F("board", 1880, 224, 300, 20, "H2O · CO2"),
  // greenhouse
  ...grid("plantbed", 1760, 770, 180, 60, 1, 2, 0, 130), ...grid("plantbed", 2080, 770, 150, 60, 1, 1, 0, 130), F("plantbed", 2100, 960, 150, 50), F("palm", 1730, 990, 50, 40),
  // lecture hall
  F("screen", 2470, 226, 300, 20), F("podium", 2590, 300, 70, 50), ...grid("seats", 2410, 460, 160, 40, 2, 5, 240, 100),
  // gym
  F("hoop", 3820, 224, 60, 30), F("bleachers", 3500, 940, 200, 80), F("bleachers", 3980, 940, 220, 80), F("mats", 4100, 520, 110, 160), F("ballrack", 3470, 330, 50, 120),
  // lockers
  F("lockers", 4550, 260, 40, 560), F("bench", 4420, 520, 60, 200), F("bench", 4420, 900, 60, 120),
  // garden
  F("statue", 740, 1720, 100, 90), F("bench", 520, 1620, 120, 40), F("bench", 920, 1920, 120, 40), F("flowerbed", 1200, 1420, 90, 60), F("flowerbed", 270, 2110, 90, 70),
  // plaza
  F("bell", 2250, 1690, 160, 160), F("bench", 1900, 1480, 140, 40), F("bench", 2620, 1480, 140, 40), F("bench", 1900, 2060, 140, 40), F("bench", 2620, 2060, 140, 40),
  F("planter", 1880, 1660, 110, 110), F("planter", 2670, 1660, 110, 110), F("planter", 1880, 1840, 110, 110), F("kiosk", 2660, 1840, 130, 90, "INFO"),
  // cafeteria
  F("counter", 3960, 1500, 220, 60), ...grid("cafetable", 3540, 1600, 100, 90, 2, 1, 200, 0), ...grid("cafetable", 3540, 1980, 100, 90, 3, 1, 200, 0), F("cafetable", 3700, 1790, 100, 90), F("cafetable", 3960, 1790, 100, 90), F("vending", 3470, 1484, 70, 50),
  // kitchen
  F("stove", 4320, 1490, 160, 60), F("fridge", 4530, 1490, 60, 70), F("counter", 4400, 1650, 130, 60),
  // nurse
  F("bedN", 4490, 1960, 100, 150), F("salesdesk", 4330, 2170, 110, 50), F("scale", 4320, 1940, 50, 40),
  // registrar
  F("counter2", 260, 2700, 380, 60, "ENROL HERE"), F("filing", 210, 2590, 180, 40), F("filing", 660, 2590, 160, 40), F("plant", 780, 2860, 50, 50),
  // lost & found
  F("rack", 960, 2590, 380, 50), F("crate", 1240, 2850, 80, 60), F("crate", 960, 2850, 90, 60),
  // director
  F("bossdesk", 380, 3130, 220, 80), F("frames", 210, 3060, 30, 200), F("plant", 640, 3270, 60, 60), F("bookcase", 540, 3030, 150, 40),
  // teachers
  F("bigtable", 960, 3140, 260, 110), F("lockers", 830, 3260, 40, 70), F("coffeebar", 850, 3030, 140, 50),
  // art
  F("easel", 1760, 2660, 60, 40, undefined, "#e23d4f"), F("easel", 2060, 2640, 60, 40, undefined, "#4fb7e8"), F("easel", 1760, 2830, 60, 40, undefined, "#8fd14f"), F("bust", 2100, 2830, 60, 60),
  // music
  F("piano", 2360, 2640, 130, 90), F("drums", 2720, 2620, 110, 90), F("speakers", 2310, 2840, 50, 60),
  // theatre
  F("stage", 2060, 3030, 440, 90), ...grid("seats", 2060, 3190, 190, 40, 2, 2, 250, 80), F("speakers", 2520, 3030, 50, 60),
  // lounge
  F("sofaV", 3480, 2640, 60, 180), F("sofa", 3620, 2920, 180, 60), F("coffeetable", 3650, 3030, 120, 60), F("foosball", 3860, 2680, 140, 80), F("arcade", 3980, 3240, 70, 60), F("plant", 3480, 3260, 60, 60), F("sofaV", 3480, 3060, 60, 160),
  // mail
  F("parcels", 4200, 2590, 180, 60), F("rack", 4420, 2590, 170, 50), F("counter", 4440, 2760, 150, 60),
  // laundry
  F("washers", 4200, 3030, 90, 60), F("washers", 4460, 3030, 130, 60), F("basket", 4480, 3240, 70, 50), F("bench", 4240, 3270, 140, 40),
  // outside: trees, lamps and things to hide behind
  ...[[1480, 1140], [1560, 1330], [1480, 1540], [1560, 1760], [1480, 2000], [1560, 2160], [1480, 2360], [1540, 2700], [1480, 3000], [1540, 3300], [1480, 300], [1560, 560], [1480, 840],
    [2960, 300], [2960, 880], [2950, 1360], [2950, 1960], [2960, 2460], [2960, 2760], [2960, 3220], [3290, 320], [3290, 1000], [3290, 1560], [3290, 2100], [3290, 2640], [3290, 3240], [120, 1160], [780, 1160], [1960, 1200], [2700, 1200], [4500, 1220], [200, 2360], [900, 2380], [2300, 2380], [4300, 2380]].map(([x, y]) => F("tree", x, y, 40, 30)),
  ...[[1660, 1160], [3240, 1160], [1660, 2400], [3240, 2360], [1180, 1160], [4000, 1180]].map(([x, y]) => F("lamp", x, y, 20, 20))
];

export const campus: MapSpec = {
  id: "campus", en: "The Campus", es: "El campus",
  blurbEn: "Open air: seven buildings, a hedge garden and a canal with five bridges. Twice the size of the academy.",
  blurbEs: "Al aire libre: siete edificios, un jardín de setos y un canal con cinco puentes. El doble de grande que la academia.",
  size: [8, 20], theme: "campus",
  hall: { id: "hall", en: "Outdoors", es: "Exterior", about: "Paths, trees and bridges between the buildings.", accent: "#8fd14f" },
  w: 4800, h: 3500,
  areas: [
    { x: 80, y: 120, w: 4640, h: 3300, floor: "grass" },
    { x: 80, y: 1140, w: 4640, h: 120, floor: "path" }, { x: 80, y: 2310, w: 4640, h: 120, floor: "path" },
    { x: 1500, y: 120, w: 120, h: 3300, floor: "path" }, { x: 2920, y: 120, w: 110, h: 3300, floor: "path" }, { x: 3270, y: 120, w: 110, h: 3300, floor: "path" },
    { x: 1360, y: 1690, w: 440, h: 140, floor: "path" }, { x: 2860, y: 1720, w: 200, h: 140, floor: "path" },
    { x: 500, y: 1080, w: 100, h: 220, floor: "path" }, { x: 1940, y: 1080, w: 120, h: 300, floor: "path" }, { x: 2560, y: 1080, w: 120, h: 300, floor: "path" },
    { x: 1900, y: 2180, w: 120, h: 300, floor: "path" }, { x: 2520, y: 2180, w: 120, h: 300, floor: "path" }, { x: 3790, y: 1100, w: 120, h: 280, floor: "path" }, { x: 3790, y: 2280, w: 120, h: 200, floor: "path" }, { x: 480, y: 2260, w: 100, h: 220, floor: "path" }
  ],
  water: [{ x: 3060, y: 80, w: 180, h: 3360 }],
  bridges: [
    { x: 3040, y: 560, w: 220, h: 180, floor: "deck" }, { x: 3040, y: 1110, w: 220, h: 180, floor: "deck" }, { x: 3040, y: 1700, w: 220, h: 200, floor: "deck" },
    { x: 3040, y: 2280, w: 220, h: 180, floor: "deck" }, { x: 3040, y: 2860, w: 220, h: 180, floor: "deck" }
  ],
  blocks, hedges, rooms, doors, furniture,
  decals: [
    { kind: "courtlines", x: 3560, y: 280, w: 580, h: 620 }, { kind: "rug", x: 3600, y: 2890, w: 220, h: 230, c: "#7a4a9a" }, { kind: "rug", x: 330, y: 3090, w: 320, h: 160, c: "#7d2f16" },
    { kind: "rug", x: 1060, y: 740, w: 240, h: 140, c: "#3a2a55" }, { kind: "splat", x: 1900, y: 2720, w: 120, h: 90, c: "#4fb7e8" }, { kind: "splat", x: 2000, y: 2800, w: 90, h: 70, c: "#f5c518" }, { kind: "splat", x: 1840, y: 2760, w: 80, h: 60, c: "#e23d4f" },
    { kind: "rosette", x: 2030, y: 1470, w: 600, h: 600 }, { kind: "flowers", x: 640, y: 1560, w: 200, h: 60 }, { kind: "flowers", x: 460, y: 1760, w: 60, h: 120 }, { kind: "flowers", x: 1210, y: 2120, w: 90, h: 80 }, { kind: "flowers", x: 1420, y: 1300, w: 60, h: 280 }, { kind: "flowers", x: 1640, y: 1880, w: 120, h: 60 }, { kind: "flowers", x: 1640, y: 1560, w: 120, h: 60 }
  ],
  stations: [
    { id: "c-library", room: "library", x: 560, y: 540, mission: "sort", fits: ["match", "spell"], label: "Shelve the words" },
    { id: "c-books", room: "library", x: 720, y: 940, mission: "books", fits: [], label: "Find the missing books" },
    { id: "c-complab", room: "complab", x: 1180, y: 380, mission: "listen", fits: ["listen"], label: "Test the headphones" },
    { id: "c-radio", room: "radio", x: 1180, y: 900, mission: "phone", fits: ["dialogue", "listen"], label: "Script the radio show" },
    { id: "c-lab", room: "lab", x: 1960, y: 430, mission: "gap", fits: ["gap"], label: "Complete the lab report" },
    { id: "c-greenhouse", room: "greenhouse", x: 2010, y: 920, mission: "picture", fits: ["spell", "match"], label: "Label the plants" },
    { id: "c-lecture", room: "lecture", x: 2760, y: 380, mission: "unscramble", fits: ["build"], label: "Repair the slides" },
    { id: "c-gym", room: "gym", x: 3850, y: 420, mission: "reply", fits: ["judge", "build"], label: "Coach's whiteboard" },
    { id: "c-locker", room: "locker", x: 4450, y: 800, mission: "levels", fits: ["spell"], label: "Crack the locker code" },
    { id: "c-garden", room: "garden", x: 780, y: 1910, mission: "picture", fits: ["match", "judge"], label: "Read the garden signs" },
    { id: "c-plaza", room: "plaza", x: 2600, y: 1960, mission: "phone", fits: ["dialogue"], label: "Help at the info desk" },
    { id: "c-cafe", room: "cafe", x: 4040, y: 1630, mission: "order", fits: ["gap", "dialogue"], label: "Take the order" },
    { id: "c-kitchen", room: "kitchen", x: 4350, y: 1610, mission: "gap", fits: ["gap", "fix"], label: "Rewrite the menu" },
    { id: "c-nurse", room: "nurse", x: 4430, y: 2110, mission: "reply", fits: ["fix", "dialogue"], label: "Fill in the patient's form" },
    { id: "c-registrar", room: "registrar", x: 440, y: 2820, mission: "gap", fits: ["exam"], label: "Placement test" },
    { id: "c-lost", room: "lost", x: 1140, y: 2720, mission: "errand", fits: [], label: "Return a lost object" },
    { id: "c-director", room: "director", x: 300, y: 3270, mission: "grammar", fits: ["fix"], label: "Proofread the letter" },
    { id: "c-staff", room: "staff", x: 1280, y: 3200, mission: "spot", fits: ["fix", "judge"], label: "Mark the test" },
    { id: "c-art", room: "art", x: 1940, y: 2660, mission: "picture", fits: ["match", "gap"], label: "Name the paintings" },
    { id: "c-music", room: "music", x: 2600, y: 2790, mission: "listen", fits: ["listen"], label: "Catch the lyrics" },
    { id: "c-theatre", room: "theatre", x: 2660, y: 3150, mission: "unscramble", fits: ["dialogue", "build"], label: "Learn your lines" },
    { id: "c-ac", room: "theatre", x: 1880, y: 3240, mission: "ac", fits: [], label: "Fix the AC" },
    { id: "c-lounge", room: "lounge", x: 3860, y: 3080, mission: "reply", fits: ["dialogue", "judge"], label: "Small talk" },
    { id: "c-mail", room: "mail", x: 4300, y: 2760, mission: "errand", fits: [], label: "Deliver a parcel" },
    { id: "c-laundry", room: "laundry", x: 4370, y: 3150, mission: "sort", fits: ["match", "spell"], label: "Sort the labels" },
    { id: "c-guard", room: "plaza", x: 1700, y: 1900, mission: "security", fits: ["judge"], label: "Security check" }
  ],
  vents: [
    { id: "v-library", x: 300, y: 990, room: "library", links: ["v-garden", "v-radio"] },
    { id: "v-radio", x: 1050, y: 990, room: "radio", links: ["v-library", "v-greenhouse"] },
    { id: "v-greenhouse", x: 2230, y: 900, room: "greenhouse", links: ["v-radio"] },
    { id: "v-garden", x: 560, y: 1980, room: "garden", links: ["v-library", "v-director"] },
    { id: "v-director", x: 660, y: 3200, room: "director", links: ["v-garden"] },
    { id: "v-lecture", x: 2430, y: 1000, room: "lecture", links: ["v-plaza", "v-gym"] },
    { id: "v-plaza", x: 2320, y: 2110, room: "plaza", links: ["v-lecture", "v-theatre"] },
    { id: "v-theatre", x: 2780, y: 3290, room: "theatre", links: ["v-plaza"] },
    { id: "v-gym", x: 3520, y: 800, room: "gym", links: ["v-lecture", "v-locker"] },
    { id: "v-locker", x: 4390, y: 1020, room: "locker", links: ["v-gym", "v-kitchen"] },
    { id: "v-kitchen", x: 4350, y: 1780, room: "kitchen", links: ["v-locker", "v-lounge"] },
    { id: "v-lounge", x: 3960, y: 3160, room: "lounge", links: ["v-kitchen", "v-laundry"] },
    { id: "v-laundry", x: 4560, y: 3180, room: "laundry", links: ["v-lounge"] }
  ],
  bell: { x: 2330, y: 1770 },
  fuse: { x: 1270, y: 2700, room: "lost" },
  panels: [{ id: "A", x: 850, y: 710, room: "library" }, { id: "B", x: 3800, y: 2200, room: "cafe" }],
  router: { x: 1330, y: 530, room: "complab" },
  board: { x: 900, y: 3180, room: "staff" },
  guard: { x: 1740, y: 1660 },
  scanner: { x: 1640, y: 1690, w: 40, h: 140 },
  bookSpots: [
    { x: 1580, y: 960 }, { x: 3340, y: 460 }, { x: 300, y: 1420 }, { x: 1060, y: 1600 }, { x: 2100, y: 2280 }, { x: 4660, y: 2380 }, { x: 3340, y: 3380 },
    { x: 1580, y: 3140 }, { x: 4560, y: 880 }, { x: 2800, y: 1300 }, { x: 120, y: 2440 }, { x: 2990, y: 1560 }, { x: 3560, y: 2180 }, { x: 2620, y: 3380 }
  ],
  lamps: [[1660, 1160], [3240, 1160], [1660, 2400], [3240, 2360], [1180, 1160], [4000, 1180]].map(([x, y]) => ({ x: x + 10, y }))
};
