/** Lilita One, la letra de las portadas: se pide una sola vez y cae a una gruesa del sistema. */
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Lilita+One&display=swap';
let asked = false;
export function askDisplayFont() {
  if (asked || typeof document === 'undefined') return;
  asked = true;
  if (document.querySelector(`link[href="${FONT_URL}"]`)) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = FONT_URL;
  document.head.appendChild(l);
}
