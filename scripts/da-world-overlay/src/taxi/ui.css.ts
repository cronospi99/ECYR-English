/** Taxi Rush — the retro arcade look of every screen (injected once). */
export const TAXI_CSS = /* css */ `
@import url('https://fonts.googleapis.com/css2?family=Bungee&family=Bungee+Shade&family=Racing+Sans+One&family=Russo+One&family=Rubik:wght@500;700;900&display=swap');
.tx { position: fixed; inset: 0; z-index: 60; pointer-events: none; font-family: 'Rubik', system-ui, sans-serif; color: #fff; user-select: none; -webkit-user-select: none; }
.tx * { box-sizing: border-box; }
.tx button { pointer-events: auto; font-family: inherit; cursor: pointer; }
.tx .big { font-family: 'Bungee', 'Rubik', sans-serif; letter-spacing: .02em; }
.tx .outline { -webkit-text-stroke: 3px #10131a; paint-order: stroke fill; text-shadow: 0 5px 0 #10131a; }

/* ---------- setup (one screen, no scroll) ---------- */
.tx-setup { position: absolute; inset: 0; height: 100dvh; pointer-events: auto; overflow: hidden; touch-action: none; overscroll-behavior: none; background:
  radial-gradient(90% 70% at 70% 10%, rgba(255,210,26,.28), transparent 60%),
  radial-gradient(60% 60% at 10% 90%, rgba(232,56,79,.18), transparent 70%),
  repeating-linear-gradient(115deg, rgba(255,255,255,.025) 0 2px, transparent 2px 9px),
  linear-gradient(180deg, #17181c, #0b0b0d); }
.tx-setup::after { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 8px; background: repeating-linear-gradient(135deg, #ffd21a 0 18px, #0b0b0c 18px 36px); z-index: 2; pointer-events: none; }
.tx-wrap { position: relative; height: 100%; max-width: 1180px; margin: 0 auto; display: grid; gap: clamp(6px, 1.6dvh, 16px) clamp(10px, 2.4vw, 28px);
  padding: calc(14px + env(safe-area-inset-top)) calc(clamp(10px, 2.4vw, 28px) + env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) calc(clamp(10px, 2.4vw, 28px) + env(safe-area-inset-left));
  grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-areas: "head head" "view opts" "view go"; }
@media (orientation: portrait) { .tx-wrap { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 32dvh minmax(0, 1fr) auto; grid-template-areas: "head" "view" "opts" "go"; max-width: 640px; } }
/* the top bar: back on the left, the logo in the middle, customize / class on the right */
.tx-head { grid-area: head; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px; min-height: 0; }
.tx-head > .tx-back { justify-self: start; }
.tx-head-r { justify-self: end; display: flex; gap: 8px; }
.tx-head-r .tx-chip { white-space: nowrap; }
.tx-logo { display: flex; align-items: center; justify-content: center; min-height: 0; }
.tx-logo .tr-logo { margin: 0 0 0 clamp(20px, 6vw, 44px); gap: 4px; filter: drop-shadow(0 6px 0 rgba(0,0,0,.35)); }
.tx-logo .tr-taxi { font-size: clamp(34px, 10dvh, 84px); -webkit-text-stroke-width: 2px; text-shadow: 3px 3px 0 #0b0b0c, 6px 6px 0 #e8384f; }
.tx-logo .tr-rush { font-size: clamp(18px, 5dvh, 44px); border-width: 3px; box-shadow: 4px 4px 0 #0b0b0c; }
.tx-logo .tr-flag { height: clamp(6px, 1.6dvh, 12px); background-size: 10px 10px; }
.tx-logo .tr-tag { display: none; }
.tx-view { grid-area: view; min-height: 0; display: flex; }
.tx-view .tx-card { flex: 1; min-height: 0; display: flex; padding: 6px; }
.tx-opts-main { grid-area: opts; min-height: 0; display: flex; flex-direction: column; justify-content: safe center; gap: clamp(4px, 1.2dvh, 12px); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
.tx-opts-main::-webkit-scrollbar { display: none; }
.tx-setup .tx-opts-main, .tx-setup .tx-opts-main * { touch-action: pan-y; }
.tx-bottom { grid-area: go; display: flex; flex-direction: column; gap: 6px; }
.tx-card { background: #10131a; border: 4px solid #ffd21f; border-radius: 18px; padding: 16px 18px; box-shadow: 6px 6px 0 #e8384f; }
.tx-row { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; align-items: center; }
.tx-lbl { width: 100%; font-weight: 900; font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: #9fb3d9; }
.tx-chip { min-width: 44px; min-height: 44px; border: 3px solid #2b3550; background: #1b2235; color: #fff; border-radius: 12px; padding: 6px 13px; font-weight: 900; font-size: 15px; touch-action: manipulation; }
.tx-chip.on { border-color: #ffd21f; background: #ffd21f; color: #10131a; }
.tx-sw { width: 44px; height: 44px; border-radius: 50%; border: 3px solid #2b3550; padding: 0; touch-action: manipulation; }
.tx-sw.on { border-color: #fff; box-shadow: 0 0 0 3px #ffd21f; transform: scale(1.08); }
.tx-preview { position: relative; flex: 1; min-height: 0; border-radius: 12px; overflow: hidden; background: radial-gradient(circle at 50% 70%, #3a4a6b, #141a29 70%); }
.tx-preview canvas { width: 100% !important; height: 100% !important; display: block; }
.tx-go { width: 100%; min-height: 52px; border: 0; border-radius: 16px; padding: 8px; font: 400 clamp(22px, 3.4vw, 32px) 'Bungee', sans-serif; color: #10131a; background: linear-gradient(#ffe34f, #ffb800); box-shadow: 0 6px 0 #b37400, 0 10px 20px rgba(0,0,0,.4); transform: skewX(-6deg); animation: txPulse 1.2s ease-in-out infinite; touch-action: manipulation; }
.tx-go:active { transform: skewX(-6deg) translateY(4px); box-shadow: 0 2px 0 #b37400; }
.tx-back { min-height: 44px; border: 3px solid #fff; background: rgba(16,19,26,.6); color: #fff; border-radius: 12px; padding: 6px 14px; font-weight: 900; touch-action: manipulation; }
.tx-btns { display: flex; gap: 8px; flex-wrap: wrap; }
.tx-btns .tx-chip { flex: 1 1 auto; }
.tx-note { font-size: 13px; color: #c9d6f2; line-height: 1.4; }
.tx-room { padding: 8px 12px; border-radius: 12px; background: #1b2235; font-weight: 700; font-size: 13px; text-align: center; }
.tx-cust { position: absolute; inset: 0; z-index: 5; display: grid; place-items: center; background: rgba(5,10,25,.8); padding: calc(10px + env(safe-area-inset-top)) 10px calc(10px + env(safe-area-inset-bottom)); }
.tx-cust .tx-card { position: relative; width: min(96vw, 860px); max-height: 100%; overflow-y: auto; padding: 12px 16px 14px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px 22px; align-content: start; overscroll-behavior: contain; }
.tx-cust h2 { grid-column: 1 / -1; margin: 0; padding-right: 54px; font: 400 20px 'Bungee', sans-serif; color: #ffd21f; transform: skewX(-6deg); }
.tx-cust .tx-note { grid-column: 1 / -1; }
.tx-cust-x { position: absolute; right: 10px; top: 8px; width: 46px; height: 46px; border: 3px solid #fff; border-radius: 12px; background: #e8384f; color: #fff; font: 900 20px 'Rubik'; z-index: 1; }
@media (max-height: 520px) and (orientation: landscape) {
  .tx-wrap { gap: 6px 14px; padding-top: calc(12px + env(safe-area-inset-top)); grid-template-columns: minmax(0, .82fr) minmax(0, 1.18fr); }
  .tx-head .tx-back, .tx-head .tx-chip { min-height: 38px; padding: 4px 10px; font-size: 13px; border-radius: 10px; }
  .tx-logo .tr-logo { margin-left: 18px; }
  .tx-shifts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
  .tx-shifts .tx-lbl { grid-column: 1 / -1; }
  .tx-shift { min-height: 0; flex-direction: row; justify-content: flex-start; gap: 6px; padding: 5px 8px; border-width: 2px; border-radius: 10px; }
  .tx-shift b { font-size: 15px; flex: none; }
  .tx-shift span { font-size: 11px; text-align: left; white-space: normal; overflow: visible; flex: 1; }
  .tx-shift i { font-size: 9px; letter-spacing: 0; flex: none; }
  .tx-shift-info { font-size: 11.5px; line-height: 1.3; }
  .tx-lbl { font-size: 10.5px; letter-spacing: .12em; }
  .tx-row.sws { gap: 6px; flex-wrap: nowrap; justify-content: space-between; }
  .tx-sw { width: 30px; height: 30px; flex: 0 0 30px; border-width: 2px; }
  .tx-go { min-height: 46px; font-size: 22px; box-shadow: 0 4px 0 #b37400, 0 8px 16px rgba(0,0,0,.4); }
  .tx-chip { min-height: 38px; padding: 4px 10px; font-size: 13px; }
}
@media (max-height: 520px) and (orientation: landscape) and (max-width: 760px) { .tx-head-r .tx-chip span { display: none; } }
@media (max-height: 500px) and (orientation: landscape) { .tx-row.sws .tx-lbl { display: none; } .tx-logo .tr-taxi { font-size: 7.5dvh; } .tx-logo .tr-rush { font-size: 4dvh; } .tx-logo .tr-flag { height: 5px; } .tx-cust .tx-note { display: none; } .tx-cust .tx-card { padding: 8px 14px 10px; gap: 4px 20px; } .tx-cust h2 { font-size: 17px; } .tx-cust-x { top: 4px; } .tx-cust .tx-lbl { font-size: 11px; } }
@media (orientation: portrait) { .tx-cust .tx-card { grid-template-columns: 1fr; }
  .tx-head { grid-template-columns: auto 1fr auto; grid-template-areas: "b . r" "l l l"; row-gap: 4px; }
  .tx-head > .tx-back { grid-area: b; } .tx-head-r { grid-area: r; } .tx-head .tx-logo { grid-area: l; } }
@media (orientation: portrait) and (max-width: 480px) { .tx-head-r .tx-chip span { display: none; } }

/* ---------- title screen (Dec 2026): the first thing you see, on a PC and on a phone ---------- */
.tx-title { position: absolute; inset: 0; height: 100dvh; overflow: hidden; pointer-events: auto; touch-action: manipulation; background: linear-gradient(180deg, #0d1030 0%, #2a1650 34%, #8a2a5c 55%, #ff7a3a 72%, #ffcf4a 80%); isolation: isolate; }
.tx-title * { touch-action: manipulation; }
.tt-sun { position: absolute; left: 62%; top: 30%; width: min(46vw, 62dvh); aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%; z-index: -3;
  background: linear-gradient(180deg, #fff3a6 0%, #ffd21a 42%, #ff8a3d 70%, #e8384f 100%);
  -webkit-mask: linear-gradient(180deg, #000 52%, transparent 52% 56%, #000 56% 63%, transparent 63% 67%, #000 67% 73%, transparent 73% 78%, #000 78% 83%, transparent 83% 89%, #000 89%);
          mask: linear-gradient(180deg, #000 52%, transparent 52% 56%, #000 56% 63%, transparent 63% 67%, #000 67% 73%, transparent 73% 78%, #000 78% 83%, transparent 83% 89%, #000 89%);
  filter: drop-shadow(0 0 40px rgba(255,140,60,.55)); }
.tt-stars { position: absolute; inset: 0 0 50% 0; z-index: -4; background-image: radial-gradient(1.5px 1.5px at 12% 22%, #fff, transparent), radial-gradient(1px 1px at 32% 8%, #fff, transparent), radial-gradient(1.5px 1.5px at 48% 30%, #fff, transparent), radial-gradient(1px 1px at 71% 12%, #fff, transparent), radial-gradient(1.5px 1.5px at 88% 26%, #fff, transparent), radial-gradient(1px 1px at 6% 40%, #fff, transparent), radial-gradient(1px 1px at 93% 6%, #fff, transparent); opacity: .7; animation: ttTwinkle 3s ease-in-out infinite alternate; }
.tt-city { position: absolute; left: 0; right: 0; bottom: 30%; height: 38%; z-index: -2; display: flex; width: 200%; animation: ttScroll 60s linear infinite; }
.tt-city.near { height: 30%; z-index: -1; animation-duration: 26s; filter: brightness(.55); }
.tt-city .half { flex: 1; position: relative; }
/* lit windows: rows of light, cut into windows by solid columns of wall laid over them */
.tt-b { position: absolute; bottom: 0; background-color: #1a1238; background-image: repeating-linear-gradient(90deg, #1a1238 0 5px, transparent 5px 11px), repeating-linear-gradient(0deg, transparent 0 7px, rgba(255,214,120,.55) 7px 10px); border-top: 3px solid #2c1d55; }
.tt-city.near .tt-b { background-color: #0d0a1c; background-image: repeating-linear-gradient(90deg, #0d0a1c 0 6px, transparent 6px 14px), repeating-linear-gradient(0deg, transparent 0 9px, rgba(255,200,90,.7) 9px 12px); border-top-color: #17112e; }
.tt-road { position: absolute; left: -30%; right: -30%; bottom: 0; height: 30%; z-index: 0; transform-origin: 50% 0; transform: perspective(240px) rotateX(58deg);
  background: linear-gradient(90deg, #ffd21a 0 1.2%, transparent 1.2% 98.8%, #ffd21a 98.8%), repeating-linear-gradient(180deg, #ffffff 0 40px, transparent 40px 110px) 50% 0 / 2.4% 110px no-repeat, #1d1b28;
  background-repeat: no-repeat, repeat-y, no-repeat; animation: ttRoad .45s linear infinite; }
.tt-road::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(13,10,28,.9), transparent 45%); }
.tt-wrap { position: relative; z-index: 1; height: 100%; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); grid-template-rows: minmax(0, 1fr) auto; grid-template-areas: "menu cab" "foot foot";
  padding: calc(18px + env(safe-area-inset-top)) calc(clamp(14px, 4vw, 56px) + env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) calc(clamp(14px, 4vw, 56px) + env(safe-area-inset-left)); gap: 10px clamp(12px, 3vw, 40px); max-width: 1400px; margin: 0 auto; }
.tt-menu { grid-area: menu; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: clamp(10px, 2.6dvh, 26px); min-height: 0; }
.tt-menu .tr-logo { margin-left: clamp(26px, 5vw, 60px); animation: ttLogo .8s cubic-bezier(.2,1.5,.4,1) both; }
.tt-menu .tr-tag { display: inline-block; }
.tt-btns { display: flex; flex-direction: column; gap: clamp(8px, 1.6dvh, 14px); width: min(100%, 380px); }
.tt-btn { display: flex; align-items: center; gap: 12px; min-height: 52px; border: 3px solid #0b0b0c; border-radius: 14px; padding: 8px 18px; background: rgba(16,19,26,.82); color: #fff; font: 400 clamp(16px, 2.2vw, 20px) 'Russo One', 'Rubik', sans-serif; letter-spacing: .04em; text-align: left; transform: skewX(-8deg); box-shadow: 5px 5px 0 #0b0b0c; transition: transform .12s, background .12s; animation: ttIn .5s cubic-bezier(.2,1.4,.4,1) both; }
.tt-btn:nth-child(2) { animation-delay: .06s; } .tt-btn:nth-child(3) { animation-delay: .12s; } .tt-btn:nth-child(4) { animation-delay: .18s; } .tt-btn:nth-child(5) { animation-delay: .24s; }
.tt-btn > * { transform: skewX(8deg); }
.tt-btn small { margin-left: auto; font: 700 12px 'Rubik', sans-serif; color: #ffd21f; letter-spacing: .06em; }
.tt-btn:hover, .tt-btn:focus-visible { background: #2a2410; transform: skewX(-8deg) translateX(6px); outline: 3px solid #ffd21f; outline-offset: 2px; }
.tt-btn.play { min-height: 66px; font-size: clamp(24px, 3.4vw, 34px); color: #10131a; background: linear-gradient(#ffe34f, #ffb800); border-color: #0b0b0c; box-shadow: 0 6px 0 #b37400, 6px 10px 0 #0b0b0c; }
.tt-btn.play:hover, .tt-btn.play:focus-visible { background: linear-gradient(#fff07a, #ffc21a); }
.tt-btn.play .go { animation: ttNudge 1s ease-in-out infinite; display: inline-block; }
.tt-cab { grid-area: cab; position: relative; min-height: 0; display: flex; align-items: flex-end; justify-content: center; }
.tt-cab .tx-preview { background: none; border-radius: 0; height: 100%; }
.tt-cab::after { content: ''; position: absolute; left: 18%; right: 18%; bottom: 8%; height: 7%; border-radius: 50%; background: radial-gradient(closest-side, rgba(0,0,0,.55), transparent); z-index: -1; }
.tt-foot { grid-area: foot; display: flex; align-items: center; justify-content: space-between; gap: 12px; font: 700 13px 'Rubik', sans-serif; color: #fff; text-shadow: 0 2px 0 #0b0b0c; }
.tt-foot .tx-back { min-height: 40px; }
.tt-tip { flex: 1; min-width: 0; text-align: center; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; opacity: .92; animation: ttFade .6s both; }
.tt-tip b { color: #ffd21f; }
.tt-press { font: 400 13px 'Russo One', sans-serif; letter-spacing: .2em; color: #ffd21f; animation: ttBlink 1.2s steps(1) infinite; white-space: nowrap; }
@media (orientation: portrait) {
  .tt-wrap { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto auto; grid-template-areas: "logo" "cab" "menu" "foot"; }
  .tt-menu { display: contents; }
  .tt-menu .tr-logo { grid-area: logo; justify-self: center; margin-left: 30px; }
  .tt-btns { grid-area: menu; justify-self: center; }
  .tt-sun { left: 50%; top: 32%; width: 70vw; }
  .tt-press { display: none; }
  .tt-foot { flex-wrap: wrap; justify-content: center; }
}
@media (max-height: 520px) and (orientation: landscape) {
  .tt-wrap { padding-top: calc(10px + env(safe-area-inset-top)); padding-bottom: calc(8px + env(safe-area-inset-bottom)); gap: 6px 16px; }
  .tt-menu { gap: 8px; }
  .tt-menu .tr-taxi { font-size: clamp(40px, 15dvh, 72px); } .tt-menu .tr-rush { font-size: clamp(20px, 7dvh, 36px); } .tt-menu .tr-tag { display: none; } .tt-menu .tr-logo { gap: 4px; } .tt-menu .tr-flag { height: 6px; }
  .tt-btns { gap: 6px; width: min(100%, 330px); }
  .tt-btn { min-height: 38px; padding: 4px 14px; font-size: 14px; border-width: 2px; box-shadow: 3px 3px 0 #0b0b0c; }
  .tt-btn.play { min-height: 48px; font-size: 22px; box-shadow: 0 4px 0 #b37400, 4px 7px 0 #0b0b0c; }
  .tt-btn small { font-size: 10px; }
  .tt-foot { font-size: 11px; } .tt-foot .tx-back { min-height: 34px; padding: 2px 10px; font-size: 12px; } .tt-press { display: none; }
}
@keyframes ttScroll { to { transform: translateX(-50%); } }
@keyframes ttRoad { to { background-position: 0 0, 50% 110px, 0 0; } }
@keyframes ttTwinkle { to { opacity: .35; } }
@keyframes ttLogo { from { transform: skewX(-11deg) translateX(-40px) scale(.8); opacity: 0; } }
@keyframes ttIn { from { transform: skewX(-8deg) translateX(-30px); opacity: 0; } }
@keyframes ttNudge { 50% { transform: translateX(4px); } }
@keyframes ttFade { from { opacity: 0; transform: translateY(4px); } }
@keyframes ttBlink { 50% { opacity: 0; } }
html.reduce-motion .tt-city, html.reduce-motion .tt-road, html.reduce-motion .tt-stars, html.reduce-motion .tt-btn, html.reduce-motion .tt-menu .tr-logo, html.reduce-motion .tt-press, html.reduce-motion .tt-btn.play .go { animation: none; }
@keyframes txPulse { 50% { filter: brightness(1.12); transform: skewX(-6deg) scale(1.02); } }

/* ---------- HUD (docs/taxi-arte-v2.md, section C) ---------- */
.tx-hud { position: absolute; inset: 0; --m: 24px; font-family: 'Russo One', 'Rubik', sans-serif; }
.tx-hud .tx-k, .tx-hud .tx-dn, .tx-hud .tx-fare, .tx-hud .tx-prog, .tx-time, .tx-earn, .tx-gpsl { -webkit-text-stroke: 3px #0b0b0c; paint-order: stroke fill; text-shadow: 3px 3px 0 #0b0b0c; }
.tx-tl { position: absolute; left: calc(var(--m) + env(safe-area-inset-left)); top: var(--m); display: flex; align-items: center; gap: 14px; max-width: calc(50% - 140px); transform: skewX(-8deg); transform-origin: left top; }
.tx-arrow { flex: 0 0 auto; width: 96px; height: 96px; transition: transform .15s linear; animation: txArrowPulse .67s ease-in-out infinite; }
.tx-arrow svg { width: 100%; height: 100%; display: block; overflow: visible; padding: 8px; }
.tx-arrow path { fill: #ff3fa4; stroke: #0b0b0c; stroke-width: 6; stroke-linejoin: round; }
.tx-arrow.pick path { fill: #ffd21a; }
@keyframes txArrowPulse { 50% { scale: 1.06; } }
.tx-info { min-width: 0; }
.tx-k { font-size: 14px; letter-spacing: .12em; color: #ffd21a; }
/* a name is never cut: two lines at most, and notices.ts (fitText) shrinks it if it still does not fit */
.tx-dn { font-size: 32px; line-height: 1.08; color: #fff; overflow-wrap: break-word; text-wrap: balance; }
.tx-fare { font-size: 22px; line-height: 1.15; color: #ffd21a; }
.tx-prog { font-size: 14px; color: #fff; margin-top: 2px; }
.tx-tc { position: absolute; left: 50%; top: var(--m); width: 220px; height: 150px; transform: translateX(-50%); border: 4px solid #0b0b0c; border-radius: 10px; box-shadow: 0 0 0 2px #ffd21a, 4px 4px 0 2px #0b0b0c; background: #2b4a6b; overflow: hidden; }
.tx-tc canvas { width: 100%; height: 100%; display: block; }
.tx-tr { position: absolute; right: calc(var(--m) + env(safe-area-inset-right)); top: var(--m); width: min(40%, calc(50% - 162px - var(--m))); max-width: 540px; text-align: right; transform: skewX(-8deg); transform-origin: right top; }
.tx-time { position: relative; display: inline-block; font-size: 36px; line-height: 1; color: #ffd21a; font-variant-numeric: tabular-nums; }
.tx-time.idle { color: #fff; }
.tx-time.hot { color: #e8384f; animation: txBlink 1s steps(1) infinite; }
.tx-bonus { position: absolute; right: 100%; margin-right: 10px; top: 0; font-style: normal; color: #3ddc84; opacity: 0; }
.tx-bonus.go { animation: txBonus 1.1s ease-out both; }
@keyframes txBonus { 0% { opacity: 1; transform: translateY(8px) scale(1.3); } 70% { opacity: 1; } 100% { opacity: 0; transform: translateY(-14px); } }
.tx-earn { font-size: 22px; color: #fff; margin-top: 2px; }
.tx-earn b { display: inline-block; color: #3ddc84; font-weight: 400; font-variant-numeric: tabular-nums; }
.tx-earn b.pop { animation: txEarnPop .35s ease-out; }
@keyframes txEarnPop { 40% { transform: scale(1.15); } }
.tx-gps { margin-top: 8px; pointer-events: auto; cursor: pointer; touch-action: none; }
.tx-gpsl { font: 400 34px/1.05 'Russo One', 'Bungee', sans-serif; color: #ffd21a; overflow-wrap: break-word; text-wrap: balance; text-transform: uppercase; }
.tx-gps.on .tx-gpsl, .tx-gps.on .tx-gpss { animation: txGpsIn .2s ease-out; }
.tx-gpss { margin-top: 4px; font: 400 20px/1.1 'Russo One', 'Rubik', sans-serif; color: #fff; -webkit-text-stroke: 2px #0b0b0c; paint-order: stroke fill; text-shadow: 2px 2px 0 #0b0b0c; }
.tx-gpss:empty { display: none; }
@keyframes txGpsIn { from { transform: translateX(24px); opacity: 0; } }
@keyframes txBlink { 50% { opacity: .35; } }
.tx-call { position: absolute; left: 50%; top: 20%; width: max-content; max-width: min(92vw, 860px); transform: translate(-50%, 0); font-size: clamp(24px, 4.2vw, 52px); line-height: 1.05; color: #fff; text-align: center; text-wrap: balance; animation: txCall .32s cubic-bezier(.2,1.4,.4,1) both; transform-origin: center top; pointer-events: none; }
.tx-call.r0 { font-size: clamp(18px, 2.6vw, 30px); }
.tx-call span { display: inline-block; transform: rotate(-2deg); }
@keyframes txCall { 0% { opacity: 0; transform: translate(-50%, 0) scale(.5); } 60% { opacity: 1; transform: translate(-50%, 0) scale(1.08); } 100% { opacity: 1; transform: translate(-50%, 0) scale(1); } }
.tx-speed { position: absolute; right: calc(var(--m) + env(safe-area-inset-right)); bottom: 18px; text-align: right; transform: skewX(-8deg); }
.tx-speed .n { font-size: clamp(36px, 5vw, 60px); line-height: 1; color: #fff; }
.tx-speed .u { font: 900 13px 'Rubik'; letter-spacing: .2em; text-shadow: 0 2px 0 #10131a; }
.tx-boost { width: 160px; height: 14px; margin: 6px 0 0 auto; border: 3px solid #10131a; border-radius: 8px; background: #2b3550; overflow: hidden; }
.tx-boost i { display: block; height: 100%; background: linear-gradient(90deg, #ff8a1f, #ffd21f); }
.tx-bubble { position: absolute; left: 0; top: 0; z-index: 1; width: max-content; max-width: 290px; padding: 8px 14px 9px; border: 3px solid #0b0b0c; border-radius: 14px; background: #fff; color: #10131a; font: 800 20px/1.2 'Rubik', sans-serif; text-align: left; text-wrap: balance; pointer-events: none; will-change: transform; }
.tx-bubble b { display: block; font-weight: 800; }
.tx-bubble small { display: block; margin-top: 3px; font: 600 14px/1.25 'Rubik', sans-serif; color: #56607a; }
.tx-bubble.driver { background: #ffe9a3; }
.tx-bubble.driver small { color: #6b5a20; }
/* beside the cab it points at whoever speaks */
.tx-bubble.left::after, .tx-bubble.right::after { content: ''; position: absolute; top: 50%; width: 14px; height: 14px; margin-top: -8px; background: inherit; border: 3px solid #0b0b0c; border-width: 3px 3px 0 0; transform: rotate(45deg); }
.tx-bubble.left::after { right: -10px; }
.tx-bubble.right::after { left: -10px; transform: rotate(-135deg); }
/* on a phone, in the column of the left: the cab and the street stay in sight */
.tx-bubble.corner { left: calc(12px + env(safe-area-inset-left)); max-width: min(33vw, 250px); }
.tx-home { position: absolute; left: calc(var(--m) + env(safe-area-inset-left)); bottom: 18px; pointer-events: auto; min-height: 44px; border: 3px solid #fff; background: rgba(16,19,26,.7); color: #fff; border-radius: 12px; padding: 8px 12px; font-weight: 900; font-size: 14px; }
.tx-mates { position: absolute; left: calc(var(--m) + env(safe-area-inset-left)); bottom: 74px; display: flex; flex-direction: column; gap: 4px; align-items: flex-start; font-weight: 800; font-size: 13px; }
.tx-mates span { background: rgba(16,19,26,.72); border-radius: 8px; padding: 4px 8px; }
.tx-combo { position: absolute; left: calc(var(--m) + env(safe-area-inset-left)); top: 150px; text-align: left; transition: opacity .3s; opacity: 0; pointer-events: none; transform: skewX(-8deg); transform-origin: left top; }
.tx-combo .t { font-size: clamp(20px, 2.4vw, 30px); color: #fff4b0; }
.tx-combo .c { font: 900 15px 'Rubik', sans-serif; letter-spacing: .1em; color: #fff; text-shadow: 0 2px 0 #10131a; }
.tx-combo .c b { font-size: clamp(30px, 4vw, 48px); color: #ffd21f; margin-right: 6px; }
.tx-combo.pop { animation: txComboPop .35s cubic-bezier(.2,1.6,.4,1); }
@keyframes txComboPop { from { transform: skewX(-8deg) scale(1.35); } to { transform: skewX(-8deg) scale(1); } }

/* phones, landscape (and any short screen): the compact HUD */
@media (max-height: 520px), (max-width: 900px) {
  .tx-hud { --m: 12px; }
  .tx-tl { gap: 8px; max-width: calc(50% - 90px); top: calc(var(--m) + env(safe-area-inset-top)); }
  .tx-arrow { width: 64px; height: 64px; }
  .tx-k { font-size: 11px; }
  .tx-dn { font-size: 18px; -webkit-text-stroke-width: 2px; text-shadow: 2px 2px 0 #0b0b0c; }
  .tx-fare { font-size: 14px; -webkit-text-stroke-width: 2px; text-shadow: 2px 2px 0 #0b0b0c; }
  .tx-prog { font-size: 12px; -webkit-text-stroke-width: 2px; }
  .tx-tc { width: 140px; height: 96px; border-width: 3px; top: calc(var(--m) + env(safe-area-inset-top)); }
  .tx-tr { top: calc(var(--m) + env(safe-area-inset-top)); width: min(41%, calc(50% - 104px - var(--m))); }
  .tx-time { font-size: 24px; -webkit-text-stroke-width: 2px; text-shadow: 2px 2px 0 #0b0b0c; }
  .tx-earn { font-size: 16px; -webkit-text-stroke-width: 2px; text-shadow: 2px 2px 0 #0b0b0c; }
  .tx-gps { margin-top: 4px; }
  .tx-gpsl { font-size: 21px; -webkit-text-stroke-width: 2px; text-shadow: 2px 2px 0 #0b0b0c; }
  .tx-gpss { font-size: 14px; -webkit-text-stroke-width: 1.5px; }
  .tx-bubble { font-size: 15px; padding: 5px 10px 6px; border-radius: 12px; }
  .tx-bubble small { font-size: 12px; margin-top: 2px; }
  .tx-combo { top: 96px; }
  .tx-combo .t { font-size: 18px; } .tx-combo .c { font-size: 12px; } .tx-combo .c b { font-size: 24px; }
  .tx-speed { bottom: calc(10px + env(safe-area-inset-bottom)); }
}
@media (max-height: 380px) { .tx-call { font-size: 21px; } .tx-bubble.corner { max-width: min(31vw, 250px); } .tx-bubble { font-size: 14px; line-height: 1.12; padding: 3px 9px 4px; } .tx-bubble small { font-size: 11.5px; line-height: 1.15; margin-top: 1px; } }
@media (max-height: 340px) { .tx-gpss { display: none; } }
/* phones held upright: the name and the map share the top row; the clock and the GPS go under them, full width */
@media (orientation: portrait) and (max-width: 700px) {
  .tx-tl { max-width: calc(100% - 112px - var(--m) * 3); align-items: flex-start; }
  .tx-arrow { width: 52px; height: 52px; }
  .tx-bubble.corner { max-width: min(82vw, 330px); }
  .tx-dn { font-size: 19px; } .tx-fare { font-size: 14px; }
  .tx-tc { left: auto; right: calc(var(--m) + env(safe-area-inset-right)); transform: none; width: 112px; height: 86px; }
  .tx-tr { left: calc(var(--m) + env(safe-area-inset-left)); right: calc(var(--m) + env(safe-area-inset-right)); top: calc(var(--m) + 98px + env(safe-area-inset-top)); width: auto; max-width: none; text-align: left; transform-origin: left top; display: flex; flex-wrap: wrap; align-items: center; column-gap: 14px; }
  .tx-time { font-size: 22px; order: 3; } .tx-earn { font-size: 16px; order: 2; margin: 0; } .tx-clock { font-size: 16px; margin: 0; }
  .tx-bonus { right: auto; left: 100%; margin: 0 0 0 8px; }
  .tx-gps { order: 4; flex: 0 0 100%; } .tx-gpsl { font-size: 22px; } .tx-gpss { font-size: 14px; }
}

html.tx-touchmode, html.tx-touchmode body { overflow: hidden; overscroll-behavior: none; touch-action: none; -webkit-user-select: none; user-select: none; }
html.tx-touchmode canvas { touch-action: none; }
/* touch: Crazy Taxi style, arrows left, D / R right */
.tx-touch { position: absolute; inset: 0; pointer-events: none; touch-action: none; }
:root { --pad: clamp(76px, 22dvh, 104px); --pad2: clamp(60px, 16dvh, 82px); --padgap: 14px; --strip: clamp(180px, 27vw, 270px); }
@media (orientation: portrait) { :root { --pad: clamp(68px, 19.5vw, 104px); --pad2: clamp(60px, 16vw, 82px); --padgap: 10px; --strip: calc(100vw - 32px - 2 * var(--pad) - var(--padgap) - 14px); } }
@media (orientation: portrait) and (min-width: 700px) { :root { --strip: 280px; } }
@media (orientation: landscape) and (max-width: 700px) { :root { --pad: 72px; --padgap: 10px; --strip: 176px; } }
.tx-pad { position: absolute; bottom: calc(18px + env(safe-area-inset-bottom)); width: var(--pad); height: var(--pad); border-radius: 50%; border: 4px solid rgba(255,255,255,.8); background: rgba(16,19,26,.42); color: #fff; font: 400 clamp(30px, 9dvh, 46px) 'Bungee', sans-serif; padding: 0; pointer-events: auto; touch-action: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; user-select: none; }
/* (the skin of the thumb is wider than the drawing: a little more than the circle takes the touch) */
.tx-pad::after { content: ''; position: absolute; inset: -10px; border-radius: inherit; }
.tx-pad.on { background: rgba(255,210,31,.8); color: #10131a; }
.tx-pad.d { background: rgba(60,200,90,.45); }
.tx-pad.d.on { background: rgba(125,255,106,.85); }
.tx-pad.rv { background: rgba(232,56,79,.45); }
.tx-pad.rv.on { background: rgba(255,90,90,.85); }
.tx-strip { left: calc(16px + env(safe-area-inset-left)); width: var(--strip); border-radius: 999px; }
.tx-strip.on { background: rgba(16,19,26,.6); color: #fff; border-color: #ffd21f; }
.tx-strip b { position: absolute; top: 50%; transform: translateY(-50%); font-weight: 400; line-height: 1; opacity: .85; pointer-events: none; }
.tx-strip b.l { left: 16px; } .tx-strip b.r { right: 16px; }
.tx-strip.lf b.l, .tx-strip.rt b.r { color: #ffd21f; opacity: 1; }
.tx-strip i { position: absolute; left: 50%; top: 50%; width: calc(var(--pad) * .62); height: calc(var(--pad) * .62); border-radius: 50%; background: rgba(255,255,255,.3); border: 3px solid rgba(255,255,255,.75); transform: translate(-50%, -50%); pointer-events: none; }
.tx-strip.on i { background: rgba(255,210,31,.9); border-color: #10131a; }
.tx-strip::after { inset: -14px; }
.tx-pad.pd { right: calc(16px + env(safe-area-inset-right)); }
html.tx-touchmode .tx-home { left: calc(50% + 66px); bottom: calc(10px + env(safe-area-inset-bottom)); top: auto; right: auto; min-width: 44px; padding: 4px 10px; font-size: 13px; touch-action: none; }
html.tx-touchmode .tx-mates { display: none; }
html.tx-touchmode .tx-boost { width: 110px; height: 10px; margin: 4px auto 0; }
html.tx-touchmode .tx-speed { right: auto; left: 50%; transform: translateX(-50%) skewX(-8deg); }
html.tx-touchmode .tx-speed .n { font-size: clamp(22px, 7dvh, 34px); } html.tx-touchmode .tx-speed .u { font-size: 10px; }
.tx-pad.pv { right: calc(16px + var(--pad) + var(--padgap) + env(safe-area-inset-right)); }

/* ---------- quiz card ---------- */
.tx-modal { z-index: 10; position: absolute; inset: 0; display: grid; place-items: center; background: rgba(5,10,25,.55); pointer-events: auto; animation: txFade .2s both; }
@keyframes txFade { from { opacity: 0; } }
.tx-q { width: min(94vw, 620px); background: #10131a; border: 5px solid #ffd21f; border-radius: 22px; padding: 18px 20px 20px; box-shadow: 10px 10px 0 #e8384f; animation: txPop2 .3s cubic-bezier(.2,1.4,.4,1) both; }
@keyframes txPop2 { from { transform: scale(.7) rotate(-3deg); opacity: 0; } }
.tx-q .k { font: 400 18px 'Bungee', sans-serif; color: #ff4a3d; transform: skewX(-6deg); }
.tx-q .k.go { color: #7dff6a; }
.tx-q .qq { margin: 8px 0 14px; font-weight: 800; font-size: clamp(18px, 2.4vw, 23px); line-height: 1.3; }
.tx-q .say { margin: 6px 0 14px; padding: 10px 14px; border-radius: 14px; background: #fffbe6; color: #10131a; font-weight: 800; font-size: clamp(18px, 2.3vw, 22px); }
.tx-opts { display: grid; gap: 9px; }
.tx-opt { display: flex; align-items: center; gap: 12px; text-align: left; border: 3px solid #2b3550; background: #1b2235; color: #fff; border-radius: 14px; padding: 11px 14px; font-weight: 800; font-size: 17px; }
.tx-opt b { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 9px; background: #ffd21f; color: #10131a; font: 400 17px 'Bungee', sans-serif; flex: 0 0 auto; }
.tx-opt:hover { border-color: #ffd21f; }
.tx-opt.ok { border-color: #7dff6a; background: #1f4a2a; }
.tx-opt.bad { border-color: #ff4a3d; background: #4a1f22; }
.tx-q .ex { margin-top: 12px; font-weight: 700; color: #c9d6f2; }

/* ---------- the sound card ---------- */
.tx-modal.sound .tx-q { width: min(94vw, 440px); max-height: 96dvh; overflow-y: auto; }
.tx-modal.sound .tx-hint { margin: 6px 0 2px; font-size: 14px; }
.tx-vol { display: grid; grid-template-columns: 1fr 48px 96px 48px; align-items: center; gap: 8px; white-space: nowrap; margin-top: 10px; font-weight: 800; font-size: 17px; }
.tx-vol button, .tx-volrow button { min-height: 48px; border: 3px solid #2b3550; border-radius: 12px; background: #1b2235; color: #fff; font: 900 20px/1 'Rubik', sans-serif; cursor: pointer; }
.tx-vol button:hover, .tx-volrow button:hover { border-color: #ffd21f; }
.tx-vol button[aria-disabled] { opacity: .35; }
.tx-vol i { display: flex; align-items: flex-end; justify-content: space-between; height: 30px; }
.tx-vol u { width: 14px; height: 100%; border-radius: 5px; background: #2b3550; }
.tx-vol u.on { background: #ffd21f; }
.tx-vol u:nth-child(1) { height: 40%; } .tx-vol u:nth-child(2) { height: 55%; } .tx-vol u:nth-child(3) { height: 70%; } .tx-vol u:nth-child(4) { height: 85%; }
.tx-vol.off span { opacity: .6; } .tx-vol.off u.on { background: #6d7690; }
.tx-volrow { display: flex; gap: 10px; margin-top: 16px; }
.tx-volrow button { flex: 1; font-size: 16px; }
.tx-volrow button.ok { background: #ffd21f; border-color: #ffd21f; color: #10131a; }
@media (max-height: 420px) { .tx-modal.sound .tx-q { padding: 10px 16px 12px; } .tx-vol { margin-top: 6px; } .tx-vol button, .tx-volrow button { min-height: 44px; } .tx-volrow { margin-top: 10px; } }

/* ---------- results ---------- */
/* the results scroll whenever they do not fit (a phone on its side): the box is centred when it fits, top-aligned when not */
.tx-res { z-index: 10; position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; background: rgba(5,10,25,.78); pointer-events: auto;
  padding: calc(12px + env(safe-area-inset-top)) calc(10px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) calc(10px + env(safe-area-inset-left)); }
.tx-res, .tx-res *, html.tx-touchmode .tx-res, html.tx-touchmode .tx-res * { touch-action: pan-y; }
.tx-res .box { margin: auto 0; flex: none; width: min(94vw, 640px); text-align: center; background: #10131a; border: 5px solid #ffd21f; border-radius: 24px; padding: 22px; box-shadow: 10px 10px 0 #e8384f; animation: txResIn .35s cubic-bezier(.2,1.4,.4,1) both; }
@keyframes txResIn { from { transform: translateY(18px) scale(.94); opacity: 0; } }
.tx-res .row button { min-height: 48px; }
.tx-res .rank { font: 400 clamp(40px, 8vw, 84px) 'Bungee Shade', 'Bungee', sans-serif; color: #ffd21f; transform: skewX(-8deg); text-shadow: 5px 5px 0 #e8384f; }
.tx-res .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 14px 0; }
.tx-res .stats div { background: #1b2235; border-radius: 14px; padding: 10px; font-weight: 800; font-size: 13px; color: #9fb3d9; }
.tx-res .stats b { display: block; font: 400 26px 'Bungee', sans-serif; color: #fff; }
.tx-res .row { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
.tx-loading { position: absolute; inset: 0; display: grid; place-items: center; background: #0e98d8; pointer-events: auto; font: 400 28px 'Bungee', sans-serif; }

/* ---------- the racing-taxi wordmark (also in taxi.html's loading screen) ---------- */
.tr-logo { position: relative; display: inline-flex; flex-direction: column; align-items: flex-start; gap: 7px; transform: skewX(-11deg); filter: drop-shadow(0 12px 0 rgba(0,0,0,.35)); }
.tr-word { display: flex; align-items: center; }
.tr-taxi { position: relative; font: 400 clamp(64px, 10vw, 132px)/.84 'Racing Sans One', 'Russo One', 'Arial Black', sans-serif; color: #ffd21a; -webkit-text-stroke: 3px #0b0b0c; paint-order: stroke fill; text-shadow: 5px 5px 0 #0b0b0c, 10px 10px 0 #e8384f; padding-right: .1em; letter-spacing: .01em; }
.tr-taxi::before { content: ''; position: absolute; right: 100%; top: 20%; width: .9em; height: 60%; margin-right: .08em; background: repeating-linear-gradient(180deg, #ffd21a 0 7px, transparent 7px 15px); -webkit-mask: linear-gradient(90deg, transparent, #000); mask: linear-gradient(90deg, transparent, #000); }
.tr-rush { font: 400 clamp(32px, 4.8vw, 66px)/1 'Russo One', 'Arial Black', sans-serif; color: #0b0b0c; background: linear-gradient(#ffe24a, #ffc400); padding: .12em .38em .1em; border: 4px solid #0b0b0c; border-radius: 10px; box-shadow: 6px 6px 0 #0b0b0c; letter-spacing: .08em; margin-left: .18em; }
.tr-flag { width: 100%; height: 14px; border: 2px solid #0b0b0c; background: repeating-conic-gradient(#0b0b0c 0 25%, #f4f4f4 0 50%) 0 0 / 14px 14px; }
.tr-flag-b { width: 72%; }
.tr-tag { font: 400 clamp(11px, 1.3vw, 15px) 'Russo One', sans-serif; letter-spacing: .34em; color: #ffd21a; background: #0b0b0c; padding: 5px 12px; border-radius: 4px; }


/* ---------- career shifts, shift clock, extra pads, countdown (ECYR pulido) ---------- */
.tx-shifts { gap: 6px; }
.tx-shift { position: relative; flex: 1 1 0; min-width: 0; min-height: 58px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; border: 3px solid #2b3550; background: #1b2235; color: #fff; border-radius: 12px; padding: 4px 4px; touch-action: manipulation; }
.tx-shift b { font: 400 18px/1 'Bungee', sans-serif; color: #ffd21f; }
.tx-shift span { font-weight: 900; font-size: 11px; line-height: 1.1; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.tx-shift i { font-style: normal; font-size: 11px; letter-spacing: 1px; color: #ffd21f; }
.tx-shift.on { border-color: #ffd21f; background: #2a2410; box-shadow: 0 0 0 2px #ffd21f inset; }
.tx-shift.locked { opacity: .45; cursor: not-allowed; }
.tx-shift.locked b { color: #9fb3d9; }
.tx-shift-info { font-size: 13px; font-weight: 700; color: #c9d6f2; }
.tx-shift-info b { color: #ffd21f; }
.tx-clock { display: inline-block; margin-top: 2px; padding: 2px 10px; border-radius: 10px; background: rgba(16,19,26,.72); border: 3px solid #ffd21f; font: 400 20px 'Bungee', sans-serif; color: #ffd21f; font-variant-numeric: tabular-nums; }
.tx-clock.hot { color: #ff4a3d; border-color: #ff4a3d; animation: txBlink 1s steps(1) infinite; }
.tx-clock:empty { display: none; }
.tx-music { position: absolute; left: calc(var(--m) + env(safe-area-inset-left) + 92px); bottom: 18px; pointer-events: auto; min-width: 44px; min-height: 44px; border: 3px solid #fff; background: rgba(16,19,26,.7); color: #fff; border-radius: 12px; padding: 4px 10px; font-weight: 900; font-size: 18px; }
html.tx-touchmode .tx-music { left: calc(50% - 66px - 48px); bottom: calc(10px + env(safe-area-inset-bottom)); }
/* upright: the bottom row is all controls, so the speed and the small buttons go above the steering */
@media (orientation: portrait) and (max-width: 700px) {
  html.tx-touchmode .tx-home { left: calc(16px + env(safe-area-inset-left)); bottom: calc(18px + var(--pad) + 26px + env(safe-area-inset-bottom)); }
  html.tx-touchmode .tx-music { left: calc(108px + env(safe-area-inset-left)); bottom: calc(18px + var(--pad) + 26px + env(safe-area-inset-bottom)); }
  html.tx-touchmode .tx-speed { left: calc(16px + env(safe-area-inset-left)); right: auto; bottom: calc(18px + var(--pad) + 82px + env(safe-area-inset-bottom)); transform: skewX(-8deg); text-align: left; }
  html.tx-touchmode .tx-boost { margin-left: 0; }
}
.tx-pad.small { width: var(--pad2); height: var(--pad2); font-size: min(16px, calc(var(--pad2) * .2)); bottom: calc(18px + var(--pad) + 14px + env(safe-area-inset-bottom)); }
.tx-pad.small::after { inset: -6px; }
.tx-pad.pdr { right: calc(16px + var(--pad) + var(--padgap) + env(safe-area-inset-right)); background: rgba(80,140,255,.45); }
.tx-pad.pdr.on { background: rgba(125,190,255,.9); }
.tx-pad.pbo { right: calc(16px + env(safe-area-inset-right)); background: rgba(255,138,31,.5); }
.tx-pad.pbo.on { background: rgba(255,210,31,.95); }
.tx-count { position: absolute; left: 50%; top: 56%; transform: translate(-50%, -50%); font: 400 clamp(64px, min(16vw, 30dvh), 160px) 'Bungee', sans-serif; color: #ffd21f; -webkit-text-stroke: 5px #10131a; paint-order: stroke fill; text-shadow: 0 8px 0 #10131a; animation: txCount .9s ease-out both; pointer-events: none; }
@keyframes txCount { 0% { transform: translate(-50%, -50%) scale(1.8); opacity: 0; } 25% { transform: translate(-50%, -50%) scale(1); opacity: 1; } 100% { transform: translate(-50%, -50%) scale(.9); opacity: 0; } }
.tx-res .stars { font-size: clamp(34px, 7vw, 54px); letter-spacing: 6px; color: #ffd21f; text-shadow: 3px 3px 0 #e8384f; margin: 2px 0 4px; }
.tx-res .stars .off { color: #2b3550; text-shadow: none; }
.tx-res .rec { display: inline-block; margin-top: 4px; padding: 4px 12px; border-radius: 10px; background: #e8384f; font: 400 15px 'Bungee', sans-serif; }
.tx-res .sub { font-weight: 900; letter-spacing: .2em; color: #9fb3d9; }
.tx-flash { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(circle, rgba(255,240,170,0) 40%, rgba(255,210,31,.35)); animation: txFlash .35s ease-out both; }
@keyframes txFlash { from { opacity: 1; } to { opacity: 0; } }
@media (max-height: 520px) and (orientation: landscape) {
  .tx-res .box { width: min(96vw, 820px); padding: 10px 16px 14px; border-width: 4px; border-radius: 18px; box-shadow: 6px 6px 0 #e8384f; }
  .tx-res .rank { font-size: clamp(30px, 11dvh, 52px); line-height: 1.05; }
  .tx-res .stars { font-size: clamp(24px, 8dvh, 38px); margin: 0; }
  .tx-res .stats { grid-template-columns: repeat(6, 1fr); gap: 6px; margin: 8px 0 10px; }
  .tx-res .stats div { padding: 6px 4px; font-size: 11px; border-radius: 10px; }
  .tx-res .stats b { font-size: 18px; }
}
/* a choice made with a gamepad */
.tx-focus { outline: 4px solid #38d6ff !important; outline-offset: 2px; }
.tx-hint { flex: 1 1 100%; font-weight: 600; color: #9fb3d9; }
/* (none, not "very short": their last frame is invisible) */
html.reduce-motion .tx-count, html.reduce-motion .tx-call, html.reduce-motion .tx-res .box, html.reduce-motion .tx-combo.pop, html.reduce-motion .tx-arrow { animation: none; } html.reduce-motion .tx-flash { display: none; }
`;
