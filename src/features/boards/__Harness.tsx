import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { BoardBundle, LiveCard } from '@/lib/boards';
import type { RoomState } from './classroom';
import { Board } from './BoardPage';
import type { useLiveBoard } from './useLiveBoard';

const card = (i: number, text: string, color: string, x: number, y: number, col = 0, author = 'Ana'): LiveCard => ({
  id: `c${i}`, text, color: color as LiveCard['color'], shape: 'note', w: null, h: null, has_image: false, col, x, y, position: i,
  likes: i, liked: false, mine: false, by_teacher: false, author_id: null, author_name: author, created_at: new Date().toISOString(), rev: String(i),
});
const DEMO_ROOM: RoomState = {
  poll: { id: 'p1', q: 'Did you understand the past simple?', options: ['Yes', 'No', 'Not sure'], counts: [9, 2, 4], open: true, show: true },
  timer: { left: 74, total: 120, running: true, done: false },
  pick: { name: 'Ana', at: Date.now() },
};
export default function Harness() {
  const [p] = useSearchParams();
  const layout = (p.get('l') ?? 'jam') as 'jam' | 'columns' | 'story';
  const role = p.get('role') ?? 'teacher';
  const [cards, setCards] = useState<LiveCard[]>(() => [
    card(1, 'Yesterday I goed to the park with my dog.', 'yellow', 600, 320, 0, 'Ana'),
    card(2, 'I watched a movie with my family.', 'pink', 900, 420, 1, 'Luis'),
    card(3, 'We played football and we winned.', 'blue', 760, 560, 2, 'Sofía'),
  ]);
  const bundle: BoardBundle = useMemo(() => ({
    role: role === 'teacher' ? 'teacher' : 'student', v2: true, v3: true, authors: 3, links: [],
    board: { id: '00000000-0000-0000-0000-0000000000aa', title: 'My weekend', layout, prompt: 'What did you do last weekend?', columns: ['Good', 'Bad', 'Ideas'], show_names: true, locked: false, spotlight: null, closed_at: null, created_at: new Date().toISOString(), teacher_name: 'Esteban', members: null, member_count: null },
    cards,
  }) as BoardBundle, [layout, role, cards]);
  const api = new Proxy({
    bundle, images: {}, live: true, netDown: false, online: 3, dragging: null, fatal: null, loading: false,
    patch: async (id: string, patch: Partial<LiveCard>) => setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c))),
  } as Record<string, unknown>, {
    get: (t, k) => (k in t ? t[k as string] : () => {}),
  }) as unknown as ReturnType<typeof useLiveBoard>;
  if (role === 'guest') {
    return <Board api={api} bundle={bundle} guest={{ name: 'Ana', boardId: bundle.board.id, classCode: null }} room={{ state: DEMO_ROOM, vote: () => {} }} />;
  }
  return <Board api={api} bundle={bundle} />;
}
