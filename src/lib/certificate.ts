import type { CefrLevel } from '@/content/types';

/**
 * Level certificate as a vector PDF (A4 landscape), drawn with jsPDF so it
 * stays sharp when printed. Issued by the platform for completing every unit
 * of a CEFR level; it is a record of progress, not an official exam result.
 */

export const LEVEL_NAME: Record<CefrLevel, string> = {
  A1: 'Beginner',
  A2: 'Elementary',
  B1: 'Intermediate',
  B2: 'Upper Intermediate',
  C1: 'Advanced',
  C2: 'Proficiency',
};

/** Short CEFR "can do" summary printed on the certificate. */
export const LEVEL_CAN_DO: Record<CefrLevel, string> = {
  A1: 'can understand and use familiar everyday expressions, introduce themselves and ask and answer simple personal questions.',
  A2: 'can communicate in simple routine tasks, describe their background and surroundings, and talk about immediate needs.',
  B1: 'can deal with most travel situations, describe experiences, events and plans, and give brief reasons and explanations.',
  B2: 'can interact with fluency and spontaneity, understand complex texts on concrete and abstract topics, and argue a viewpoint.',
  C1: 'can express ideas fluently and precisely, use language flexibly for social, academic and professional purposes.',
  C2: 'can understand with ease virtually everything heard or read and express themselves spontaneously, very fluently and precisely.',
};

export interface CertificateData {
  name: string;
  level: CefrLevel;
  units: number;
  avgScore: number;
  issued: Date;
  /** Stable code to quote when someone asks to check the certificate. */
  code: string;
}

/** Short, stable verification code from the learner id, level and day. */
export function certificateCode(seed: string, level: CefrLevel, day: string): string {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (const ch of `${seed}|${level}|${day}`) {
    h1 = Math.imul(h1 ^ ch.charCodeAt(0), 16777619) >>> 0;
    h2 = Math.imul(h2 + ch.charCodeAt(0), 2246822519) >>> 0;
  }
  const s = (h1.toString(36) + h2.toString(36)).toUpperCase().replace(/[^A-Z0-9]/g, '').padEnd(10, '7');
  return `ECYR-${level}-${s.slice(0, 4)}-${s.slice(4, 8)}`;
}

async function logoDataUrl(): Promise<string | null> {
  try {
    const r = await fetch('/icon-512.png');
    if (!r.ok) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `data:image/png;base64,${btoa(bin)}`;
  } catch {
    return null;
  }
}

const LEVEL_COLOR: Record<CefrLevel, [number, number, number]> = {
  A1: [52, 199, 89],
  A2: [48, 176, 199],
  B1: [0, 122, 255],
  B2: [88, 86, 214],
  C1: [175, 82, 222],
  C2: [255, 45, 85],
};

export async function downloadCertificate(d: CertificateData): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const [r, g, b] = LEVEL_COLOR[d.level];
  const navy: [number, number, number] = [20, 28, 56];
  const gold: [number, number, number] = [201, 154, 46];

  // Paper and soft corner washes.
  doc.setFillColor(252, 251, 247);
  doc.rect(0, 0, W, H, 'F');
  for (let k = 0; k < 18; k++) {
    const a = 0.018;
    doc.setFillColor(r, g, b);
    doc.setGState(doc.GState({ opacity: a }));
    doc.circle(W + 20, -20, 260 - k * 12, 'F');
    doc.setFillColor(37, 99, 235);
    doc.circle(-30, H + 30, 240 - k * 11, 'F');
  }
  doc.setGState(doc.GState({ opacity: 1 }));

  // Double frame with corner ornaments.
  doc.setDrawColor(...gold);
  doc.setLineWidth(2.2);
  doc.roundedRect(26, 26, W - 52, H - 52, 10, 10, 'S');
  doc.setLineWidth(0.6);
  doc.roundedRect(36, 36, W - 72, H - 72, 7, 7, 'S');
  const corner = (x: number, y: number, sx: number, sy: number) => {
    doc.setLineWidth(1.2);
    doc.line(x, y + sy * 28, x, y);
    doc.line(x, y, x + sx * 28, y);
    doc.setFillColor(...gold);
    doc.circle(x + sx * 6, y + sy * 6, 2.2, 'F');
  };
  corner(48, 48, 1, 1);
  corner(W - 48, 48, -1, 1);
  corner(48, H - 48, 1, -1);
  corner(W - 48, H - 48, -1, -1);

  // Header: logo + platform name.
  const logo = await logoDataUrl();
  const cx = W / 2;
  if (logo) doc.addImage(logo, 'PNG', cx - 22, 58, 44, 44);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...navy);
  doc.setCharSpace(3);
  doc.text('ECYR ENGLISH', cx, logo ? 118 : 90, { align: 'center' });
  doc.setCharSpace(0);

  doc.setFont('times', 'bold');
  doc.setFontSize(40);
  doc.text('Certificate of Achievement', cx, 168, { align: 'center' });
  doc.setDrawColor(...gold);
  doc.setLineWidth(1);
  doc.line(cx - 120, 182, cx + 120, 182);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(90, 96, 112);
  doc.text('This certifies that', cx, 212, { align: 'center' });

  // Learner name, shrunk to fit.
  doc.setFont('times', 'bolditalic');
  let size = 38;
  doc.setFontSize(size);
  while (doc.getTextWidth(d.name) > W - 260 && size > 20) doc.setFontSize(--size);
  doc.setTextColor(...navy);
  doc.text(d.name, cx, 256, { align: 'center' });
  doc.setDrawColor(200, 200, 210);
  doc.setLineWidth(0.6);
  doc.line(cx - 200, 268, cx + 200, 268);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(70, 76, 92);
  doc.text(`has successfully completed all ${d.units} units of the`, cx, 296, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(r, g, b);
  doc.text(`CEFR ${d.level} · ${LEVEL_NAME[d.level]} course`, cx, 322, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(90, 96, 112);
  const lines = doc.splitTextToSize(`At this level, the learner ${LEVEL_CAN_DO[d.level]}`, 520);
  doc.text(lines, cx, 348, { align: 'center', lineHeightFactor: 1.4 });

  // Seal (bottom centre).
  const sy = H - 118;
  doc.setFillColor(...gold);
  for (let k = 0; k < 24; k++) {
    const a = (Math.PI * 2 * k) / 24;
    doc.circle(cx + Math.cos(a) * 40, sy + Math.sin(a) * 40, 7, 'F');
  }
  doc.circle(cx, sy, 40, 'F');
  doc.setFillColor(r, g, b);
  doc.circle(cx, sy, 32, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(1);
  doc.circle(cx, sy, 28, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text(d.level, cx, sy + 8, { align: 'center' });

  // Footer columns: date / score / code.
  const date = d.issued.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const col = (x: number, label: string, value: string) => {
    doc.setDrawColor(190, 190, 200);
    doc.setLineWidth(0.6);
    doc.line(x - 90, H - 112, x + 90, H - 112);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...navy);
    doc.text(value, x, H - 120, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 126, 140);
    doc.setCharSpace(1);
    doc.text(label.toUpperCase(), x, H - 98, { align: 'center' });
    doc.setCharSpace(0);
  };
  col(190, 'Date of issue', date);
  col(W - 190, 'Average unit score', `${d.avgScore}%`);

  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(120, 126, 140);
  doc.text(`Certificate code: ${d.code}`, cx, H - 52, { align: 'center' });
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.text('Issued by the ECYR English platform for course completion. It is not an official CEFR examination result.', cx, H - 42, { align: 'center' });

  doc.save(`ECYR-English-${d.level}-certificate.pdf`);
}
