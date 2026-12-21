import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useClient } from '@/components/ui/LiveKit';
import { BoardError, type BoardPatch, type CardDraft, type CardPatch, type LinkDraft, type LinkPatch, type LiveCard } from '@/lib/boards';
import { GuestClient } from './guestHost';
import type { LiveBoardApi } from './useLiveBoard';

/**
 * A guest's board (QR without an account): the same shape as useLiveBoard, so BoardPage draws it,
 * but everything goes through the live-game relay to the teacher's open board.
 * Guests have the same freedoms as registered students: they post (text or drawings), move,
 * resize, reshape, edit and delete their own cards, draw their own arrows and like cards.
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
  /** Local sizes while a resize is on its way. */
  const [sizes, setSizes] = useState<Record<string, { w: number; h: number }>>({});
  /** Likes tapped here until the teacher's board answers. */
  const [likes, setLikes] = useState<Record<string, boolean>>({});

  const snap = client?.snap ?? null;
  const bundle = useMemo(() => {
    if (!snap) return null;
    if (!Object.keys(moves).length && !Object.keys(sizes).length && !Object.keys(likes).length) return snap.bundle;
    return {
      ...snap.bundle,
      cards: snap.bundle.cards.map((c) => {
        let n = c;
        if (moves[c.id]) n = { ...n, ...moves[c.id] };
        if (sizes[c.id]) n = { ...n, ...sizes[c.id] };
        const l = likes[c.id];
        if (l !== undefined && l !== c.liked) n = { ...n, liked: l, likes: Math.max(0, c.likes + (l ? 1 : -1)) };
        return n;
      }),
    };
  }, [snap, moves, sizes, likes]);

  // Forget a local move / size once the teacher's board shows the card that way; likes on each new board.
  useEffect(() => {
    if (!snap) return;
    const settle = <T extends Record<string, number>>(m: Record<string, T>, same: (c: LiveCard, v: T) => boolean) => {
      const next = { ...m };
      let changed = false;
      for (const [id, v] of Object.entries(m)) {
        const c = snap.bundle.cards.find((x) => x.id === id);
        if (!c || same(c, v)) {
          if (dragging.current === id) continue;
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : m;
    };
    setMoves((m) => settle(m, (c, xy) => Math.abs(c.x - xy.x) < 2 && Math.abs(c.y - xy.y) < 2));
    setSizes((m) => settle(m, (c, wh) => Math.abs((c.w ?? 0) - wh.w) < 2 && Math.abs((c.h ?? 0) - wh.h) < 2));
    setLikes((m) => {
      const next = { ...m };
      let changed = false;
      for (const [id, l] of Object.entries(m)) {
        const c = snap.bundle.cards.find((x) => x.id === id);
        if (!c || c.liked === l) {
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
      if (typeof p.w === 'number' && typeof p.h === 'number') setSizes((m) => ({ ...m, [cardId]: { w: p.w as number, h: p.h as number } }));
      const r = await client.edit(cardId, p);
      if (!r.ok) {
        say(r.msg ?? 'Could not save.');
        setMoves((m) => {
          const { [cardId]: _gone, ...rest } = m;
          return rest;
        });
        setSizes((m) => {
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
  const resizeLocal = useCallback((cardId: string, w: number, h: number) => setSizes((m) => ({ ...m, [cardId]: { w, h } })), []);
  const like = useCallback(
    async (cardId: string) => {
      if (!client) return undefined;
      const c = bundle?.cards.find((x) => x.id === cardId);
      if (!c) return undefined;
      setLikes((m) => ({ ...m, [cardId]: !c.liked }));
      const r = await client.like(cardId);
      if (!r.ok) {
        say(r.msg ?? 'Could not like.');
        setLikes((m) => {
          const { [cardId]: _gone, ...rest } = m;
          return rest;
        });
      }
      return undefined;
    },
    [client, bundle, say],
  );
  const link = useCallback(
    async (d: LinkDraft) => {
      if (!client) return undefined;
      const r = await client.link(d);
      if (!r.ok) say(r.msg ?? 'Could not draw the arrow.');
      return r.id;
    },
    [client, say],
  );
  const patchLink = useCallback(
    async (linkId: string, p: LinkPatch) => {
      if (!client) return undefined;
      const r = await client.patchLink(linkId, p);
      if (!r.ok) say(r.msg ?? 'Could not save.');
      return undefined;
    },
    [client, say],
  );
  const unlink = useCallback(
    async (linkId: string) => {
      if (!client) return undefined;
      const r = await client.unlink(linkId);
      if (!r.ok) say(r.msg ?? 'Could not delete.');
      return undefined;
    },
    [client, say],
  );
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
    resizeLocal,
    remove,
    link,
    patchLink,
    unlink,
    like,
    likeAsGuest: nothing as (id: string, tag: string) => Promise<undefined>,
    setBoard: nothing as (p: BoardPatch) => Promise<undefined>,
    close: nothing as (closed: boolean) => Promise<undefined>,
    // Only the teacher clears the board.
    clear: async () => 0,
  };
  const vote = useCallback((pollId: string, choice: number) => client?.vote(pollId, choice), [client]);
  const room = { state: client?.room ?? null, vote, voter: client ? `g:${client.tag}` : null };
  return { api, status, classCode: snap?.classCode ?? null, net: client?.net ?? 'connecting', room };
}
