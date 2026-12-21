import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ChevronLeft, Copy, Database, Download, Ellipsis, Eraser, Eye, EyeOff, Focus, Lock, LockOpen, LogIn, MonitorPlay, MoveDiagonal2, UserRound, Pencil, Plus, Printer, QrCode, RotateCcw, Archive, Trash2, UserPlus, WifiOff, X, SpellCheck } from 'lucide-react';
import { AppIcon, UiIcon } from '@/components/icons';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Misc';
import { JoinQr, QrOverlay } from '@/components/ui/JoinQr';
import { useAuth } from '@/store/auth';
import { Sheet } from '@/features/portfolio/Sheet';
import { cn } from '@/lib/cn';
import {
  BOARDS_MISSING_MSG,
  CENTRAL,
  COLOR_STYLE,
  LAYOUTS,
  SHAPES,
  cardBox,
  boardToCSV,
  boardToText,
  exportRows,
  ordered,
  between,
  guestText,
  GUEST_MARK_MAX,
  maxGuestTextFor,
  maxTextFor,
  type BoardBundle,
  type CardDraft,
  type CardPatch,
  type LiveCard,
  type LiveLink,
} from '@/lib/boards';
import { useLiveBoard } from './useLiveBoard';
import { Composer } from './Composer';
import { BoardTools } from './BoardTools';
import { ClassroomDock, ClassroomPanels, StudentRoom, boardNames, NO_TOOLS, type OpenTools } from './Classroom';
import { useGuestRoom, useRoomClient, useRoomHost } from './useClassroom';
import type { RoomState } from './classroom';
import { StickyCard, LikeButton, authorLabel } from './StickyCard';
import { CorrectPanel, ListenButton } from './CardCorrect';
import { cardHtml } from './RichText';
import { ColumnsView, JamCanvas, StoryView } from './layouts';
import { AccessSheet, PrivateBadge } from './AccessPicker';
import { useGuestHost, QrModeSwitch, type QrMode } from './GuestQr';
import { GuestBadge, GuestInvite, signUpPath } from './GuestInvite';

type ComposerState = { mode: 'new'; col?: number } | { mode: 'edit'; card: LiveCard } | null;

export default function BoardPage() {
  const { id = '' } = useParams();
  const api = useLiveBoard(id);
  const { bundle, fatal, loading } = api;
  const [params] = useSearchParams();
  const loc = useLocation();
  const profile = useAuth((s) => s.profile);
  // The board QR carries the class code (?c=) so a student who is not in the class yet can join it here.
  const classCode = (params.get('c') ?? '').trim().toUpperCase() || null;
  const next = loc.pathname + loc.search;

  useEffect(() => {
    requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready')));
  }, []);
  useEffect(() => {
    if (!bundle) return;
    document.title = `${bundle.board.title} · Muro en vivo`;
    return () => {
      document.title = 'ECYR English';
    };
  }, [bundle?.board.title]); // eslint-disable-line react-hooks/exhaustive-deps

  if (fatal && !bundle) {
    if (fatal.kind === 'not_found' && classCode && profile?.role === 'student' && !profile.teacher_id) return <JoinClassState code={classCode} />;
    return <FatalState kind={fatal.kind} message={fatal.message} next={next} />;
  }
  if (loading || !bundle)
    return (
      <div className="bg-bg text-label-2 relative flex h-dvh flex-col items-center justify-center gap-3">
        <Spinner className="h-8 w-8" />
        <span className="text-[15px]">Opening the board…</span>
      </div>
    );
  if (fatal && (fatal.kind === 'closed' || fatal.kind === 'not_found')) return <FatalState kind={fatal.kind} message={fatal.message} />;
  return <Board api={api} bundle={bundle} />;
}

// ------------------------------------------------------------- the board ----
/** A guest's view (QR without an account): what changes on the board. */
export interface GuestView {
  name: string;
  boardId: string;
  classCode: string | null;
}

