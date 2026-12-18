/**
 * Keeps an open tab on the live build, so a deploy never shows up as a crashed page:
 *  - at start: a page served from an old saved copy (weak connection, service worker) reloads
 *    once onto the live build;
 *  - when the tab comes back to the front, and every few minutes while it is in use, it asks
 *    which build is live;
 *  - once a newer build is known, the next move to another page is a full page load, so the new
 *    files are used instead of asking for old ones that no longer exist.
 * Nothing is lost: it only acts at start or when the person is already changing page.
 */
import { newerBuildLive, newerBuildKnown } from './version';
import { reloadForNewBuild, reloadPending } from './chunks';

interface RouterLike {
  state: { location: { pathname: string } };
  subscribe: (fn: (state: { location: { pathname: string } }) => void) => () => void;
}

const EVERY_MS = 5 * 60_000;
let started = false;

export function startVersionWatch(router: RouterLike): void {
  if (started || !import.meta.env.PROD) return;
  started = true;

  // Start: an old saved copy of the app reloads onto the live one.
  window.setTimeout(() => {
    void newerBuildLive(true).then((newer) => {
      if (newer) reloadForNewBuild();
    });
  }, 1500);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void newerBuildLive();
  });
  window.setInterval(() => {
    if (document.visibilityState === 'visible') void newerBuildLive(true);
  }, EVERY_MS);

  let path = router.state.location.pathname;
  router.subscribe((state) => {
    const next = state.location.pathname;
    if (next === path) return;
    path = next;
    // The address already shows the new page: a reload opens it with the live build's files.
    if (newerBuildKnown() && !reloadPending()) reloadForNewBuild();
  });
}
