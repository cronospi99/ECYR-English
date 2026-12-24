/* Projector: the lobby's map and lesson pickers, and the live map of the game. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Content, GameLevel, HostState, Pos, Settings } from "./types";
import type { GStrings } from "./i18n";
import type { GameMap, Pt } from "./map";
import { MAP_SPECS, mapOf } from "./maps";
import { actor, overview } from "./render/scene";
import { drawGuard } from "./render/people";
import { COURSE_LEVELS, UNIT_INDEX, refOf, unitInfo, type CourseLevel } from "./units";
import { fill } from "./labels";
import { AppIcon } from "@/components/icons";

type SetFn = <K extends keyof Settings>(k: K, v: Settings[K]) => void;

/* a picture of the map, painted little by little */
function MapPicture({ map, width, style }: { map: GameMap; width: number; style?: React.CSSProperties }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const v = overview(map, Math.min(0.2, width / (map.w + 120)), false), c = cv.current;
    if (!c) return;
    let t: ReturnType<typeof setTimeout>;
    const go = () => {
      const ready = v.step(8);
      c.width = v.cv.width; c.height = v.cv.height;
      c.getContext("2d")!.drawImage(v.cv, 0, 0);
      if (!ready) t = setTimeout(go, 16);
    };
    go();
    return () => clearTimeout(t);
  }, [map, width]);
  return <canvas ref={cv} aria-hidden style={{ width: "100%", height: "auto", display: "block", ...style }} />;
}