export function Board({
  api,
  bundle,
  guest,
  room,
}: {
  api: ReturnType<typeof useLiveBoard>;
  bundle: BoardBundle;
  guest?: GuestView;
  /** Guests: the teacher's poll, timer and wheel pick, through the guest room. */
  room?: { state: RoomState | null; vote: (pollId: string, choice: number) => void };
}) {
  const { board } = bundle;
  const isTeacher = !guest && bundle.role === 'teacher';
  const closed = !!board.closed_at;
  // Classroom tools: the teacher runs them, students and guests see the timer, the poll and the wheel's pick.
  const uid = useAuth((s) => s.session?.user.id ?? null);
  const myName = useAuth((s) => s.profile?.full_name ?? null);
  const roomHost = useRoomHost(board.id, isTeacher);
  const studentRoom = useRoomClient(board.id, !isTeacher && !guest, uid);
  const guestRoom = useGuestRoom(board.id, room);
  const roomLink = guest ? guestRoom : studentRoom;
  const [tools, setTools] = useState<OpenTools>(NO_TOOLS);
  const [presenting, setPresenting] = useState(false);
  const [composer, setComposer] = useState<ComposerState>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dismissedSpot, setDismissedSpot] = useState<string | null>(null);
  const [accessOpen, setAccessOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrCorner, setQrCorner] = useState(true);
  const [clearOpen, setClearOpen] = useState(false);
  const myClass = useAuth((s) => s.profile?.class_code ?? null);
  const classUrl = boardJoinUrl(board.id, isTeacher ? myClass : null);
  // Teacher: the second QR (guests without an account) runs a room on the live-game relay.
  const guests = useGuestHost({
    enabled: isTeacher,
    boardId: board.id,
    bundle,
    images: api.images,
    classCode: myClass,
    room: isTeacher ? roomHost.room : undefined,
    write: {
      add: (g, d) => {
        const size = { shape: bundle.v2 ? d.shape : undefined, w: bundle.v2 ? (d.w ?? null) : null, h: bundle.v2 ? (d.h ?? null) : null };
        const box = cardBox({ shape: size.shape ?? 'note', w: size.w, h: size.h });
        // The guest's phone picks a free spot on its own screen; the teacher's screen picks one otherwise.
        const xy =
          board.layout !== 'jam'
            ? { x: 0, y: 0 }
            : d.x !== undefined && d.y !== undefined
              ? { x: d.x, y: d.y }
              : (spotRef.current?.(box.w, box.h ?? 160) ?? { x: 700, y: 400 });
        return api.add({ ...d, ...size, ...xy, text: guestText(g.tag, g.name, d.text) });
      },
      patch: (cardId, g, p) => api.patch(cardId, p.text !== undefined ? { ...p, text: guestText(g.tag, g.name, p.text) } : p),
      remove: (cardId) => api.remove(cardId),
      link: (_g, d) => api.link(d),
      patchLink: (linkId, p) => api.patchLink(linkId, p),
      unlink: (linkId) => api.unlink(linkId),
      like: (cardId, g) => api.likeAsGuest(cardId, g.tag),
      vote: (g, pollId, choice) => roomHost.vote(`g:${g.tag}`, pollId, choice),
    },
  });
  const [qrMode, setQrMode] = useState<QrMode>(() => (guests.on ? 'guest' : 'class'));
  const joinUrl = qrMode === 'guest' && guests.url ? guests.url : classUrl;
  const openQr = (mode: QrMode) => {
    if (mode === 'guest' && (!guests.available || closed)) {
      api.say(closed ? 'Reopen the board to let guests in' : 'Guest mode needs the live-game server, which isn’t set up here');
      return;
    }
    setQrMode(mode);
    if (mode === 'guest') guests.setOn(true);
    setQrOpen(true);
  };
  const spotRef = useRef<((w?: number, h?: number) => { x: number; y: number }) | null>(null);
  const selectRef = useRef<((id: string) => void) | null>(null);

  // The projector shows what the class may see; the teacher's own screen always shows names.
  const names = presenting ? board.show_names : isTeacher || board.show_names;
  const canAdd = !closed && (isTeacher || !board.locked) && !presenting;
  const canEdit = useCallback((c: LiveCard) => !c.pending && (isTeacher || (c.mine && !board.locked && !closed)), [isTeacher, board.locked, closed]);
  // v2 (migration 18): resize / reshape, arrows. Guests (QR without an account) have the same freedoms.
  const canResize = useCallback((c: LiveCard) => bundle.v2 && !presenting && canEdit(c), [bundle.v2, presenting, canEdit]);
  const canLink = bundle.v2 && !closed && !presenting && (isTeacher || !board.locked);
  const [inviteOpen, setInviteOpen] = useState(() => !!guest);
  const canEditLink = useCallback((l: LiveLink) => !l.pending && (isTeacher || (l.mine && !board.locked && !closed)), [isTeacher, board.locked, closed]);
  const cards = useMemo(() => ordered(bundle.cards), [bundle.cards]);
  const openCard = cards.find((c) => c.id === openId) ?? null;
  const spot = board.spotlight && board.spotlight !== dismissedSpot ? (cards.find((c) => c.id === board.spotlight) ?? null) : null;

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !board.spotlight && setPresenting(false);
    const onFs = () => !document.fullscreenElement && setPresenting(false);
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, [presenting, board.spotlight]);

  const present = (on: boolean) => {
    setPresenting(on);
    try {
      if (on && !document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
      if (!on && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    } catch {
      /* fullscreen is optional */
    }
  };

  const startAdd = (opts?: { col?: number }) => setComposer({ mode: 'new', col: opts?.col });
  const submit = async ({ central, ...d }: CardDraft & { central?: boolean }): Promise<boolean> => {
    if (composer?.mode === 'edit') {
      const c = composer.card;
      // A guest's card keeps its author when the teacher edits it.
      const text = isTeacher && c.guest && c.guest_tag ? guestText(c.guest_tag, c.guest, d.text) : d.text;
      const patch: CardPatch = { text, color: d.color };
      const before = api.images[c.id]?.url ?? null;
      if ((d.image ?? null) !== before) patch.image = d.image ?? null;
      if (board.layout === 'columns' && d.col !== c.col) patch.col = d.col;
      if (bundle.v2 && central) Object.assign(patch, { shape: CENTRAL.shape, w: CENTRAL.w, h: CENTRAL.h });
      else if (bundle.v2 && d.shape && d.shape !== c.shape) {
        patch.shape = d.shape;
        // A note grows with its text again; a shape gets its own size unless it was resized.
        if (d.shape === 'note') patch.h = null;
        else if (c.h === null) Object.assign(patch, { w: SHAPES[d.shape].w, h: SHAPES[d.shape].h });
      }
      void api.patch(c.id, patch);
      return true;
    }
    const size = central ? { shape: CENTRAL.shape, w: CENTRAL.w, h: CENTRAL.h } : { shape: bundle.v2 ? d.shape : undefined, w: null, h: null };
    const box = cardBox({ shape: size.shape ?? 'note', w: size.w, h: size.h });
    const spotXY = board.layout === 'jam' ? (spotRef.current?.(box.w, box.h ?? 160) ?? { x: 700, y: 400 }) : { x: 0, y: 0 };
    void api.add({ ...d, ...size, col: board.layout === 'columns' ? (d.col ?? composer?.col ?? 0) : 0, ...spotXY });
    return true;
  };

  const lastStory = board.layout === 'story' ? (cards[cards.length - 1]?.text ?? board.prompt) : null;
  const viewProps = {
    bundle,
    images: api.images,
    names,
    isTeacher,
    canAdd,
    canEdit,
    onOpen: (c: LiveCard) => setOpenId(c.id),
    onLike: (c: LiveCard) => void api.like(c.id),
    onAdd: startAdd,
    big: presenting,
  };

  return (
    <div
      className="bg-bg text-label relative flex h-dvh flex-col overflow-hidden"
      style={{
        backgroundImage:
          'radial-gradient(circle at 12% 8%, color-mix(in srgb, var(--yellow) 14%, transparent), transparent 40%), radial-gradient(circle at 88% 92%, color-mix(in srgb, var(--pink) 12%, transparent), transparent 42%)',
      }}
    >
      <TopBar
        bundle={bundle}
        isTeacher={isTeacher}
        presenting={presenting}
        live={api.live}
        netDown={api.netDown}
        online={api.online}
        onPresent={present}
        onNames={() => void api.setBoard({ show_names: !board.show_names })}
        onLock={() => void api.setBoard({ locked: !board.locked })}
        onClose={(c) => void api.close(c)}
        onAccess={() => setAccessOpen(true)}
        onClear={() => setClearOpen(true)}
        onQr={openQr}
        guestsOn={guests.on}
        guestCount={guests.count}
        guest={guest}
        onInvite={() => setInviteOpen(true)}
        say={api.say}
        images={api.images}
      />

      {(board.prompt && board.layout !== 'story') || (!isTeacher && (board.locked || !board.show_names)) || closed ? (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 px-4 pt-3">
          {board.prompt && board.layout !== 'story' && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn('bg-card shadow-card font-rounded max-w-full rounded-full px-4 py-1.5 text-center font-semibold', presenting ? 'text-[26px]' : 'text-[15px] sm:text-[17px]')}
            >
              <AppIcon name="thinking" className="text-ink-purple mr-1.5" />{board.prompt}
            </motion.div>
          )}
          {closed && <Pill tone="var(--red)">Closed</Pill>}
          {!isTeacher && board.locked && <Pill tone="var(--orange)"><AppIcon name="lock" className="mr-1" />Locked</Pill>}
          {!isTeacher && !board.show_names && <Pill tone="var(--indigo)"><AppIcon name="mask" className="mr-1" />Anonymous</Pill>}
        </div>
      ) : null}

      {/* Columns and story leave a gutter on the right for the board tools (the jam canvas pans under them). */}
      <main className={cn('relative min-h-0 flex-1', board.layout !== 'jam' && 'pr-12 sm:pr-14')}>
        {board.layout === 'jam' && (
          <JamCanvas
            {...viewProps}
            moveLocal={api.moveLocal}
            commitMove={(cid, x, y) => void api.patch(cid, { x, y })}
            resizeLocal={api.resizeLocal}
            commitResize={(cid, w, h) => void api.patch(cid, { w, h })}
            dragging={api.dragging}
            spotRef={spotRef}
            selectRef={selectRef}
            canResize={canResize}
            canLink={canLink}
            canEditLink={canEditLink}
            onLink={(d) => void api.link(d)}
            onPatchLink={(lid, p) => void api.patchLink(lid, p)}
            onUnlink={(lid) => void api.unlink(lid)}
            say={api.say}
          />
        )}
        {board.layout === 'columns' && <ColumnsView {...viewProps} />}
        {board.layout === 'story' && <StoryView {...viewProps} onReorder={(c, position) => void api.patch(c.id, { position })} />}

        {cards.length === 0 && board.layout === 'jam' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
            <motion.div animate={{ rotate: [-6, 6, -6], y: [0, -6, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }} className="text-ink-orange">
              <AppIcon name="note" size={60} variant="toon" className="text-[#ffd84d]" />
            </motion.div>
            <p className="text-title-3">Be the first!</p>
            {canAdd && <p className="text-label-2 text-[15px]">Tap + to add an idea</p>}
          </div>
        )}
      </main>

      {canAdd && board.layout === 'jam' && (
        <motion.button
          type="button"
          aria-label="Add card"
          onClick={() => startAdd()}
          initial={{ scale: 0, rotate: -90 }}
          animate={{ scale: 1, rotate: 0 }}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', stiffness: 420, damping: 20 }}
          className="brand-gradient fixed right-5 bottom-[max(env(safe-area-inset-bottom),20px)] z-20 flex h-16 items-center gap-2 rounded-full px-5 text-white shadow-[0_14px_34px_-10px_rgb(47_107_255/0.75)] sm:right-8 sm:bottom-8"
        >
          <Plus size={30} strokeWidth={2.6} />
          <span className="hidden pr-1 text-[17px] font-bold sm:inline">Add</span>
        </motion.button>
      )}
      {canAdd && board.layout !== 'jam' && (
        <motion.button
          type="button"
          aria-label="Add card"
          onClick={() => startAdd(board.layout === 'columns' ? { col: 0 } : undefined)}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', stiffness: 420, damping: 20 }}
          className="brand-gradient fixed right-5 bottom-[max(env(safe-area-inset-bottom),20px)] z-20 flex h-16 w-16 items-center justify-center rounded-full text-white shadow-[0_14px_34px_-10px_rgb(47_107_255/0.75)] sm:right-8 sm:bottom-8"
        >
          <Plus size={30} strokeWidth={2.6} />
        </motion.button>
      )}

      <BoardTools
        presenting={presenting}
        extra={
          isTeacher ? (
            <ClassroomDock
              open={tools}
              toggle={(k) => setTools((t) => ({ ...t, [k]: !t[k] }))}
              presenting={presenting}
              live={{ poll: !!roomHost.poll?.open, timer: !!roomHost.room.timer?.running }}
            />
          ) : undefined
        }
      />
      {isTeacher && <ClassroomPanels host={roomHost} open={tools} setOpen={(k, v) => setTools((t) => ({ ...t, [k]: v }))} names={boardNames(bundle)} />}
      {!isTeacher && roomLink && <StudentRoom link={roomLink} me={guest?.name ?? myName} />}

      <Composer
        open={composer !== null}
        onClose={() => setComposer(null)}
        heading={composer?.mode === 'edit' ? 'Edit card' : board.layout === 'story' ? 'Continue the story' : 'New card'}
        initial={
          composer?.mode === 'edit'
            ? { text: composer.card.text, color: composer.card.color, image: api.images[composer.card.id]?.url ?? null, col: composer.card.col, shape: composer.card.shape }
            : { col: composer?.col ?? 0 }
        }
        shapes={bundle.v2}
        maxText={guest ? maxGuestTextFor(bundle) : maxTextFor(bundle)}
        layout={board.layout}
        columns={board.columns}
        storyBefore={composer?.mode === 'new' ? lastStory : null}
        onSubmit={submit}
      />

      <CardSheet
        card={openCard}
        index={openCard ? cards.indexOf(openCard) : -1}
        bundle={bundle}
        image={openCard ? api.images[openCard.id]?.url : undefined}
        names={names}
        isTeacher={isTeacher}
        canEdit={openCard ? canEdit(openCard) : false}
        canResize={!!openCard && board.layout === 'jam' && canResize(openCard)}
        onResize={(c) => {
          setOpenId(null);
          selectRef.current?.(c.id);
          api.say('Drag the corner ↘');
        }}
        onClose={() => setOpenId(null)}
        onLike={(c) => void api.like(c.id)}
        onEdit={(c) => {
          setOpenId(null);
          window.setTimeout(() => setComposer({ mode: 'edit', card: c }), 250);
        }}
        onDelete={(c) => {
          setOpenId(null);
          void api.remove(c.id);
        }}
        maxText={maxTextFor(bundle)}
        onCorrect={(c, text) => void api.patch(c.id, { text: c.guest && c.guest_tag ? guestText(c.guest_tag, c.guest, text) : text })}
        onSpotlight={(c) => {
          setOpenId(null);
          setDismissedSpot(null);
          void api.setBoard({ spotlight: c.id });
        }}
        onMoveCol={(c, col) => void api.patch(c.id, { col, position: Math.max(0, ...cards.map((x) => x.position)) + 1 })}
        onReorder={(c, position) => void api.patch(c.id, { position })}
        cards={cards}
      />

      <AnimatePresence>
        {spot && (
          <Spotlight
            key="spot"
            card={spot}
            index={cards.indexOf(spot)}
            total={cards.length}
            layout={board.layout}
            column={board.layout === 'columns' ? board.columns[spot.col] : undefined}
            image={api.images[spot.id]?.url}
            names={isTeacher && !presenting ? true : board.show_names}
            isTeacher={isTeacher}
            onLike={() => void api.like(spot.id)}
            onClose={() => (isTeacher ? void api.setBoard({ spotlight: null }) : setDismissedSpot(spot.id))}
            onStep={(dir) => {
              const i = cards.indexOf(spot);
              const next = cards[(i + dir + cards.length) % cards.length];
              if (next) void api.setBoard({ spotlight: next.id });
            }}
          />
        )}
      </AnimatePresence>

      {isTeacher && presenting && !closed && (
        <div className="bg-card shadow-float fixed bottom-4 left-4 z-[60] flex items-center gap-3 rounded-[22px] p-2.5 pr-4">
          {qrCorner ? (
            <>
              <JoinQr url={joinUrl} code={qrMode === 'guest' ? undefined : (myClass ?? undefined)} title={board.title} size={128} label="Show the QR full screen" />
              <div className="flex max-w-[160px] flex-col gap-1">
                <span className="text-[17px] leading-tight font-black">Scan to join</span>
                <span className="text-label-2 text-[13px] leading-snug">{qrMode === 'guest' ? 'Guests · no account needed' : 'Registered students'}</span>
                {qrMode !== 'guest' && myClass && <span className="font-mono text-[18px] font-black tracking-[0.12em]">{myClass}</span>}
                {guests.on && (
                  <button type="button" onClick={() => setQrMode(qrMode === 'guest' ? 'class' : 'guest')} className="text-ink-blue mt-0.5 self-start text-[12px] font-bold">
                    {qrMode === 'guest' ? 'Show the class QR' : 'Show the guest QR'}
                  </button>
                )}
                <button type="button" onClick={() => setQrCorner(false)} className="text-label-2 hover:text-label mt-1 self-start text-[12px] font-semibold underline">
                  Hide
                </button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setQrCorner(true)} className="flex items-center gap-1.5 text-[14px] font-bold" aria-label="Show the join QR">
              <QrCode size={20} /> QR
            </button>
          )}
        </div>
      )}

      {qrOpen && (
        <>
          <QrOverlay
            url={joinUrl}
            caption={isTeacher && qrMode === 'class' ? (myClass ?? undefined) : undefined}
            title={qrMode === 'guest' ? `${board.title} · Guests` : board.title}
            onClose={() => setQrOpen(false)}
          />
          {isTeacher && (
            <QrModeSwitch
              mode={qrMode}
              guestsOn={guests.on}
              guestCount={guests.count}
              ready={!!guests.url}
              onMode={(m) => {
                setQrMode(m);
                if (m === 'guest') guests.setOn(true);
              }}
              onGuestsOff={() => {
                guests.setOn(false);
                setQrMode('class');
                api.say('Guest access is off');
              }}
            />
          )}
        </>
      )}

      {guest && (
        <GuestInvite
          open={inviteOpen}
          name={guest.name}
          href={signUpPath(guest.boardId, guest.classCode)}
          onClose={() => setInviteOpen(false)}
        />
      )}

      {isTeacher && bundle.v2 && (
        <AccessSheet
          open={accessOpen}
          initial={board.members}
          onClose={() => setAccessOpen(false)}
          onSave={(members) => {
            setAccessOpen(false);
            void api.setBoard({ members });
            api.say(members ? `Privado · ${members.length}` : 'Toda la clase');
          }}
        />
      )}

      {isTeacher && (
        <ClearDialog
          open={clearOpen}
          cards={bundle.cards.filter((c) => !c.pending).length}
          links={bundle.links.filter((l) => !l.pending).length}
          onCancel={() => setClearOpen(false)}
          onSaveCopy={() => download(`${slug(board.title)}.csv`, boardToCSV(bundle, true), 'text/csv;charset=utf-8')}
          onConfirm={async () => {
            setOpenId(null);
            setComposer(null);
            const n = await api.clear();
            setClearOpen(false);
            if (n) {
              guests.resetPosts();
              api.say(`Board cleared · ${n} card${n === 1 ? '' : 's'}`);
            }
          }}
        />
      )}

      <AnimatePresence>
        {api.toast && (
          <motion.div
            key={api.toast}
            role="status"
            initial={{ opacity: 0, y: 20, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 20, x: '-50%' }}
            className="bg-label text-bg shadow-float fixed bottom-24 left-1/2 z-[130] max-w-[calc(100vw-32px)] rounded-full px-5 py-2.5 text-center text-[15px] font-semibold"
          >
            {api.toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className="rounded-full px-3 py-1 text-[13px] font-bold" style={{ background: `color-mix(in srgb, ${tone} 16%, var(--bg))`, color: `color-mix(in srgb, ${tone} 62%, var(--label))` }}>
      {children}
    </span>
  );
}

// --------------------------------------------------------------- top bar ----
function IconBtn({ label, onClick, active, tone = 'var(--blue)', children, wideLabel, disabled }: { label: string; onClick: () => void; active?: boolean; tone?: string; children: ReactNode; wideLabel?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn('flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-35', wideLabel ? 'w-10 lg:w-auto lg:px-3.5' : 'w-10', !active && 'hover:bg-fill-2 text-label')}
      style={active ? { background: `color-mix(in srgb, ${tone} 18%, transparent)`, color: `color-mix(in srgb, ${tone} 62%, var(--label))` } : undefined}
    >
      {children}
      {wideLabel && <span className="hidden lg:inline">{wideLabel}</span>}
    </button>
  );
}

