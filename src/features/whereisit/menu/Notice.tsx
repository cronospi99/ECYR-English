import type { ReactNode } from 'react';
import { INK } from '@/components/game/toy';

/** La casa dormida: ventanas apagadas y luna. Avisos de "sin 3D" y de error. */
const SleepingHouse = () => (
  <svg viewBox="0 0 260 170" aria-hidden fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
    <rect x="3" y="3" width="254" height="164" rx="20" fill="#2b3f86" />
    <path d="M4 138h252v9a20 20 0 0 1-20 20H24a20 20 0 0 1-20-20z" fill="#1f7a3d" />
    <path d="M44 28a17 17 0 1 0 20 22 14 14 0 0 1-20-22z" fill="#ffc928" />
    <g fill="#fff4dc" stroke="none"><circle cx="96" cy="26" r="3" /><circle cx="34" cy="82" r="2.6" /><circle cx="222" cy="66" r="3" /><circle cx="206" cy="22" r="2.4" /></g>
    <path d="M164 62V38h16v36" fill="#8a4b1f" />
    <path d="M84 140V84h100v56z" fill="#fff4dc" />
    <path d="M70 90l64-48 64 48-10 9-54-41-54 41z" fill="#c0392b" />
    <path d="M104 140v-26a14 14 0 0 1 28 0v26z" fill="#8a4b1f" />
    <path d="M146 100h26v24h-26zM159 100v24M146 112h26" fill="#5b6a9c" />
    <path className="wm-doze" d="M108 122q4 4 8 0M120 122q4 4 8 0" strokeWidth="3.500" stroke="#fff4dc" />
    <g className="wm-zz" stroke="#fff4dc" strokeWidth="4"><path d="M198 88h11l-11 13h11" /><path d="M214 66h15l-15 17h15" /></g>
  </svg>
);

/** Cartel con la casa dormida, un título, una explicación y qué hacer. */
export function NoticeCard({ title, text, actions, testId }: { title: string; text: string; actions: ReactNode; testId: string }) {
  return (
    <div className="wm-end">
      <div className="ty-end wm-notice" role="alert" data-testid={testId}>
        <SleepingHouse />
        <h2 className="ty-h">{title}</h2>
        <p className="ty-end-l">{text}</p>
        <div className="ty-end-a">{actions}</div>
      </div>
    </div>
  );
}
