/* The animated tutorial of Impostor's classic mode (classic/ClassicGame.tsx): join, secret card, the
   impostor, one word each, discussion, the vote the teacher counts, the hatch and the scores. */
import { useMemo } from 'react';
import { At, Hand, PhoneFrame, appear, bump, clamp01, easeInOut, easeOut, lerp, pop, ramp, typed } from '@/features/tutorials/kit';
import { qrDataUrl } from '../game/qr';
import { BLACK, BODY, Bubble, Button, C, Confetti, Head, Icon, K, Kicker, MONO, PEOPLE, Rays, Tag, Toon, hazard, plate } from './art';
import { ImpostorTutorial, sceneOf, type PartProps } from './Player';
import { CAUGHT, ESCAPED, GUESS, classicSteps } from './script';

const [ANA, LEO, MIA, SAM, ZOE, MAX] = PEOPLE as [typeof PEOPLE[number], typeof PEOPLE[number], typeof PEOPLE[number], typeof PEOPLE[number], typeof PEOPLE[number], typeof PEOPLE[number]];
const WORD = 'PIZZA', DECOY = 'SOUP', HINT = 'Something you eat';
const CODE = 'K7MPQ';

function Join({ c, wide, W, k }: PartProps) {
  const qr = useMemo(() => qrDataUrl(`${location.origin}/impostor/join/${CODE}`, K, C.ink), []);
  const scr = wide ? { x: 70, y: 150, w: 920, h: 500 } : { x: 24, y: 118, w: 672, h: 420 };
  const who = [ANA, LEO, MIA, SAM, ZOE, MAX];
  const walk = (i: number) => c.p('join', 0.08 + i * 0.07, 0.34 + i * 0.07);
  const none = c.b('join', 2, 0, 0.3);
  const name = typed(MIA.name, c.b('join', 1, 0.05, 0.55)), press = c.b('join', 1, 0.6, 1), inside = press > 0.5;
  return (
    <>
      <Head n={1} text="Scan to join" k={k} wide={wide} W={W} />
      <At x={scr.x} y={scr.y} w={scr.w} h={scr.h}>
        <div style={{ ...plate, width: '100%', height: '100%', position: 'relative', ...appear(k, { y: 40 }) }}>
          <div className="absolute flex items-center" style={{ left: 30, right: 30, top: 28, gap: wide ? 46 : 28 }}>
            <img src={qr} alt="" style={{ width: wide ? 320 : 250, border: `6px solid ${K}`, borderRadius: 12, imageRendering: 'pixelated', ...pop(c.p('join', 0.03, 0.14)) }} />
            <div>
              <Kicker size={wide ? 28 : 24}>Room code</Kicker>
              <div style={{ font: `400 ${wide ? 108 : 66}px/1.15 ${BLACK}`, letterSpacing: '.08em', color: C.yellow, textShadow: `5px 5px 0 ${K}` }}>{CODE}</div>
              <div style={{ font: `800 ${wide ? 34 : 28}px ${BODY}` }}>{who.filter((_, i) => walk(i) > 0.9).length} players</div>
            </div>
          </div>
          <div className="absolute flex justify-center" style={{ left: 16, right: 16, bottom: 24 }}>
            <div className="flex items-center gap-4 text-center" style={{ padding: '12px 22px', border: `4px solid ${K}`, borderRadius: 14, background: C.orange, color: K, font: `800 ${wide ? 34 : 27}px/1.2 ${BODY}`, ...pop(none) }}>
              <Icon name="projector" size={44} />No phones? The screen deals the cards.
            </div>
          </div>
        </div>
      </At>
      {who.map((p, i) => {
        const w = walk(i), x = wide ? 145 + i * 154 : 65 + i * 118, y = wide ? 830 : 700;
        return (
          <div key={p.name}>
            <Toon x={lerp(x - 70, x, easeOut(w))} y={y} w={wide ? 118 : 96} look={p.look} t={c.t} seed={p.name} moving={w > 0 && w < 1} o={clamp01(w * 3)} happy={w >= 1} />
            <Tag x={x} y={y + 10} text={p.name} o={clamp01((w - 0.8) * 5)} size={wide ? 26 : 25} />
          </div>
        );
      })}
      {wide ? (
        <At x={1090} y={150} w={400} h={720}>
          <div style={appear(c.p('join', 0.05, 0.16), { x: 90 })}>
            <PhoneFrame w={400} h={720} bg="#22282c">
              <div className="flex h-full flex-col items-center justify-center gap-6 text-center" style={{ padding: 26 }}>
                <svg viewBox="-50 -124 100 132" width={150} height={198} />
                <div style={{ font: `400 36px/1.15 ${BLACK}`, textTransform: 'uppercase' }}>{inside ? 'You\'re in!' : "What's your name?"}</div>
                <div style={{ width: '100%', padding: '12px', border: `4px solid ${K}`, borderRadius: 8, background: C.well, font: `800 38px ${BODY}`, minHeight: 76 }}>{name}</div>
                {inside ? <Kicker bg={C.green} size={24}>Wait for your card</Kicker> : <Button press={press} size={32}>▶ Join</Button>}
              </div>
            </PhoneFrame>
          </div>
        </At>
      ) : (
        <At x={60} y={770} w={600} h={200}>
          <div className="flex items-center justify-center gap-4" style={{ ...plate, height: '100%', ...appear(c.p('join', 0.05, 0.16), { y: 60 }) }}>
            <Icon name="phone" size={64} color={C.yellow} />
            <div style={{ width: 240, padding: '8px 12px', border: `4px solid ${K}`, borderRadius: 8, background: C.well, font: `800 38px ${BODY}`, minHeight: 72, boxSizing: 'border-box' }}>{name}</div>
            {inside ? <Kicker bg={C.green} size={28}>In!</Kicker> : <Button press={press} size={32}>▶ Join</Button>}
          </div>
        </At>
      )}
      {wide && <Toon x={1290} y={420} w={130} look={MIA.look} t={c.t} seed="Mia" o={c.p('join', 0.1, 0.16)} happy={inside} />}
      {press > 0 && press < 0.6 && <Hand {...(wide ? { x: 1300, y: 712 } : { x: 590, y: 885 })} press={press} color={C.yellow} />}
    </>
  );
}

