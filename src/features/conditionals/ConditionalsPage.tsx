/* /games/conditionals: unlisted prototype of the conditionals logic game. */
import { useNavigate } from 'react-router-dom';
import Game from './Game';

export default function ConditionalsPage() {
  const navigate = useNavigate();
  return <Game onExit={() => navigate('/games')} />;
}
