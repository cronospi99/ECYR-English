/* The academy — the original branch floor plan. Coordinates are "plan units", multiplied by SCALE at the end. */
import type { Door, Furniture, MapSpec, Office, Rect, Room, Station, Vent } from "../map";

const SCALE = 1.3;

const rooms: Room[] = [
  { id: "kids", en: "Kids Classroom", es: "Aula Kids", about: "Where the youngest students learn with songs and games.", clue: ["Small children sing and play here.","It's the room where the youngest students have their lessons.","You'd find the least experienced learners here, surrounded by toys."], r: { x: 80, y: 60, w: 540, h: 440 }, floor: "rug", accent: "#7bbf5a" },
  { id: "library", en: "Library", es: "Biblioteca", about: "A quiet room where you borrow books and graded readers.", clue: ["It has a lot of books. Be quiet!","It's where you go to borrow a book.","Raise your voice in here and somebody will shush you."], r: { x: 720, y: 60, w: 520, h: 440 }, floor: "carpet", accent: "#b4441f" },
  { id: "lab", en: "Language Lab", es: "Laboratorio", about: "Computers and headphones for listening practice.", clue: ["There are computers and headphones here.","It's the room where students practise listening.","A place equipped for training your ear rather than your handwriting."], r: { x: 1340, y: 60, w: 520, h: 440 }, floor: "lab", accent: "#3fa7d6" },
  { id: "teens", en: "Teens Classroom", es: "Aula Teens", about: "The classroom for teenage groups.", clue: ["Students from 13 to 17 study here.","It's the classroom that is used by teenagers.","Its occupants are too old for toys and too young to vote."], r: { x: 1960, y: 60, w: 380, h: 440 }, floor: "wood", accent: "#f07a1a" },
  { id: "cafe", en: "Cafeteria", es: "Cafetería", about: "Grab a coffee and a snack during the break.", clue: ["You eat and drink here.","It's where people go when they want a coffee and a snack.","The place to head for if you're feeling peckish between lessons."], r: { x: 80, y: 740, w: 540, h: 440 }, floor: "check", accent: "#e94f64" },
  { id: "reception", en: "Reception", es: "Recepción", about: "The front desk: enrolment, information and the emergency bell.", clue: ["Visitors come here first. There is a big bell.","It's the place where new students ask for information.","The first port of call for anyone wishing to enrol."], r: { x: 720, y: 740, w: 980, h: 440 }, floor: "marble", accent: "#f5c518" },
  { id: "adults", en: "Adults Classroom", es: "Aula Adultos", about: "Evening classes for adults and professionals.", clue: ["Adults study here in the evening.","It's the classroom where people come after work.","Professionals brush up on their English here once the working day is over."], r: { x: 1800, y: 740, w: 540, h: 440 }, floor: "wood", accent: "#9b6bd3" },
  { id: "teachers", en: "Teachers' Room", es: "Sala de Profesores", about: "Teachers plan lessons and mark tests here.", clue: ["Teachers drink coffee and plan lessons here.","It's where teachers mark tests between classes.","Students are seldom invited in, since this is where tests get marked."], r: { x: 80, y: 1420, w: 540, h: 420 }, floor: "tile", accent: "#4fb39a" },
  { id: "exam", en: "Exam Room", es: "Sala de Exámenes", about: "Silence please! Official exams take place here.", clue: ["You write your test here. Silence, please!","It's the room where you mustn't use your phone or talk.","Months of preparation are put to the test in this room."], r: { x: 720, y: 1420, w: 520, h: 420 }, floor: "tile", accent: "#d9d4c4" },
  { id: "office", en: "Director's Office", es: "Dirección", about: "The director signs certificates and meets parents.", clue: ["The director works here.","It's where parents meet the person who runs the academy.","Certificates aren't official until they've been signed in here."], r: { x: 1340, y: 1420, w: 520, h: 420 }, floor: "carpet", accent: "#c9a227" },
  { id: "speaking", en: "Speaking Corner", es: "Rincón de Conversación", about: "Sofas and plants: the place to practise conversation.", clue: ["There are sofas. You talk with friends here.","It's the place where you can practise conversation.","Fluency, not accuracy, is what matters on these sofas."], r: { x: 1960, y: 1420, w: 380, h: 420 }, floor: "rug", accent: "#e98fc0" },
  { id: "bath", en: "Bathrooms", es: "Baños", about: "Wash your hands! (When the bathrooms are open…)", clue: ["You wash your hands here.","It's where you go when you need to freshen up.","You'd excuse yourself politely before heading here."], r: { x: 2440, y: 740, w: 260, h: 440 }, floor: "tile", accent: "#3fa7d6" }
];


