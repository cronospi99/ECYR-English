/** `?scene=real` draws the final scene and runs the physical river (ui/sceneAdapter.ts).
 *  Until the scene is approved the grey board stays as the default. */
export const REAL_SCENE = new URLSearchParams(location.search).get('scene') === 'real';
