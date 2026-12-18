/* /board-guest/:code — the live board for guests (the board's second QR): no account, a nickname
   and in. The board itself comes from the teacher's open screen over the live-game relay. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, LogIn, Plug, UserPlus, WifiOff } from 'lucide-react';
import { AppIcon } from '@/components/icons';
import { Spinner } from '@/components/ui/Misc';
import { useAuth } from '@/store/auth';
import { relayConfigured } from '@/lib/relay';
import { cleanGuestName } from '@/lib/boards';
import { Board } from './BoardPage';
import { useGuestBoard } from './useGuestBoard';
import { saveGuestName, savedGuestName } from './guestHost';
import { signUpPath } from './GuestInvite';

export default function GuestBoardPage() {
  const { code: rawCode = '' } = useParams();
  const [params] = useSearchParams();
  const code = rawCode.trim().toUpperCase();
  const boardId = (params.get('b') ?? '').trim();
  const validBoard = /^[0-9a-f-]{36}$/i.test(boardId) ? boardId : '';
  const [name, setName] = useState<string | null>(null);
  const { api, status, classCode, room } = useGuestBoard(/^[A-Z0-9]{3,8}$/.test(code) ? code : '', name);

  useEffect(() => {
    requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready')));
  }, []);
  useEffect(() => {
    if (!api.bundle) return;
    document.title = `${api.bundle.board.title} · Muro en vivo`;
    return () => {
      document.title = 'ECYR English';
    };
  }, [api.bundle?.board.title]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!/^[A-Z0-9]{3,8}$/.test(code)) return <Screen tone="var(--blue)" icon={<AppIcon name="search" size={34} />} title="We couldn’t find this board" text="Scan the QR again." />;
  if (!relayConfigured())
    return <Screen tone="var(--orange)" icon={<Plug size={32} />} title="Guest mode is not available" text="This site has no live-game server configured." />;
  if (!name) return <NameStep boardId={validBoard} onJoin={setName} />;

  const signUp = signUpPath(validBoard || '', classCode);
  if (api.fatal)
    return (
      <Screen
        tone={status === 'off' ? 'var(--indigo)' : 'var(--orange)'}
        icon={status === 'off' ? <AppIcon name="lock" size={34} /> : <WifiOff size={32} />}
        title={status === 'off' ? 'Guest access is closed' : 'The board is full'}
        text={status === 'off' ? 'Your teacher turned off the guest QR. With a free account you can join the class board any time.' : api.fatal.message}
      >
        {validBoard && (
          <Link to={signUp} className="brand-gradient flex h-12 items-center justify-center gap-2 rounded-[14px] px-6 text-[16px] font-bold text-white">
            <UserPlus size={19} /> Create free account
          </Link>
        )}
      </Screen>
    );
  if (!api.bundle)
    return (
      <Screen
        tone="var(--teal)"
        icon={status === 'waiting' ? <AppIcon name="hourglass" size={34} /> : <Spinner className="h-8 w-8" />}
        title={status === 'waiting' ? 'Waiting for the board' : 'Joining the board…'}
        text={status === 'waiting' ? 'Your teacher needs to have the board open on their screen. You’ll get in by yourself.' : 'Connecting to your teacher’s screen.'}
      >
        {status === 'waiting' && <Spinner className="text-label-2 h-6 w-6" />}
      </Screen>
    );
  return (
    <>
      <Board api={api} bundle={api.bundle} guest={{ name, boardId: validBoard || api.bundle.board.id, classCode }} room={room} />
      <AnimatePresence>
        {status === 'waiting' && (
          <motion.div
            initial={{ y: -40, opacity: 0, x: '-50%' }}
            animate={{ y: 0, opacity: 1, x: '-50%' }}
            exit={{ y: -40, opacity: 0, x: '-50%' }}
            role="status"
            className="bg-label text-bg shadow-float fixed top-[70px] left-1/2 z-[110] flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold"
          >
            <Spinner className="h-4 w-4" /> Reconnecting to your teacher’s board…
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** Nickname first (kept on this phone). Signed-in students get the way to the real board too. */
function NameStep({ boardId, onJoin }: { boardId: string; onJoin: (name: string) => void }) {
  const signedIn = useAuth((s) => !!s.session);
  const [value, setValue] = useState(savedGuestName);
  const input = useRef<HTMLInputElement>(null);
  const clean = cleanGuestName(value);
  const go = () => {
    if (!clean) return input.current?.focus();
    saveGuestName(clean);
    onJoin(clean);
  };
  return (
    <div
      className="bg-bg text-label relative flex min-h-dvh items-center justify-center p-5"
      style={{
        backgroundImage:
          'radial-gradient(circle at 12% 8%, color-mix(in srgb, var(--yellow) 18%, transparent), transparent 42%), radial-gradient(circle at 88% 92%, color-mix(in srgb, var(--teal) 16%, transparent), transparent 44%)',
      }}
    >
      <motion.form
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        className="bg-card shadow-card flex w-full max-w-[420px] flex-col gap-4 rounded-[30px] p-7"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <motion.div animate={{ rotate: [-5, 5, -5], y: [0, -4, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}>
            <AppIcon name="note" size={64} variant="toon" className="text-[#ffd84d]" />
          </motion.div>
          <h1 className="text-title-2">Join the live board</h1>
          <p className="text-label-2 text-[15px]">No account needed. Pick a name your class will recognize.</p>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-label-2 px-1 text-[13px] font-semibold">Your name</span>
          <input
            ref={input}
            value={value}
            onChange={(e) => setValue(e.target.value.slice(0, 18))}
            autoFocus
            autoComplete="nickname"
            enterKeyHint="go"
            maxLength={18}
            placeholder="e.g. Sofia"
            className="bg-fill-2 placeholder:text-label-3 h-14 w-full rounded-[16px] px-4 text-[19px] font-semibold outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--teal)_50%,transparent)]"
          />
        </label>
        <button
          type="submit"
          disabled={!clean}
          className="brand-gradient flex h-14 items-center justify-center gap-2 rounded-[16px] text-[17px] font-bold text-white shadow-[0_12px_28px_-12px_rgb(47_107_255/0.75)] transition-transform active:scale-[0.98] disabled:opacity-50"
        >
          Join as guest <ArrowRight size={20} strokeWidth={2.6} />
        </button>
        {boardId && (
          <div className="bg-fill-2 flex flex-col gap-2 rounded-[18px] p-3.5 text-center">
            {signedIn ? (
              <>
                <p className="text-label-2 text-[13.5px]">You already have an account.</p>
                <Link to={`/board/${boardId}`} className="text-ink-blue inline-flex items-center justify-center gap-1.5 text-[15px] font-bold">
                  <LogIn size={17} /> Open the board with my account
                </Link>
              </>
            ) : (
              <>
                <p className="text-label-2 text-[13.5px]">With a free account your progress and your cards are saved.</p>
                <Link to={signUpPath(boardId, null)} className="text-ink-blue inline-flex items-center justify-center gap-1.5 text-[15px] font-bold">
                  <UserPlus size={17} /> Create free account
                </Link>
              </>
            )}
          </div>
        )}
      </motion.form>
    </div>
  );
}

function Screen({ tone, icon, title, text, children }: { tone: string; icon: ReactNode; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="bg-bg text-label relative flex h-dvh items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-card shadow-card flex w-full max-w-[420px] flex-col items-center gap-3 rounded-[28px] p-8 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-[24px]" style={{ background: `color-mix(in srgb, ${tone} 16%, transparent)`, color: `color-mix(in srgb, ${tone} 62%, var(--label))` }}>
          {icon}
        </span>
        <h1 className="text-title-2">{title}</h1>
        <p className="text-label-2 text-[15px]">{text}</p>
        {children && <div className="mt-2 flex flex-col items-center gap-2">{children}</div>}
      </motion.div>
    </div>
  );
}
