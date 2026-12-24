/* The nine unit challenges, one component per kind of round. Every one ends by showing the right answer (and why),
   and reports whether it was solved at the first try. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AppIcon } from "@/components/icons";
import { canSpeak, speak } from "@/lib/speech";
import { shuffle } from "../shared/random";
import { bare, lessonName, sameText, type Round } from "./units";
import { sfx } from "./sfx";

type R<K extends Round["k"]> = Extract<Round, { k: K }>;
interface TP<K extends Round["k"]> { round: R<K>; es: boolean; onNext: (firstTry: boolean) => void }

export function UnitTask({ round, chRef, es, onNext }: { round: Round; chRef: string; es: boolean; onNext: (firstTry: boolean) => void }) {
  const lesson = lessonName(chRef, round.l, es);
  const p = { es, onNext };
  return (
    <div>
      {lesson && <div style={{ fontSize: 13, fontWeight: 700, color: "rgba(242,239,230,0.62)", marginBottom: 10 }}><AppIcon name="book" /> {lesson}</div>}
      {round.k === "fix" ? <Fix round={round} {...p} /> : round.k === "build" ? <Build round={round} {...p} /> : round.k === "judge" ? <Judge round={round} {...p} />
        : round.k === "dialogue" ? <Dialogue round={round} {...p} /> : round.k === "match" ? <Match round={round} {...p} /> : round.k === "gap" ? <Gap round={round} {...p} />
          : round.k === "spell" ? <Spell round={round} {...p} /> : round.k === "listen" ? <Listen round={round} {...p} /> : <Exam round={round} {...p} />}
    </div>
  );
}

/* wrong taps: shake, and a short pause so guessing at random does not pay */
function useMiss() {
  const [n, setN] = useState(0);
  const [locked, setLocked] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  const miss = (ms = 700) => { sfx.wrong(); setN((x) => x + 1); setLocked(true); if (t.current) clearTimeout(t.current); t.current = setTimeout(() => setLocked(false), ms); };
  return { n, locked, miss, anim: n ? (n % 2 ? "imp-shake .25s 2" : "imp-shakeB .25s 2") : undefined };
}

const paper: React.CSSProperties = { background: "#f2efe6", color: "#0e1113", border: "3px solid #0e1113", borderRadius: 6, padding: "14px 14px", fontSize: 20, lineHeight: 1.5, fontWeight: 600 };
const tile: React.CSSProperties = { textTransform: "none", letterSpacing: 0, fontSize: 17, fontWeight: 700, padding: "10px 13px", whiteSpace: "normal" };

/* the answer stays on screen until the student moves on: that is where the learning is */
function Solved({ es, ok, answer, why, onNext }: { es: boolean; ok: boolean; answer?: string; why?: string; onNext: () => void }) {
  return (
    <div style={{ marginTop: 14, animation: "imp-popIn .2s" }}>
      <div style={{ padding: "12px 14px", border: "3px solid #0e1113", borderRadius: 6, background: ok ? "#2f5d2c" : "#5a3d1e", fontSize: 16, lineHeight: 1.45 }}>
        <b><AppIcon name={ok ? "check" : "bulb"} /> {ok ? (es ? "¡Bien!" : "Well done!") : es ? "Recuerda" : "Remember"}</b>
        {answer && <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>{answer}</div>}
        {why && <div style={{ marginTop: 4, color: "rgba(255,255,255,0.86)" }}>{why}</div>}
      </div>
      <button type="button" className="btn btn-y" style={{ marginTop: 12, width: "100%" }} onClick={onNext} autoFocus>{es ? "Continuar" : "Continue"}</button>
    </div>
  );
}