export function MapPicker({ T, es, st, set }: { T: GStrings; es: boolean; st: Settings; set: SetFn }) {
  return (
    <div className="plate">
      <div style={{ font: "400 20px 'Archivo Black',sans-serif", color: "#f5c518", marginBottom: 12 }}><AppIcon name="map" /> {T.mapOpt}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12 }}>
        {MAP_SPECS.map((m) => {
          const on = st.map === m.id;
          return (
            <button key={m.id} type="button" aria-pressed={on} onClick={() => set("map", m.id)}
              style={{ padding: 0, border: "4px solid #0e1113", borderRadius: 8, overflow: "hidden", textAlign: "left", cursor: "pointer", background: on ? "#f5c518" : "#1b2023", color: on ? "#0e1113" : "#f2efe6", boxShadow: on ? "0 0 0 3px #f5c518, 0 6px 0 #0e1113" : "0 5px 0 #0e1113", display: "flex", flexDirection: "column", whiteSpace: "normal" }}>
              <div style={{ height: 118, overflow: "hidden", borderBottom: "4px solid #0e1113", display: "flex", alignItems: "center", background: "#141a1d" }}><MapPicture map={mapOf(m.id)} width={420} /></div>
              <div style={{ padding: "8px 10px 10px" }}>
                <div style={{ font: "400 16px 'Archivo Black',sans-serif" }}>{es ? m.es : m.en}</div>
                <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.8 }}>{fill(T.mapFor, { a: String(m.size[0]), b: String(m.size[1]) })}</div>
                <div style={{ fontSize: 12.5, lineHeight: 1.35, marginTop: 4, fontWeight: 500 }}>{es ? m.blurbEs : m.blurbEn}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const LEVEL_OPTS: GameLevel[] = [...COURSE_LEVELS, "Mixed"];
export function LessonPicker({ T, es, st, set }: { T: GStrings; es: boolean; st: Settings; set: SetFn }) {
  const lv = st.level === "Mixed" ? null : (st.level as CourseLevel);
  const toggle = (ref: string) => set("units", st.units.includes(ref) ? st.units.filter((x) => x !== ref) : st.units.concat(ref).slice(-12));
  const other = st.units.filter((r) => !lv || !r.startsWith(lv + "-"));
  return (
    <div className="plate">
      <div style={{ font: "400 20px 'Archivo Black',sans-serif", color: "#f5c518", marginBottom: 12 }}><AppIcon name="books" /> {T.lesson}</div>
      <div className="row" style={{ gap: 6 }}>
        {LEVEL_OPTS.map((l) => <button key={l} type="button" className={"opt " + (st.level === l ? "on" : "off")} style={{ padding: "8px 13px", fontSize: 14, letterSpacing: 0, textTransform: "none" }} onClick={() => set("level", l)}>{l === "Mixed" ? (es ? "Mixto" : "Mixed") : l}</button>)}
      </div>
      {st.content !== "general" && (
        <>
          <div style={{ margin: "12px 0 8px", fontSize: 14, lineHeight: 1.4, color: "rgba(242,239,230,0.78)" }}>
            {st.units.length ? <><b style={{ color: "#f5c518" }}>{T.unitsPicked}: {st.units.length}</b> <button type="button" onClick={() => set("units", [])} style={{ border: 0, background: "transparent", color: "#f5c518", textDecoration: "underline", cursor: "pointer", fontSize: 14 }}>{T.clearUnits}</button></> : T.wholeLevelHelp}
          </div>
          {lv && (
            <div data-scroll style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 6 }}>
              {UNIT_INDEX[lv].map(([n, title, theme]) => {
                const ref = refOf(lv, n), on = st.units.includes(ref);
                return (
                  <button key={ref} type="button" aria-pressed={on} onClick={() => toggle(ref)} title={theme}
                    style={{ display: "flex", gap: 8, alignItems: "center", textAlign: "left", whiteSpace: "normal", padding: "6px 8px", border: "2.5px solid #0e1113", borderRadius: 5, cursor: "pointer", background: on ? "#f5c518" : "#20262a", color: on ? "#0e1113" : "#f2efe6" }}>
                    <span style={{ font: "400 17px 'Archivo Black',sans-serif", minWidth: 24, textAlign: "center" }}>{on ? "✓" : n}</span>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: 12.5, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
                      <span style={{ display: "block", fontSize: 11.5, lineHeight: 1.2, fontWeight: 500, opacity: 0.8 }}>{theme}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {other.length > 0 && <div className="row" style={{ gap: 6, marginTop: 8 }}>{other.map((r) => <button key={r} type="button" onClick={() => toggle(r)} style={{ border: "2.5px solid #0e1113", borderRadius: 5, background: "#f5c518", color: "#0e1113", padding: "4px 8px", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>✓ {r.replace("-", " · U")} {unitInfo(r)?.title} ✕</button>)}</div>}
        </>
      )}
      <div style={{ fontSize: 14, fontWeight: 700, margin: "14px 0 8px" }}>{T.contentOpt}</div>
      <div className="row" style={{ gap: 6 }}>
        {([["mix", T.mix], ["unit", T.unitOnly], ["general", T.general]] as [Content, string][]).map(([v, l]) => <button key={v} type="button" className={"opt " + (st.content === v ? "on" : "off")} style={{ padding: "8px 12px", fontSize: 13, letterSpacing: 0, textTransform: "none" }} onClick={() => set("content", v)}>{l}</button>)}
      </div>
    </div>
  );
}

/* the map on the projector: room names you can read from the back row; players only in teacher view */
export function HostMap({ s, pos, show, es }: { s: HostState; pos: React.MutableRefObject<Record<string, Pos>>; show: boolean; es: boolean }) {
  const map = mapOf(s.settings.map);
  const box = useRef<HTMLDivElement>(null), base = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null);
  const [fit, setFit] = useState({ w: 0, h: 0, k: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const run = () => { const k = Math.min(el.clientWidth / (map.w + 120), el.clientHeight / (map.h + 120)); setFit({ w: (map.w + 120) * k, h: (map.h + 120) * k, k }); };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  useEffect(() => {
    if (!fit.k || !base.current) return;
    const v = overview(map, Math.min(0.6, fit.k * Math.min(1.5, window.devicePixelRatio || 1)), false), c = base.current;
    let raf = 0;
    const go = () => {
      const ready = v.step(12);
      if (c.width !== v.cv.width) { c.width = v.cv.width; c.height = v.cv.height; }
      c.getContext("2d")!.drawImage(v.cv, 0, 0);
      if (!ready) raf = requestAnimationFrame(go);
    };
    go();
    return () => cancelAnimationFrame(raf);
  }, [map, fit]);
  const live = useRef({ s, show });
  live.current = { s, show };
  useEffect(() => {
    const cv = top.current;
    if (!cv || !fit.k) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    cv.width = Math.round(fit.w * dpr); cv.height = Math.round(fit.h * dpr);
    const c = cv.getContext("2d")!, k = fit.k * dpr, spec = map.spec;
    /* characters keep a readable size however big the map is */
    const z = Math.max(1, 46 / (100 * fit.k));
    let raf = 0, last = 0;
    const smooth: Record<string, Pt> = {};
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const { s: S, show: on } = live.current;
      if (t - last < (on ? 32 : 100)) return;
      last = t;
      const secs = t / 1000;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, cv.width, cv.height);
      c.setTransform(k, 0, 0, k, 60 * k, 60 * k);
      const ring = (q: Pt, col: string) => { c.lineWidth = 9; c.strokeStyle = col; c.beginPath(); c.arc(q.x, q.y - 20, 80 + Math.sin(secs * 8) * 14, 0, 7); c.stroke(); };
      if (S.sabotage?.kind === "lights") { c.fillStyle = "rgba(3,5,8,0.62)"; c.fillRect(-60, -60, map.w + 120, map.h + 120); ring(spec.fuse, "#ff5a5a"); }
      if (S.sabotage?.kind === "wifi") ring(spec.router, "#4fb7e8");
      if (S.sabotage?.kind === "alarm") spec.panels.forEach((a) => ring(a, S.sabotage!.holds[a.id]?.length ? "#7bbf5a" : "#ff5a5a"));
      if (S.doors) for (const d of map.roomDoors(S.doors.room)) { c.fillStyle = "#e23d4f"; c.fillRect(d.x - 6, d.y - 6, d.w + 12, d.h + 12); }
      if (spec.guard) { c.save(); c.translate(spec.guard.x, spec.guard.y); c.scale(z * 0.8, z * 0.8); drawGuard(c, secs, Math.sin(secs * 0.5) > 0 ? 1 : -1, false); c.restore(); }
      if (!on) return;
      const put = (x: number, y: number, a: Parameters<typeof actor>[1]) => { c.save(); c.translate(x, y); c.scale(z, z); actor(c, { ...a, x: 0, y: 0 }, secs); c.restore(); };
      S.bodies.forEach((b) => { const p = S.players.find((x) => x.id === b.id); if (p) put(b.x, b.y, { id: b.id, look: p.look, x: 0, y: 0, pose: { dead: true } }); });
      S.players.map((p) => ({ p, q: pos.current[p.id] })).filter((x) => x.q && !x.q.vent && x.p.connected).sort((a, b) => a.q.y - b.q.y).forEach(({ p, q }) => {
        const m = (smooth[p.id] ||= { x: q.x, y: q.y });
        if (Math.hypot(q.x - m.x, q.y - m.y) > 400) { m.x = q.x; m.y = q.y; }
        m.x += (q.x - m.x) * 0.35; m.y += (q.y - m.y) * 0.35;
        put(m.x, m.y, { id: p.id, look: p.look, x: 0, y: 0, name: p.name, nameColor: p.role === "impostor" ? "#ff6a6a" : "#f2efe6", pose: { dir: q.dir, moving: q.moving, ghost: !p.alive } });
      });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [map, fit, pos]);
  const names = useMemo(() => map.rooms.map((r) => ({ r, x: (r.r.x + r.r.w / 2 + 60) * fit.k, y: (r.r.y + r.r.h / 2 + 60) * fit.k, w: r.r.w * fit.k })), [map, fit]);
  return (
    <div ref={box} style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", border: "4px solid #0e1113", borderRadius: 8, overflow: "hidden", background: map.spec.theme === "campus" ? "#3f6b2e" : "#1c2529", boxShadow: "0 6px 0 #0e1113" }}>
      <div style={{ position: "relative", flex: "none", width: fit.w, height: fit.h }}>
        <canvas ref={base} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        {names.map(({ r, x, y, w }) => (
          <span key={r.id} style={{ position: "absolute", left: x, top: y, transform: "translate(-50%,-50%)", maxWidth: Math.max(90, w * 1.02), padding: "2px 7px", borderRadius: 5, background: "rgba(14,17,19,0.74)", borderBottom: `3px solid ${r.accent}`, textAlign: "center", fontSize: Math.max(12.5, Math.min(19, w / 8.5)), lineHeight: 1.12, fontWeight: 800, color: "#fff" }}>{r.en}{es && fit.k > 0.22 ? <span style={{ display: "block", fontSize: "0.72em", fontWeight: 600, opacity: 0.8 }}>{r.es}</span> : null}</span>
        ))}
        <canvas ref={top} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      </div>
    </div>
  );
}
