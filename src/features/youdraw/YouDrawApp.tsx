/* You Draw (route /youdraw/*, full screen): the teacher runs the room on the projector, a random
   student draws one of three words on the phone, the rest guess it live.
   /youdraw             home
   /youdraw/host        teacher: room, settings, projector
   /youdraw/join[/CODE] student: name + character
   /youdraw/play/CODE   student: play on the phone
   Look: a live TV show of the 1960s, from the same studio as Pass the Doodle (components/doodlelab).
   Rules and network live in game.ts; screens in scenes/, paper and tools in draw/, pieces in ui/. */
import { Route, Routes } from 'react-router-dom';
import { useLang } from '@/features/classwars/i18n';
import { LabShell, Sky } from '@/components/doodlelab/LabShell';
import './youdraw.css';
import { Home } from './scenes/Home';
import { HostRoute } from './scenes/Host';
import { Join } from './scenes/Join';
import { PlayRoute } from './scenes/Play';
import { band } from '@/components/doodlelab/music/band';
import { quiet, useCoverMusic } from '@/components/doodlelab/music/cover';

export default function YouDrawApp() {
  useLang();
  useCoverMusic('youdraw_theme');
  return (
    <LabShell title="You Draw" sky="stage" onTap={(e) => { if (!quiet(e)) band.unlock(); }}>
      <Routes>
        <Route index element={<Sky m="stage"><Home /></Sky>} />
        <Route path="host" element={<HostRoute />} />
        <Route path="join" element={<Sky m="signal"><Join /></Sky>} />
        <Route path="join/:code" element={<Sky m="signal"><Join /></Sky>} />
        <Route path="play/:code" element={<PlayRoute />} />
      </Routes>
    </LabShell>
  );
}
