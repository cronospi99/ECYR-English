import { Navigate, Route, Routes } from 'react-router-dom';
import { QuizPhone } from '@/features/livequiz/LiveQuiz';
import type { QuizAns } from '@/features/livequiz/team';
import { TeamJoin, TeamPlay } from './ui';

/* Phones of the team mode (public, no login). The host lives at /teacher/live-quiz.
   /teams/:game/join[/:code]   code + team name       /teams/:game/play/:code   the team's phone */
export default function TeamsApp() {
  return (
    <Routes>
      <Route path="live-quiz/join" element={<TeamJoin slug="live-quiz" title="Live Quiz" emoji="⚡" />} />
      <Route path="live-quiz/join/:code" element={<TeamJoin slug="live-quiz" title="Live Quiz" emoji="⚡" />} />
      <Route path="live-quiz/play/:code" element={<TeamPlay<QuizAns> slug="live-quiz" title="Live Quiz" emoji="⚡" body={(c) => <QuizPhone key={c.pub.round} {...c} />} />} />
      {/* Find Them! no longer has a team mode: old links open the game */}
      <Route path="find-them/*" element={<Navigate to="/games/find-them" replace />} />
      <Route path="*" element={<Navigate to="/games" replace />} />
    </Routes>
  );
}
