import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { loadPracticeText, unitKey, type PracticeIndex, type PracticeItem, type PracticeKind, type PracticeText } from '@/content/practiceIndex';
import { textTag } from './UnitTag';
import { Reader } from './ReadingLibrary';
import { TrackPlayer } from './ListeningLibrary';

/** Loads one text and shows it in its reader or player. */
export function OpenText({ kind, item, units, onBack, backLabel }: { kind: PracticeKind; item: PracticeItem; units: PracticeIndex['units']; onBack: () => void; backLabel: string }) {
  const { data, loading, error } = useAsync(() => loadPracticeText(kind, item), [kind, item.id]);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.scrollIntoView({ block: 'start' });
  }, [item.id]);
  const ready = data && data.text.id === item.id;
  return (
    <div ref={top} className="scroll-mt-20 lg:scroll-mt-4">
      {!ready ? (
        <>
          <Button variant="plain" onClick={onBack}>
            <ArrowLeft size={16} /> {backLabel}
          </Button>
          {error && !loading ? (
            <p role="alert" className="text-label-2 mt-4">
              This text didn’t load. Check your internet connection and try again.
            </p>
          ) : (
            <PageLoader />
          )}
        </>
      ) : kind === 'reading' ? (
        <Reader key={item.id} r={data.text as PracticeText['reading']} tag={textTag(item, units[unitKey(item)], data.tag.ev)} onBack={onBack} backLabel={backLabel} />
      ) : (
        <TrackPlayer key={item.id} t={data.text as PracticeText['listening']} tag={textTag(item, units[unitKey(item)], data.tag.ev)} onBack={onBack} backLabel={backLabel} />
      )}
    </div>
  );
}
