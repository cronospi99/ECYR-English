import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Relay, makeId, type NetStatus } from "@/lib/relay";
import type { EmoteMsg, FromHost, Look, PosMsg, PublicState, Secret, ToHost, VentFx } from "./types";
import { g, type GStrings } from "./i18n";
import { COLORS, EXTRAS, FACES, HATS, LABELS, LingoBadge, randomLook } from "./Character";
import { dist } from "./map";
import { mapOf } from "./maps";
import { PROTOCOL } from "./types";
import { PlayView, newKeep, type Fx, type Keep, type Mine, type Other } from "./World";
import { missionLabel } from "./labels";
import { forgetSeen, loadPack, splitRef } from "./units";
import { readJob } from "./jobs";
import { overview } from "./render/scene";
import { Center, Countdown, EjectScene, EndScreen, MeetingBoard } from "./Host";
import { ChatFeed, KillScreen, MeetingSplash, SoundToggle } from "./ui";
import { sfx, startSiren, stopSiren, unlockAudio } from "./sfx";
import { load, save } from "../shared/storage";
import { Fit } from "../shared/Fit";
import { useAuth } from "@/store/auth";
import { addLocalCardPoints, lastCard, rankOf, RANKS, setLastCard, useMyCardPoints } from "@/features/cards/api";
import { TEACHERS } from "@/features/cards/teachers";
import { TeacherCardView } from "@/features/cards/CardView";
import { CardPicker } from "@/features/cards/CardPicker";
import { CardGain, CardReveal } from "@/features/cards/CardReveal";
import { RANK_LOOK } from "@/features/cards/ranks";
import type { Lang } from "../shared/proximity";
import { AppIcon } from "@/components/icons";

