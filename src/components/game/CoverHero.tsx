/**
 * Portada de un juego en su pantalla inicial, con el mismo estilo que su tarjeta del catálogo: la ilustración de la
 * portada como héroe (su título ya viene en la imagen), letras gruesas redondeadas con contorno azul marino, botones
 * amarillos "de caramelo" con borde y sombra sólida, y paneles blancos con contorno, como en la portada.
 * Todo es CSS (sin imágenes extra); la tipografía de pantalla se pide una vez y cae a una gruesa del sistema.
 */
import type { ReactNode } from 'react';

const FONT_URL = 'https://fonts.googleapis.com/css2?family=Lilita+One&display=swap';
let fontAsked = false;
function askFont() {
  if (fontAsked || typeof document === 'undefined') return;
  fontAsked = true;
  if (document.querySelector(`link[href="${FONT_URL}"]`)) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = FONT_URL;
  document.head.appendChild(l);
}

const DISPLAY = "'Lilita One', 'Arial Rounded MT Bold', 'Arial Black', system-ui, sans-serif";

/** Estilos compartidos de las pantallas iniciales con portada (`cv`), con dos ambientes: `cv-room` y `cv-fair`. */
export const COVER_CSS = `
.cv{--ink:#10204a;--sun:#ffd23f;--sun2:#ffb81c;color:var(--ink);font-family:var(--font-rounded);border-radius:30px;padding:12px;display:flex;flex-direction:column;gap:14px;position:relative;isolation:isolate}
.cv-room{background:repeating-linear-gradient(90deg,#fff3dc 0 22px,#fbe7c3 22px 44px)}
.cv-room::after{content:"";position:absolute;inset:auto 0 0 0;height:56px;border-radius:0 0 30px 30px;z-index:-1;background:repeating-linear-gradient(90deg,#d9a066 0 90px,#cf9659 90px 180px);opacity:.55}
.cv-fair{background:linear-gradient(180deg,#a8e1ff 0,#d9f2ff 38%,#fff6df 100%)}
.cv-fair::before{content:"";position:absolute;inset:0 18px auto;height:26px;z-index:-1;opacity:.9;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='26'%3E%3Cpath d='M0 2Q48 12 96 2' stroke='%2310204a' stroke-width='1.5' fill='none' opacity='.5'/%3E%3Cpath d='M6 4l9 18 9-16z' fill='%23ff6b6b'/%3E%3Cpath d='M30 7l9 18 9-18z' fill='%23ffd23f'/%3E%3Cpath d='M54 7l9 18 9-18z' fill='%232f9e5b'/%3E%3Cpath d='M78 5l9 18 8-17z' fill='%232f7df0'/%3E%3C/svg%3E") repeat-x}
.cv-hero{position:relative;overflow:hidden;border-radius:26px;border:4px solid #fff;background:#10204a;aspect-ratio:16/10;min-height:250px;
  box-shadow:0 6px 0 rgb(16 32 74/.85),0 18px 36px rgb(16 32 74/.28)}
.cv-hero-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:50% 28%;animation:cv-kb 16s ease-in-out infinite alternate}
@keyframes cv-kb{from{transform:scale(1)}to{transform:scale(1.07) translateY(-1%)}}
.cv-hero-shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,transparent 46%,rgb(10 21 51/.5) 70%,rgb(10 21 51/.9))}
.cv-hero-shine{position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,transparent 35%,rgb(255 255 255/.28) 48%,transparent 60%);transform:translateX(-120%);animation:cv-shine 5.5s ease-in-out 1.2s infinite}
@keyframes cv-shine{0%{transform:translateX(-120%)}38%,100%{transform:translateX(120%)}}
.cv-hero-body{position:absolute;inset:auto 0 0 0;display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 16px;padding:16px 18px;color:#fff}
.cv-hero-text{min-width:0;flex:1 1 260px;display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.cv-hero-line{margin:0;font-size:15px;font-weight:800;line-height:1.3;text-shadow:0 1px 3px rgb(0 0 0/.55);max-width:48ch}
.cv-chip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 12px;border-radius:999px;background:var(--sun);color:var(--ink);border:2.5px solid var(--ink);font-size:12px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;box-shadow:0 2px 0 var(--ink)}
.cv-t{font-family:${DISPLAY};font-weight:400;letter-spacing:.01em;color:var(--ink)}
.cv-h{font-family:${DISPLAY};font-weight:400;font-size:22px;line-height:1.1;letter-spacing:.01em;color:var(--ink);margin:0 0 10px;
  text-shadow:2px 2px 0 #fff,-2px 2px 0 #fff,2px -2px 0 #fff,-2px -2px 0 #fff,0 3px 0 #fff}
.cv-sub{margin:-4px 0 10px;font-size:14px;font-weight:700;color:rgb(16 32 74/.75)}
.cv-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:56px;padding:6px 26px;border-radius:18px;cursor:pointer;
  font-family:${DISPLAY};font-weight:400;font-size:23px;line-height:1.1;letter-spacing:.02em;color:var(--ink);text-align:center;
  background:linear-gradient(180deg,#fff08f 0,#ffd23f 48%,#ffbe1f 100%);border:3px solid var(--ink);box-shadow:0 5px 0 var(--ink),inset 0 3px 0 rgb(255 255 255/.55);
  transition:transform .08s ease,box-shadow .08s ease,filter .15s ease}
.cv-btn:hover{filter:brightness(1.04)}
.cv-btn:active{transform:translateY(4px);box-shadow:0 1px 0 var(--ink),inset 0 3px 0 rgb(255 255 255/.55)}
.cv-btn:focus-visible,.cv-pill:focus-visible,.cv-card:focus-visible,.cv-btn2:focus-visible{outline:4px solid #2f7df0;outline-offset:3px}
.cv-btn-wide{width:100%}
.cv-btn2{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:6px 18px;border-radius:16px;cursor:pointer;font-size:16px;font-weight:900;color:var(--ink);
  background:#fff;border:3px solid var(--ink);box-shadow:0 4px 0 var(--ink);transition:transform .08s ease,box-shadow .08s ease}
.cv-btn2:active{transform:translateY(3px);box-shadow:0 1px 0 var(--ink)}
.cv-btn2-ink{background:var(--ink);color:#fff;box-shadow:0 4px 0 #000c2a}
.cv-panel{background:#fff;border:3px solid var(--ink);border-radius:22px;padding:16px;box-shadow:0 5px 0 rgb(16 32 74/.9)}
.cv-pill{height:44px;min-width:62px;padding:0 15px;border-radius:14px;border:3px solid var(--ink);background:#fff;color:var(--ink);font-size:16px;font-weight:900;cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 3px 0 var(--ink);transition:transform .08s ease,box-shadow .08s ease,background-color .15s ease}
.cv-pill:active{transform:translateY(2px);box-shadow:0 1px 0 var(--ink)}
.cv-pill[aria-pressed="true"],.cv-pill[aria-checked="true"]{background:linear-gradient(180deg,#fff08f,#ffd23f 60%,#ffbe1f)}
.cv-card{position:relative;text-align:left;border-radius:20px;padding:14px;cursor:pointer;background:#fff;color:var(--ink);border:3px solid var(--ink);box-shadow:0 4px 0 var(--ink);
  transition:transform .1s ease,box-shadow .1s ease,background-color .15s ease}
.cv-card:hover{transform:translateY(-1px)}
.cv-card:active{transform:translateY(3px);box-shadow:0 1px 0 var(--ink)}
.cv-card[aria-pressed="true"],.cv-card[aria-checked="true"]{background:linear-gradient(180deg,#fff7c2,#ffe27a);box-shadow:0 4px 0 var(--ink),0 0 0 4px #fff,0 0 0 7px var(--sun2)}
.cv-card-t{display:block;font-family:${DISPLAY};font-weight:400;font-size:19px;line-height:1.15;letter-spacing:.01em}
.cv-card-d{display:block;margin-top:2px;font-size:13.5px;font-weight:700;opacity:.8}
.cv-ico{display:inline-grid;place-items:center;width:46px;height:46px;border-radius:14px;background:#eef4ff;border:2.5px solid var(--ink);color:#2f7df0;margin-bottom:8px}
.cv-card[aria-pressed="true"] .cv-ico,.cv-card[aria-checked="true"] .cv-ico{background:var(--ink);color:var(--sun)}
.cv-note{font-size:12px;font-weight:700;color:rgb(16 32 74/.65)}
@media (max-width:520px){.cv{padding:8px;border-radius:24px}.cv-hero{aspect-ratio:4/3}.cv-hero-line{font-size:14px}.cv-btn{font-size:21px;min-height:52px}}
html.reduce-motion .cv-hero-img,html.reduce-motion .cv-hero-shine{animation:none}html.reduce-motion .cv-btn,html.reduce-motion .cv-btn2,html.reduce-motion .cv-pill,html.reduce-motion .cv-card{transition:none}
`;

/** Héroe con la portada del catálogo: la ilustración (con su título), una línea y la acción principal. */
export function CoverHero({ cover, alt, kicker, line, children, testId }: { cover: string; alt: string; kicker?: ReactNode; line?: ReactNode; children?: ReactNode; testId?: string }) {
  askFont();
  return (
    <section className="cv-hero" data-testid={testId}>
      <img src={cover} alt={alt} className="cv-hero-img" decoding="async" draggable={false} />
      <div className="cv-hero-shine" aria-hidden />
      <div className="cv-hero-shade" aria-hidden />
      <div className="cv-hero-body">
        <div className="cv-hero-text">
          {kicker && <span className="cv-chip">{kicker}</span>}
          {line && <p className="cv-hero-line">{line}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}