function Fix({ round: r, es, onNext }: TP<"fix">) {
  const m = useMiss();
  const [found, setFound] = useState(false);
  const [text, setText] = useState("");
  const [put, setPut] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const typed = r.right.length === 1;
  const missing = r.from === r.to; // a word is missing between two others
  const hit = (i: number) => (missing ? i === r.from - 1 || i === r.from : i >= r.from && i < r.to);
  const reveal = m.n >= 2;
  const tapWord = (i: number) => {
    if (m.locked) return;
    if (!hit(i)) { m.miss(); return; }
    sfx.step();
    setFound(true);
    if (!r.right.length) finish();
  };
  const finish = () => { setDone(true); sfx.vote(); };
  const check = () => { if (sameText(text, r.right[0])) finish(); else m.miss(300); };
  const tapTile = (i: number) => {
    if (m.locked) return;
    if (bare(r.tiles[i]) !== bare(r.right[put.length])) { m.miss(); return; }
    const next = put.concat(i);
    setPut(next); sfx.step();
    if (next.length === r.right.length) finish();
  };
  const want = r.right[0] ? r.right[0].replace(/[.,!?]+$/, "") : "";
  return (
    <div>
      <div style={{ ...paper, animation: m.anim }}>
        {done ? r.full : r.words.map((w, i) => {
          const bad = found && !missing && hit(i), shown = !found && reveal && hit(i);
          return (
            <span key={i}>
              {found && missing && i === r.from && <Slot text={put.map((k) => r.tiles[k]).join(" ")} />}
              <button type="button" onClick={() => tapWord(i)} disabled={found} style={{ border: 0, borderBottom: shown ? "3px dashed #e23d4f" : "3px solid transparent", background: "transparent", font: "inherit", color: "inherit", opacity: 1, padding: "3px 4px", cursor: "pointer", textDecoration: bad ? "line-through #e23d4f 3px" : "none" }}>{w}</button>
              {bad && i === r.to - 1 && <Slot text={put.map((k) => r.tiles[k]).join(" ")} />}{" "}
            </span>
          );
        })}
      </div>
      {!found && <div style={{ marginTop: 10, fontSize: 15 }}>{missing && m.n > 0 ? (es ? "Falta una palabra. Toca el lugar donde falta." : "A word is missing. Tap next to the gap.") : es ? "¿Qué palabra está mal?" : "Which word is wrong?"}</div>}
      {found && !done && (typed ? (
        <form onSubmit={(e) => { e.preventDefault(); check(); }} style={{ marginTop: 12 }}>
          <label style={{ fontSize: 15 }}>{es ? "Escribe la palabra correcta" : "Write the correct word"} ({want[0]}{"·".repeat(Math.max(0, want.length - 1))}):{reveal ? <b style={{ color: "#f5c518" }}> {want}</b> : null}
            <span style={{ display: "flex", gap: 8, marginTop: 6 }}>
              <input className="field" value={text} autoFocus autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={(e) => setText(e.target.value)} style={{ fontSize: 19 }} />
              <button type="submit" className="btn btn-y" disabled={!text.trim()}>OK</button>
            </span>
          </label>
        </form>
      ) : (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 15, marginBottom: 8 }}>{es ? "Arma la parte correcta" : "Build the correct part"}</div>
          <Tiles words={r.tiles} used={put} onTap={tapTile} hint={m.n >= 2 ? bare(r.right[put.length] || "") : ""} />
        </div>
      ))}
      {done && <Solved es={es} ok={m.n === 0} why={r.why} onNext={() => onNext(m.n === 0)} />}
    </div>
  );
}
const Slot = ({ text }: { text: string }) => <span style={{ display: "inline-block", minWidth: 46, margin: "0 3px", padding: "0 6px", borderBottom: "3px solid #3f8f4a", color: "#2f6d38", fontWeight: 800 }}>{text || "\u00a0"}</span>;

function Tiles({ words, used, onTap, hint }: { words: string[]; used: number[]; onTap: (i: number) => void; hint?: string }) {
  const first = hint ? words.findIndex((w, i) => !used.includes(i) && bare(w) === hint) : -1;
  return (
    <div className="row" style={{ justifyContent: "center" }}>
      {words.map((w, i) => <button key={i} type="button" className="opt off" disabled={used.includes(i)} onClick={() => onTap(i)} style={{ ...tile, opacity: used.includes(i) ? 0.18 : 1, outline: i === first ? "4px solid #f5c518" : undefined }}>{w}</button>)}
    </div>
  );
}

