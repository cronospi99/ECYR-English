/* Teacher side of the guest QR: runs the guest room while it is on, and the switch shown over the
   full-screen QR ("Registered students" | "Guests · no account"). See guestHost.ts. */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { QrCode, UserPlus, Power } from 'lucide-react';
import { useClient } from '@/components/ui/LiveKit';
import { relayConfigured } from '@/lib/relay';
import { cn } from '@/lib/cn';
import type { BoardBundle, CardDraft, CardPatch, LinkDraft, LinkPatch } from '@/lib/boards';
import { GuestHost, guestJoinUrl, guestModeSaved, guestRoomCode, saveGuestMode, type GuestInfo } from './guestHost';
import type { RoomState } from './classroom';

export type QrMode = 'class' | 'guest';

export interface GuestWrites {
  add: (g: GuestInfo, d: CardDraft) => Promise<string | undefined>;
  patch: (cardId: string, g: GuestInfo, p: CardPatch) => Promise<unknown>;
  remove: (cardId: string) => Promise<unknown>;
  link: (g: GuestInfo, d: LinkDraft) => Promise<string | undefined>;
  patchLink: (linkId: string, p: LinkPatch) => Promise<unknown>;
  unlink: (linkId: string) => Promise<unknown>;
  like: (cardId: string, g: GuestInfo) => Promise<unknown>;
  vote?: (g: GuestInfo, pollId: string, choice: number) => void;
}

export function useGuestHost({
  enabled,
  boardId,
  bundle,
  images,
  classCode,
  write,
  room,
}: {
  enabled: boolean;
  boardId: string;
  bundle: BoardBundle;
  images: Record<string, { rev: string; url: string }>;
  classCode: string | null;
  write: GuestWrites;
  /** The classroom tools' state (poll, timer, wheel pick) for the guests. */
  room?: RoomState | null;
}) {
  const available = enabled && relayConfigured();
  const [on, setOnState] = useState(() => available && guestModeSaved(boardId));
  const [host, setHost] = useState<GuestHost | null>(null);
  // The host reads the newest board and writers through refs (it lives across renders).
  const latest = useRef({ bundle, images, classCode, write });
  latest.current = { bundle, images, classCode, write };
  const closed = !!bundle.board.closed_at;

  useEffect(() => {
    if (!available || !on || closed) return;
    const h = new GuestHost(guestRoomCode(boardId), {
      bundle: () => latest.current.bundle,
      images: () => latest.current.images,
      classCode: () => latest.current.classCode,
      add: (g, d) => latest.current.write.add(g, d),
      patch: (id, g, p) => latest.current.write.patch(id, g, p),
      remove: (id) => latest.current.write.remove(id),
      link: (g, d) => latest.current.write.link(g, d),
      patchLink: (id, p) => latest.current.write.patchLink(id, p),
      unlink: (id) => latest.current.write.unlink(id),
      like: (id, g) => latest.current.write.like(id, g),
      vote: (g, p, c) => latest.current.write.vote?.(g, p, c),
    }, boardId);
    setHost(h);
    return () => {
      // Leaving the page (or a reload) is not "turning it off": the phones wait for the board.
      h.close(false);
      setHost(null);
    };
  }, [available, on, closed, boardId]);
  useClient(host);

  // The poll, timer and wheel pick go to the guests too.
  useEffect(() => {
    if (host && room !== undefined) host.setRoom(room);
  }, [host, room]);

  // Every change of the board goes to the guests.
  useEffect(() => {
    host?.update();
  }, [host, bundle, images, classCode]);

  const setOn = (v: boolean) => {
    if (!available) return;
    saveGuestMode(boardId, v);
    if (!v && host) {
      host.close(true);
      setHost(null);
    }
    setOnState(v);
  };

  return {
    available,
    on: available && on && !closed,
    setOn,
    count: host?.online ?? 0,
    /** After the teacher clears the board, the guests' card limit starts over. */
    resetPosts: () => host?.resetPosts(),
    url: available && on ? guestJoinUrl(guestRoomCode(boardId), boardId) : null,
  };
}

/** The two QRs of a board, over the full-screen QR. */
export function QrModeSwitch({
  mode,
  guestsOn,
  guestCount,
  ready,
  onMode,
  onGuestsOff,
}: {
  mode: QrMode;
  guestsOn: boolean;
  guestCount: number;
  ready: boolean;
  onMode: (m: QrMode) => void;
  onGuestsOff: () => void;
}) {
  const opts: { id: QrMode; label: string; sub: string; icon: React.ReactNode }[] = [
    { id: 'class', label: 'Registered students', sub: 'With their account', icon: <QrCode size={18} /> },
    { id: 'guest', label: 'Guests', sub: 'No account needed', icon: <UserPlus size={18} /> },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed top-[max(env(safe-area-inset-top),14px)] left-1/2 z-[101] flex -translate-x-1/2 flex-col items-center gap-2"
    >
      <div role="radiogroup" aria-label="Who the QR is for" className="flex gap-1 rounded-[20px] bg-white/12 p-1 shadow-[0_10px_30px_rgb(0_0_0/0.35)] backdrop-blur-xl">
        {opts.map((o) => {
          const sel = mode === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={sel}
              onClick={() => onMode(o.id)}
              className={cn('relative flex min-w-[150px] items-center gap-2 rounded-[16px] px-3.5 py-2 text-left transition-colors sm:min-w-[190px]', sel ? 'text-[#10204a]' : 'text-white/85 hover:bg-white/10')}
            >
              {sel && <motion.span layoutId="qr-mode-pill" className="absolute inset-0 rounded-[16px] bg-white" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
              <span className="relative flex">{o.icon}</span>
              <span className="relative min-w-0">
                <span className="block text-[14px] leading-tight font-black sm:text-[15px]">{o.label}</span>
                <span className={cn('block text-[11.5px] font-semibold', sel ? 'text-[#10204a]/60' : 'text-white/55')}>
                  {o.id === 'guest' && guestsOn ? `${guestCount} connected` : o.sub}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {mode === 'guest' && guestsOn && (
        <div className="flex items-center gap-2 rounded-full bg-black/45 py-1 pr-1 pl-3 text-[12.5px] font-semibold text-white/85 backdrop-blur">
          <span>{ready ? 'Guests post through your screen: keep this board open.' : 'Opening the guest room…'}</span>
          <button type="button" onClick={onGuestsOff} className="flex h-7 items-center gap-1 rounded-full bg-white/15 px-2.5 font-bold text-white hover:bg-white/25">
            <Power size={13} strokeWidth={2.6} /> Turn off
          </button>
        </div>
      )}
    </motion.div>
  );
}
