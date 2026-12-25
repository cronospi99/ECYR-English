/**
 * Find Them!: qué puede hacer este dispositivo (sin three.js: entra en el paquete de la página).
 */
export const isMobile = () => typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let webgl2 = false;
/** ¿Hay WebGL2? El contexto de prueba se suelta enseguida; solo se recuerda el sí (un fallo puede ser pasajero). */
export function hasWebGL2(): boolean {
  if (webgl2) return true;
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    (gl.getExtension('WEBGL_lose_context') as { loseContext(): void } | null)?.loseContext();
    return (webgl2 = true);
  } catch { return false; }
}

/** Primera criba, sin esperar: WebGL2 o un navegador con WebGPU (el adaptador se comprueba en `gpuAvailable`). */
export const can3D = () => hasWebGL2() || (typeof navigator !== 'undefined' && 'gpu' in navigator);

/**
 * ¿Hay con qué dibujar? WebGL2, o WebGPU con adaptador real. Sin esto el renderer cae a WebGL, no obtiene contexto
 * y revienta dentro de three ("Cannot read properties of null (reading 'getSupportedExtensions')").
 */
export async function gpuAvailable(forceWebGL: boolean): Promise<boolean> {
  if (hasWebGL2()) return true;
  if (forceWebGL) return false;
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown | null> } }).gpu;
    return !!(gpu && (await gpu.requestAdapter()));
  } catch { return false; }
}
