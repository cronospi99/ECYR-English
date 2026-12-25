/* Pass the Doodle (route /doodle/*, full screen): write → draw → describe → … then reveal the chains.
   /doodle            home
   /doodle/create     create a room (this device hosts; play too or just show it on the projector)
   /doodle/join       enter a code
   /doodle/play/CODE  play on a phone
   Look: "Doodle Lab", a 1960s space studio, shared with You Draw (components/doodlelab). Rules and
   network live in game.ts; screens in scenes/, what only this game uses in ui/ and doodle.css. */
import { Route, Routes } from 'react-router-dom';
import { useLang } from '@/features/classwars/i18n';
import { LabShell, Sky } from '@/components/doodlelab/LabShell';
import './doodle.css';
import { Create, Join } from './scenes/Forms';
import { Home } from './scenes/Home';
import { PlayRoute } from './scenes/Play';

export default function DoodleApp() {
  useLang();
  return (
    <LabShell title="Pass the Doodle" sky="dawn">
      <Routes>
        <Route index element={<Sky m="dawn"><Home /></Sky>} />
        <Route path="create" element={<Sky m="deep"><Create /></Sky>} />
        <Route path="join" element={<Sky m="deep"><Join /></Sky>} />
        <Route path="join/:code" element={<Sky m="deep"><Join /></Sky>} />
        <Route path="play/:code" element={<PlayRoute />} />
      </Routes>
    </LabShell>
  );
}
