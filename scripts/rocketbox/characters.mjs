/**
 * Personajes Rocketbox de la prueba de concepto. `parts` = sufijos de material de FBX2glTF
 * (`<prefijo>_<parte>`) → celda del atlas. Para añadir un personaje basta con otra entrada.
 */
export const ROCKETBOX_REPO = 'https://github.com/microsoft/Microsoft-Rocketbox';
/** commit fijo (reproducible); actualízalo a propósito si cambia el repo de origen */
export const ROCKETBOX_COMMIT = '0943055db6ec570bcef9f2c8b41c9e5467c808f9';

export const CHARACTERS = [
  { id: 'female-adult-01', src: 'Adults/Female_Adult_01', gender: 'f', label: 'Woman', role: 'adult' },
  { id: 'male-adult-01', src: 'Adults/Male_Adult_01', gender: 'm', label: 'Man', role: 'adult' },
  { id: 'medical-female-01', src: 'Professions/Medical_Female_01', gender: 'f', label: 'Doctor', role: 'doctor' },
  { id: 'police-male-01', src: 'Professions/Police_Male_01', gender: 'm', label: 'Police officer', role: 'police' },
  // `lod1Head`: triángulos de la cabeza en el LOD1 si no son los normales (el obrero reparte entre casco, orejeras y herramientas)
  // `alphaMesh`: su parte transparente es la rejilla de una visera, no pelo (ver lib/atlas.mjs)
  // segunda tanda: más variedad para multitudes (adultos, niños y profesiones con vocabulario útil)
  { id: 'female-adult-03', src: 'Adults/Female_Adult_03', gender: 'f', label: 'Woman', role: 'adult' },
  { id: 'female-adult-05', src: 'Adults/Female_Adult_05', gender: 'f', label: 'Woman', role: 'adult' },
  { id: 'female-adult-08', src: 'Adults/Female_Adult_08', gender: 'f', label: 'Woman', role: 'adult' },
  { id: 'female-adult-11', src: 'Adults/Female_Adult_11', gender: 'f', label: 'Woman', role: 'adult' },
  { id: 'female-adult-14', src: 'Adults/Female_Adult_14', gender: 'f', label: 'Woman', role: 'adult' },
  { id: 'male-adult-03', src: 'Adults/Male_Adult_03', gender: 'm', label: 'Man', role: 'adult' },
  { id: 'male-adult-06', src: 'Adults/Male_Adult_06', gender: 'm', label: 'Man', role: 'adult' },
  { id: 'male-adult-09', src: 'Adults/Male_Adult_09', gender: 'm', label: 'Man', role: 'adult' },
  { id: 'male-adult-12', src: 'Adults/Male_Adult_12', gender: 'm', label: 'Man', role: 'adult' },
  { id: 'male-adult-15', src: 'Adults/Male_Adult_15', gender: 'm', label: 'Man', role: 'adult' },
  { id: 'male-adult-18', src: 'Adults/Male_Adult_18', gender: 'm', label: 'Man', role: 'adult' },
  { id: 'female-child-01', src: 'Children/Female_Child_01', gender: 'f', label: 'Girl', role: 'child' },
  { id: 'male-child-01', src: 'Children/Male_Child_01', gender: 'm', label: 'Boy', role: 'child' },
  { id: 'chef-female-01', src: 'Professions/Chef_Female_01', gender: 'f', label: 'Chef', role: 'chef' },
  { id: 'construction-male-01', src: 'Professions/Construction_Male_01', gender: 'm', label: 'Construction worker', role: 'construction', lod1Head: 640, alphaMesh: true },
  { id: 'fire-male-01', src: 'Professions/Fire_Male_01', gender: 'm', label: 'Firefighter', role: 'firefighter' },
  { id: 'gardener-male-01', src: 'Professions/Gardener_Male_01', gender: 'm', label: 'Gardener', role: 'gardener' },
  { id: 'business-female-01', src: 'Professions/Business_Female_01', gender: 'f', label: 'Businesswoman', role: 'business' },
  { id: 'business-male-02', src: 'Professions/Business_Male_02', gender: 'm', label: 'Businessman', role: 'business' },
  // cuerpos casi sin ropa: solo para Wear Them! 3D (las prendas van sobre la piel); no salen en las multitudes.
  // `lod0`: más triángulos que en la multitud, porque se ven de cerca y las prendas se hacen con su malla.
  { id: 'sports-female-01', src: 'Professions/Sports_Female_01', gender: 'f', label: 'Runner', role: 'athlete', lod0: 24000 },
  { id: 'sports-male-01', src: 'Professions/Sports_Male_01', gender: 'm', label: 'Swimmer', role: 'athlete', lod0: 24000 },
  { id: 'pilot-male-01', src: 'Professions/Pilot_Male_01', gender: 'm', label: 'Pilot', role: 'pilot' },
  { id: 'medical-male-01', src: 'Professions/Medical_Male_01', gender: 'm', label: 'Nurse', role: 'nurse' },
];

/**
 * Celdas del atlas en una rejilla de 1024 px (x, y, ancho, alto). La parte "opacity" (pestañas y
 * mechones con transparencia) va en el segundo material; las demás se funden en el material opaco.
 */
export const ATLAS = 1024;
export const PAD = 8;
export const CELLS = {
  body: [0, 0, 512, 512],
  head: [512, 0, 512, 512],
  opacity: [0, 512, 512, 512],
  equipment: [512, 512, 512, 256],
  pistol: [512, 768, 256, 256],
  // casco (bomberos, obreros) y herramientas usan las mismas celdas que el equipo y la pistola del policía
  helmet: [512, 512, 512, 256],
  tools: [512, 768, 256, 256],
};
export const ALPHA_PARTS = new Set(['opacity']);
/** Recorte de la transparencia del pelo (alphaCutoff / alphaTest): con MASK no hace falta ordenar ni mezclar. */
export const HAIR_CUTOFF = 0.42;

