/* Small panels of the phone: repairs, the attendance board, deliveries and the notification storm. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { GStrings } from "./i18n";
import type { GameMap, Station } from "./map";
import { Fit } from "../shared/Fit";
import { shuffle } from "../shared/random";
import { AppIcon } from "@/components/icons";
import { sfx } from "./sfx";
import { speak } from "@/lib/speech";

function Sheet({ title, help, icon, accent = "#f5c518", onClose, children, width = 440 }: { title: string; help?: string; icon?: ReactNode; accent?: string; onClose: () => void; children: ReactNode; width?: number }) {
  return (
    <div data-ui style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(14,17,19,0.8)", display: "flex", flexDirection: "column", padding: 12 }}>
      <Fit><div className="plate" style={{ width: `min(${width}px,100%)`, margin: "0 auto", animation: "imp-popIn .2s" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
          <div>
            <div style={{ font: "400 21px 'Archivo Black',sans-serif", color: accent }}>{icon} {title}</div>
            {help && <div style={{ fontSize: 14.5, lineHeight: 1.4, color: "rgba(242,239,230,0.78)", marginTop: 4 }}>{help}</div>}
          </div>
          <button type="button" className="sq btn-s" style={{ flex: "none" }} onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div></Fit>
    </div>
  );
}

/* lights sabotage repair: flip every switch up */
export function FusePanel({ T, onClose, onFixed }: { T: GStrings; title: string; onClose: () => void; onFixed: () => void }) {
  const [sw, setSw] = useState(() => {
    const a = Array.from({ length: 5 }, () => Math.random() < 0.5);
    if (a.every(Boolean)) a[2] = false;
    return a;
  });
  const fixedRef = useRef(onFixed);
  fixedRef.current = onFixed;
  const allOn = sw.every(Boolean);
  useEffect(() => {
    if (allOn) { const t = setTimeout(() => fixedRef.current(), 350); return () => clearTimeout(t); }
  }, [allOn]);
  return (
    <Sheet title={T.lightsOut} icon={<AppIcon name="bolt" />} help={T.fuseHelp} onClose={onClose} width={420}>
      <div style={{ display: "flex", justifyContent: "space-around", padding: "14px 6px", border: "3px solid #0e1113", borderRadius: 6, background: "#1b2023" }}>
        {sw.map((on, i) => (
          <button key={i} type="button" aria-pressed={on} onClick={() => { setSw((a) => a.map((x, k) => (k === i ? !x : x))); sfx.step(); }}
            style={{ width: 44, height: 100, border: "3px solid #0e1113", borderRadius: 6, background: "#3b4349", position: "relative", cursor: "pointer" }}>
            <span style={{ position: "absolute", left: 4, right: 4, height: 40, top: on ? 6 : 48, borderRadius: 4, border: "3px solid #0e1113", background: on ? "#7bbf5a" : "#e23d4f", transition: "top .12s" }} />
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/* the phone's inbox: which messages matter in class and which ones only distract */
const INBOX: [from: string, text: string, keep: boolean][] = [
  ["Your teacher", "The test starts in five minutes.", true], ["School office", "Class is in room 12 today.", true], ["Mom", "I will pick you up at six.", true], ["Your partner", "Can you bring our poster?", true], ["Library", "Your book is ready.", true], ["Study group", "We are meeting after class.", true],
  ["VidTok", "A cat is playing the piano! Watch now.", false], ["Candy Farm", "Your carrots miss you. Come back!", false], ["Shop24", "Only today: 90% off sunglasses!", false], ["ChatterBox", "27 people liked your lunch.", false], ["GameZone", "You won 3 free spins!", false], ["PicPic", "Someone you don't know posted a photo.", false]
];
export function WifiPanel({ T, onClose, onFixed }: { T: GStrings; onClose: () => void; onFixed: () => void }) {
  const list = useMemo(() => shuffle([...shuffle(INBOX.filter((x) => x[2])).slice(0, 2), ...shuffle(INBOX.filter((x) => !x[2])).slice(0, 3)]), []);
  const [i, setI] = useState(0);
  const [bad, setBad] = useState(0);
  const m = list[i];
  const answer = (keep: boolean) => {
    if (keep !== m[2]) { sfx.wrong(); setBad((n) => n + 1); return; }
    sfx.step();
    if (i + 1 >= list.length) onFixed(); else setI(i + 1);
  };
  return (
    <Sheet title={T.wifi} icon={<AppIcon name="phone" />} accent="#7fd0f2" help={T.wifiHelp} onClose={onClose}>
      <div style={{ display: "flex", gap: 5, marginBottom: 12 }}>{list.map((_, k) => <span key={k} style={{ flex: 1, height: 9, borderRadius: 3, border: "2px solid #0e1113", background: k < i ? "#7bbf5a" : k === i ? "#f5c518" : "#1b2023" }} />)}</div>
      <div key={i + "-" + bad} style={{ padding: "16px 16px", border: "3px solid #0e1113", borderRadius: 12, background: "#f2efe6", color: "#0e1113", animation: bad ? "imp-shake .25s 2" : "imp-popIn .2s", minHeight: 92 }}>
        <div style={{ fontWeight: 800, fontSize: 15 }}>{m[0]}</div>
        <div style={{ fontSize: 19, lineHeight: 1.35, marginTop: 4 }}>{m[1]}</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 14 }}>
        <button type="button" className="btn btn-r" onClick={() => answer(false)}><AppIcon name="mute" /> {T.mute1}</button>
        <button type="button" className="btn btn-g" onClick={() => answer(true)}><AppIcon name="check" /> {T.keep}</button>
      </div>
    </Sheet>
  );
}

/* during the storm the good students' phones keep popping up things (only decoration: it never blocks a button) */
export function NotificationRain() {
  const items = useRef(shuffle(INBOX.filter((x) => !x[2])).slice(0, 5).map((x, i) => ({ x, left: (i * 23) % 62, delay: i * 0.9 }))).current;
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }} aria-hidden>
      {items.map((n, i) => (
        <div key={i} style={{ position: "absolute", left: n.left + "%", top: 0, width: 190, padding: "8px 10px", border: "3px solid #0e1113", borderRadius: 12, background: "rgba(242,239,230,0.94)", color: "#0e1113", animation: `imp-notif 4.5s linear ${n.delay}s infinite both` }}>
          <div style={{ fontWeight: 800, fontSize: 12 }}>{n.x[0]}</div>
          <div style={{ fontSize: 12.5, lineHeight: 1.25 }}>{n.x[1]}</div>
        </div>
      ))}
    </div>
  );
}

