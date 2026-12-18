import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import { SkinWheel, WHEEL_CSS, type WheelSkin } from '@/features/screen/widgets/wheelSkins';

const SKINS: Exclude<WheelSkin, 'classic'>[] = ['casino', 'gameshow', 'neon', 'pizza', 'pirate', 'slot'];
const norm = (d: number) => ((d % 360) + 360) % 360;
const params = new URLSearchParams(location.search);
const N = Number(params.get('n') ?? 8);
const NAMES = ['Valentina', 'Santiago', 'Mariana', 'Juan José', 'Isabella', 'Samuel', 'Sofía', 'Mateo', 'Luciana', 'Emiliano', 'Gabriela', 'Tomás', 'Salomé', 'Martín', 'Antonella', 'Nicolás', 'Daniela', 'Sebastián', 'Camila', 'Alejandro', 'Sara', 'Jerónimo', 'Manuela', 'David'].slice(0, N);

function One({ skin }: { skin: Exclude<WheelSkin, 'classic'> }) {
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [seq, setSeq] = useState(0);
  const [win, setWin] = useState('');
  const spin = (forced?: number) => {
    const n = NAMES.length; const a = 360 / n;
    const i = forced ?? Math.floor(Math.random() * n);
    const target = 360 - (i + 0.5) * a;
    const next = rot + 360 * 6 + norm(target - rot);
    setSpinning(true); setRot(next); setPick(i); setSeq((s) => s + 1); setWin('');
    setTimeout(() => { setSpinning(false); setWin(NAMES[i]!); }, 4300);
  };
  return (
    <div data-skin={skin} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div style={{ height: 300, width: 300, display: 'flex', justifyContent: 'center' }}>
        <SkinWheel skin={skin} names={NAMES} rot={rot} spinning={spinning} pick={pick} seq={seq} uid={'h' + skin} />
      </div>
      <button id={'spin-' + skin} onClick={() => spin(Number(params.get('pick') ?? NaN) >= 0 ? Number(params.get('pick')) : undefined)}>{skin} spin</button>
      <div id={'win-' + skin}>{win}</div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 320px)', gap: 16, padding: 16 }}>
    <style>{WHEEL_CSS}</style>
    {SKINS.map((s) => <One key={s} skin={s} />)}
  </div>,
);