/** Morph targets que se conservan: nombre final → canales de Rocketbox (sufijo) y peso. */
export const MORPHS = {
  blink: [['AK_09_EyeBlinkLeft', 1], ['AK_10_EyeBlinkRight', 1]],
  smile: [['AK_44_MouthSmileLeft', 1], ['AK_45_MouthSmileRight', 1]],
  surprise: [['AK_21_EyeWideLeft', 1], ['AK_22_EyeWideRight', 1], ['AK_03_BrowInnerUp', 0.8], ['AK_04_BrowOuterUpLeft', 0.8], ['AK_05_BrowOuterUpRight', 0.8], ['AK_25_JawOpen', 0.35]],
};

/** Huesos: los segmentos de dedos se funden en el primero; los huesos faciales, en la cabeza. */
export const FINGER_SEGMENT = /^Bip01 [LR] Finger\d\d$/;
export const FACIAL = /^Bip01 [LMR](?! )/; // "Bip01 MJaw", "Bip01 REye"… (no "Bip01 R Hand")

/**
 * Animaciones (todas de Rocketbox, mismo esqueleto Biped). `root`: 'static' sin desplazamiento,
 * 'xy' con desplazamiento horizontal (se deja en el sitio y se guarda la velocidad), 'xyz' con
 * desplazamiento vertical (sentarse). `maxDuration` recorta clips largos (los que se repiten
 * se funden al final con su primer fotograma para que el bucle no salte). `lift` sube la raíz
 * (metros, por género) donde el clip original deja los pies bajo el suelo.
 */
/** Medido con `node scripts/rocketbox/check.mjs`: sin esto, sentados los pies quedan 13 cm (f) / 5 cm (m) bajo el suelo. */
export const SIT_LIFT = { f: 0.135, m: 0.05 };

export const CLIPS = [
  { name: 'idle', file: 'all_animations_max_motextr_static/{g}_idle_neutral_01.max.fbx', root: 'static', loop: true , maxDuration: 8 },
  { name: 'walk', file: 'all_animations_max_motextr_xy/{g}_walk_neutral_01.max.fbx', root: 'xy', loop: true },
  { name: 'run', file: 'all_animations_max_motextr_xy/{g}_run_neutral_01.max.fbx', root: 'xy', loop: true },
  { name: 'wave', file: 'all_animations_max_motextr_static/{g}_wave_01.max.fbx', root: 'static', loop: false },
  { name: 'point', file: 'all_animations_max_motextr_static/{g}_gestic_presentation_right_01.max.fbx', root: 'static', loop: false , maxDuration: 6 },
  { name: 'talk', file: 'all_animations_max_motextr_static/{g}_gestic_talk_neutral_01.max.fbx', root: 'static', loop: true , maxDuration: 10 },
  { name: 'cheer', file: 'all_animations_max_motextr_static/{g}_cheer_01.max.fbx', root: 'static', loop: false , maxDuration: 5 },
  { name: 'sitDown', file: 'all_animations_max_motextr_xyz/{g}_sit_down_chair_01.max.fbx', root: 'xyz', loop: false, lift: SIT_LIFT },
  { name: 'sit', file: 'all_animations_max_motextr_static/{g}_sit_chair_idle_neutral_01.max.fbx', root: 'static', loop: true , maxDuration: 10, lift: SIT_LIFT },
  { name: 'lookAround', file: 'all_animations_max_motextr_static/{g}_idle_look_around_01.max.fbx', root: 'static', loop: false },
  // más acciones para describir a la gente de la multitud ("Who is taking a photo?")
  { name: 'stroll', file: 'all_animations_max_motextr_xy/{g}_walk_stroll_01.max.fbx', root: 'xy', loop: true },
  { name: 'idle2', file: 'all_animations_max_motextr_static/{g}_idle_neutral_02.max.fbx', root: 'static', loop: true, maxDuration: 8 },
  { name: 'wait', file: 'all_animations_max_motextr_static/{g}_idle_waiting_01.max.fbx', root: 'static', loop: true, maxDuration: 8 },
  { name: 'phone', file: 'all_animations_max_motextr_static/{g}_cell_phone_textmessage.max.fbx', root: 'static', loop: true, maxDuration: 8 },
  { name: 'photo', file: 'all_animations_max_motextr_static/{g}_take_picture.max.fbx', root: 'static', loop: true, maxDuration: 8 },
  { name: 'clap', file: 'all_animations_max_motextr_static/{g}_claphands_01.max.fbx', root: 'static', loop: true, maxDuration: 6 },
  { name: 'dance', file: 'all_animations_max_motextr_static/{g}_dancing_neutral.max.fbx', root: 'static', loop: true, maxDuration: 10 },
  { name: 'stretch', file: 'all_animations_max_motextr_static/{g}_idle_stretch_arms_01.max.fbx', root: 'static', loop: false },
  { name: 'laugh', file: 'all_animations_max_motextr_static/{g}_gestic_laugh_loud.max.fbx', root: 'static', loop: true, maxDuration: 6 },
  { name: 'listen', file: 'all_animations_max_motextr_static/{g}_gestic_listen_neutral_01.max.fbx', root: 'static', loop: true, maxDuration: 8 },
  { name: 'sitLook', file: 'all_animations_max_motextr_static/{g}_sit_chair_idle_look_around.max.fbx', root: 'static', loop: true, maxDuration: 10, lift: SIT_LIFT },
];