function CardFace({ word, label, hint, bad, size }: { word: string; label: string; hint?: string; bad?: boolean; size: number }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 text-center" style={{ border: `5px solid ${K}`, borderRadius: 16, background: bad ? C.rust : C.plate, boxShadow: `0 10px 0 ${K}`, overflow: 'hidden', position: 'relative' }}>
      <span className="absolute inset-x-0 top-0" style={{ height: 18, background: hazard(14, bad ? C.orange : C.yellow) }} />
      <Kicker bg={bad ? C.orange : C.yellow} size={28}>{label}</Kicker>
      <div style={{ font: `400 ${size}px/1.05 ${BLACK}`, textShadow: `5px 5px 0 ${K}` }}>{word}</div>
      {hint && <div style={{ font: `600 28px ${BODY}` }}>{hint}</div>}
    </div>
  );
}
function Sealed() {
  return (
    <div className="flex h-full w-full items-center justify-center" style={{ border: `5px solid ${K}`, borderRadius: 16, background: 'repeating-linear-gradient(45deg,#3b4349 0 22px,#2b3236 22px 44px)', boxShadow: `0 10px 0 ${K}` }}>
      <Kicker bg={C.well} size={30} style={{ color: C.yellow }}>Hold to see</Kicker>
    </div>
  );
}