/* put words in order; shared by "build" and "listen" */
function useOrder(target: string[], tiles: string[], m: ReturnType<typeof useMiss>, onDone: () => void) {
  const [used, setUsed] = useState<number[]>([]);
  const tap = (i: number) => {
    if (m.locked || used.length >= target.length) return;
    if (bare(tiles[i]) !== bare(target[used.length])) { m.miss(); return; }
    const next = used.concat(i);
    setUsed(next); sfx.step();
    if (next.length === target.length) onDone();
  };
  return { used, tap, next: target[used.length] || "" };
}
function Line({ target, n }: { target: string[]; n: number }) {
  return (
    <div style={{ ...paper, minHeight: 62, marginBottom: 14 }}>
      {n ? target.slice(0, n).join(" ") : <span style={{ color: "rgba(14,17,19,0.4)" }}>…</span>}{n > 0 && n < target.length ? <span style={{ color: "rgba(14,17,19,0.35)" }}> …</span> : null}
    </div>
  );
}
function Build({ round: r, es, onNext }: TP<"build">) {
  const m = useMiss();
  const [done, setDone] = useState(false);
  const o = useOrder(r.words, r.tiles, m, () => { setDone(true); sfx.vote(); });
  return (
    <div>
      <div style={{ animation: m.anim }}><Line target={r.words} n={o.used.length} /></div>
      {done ? <Solved es={es} ok={m.n === 0} onNext={() => onNext(m.n === 0)} /> : <Tiles words={r.tiles.map(soft)} used={o.used} onTap={o.tap} hint={m.n >= 2 ? bare(o.next) : ""} />}
    </div>
  );
}
/* tiles do not give the end of the sentence away with their full stop */
const soft = (w: string) => w.replace(/[.,!?;:]+$/, "");

function Listen({ round: r, es, onNext }: TP<"listen">) {
  const m = useMiss();
  const [done, setDone] = useState(false);
  const [plays, setPlays] = useState(0);
  const [peek, setPeek] = useState(false);
  const voice = useMemo(() => canSpeak(), []);
  const o = useOrder(r.words, r.tiles, m, () => { setDone(true); sfx.vote(); });
  const play = () => { setPlays((n) => n + 1); try { speak(r.text); } catch { /* no voice on this phone */ } };
  useEffect(() => { if (!peek) return; const t = setTimeout(() => setPeek(false), 2500); return () => clearTimeout(t); }, [peek]);
  return (
    <div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
        <button type="button" className="btn btn-o" onClick={play}><AppIcon name="speaker" /> {plays ? (es ? "Repetir" : "Play again") : es ? "Escuchar" : "Play"}</button>
        {(plays >= 2 || !voice) && !done && <button type="button" className="btn btn-s btn-sm" onClick={() => setPeek(true)}><AppIcon name="eye" /> {es ? "No se oye: ver un momento" : "No sound? Show it for a moment"}</button>}
      </div>
      {peek && <div style={{ ...paper, marginBottom: 12, background: "#f5c518" }}>{r.text}</div>}
      <div style={{ animation: m.anim }}><Line target={r.words} n={o.used.length} /></div>
      {done ? <Solved es={es} ok={m.n === 0} onNext={() => onNext(m.n === 0)} /> : <Tiles words={r.tiles.map(soft)} used={o.used} onTap={o.tap} hint={m.n >= 3 ? bare(o.next) : ""} />}
    </div>
  );
}

function Judge({ round: r, es, onNext }: TP<"judge">) {
  const [ans, setAns] = useState<boolean | null>(null);
  const right = ans === r.ok;
  const go = (v: boolean) => {
    if (ans !== null) return;
    setAns(v);
    if (v === r.ok) sfx.vote(); else sfx.wrong();
  };
  /* a correct sentence needs no explanation: straight to the next one */
  const next = useRef(onNext);
  next.current = onNext;
  useEffect(() => { if (ans !== null && right && r.ok) { const t = setTimeout(() => next.current(true), 650); return () => clearTimeout(t); } }, [ans, right, r.ok]);
  return (
    <div>
      <div style={{ ...paper, textAlign: "center", fontSize: 22, minHeight: 84, display: "flex", alignItems: "center", justifyContent: "center" }}>{r.text}</div>
      {ans === null || (right && r.ok) ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 14 }}>
          <button type="button" className="btn btn-r" disabled={ans !== null} onClick={() => go(false)}>✕ {es ? "Tiene un error" : "Mistake"}</button>
          <button type="button" className="btn btn-g" disabled={ans !== null && !right} onClick={() => go(true)}>✓ {es ? "Está bien" : "Correct"}</button>
        </div>
      ) : <Solved es={es} ok={right} answer={r.ok ? (es ? "Esta frase es correcta." : "This sentence is correct.") : r.right} why={r.why} onNext={() => onNext(right)} />}
    </div>
  );
}