function TopBar({
  bundle,
  isTeacher,
  presenting,
  live,
  netDown,
  online,
  onPresent,
  onNames,
  onLock,
  onClose,
  onAccess,
  onClear,
  onQr,
  guestsOn,
  guestCount,
  guest,
  onInvite,
  say,
  images,
}: {
  bundle: BoardBundle;
  isTeacher: boolean;
  presenting: boolean;
  live: boolean;
  netDown: boolean;
  online: number | null;
  onPresent: (on: boolean) => void;
  onNames: () => void;
  onLock: () => void;
  onClose: (closed: boolean) => void;
  onAccess: () => void;
  onClear: () => void;
  onQr: (mode: QrMode) => void;
  guestsOn: boolean;
  guestCount: number;
  guest?: GuestView;
  onInvite: () => void;
  say: (m: string) => void;
  images: Record<string, { url: string }>;
}) {
  const { board } = bundle;
  const L = LAYOUTS[board.layout];
  const [menu, setMenu] = useState(false);
  const people = online && online > 0 ? online : bundle.authors;
  const status = netDown ? { c: 'var(--red)', t: 'Offline' } : live ? { c: 'var(--green)', t: 'Live' } : { c: 'var(--orange)', t: 'Updating' };

  return (
    <header className="material-strong hairline-b relative z-30 flex h-[60px] shrink-0 items-center gap-1.5 px-2 sm:gap-2 sm:px-4">
      {presenting ? (
        <button type="button" onClick={() => onPresent(false)} className="hover:bg-fill-2 flex h-10 items-center gap-1 rounded-full pr-3 pl-2 text-[15px] font-semibold">
          <X size={20} /> Exit
        </button>
      ) : guest ? null : (
        <Link to="/boards" aria-label="Back to boards" className="text-ink-blue hover:bg-fill-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
          <ChevronLeft size={26} strokeWidth={2.4} />
        </Link>
      )}
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] text-[19px]"
        style={{ background: `color-mix(in srgb, ${L.color} 22%, transparent)` }}
        title={L.label}
        aria-label={L.label}
      >
        <UiIcon e={L.emoji} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <h1 className={cn('truncate leading-tight font-bold', presenting ? 'text-[22px]' : 'text-[16px] sm:text-[17px]')}>{board.title}</h1>
          {board.member_count !== null && (
            <button type="button" onClick={onAccess} disabled={!isTeacher || presenting || !bundle.v2} title="Who can join?" className="hidden shrink-0 rounded-full transition-transform active:scale-95 sm:inline-flex">
              <PrivateBadge count={board.member_count} />
            </button>
          )}
        </div>
        <div className="text-label-2 flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap sm:text-[13px]">
          <span className="relative flex h-2 w-2 shrink-0">
            {live && !netDown && <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ background: status.c }} />}
            <span className="relative h-2 w-2 rounded-full" style={{ background: status.c }} />
          </span>
          <span className="hidden sm:inline">{status.t} ·</span>
          <span className="inline-flex items-center gap-1 tabular-nums"><AppIcon name="note" />{bundle.cards.length}</span>
          <span className="inline-flex items-center gap-1 tabular-nums">· <AppIcon name="team" />{people}</span>
          {isTeacher && guestsOn && (
            <span className="inline-flex items-center gap-1 font-semibold tabular-nums" style={{ color: 'color-mix(in srgb, var(--teal) 70%, var(--label))' }} title="Guests connected (no account)">
              · <UserPlus size={13} strokeWidth={2.6} />{guestCount}
            </span>
          )}
          {board.member_count !== null && (
            <button type="button" onClick={onAccess} disabled={!isTeacher || presenting || !bundle.v2} aria-label={`Privado · ${board.member_count}`} className="ml-0.5 sm:hidden">
              <PrivateBadge count={board.member_count} short className="py-0 text-[11px]" />
            </button>
          )}
        </div>
      </div>

      {guest && <GuestBadge name={guest.name} onClick={onInvite} />}

      {isTeacher && (
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <IconBtn label={board.show_names ? 'Hide names' : 'Show names'} onClick={onNames} active={!board.show_names} tone="var(--indigo)" wideLabel={board.show_names ? 'Names' : 'Anonymous'}>
            {board.show_names ? <Eye size={20} /> : <EyeOff size={20} />}
          </IconBtn>
          <IconBtn label="QR for registered students" onClick={() => onQr('class')} wideLabel="Registered">
            <QrCode size={20} />
          </IconBtn>
          <IconBtn label="QR for guests (no account)" onClick={() => onQr('guest')} active={guestsOn} tone="var(--teal)" wideLabel="Guests">
            <span className="relative flex">
              <QrCode size={20} />
              <span className="bg-card absolute -right-1.5 -bottom-1 flex h-[13px] w-[13px] items-center justify-center rounded-full">
                <UserPlus size={10} strokeWidth={3} />
              </span>
            </span>
          </IconBtn>
          {!board.closed_at && (
            <IconBtn label="Clear the board (delete every card)" onClick={onClear} disabled={bundle.cards.length === 0} wideLabel="Clear">
              <Eraser size={19} />
            </IconBtn>
          )}
          {!presenting && (
            <>
              <IconBtn label={board.locked ? 'Unlock' : 'Lock'} onClick={onLock} active={board.locked} tone="var(--orange)" wideLabel={board.locked ? 'Locked' : 'Open'}>
                {board.locked ? <Lock size={19} /> : <LockOpen size={19} />}
              </IconBtn>
              <IconBtn label="Project" onClick={() => onPresent(true)} wideLabel="Project">
                <MonitorPlay size={20} />
              </IconBtn>
              <div className="relative">
                <IconBtn label="More options" onClick={() => setMenu((m) => !m)} active={menu}>
                  <Ellipsis size={20} />
                </IconBtn>
                <AnimatePresence>
                  {menu && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} aria-hidden />
                      <motion.div
                        role="menu"
                        initial={{ opacity: 0, scale: 0.92, y: -6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.16 }}
                        className="bg-elevated shadow-float absolute top-12 right-0 z-50 w-60 origin-top-right overflow-hidden rounded-[16px] py-1.5"
                      >
                        {bundle.v2 ? (
                          <MenuItem
                            icon={<UserRound size={18} />}
                            onClick={() => {
                              setMenu(false);
                              onAccess();
                            }}
                          >
                            <span className="flex-1">Who can join</span>
                            <span className="text-label-2 text-[13px]">{board.member_count === null ? 'All' : <><AppIcon name="lock" className="mr-0.5" />{board.member_count}</>}</span>
                          </MenuItem>
                        ) : (
                          <div className="text-label-2 px-4 py-2 text-[12px] leading-snug">
                            <AppIcon name="sparkles" className="mr-1" />Formas, flechas y muros privados: ejecuta <code className="bg-fill rounded px-1">18_live_boards_v2.sql</code>
                          </div>
                        )}
                        <div className="bg-separator mx-3 my-1 h-px" />
                        <MenuItem
                          icon={<Copy size={18} />}
                          onClick={() => {
                            setMenu(false);
                            void navigator.clipboard?.writeText(boardToText(bundle, true)).then(
                              () => say('Text copied'),
                              () => say('Could not copy'),
                            );
                          }}
                        >
                          Copy as text
                        </MenuItem>
                        <MenuItem
                          icon={<Download size={18} />}
                          onClick={() => {
                            setMenu(false);
                            download(`${slug(board.title)}.csv`, boardToCSV(bundle, true), 'text/csv;charset=utf-8');
                          }}
                        >
                          Download CSV
                        </MenuItem>
                        <MenuItem
                          icon={<Printer size={18} />}
                          onClick={() => {
                            setMenu(false);
                            printBoard(bundle, images);
                          }}
                        >
                          Print
                        </MenuItem>
                        <div className="bg-separator mx-3 my-1 h-px" />
                        {board.closed_at ? (
                          <MenuItem
                            icon={<RotateCcw size={18} />}
                            onClick={() => {
                              setMenu(false);
                              onClose(false);
                            }}
                          >
                            Reopen board
                          </MenuItem>
                        ) : (
                          <MenuItem
                            icon={<Archive size={18} />}
                            danger
                            onClick={() => {
                              setMenu(false);
                              onClose(true);
                            }}
                          >
                            Close board
                          </MenuItem>
                        )}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </>
          )}
        </div>
      )}
    </header>
  );
}