export function Player({ code, onExit, demo = false, onJoined }: { code: string; onExit: () => void; demo?: boolean; onJoined?: () => void }) {
  const teacher = useMemo(() => new URLSearchParams(location.search).get("teacher") === "1", []);
  const id = useMemo(() => {
    const k = "impostor.pid." + code + (teacher ? ".t" : "");
    let v = load<string>(k, "");
    if (!v) { v = (teacher ? "t-" : "p-") + makeId(); save(k, v); }
    return v;
  }, [code, teacher]);
  /* signed-in ECYR players: default name from the profile, points saved to their account */
  const auth = useAuth((st) => st.profile);
  const uid = useAuth((st) => st.session?.user.id) || undefined;
  const accountName = (auth?.full_name || "").trim().split(/\s+/).slice(0, 2).join(" ").slice(0, 14);
  const profileKey = (teacher ? "impostor.profile.teacher" : "impostor.profile") + (uid ? "." + uid : "");
  const saved = load<{ name: string; look: Look } | null>(profileKey, null);
  const [name, setName] = useState(saved?.name || accountName || (teacher ? "Teacher" : ""));
  useEffect(() => { if (accountName) setName((n) => n || accountName); }, [accountName]);
  const [card, setCardState] = useState(lastCard);
  const [picker, setPicker] = useState(false);
  const mine$ = useMyCardPoints();
  const cardPoints = useRef(mine$.points);
  cardPoints.current = mine$.points;
  const [saveNote, setSaveNote] = useState("");
  const [look, setLook] = useState<Look>(saved?.look || (teacher ? { color: 0, hat: "gradcap", face: "glasses", extra: "lanyard" } : randomLook()));
  const [joined, setJoined] = useState(false);
  const [editing, setEditing] = useState(false);
  const [net, setNet] = useState<NetStatus>("connecting");
  const [pub, setPub] = useState<(PublicState & { at: number }) | null>(null);
  const [secret, setSecret] = useState<(Secret & { at: number }) | null>(null);
  const [toast, setToast] = useState("");
  const [killedBy, setKilledBy] = useState<string | null>(null);
  const [splash, setSplash] = useState<{ reason: string; caller: string; victim?: string } | null>(null);
  const [reward, setReward] = useState<{ points: number; items: Record<string, number>; card: string; before: number } | null>(null);
  const [reveal, setReveal] = useState<{ card: string; points: number; before: number } | null>(null);
  const relay = useRef<Relay | null>(null);
  const others = useRef<Record<string, Other>>({});
  const emotes = useRef<Record<string, { e: string; at: number }>>({});
  const ventFx = useRef<Fx[]>([]);
  const shake = useRef(0);
  const mine = useRef<Mine>({ x: 0, y: 0, dir: 1, m: false });
  /* rooms I walked through since the last meeting: my alibi */
  const route = useRef<string[]>([]);
  const keep = useRef<Keep>(newKeep(-1));
  const profile = useRef({ name, look, teacher, card, uid: demo ? undefined : uid });
  profile.current = { name, look, teacher, card, uid: demo ? undefined : uid };
  const lang: Lang = pub?.settings.lang || (load<string>("impostor.lang.v2", "es") === "en" ? "en" : "es");
  const T = g(lang);
  const pubRef = useRef(pub);
  pubRef.current = pub;
  /* browser tests drive the demo (a room that never leaves this tab) through this */
  if (import.meta.env.DEV || demo) (window as unknown as { __impostor: unknown }).__impostor = { mine, others, secret, pub, stations: mapOf(pub?.settings.map).stations, send: (m: ToHost) => relay.current?.send(m, "host") };

  const send = useCallback((m: ToHost) => relay.current?.send(m, "host"), []);
  const setCard = (c: string) => {
    setCardState(c);
    setLastCard(c);
    if (joined && (!pubRef.current || pubRef.current.phase === "lobby")) send({ k: "look", name, look, card: c });
  };

  useEffect(() => {
    if (!joined) return;
    const r = new Relay(code, id, "player");
    relay.current = r;
    const offS = r.onStatus((st) => {
      setNet(st);
      if (st === "open") r.send({ k: "hello", ...profile.current, v: PROTOCOL } satisfies ToHost, "host");
    });
    const off = r.on((env) => {
      if (env.f === "_sys") {
        if (env.d?.type === "peer-join" && env.d.role === "host") r.send({ k: "hello", ...profile.current, v: PROTOCOL } satisfies ToHost, "host");
        if (env.d?.type === "peer-leave") { const o = others.current[env.d.id]; if (o) o.m = false; }
        return;
      }
      const m = env.d as FromHost | PosMsg | EmoteMsg | VentFx;
      if (!m) return;
      if (m.k === "pos") {
        const o = others.current[env.f];
        const jump = !o || Math.hypot(o.x - m.x, o.y - m.y) > 300;
        others.current[env.f] = { x: m.x, y: m.y, dir: m.dir, m: m.m, v: m.v, dx: jump ? m.x : o.dx, dy: jump ? m.y : o.dy, at: performance.now() };
        return;
      }
      if (m.k === "emote") { emotes.current[env.f] = { e: String(m.e).slice(0, 4), at: performance.now() }; return; }
      if (m.k === "ventfx") { ventFx.current.push({ x: m.x, y: m.y, at: performance.now() }); return; }
      const now = Date.now();
      if (m.k === "state") setPub({ ...m.s, at: now });
      if (m.k === "secret") setSecret({ ...m.s, at: now });
      if (m.k === "teleport") {
        /* a short hop during play is the elimination lunge; everything else is a change of scene */
        const wasPlay = pubRef.current?.phase === "play" && mine.current.x !== 0 && dist(mine.current, m) < 260;
        mine.current.x = m.x; mine.current.y = m.y; mine.current.v = undefined;
        if (wasPlay) { shake.current = performance.now(); sfx.kill(); }
      }
      if (m.k === "killed") {
        if (pubRef.current?.phase === "play") { setKilledBy(m.by || ""); sfx.killed(); setTimeout(() => setKilledBy(null), 3200); }
      }
      if (m.k === "toast") { setToast(m.text); setTimeout(() => setToast(""), 3500); }
      if (m.k === "reward") {
        /* points go to the card this player trains; demo games are never saved. Guests keep
           them on this device; signed-in players get them in their ECYR account (the host
           saves them) and we mirror them locally right away so the rank shows at once. */
        const c = profile.current.card;
        const before = cardPoints.current[c] ?? 0;
        const fresh = demo || m.points <= 0 || addLocalCardPoints(c, m.points, m.id, profile.current.uid || "guest");
        if (fresh) {
          setReward({ points: m.points, items: m.items, card: c, before });
          setSaveNote(demo ? "demo" : profile.current.uid ? (m.points > 0 ? "saving" : "") : "local");
          const after = before + m.points;
          if (!demo && RANKS.indexOf(rankOf(after)) > RANKS.indexOf(rankOf(before))) setTimeout(() => setReveal({ card: c, points: after, before }), 3200);
        }
      }
      if (m.k === "cards") setSaveNote(m.saved ? "saved" : m.note === "migration" ? "local" : "failed");
    });
    return () => { off(); offS(); r.close(); };
  }, [joined, code, id]);

  /* phase transitions → splash screens and sounds */
  const phaseKey = pub ? pub.phase + (pub.meeting ? ":" + pub.meeting.reason + pub.meeting.caller : "") : "";
  useEffect(() => {
    if (!pub) return;
    if (pub.phase === "meeting" && pub.meeting && pub.meeting.stage === "talk") {
      setSplash({ reason: pub.meeting.reason, caller: pub.meeting.caller, victim: pub.meeting.victim });
      if (pub.meeting.reason === "report") sfx.report(); else sfx.meeting();
      const t = setTimeout(() => setSplash(null), 2600);
      return () => clearTimeout(t);
    }
    if (pub.phase === "eject") sfx.eject();
    if (pub.phase === "end") {
      const myRole = pub.players.find((p) => p.id === id)?.role;
      if (pub.winner && myRole === pub.winner) sfx.win(); else sfx.lose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseKey]);

  useEffect(() => {
    if (pub?.phase === "reveal" && secret) sfx.reveal(secret.role === "impostor");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase === "reveal" && !!secret]);

  /* the role card is on screen for a few seconds: paint the map and fetch the questions meanwhile */
  const mapId = pub?.settings.map;
  useEffect(() => {
    if (pub?.phase === "eject") route.current = [];
    if (!pub || (pub.phase !== "reveal" && pub.phase !== "lobby")) return;
    if (pub.phase === "reveal") forgetSeen();
    route.current = [];
    const v = overview(mapOf(mapId), 0.16, false);
    let t: ReturnType<typeof setTimeout>;
    const go = () => { if (!v.step(6)) t = setTimeout(go, 30); };
    t = setTimeout(go, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, mapId]);
  const jobRefs = secret ? Object.values(secret.jobs || {}).map(readJob).filter((j) => j && j.kind !== "errand").map((j) => splitRef(j!.ref).level).join() : "";
  useEffect(() => { new Set(jobRefs.split(",").filter(Boolean)).forEach((l) => void loadPack(l as "A1").catch(() => {})); }, [jobRefs]);

  /* sabotage alarm sound */
  const alarmOn = pub?.phase === "play" && pub.sabotage?.kind === "alarm";
  const lightsOn = pub?.phase === "play" && (pub.sabotage?.kind === "lights" || pub.sabotage?.kind === "wifi");
  useEffect(() => {
    if (alarmOn) { sfx.sabotage(); startSiren(); return () => stopSiren(); }
  }, [alarmOn]);
  const prevSab = useRef(false);
  useEffect(() => {
    const active = !!(alarmOn || lightsOn);
    if (lightsOn) sfx.sabotage();
    if (prevSab.current && !active && pub?.phase === "play") sfx.fixed();
    prevSab.current = active;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alarmOn, lightsOn]);

  const saveProfile = () => {
    unlockAudio();
    save(profileKey, { name, look });
    if (joined) send({ k: "look", name, look, card });
    else onJoined?.();
    setJoined(true);
    setEditing(false);
  };

  if (!joined || editing) {
    return (
      <>
        <Customize T={T} lang={lang} code={code} name={name} setName={setName} look={look} setLook={setLook} onSave={saveProfile} joined={joined} onExit={onExit} teacher={teacher}
          card={card} cardPoints={mine$.points[card] ?? 0} onCard={() => setPicker(true)} />
        {picker && <CardPicker value={card} points={mine$.points} onPick={(c) => { setCard(c); setPicker(false); }} onClose={() => setPicker(false)} title={T.trainCard} subtitle={T.trainHelp} />}
      </>
    );
  }

  /* the projector still runs the previous version of the game (its page was open during an update) */
  if (pub && (pub.v || 1) < PROTOCOL) return <div className="page"><Center><div style={{ fontSize: 56, color: "#f5c518" }}><AppIcon name="projector" size={56} /></div><p className="lead" style={{ textAlign: "center" }}>{T.updateHost}</p></Center></div>;

  const meP = pub?.players.find((p) => p.id === id);
  const toastText = toast ? (T as unknown as Record<string, string>)[toast] || toast : "";
  const killer = killedBy ? pub?.players.find((p) => p.id === killedBy) : undefined;

  return (
    <div className="page">
      {net !== "open" && <Banner text={net === "closed" ? T.replaced : T.offline} />}
      {toastText && <Banner text={toastText} color="#f07a1a" />}
      {killedBy !== null && <KillScreen T={T} victim={look} killer={killer} />}
      {splash && pub && <MeetingSplash T={T} pub={pub} {...splash} />}
      {reveal && <CardReveal cardId={reveal.card} points={reveal.points} before={reveal.before} onDone={() => setReveal(null)} />}
      {picker && <CardPicker value={card} points={mine$.points} onPick={(c) => { setCard(c); setPicker(false); }} onClose={() => setPicker(false)} title={T.trainCard} subtitle={T.trainHelp} />}

      {pub && pub.phase === "play" ? (
        <PlayView key={pub.round} T={T} lang={lang} me={id} pub={pub} secret={secret} relay={relay} others={others} mine={mine} send={send}
          alive={!!meP?.alive} emotes={emotes} ventFx={ventFx} shake={shake} route={route} keep={keep} />
      ) : (
      <Fit>
      {!pub || pub.phase === "lobby" ? (
        <Center>
          <div className="kicker">{T.academy}</div>
          <LingoBadge look={look} size={140} seed={id} happy />
          <div style={{ font: "400 30px 'Archivo Black',sans-serif", textTransform: "uppercase", textShadow: "3px 3px 0 #0e1113" }}>{teacher ? <><AppIcon name="gradcap" />{" "}</> : ""}{name}</div>
          <p className="lead" style={{ textAlign: "center" }}>{pub ? T.ready : T.connecting}</p>
          {pub && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, justifyContent: "center", maxWidth: 360 }}>
              {pub.players.filter((p) => p.id !== id).map((p) => <LingoBadge key={p.id} look={p.look} size={34} seed={p.id} />)}
            </div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-s" onClick={() => setEditing(true)}>{T.customize}</button>
            <CardButton T={T} card={card} points={mine$.points[card] ?? 0} onClick={() => setPicker(true)} disabled={!!pub && pub.phase !== "lobby"} />
            <SoundToggle T={T} />
          </div>
        </Center>
      ) : pub.phase === "reveal" ? (
        <RoleCard T={T} lang={lang} secret={secret} pub={pub} me={id} />
      ) : pub.phase === "meeting" ? (
        <MeetingPhone T={T} lang={lang} me={id} pub={pub} secret={secret} send={send} route={route.current} />
      ) : pub.phase === "eject" ? (
        <Center><div style={{ width: "100%" }}><EjectScene pub={pub} lang={lang} /></div></Center>
      ) : (
        <>
          {reward && (
            <div style={{ padding: "16px 16px 0", display: "flex", justifyContent: "center" }}>
              <div className="plate" style={{ width: "min(1000px,100%)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14, animation: "imp-popIn .4s" }}>
                <div style={{ font: "400 44px 'Archivo Black',sans-serif", color: "#f5c518", textShadow: "3px 3px 0 #0e1113" }}>+{reward.points}</div>
                <div style={{ flex: 1, minWidth: 180 }}>
                  <div className="lbl lbl-y" style={{ marginBottom: 4 }}>{T.pointsGame}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {Object.entries(reward.items).map(([k, v]) => <span key={k} className="tag" style={{ color: "#f2efe6" }}>{T.reasons[k] || k} +{v}</span>)}
                  </div>
                </div>
              </div>
            </div>
          )}
          {reward && reward.points > 0 && (
            <div style={{ padding: "12px 16px 0", display: "flex", justifyContent: "center" }}>
              <div style={{ width: "min(1000px,100%)", animation: "imp-popIn .4s .2s both" }}>
                <CardGain cardId={reward.card} before={reward.before} gained={reward.points}
                  note={saveNote === "demo" ? T.cardsDemo : saveNote === "saved" ? T.cardsSaved : saveNote === "saving" ? T.cardsSaving : saveNote === "local" ? T.cardsLocal : saveNote === "failed" ? T.cardsFailed : undefined} />
              </div>
            </div>
          )}
          <EndScreen pub={pub} lang={lang} />
        </>
      )}
      </Fit>
      )}
    </div>
  );
}

function Banner({ text, color = "#b4441f" }: { text: string; color?: string }) {
  return <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 90, padding: "8px 12px", background: color, color: "#0e1113", borderBottom: "3px solid #0e1113", font: "700 13px 'Space Mono',monospace", textAlign: "center" }}>{text}</div>;
}

/* lobby chip: the character card this player trains (opens the picker) */
function CardButton({ T, card, points, onClick, disabled, wide }: { T: GStrings; card: string; points: number; onClick: () => void; disabled?: boolean; wide?: boolean }) {
  const c = TEACHERS.find((x) => x.id === card) || TEACHERS[0];
  const L = RANK_LOOK[rankOf(points)];
  return (
    <button type="button" className="btn btn-d" onClick={onClick} disabled={disabled} title={T.trainCard}
      style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 12px 6px 6px", textTransform: "none", letterSpacing: 0, textAlign: "left", width: wide ? "100%" : undefined }}>
      <TeacherCardView card={c} points={points} width={40} animate={false} showRank={false} />
      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ font: "700 10px 'Space Mono',monospace", letterSpacing: "0.12em", textTransform: "uppercase", color: "rgba(242,239,230,0.6)" }}><AppIcon name="cards" /> {T.trainCard}</span>
        <span style={{ font: "400 15px 'Archivo Black',sans-serif", color: "#f2efe6" }}>{c.name}</span>
        <span style={{ font: "700 11px 'Space Mono',monospace", color: L.accent }}>{L.label} · ★ {points}</span>
      </span>
    </button>
  );
}

