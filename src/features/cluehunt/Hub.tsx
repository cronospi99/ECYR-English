import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { extrasOf, loadPack } from '@/lib/clueHunt/packs';
import type { HuntPack } from '@/lib/clueHunt/types';
import { B, Backdrop, useAppReady, useHuntFonts } from './ui';
import { AnswerKeyButton } from './AnswerKey';
import { HeroMark, Shell, useFr } from './themes';

/* Teacher hub: how it works, start on the big screen, answer key. */
export default function HuntHub() {
  const { pack: slug0 = '' } = useParams();
  const [pk, setPk] = useState<HuntPack | null | undefined>(undefined);
  useEffect(() => { let on = true; void loadPack(slug0).then((p) => on && setPk(p)); return () => { on = false; }; }, [slug0]);
  return <Shell pack={pk} className="scroll"><HubInner /></Shell>;
}
function HubInner() {
  const fr = useFr();
  useHuntFonts(); useAppReady();
  const { pack: slug = '' } = useParams();
  const [pack, setPack] = useState<HuntPack | null | undefined>(undefined);
  useEffect(() => { let on = true; void loadPack(slug).then((p) => on && setPack(p)); return () => { on = false; }; }, [slug]);
  if (pack === null) return <><Backdrop /><div className="ch-wait" style={{ position: 'relative', paddingTop: '30vh' }}><B stack en="Hunt not found" fr="Chasse introuvable" /></div></>;
  if (!pack) return <Backdrop />;
  const ex = extrasOf(slug);
  return (
    <>
      <Backdrop />
      <main className="ch-page" style={{ maxWidth: 760 }}>
        <div className="ch-top"><Link to="/events" className="ch-btn alt sm" aria-label={fr ? 'Back to events · Retour aux événements' : 'Back to events'}><ArrowLeft size={18} /><B en="Events" fr="Événements" /></Link></div>
        <div className="ch-hero" style={{ paddingTop: 8 }}>
          <HeroMark />
          <h1 className="ch-gold">{pack.title.en} · {pack.level}</h1>
          {pack.title.fr && fr && <h2>{pack.title.fr}</h2>}
          <p style={{ margin: '6px 0 0' }}><b className="ch-lvl">{pack.level}</b></p>
        </div>
        <div className="ch-panel" style={{ display: 'grid', gap: 14 }}>
          <div className="ch-h" style={{ fontSize: 22 }}><B en="How it works" fr="Comment ça marche" /></div>
          <ol style={{ margin: 0, paddingLeft: 24, display: 'grid', gap: 6, fontSize: 18 }}>
            <li><B en="Students scan the QR in teams." fr="Les élèves scannent le QR en équipes." /></li>
            <li><B en="Each round shows a clue on the big screen; answers are in the story." fr="Chaque manche affiche un indice sur le grand écran ; les réponses sont dans l’histoire." /></li>
            <li><B en="Press Next round when everyone is done." fr="Appuyez sur Manche suivante quand tout le monde a fini." /></li>
          </ol>
          <Link to={`/hunt/${slug}/host`} className="ch-btn" style={{ minHeight: 64, fontSize: 22 }}><B en="Start on the big screen" fr="Démarrer sur grand écran" /></Link>
          <AnswerKeyButton pack={pack} />
        </div>
        {ex.bingo && <p style={{ textAlign: 'center', marginTop: 16 }}><Link className="ch-link" to={`/hunt/${slug}/bingo`}><B en={ex.bingo.title.en} fr={ex.bingo.title.fr} /> →</Link></p>}
      </main>
    </>
  );
}

/* The Bingo (a standalone HTML game) full screen; its back button returns to the hub. */
export function HuntBingo() {
  const { pack: slug = '' } = useParams();
  const nav = useNavigate();
  const ex = extrasOf(slug);
  useAppReady();
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { source?: string; type?: string } | null;
      if (e.origin !== location.origin || d?.source !== 'ecyr-game' || d.type !== 'exit') return;
      if (document.fullscreenElement) void document.exitFullscreen();
      nav(`/hunt/${slug}`);
    };
    addEventListener('message', onMsg);
    document.title = `${ex.bingo?.title.en ?? 'Bingo'} · ECYR English`;
    return () => { removeEventListener('message', onMsg); document.title = 'ECYR English'; };
  }, [nav, slug, ex.bingo]);
  if (!ex.bingo) return null;
  return <div className="fixed inset-0 bg-black"><iframe src={ex.bingo.src} title={ex.bingo.title.en} allow="autoplay; fullscreen" className="h-full w-full border-0" /></div>;
}
