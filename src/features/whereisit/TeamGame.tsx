/* "Where Is It?" by teams (QR): big-screen host page + the phone view. Pure rules live in team.ts. */
import { useRef, useState } from 'react';
import { Page } from '@/components/ui/Page';
import { cn } from '@/lib/cn';
import { relayConfigured } from '@/lib/relay';
import { TeacherGate, NoRelay, Seg, TeamHostShell, useLive, useTeamHost, type PhoneCtx } from '../teamplay/ui';
import type { Pub, TeamResult } from '../teamplay/live';
import { DATA, sceneOf, wordOf, type SceneDef } from './engine';
import { SceneView, useWidth, type DrawObject } from './Scene';
import { DEFAULT_WII, WII_LEVELS, phrase, tipFor, validAnswers, wiiGame, type WiiAns, type WiiQ, type WiiSet } from './team';
import { AppIcon } from '@/components/icons';

const PULSE = `@keyframes wii-pulse{0%,100%{transform:scale(1);filter:drop-shadow(0 0 0 #ffd23f)}50%{transform:scale(1.18);filter:drop-shadow(0 0 10px #ffb800)}}.wii-pulse{animation:wii-pulse .9s ease-in-out infinite}`;
export const WII_SLUG = 'where-is-it';

/** The round's scene with the hidden object highlighted (pulsing while the round runs). */
function RoundScene({ q, pulse }: { q: WiiQ; pulse: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useWidth(ref);
  const sc = sceneOf(q.scene)!;
  const def = sc.objects.find((o) => o.id === q.object)!;
  const obj: DrawObject = { def, x: q.x, y: q.y, z: q.z, pulse, hint: { rel: q.intended.rel, anchors: [q.intended.anchor] } };
  return (
    // On the projector the whole scene fits the screen height (scenes are 16:10).
    <div className="mx-auto" style={{ maxWidth: 'max(320px, calc((100dvh - 280px) * 1.6))' }}>
      <style>{PULSE}</style>
      <SceneView ref={ref} scene={sc} objects={[obj]} width={width} />
    </div>
  );
}
const objWord = (q: WiiQ) => sceneOf(q.scene)?.objects.find((o) => o.id === q.object)?.word ?? q.object;
const ansPhrase = (q: WiiQ, a: WiiAns) => phrase(sceneOf(q.scene)!, a);

/* ------------------------------------------------------------------ host */
export default function WhereIsItLive() {
  return <TeacherGate joinSlug={WII_SLUG}><Inner /></TeacherGate>;
}

function Inner() {
  const host = useTeamHost(wiiGame, DEFAULT_WII);
  useLive(host); // the settings below are read from host.set
  if (!relayConfigured()) return <Page title="Where Is It?" subtitle="Jugar por equipos (QR)" wide><NoRelay back="/games/where-is-it" /></Page>;
  if (!host) return <Page title="Where Is It?" wide><div /></Page>;
  const set = host.set;
  const upd = (c: Partial<WiiSet>) => host.configure({ ...set, ...c });
  return (
    <TeamHostShell
      host={host} title="Where Is It?" slug={WII_SLUG} back="/games/where-is-it"
      settings={(
        <div className="grid gap-4" data-testid="wii-settings">
          <Seg label="Escena" testId="scene" value={set.scene} onChange={(v) => upd({ scene: v })} options={[{ v: 'random', t: 'Todas' }, ...DATA.scenes.map((s) => ({ v: s.id, t: s.title }))]} />
          <Seg label="Nivel" testId="lvl" value={set.level} onChange={(v) => upd({ level: v })} options={WII_LEVELS.map((l) => ({ v: l as string, t: l }))} />
          <Seg label="Rondas" testId="rounds" value={set.rounds} onChange={(v) => upd({ rounds: v })} options={[4, 6, 8, 10, 12].map((n) => ({ v: n, t: String(n) }))} />
          <p className="text-[13px] font-semibold opacity-70">Un objeto queda resaltado en la escena. Cada equipo construye «It’s ___ the ___» en su móvil (45 s, un intento). Puntos: 100 / 70 / 50 / 30 por orden de llegada entre los correctos.</p>
        </div>
      )}
      question={(pub) => {
        const q = pub.q as WiiQ;
        return (
          <div className="space-y-3" data-testid="wii-host-round">
            <p className="text-[26px] font-black text-[#10204a]">Where is the <span className="rounded-lg bg-[#ffd23f] px-2" data-testid="wii-host-word">{objWord(q)}</span>?</p>
            <RoundScene q={q} pulse />
          </div>
        );
      }}
      reveal={(pub) => <Reveal pub={pub} />}
      answer={(r, pub) => ansPhrase(pub.q as WiiQ, r.ans as WiiAns)}
    />
  );
}

function Reveal({ pub }: { pub: Pub }) {
  const q = pub.q as WiiQ;
  const valid = (pub.rev as { valid: WiiAns[] } | null)?.valid ?? validAnswers(q);
  const shown = valid.slice(0, 8);
  const tips = new Map<string, string[]>();
  for (const r of pub.res as TeamResult[]) {
    if (!r.ans || r.ok) continue;
    const tip = tipFor(valid, (r.ans as WiiAns).rel);
    if (tip) tips.set(tip, [...(tips.get(tip) ?? []), r.name]);
  }
  return (
    <div className="space-y-3" data-testid="wii-host-reveal">
      <RoundScene q={q} pulse={false} />
      <section className="rounded-card bg-white p-4 shadow-card">
        <h2 className="mb-1 text-[17px] font-black text-[#10204a]">Respuestas correctas</h2>
        <ul className="flex flex-wrap gap-2" data-testid="wii-valid">
          {shown.map((a, i) => <li key={`${a.rel}|${a.anchor}`} className={cn('rounded-xl px-3 py-1 text-[18px] font-extrabold', i === 0 ? 'bg-[#2fd27a] text-[#062a15]' : 'bg-[#d8f8e4] text-[#0a5a2c]')}>{ansPhrase(q, a)}</li>)}
          {valid.length > shown.length && <li className="px-2 py-1 text-[15px] font-bold opacity-60">+{valid.length - shown.length} más</li>}
        </ul>
        {[...tips].map(([tip, who]) => <p key={tip} className="mt-3 rounded-xl bg-[#fff6d6] px-3 py-2 text-[15px] font-semibold text-[#5a4300]" data-testid="wii-tip"><AppIcon name="bulb" /> <b>{who.join(', ')}:</b> {tip}</p>)}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ phone */
export function WiiPhone({ client, pub }: PhoneCtx<WiiAns>) {
  const q = pub.q as WiiQ;
  const sc = sceneOf(q.scene) as SceneDef;
  const [rel, setRel] = useState('');
  const [anchor, setAnchor] = useState('');
  const running = pub.phase === 'round';
  const sent = client.answered;
  const mine = pub.res.find((r) => r.peer === client.peer);
  const shownAns = (client.sentRound === pub.round ? client.sentAns : null) ?? (mine?.ans as WiiAns | null);
  const full = rel && anchor ? phrase(sc, { rel, anchor }) : `It's ${rel || '___'} the ${anchor ? wordOf(sc, anchor) : '___'}.`;
  const valid = (pub.rev as { valid: WiiAns[] } | null)?.valid;
  return (
    <div className="grid gap-3" data-testid="wii-phone">
      <p className="text-[20px] font-black">Where is the <span className="rounded-md bg-[#ffd23f] px-1.5">{objWord(q)}</span>?</p>
      <RoundScene q={q} pulse={running} />
      {running && !sent && (
        <form className="grid gap-2.5 rounded-2xl bg-white p-3 shadow-card" onSubmit={(e) => { e.preventDefault(); if (rel && anchor) client.submit({ rel, anchor }); }}>
          <label className="grid gap-1 text-[14px] font-black">It's…
            <select data-testid="wii-rel" value={rel} onChange={(e) => setRel(e.target.value)} className="h-12 rounded-xl border-2 border-black/15 bg-white px-2 text-[18px] font-bold">
              <option value="">choose…</option>
              {q.rels.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-[14px] font-black">the…
            <select data-testid="wii-anchor" value={anchor} onChange={(e) => setAnchor(e.target.value)} className="h-12 rounded-xl border-2 border-black/15 bg-white px-2 text-[18px] font-bold">
              <option value="">choose…</option>
              {sc.anchors.map((a) => <option key={a.id} value={a.id}>{a.word}</option>)}
            </select>
          </label>
          <p data-testid="wii-phrase" className="rounded-xl bg-[#10204a] px-3 py-2.5 text-center text-[20px] font-extrabold text-white">{full}</p>
          <button type="submit" data-testid="wii-send" disabled={!rel || !anchor} className="h-14 rounded-2xl bg-[#2fd27a] text-[20px] font-black text-[#062a15] shadow-[0_4px_0_#16924d] disabled:opacity-40">Send</button>
        </form>
      )}
      {running && sent && (
        <div data-testid="wii-sent" className="rounded-2xl bg-white p-4 text-center shadow-card">
          <p className="text-[18px] font-black">Sent! Waiting for the other teams…</p>
          {shownAns && <p className="mt-1 text-[20px] font-extrabold text-[#2f7df0]">{ansPhrase(q, shownAns)}</p>}
        </div>
      )}
      {!running && (
        <div className="rounded-2xl bg-white p-3 shadow-card">
          {shownAns && <p className="mb-2 text-[15px] font-bold opacity-80">You said: <b>{ansPhrase(q, shownAns)}</b></p>}
          {valid && <><p className="text-[14px] font-black">Right answer:</p><p data-testid="wii-right" className="text-[20px] font-extrabold text-[#0a5a2c]">{ansPhrase(q, valid[0]!)}</p></>}
        </div>
      )}
    </div>
  );
}