function Card({ c, wide, W, k }: PartProps) {
  const card = wide ? { x: 100, y: 180, w: 700, h: 460 } : { x: 40, y: 120, w: 640, h: 390 };
  const hold = c.b('card', 0, 0.25, 0.55), flip = c.b('card', 0, 0.45, 0.8);
  const open = flip > 0.5, sx = Math.max(0.03, Math.abs(Math.cos(flip * Math.PI)));
  const hx = card.x + card.w * 0.72, hy = card.y + card.h * 0.74, go = easeOut(c.b('card', 0, 0, 0.35));
  const secret = c.b('card', 2, 0, 0.35);
  const who = [ANA, MIA, SAM, ZOE];
  return (
    <>
      <Head n={2} text="Your secret card" k={k} wide={wide} W={W} />
      <At x={card.x} y={card.y} w={card.w} h={card.h}>
        <div style={{ width: '100%', height: '100%', ...appear(k, { y: 50 }) }}>
          <div style={{ width: '100%', height: '100%', transform: `scaleX(${sx})` }}>{open ? <CardFace word={WORD} label="Everyone's word" size={wide ? 150 : 140} /> : <Sealed />}</div>
        </div>
      </At>
      <At x={wide ? card.x : 40} y={wide ? 690 : 535} w={wide ? card.w : 640}>
        <div className="flex justify-center" style={pop(secret)}>
          <div className="flex items-center gap-4" style={{ ...plate, background: C.orange, color: K, padding: '14px 28px', font: `400 ${wide ? 42 : 36}px ${BLACK}`, textTransform: 'uppercase' }}><Icon name="lock" size={48} />Keep it secret!</div>
        </div>
      </At>
      {who.map((p, i) => {
        const x = wide ? (i % 2 ? 1380 : 1060) : 100 + i * 173, y = wide ? (i < 2 ? 415 : 835) : 920, w = wide ? 150 : 122;
        const got = c.b('card', 1, i * 0.15, 0.3 + i * 0.15);
        return (
          <div key={p.name}>
            <Toon x={x} y={y} w={w} look={p.look} t={c.t} seed={p.name} o={c.p('card', 0.02 + i * 0.02, 0.1 + i * 0.02)} happy={got > 0.5} />
            <Tag x={x} y={y + 10} text={p.name} size={26} o={c.p('card', 0.06, 0.12)} />
            <Bubble x={x} y={y - w * 1.24 + 6} w={wide ? 220 : 160} k={got} size={wide ? 40 : 34}>{WORD}</Bubble>
          </div>
        );
      })}
      {hold > 0 && <Hand x={lerp(hx + 220, hx, go)} y={lerp(hy + 200, hy, go)} o={1 - c.b('card', 1, 0.3, 0.6)} press={hold < 1 ? hold : 0} color={C.yellow} size={110} />}
    </>
  );
}

function Impostor({ c, wide, W, k }: PartProps) {
  const others = [ANA, MIA, SAM, ZOE];
  const turn = c.b('impostor', 0, 0.3, 0.6), red = turn > 0.3;
  const opt = (i: number) => c.b('impostor', 2, i * 0.4, 0.3 + i * 0.4);
  const leo = wide ? { x: 800, y: 560, w: 200 } : { x: 360, y: 695, w: 170 };
  return (
    <>
      <Head n={3} text="The impostor" k={k} wide={wide} W={W} color={C.orange} />
      <Rays x={leo.x} y={leo.y - leo.w * 0.6} r={wide ? 330 : 280} t={c.t} o={turn} color={C.red} />
      {others.map((p, i) => {
        const x = wide ? [180, 450, 1150, 1420][i]! : 90 + i * 180, y = wide ? 560 : 290, w = wide ? 150 : 105;
        const tag = c.p('impostor', 0.02 + i * 0.02, 0.1 + i * 0.02);
        return (
          <div key={p.name}>
            <Toon x={x} y={y} w={w} look={p.look} t={c.t} seed={p.name} o={k} dir={x < leo.x ? 1 : -1} happy={!red} />
            {wide
              ? <><Bubble x={x} y={y - w * 1.24 + 6} w={200} k={tag} size={38}>{WORD}</Bubble><Tag x={x} y={y + 10} text={p.name} size={28} /></>
              : <Tag x={x} y={y + 8} text={WORD} size={28} o={tag} bg={C.ink} color={K} />}
          </div>
        );
      })}
      <Toon x={leo.x} y={leo.y} w={leo.w} look={LEO.look} t={c.t} seed="Leo" o={k} scared={red} s={1 + 0.08 * bump(turn)} />
      <Bubble x={leo.x} y={leo.y - leo.w * 1.24 + 4} w={150} k={c.b('impostor', 1, 0, 0.3)} size={wide ? 70 : 52} bg={C.red} color={C.ink}>?</Bubble>
      <At x={wide ? 500 : 20} y={wide ? 575 : 708} w={wide ? 600 : 680}>
        <div className="flex justify-center" style={pop(turn)}><Kicker bg={C.orange} size={wide ? 30 : 28}>Leo is the impostor</Kicker></div>
      </At>
      {[{ a: 'A similar word', b: DECOY }, { a: 'or a hint', b: HINT }].map((o, i) => (
        <At key={o.a} x={wide ? 230 + i * 580 : 60} y={wide ? 680 : 772 + i * 116} w={wide ? 560 : 600} h={wide ? 170 : 104}>
          <div className={wide ? 'flex flex-col items-center justify-center gap-1' : 'flex items-center justify-center gap-5'} style={{ ...plate, height: '100%', ...appear(opt(i), { y: 60 }) }}>
            <span style={{ font: `700 ${wide ? 28 : 24}px ${MONO}`, textTransform: 'uppercase', color: C.yellow }}>{o.a}</span>
            <span style={{ font: `400 ${i ? (wide ? 40 : 28) : wide ? 66 : 46}px/1.1 ${BLACK}` }}>{o.b}</span>
          </div>
        </At>
      ))}
    </>
  );
}

