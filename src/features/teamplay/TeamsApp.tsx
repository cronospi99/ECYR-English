import { Navigate, Route, Routes } from 'react-router-dom';
import { FtPhone } from '@/features/findthem/TeamGame';
import type { FtAns } from '@/features/findthem/team';
import type { WiiAns } from '@/features/whereisit/team';
import { WiiPhone } from '@/features/whereisit/TeamGame';
import { TeamJoin, TeamPlay } from './ui';

/* Phones of the team mode (public, no login). Hosts live at /games/where-is-it/live and /games/find-them/live.
   /teams/:game/join[/:code]   code + team name       /teams/:game/play/:code   the team's phone */
export default function TeamsApp() {
  return (
    <Routes>
      <Route path="where-is-it/join" element={<TeamJoin slug="where-is-it" title="Where Is It?" emoji="📍" />} />
      <Route path="where-is-it/join/:code" element={<TeamJoin slug="where-is-it" title="Where Is It?" emoji="📍" />} />
      <Route path="where-is-it/play/:code" element={<TeamPlay<WiiAns> slug="where-is-it" title="Where Is It?" emoji="📍" body={(c) => <WiiPhone key={c.pub.round} {...c} />} />} />
      <Route path="find-them/join" element={<TeamJoin slug="find-them" title="Find Them!" emoji="🔎" />} />
      <Route path="find-them/join/:code" element={<TeamJoin slug="find-them" title="Find Them!" emoji="🔎" />} />
      <Route path="find-them/play/:code" element={<TeamPlay<FtAns> slug="find-them" title="Find Them!" emoji="🔎" body={(c) => <FtPhone key={c.pub.round} {...c} />} />} />
      <Route path="*" element={<Navigate to="/games" replace />} />
    </Routes>
  );
}
