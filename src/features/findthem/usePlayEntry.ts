/**
 * La partida es una entrada de la historia del navegador: «atrás» (botón o gesto del celular) la cierra y vuelve
 * al menú del juego, en vez de sacar al estudiante de la página. Al recargar se vuelve al menú.
 */
import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

export function usePlayEntry(): { playing: boolean; open: () => void; close: () => void } {
  const nav = useNavigate();
  const loc = useLocation();
  // propio de esta visita: una entrada de antes de recargar ya no vale
  const id = useRef('');
  if (!id.current) id.current = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const playing = (loc.state as { ftPlay?: string } | null)?.ftPlay === id.current;
  const busy = useRef(false);
  useEffect(() => { busy.current = false; }, [playing]);
  const { pathname, search } = loc;
  const open = useCallback(() => {
    if (busy.current) return; // doble toque en Jugar: una sola entrada
    busy.current = true;
    nav(pathname + search, { state: { ftPlay: id.current } });
  }, [nav, pathname, search]);
  const close = useCallback(() => {
    if (busy.current) return; // doble toque en Salir: no retrocede dos veces
    busy.current = true;
    nav(-1);
  }, [nav]);
  return { playing, open, close };
}