function Customize({ T, lang, code, name, setName, look, setLook, onSave, joined, onExit, teacher, card, cardPoints, onCard }: { T: GStrings; lang: Lang; code: string; name: string; setName: (s: string) => void; look: Look; setLook: (l: Look) => void; onSave: () => void; joined: boolean; onExit: () => void; teacher: boolean; card: string; cardPoints: number; onCard: () => void }) {
  const chip = (key: "hat" | "face" | "extra", list: readonly string[]) => (
    <div className="row" style={{ gap: 6 }}>
      {list.map((v) => (
        <button key={v} type="button" className={"opt " + (look[key] === v ? "on" : "off")} style={{ padding: "7px 10px", fontSize: 12, letterSpacing: 0, textTransform: "none" }} onClick={() => { setLook({ ...look, [key]: v }); sfx.pop(); }}>{LABELS[v]?.[lang] || v}</button>
      ))}
    </div>
  );
  return (
    <div className="page">
      <div className="hdr">
        <div className="hdr-row">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}><div className="hdr-logo">?</div><div className="hdr-title">ECYR English</div></div>
          <span className="tag" style={{ color: "#f5c518" }}>{teacher ? <><AppIcon name="gradcap" /> {T.teacherBadge} · </> : ""}{T.code} {code}</span>
        </div>
        <div className="hazard" />
      </div>
      <Fit>
      <div className="cust" style={{ padding: "18px 16px 20px", maxWidth: 560, width: "100%", margin: "0 auto" }}>
        <div className="lbl lbl-y c-lbl">{T.customize}</div>
        <div className="c-prev" style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div className="well" style={{ padding: 10, background: "radial-gradient(circle at 50% 70%,#3b4349,#1b2023)" }}><LingoBadge look={look} size={110} happy /></div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
            <input className="field" value={name} maxLength={14} placeholder={T.yourName} onChange={(e) => setName(e.target.value)} autoFocus={!name} />
            <button type="button" className="btn btn-o btn-sm" onClick={() => { setLook(randomLook()); sfx.pop(); }}><AppIcon name="dice" /> {lang === "es" ? "Aleatorio" : "Random"}</button>
            <CardButton T={T} card={card} points={cardPoints} onClick={onCard} wide />
          </div>
        </div>
        <div className="c-color">
          <div className="lbl" style={{ marginBottom: 8 }}>{T.color}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(8,1fr)", gap: 6 }}>
            {COLORS.map((c, i) => (
              <button key={c.name} type="button" title={c.name} onClick={() => { setLook({ ...look, color: i }); sfx.pop(); }}
                style={{ aspectRatio: "1", border: "3px solid #0e1113", borderRadius: 6, background: c.c, cursor: "pointer", boxShadow: look.color === i ? "0 0 0 3px #f5c518" : "0 3px 0 #0e1113" }} />
            ))}
          </div>
        </div>
        <div className="c-hat"><div className="lbl" style={{ marginBottom: 8 }}>{T.hat}</div>{chip("hat", HATS)}</div>
        <div className="c-face"><div className="lbl" style={{ marginBottom: 8 }}>{T.face}</div>{chip("face", FACES)}</div>
        <div className="c-extra"><div className="lbl" style={{ marginBottom: 8 }}>{T.extra}</div>{chip("extra", EXTRAS)}</div>
        <div className="c-btns" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-y btn-big" disabled={!name.trim()} onClick={onSave}>{joined ? T.saveLook : T.join}</button>
          {!joined && <button type="button" className="btn btn-s" onClick={onExit}>{T.home}</button>}
        </div>
      </div>
      </Fit>
    </div>
  );
}