/* four glass-walled sales offices around the reception lobby */
const offices: Office[] = [
  { id: "sales1", en: "Sales Office 1", es: "Oficina de Ventas 1", r: { x: 720, y: 740, w: 190, h: 140 } },
  { id: "sales2", en: "Sales Office 2", es: "Oficina de Ventas 2", r: { x: 1510, y: 740, w: 190, h: 140 } },
  { id: "sales3", en: "Sales Office 3", es: "Oficina de Ventas 3", r: { x: 720, y: 1040, w: 190, h: 140 } },
  { id: "sales4", en: "Sales Office 4", es: "Oficina de Ventas 4", r: { x: 1510, y: 1040, w: 190, h: 140 } }
];

/* glass walls between the offices and the lobby; each office has a wide door gap on its lobby side */
const glassWalls: Rect[] = offices.flatMap(({ r }) => {
  const left = r.x < 1200, top = r.y < 960, G = 16, DOOR = 96;
  const vx = left ? r.x + r.w : r.x - G;
  const hy = top ? r.y + r.h : r.y - G;
  const hx = left ? r.x : r.x - G;
  /* door gap in the vertical wall, next to the lobby corridor */
  const gapA = top ? r.y + r.h - DOOR : r.y, gapB = gapA + DOOR;
  return [
    { x: hx, y: hy, w: r.w + G, h: G },
    top ? { x: vx, y: r.y, w: G, h: gapA - r.y } : { x: vx, y: gapB, w: G, h: r.y + r.h - gapB }
  ];
});


const BATH_DOOR: Door = { x: 2490, y: 650, w: 160, h: 120, v: true };

/* doors: v = vertical passage (connects top/bottom), h = horizontal passage */
const doors: Door[] = [
  // top rooms → upper hall
  { x: 270, y: 470, w: 160, h: 120, v: true },
  { x: 900, y: 470, w: 160, h: 120, v: true },
  { x: 1520, y: 470, w: 160, h: 120, v: true },
  { x: 2070, y: 470, w: 160, h: 120, v: true },
  // middle rooms ↔ halls
  { x: 270, y: 650, w: 160, h: 120, v: true },
  { x: 945, y: 650, w: 160, h: 120, v: true },
  { x: 1325, y: 650, w: 160, h: 120, v: true },
  { x: 1990, y: 650, w: 160, h: 120, v: true },
  { x: 270, y: 1150, w: 160, h: 120, v: true },
  { x: 1140, y: 1150, w: 160, h: 120, v: true },
  { x: 1990, y: 1150, w: 160, h: 120, v: true },
  // bottom rooms ← lower hall
  { x: 270, y: 1330, w: 160, h: 120, v: true },
  { x: 900, y: 1330, w: 160, h: 120, v: true },
  { x: 1520, y: 1330, w: 160, h: 120, v: true },
  { x: 2070, y: 1330, w: 160, h: 120, v: true },
  // reception side doors
  { x: 590, y: 880, w: 160, h: 160, v: false },
  { x: 1670, y: 880, w: 160, h: 160, v: false },
  BATH_DOOR
];


