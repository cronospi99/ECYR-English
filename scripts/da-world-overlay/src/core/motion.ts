/** Less movement: only the app's own switch ("Reduce motion" in Profile), which public/modules/_bridge/motion.js copies to
 *  this page as a class on <html>. The computer's setting is not read on purpose (see src/lib/motion.ts of the platform). */
export const calm = { get matches(): boolean { return document.documentElement.classList.contains('reduce-motion'); } };
