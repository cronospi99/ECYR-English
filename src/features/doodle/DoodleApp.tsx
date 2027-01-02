/* Pass the Doodle (route /doodle/*, full screen): write → draw → describe → … then reveal the chains.
   /doodle            home
   /doodle/create     create a room (this device hosts; play too or just show it on the projector)
   /doodle/join       enter a code
   /doodle/play/CODE  play on a phone
   Look: "Doodle Lab", a 1960s space studio, shared with You Draw (components/doodlelab). Rules and
   network live in game.ts; screens in scenes/, what only this game uses in ui/ and doodle.css. */
import type { SyntheticEvent } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useLang } from '@/features/classwars/i18n';
import { LabShell, Sky } from '@/components/doodlelab/LabShell';
import { band } from '@/components/doodlelab/music/band';
import { quiet, useCoverMusic } from '@/components/doodlelab/music/cover';
import './doodle.css';
import { Create, Join } from './scenes/Forms';
import { Home } from './scenes/Home';
import { PlayRoute } from './scenes/Play';

/** Only the host's screen has sound: phones that join or play never wake the band. */
const wake = (e: SyntheticEvent) => { if (!quiet(e) && !/\/(join|play)\b/.test(location.pathname)) band.unlock(); };

export default function DoodleApp() {
  useLang();
  useCoverMusic('doodle_theme');
  return (
    <LabShell title="Pass the Doodle" sky="dawn" onTap={wake}>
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