const furniture: Furniture[] = [
  // kids
  { x: 150, y: 90, w: 300, h: 26, kind: "board", label: "red · blue · green" },
  { x: 150, y: 220, w: 110, h: 70, kind: "kidtable" }, { x: 330, y: 220, w: 110, h: 70, kind: "kidtable" },
  { x: 150, y: 360, w: 110, h: 70, kind: "kidtable" }, { x: 470, y: 330, w: 110, h: 110, kind: "toybox" },
  // library
  { x: 740, y: 90, w: 30, h: 360, kind: "shelf" }, { x: 1190, y: 90, w: 30, h: 360, kind: "shelf" },
  { x: 860, y: 110, w: 240, h: 30, kind: "shelfH" }, { x: 880, y: 260, w: 200, h: 90, kind: "readtable" },
  // lab
  { x: 1380, y: 120, w: 440, h: 50, kind: "labdesk" }, { x: 1380, y: 260, w: 180, h: 50, kind: "labdesk" }, { x: 1640, y: 260, w: 180, h: 50, kind: "labdesk" },
  // teens
  { x: 2000, y: 90, w: 300, h: 26, kind: "board", label: "Present Perfect" },
  { x: 2010, y: 200, w: 120, h: 60, kind: "desk" }, { x: 2180, y: 200, w: 120, h: 60, kind: "desk" },
  { x: 2010, y: 330, w: 120, h: 60, kind: "desk" },
  // cafe
  { x: 100, y: 770, w: 300, h: 50, kind: "counter" },
  { x: 160, y: 920, w: 90, h: 90, kind: "cafetable" }, { x: 380, y: 920, w: 90, h: 90, kind: "cafetable" }, { x: 270, y: 1060, w: 90, h: 90, kind: "cafetable" },
  // reception
  { x: 1125, y: 772, w: 180, h: 48, kind: "frontdesk" },
  { x: 1110, y: 900, w: 140, h: 140, kind: "bell" },
  // sales offices
  { x: 736, y: 758, w: 100, h: 40, kind: "salesdesk", label: "1" }, { x: 1590, y: 758, w: 100, h: 40, kind: "salesdesk", label: "2" },
  { x: 736, y: 1130, w: 100, h: 40, kind: "salesdesk", label: "3" }, { x: 1590, y: 1130, w: 100, h: 40, kind: "salesdesk", label: "4" },
  // bathrooms
  { x: 2620, y: 760, w: 70, h: 400, kind: "stalls" }, { x: 2452, y: 820, w: 34, h: 260, kind: "sinks" },
  // AC unit on the adults' classroom wall
  { x: 2190, y: 744, w: 130, h: 30, kind: "ac" },
  // the watchman's post in the south hallway
  { x: 1318, y: 1262, w: 44, h: 40, kind: "npc" },
  // adults
  { x: 1840, y: 770, w: 300, h: 26, kind: "board", label: "Phrasal verbs" },
  { x: 1890, y: 880, w: 330, h: 70, kind: "meeting" }, { x: 1890, y: 1040, w: 330, h: 70, kind: "meeting" },
  // teachers
  { x: 100, y: 1450, w: 40, h: 300, kind: "lockers" },
  { x: 240, y: 1560, w: 260, h: 120, kind: "bigtable" },
  { x: 460, y: 1760, w: 140, h: 60, kind: "sofa" },
  // exam
  { x: 780, y: 1520, w: 70, h: 50, kind: "examdesk" }, { x: 940, y: 1520, w: 70, h: 50, kind: "examdesk" }, { x: 1100, y: 1520, w: 70, h: 50, kind: "examdesk" },
  { x: 780, y: 1660, w: 70, h: 50, kind: "examdesk" }, { x: 940, y: 1660, w: 70, h: 50, kind: "examdesk" }, { x: 1100, y: 1660, w: 70, h: 50, kind: "examdesk" },
  { x: 920, y: 1780, w: 110, h: 40, kind: "clock" },
  // office
  { x: 1480, y: 1560, w: 240, h: 80, kind: "bossdesk" }, { x: 1360, y: 1450, w: 30, h: 220, kind: "frames" },
  { x: 1760, y: 1740, w: 80, h: 80, kind: "plant" },
  // speaking corner
  { x: 1990, y: 1460, w: 60, h: 160, kind: "sofaV" }, { x: 2250, y: 1460, w: 60, h: 160, kind: "sofaV" },
  { x: 2100, y: 1660, w: 100, h: 60, kind: "coffeetable" }, { x: 2260, y: 1760, w: 60, h: 60, kind: "plant" }
];


const stations: Station[] = [
  { id: "s-kids", room: "kids", x: 520, y: 230, mission: "picture", fits: ["match"], label: "Picture cards" },
  { id: "s-library", room: "library", x: 980, y: 400, mission: "sort", fits: ["match","spell"], label: "Shelve the words" },
  { id: "s-lab", room: "lab", x: 1600, y: 400, mission: "listen", fits: ["listen"], label: "Listening booth" },
  { id: "s-teens", room: "teens", x: 2250, y: 360, mission: "unscramble", fits: ["build"], label: "Sentence builder" },
  { id: "s-cafe", room: "cafe", x: 470, y: 800, mission: "order", fits: ["gap","dialogue"], label: "Take the order" },
  { id: "s-reception", room: "reception", x: 1215, y: 852, mission: "phone", fits: ["dialogue"], label: "Answer the phone" },
  { id: "s-ac", room: "adults", x: 2250, y: 830, mission: "ac", fits: [], label: "Fix the AC" },
  { id: "s-books", room: "library", x: 1130, y: 200, mission: "books", fits: [], label: "Find the missing books" },
  { id: "s-guard", room: "hall", x: 1300, y: 1305, mission: "security", fits: ["judge"], label: "Security check" },
  { id: "s-bath", room: "bath", x: 2540, y: 1000, mission: "sign", fits: ["spell"], label: "Fix the bathroom sign" },
  { id: "s-adults", room: "adults", x: 2080, y: 1120, mission: "grammar", fits: ["fix"], label: "Fix the email" },
  { id: "s-teachers", room: "teachers", x: 370, y: 1740, mission: "spot", fits: ["fix","judge"], label: "Mark the test" },
  { id: "s-exam", room: "exam", x: 1180, y: 1460, mission: "gap", fits: ["exam"], label: "Exam paper" },
  { id: "s-office", room: "office", x: 1600, y: 1720, mission: "levels", fits: ["gap"], label: "File certificates" },
  { id: "s-speaking", room: "speaking", x: 2150, y: 1775, mission: "reply", fits: ["dialogue","build"], label: "Small talk" },
  { id: "s-parcel", room: "reception", x: 1010, y: 1010, mission: "errand", fits: [], label: "Deliver the parcel" }
];


