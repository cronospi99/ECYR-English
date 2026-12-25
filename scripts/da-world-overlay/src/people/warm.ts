/**
 * The shaders of the people who are still to come (ECYR, Dec 2026). A passenger or a citizen is only
 * downloaded when somebody is near, and the first of each kind brought two or three programs with
 * them, built in the middle of the drive. Here one of each kind is dressed up while the game loads,
 * its programs are made, and it is let go: the ones who arrive later find them ready.
 */
import type { Dye } from './rbmaterial';
import { acquirePerson, releasePerson, rocketboxLite, rocketboxOK, warmPerson } from './rocketbox';
import { RbPerson } from './person';

/** `id`: a character that is going to be loaded anyway, so that nothing is downloaded for this alone. */
export async function warmPeople(id: string, dye: Dye, shadows = true): Promise<void> {
  if (!rocketboxOK()) return;
  for (const lite of rocketboxLite() ? [true] : [true, false]) {
    const tpl = await acquirePerson(id, lite).catch(() => null);
    if (!tpl) return;
    for (const o of [{ outfit: 'glasses', shadows }, { outfit: 'cap', dye, shadows }]) { const p = new RbPerson(tpl, o); await warmPerson(p.root); p.dispose(); }
    releasePerson(id, lite);
  }
}
