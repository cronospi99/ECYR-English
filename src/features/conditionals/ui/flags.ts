/** The final scene and the physical river are the game. `?scene=grey` forces the plain board,
 *  which also takes over by itself when the final one cannot start (see ui/Stage.tsx). */
export const FORCE_GREY = new URLSearchParams(location.search).get('scene') === 'grey';