export function AttendancePanel({ T, es, map, count, onClose }: { T: GStrings; es: boolean; map: GameMap; count: () => Record<string, number>; onClose: () => void }) {
  const [n, setN] = useState(count);
  const get = useRef(count);
  get.current = count;
  useEffect(() => { const iv = setInterval(() => setN(get.current()), 1000); return () => clearInterval(iv); }, []);
  const places = [...map.rooms, map.spec.hall];
  return (
    <Sheet title={T.attendance} icon={<AppIcon name="team" />} accent="#8fd14f" help={T.attendanceHelp} onClose={onClose} width={620}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 6 }}>
        {places.map((r) => {
          const k = n[r.id] || 0;
          return (
            <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 9px", border: "2px solid #0e1113", borderLeft: `6px solid ${r.accent}`, borderRadius: 4, background: k ? "#3b4349" : "#1b2023", opacity: k ? 1 : 0.62 }}>
              <span style={{ flex: 1, fontSize: 13.5, fontWeight: 700, lineHeight: 1.15 }}>{es ? r.es : r.en}</span>
              <span style={{ font: "400 20px 'Archivo Black',sans-serif", color: k ? "#8fd14f" : "rgba(242,239,230,0.4)" }}>{k}</span>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

/* a delivery: the clue describes the room without naming it */
export function ErrandPanel({ T, es, map, station, clue, onTake, onClose }: { T: GStrings; es: boolean; map: GameMap; station: Station; clue: string; onTake: () => void; onClose: () => void }) {
  const from = map.place(station.room);
  return (
    <Sheet title={station.label} icon={<AppIcon name="package" />} accent={from.accent} help={T.errandHow} onClose={onClose}>
      <div style={{ padding: "18px 18px", border: "3px solid #0e1113", borderRadius: 6, background: "#f2efe6", color: "#0e1113", backgroundImage: "repeating-linear-gradient(0deg,transparent 0 30px,rgba(58,91,199,0.18) 30px 32px)" }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#7d2f16" }}>{es ? from.es : from.en}</div>
        <div style={{ fontSize: 21, lineHeight: 1.5, fontWeight: 600 }}>{clue}</div>
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
        <button type="button" className="btn btn-s" onClick={() => speak(clue)} aria-label="Listen"><AppIcon name="speaker" /></button>
        <button type="button" className="btn btn-y" style={{ flex: 1 }} onClick={onTake}>{T.errandTake}</button>
      </div>
    </Sheet>
  );
}