function Dialogue({ round: r, es, onNext }: TP<"dialogue">) {
  const m = useMiss();
  const [n, setN] = useState(1);
  const rest = useMemo(() => shuffle(r.lines.map((_, i) => i).slice(1)), [r]);
  const done = n >= r.lines.length;
  const speakers = [...new Set(r.lines.map((x) => x.sp))];
  const tap = (i: number) => {
    if (m.locked) return;
    /* two lines of the same person that read alike count as the same */
    if (i !== n && r.lines[i].line !== r.lines[n].line) { m.miss(); return; }
    setN(n + 1);
    if (n + 1 >= r.lines.length) sfx.vote(); else sfx.step();
  };
  return (
    <div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7, animation: m.anim }}>
        {r.lines.slice(0, n).map((x, i) => {
          const left = speakers.indexOf(x.sp) % 2 === 0;
          return <div key={i} style={{ alignSelf: left ? "flex-start" : "flex-end", maxWidth: "86%", padding: "8px 12px", border: "3px solid #0e1113", borderRadius: 12, background: left ? "#f2efe6" : "#f5c518", color: "#0e1113", fontSize: 16.5, lineHeight: 1.35, animation: "imp-popIn .2s" }}><b style={{ fontSize: 12.5 }}>{x.sp}</b><br />{x.line}</div>;
        })}
      </div>
      {done ? <Solved es={es} ok={m.n === 0} onNext={() => onNext(m.n === 0)} /> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
          {rest.filter((i) => i >= n).map((i) => <button key={i} type="button" className="opt off" onClick={() => tap(i)} style={{ ...tile, textAlign: "left", fontSize: 16, lineHeight: 1.3, outline: m.n >= 2 && i === n ? "4px solid #f5c518" : undefined }}>{r.lines[i].line}</button>)}
        </div>
      )}
    </div>
  );
}