function Clue({ c, wide, W, k }: PartProps) {
  const seats = [
    { p: ANA, say: 'cheese', at: c.b('clue', 0, 0.25, 0.5) },
    { p: MIA, say: 'Italy', at: c.b('clue', 0, 0.6, 0.85) },
    { p: SAM, say: 'round', at: c.b('clue', 1, 0.1, 0.35) },
    { p: LEO, say: 'um… hot?', at: c.b('clue', 2, 0.35, 0.65) },
  ];
  const now = seats.reduce((n, s, i) => (s.at > 0 ? i : n), 0);
  const no = c.b('clue', 1, 0, 0.3), secs = Math.max(0, 90 - Math.floor(c.p('clue') * 24));
  return (
    <>
      <Head n={4} text="One word each" k={k} wide={wide} W={W} />
      {seats.map(({ p, say, at }, i) => {
        const x = wide ? 220 + i * 386 : i % 2 ? 530 : 190, y = wide ? 640 : i < 2 ? 420 : 750, w = wide ? 185 : 140, on = i === now && at > 0;
        const imp = i === 3;
        return (
          <div key={p.name}>
            <Toon x={x} y={y} w={w} look={p.look} t={c.t} seed={p.name} o={k} scared={imp && c.b('clue', 2, 0, 0.2) > 0} happy={on && !imp} s={on ? 1.08 : 1} />
            <Tag x={x} y={y + 8} text={`${i + 1} · ${p.name}`} size={28} bg={on ? C.yellow : C.well} color={on ? K : C.ink} />
            <Bubble x={x} y={y - w * 1.24 + 6} w={wide ? 280 : 250} k={at} size={wide ? 44 : 38} bg={imp ? C.orange : C.ink}>{say}</Bubble>
          </div>
        );
      })}
      <At x={wide ? 380 : 30} y={wide ? 726 : 850} w={wide ? 300 : 260} h={wide ? 140 : 118}>
        <div className="flex items-center justify-center" style={{ ...plate, height: '100%', font: `400 ${wide ? 80 : 68}px ${BLACK}`, color: C.yellow, ...appear(c.p('clue', 0.03, 0.12), { y: 50 }) }}>{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</div>
      </At>
      <At x={wide ? 720 : 310} y={wide ? 726 : 850} w={wide ? 500 : 380} h={wide ? 140 : 118}>
        <div className="flex flex-col items-center justify-center" style={{ ...plate, height: '100%', background: C.rust, ...pop(no) }}>
          <div style={{ font: `700 ${wide ? 30 : 26}px ${MONO}`, textTransform: 'uppercase' }}>Don't say</div>
          <div style={{ position: 'relative', font: `400 ${wide ? 62 : 52}px/1.1 ${BLACK}` }}>
            {WORD}
            <span style={{ position: 'absolute', left: -10, top: '46%', height: 7, borderRadius: 4, width: `calc(${100 * c.b('clue', 1, 0.3, 0.55)}% + 20px)`, background: C.red, boxShadow: `0 0 0 2px ${K}` }} />
          </div>
        </div>
      </At>
    </>
  );
}

function Discuss({ c, wide, W, k }: PartProps) {
  const talk = [
    { p: MIA, say: 'Why did you say “hot”?', at: c.b('discuss', 0, 0.35, 0.6) },
    { p: ANA, say: "I think it's Leo, because he said “hot”.", at: c.b('discuss', 1, 0, 0.25) },
    { p: LEO, say: "I'm not sure… it could be anyone.", at: c.b('discuss', 1, 0.7, 0.95) },
  ];
  const secs = 120 - Math.floor(c.p('discuss') * 30);
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  return (
    <>
      <Head n={5} text="Talk!" k={k} wide={wide} W={W} />
      <At x={wide ? 650 : 210} y={wide ? 135 : 872} w={300} h={wide ? 130 : 110}>
        <div className="flex items-center justify-center" style={{ ...plate, height: '100%', font: `400 ${wide ? 78 : 64}px ${BLACK}`, color: C.yellow, ...appear(k, { y: -30 }) }}>{time}</div>
      </At>
      {talk.map(({ p, say, at }, i) => {
        const scared = p === LEO;
        if (wide) {
          const x = [290, 800, 1310][i]!;
          return (
            <div key={p.name}>
              <Toon x={x} y={800} w={190} look={p.look} t={c.t} seed={p.name} o={k} dir={i === 2 ? -1 : 1} scared={scared && talk[1]!.at > 0.5} happy={at > 0 && !scared} />
              <Tag x={x} y={810} text={p.name} size={30} />
              <Bubble x={x} y={800 - 190 * 1.24 + 4} w={460} k={at} size={46} bg={scared ? C.orange : C.ink}>{say}</Bubble>
            </div>
          );
        }
        const y = 130 + i * 245, left = i !== 1;
        return (
          <div key={p.name}>
            <Toon x={left ? 92 : 628} y={y + 170} w={130} look={p.look} t={c.t} seed={p.name} o={k} dir={left ? 1 : -1} scared={scared && talk[1]!.at > 0.5} />
            <Tag x={left ? 92 : 628} y={y + 178} text={p.name} size={26} />
            <At x={left ? 180 : 20} y={y + 20} w={520} h={170}>
              <div className="flex h-full items-center">
                <div style={{ width: '100%', border: `4px solid ${K}`, borderRadius: 24, background: scared ? C.orange : C.ink, color: K, padding: '18px 22px', font: `800 38px/1.22 ${BODY}`, textAlign: 'center', textWrap: 'balance', transformOrigin: left ? '0 60%' : '100% 60%', ...pop(at, 0.3) }}>{say}</div>
              </div>
            </At>
          </div>
        );
      })}
    </>
  );
}

/** When each vote lands, and on whom. */
const VOTES = [{ who: 1, at: [0, 0.55] }, { who: 0, at: [0, 0.75] }, { who: 1, at: [1, 0.2] }, { who: 1, at: [1, 0.55] }] as const;
function Vote({ c, wide, W, k }: PartProps) {
  const who = [ANA, LEO, MIA, SAM];
  const place = (i: number) => (wide ? { x: 70 + i * 372, y: 180, w: 344, h: 500 } : { x: 20 + (i % 2) * 350, y: 120 + Math.floor(i / 2) * 380, w: 330, h: 355 });
  const fall = VOTES.map((v) => c.b('vote', v.at[0], v.at[1] - 0.3, v.at[1]));
  const count = (i: number) => VOTES.filter((v, n) => v.who === i && fall[n]! >= 1).length;
  const closed = c.b('vote', 1, 0.75, 1);
  return (
    <>
      <Head n={6} text="Vote!" k={k} wide={wide} W={W} />
      {who.map((p, i) => {
        const r = place(i), n = count(i), top = closed > 0.5 && i === 1;
        return (
          <At key={p.name} x={r.x} y={r.y} w={r.w} h={r.h}>
            <div className="flex flex-col items-center justify-end" style={{ ...plate, height: '100%', padding: wide ? '0 18px 24px' : '0 14px 16px', gap: wide ? 16 : 8, background: top ? C.rust : plate.background, ...appear(c.p('vote', 0.01 + i * 0.03, 0.1 + i * 0.03), { y: 70 }) }}>
              <svg viewBox="-50 -124 100 132" width={wide ? 150 : 100} height={wide ? 198 : 132} />
              <div style={{ font: `400 ${wide ? 40 : 32}px ${BLACK}`, textTransform: 'uppercase' }}>{p.name}</div>
              <div className="flex w-full items-center justify-center gap-3">
                <span style={{ ...plate, borderRadius: 8, width: 62, height: 62, display: 'grid', placeItems: 'center', font: `800 40px ${BODY}`, boxShadow: `0 5px 0 ${K}` }}>−</span>
                <span style={{ flex: 1, textAlign: 'center', border: `4px solid ${K}`, borderRadius: 8, background: C.well, font: `400 ${wide ? 56 : 48}px/1.25 ${BLACK}`, color: n ? C.yellow : '#6d787e' }}>{n}</span>
                <span style={{ border: `4px solid ${K}`, borderRadius: 8, width: 62, height: 62, display: 'grid', placeItems: 'center', font: `800 40px ${BODY}`, background: C.yellow, color: K, boxShadow: `0 5px 0 ${K}` }}>+</span>
              </div>
            </div>
          </At>
        );
      })}
      {who.map((p, i) => {
        const r = place(i);
        return <Toon key={p.name} x={r.x + r.w / 2} y={r.y + (wide ? 264 : 176)} w={wide ? 160 : 110} look={p.look} t={c.t} seed={p.name} o={c.p('vote', 0.05 + i * 0.03, 0.14 + i * 0.03)} scared={i === 1 && count(1) > 1} />;
      })}
      {VOTES.map((v, n) => {
        const f = fall[n]!, r = place(v.who);
        if (f <= 0 || f >= 1) return null;
        const x = r.x + r.w / 2 - 40 + (n % 2 ? 36 : -36), y = lerp(r.y - 20, r.y + r.h - 90, f * f);
        return <At key={n} x={x} y={y} w={80} h={70} r={(1 - f) * (n % 2 ? 120 : -120)} z={15}><div className="grid h-full place-items-center" style={{ border: `4px solid ${K}`, borderRadius: 8, background: C.ink, color: C.red, font: `400 44px ${BLACK}`, boxShadow: `0 6px 0 rgba(14,17,19,.5)` }}>✓</div></At>;
      })}
      <At x={0} y={wide ? 740 : 884} w={W}>
        <div className="flex justify-center" style={pop(closed, 1.8)}><Kicker bg="#e8663d" size={wide ? 44 : 36}>Voting closed</Kicker></div>
      </At>
      {(() => { const press = c.b('vote', 1, 0.05, 0.4), r = place(1); return press > 0 && press < 1 ? <Hand x={r.x + r.w - 56} y={r.y + r.h - 44} press={press} color={C.yellow} /> : null; })()}
    </>
  );
}

function Plus({ n, k, bg = C.green, size = 40 }: { n: number; k: number; bg?: string; size?: number }) {
  return <span style={{ display: 'inline-block', border: `4px solid ${K}`, borderRadius: 40, background: bg, color: K, padding: '0 14px', font: `400 ${size}px/1.4 ${BLACK}`, ...pop(k, 0.2) }}>+{n}</span>;
}

function Reveal({ c, wide, W, H, k }: PartProps) {
  const open = easeInOut(c.b('reveal', 0, 0.1, 1.2)), stamp = c.p('reveal', 0.13, 0.22);
  const good = c.b('reveal', 1, 0, 0.25), bad = c.b('reveal', 2, 0, 0.25);
  const h = wide ? { x: 120, y: 140, w: 1360, h: 420 } : { x: 24, y: 112, w: 672, h: 430 };
  return (
    <>
      <Head n={7} text="The truth" k={k} wide={wide} W={W} />
      <At x={h.x} y={h.y} w={h.w} h={h.h}>
        <div style={{ position: 'relative', width: '100%', height: '100%', border: `5px solid ${K}`, borderRadius: 14, background: C.well, overflow: 'hidden', boxShadow: `0 10px 0 ${K}`, boxSizing: 'border-box' }}>
          <Rays x={wide ? 260 : h.w / 2} y={wide ? 220 : 140} r={420} t={c.t} o={stamp} color={C.green} />
          <div className="absolute" style={wide ? { left: 420, right: 40, top: 70, textAlign: 'center' } : { left: 16, right: 16, top: 236, textAlign: 'center' }}>
            <div style={pop(stamp, 2.2)}>
              <Kicker bg={C.green} size={wide ? 34 : 28}>Impostor caught!</Kicker>
              <div style={{ marginTop: 16, font: `400 ${wide ? 84 : 58}px/1.04 ${BLACK}`, textTransform: 'uppercase', textShadow: `5px 5px 0 ${K}`, textWrap: 'balance' }}>Leo was the impostor</div>
              {wide && <div style={{ marginTop: 18, font: `800 32px ${BODY}`, color: C.dim }}>The word: <b style={{ color: C.yellow }}>{WORD}</b> · His word: <b style={{ color: '#f0947a' }}>{DECOY}</b></div>}
            </div>
          </div>
          {[0, 1].map((i) => <span key={i} className="absolute" style={{ left: 0, right: 0, [i ? 'bottom' : 'top']: 0, height: '50%', background: hazard(34), [i ? 'borderTop' : 'borderBottom']: `5px solid ${K}`, transform: `translateY(${(i ? 1 : -1) * 104 * open}%)`, zIndex: 8 }} />)}
        </div>
      </At>
      <Toon x={wide ? 390 : 360} y={wide ? 510 : 330} w={wide ? 210 : 140} look={LEO.look} t={c.t} seed="Leo" scared o={clamp01((open - 0.5) * 2)} z={3} />
      <At x={wide ? 80 : 24} y={wide ? 596 : 560} w={wide ? 760 : 672} h={wide ? 280 : 210}>
        <div style={{ ...plate, position: 'relative', height: '100%', borderColor: K, ...appear(good, { y: 70 }) }}>
          <div className="text-center" style={{ paddingTop: 10, font: `700 ${wide ? 32 : 26}px ${MONO}`, textTransform: 'uppercase', color: C.green }}>Caught: all the others</div>
        </div>
      </At>
      {[ANA, MIA, SAM].map((p, i) => {
        const x = wide ? 220 + i * 240 : 140 + i * 220, y = wide ? 850 : 755;
        return (
          <div key={p.name} style={{ opacity: clamp01(good * 2) }}>
            <Toon x={x - 36} y={y} w={wide ? 120 : 92} look={p.look} t={c.t} seed={p.name} happy />
            <div className="absolute" style={{ left: x + (wide ? 26 : 16), top: y - (wide ? 120 : 100) }}><Plus n={CAUGHT} k={c.b('reveal', 1, 0.4 + i * 0.12, 0.6 + i * 0.12)} size={wide ? 44 : 36} /></div>
          </div>
        );
      })}
      <At x={wide ? 880 : 24} y={wide ? 596 : 786} w={wide ? 640 : 672} h={wide ? 280 : 196}>
        <div style={{ ...plate, height: '100%', background: C.rust, ...appear(bad, { y: 70 }) }}>
          <div className="text-center" style={{ paddingTop: 12, font: `700 ${wide ? 32 : 26}px/1.35 ${MONO}`, textTransform: 'uppercase', color: '#ffd2c2' }}>Wrong player or a tie</div>
        </div>
      </At>
      <Toon x={wide ? 1110 : 280} y={wide ? 850 : 965} w={wide ? 130 : 96} look={LEO.look} t={c.t} seed="Leo2" happy o={clamp01(bad * 2)} />
      <div className="absolute" style={{ left: wide ? 1215 : 380, top: wide ? 710 : 872, opacity: clamp01(bad * 2) }}><Plus n={ESCAPED} k={c.b('reveal', 2, 0.6, 0.8)} bg={C.orange} size={wide ? 70 : 48} /></div>
      <Confetti k={c.p('reveal', 0.14, 0.6)} W={W} H={H} />
    </>
  );
}

function Win({ c, wide, W, H, k }: PartProps) {
  const rows = [{ p: ANA, pts: 4 }, { p: MIA, pts: 3 }, { p: LEO, pts: 3 }, { p: SAM, pts: 2 }];
  const guess = c.b('win', 0, 0.4, 0.65), party = c.b('win', 1, 0, 0.3);
  const leo = wide ? { x: 320, y: 690, w: 240 } : { x: 170, y: 400, w: 140 };
  const list = wide ? { x: 660, y: 180, w: 860, row: 125 } : { x: 30, y: 420, w: 660, row: 105 };
  return (
    <>
      <Head n={8} text="Most points wins" k={k} wide={wide} W={W} />
      <Toon x={leo.x} y={leo.y} w={leo.w} look={LEO.look} t={c.t} seed="Leo" o={k} happy={guess > 0.5} />
      <Bubble x={leo.x} y={leo.y - leo.w * 1.24 + 4} w={wide ? 340 : 300} k={c.b('win', 0, 0.15, 0.4)} size={wide ? 50 : 36}>Is it {WORD}?</Bubble>
      <At x={wide ? 100 : 290} y={wide ? 720 : 270} w={wide ? 440 : 420}>
        <div className="flex justify-center" style={pop(guess)}>
          <div className="flex items-center gap-4" style={{ ...plate, padding: '14px 22px', font: `800 ${wide ? 34 : 30}px ${BODY}` }}>Right guess <Plus n={GUESS} k={guess} size={wide ? 44 : 38} /></div>
        </div>
      </At>
      {rows.map(({ p, pts }, i) => {
        const y = list.y + i * list.row, g = c.p('win', 0.3 + i * 0.05, 0.6 + i * 0.05), first = i === 0 && party > 0.5;
        return (
          <At key={p.name} x={list.x} y={y} w={list.w} h={list.row - 18}>
            <div className="flex items-center gap-5" style={{ ...plate, height: '100%', padding: '0 22px', background: first ? '#5b4a12' : C.plate, ...appear(c.p('win', 0.04 + i * 0.04, 0.16 + i * 0.04), { x: 80 }) }}>
              <span style={{ width: 46, font: `400 36px ${BLACK}`, color: C.yellow }}>{i + 1}</span>
              <span style={{ width: wide ? 160 : 120, font: `400 ${wide ? 38 : 32}px ${BLACK}`, textTransform: 'uppercase' }}>{p.name}</span>
              <span style={{ flex: 1, height: 30, border: `4px solid ${K}`, borderRadius: 6, background: C.well, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${(pts / 4) * 100 * easeOut(g)}%`, background: `repeating-linear-gradient(45deg,#f5c518 0 12px,#d9a800 12px 24px)` }} /></span>
              <span style={{ width: 56, textAlign: 'right', font: `400 48px ${BLACK}`, color: C.yellow }}>{Math.round(pts * g)}</span>
              {first && <span style={pop(ramp(party, 0.5, 1))}><Icon name="trophy" size={52} color={C.yellow} /></span>}
            </div>
          </At>
        );
      })}
      <At x={wide ? 660 : 30} y={wide ? 725 : 870} w={wide ? 860 : 660}>
        <div className="flex justify-center" style={pop(party)}><Button size={wide ? 62 : 50}>Let's play!</Button></div>
      </At>
      <Confetti k={c.b('win', 1, 0, 2.4)} W={W} H={H} />
    </>
  );
}

export default function ClassicTutorial({ onClose }: { onClose: () => void }) {
  const { steps, Scene } = useMemo(() => {
    const steps = classicSteps();
    return { steps, Scene: sceneOf(steps, { join: Join, card: Card, impostor: Impostor, clue: Clue, discuss: Discuss, vote: Vote, reveal: Reveal, win: Win }) };
  }, []);
  return <ImpostorTutorial steps={steps} Scene={Scene} mode="classic" onClose={onClose} />;
}