function RoleCard({ T, lang, secret, pub, me }: { T: GStrings; lang: Lang; secret: Secret | null; pub: PublicState; me: string }) {
  if (!secret) return <Center><p className="lead">{T.connecting}</p></Center>;
  const imp = secret.role === "impostor";
  const partners = pub.players.filter((p) => secret.partners.indexOf(p.id) !== -1);
  const mine = pub.players.find((p) => p.id === me);
  const map = mapOf(pub.settings.map), es = lang === "es";
  return (
    <Center>
      <div style={{ display: "flex", gap: 6, alignItems: "flex-end", animation: "imp-popIn .5s" }}>
        {mine && <LingoBadge look={mine.look} size={96} seed={me} scared={imp} happy={!imp} />}
        {partners.map((p) => <LingoBadge key={p.id} look={p.look} size={70} seed={p.id} />)}
      </div>
      <div style={{ width: "min(520px,100%)", border: "4px solid #0e1113", borderRadius: 8, background: imp ? "#7d2f16" : "#2b3236", boxShadow: "0 8px 0 #0e1113", overflow: "hidden", animation: "imp-popIn .4s" }}>
        <div style={{ height: 12, backgroundImage: `repeating-linear-gradient(45deg,${imp ? "#f07a1a" : "#f5c518"} 0 11px,#0e1113 11px 22px)` }} />
        <div style={{ padding: "22px 20px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div className="lbl" style={{ color: "#f2efe6" }}>{T.youAre}</div>
          <div style={{ fontSize: 64, lineHeight: 1, animation: "imp-bob 1.4s ease-in-out infinite", color: imp ? "#f07a1a" : "#7bbf5a" }}><AppIcon name={imp ? "phone" : "books"} size={64} /></div>
          <div style={{ font: "400 clamp(28px,8vw,40px) 'Archivo Black',sans-serif", lineHeight: 1.05, textTransform: "uppercase", color: imp ? "#f07a1a" : "#7bbf5a", textShadow: "3px 3px 0 #0e1113" }}>{imp ? T.impostor : T.crew}</div>
          <div style={{ fontSize: 16, color: "rgba(242,239,230,0.8)" }}>{imp ? T.impGoal : T.crewGoal}</div>
          <div className="tag" style={{ color: "#f5c518" }}><AppIcon name="map" /> {es ? map.spec.es : map.spec.en}</div>
          <div className="well" style={{ padding: "8px 12px", textAlign: "left", width: "100%" }}>
            <div className="lbl" style={{ marginBottom: 4 }}><AppIcon name="target" /> {imp ? T.fakeMissions : T.yourMissions}: {secret.tasks.length} {T.ofOnMap.replace("{n}", String(map.stations.length))}</div>
            <div style={{ fontSize: 13, lineHeight: 1.5 }}>
              {secret.tasks.map((sid) => { const st = map.station(sid); if (!st) return null; const m = missionLabel(map, st, secret.jobs?.[sid], es); return <div key={sid}><span style={{ color: m.accent }}>■</span> {m.place}: {m.text}{m.unit ? <span style={{ color: "rgba(242,239,230,0.6)" }}> ({m.unit})</span> : null}</div>; })}
            </div>
          </div>
          {partners.length > 0 && <div style={{ fontSize: 15 }}>{T.partner}: <b>{partners.map((p) => p.name).join(", ")}</b></div>}
        </div>
      </div>
    </Center>
  );
}

/* ---------------- meeting on the phone: discuss in the chat, then vote ---------------- */

const PHRASES: { en: string; needs?: "p" | "r" }[] = [
  { en: "I suspect {p}.", needs: "p" },
  { en: "{p} is acting sus!", needs: "p" },
  { en: "I saw {p} near the body.", needs: "p" },
  { en: "{p} was with me.", needs: "p" },
  { en: "{p} is safe.", needs: "p" },
  { en: "{p} was on their phone!", needs: "p" },
  { en: "Where were you, {p}?", needs: "p" },
  { en: "I was in the {r}.", needs: "r" },
  { en: "Who called the meeting?" },
  { en: "I didn't see anything." },
  { en: "Let's skip this vote." }
];
/* more ways to say it, by level: they practise the past, contrast and speculation */
const MORE: Record<0 | 1 | 2, typeof PHRASES> = {
  0: [{ en: "I went to the {r}.", needs: "r" }, { en: "I was doing my missions." }, { en: "I was with {p}.", needs: "p" }],
  1: [{ en: "I was doing a mission in the {r} when it happened.", needs: "r" }, { en: "I saw {p} running away from the {r}.", needs: "p" }, { en: "Have you finished your missions, {p}?", needs: "p" }],
  2: [{ en: "It can't have been {p}, because we were together.", needs: "p" }, { en: "It must have been {p}.", needs: "p" }, { en: "I'd been in the {r} for a while when the alarm rang.", needs: "r" }]
};

function MeetingPhone({ T, lang, me, pub, secret, send, route }: { T: GStrings; lang: Lang; me: string; pub: PublicState & { at: number }; secret: Secret | null; send: (m: ToHost) => void; route: string[] }) {
  const m = pub.meeting!;
  const map = mapOf(pub.settings.map), lv = pub.settings.level;
  const phrases = [...PHRASES, ...MORE[lv === "A1" || lv === "A2" ? 0 : lv === "B1" || lv === "Mixed" ? 1 : 2]];
  /* a phrase can need a player and then a room */
  const [, setWho] = useState("");
  const iAmReady = m.ready?.includes(me);
  const nReady = m.ready?.length || 0, nAlive = pub.players.filter((p) => p.alive && p.connected).length;
  const [now, setNow] = useState(Date.now());
  const [pending, setPending] = useState<typeof PHRASES[number] | null>(null);
  const [free, setFree] = useState("");
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(iv); }, []);
  const alive = !!pub.players.find((p) => p.id === me)?.alive;
  const myVote = m.voted.indexOf(me) !== -1 ? "x" : undefined;
  const [localVote, setLocalVote] = useState<string | undefined>();
  const msLeft = Math.max(0, m.msLeft - (now - pub.at));
  const imp = secret?.role === "impostor";
  const say = (text: string) => { send({ k: "chat", text }); sfx.pop(); setPending(null); setWho(""); };
  const pickWho = (ph: typeof PHRASES[number], name: string) => { const t = ph.en.replace("{p}", name); if (t.includes("{r}")) { setPending({ en: t, needs: "r" }); setWho(name); } else say(t); };
  const pickPhrase = (ph: typeof PHRASES[number]) => (ph.needs ? setPending(ph) : say(ph.en));

  return (
    <div className="mtg" style={{ padding: "16px 14px 20px" }}>
      <div className="mtg-col">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div className="kicker" style={{ background: m.reason === "report" ? "#e23d4f" : "#f07a1a" }}>{m.reason === "report" ? T.bodyFound : m.reason === "emergency" ? T.emergencyCalled : T.teacherCalled}</div>
        <Countdown ms={msLeft} />
      </div>
      {secret && <div className="tag" style={{ color: imp ? "#f07a1a" : "#7bbf5a", alignSelf: "flex-start", fontSize: 12 }}><AppIcon name={imp ? "phone" : "books"} /> {imp ? T.impostor : T.crew}</div>}
      <h2 className="h2" style={{ fontSize: 24, margin: 0 }}>{m.stage === "talk" ? T.talkStage : m.stage === "vote" ? T.voteStage : T.result}</h2>
      {m.room && m.victim && <div style={{ fontSize: 15 }}><AppIcon name="pin" /> <b style={{ color: "#f0947a" }}>{pub.players.find((p) => p.id === m.victim)?.name}</b> · {T.foundIn}: <b>{map.place(m.room).en}</b></div>}
      {route.length > 0 && alive && m.stage !== "result" && <div className="well" style={{ padding: "8px 10px", fontSize: 13.5, lineHeight: 1.45 }}><b style={{ color: "#f5c518" }}>{T.yourRoute}:</b> {route.map((r) => map.place(r).en).join(" ➜ ")}</div>}
      {m.stage === "talk" && alive && <div style={{ fontSize: 14, color: "rgba(242,239,230,0.7)" }}>{T.talkHelp}</div>}
      {m.stage === "talk" && alive && <div style={{ display: "flex", alignItems: "center", gap: 10 }}><button type="button" className={"btn btn-sm " + (iAmReady ? "btn-g" : "btn-s")} disabled={iAmReady} onClick={() => { send({ k: "ready" }); sfx.vote(); }}>{iAmReady ? "✓ " : ""}{T.readyVote}</button><span style={{ fontSize: 13, color: "rgba(242,239,230,0.7)" }}>{nReady}/{nAlive} {T.readyCount}</span></div>}
      {!alive && <div className="tag" style={{ alignSelf: "flex-start" }}>{T.ghost}</div>}
      <MeetingBoard pub={pub} lang={lang} me={me} myVote={localVote || myVote} onVote={alive ? (t) => { setLocalVote(t); send({ k: "vote", target: t }); sfx.vote(); } : undefined} />
      {m.stage === "vote" && alive && !myVote && !localVote && (
        <button type="button" className="btn btn-s" onClick={() => { setLocalVote("skip"); send({ k: "vote", target: "skip" }); sfx.vote(); }}>{T.skipVote}</button>
      )}
      </div>

      <div className="mtg-col">
      <div className="plate" style={{ padding: "12px 12px 14px" }}>
        <div className="lbl lbl-y" style={{ marginBottom: 8 }}><AppIcon name="chat" /> {T.chat}</div>
        <ChatFeed pub={pub} me={me} max={8} />
        {alive && m.stage !== "result" && (
          <div style={{ marginTop: 10 }}>
            {pending ? (
              <div>
                <div className="lbl" style={{ marginBottom: 6 }}>{pending.needs === "p" ? T.pickPlayer : T.pickRoom}</div>
                <div className="row" style={{ gap: 6 }}>
                  {pending.needs === "p"
                    ? pub.players.filter((p) => p.id !== me && p.alive).map((p) => (
                      <button key={p.id} type="button" className="opt off" style={{ padding: "6px 10px", fontSize: 13, textTransform: "none", letterSpacing: 0 }} onClick={() => pickWho(pending, p.name)}>{p.name}</button>
                    ))
                    : [...map.rooms].sort((a, b) => route.lastIndexOf(b.id) - route.lastIndexOf(a.id)).map((r) => (
                      <button key={r.id} type="button" className="opt off" style={{ padding: "6px 10px", fontSize: 13, textTransform: "none", letterSpacing: 0, boxShadow: route.includes(r.id) ? "0 4px 0 #0e1113, inset 0 0 0 2px #f5c518" : undefined }} onClick={() => say(pending.en.replace("{r}", r.en))}>{r.en}</button>
                    ))}
                  <button type="button" className="opt off" style={{ padding: "6px 10px", fontSize: 13 }} onClick={() => { setPending(null); setWho(""); }}>✕</button>
                </div>
              </div>
            ) : (
              <div className="row" style={{ gap: 6 }}>
                {phrases.map((ph) => (
                  <button key={ph.en} type="button" className="opt off" style={{ padding: "6px 10px", fontSize: 13, textTransform: "none", letterSpacing: 0 }} onClick={() => pickPhrase(ph)}>
                    {ph.en.replace("{p}", "…").replace("{r}", "…")}
                  </button>
                ))}
              </div>
            )}
            {pub.settings.chat === "free" && (
              <form onSubmit={(e) => { e.preventDefault(); if (free.trim()) { say(free.trim()); setFree(""); } }} style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <input className="field" value={free} maxLength={80} placeholder={T.chatPh} onChange={(e) => setFree(e.target.value)} style={{ fontSize: 15, padding: "9px 10px" }} />
                <button type="submit" className="btn btn-y btn-sm" disabled={!free.trim()}>{T.sendChat}</button>
              </form>
            )}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
