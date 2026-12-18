/**
 * Where "back" goes from any in-app page: the parent screen in the app's
 * hierarchy (unit → level → Aprender, Listening → Práctica…). Top-level
 * screens (the tabs and the sidebar entries) have no parent.
 */
import { useCallback } from 'react';
import { create } from 'zustand';
import { useAuth } from '@/store/auth';
import { spaceTitle } from './spaceName';
import { useLocation, useNavigate } from 'react-router-dom';

export interface BackTarget {
  to: string;
  label: string;
}

const LABELS: Record<string, string> = {
  '/': 'Home',
  '/learn': 'Learn',
  '/learn/grammar': 'Grammar',
  '/learn/foundations': 'Foundations',
  '/practice': 'Practice',
  '/practice/workshops': 'Workshops',
  '/ielts': 'IELTS',
  '/toefl': 'Simulador TOEFL',
  '/itep': 'Simulador iTEP',
  '/linguaskill': 'Simulador Linguaskill',
  '/gep': 'Simulador GEP',
  '/aptis': 'Simulador APTIS',
  '/international': 'International Exams',
  '/games': 'Games',
  '/profile': 'Profile',
};

/** Screens whose parent is not simply "one segment up". */
const SPECIAL: Record<string, BackTarget> = {
  '/admin/teachers': { to: '/profile', label: 'Profile' },
  '/import': { to: '/profile', label: 'Profile' },
  '/boards': { to: '/', label: 'Home' },
  '/ielts': { to: '/international', label: 'International Exams' },
  '/toefl': { to: '/international', label: 'International Exams' },
  '/itep': { to: '/international', label: 'International Exams' },
  '/linguaskill': { to: '/international', label: 'International Exams' },
  '/gep': { to: '/international', label: 'International Exams' },
  '/aptis': { to: '/international', label: 'International Exams' },
};

const LEVEL = /^\/learn\/(a1|a2|b1|b2|c1|c2)$/i;

export function parentOf(pathname: string): BackTarget | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (SPECIAL[path]) return SPECIAL[path]!;
  const parts = path.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  // Exams belong to a level: /exams/a1-final → /learn/a1.
  if (parts[0] === 'exams') {
    const lvl = /^(a1|a2|b1|b2|c1|c2)/i.exec(parts[1] ?? '')?.[1];
    return lvl ? { to: `/learn/${lvl.toLowerCase()}`, label: lvl.toUpperCase() } : { to: '/learn', label: 'Learn' };
  }
  const up = '/' + parts.slice(0, -1).join('/');
  if (LEVEL.test(up)) return { to: up, label: up.split('/').pop()!.toUpperCase() };
  if (up === '/teacher') return { to: up, label: spaceTitle(useAuth.getState().profile?.full_name) };
  if (LABELS[up]) return { to: up, label: LABELS[up]! };
  return parentOf(up) ?? { to: '/', label: 'Home' };
}

/**
 * The back target a <Page> chose for itself (it may differ from the parent
 * screen, or be hidden with back={null}); the phone navigation bar shows it.
 */
export const usePageBack = create<{ path: string | null; target: BackTarget | null }>(() => ({ path: null, target: null }));

/** The back target of the screen on display: the page's own choice, else its parent screen. */
export function useBackTarget(): BackTarget | null {
  const { pathname } = useLocation();
  const own = usePageBack();
  return own.path === pathname ? own.target : parentOf(pathname);
}

/**
 * "Back" that feels native: returns to the previous in-app screen when there
 * is one (keeps its scroll and tab), otherwise opens the parent screen.
 */
export function useGoBack(fallback?: BackTarget | null) {
  const navigate = useNavigate();
  const shown = useBackTarget();
  const target = fallback ?? shown;
  const go = useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(target?.to ?? '/');
  }, [navigate, target]);
  return { target, go };
}
