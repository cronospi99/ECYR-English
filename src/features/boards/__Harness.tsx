import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { BoardBundle, LiveCard } from '@/lib/boards';
import { Board } from './BoardPage';
import type { useLiveBoard } from './useLiveBoard';

const card = (i: number, text: string, color: string, x: number, y: number, col = 0): LiveCard => ({
  id: `c${i}`, text, color: color as LiveCard['color'], shape: 'note', w: null, h: null, has_image: false, col, x, y, position: i,
  likes: i, liked: false, mine: true, by_teacher: false, author_id: null, author_name: 'Ana', created_at: new Date().toISOString(), rev: String(i),
});
export default function Harness() {
  const [p] = useSearchParams();
  const layout = (p.get('l') ?? 'jam') as 'jam' | 'columns' | 'story';
  const bundle: BoardBundle = useMemo(() => ({
    role: 'student', v2: true, v3: true, authors: 3, links: [],
    board: { id: '00000000-0000-0000-0000-000000000000', title: 'My weekend', layout, prompt: 'What did you do last weekend?', columns: ['Good', 'Bad', 'Ideas'], show_names: true, locked: false, spotlight: null, closed_at: null, created_at: new Date().toISOString(), teacher_name: 'Esteban', members: null, member_count: null },
    cards: [card(1, 'I went to the park with my dog.', 'yellow', 600, 320, 0), card(2, 'I watched a movie.', 'pink', 900, 420, 1), card(3, 'I played football.', 'blue', 760, 560, 2)],
  }), [layout]);
  const api = new Proxy({ bundle, images: {}, live: true, netDown: false, online: 3, dragging: null, fatal: null, loading: false } as Record<string, unknown>, {
    get: (t, k) => (k in t ? t[k as string] : () => {}),
  }) as unknown as ReturnType<typeof useLiveBoard>;
  return <Board api={api} bundle={bundle} />;
}