// ------------------------------------------------------------ clear all ----
/** "Clear the board?" — an alert before every card (and arrow) goes, for everyone. */
function ClearDialog({
  open,
  cards,
  links,
  onCancel,
  onConfirm,
  onSaveCopy,
}: {
  open: boolean;
  cards: number;
  links: number;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
  onSaveCopy: () => void;
}) {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) setBusy(false);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, busy, onCancel]);

  const what = `${cards} card${cards === 1 ? '' : 's'}${links ? ` and ${links} arrow${links === 1 ? '' : 's'}` : ''}`;
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="clear"
          className="fixed inset-0 z-[140] flex items-center justify-center p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div className="absolute inset-0 bg-black/35 backdrop-blur-[3px]" onClick={() => !busy && onCancel()} aria-hidden />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="clear-title"
            aria-describedby="clear-desc"
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className="bg-elevated shadow-float relative w-full max-w-[340px] overflow-hidden rounded-[24px] text-center"
          >
            <div className="flex flex-col items-center gap-2 px-6 pt-6 pb-5">
              <span
                className="mb-1 flex h-14 w-14 items-center justify-center rounded-full"
                style={{ background: 'color-mix(in srgb, var(--red) 14%, transparent)', color: 'color-mix(in srgb, var(--red) 78%, var(--label))' }}
              >
                <Eraser size={26} strokeWidth={2.2} />
              </span>
              <h2 id="clear-title" className="text-[19px] leading-tight font-bold">
                Clear the board?
              </h2>
              <p id="clear-desc" className="text-label-2 text-[15px] leading-snug">
                <span className="text-label font-semibold">{what}</span> will be deleted for everyone, on the projector and on every phone. The title, prompt and
                settings stay. This can’t be undone.
              </p>
              <button type="button" onClick={onSaveCopy} disabled={busy} className="text-ink-blue mt-1 inline-flex items-center gap-1.5 text-[14px] font-semibold disabled:opacity-40">
                <Download size={15} strokeWidth={2.4} /> Save a copy first (CSV)
              </button>
            </div>
            <div className="hairline-t grid grid-cols-2">
              <button
                type="button"
                autoFocus
                onClick={onCancel}
                disabled={busy}
                className="hover:bg-fill-2 h-[52px] text-[17px] font-medium transition-colors disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setBusy(true);
                  void onConfirm().finally(() => setBusy(false));
                }}
                disabled={busy}
                className="text-ink-red hover:bg-fill-2 flex h-[52px] items-center justify-center gap-2 border-l border-[var(--separator)] text-[17px] font-bold transition-colors"
              >
                {busy ? (
                  <>
                    <Spinner className="h-4 w-4" /> Clearing…
                  </>
                ) : (
                  'Clear all'
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function MenuItem({ icon, children, onClick, danger }: { icon: ReactNode; children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={cn('hover:bg-fill-2 flex h-11 w-full items-center gap-3 px-4 text-left text-[15px] font-medium', danger ? 'text-ink-red' : 'text-label')}>
      {icon}
      {children}
    </button>
  );
}

// ---------------------------------------------------------- card details ----
function CardSheet({
  card,
  index,
  bundle,
  image,
  names,
  isTeacher,
  canEdit,
  canResize,
  cards,
  onClose,
  onLike,
  onResize,
  onEdit,
  onDelete,
  onSpotlight,
  onMoveCol,
  onReorder,
  maxText,
  onCorrect,
}: {
  card: LiveCard | null;
  index: number;
  bundle: BoardBundle;
  image?: string;
  names: boolean;
  isTeacher: boolean;
  canEdit: boolean;
  canResize: boolean;
  cards: LiveCard[];
  onClose: () => void;
  onLike: (c: LiveCard) => void;
  onResize: (c: LiveCard) => void;
  onEdit: (c: LiveCard) => void;
  onDelete: (c: LiveCard) => void;
  onSpotlight: (c: LiveCard) => void;
  onMoveCol: (c: LiveCard, col: number) => void;
  onReorder: (c: LiveCard, position: number) => void;
  maxText: number;
  onCorrect: (c: LiveCard, text: string) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const last = useRef<LiveCard | null>(null);
  if (card) last.current = card;
  const c = card ?? last.current;
  useEffect(() => {
    setConfirm(false);
    setCorrecting(false);
  }, [card?.id]);
  const { board } = bundle;
  const title = board.layout === 'story' ? `Parte ${index + 1}` : board.layout === 'columns' && c ? (board.columns[c.col] ?? 'Card') : 'Card';
  const who = c ? authorLabel(c, names) : null;

  return (
    <Sheet open={!!card} onClose={onClose} title={title}>
      {c && (
        <div className="flex flex-col gap-5 p-4 sm:p-6">
          <div className="mx-auto w-full max-w-[460px]" style={{ rotate: '-0.8deg' }}>
            <StickyCard card={c} image={image} names={names} tape className="min-h-[160px] p-5" />
          </div>
          <div className="text-label-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[14px]">
            {who && <span className="text-label inline-flex items-center gap-1 font-semibold"><AppIcon name="pencil" />{who}</span>}
            {!who && !names && <span className="inline-flex items-center gap-1"><AppIcon name="mask" />Anonymous</span>}
            <span>{new Date(c.created_at).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          {correcting && isTeacher ? (
            <CorrectPanel
              text={c.text}
              max={maxText - (c.guest ? GUEST_MARK_MAX : 0)}
              onCancel={() => setCorrecting(false)}
              onSave={(t) => {
                onCorrect(c, t);
                setCorrecting(false);
              }}
            />
          ) : (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <LikeButton card={c} onLike={() => onLike(c)} big />
            <ListenButton text={c.text} active={!!card} />
            {isTeacher && (
              <Button variant="gray" onClick={() => setCorrecting(true)}>
                <SpellCheck size={18} /> Correct
              </Button>
            )}
            {canEdit && (
              <Button variant="gray" onClick={() => onEdit(c)}>
                <Pencil size={18} /> Edit
              </Button>
            )}
            {canResize && (
              <Button variant="gray" onClick={() => onResize(c)}>
                <MoveDiagonal2 size={18} /> Size
              </Button>
            )}
            {isTeacher && (
              <Button variant="tinted" onClick={() => onSpotlight(c)}>
                <Focus size={18} /> Project
              </Button>
            )}
            {canEdit &&
              (confirm ? (
                <Button variant="destructive" onClick={() => onDelete(c)}>
                  <Trash2 size={18} /> Sure?
                </Button>
              ) : (
                <Button variant="destructive" onClick={() => setConfirm(true)} aria-label="Delete">
                  <Trash2 size={18} /> Delete
                </Button>
              ))}
          </div>
          )}
          {canEdit && board.layout === 'columns' && board.columns.length > 1 && (
            <div className="flex flex-col items-center gap-2">
              <span className="text-label-2 text-[13px] font-semibold">Mover a</span>
              <div className="flex flex-wrap justify-center gap-2">
                {board.columns.map((name, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={i === c.col}
                    onClick={() => onMoveCol(c, i)}
                    className={cn('h-9 rounded-full px-4 text-[14px] font-semibold', i === c.col ? 'bg-label text-bg' : 'bg-fill text-label hover:bg-fill-2')}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {isTeacher && board.layout === 'story' && cards.length > 1 && (
            <div className="flex justify-center gap-2">
              <Button variant="gray" size="sm" disabled={index <= 0} onClick={() => onReorder(c, between(cards[index - 2]?.position, cards[index - 1]!.position))}>
                <ArrowLeft size={16} className="rotate-90" /> Before
              </Button>
              <Button variant="gray" size="sm" disabled={index >= cards.length - 1} onClick={() => onReorder(c, between(cards[index + 1]!.position, cards[index + 2]?.position))}>
                <ArrowRight size={16} className="rotate-90" /> Later
              </Button>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

// ------------------------------------------------------------- spotlight ----
function Spotlight({
  card,
  index,
  total,
  layout,
  column,
  image,
  names,
  isTeacher,
  onLike,
  onClose,
  onStep,
}: {
  card: LiveCard;
  index: number;
  total: number;
  layout: BoardBundle['board']['layout'];
  column?: string;
  image?: string;
  names: boolean;
  isTeacher: boolean;
  onLike: () => void;
  onClose: () => void;
  onStep: (dir: 1 | -1) => void;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (isTeacher && e.key === 'ArrowRight') onStep(1);
      if (isTeacher && e.key === 'ArrowLeft') onStep(-1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [isTeacher, onClose, onStep]);
  const label = layout === 'story' ? `Parte ${index + 1}` : column;
  return (
    <motion.div
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center p-4 sm:p-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label="Focused card"
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={onClose} aria-hidden />
      <div className="relative flex w-full max-w-[880px] flex-col items-center gap-5">
        {label && <span className="rounded-full bg-white/15 px-4 py-1.5 text-[15px] font-bold text-white">{label}</span>}
        <AnimatePresence mode="popLayout">
          <motion.div
            key={card.id}
            initial={{ opacity: 0, scale: 0.6, rotate: -8, y: 40 }}
            animate={{ opacity: 1, scale: 1, rotate: -1.2, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, rotate: 6 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            className="w-full"
          >
            <StickyCard card={card} image={image} names={names} onLike={onLike} big tape className="max-h-[72dvh] min-h-[38dvh] overflow-y-auto" />
          </motion.div>
        </AnimatePresence>
        <div className="flex items-center gap-2">
          {isTeacher && total > 1 && (
            <button type="button" aria-label="Previous" onClick={() => onStep(-1)} className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
              <ArrowLeft size={22} />
            </button>
          )}
          <ListenButton key={card.id} text={card.text} tone="spot" />
          <button type="button" onClick={onClose} className="flex h-12 items-center gap-2 rounded-full bg-white px-5 text-[16px] font-bold text-black">
            <X size={20} /> {isTeacher ? 'Remove focus' : 'Close'}
          </button>
          {isTeacher && total > 1 && (
            <button type="button" aria-label="Next" onClick={() => onStep(1)} className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
              <ArrowRight size={22} />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ----------------------------------------------------------- full states ----
function FatalState({ kind, message, next }: { kind: string; message: string; next?: string }) {
  const map: Record<string, { icon: ReactNode; title: string; tone: string }> = {
    offline: { icon: <WifiOff size={34} />, title: 'You need a connection', tone: 'var(--orange)' },
    network: { icon: <WifiOff size={34} />, title: 'Offline', tone: 'var(--orange)' },
    missing: { icon: <Database size={34} />, title: 'The board needs to be enabled', tone: 'var(--purple)' },
    closed: { icon: <Archive size={34} />, title: 'Board closed', tone: 'var(--red)' },
    not_found: { icon: <AppIcon name="search" size={34} />, title: 'We couldn’t find this board', tone: 'var(--blue)' },
    denied: { icon: <LogIn size={34} />, title: 'Sign in', tone: 'var(--blue)' },
  };
  const m = map[kind] ?? { icon: <AppIcon name="meh" size={34} />, title: 'Something went wrong', tone: 'var(--red)' };
  return (
    <div className="bg-bg text-label relative flex h-dvh items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-card shadow-card flex w-full max-w-[420px] flex-col items-center gap-3 rounded-[28px] p-8 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-[24px]" style={{ background: `color-mix(in srgb, ${m.tone} 16%, transparent)`, color: `color-mix(in srgb, ${m.tone} 62%, var(--label))` }}>
          {m.icon}
        </span>
        <h1 className="text-title-2">{m.title}</h1>
        <p className="text-label-2 text-[15px]">
          {kind === 'missing' ? (
            <>
              Ejecuta <code className="bg-fill rounded px-1.5 py-0.5 text-[13px]">supabase/migrations/16_live_boards.sql</code> en Supabase → SQL Editor.
            </>
          ) : (
            message || BOARDS_MISSING_MSG
          )}
        </p>
        <div className="mt-2 flex gap-2">
          {kind === 'denied' ? (
            <ButtonLink to={next ? `/profile?next=${encodeURIComponent(next)}` : '/profile'}>Sign in</ButtonLink>
          ) : (
            <ButtonLink to="/boards" variant="gray">
              <ChevronLeft size={18} /> Boards
            </ButtonLink>
          )}
        </div>
      </motion.div>
    </div>
  );
}

/** A student scanned the QR of a board from a class they have not joined yet. */
function JoinClassState({ code }: { code: string }) {
  const joinClass = useAuth((s) => s.joinClass);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="bg-bg text-label relative flex h-dvh items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-card shadow-card flex w-full max-w-[420px] flex-col items-center gap-3 rounded-[28px] p-8 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-[24px] text-ink-green" style={{ background: 'color-mix(in srgb, var(--green) 16%, transparent)' }}>
          <AppIcon name="school" size={40} />
        </span>
        <h1 className="text-title-2">Join the class</h1>
        <p className="text-label-2 text-[15px]">
          Este muro es de la clase <span className="text-label font-mono font-bold tracking-widest">{code}</span>. Únete para entrar.
        </p>
        {err && <p className="text-ink-red text-[14px] font-semibold">{err}</p>}
        <div className="mt-2 flex gap-2">
          <ButtonLink to="/boards" variant="gray">
            <ChevronLeft size={18} /> Boards
          </ButtonLink>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              const e = await joinClass(code);
              if (e) {
                setBusy(false);
                setErr(e);
              } else window.location.replace(window.location.pathname);
            }}
          >
            {busy ? <Spinner className="h-5 w-5" /> : 'Join and enter'}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

/** What the board QR opens: the board itself, plus the class code so newcomers can join the class. */
function boardJoinUrl(id: string, classCode: string | null) {
  return `${location.origin}/board/${id}${classCode ? `?c=${encodeURIComponent(classCode)}` : ''}`;
}

// ---------------------------------------------------------------- export ----
function slug(s: string) {
  return (
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'muro'
  );
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

/** A clean printable sheet (names follow the board's switch: printouts go to the class). */
function printBoard(bundle: BoardBundle, images: Record<string, { url: string }>) {
  const { board } = bundle;
  const names = board.show_names;
  const rows = exportRows(bundle, names);
  const list = board.layout === 'columns' ? [...ordered(bundle.cards)].sort((a, b) => a.col - b.col || a.position - b.position) : ordered(bundle.cards);
  let group = '';
  const body = list
    .map((c, i) => {
      const r = rows[i]!;
      const head = board.layout === 'columns' && r.group !== group ? `<h2>${esc((group = r.group))}</h2>` : '';
      const img = images[c.id]?.url && /^data:image\/(png|jpeg|webp);base64,/.test(images[c.id]!.url) ? `<img src="${images[c.id]!.url}" alt="">` : '';
      return `${head}<div class="card" style="background:${COLOR_STYLE[c.color].paper}">${board.layout === 'story' ? `<b class="part">${esc(r.group)}</b>` : ''}${img}<p>${cardHtml(c.text)}</p><small>${esc(r.author)}${c.likes ? ` · ❤ ${c.likes}` : ''}</small></div>`;
    })
    .join('');
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(board.title)}</title><style>
  body{font-family:-apple-system,system-ui,Segoe UI,Roboto,sans-serif;margin:28px;color:#1f1f24}
  h1{margin:0 0 4px;font-size:26px} .prompt{margin:0 0 18px;color:#555;font-size:16px;font-style:italic}
  h2{column-span:all;font-size:18px;margin:18px 0 8px;border-bottom:2px solid #ddd;padding-bottom:4px}
  .wrap{columns:${board.layout === 'story' ? 1 : 3} 220px;column-gap:14px}
  .card{break-inside:avoid;border-radius:8px;padding:12px 14px;margin:0 0 12px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .card p{margin:0;font-size:15px;line-height:1.4;white-space:pre-wrap} .card small{display:block;margin-top:6px;color:#666;font-size:12px}
  .card img{width:100%;border-radius:4px;background:#fff;margin-bottom:6px} .part{display:block;font-size:11px;text-transform:uppercase;color:#777;margin-bottom:4px}
  </style></head><body><h1>${esc(board.title)}</h1>${board.prompt ? `<p class="prompt">${esc(board.prompt)}</p>` : ''}<div class="wrap">${body || '<p>(sin tarjetas)</p>'}</div></body></html>`;
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(html);
  w.document.close();
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    try {
      w.focus();
      w.print();
    } catch {
      /* the window was closed */
    }
  };
  w.onload = go;
  window.setTimeout(go, 600);
}
