import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Compass, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useStudy } from '@/store/study';
import { useProgress } from '@/store/progress';

const KEY = 'ecyr:placement-invite-hidden';

/** Home card for new learners: take the placement test to know where to start. */
export function PlacementInvite() {
  const placed = useStudy((s) => !!s.placement);
  const xp = useProgress((s) => s.xp);
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });
  if (placed || hidden || xp >= 300) return null;
  return (
    <Card className="relative overflow-hidden">
      <Link to="/placement" className="flex items-center gap-4 p-4 pr-12 sm:p-5 sm:pr-14">
        <span className="brand-gradient flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] text-white shadow-[0_8px_22px_-8px_rgb(47_107_255/0.7)]">
          <Compass size={24} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-headline block font-semibold">Find your level</span>
          <span className="text-subhead text-label-2 block">Una prueba corta te dice por qué nivel empezar.</span>
        </span>
        <ChevronRight size={20} className="text-label-3 shrink-0" />
      </Link>
      <button
        type="button"
        aria-label="Hide"
        onClick={() => {
          setHidden(true);
          try {
            localStorage.setItem(KEY, '1');
          } catch {
            /* private mode */
          }
        }}
        className="text-label-3 hover:bg-fill absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1.5"
      >
        <X size={18} />
      </button>
    </Card>
  );
}
