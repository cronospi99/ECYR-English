/* /games/conditionals: Consequence Engine, the logic game with five modes. */
import { useNavigate } from 'react-router-dom';
import Game from './Game';

export default function ConditionalsPage() {
  const navigate = useNavigate();
  return <Game onExit={() => navigate('/games')} />;
}
