import type { ItepBank, ItepTask } from '@/content/itep';
import { ErrorIdPlayer, FillBlankPlayer, ListeningSetPlayer, ReadingPlayer, ShortTalksPlayer, SpeakingPlayer, WritingPlayer, type ItepRun } from './players';

/** One practice set of any part; also used by the full test. */
export function ItepPlayer({ id, items, run }: { id: ItepTask['id']; items: unknown[]; run: ItepRun }) {
  const first = <K extends keyof ItepBank>() => items[0] as ItepBank[K][number];
  switch (id) {
    case 'fill-blank':
      return <FillBlankPlayer items={items as ItepBank['fill-blank']} run={run} />;
    case 'error-id':
      return <ErrorIdPlayer items={items as ItepBank['error-id']} run={run} />;
    case 'short-talks':
      return <ShortTalksPlayer items={items as ItepBank['short-talks']} run={run} />;
    case 'conversation':
      return <ListeningSetPlayer data={first<'conversation'>()} run={run} kind="conversation" />;
    case 'lecture':
      return <ListeningSetPlayer data={first<'lecture'>()} run={run} kind="lecture" />;
    case 'reading-1':
    case 'reading-2':
      return <ReadingPlayer data={first<'reading-1'>()} run={run} />;
    case 'writing-1':
      return <WritingPlayer data={first<'writing-1'>()} task={1} run={run} />;
    case 'writing-2':
      return <WritingPlayer data={first<'writing-2'>()} task={2} run={run} />;
    case 'speaking-1':
      return <SpeakingPlayer data={first<'speaking-1'>()} part={1} run={run} />;
    case 'speaking-2':
      return <SpeakingPlayer data={first<'speaking-2'>()} part={2} run={run} />;
  }
}
