/* Runs before anything reads saved state (it must stay the first import of main.tsx). */
import { repairStorage } from './store/safe';
import { guardDomAgainstOutsideEdits } from './lib/domGuard';

repairStorage();
// Before React renders anything: the browser's translator must not be able to crash a page.
guardDomAgainstOutsideEdits();
