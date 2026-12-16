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
};
export const ALPHA_PARTS = new Set(['opacity']);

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
];
