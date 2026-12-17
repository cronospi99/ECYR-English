import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useClient } from '@/components/ui/LiveKit';
import { BoardError, type BoardPatch, type CardDraft, type CardPatch, type LinkDraft, type LinkPatch } from '@/lib/boards';
import { GuestClient } from './guestHost';
import type { LiveBoardApi } from './useLiveBoard';

/**
 * A guest's board (QR without an account): the same shape as useLiveBoard, so BoardPage draws it,
 * but everything goes through the live-game relay to the teacher's open board.
 * Guests can post, move, edit and delete their own cards; likes, arrows and sizes need an account.
 */
export function useGuestBoard(code: string, name: string | null) {
  const [client, setClient] = useState<GuestClient | null>(null);
  useEffect(() => {
    if (!code || !name) return;
    const c = new GuestClient(code, name);
    setClient(c);
    return () => {
      c.close();
      setClient(null);
    };
  }, [code, name]);
  useClient(client);

  const [toast, setToast] = useState<string | null>(null);
  const say = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 3200);
  }, []);
  const dragging = useRef<string | null>(null);
  /** Local positions while a move is on its way (so the card does not jump back). */
  const [moves, setMoves] = useState<Record<string, { x: number; y: number }>>({});

  const snap = client?.snap ?? null;
  const bundle = useMemo(() => {
    if (!snap) return null;
    if (!Object.keys(moves).length) return snap.bundle;
    return { ...snap.bundle, cards: snap.bundle.cards.map((c) => (moves[c.id] ? { ...c, ...moves[c.id] } : c)) };
  }, [snap, moves]);

  // Forget a local move once the teacher's board shows the card there.
  useEffect(() => {
    if (!snap) return;
    setMoves((m) => {
      const next = { ...m };
      let changed = false;
      for (const [id, xy] of Object.entries(m)) {
        const c = snap.bundle.cards.find((x) => x.id === id);
        if (!c || (Math.abs(c.x - xy.x) < 2 && Math.abs(c.y - xy.y) < 2)) {
          if (dragging.current === id) continue;
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : m;
    });
  }, [snap]);

  const status = client?.status ?? 'joining';
  const fatal =
    status === 'off'
      ? new BoardError('closed', 'The teacher turned off guest access.')
      : status === 'full'
        ? new BoardError('other', 'This board has too many guests right now.')
        : null;

  const noAccount = useCallback(() => say('Create a free account to do this'), [say]);

  const add = useCallback(
    async (d: CardDraft) => {
      if (!client) return undefined;
      const r = await client.add(d);
      if (!r.ok) say(r.msg ?? 'Could not post.');
      return r.id;
    },
    [client, say],
  );
  const patch = useCallback(
    async (cardId: string, p: CardPatch) => {
      if (!client) return undefined;
      if ('x' in p && 'y' in p && p.x !== undefined && p.y !== undefined) setMoves((m) => ({ ...m, [cardId]: { x: p.x!, y: p.y! } }));
      const r = await client.edit(cardId, p);
      if (!r.ok) {
        say(r.msg ?? 'Could not save.');
        setMoves((m) => {
          const { [cardId]: _gone, ...rest } = m;
          return rest;
        });
      }
      return undefined;
    },
    [client, say],
  );
  const remove = useCallback(
    async (cardId: string) => {
      if (!client) return undefined;
      const r = await client.remove(cardId);
      if (!r.ok) say(r.msg ?? 'Could not delete.');
      return undefined;
    },
    [client, say],
  );
  const moveLocal = useCallback((cardId: string, x: number, y: number) => setMoves((m) => ({ ...m, [cardId]: { x, y } })), []);
  const nothing = useCallback(async () => {
    noAccount();
    return undefined;
  }, [noAccount]);

  const api: LiveBoardApi = {
    bundle,
    fatal,
    loading: !bundle && !fatal,
    netDown: client ? client.net !== 'open' || status === 'waiting' : false,
    toast,
    say,
    live: client?.net === 'open' && status === 'on',
    online: snap ? snap.guests : null,
    images: client?.images ?? {},
    dragging,
    refetch: async () => {},
    add,
    patch,
    moveLocal,
    resizeLocal: () => {},
    remove,
    link: nothing as (d: LinkDraft) => Promise<string | undefined>,
    patchLink: nothing as (id: string, p: LinkPatch) => Promise<undefined>,
    unlink: nothing as (id: string) => Promise<undefined>,
    like: nothing as (id: string) => Promise<undefined>,
    setBoard: nothing as (p: BoardPatch) => Promise<undefined>,
    close: nothing as (closed: boolean) => Promise<undefined>,
  };
  return { api, status, classCode: snap?.classCode ?? null, net: client?.net ?? 'connecting' };
}