const vents: Vent[] = [
  { id: "v-kids", x: 380, y: 462, room: "kids", links: ["v-cafe"] },
  { id: "v-cafe", x: 530, y: 1120, room: "cafe", links: ["v-kids", "v-teachers"] },
  { id: "v-teachers", x: 210, y: 1800, room: "teachers", links: ["v-cafe"] },
  { id: "v-library", x: 1150, y: 445, room: "library", links: ["v-reception"] },
  { id: "v-reception", x: 1600, y: 965, room: "reception", links: ["v-library", "v-exam"] },
  { id: "v-exam", x: 1185, y: 1785, room: "exam", links: ["v-reception"] },
  { id: "v-lab", x: 1410, y: 445, room: "lab", links: ["v-adults"] },
  { id: "v-adults", x: 1860, y: 1140, room: "adults", links: ["v-lab", "v-office", "v-speaking"] },
  { id: "v-office", x: 1410, y: 1790, room: "office", links: ["v-adults"] },
  { id: "v-speaking", x: 2060, y: 1790, room: "speaking", links: ["v-adults"] }
];


/* spots where the missing student books can be hidden */
const bookSpots = [
  { x: 815, y: 845 }, { x: 1605, y: 845 }, { x: 815, y: 1080 }, { x: 1605, y: 1080 },
  { x: 560, y: 120 }, { x: 160, y: 1130 }, { x: 1440, y: 1790 }, { x: 2600, y: 1300 },
  { x: 160, y: 620 }, { x: 1810, y: 620 }, { x: 1080, y: 1790 }, { x: 2210, y: 1680 },
  { x: 2300, y: 430 }, { x: 1800, y: 430 }, { x: 560, y: 1500 }
];


/* ---- to world units, on the 10-unit grid ---- */
const n = (v: number) => Math.round((v * SCALE) / 10) * 10;
function sc<T extends { x: number; y: number; w?: number; h?: number }>(o: T): T {
  const x = n(o.x), y = n(o.y);
  const r = { ...o, x, y };
  if (o.w !== undefined) r.w = Math.max(10, n(o.x + o.w) - x);
  if (o.h !== undefined) r.h = Math.max(10, n(o.y + o.h) - y);
  return r;
}

export const academy: MapSpec = {
  id: "academy", en: "The Academy", es: "La academia",
  blurbEn: "The original building: two hallways and twelve rooms.", blurbEs: "El edificio de siempre: dos pasillos y doce salas.",
  size: [3, 12], theme: "academy",
  hall: { id: "hall", en: "Hallway", es: "Pasillo", about: "The hallways connect every room.", accent: "#8b969c" },
  w: 3610, h: 2470,
  areas: [
    { x: 80, y: 560, w: 2620, h: 120, floor: "hall" as const, label: "MAIN HALLWAY · PASILLO" },
    { x: 80, y: 1240, w: 2620, h: 120, floor: "hall" as const, label: "SOUTH HALLWAY · PASILLO SUR" }
  ].map(sc),
  rooms: rooms.map((r) => ({ ...r, r: sc(r.r) })),
  offices: offices.map((o) => ({ ...o, r: sc(o.r) })),
  glass: glassWalls.map(sc),
  doors: doors.map(sc),
  furniture: furniture.map(sc),
  stations: stations.map(sc),
  vents: vents.map(sc),
  bell: sc({ x: 1180, y: 970 }),
  fuse: { ...sc({ x: 1450, y: 1290 }), room: "hall" },
  panels: [{ id: "A", ...sc({ x: 820, y: 430 }), room: "library" }, { id: "B", ...sc({ x: 1790, y: 1500 }), room: "office" }],
  router: { ...sc({ x: 1820, y: 420 }), room: "lab" },
  board: { ...sc({ x: 560, y: 1500 }), room: "teachers" },
  guard: sc({ x: 1340, y: 1300 }),
  scanner: sc({ x: 1150, y: 1186, w: 140, h: 34 }),
  bathDoor: sc(BATH_DOOR),
  bookSpots: bookSpots.map(sc)
};
