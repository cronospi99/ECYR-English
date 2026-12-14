import { test } from '@playwright/test';
import { open } from './helpers';

// Solo para la rama de prueba e2e/wear-them (no va a main): arma conjuntos de Wear Them!, renderiza los personajes,
// sus caras y las prendas en hojas de contacto y las imprime en el registro (base64) para revisarlas. Nunca falla.

type Sheet = { name: string; urls: string[]; cols: number; cell: [number, number]; crop?: [number, number, number, number] };

async function emit(page: import('@playwright/test').Page, proj: string, sheet: Sheet) {
  const b64 = await page.evaluate(async (s) => {
    const imgs = await Promise.all(s.urls.map((u) => new Promise<HTMLImageElement | null>((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = u;
    })));
    const [cw, ch] = s.cell;
    const rows = Math.ceil(imgs.length / s.cols);
    const c = document.createElement('canvas');
    c.width = cw * s.cols;
    c.height = ch * rows;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.fillStyle = '#e9eef4';
    g.fillRect(0, 0, c.width, c.height);
    imgs.forEach((im, i) => {
      if (!im) return;
      const x = (i % s.cols) * cw, y = Math.floor(i / s.cols) * ch;
      if (s.crop) {
        const [fx, fy, fw, fh] = s.crop;
        g.drawImage(im, im.width * fx, im.height * fy, im.width * fw, im.height * fh, x, y, cw, ch);
      } else {
        const k = Math.min(cw / im.width, ch / im.height);
        g.drawImage(im, x + (cw - im.width * k) / 2, y + (ch - im.height * k) / 2, im.width * k, im.height * k);
      }
    });
    return c.toDataURL('image/jpeg', 0.8).split(',')[1] as string;
  }, sheet);
  const n = Math.ceil(b64.length / 6000);
  for (let i = 0; i < n; i++) console.log(`SHOT ${proj} ${sheet.name} ${i}/${n} ${b64.slice(i * 6000, (i + 1) * 6000)}`);
}

test('fotos Wear Them!', async ({ page }, info) => {
  test.setTimeout(600_000);
  const proj = info.project.name;
  if (proj !== 'desktop') return;
  try {
    await open(page, '/games/find-them?mode=wear&season=winter');
    await page.waitForFunction(() => !!(window as unknown as { __wear?: unknown; __ft3d?: unknown }).__wear && !!(window as unknown as { __ft3d?: unknown }).__ft3d, null, { timeout: 30_000 });
    // personajes vestidos (estación × hombre/mujer × 2 semillas) y su cara de cerca
    const res = await page.evaluate(async () => {
      type W = { makeOutfit: (s: string, w: string, seed: number) => { steps: { after: unknown; item: { layer: string } ; color: string | null }[]; start: unknown }; SEASONS: string[]; iconTraits: (i: unknown, c: unknown, w: string) => unknown; choicesFor: (st: unknown, s: string, w: string, seed: number) => { item: { layer: string }; color: string | null }[] };
      const w = (window as unknown as { __wear: W }).__wear;
      const ft = (window as unknown as { __ft3d: { hero: (t: unknown, h: number) => Promise<string>; garment: (t: unknown, l: string, px: number) => Promise<string> } }).__ft3d;
      const heroes: string[] = [], starts: string[] = [], icons: string[] = [], ms: number[] = [];
      for (const s of w.SEASONS) {
        for (const who of ['man', 'woman']) {
          for (const seed of [11, 29]) {
            const o = w.makeOutfit(s, who, seed);
            const t0 = performance.now();
            heroes.push(await ft.hero((o.steps[o.steps.length - 1] as { after: unknown }).after, 900));
            ms.push(Math.round(performance.now() - t0));
            if (seed === 11) starts.push(await ft.hero(o.start, 900));
            if (seed === 11 && who === 'woman') {
              const st = o.steps[0] as { item: { layer: string }; color: string | null };
              for (const c of w.choicesFor(st, s, who, seed)) icons.push(await ft.garment(w.iconTraits(c.item, c.color, who), c.item.layer, 200));
            }
          }
        }
      }
      return { heroes, starts, icons, ms };
    });
    console.log(`TIMING hero ms ${res.ms.join(',')}`);
    await emit(page, proj, { name: 'heroes', urls: res.heroes, cols: 8, cell: [245, 450] });
    await emit(page, proj, { name: 'faces', urls: res.starts, cols: 4, cell: [300, 300], crop: [0.28, 0.02, 0.44, 0.24] });
    await emit(page, proj, { name: 'starts', urls: res.starts, cols: 8, cell: [245, 450] });
    await emit(page, proj, { name: 'icons', urls: res.icons, cols: 6, cell: [150, 150] });
    // pantalla del juego (escritorio y celular)
    for (const [vw, vh, tag] of [[1280, 800, 'game-desktop'], [412, 860, 'game-phone']] as const) {
      const ctx = await page.context().browser()!.newContext(tag === 'game-phone' ? { baseURL: 'http://localhost:4173', viewport: { width: vw, height: vh }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { baseURL: 'http://localhost:4173', viewport: { width: vw, height: vh } });
      const p2 = await ctx.newPage();
      await open(p2, '/games/find-them?mode=wear&season=autumn');
      await p2.getByRole('button', { name: 'Play', exact: true }).click();
      await p2.waitForTimeout(9000);
      const buf = await p2.screenshot({ type: 'jpeg', quality: 62 });
      const b64 = buf.toString('base64');
      const n = Math.ceil(b64.length / 6000);
      for (let i = 0; i < n; i++) console.log(`SHOT ${proj} ${tag} ${i}/${n} ${b64.slice(i * 6000, (i + 1) * 6000)}`);
      await ctx.close();
    }
  } catch (e) {
    console.log(`SHOTERR ${proj} ${String(e).slice(0, 300)}`);
  }
});
