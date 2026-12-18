/* What a guest (QR without an account) sees about accounts: a friendly invitation, never a wall.
   It opens once when they join, and again from the "Guest" chip in the top bar. */
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Heart, Palette, Sparkles, TrendingUp, UserPlus, X } from 'lucide-react';

/** Sign-up, then back to the real board (with the class code, so they can join the class). */
export function signUpPath(boardId: string, classCode: string | null) {
  const next = `/board/${boardId}${classCode ? `?c=${encodeURIComponent(classCode)}` : ''}`;
  return `/profile?signup=1&next=${encodeURIComponent(next)}`;
}

/** "Guest · Ana" chip in the top bar; tapping it shows the invitation again. */
export function GuestBadge({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-full pr-3 pl-1.5 text-[13.5px] font-bold transition-transform active:scale-95"
      style={{ background: 'color-mix(in srgb, var(--teal) 16%, transparent)', color: 'color-mix(in srgb, var(--teal) 62%, var(--label))' }}
      aria-label={`Guest ${name}. Create a free account`}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-black text-white" style={{ background: 'var(--teal)' }}>
        {name.charAt(0).toUpperCase()}
      </span>
      <span className="hidden max-w-[110px] truncate sm:inline">{name}</span>
      <span className="opacity-70">· Guest</span>
    </button>
  );
}

const PERKS = [
  { icon: <TrendingUp size={18} />, tone: 'var(--blue)', title: 'Save your progress', sub: 'XP, streak and your ideas, on every device' },
  { icon: <Heart size={18} />, tone: 'var(--pink)', title: 'Keep your cards', sub: 'Your cards stay yours on every board, even after class' },
  { icon: <Palette size={18} />, tone: 'var(--purple)', title: 'Lessons, games and exams', sub: 'Everything in ECYR English, free' },
];

/** The suggestion to sign up (bottom sheet on phones, card on big screens). */
export function GuestInvite({ open, name, href, onClose }: { open: boolean; name: string; href: string; onClose: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="guest-invite-title"
            initial={{ y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="bg-elevated shadow-float relative w-full max-w-[440px] overflow-hidden rounded-t-[28px] pb-[max(env(safe-area-inset-bottom),18px)] sm:rounded-[28px] sm:pb-6"
          >
            <div className="brand-gradient relative overflow-hidden px-6 pt-7 pb-6 text-white">
              <motion.div
                aria-hidden
                className="absolute -top-10 -right-8 h-40 w-40 rounded-full bg-white/15"
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              />
              <button type="button" onClick={onClose} aria-label="Close" className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/20 hover:bg-white/30">
                <X size={18} />
              </button>
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-[16px] bg-white/20">
                <Sparkles size={24} />
              </span>
              <h2 id="guest-invite-title" className="text-[24px] leading-tight font-black">
                You’re in, {name}!
              </h2>
              <p className="mt-1 text-[15px] font-medium text-white/90">You joined as a guest. You can post on the board right now.</p>
            </div>
            <div className="flex flex-col gap-3 px-6 pt-5">
              <p className="text-label-2 text-[14px] font-semibold">Want more? A free account lets you:</p>
              <ul className="flex flex-col gap-2.5">
                {PERKS.map((p) => (
                  <li key={p.title} className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]" style={{ background: `color-mix(in srgb, ${p.tone} 15%, transparent)`, color: `color-mix(in srgb, ${p.tone} 65%, var(--label))` }}>
                      {p.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[15px] leading-tight font-bold">{p.title}</span>
                      <span className="text-label-2 block text-[13px]">{p.sub}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-label-3 text-[12.5px]">Crear tu cuenta es opcional. Como invitado, lo que publiques queda en el muro, pero tu progreso no se guarda.</p>
              <div className="mt-1 flex flex-col gap-2 sm:flex-row-reverse">
                <Link to={href} className="brand-gradient flex h-12 flex-1 items-center justify-center gap-2 rounded-[14px] text-[16px] font-bold text-white shadow-[0_10px_24px_-10px_rgb(47_107_255/0.7)]">
                  <UserPlus size={19} /> Create free account
                </Link>
                <button type="button" onClick={onClose} className="bg-fill-2 hover:bg-fill text-label h-12 flex-1 rounded-[14px] text-[16px] font-semibold">
                  Maybe later
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
