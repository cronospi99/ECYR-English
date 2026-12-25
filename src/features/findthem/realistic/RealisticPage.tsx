/**
 * /games/find-them/realistic: el mismo Find Them!, con el juego y el lugar por parámetros. `?mode=look` deja elegido
 * "What do they look like?"; con `&map=park` (o fair, amusement, hospital, school, livingRoom) la partida empieza de una vez.
 */
import FindThem from '../FindThemPage';

export default function RealisticPage() {
  return <FindThem direct />;
}
