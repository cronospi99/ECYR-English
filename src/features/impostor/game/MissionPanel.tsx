import { useEffect, useMemo, useRef, useState } from "react";
import { pick, shuffle } from "../shared/random";
import type { Lang } from "../shared/proximity";
import { ACMSG, BOOK_TITLES, mcqBank, missionDefs, orderBank, sortBank, spotBank, tierFor, type MCQ } from "./missions";
import type { GameMap, Station } from "./map";
import { readJob } from "./jobs";
import { FORMATS, loadPack, makeChallenge, splitRef, type Challenge, type Format } from "./units";
import { UnitTask } from "./UnitTasks";
import { sfx } from "./sfx";
import { Fit } from "../shared/Fit";
import { vocabArt } from "@/content/vocabArt";
import { AppIcon } from '@/components/icons';

export type Results = [string, number, number][];
type Props = { map: GameMap; station: Station; job?: string; level: string; lang: Lang; fake: boolean; onDone: (r?: Results) => void; onClose: () => void };

/* a unit challenge when the mission has one, the station's own mission otherwise */
export function MissionPanel(props: Props) {
  const job = readJob(props.job);
  const [ch, setCh] = useState<Challenge | null>(() => (job ? makeChallenge(job.ref, job.kind as Format) : null));
  const [wait, setWait] = useState(!!job && !ch);
  useEffect(() => {
    if (!wait || !job) return;
    let on = true;
    const give = () => { if (on) setWait(false); };
    /* the questions are still on their way: give them a moment, then play the general mission instead */
    const t = setTimeout(give, 4000);
    loadPack(splitRef(job.ref).level).then(() => { if (on) { setCh(makeChallenge(job.ref, job.kind as Format)); setWait(false); } }).catch(give);
    return () => { on = false; clearTimeout(t); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (wait) return <div data-ui style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(14,17,19,0.78)", display: "flex", alignItems: "center", justifyContent: "center" }}><div className="tag" style={{ color: "#f5c518" }}>…</div></div>;
  return ch ? <UnitMission {...props} ch={ch} /> : <ClassicMission {...props} />;
}

function UnitMission({ map, station, lang, fake, onDone, onClose, ch }: Props & { ch: Challenge }) {
  const f = FORMATS[ch.format], es = lang === "es", n = ch.rounds.length;
  const [i, setI] = useState(0);
  const [end, setEnd] = useState(false);
  const score = useRef<Record<string, [number, number]>>({});
  const next = (firstTry: boolean) => {
    const k = `${ch.ref}:${ch.rounds[i].l}`, c = (score.current[k] ||= [0, 0]);
    c[1]++; if (firstTry) c[0]++;
    if (i + 1 < n) { setI(i + 1); sfx.step(); return; }
    setEnd(true);
    sfx.task();
    onDone(Object.entries(score.current).map(([key, [ok, all]]) => [key, ok, all]));
  };
  return (
    <Frame map={map} station={station} title={es ? f.es : f.en} how={es ? f.howEs : f.howEn} onClose={onClose} tag={`${ch.level} · ${es ? "Unidad" : "Unit"} ${splitRef(ch.ref).n} · ${ch.title}`} steps={n} at={end ? n : i}>
      {end ? <Complete map={map} station={station} fake={fake} lang={lang} onClose={onClose} /> : <UnitTask key={i} round={ch.rounds[i]} chRef={ch.ref} es={es} onNext={next} />}
    </Frame>
  );
}

function Frame({ map, station, title, how, tag, steps, at, shake = 0, onClose, children }: { map: GameMap; station: Station; title: string; how: string; tag?: string; steps: number; at: number; shake?: number; onClose: () => void; children: React.ReactNode }) {
  const room = map.place(station.room);
  return (
    <div data-ui style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(14,17,19,0.78)", display: "flex", flexDirection: "column", padding: 12 }}>
      <Fit><div style={{ width: "min(560px,100%)", margin: "0 auto", border: "4px solid #0e1113", borderRadius: 8, background: "linear-gradient(#3b4349,#2b3236)", boxShadow: "0 8px 0 #0e1113", animation: shake ? (shake % 2 ? "imp-shake .25s 2" : "imp-shakeB .25s 2") : "imp-popIn .25s" }}>
        <div style={{ height: 10, backgroundImage: `repeating-linear-gradient(45deg,${room.accent} 0 12px,#0e1113 12px 24px)` }} />
        <div style={{ padding: "14px 16px 18px" }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: room.accent }}>{room.en} · {room.es}</div>
              <div style={{ font: "400 22px 'Archivo Black',sans-serif", textShadow: "2px 2px 0 #0e1113", marginTop: 4 }}>{title}</div>
              <div style={{ fontSize: 14.5, color: "rgba(242,239,230,0.78)", marginTop: 4 }}>{how}</div>
              {tag && <div style={{ display: "inline-block", marginTop: 8, padding: "3px 8px", borderRadius: 4, border: "2px solid #0e1113", background: "#f5c518", color: "#0e1113", fontSize: 12.5, fontWeight: 800 }}>{tag}</div>}
            </div>
            <button type="button" className="sq btn-s" style={{ flex: "none" }} onClick={onClose} aria-label="Close">✕</button>
          </div>
          <div style={{ display: "flex", gap: 6, margin: "12px 0 14px" }}>
            {Array.from({ length: steps }, (_, i) => (
              <span key={i} style={{ flex: 1, height: 10, border: "2px solid #0e1113", borderRadius: 3, background: i < at ? "#7bbf5a" : i === at ? "#f5c518" : "#1b2023" }} />
            ))}
          </div>
          {children}
        </div>
      </div></Fit>
    </div>
  );
}

function Complete({ map, station, fake, lang, onClose }: { map: GameMap; station: Station; fake: boolean; lang: Lang; onClose: () => void }) {
  const room = map.place(station.room);
  return (
    <div style={{ position: "relative", textAlign: "center", padding: "10px 0 4px", animation: "imp-popIn .3s" }}>
      <Confetti />
      <div style={{ font: "400 26px 'Archivo Black',sans-serif", color: fake ? "#f07a1a" : "#7bbf5a", textTransform: "uppercase" }}>{fake ? (lang === "es" ? "Misión fingida" : "Mission faked") : lang === "es" ? "¡Misión completa!" : "Mission complete!"}</div>
      <div style={{ margin: "12px auto 16px", maxWidth: "36ch", fontSize: 16, lineHeight: 1.5 }}>
        <b style={{ color: room.accent }}>{room.en}</b> — {room.about}
      </div>
      <button type="button" className="btn btn-y" onClick={onClose}>OK</button>
    </div>
  );
}

function ClassicMission({ map, station, level, lang, fake, onDone, onClose }: Props) {
  const def = missionDefs[station.mission] || missionDefs.reply;
  const tiers = tierFor(level);
  const [round, setRound] = useState(0);
  const [complete, setComplete] = useState(false);
  const [shake, setShake] = useState(0);

  const win = () => {
    if (round + 1 >= def.rounds) {
      setComplete(true);
      sfx.task();
      onDone();
    } else { setRound((r) => r + 1); sfx.step(); }
  };
  const miss = () => { setShake((n) => n + 1); sfx.wrong(); };

  return (
    <Frame map={map} station={station} title={lang === "es" ? def.es : def.en} how={lang === "es" ? def.howEs : def.howEn} onClose={onClose} steps={def.rounds} at={complete ? def.rounds : round} shake={shake}>
          {complete ? <Complete map={map} station={station} fake={fake} lang={lang} onClose={onClose} />
          : def.kind === "mcq" || (def.kind === "security" && round < def.rounds - 1) ? (
            <McqTask key={round} id={def.id} tiers={tiers} onWin={win} onMiss={miss} lang={lang} />
          ) : def.kind === "security" ? (
            <ScanTask onWin={win} lang={lang} />
          ) : def.kind === "ac" ? (
            <AcTask onWin={win} onMiss={miss} lang={lang} />
          ) : def.kind === "books" ? (
            <BooksTask tiers={tiers} onWin={win} onMiss={miss} />
          ) : def.kind === "sort" ? (
            <SortTask tiers={tiers} onWin={win} onMiss={miss} />
          ) : def.kind === "order" ? (
            <OrderTask key={round} id={def.id as "unscramble" | "levels"} tiers={tiers} onWin={win} onMiss={miss} />
          ) : (
            <SpotTask key={round} tiers={tiers} onWin={win} onMiss={miss} />
          )}
    </Frame>
  );
}

type TaskProps = { tiers: ("easy" | "hard")[]; onWin: () => void; onMiss: () => void };

function speak(text: string) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    u.rate = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

/* the last questions asked, so the same one does not come back right away */
const asked: string[] = [];
function freshQ(id: string, tiers: ("easy" | "hard")[]): MCQ {
  const all = tiers.flatMap((t) => mcqBank[id][t]), key = (q: MCQ) => id + q.q + (q.say || "") + q.options[q.a];
  const left = all.filter((q) => !asked.includes(key(q)));
  const q = pick(left.length ? left : all);
  asked.push(key(q));
  if (asked.length > 14) asked.shift();
  return q;
}

function McqTask({ id, tiers, onWin, onMiss, lang }: TaskProps & { id: string; lang: Lang }) {
  const [q, setQ] = useState<MCQ>(() => freshQ(id, tiers));
  const opts = useMemo(() => shuffle(q.options.map((o, i) => ({ o, ok: i === q.a }))), [q]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [heard, setHeard] = useState(false);
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;
  const emoji = /\p{Extended_Pictographic}/u.test(q.q) && q.q.length <= 6;
  // Picture cards: our own drawing of the answer word when we have one, else the emoji.
  const art = emoji ? vocabArt(q.options[q.a]) : undefined;

  const choose = (o: { o: string; ok: boolean }) => {
    if (o.ok) onWin();
    else {
      setWrong((w) => w.concat(o.o));
      onMiss();
      if (wrong.length >= 1) { setQ(freshQ(id, tiers)); setWrong([]); }
    }
  };

  return (
    <div>
      {q.say ? (
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <button type="button" className="btn btn-o" onClick={() => { speak(q.say!); setHeard(true); }}>▶ {lang === "es" ? "Escuchar" : "Play"}</button>
          {(!canSpeak || heard) && <span style={{ fontSize: 13, color: "rgba(242,239,230,0.55)" }}>{canSpeak ? (lang === "es" ? "Puedes repetirlo." : "You can play it again.") : `“${q.say}”`}</span>}
        </div>
      ) : (
        <div style={{ textAlign: "center", margin: "4px 0 16px", font: emoji ? "400 64px sans-serif" : "700 19px Archivo,sans-serif", lineHeight: 1.3 }}>
          {art ? <img src={art} alt="" draggable={false} style={{ width: 96, height: 96, objectFit: "contain", verticalAlign: "middle" }} /> : q.q}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: opts.every((o) => o.o.length < 14) ? "1fr 1fr" : "1fr", gap: 8 }}>
        {opts.map((o) => (
          <button key={o.o} type="button" className="btn btn-s" disabled={wrong.indexOf(o.o) !== -1}
            style={{ whiteSpace: "normal", textTransform: "none", letterSpacing: 0, fontSize: /\p{Extended_Pictographic}/u.test(o.o) ? 30 : 16, padding: "12px 12px", textAlign: "center" }}
            onClick={() => choose(o)}>{o.o}</button>
        ))}
      </div>
    </div>
  );
}

function SortTask({ tiers, onWin, onMiss }: TaskProps) {
  const set = useRef(pick(tiers.flatMap((t) => sortBank[t]))).current;
  const [items, setItems] = useState(() => shuffle(set.items));
  const [sel, setSel] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Record<number, string[]>>({});

  const drop = (bin: number) => {
    if (!sel) return;
    const it = items.find((x) => x[0] === sel)!;
    if (it[1] !== bin) { onMiss(); setSel(null); return; }
    const rest = items.filter((x) => x[0] !== sel);
    setPlaced((p) => ({ ...p, [bin]: (p[bin] || []).concat(sel) }));
    setItems(rest);
    setSel(null);
    if (!rest.length) setTimeout(onWin, 250);
  };

  return (
    <div>
      <div className="row" style={{ justifyContent: "center", minHeight: 50, marginBottom: 14 }}>
        {items.map(([w]) => (
          <button key={w} type="button" className={"opt " + (sel === w ? "on" : "off")} style={{ textTransform: "none", letterSpacing: 0 }} onClick={() => setSel(w)}>{w}</button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${set.bins.length},1fr)`, gap: 8 }}>
        {set.bins.map((b, i) => (
          <button key={b} type="button" onClick={() => drop(i)}
            style={{ minHeight: 120, border: "3px solid #0e1113", borderRadius: 5, background: sel ? "#4a3a24" : "#5a3d26", backgroundImage: "repeating-linear-gradient(0deg,transparent 0 36px,#0e1113 36px 40px)", color: "#f2efe6", cursor: "pointer", padding: 6, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <span className="lbl" style={{ color: "#f5c518" }}>{b}</span>
            {(placed[i] || []).map((w) => <span key={w} style={{ fontSize: 13, fontWeight: 700 }}>{w}</span>)}
          </button>
        ))}
      </div>
    </div>
  );
}

function OrderTask({ id, tiers, onWin, onMiss }: TaskProps & { id: "unscramble" | "levels" }) {
  const target = useRef(pick(tiers.flatMap((t) => orderBank[id][t]))).current;
  const [tiles] = useState(() => {
    let s = shuffle(target.map((w, i) => ({ w, i })));
    if (s.every((t, k) => t.w === target[k])) s = s.slice(1).concat(s[0]);
    return s;
  });
  const [used, setUsed] = useState<number[]>([]);
  const built = used.map((i) => tiles.find((t) => t.i === i)!.w);

  const tap = (t: { w: string; i: number }) => {
    if (t.w !== target[built.length]) { onMiss(); return; }
    const next = used.concat(t.i);
    setUsed(next);
    if (next.length === target.length) setTimeout(onWin, 300);
  };

  return (
    <div>
      <div className="well" style={{ minHeight: 56, padding: "10px 12px", marginBottom: 14, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        {built.length ? built.map((w, k) => (
          <span key={k} style={{ padding: id === "levels" ? "8px 10px" : "4px 8px", border: "2px solid #0e1113", borderRadius: 3, background: id === "levels" ? "#f2efe6" : "#f5c518", color: "#0e1113", fontWeight: 800 }}>{id === "levels" ? <><AppIcon name="scroll" /> {w}</> : w}</span>
        )) : <span style={{ color: "rgba(242,239,230,0.4)", fontSize: 14 }}>…</span>}
      </div>
      <div className="row" style={{ justifyContent: "center" }}>
        {tiles.map((t) => used.indexOf(t.i) === -1 && (
          <button key={t.i} type="button" className="opt off" style={{ textTransform: "none", letterSpacing: 0, fontSize: 16 }} onClick={() => tap(t)}>{id === "levels" ? <><AppIcon name="scroll" /> {t.w}</> : t.w}</button>
        ))}
      </div>
    </div>
  );
}

function SpotTask({ tiers, onWin, onMiss }: TaskProps) {
  const item = useRef(pick(tiers.flatMap((t) => spotBank[t]))).current;
  const [found, setFound] = useState(false);
  const winRef = useRef(onWin);
  winRef.current = onWin;
  useEffect(() => { if (found) { const t = setTimeout(() => winRef.current(), 900); return () => clearTimeout(t); } }, [found]);
  return (
    <div style={{ background: "#f2efe6", color: "#0e1113", border: "3px solid #0e1113", borderRadius: 4, padding: "18px 14px", backgroundImage: "repeating-linear-gradient(0deg,transparent 0 30px,rgba(58,91,199,0.25) 30px 32px)" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", fontSize: 21, fontFamily: "'Space Mono',monospace" }}>
        {item.words.map((w, i) => (
          <button key={i} type="button" onClick={() => (i === item.wrong ? setFound(true) : onMiss())}
            style={{ border: 0, background: found && i === item.wrong ? "rgba(226,61,79,0.2)" : "transparent", font: "inherit", color: "#0e1113", cursor: "pointer", padding: "2px 4px", textDecoration: found && i === item.wrong ? "line-through red 3px" : "none" }}>
            {w}
          </button>
        ))}
      </div>
      {found && <div style={{ textAlign: "center", marginTop: 10, color: "#b4441f", fontWeight: 800, fontSize: 18 }}>✓ {item.fix}</div>}
    </div>
  );
}

function Confetti() {
  const bits = useRef(Array.from({ length: 26 }, (_, i) => ({
    x: Math.random() * 100, d: 0.6 + Math.random() * 0.9, r: Math.random() * 360, c: ["#f5c518", "#7bbf5a", "#f07a1a", "#3fa7d6", "#e98fc0"][i % 5], delay: Math.random() * 0.2
  }))).current;
  return (
    <div style={{ position: "absolute", inset: "-20px 0 0", pointerEvents: "none", overflow: "hidden" }}>
      {bits.map((b, i) => (
        <span key={i} style={{ position: "absolute", left: b.x + "%", top: -10, width: 8, height: 12, background: b.c, border: "1.5px solid #0e1113", transform: `rotate(${b.r}deg)`, animation: `imp-confetti ${b.d}s ease-in ${b.delay}s both` }} />
      ))}
    </div>
  );
}

/* Fix the AC: set the thermostat to the number the teacher says (in words), restart…
   and watch it break again. Trying still counts. */
function AcTask({ onWin, onMiss, lang }: { onWin: () => void; onMiss: () => void; lang: Lang }) {
  const [target] = useState(() => 16 + Math.floor(Math.random() * ACMSG.numbers.length));
  const [temp, setTemp] = useState(() => 29 + Math.floor(Math.random() * 6));
  const [phase, setPhase] = useState<"set" | "cooling" | "broken">("set");
  const [hot] = useState(() => pick(ACMSG.hot));
  const [fail] = useState(() => pick(ACMSG.fail));
  const winRef = useRef(onWin);
  winRef.current = onWin;
  useEffect(() => {
    if (phase === "cooling") { const t = setTimeout(() => { setPhase("broken"); sfx.sabotage(); }, 1800); return () => clearTimeout(t); }
    if (phase === "broken") { const t = setTimeout(() => winRef.current(), 2200); return () => clearTimeout(t); }
  }, [phase]);
  const restart = () => {
    if (temp !== target) { onMiss(); return; }
    sfx.step();
    setPhase("cooling");
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      <div style={{ fontSize: 15, color: "rgba(242,239,230,0.8)", textAlign: "center" }}>
        <AppIcon name="teacher" /> “{hot} {lang === "es" ? "Ponlo en" : "Set it to"} <b style={{ color: "#f5c518" }}>{ACMSG.numbers[target - 16]}</b> {lang === "es" ? "grados, por favor." : "degrees, please!"}”
      </div>
      <div style={{ width: 240, border: "4px solid #0e1113", borderRadius: 10, background: "#e6e2d6", padding: 12, color: "#0e1113", position: "relative", overflow: "hidden", animation: phase === "broken" ? "imp-shake .2s 5" : "none" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ font: "700 11px 'Space Mono',monospace" }}>COOLMASTER 3000</span>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: phase === "broken" ? "#e23d4f" : phase === "cooling" ? "#7bbf5a" : "#f5c518", border: "2px solid #0e1113" }} />
        </div>
        <div style={{ margin: "10px 0", padding: "8px 0", borderRadius: 6, background: "#1b2023", textAlign: "center", font: "400 44px 'Space Mono',monospace", color: phase === "broken" ? "#e23d4f" : "#7bbf5a" }}>
          {phase === "broken" ? "ERR" : `${temp}°C`}
        </div>
        <div style={{ display: "flex", justifyContent: "center", fontSize: 34, height: 40 }}>
          <span style={{ display: "inline-block", animation: phase === "cooling" ? "imp-spin .4s linear infinite" : "none" }}>{phase === "broken" ? <AppIcon name="burst" style={{ color: "#e23d4f" }} /> : <AppIcon name="fan" />}</span>
        </div>
      </div>
      {phase === "set" && (
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="sq btn-s" onClick={() => { setTemp((t) => Math.max(14, t - 1)); sfx.step(); }}>−</button>
          <button type="button" className="sq btn-s" onClick={() => { setTemp((t) => Math.min(35, t + 1)); sfx.step(); }}>+</button>
          <button type="button" className="btn btn-y" onClick={restart}>{lang === "es" ? "Reiniciar" : "Restart"}</button>
        </div>
      )}
      {phase === "cooling" && <div style={{ font: "700 15px 'Space Mono',monospace", color: "#3fa7d6" }}><AppIcon name="snow" /> {lang === "es" ? "Enfriando…" : "Cooling…"}</div>}
      {phase === "broken" && <div style={{ font: "400 18px 'Archivo Black',sans-serif", color: "#e23d4f", textAlign: "center" }}>{fail}<div style={{ font: "600 13px Archivo,sans-serif", color: "rgba(242,239,230,0.7)", marginTop: 4 }}>{lang === "es" ? "Bueno… lo intentaste. ¡Cuenta!" : "Well… you tried. That counts!"}</div></div>}
    </div>
  );
}

/* the found books go back on the shelf in alphabetical order */
function BooksTask({ tiers, onWin, onMiss }: TaskProps) {
  const n = tiers.includes("hard") ? 4 : 3;
  const [books] = useState(() => shuffle(BOOK_TITLES).slice(0, n));
  const target = [...books].sort((a, b) => a.localeCompare(b));
  const [shelf, setShelf] = useState<string[]>([]);
  const colors = ["#e23d4f", "#3a5bc7", "#2fb3a0", "#f07a1a"];
  const tap = (b: string) => {
    if (b !== target[shelf.length]) { onMiss(); return; }
    const next = shelf.concat(b);
    setShelf(next);
    sfx.step();
    if (next.length === target.length) setTimeout(onWin, 350);
  };
  return (
    <div>
      <div style={{ minHeight: 120, display: "flex", alignItems: "flex-end", gap: 6, padding: "10px 12px", border: "3px solid #0e1113", borderRadius: 5, background: "#6b4a2e", marginBottom: 12 }}>
        {shelf.map((b) => (
          <div key={b} style={{ width: 44, height: 104, border: "2px solid #0e1113", borderRadius: 3, background: colors[books.indexOf(b) % 4], writingMode: "vertical-rl", transform: "rotate(180deg)", font: "700 11px Archivo,sans-serif", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", animation: "imp-popIn .2s" }}>{b}</div>
        ))}
      </div>
      <div className="row" style={{ justifyContent: "center" }}>
        {books.filter((b) => !shelf.includes(b)).map((b) => (
          <button key={b} type="button" className="opt off" style={{ textTransform: "none", letterSpacing: 0, fontSize: 15, background: colors[books.indexOf(b) % 4], color: "#fff" }} onClick={() => tap(b)}><AppIcon name="book" /> {b}</button>
        ))}
      </div>
    </div>
  );
}

/* stand still while the watchman's scanner passes over you */
function ScanTask({ onWin, lang }: { onWin: () => void; lang: Lang }) {
  const [done, setDone] = useState(false);
  const winRef = useRef(onWin);
  winRef.current = onWin;
  useEffect(() => {
    const a = setTimeout(() => { setDone(true); sfx.vote(); }, 2200);
    const b = setTimeout(() => winRef.current(), 3000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <div style={{ position: "relative", width: 180, height: 170, border: "4px solid #0e1113", borderRadius: 8, background: "#1b2023", overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 50, top: 20, width: 80, height: 130, borderRadius: "40px 40px 12px 12px", background: "#3b4349", border: "3px solid #0e1113" }} />
        {!done && <div style={{ position: "absolute", left: 0, right: 0, height: 6, background: "#7bbf5a", boxShadow: "0 0 18px #7bbf5a", animation: "imp-scanBeam 1.1s ease-in-out infinite alternate" }} />}
        {done && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 54, animation: "imp-popIn .3s", color: "#7bbf5a" }}><AppIcon name="check" size={54} /></div>}
      </div>
      <div style={{ font: "700 14px 'Space Mono',monospace", color: done ? "#7bbf5a" : "#f5c518" }}>{done ? (lang === "es" ? "¡Despejado! Puedes pasar." : "Cleared! You can go in.") : (lang === "es" ? "No te muevas…" : "Hold still…")}</div>
    </div>
  );
}
