import { Navigate, Route, Routes } from 'react-router-dom';
import { TeacherOnly } from '@/features/cluehunt/TeacherOnly';
import { BingoJoin, BingoPlay } from './Client';
import { lazy, Suspense } from 'react';
import BingoHostRoute from './Host';

const RoyalTree = lazy(() => import('./RoyalTree'));

/* Bingo by QR (anti-cheat: the host only accepts a mark if the item was already called).
   /bingo/:pack/host      projector (teacher), phones + QR layout
   /bingo/:pack/classic   same live engine, "Classic big screen" layout (carousel + A/B/Y buttons)
   /bingo/royal-family-tree  public: the royal family tree with the bingo portraits
   /bingo/join[/:code]    public: join with a code     /bingo/play/:code   the phone's card */
export default function BingoApp() {
  return (
    <Routes>
      <Route path="royal-family-tree" element={<Suspense fallback={null}><RoyalTree /></Suspense>} />
      <Route path="join" element={<BingoJoin />} />
      <Route path="join/:code" element={<BingoJoin />} />
      <Route path="play/:code" element={<BingoPlay />} />
      <Route path=":pack/host" element={<TeacherOnly><BingoHostRoute /></TeacherOnly>} />
      <Route path=":pack/classic" element={<TeacherOnly><BingoHostRoute layout="classic" /></TeacherOnly>} />
      <Route path="*" element={<Navigate to="/events" replace />} />
    </Routes>
  );
}