function Match({ round: r, es, onNext }: TP<"match">) {
  const m = useMiss();
  const [sel, setSel] = useState<number | null>(null);
  const [ok, setOk] = useState<number[]>([]);
  const defs = useMemo(() => shuffle(r.pairs.map((_, i) => i)), [r]);
  const cols = ["#4fb7e8", "#8fd14f", "#ef8fc4", "#f5c518"];
  const done = ok.length === r.pairs.length;
  const tapDef = (i: number) => {
    if (sel === null || m.locked || ok.includes(i)) return;
    if (i !== sel) { m.miss(); setSel(null); return; }
    const next = ok.concat(i);
    setOk(next); setSel(null);
    if (next.length === r.pairs.length) sfx.vote(); else sfx.step();
  };
  return (
    <div>
      <div className="row" style={{ justifyContent: "center", marginBottom: 12, animation: m.anim }}>
        {r.pairs.map((p, i) => <button key={i} type="button" className={"opt " + (sel === i ? "on" : "off")} disabled={ok.includes(i)} onClick={() => { setSel(i); sfx.pop(); }} style={{ ...tile, opacity: 1, ...(ok.includes(i) ? { background: cols[ok.indexOf(i)], color: "#0e1113" } : {}) }}>{p.term}</button>)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {defs.map((i) => <button key={i} type="button" onClick={() => tapDef(i)} disabled={sel === null || ok.includes(i)}
          style={{ textAlign: "left", whiteSpace: "normal", padding: "10px 12px", border: "3px solid #0e1113", borderRadius: 6, fontSize: 15.5, lineHeight: 1.35, fontWeight: 600, opacity: 1, cursor: "pointer", color: "#0e1113", background: ok.includes(i) ? cols[ok.indexOf(i)] : sel !== null ? "#fff" : "#d9d4c6" }}>{r.pairs[i].def}</button>)}
      </div>
      {done && <Solved es={es} ok={m.n <= 1} onNext={() => onNext(m.n <= 1)} />}
    </div>
  );
}

function Gap({ round: r, es, onNext }: TP<"gap">) {
  const m = useMiss();
  const [i, setI] = useState(0);
  const done = i >= r.items.length;
  const tap = (w: string) => {
    if (m.locked) return;
    if (w !== r.items[i].term) { m.miss(); return; }
    setI(i + 1);
    if (i + 1 >= r.items.length) sfx.vote(); else sfx.step();
  };
  return (
    <div>
      <div style={{ ...paper, fontSize: 18, animation: m.anim, display: "flex", flexDirection: "column", gap: 8 }}>
        {r.items.map((x, k) => (
          <div key={k} style={{ opacity: k > i ? 0.45 : 1 }}>{x.before}<b style={{ display: "inline-block", minWidth: 60, textAlign: "center", padding: "0 6px", borderBottom: `3px solid ${k < i ? "#3f8f4a" : k === i ? "#d9a800" : "#999"}`, color: k < i ? "#2f6d38" : undefined, background: k === i ? "rgba(245,197,24,0.35)" : undefined }}>{k < i ? x.term : "\u00a0"}</b>{x.after}</div>
        ))}
      </div>
      {done ? <Solved es={es} ok={m.n === 0} onNext={() => onNext(m.n === 0)} /> : (
        <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
          {r.bank.map((w) => { const used = r.items.slice(0, i).some((x) => x.term === w); return <button key={w} type="button" className="opt off" disabled={used} onClick={() => tap(w)} style={{ ...tile, opacity: used ? 0.2 : 1, outline: m.n >= 2 && w === r.items[i].term ? "4px solid #f5c518" : undefined }}>{w}</button>; })}
        </div>
      )}
    </div>
  );
}

function Spell({ round: r, es, onNext }: TP<"spell">) {
  const m = useMiss();
  const [used, setUsed] = useState<number[]>([]);
  const done = used.length === r.term.length;
  const tap = (i: number) => {
    if (m.locked) return;
    if (r.letters[i] !== r.term[used.length]) { m.miss(400); return; }
    const next = used.concat(i);
    setUsed(next);
    if (next.length === r.term.length) sfx.vote(); else sfx.step();
  };
  const hint = m.n >= 3 ? r.letters.findIndex((l, i) => !used.includes(i) && l === r.term[used.length]) : -1;
  return (
    <div>
      <div style={{ ...paper, fontSize: 17, textAlign: "center" }}>{r.def}</div>
      <div style={{ display: "flex", justifyContent: "center", gap: 5, margin: "14px 0", animation: m.anim }}>
        {[...r.term].map((l, i) => <span key={i} style={{ width: "min(38px,8.4vw)", height: 46, display: "flex", alignItems: "center", justifyContent: "center", border: "3px solid #0e1113", borderRadius: 5, background: i < used.length ? "#7bbf5a" : "#1b2023", color: "#0e1113", font: "400 22px 'Archivo Black',sans-serif" }}>{i < used.length ? l : ""}</span>)}
      </div>
      {done ? <Solved es={es} ok={m.n === 0} onNext={() => onNext(m.n === 0)} /> : (
        <div className="row" style={{ justifyContent: "center" }}>
          {r.letters.map((l, i) => <button key={i} type="button" className="opt off" disabled={used.includes(i)} onClick={() => tap(i)} style={{ ...tile, width: 46, height: 50, padding: 0, fontSize: 21, opacity: used.includes(i) ? 0.15 : 1, outline: i === hint ? "4px solid #f5c518" : undefined }}>{l}</button>)}
        </div>
      )}
    </div>
  );
}

function Exam({ round: r, es, onNext }: TP<"exam">) {
  const [ans, setAns] = useState<string | null>(null);
  const ok = ans === r.answer;
  return (
    <div>
      <div style={{ ...paper, fontSize: 18.5 }}>{r.q}</div>
      <div style={{ display: "grid", gridTemplateColumns: r.options.every((o) => o.length < 15) ? "1fr 1fr" : "1fr", gap: 8, marginTop: 12 }}>
        {r.options.map((o) => (
          <button key={o} type="button" className="btn btn-s" disabled={ans !== null} onClick={() => { setAns(o); if (o === r.answer) sfx.vote(); else sfx.wrong(); }}
            style={{ whiteSpace: "normal", textTransform: "none", letterSpacing: 0, fontSize: 16.5, padding: "12px", lineHeight: 1.25, opacity: 1, ...(ans !== null && o === r.answer ? { background: "#7bbf5a", color: "#0e1113" } : ans === o ? { background: "#b4441f" } : ans !== null ? { opacity: 0.45 } : {}) }}>{o}</button>
        ))}
      </div>
      {ans !== null && <Solved es={es} ok={ok} answer={ok ? undefined : r.answer} why={r.why} onNext={() => onNext(ok)} />}
    </div>
  );
}
