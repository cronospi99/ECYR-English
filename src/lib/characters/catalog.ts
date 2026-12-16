/**
 * Catálogo de personajes Rocketbox convertidos (ver scripts/rocketbox/characters.mjs, que es la fuente).
 * `role` sirve para las preguntas ("Find the chef"); `null` = persona sin oficio visible.
 */
export type CharacterRole = 'doctor' | 'police' | 'chef' | 'construction' | 'firefighter' | 'gardener' | 'business' | 'athlete' | 'pilot' | 'nurse';

export interface CharacterInfo { id: string; gender: 'f' | 'm'; child: boolean; role: CharacterRole | null }

const c = (id: string, gender: 'f' | 'm', role: CharacterRole | null = null, child = false): CharacterInfo => ({ id, gender, child, role });

export const ROCKETBOX_CATALOG = [
  c('female-adult-01', 'f'), c('female-adult-03', 'f'), c('female-adult-05', 'f'), c('female-adult-08', 'f'),
  c('female-adult-11', 'f'), c('female-adult-14', 'f'),
  c('male-adult-01', 'm'), c('male-adult-03', 'm'), c('male-adult-06', 'm'), c('male-adult-09', 'm'),
  c('male-adult-12', 'm'), c('male-adult-15', 'm'), c('male-adult-18', 'm'),
  c('female-child-01', 'f', null, true), c('male-child-01', 'm', null, true),
  c('medical-female-01', 'f', 'doctor'), c('police-male-01', 'm', 'police'), c('chef-female-01', 'f', 'chef'),
  c('construction-male-01', 'm', 'construction'), c('fire-male-01', 'm', 'firefighter'), c('gardener-male-01', 'm', 'gardener'),
  c('business-female-01', 'f', 'business'), c('business-male-02', 'm', 'business'), c('sports-female-01', 'f', 'athlete'),
  c('pilot-male-01', 'm', 'pilot'), c('medical-male-01', 'm', 'nurse'),
] as const satisfies readonly CharacterInfo[];

export const ROCKETBOX_INFO: ReadonlyMap<string, CharacterInfo> = new Map(ROCKETBOX_CATALOG.map((i) => [i.id, i]));
