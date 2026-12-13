import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { ChevronLeft, ClipboardCheck, Crown, Flame, School, FlaskConical } from 'lucide-react';
import { useGoBack } from '@/lib/navBack';
import { NAV, isActive } from './nav';
import { Logo } from '@/components/brand/Logo';
import { IconTile } from '@/components/ui/IconTile';
import { Avatar } from './Avatar';
import { useProgress } from '@/store/progress';
import { useAuth } from '@/store/auth';
import { spaceTitle } from '@/lib/spaceName';
import { useSettings } from '@/store/settings';
import { cn } from '@/lib/cn';
import { useEffect } from 'react';
import { NotesDock } from '@/features/notes/NotesDock';
import { RewardToast } from './RewardToast';

function useDisplayName() {
  const profile = useAuth((s) => s.profile);
  const local = useSettings((s) => s.name);
  return profile?.full_name || local || 'Learner';
}

function Sidebar() {
  const { pathname } = useLocation();
  const name = useDisplayName();
  const profile = useAuth((s) => s.profile);
  const streak = useProgress((s) => s.streak.current);
  return (
    <aside className="material fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-separator lg:flex">
      <div className="px-6 pt-7 pb-6">
        <Link to="/" aria-label="ECYR English — home">
          <Logo />
        </Link>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Main">
        {NAV.filter((n) => (!n.teacherOnly || profile?.role === 'teacher') && !(n.studentOnly && profile?.role === 'teacher')).map((item) => {
          const active = isActive(pathname, item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'flex h-11 items-center gap-3 rounded-[11px] px-3 text-[15px] font-medium transition-colors',
                active ? 'bg-card text-label shadow-card' : 'text-label hover:bg-fill-2',
              )}
            >
              <IconTile icon={item.icon} color={item.color} size={28} />
              {item.to === '/teacher' ? spaceTitle(profile?.full_name) : item.label}
            </NavLink>
          );
        })}
      </nav>
      <div className="p-3">
        <Link to="/profile" className="bg-card flex items-center gap-3 rounded-[14px] p-3 shadow-card hover:opacity-90">
          <Avatar name={name} size={40} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold">{name}</div>
            <div className="text-label-2 flex items-center gap-1 text-[12px]">
              {profile?.role === 'teacher' ? (
                <>
                  <Crown size={12} className="text-ink-orange" /> Teacher
                </>
              ) : (
                <>
                  <Flame size={12} className="text-ink-orange" /> Streak of {streak} {streak === 1 ? 'day' : 'days'}
                </>
              )}
            </div>
          </div>
        </Link>
      </div>
    </aside>
  );
}

function MobileTopBar() {
  const name = useDisplayName();
  const isTeacher = useAuth((s) => s.profile?.role === 'teacher');
  const fullName = useAuth((s) => s.profile?.full_name);
  const inClass = useAuth((s) => s.profile?.role === 'student' && !!s.profile.teacher_id);
  const { target, go } = useGoBack();
  return (
    <div className="material pt-safe hairline-b sticky top-0 z-30 lg:hidden">
      <div className="flex h-12 items-center justify-between px-4">
        <div className="flex min-w-0 items-center gap-1">
          {target && (
            <button
              type="button"
              onClick={go}
              aria-label="Back"
              title="Back"
              className="text-ink-blue -ml-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 active:bg-fill-2"
            >
              <ChevronLeft size={26} strokeWidth={2.5} />
            </button>
          )}
          <Link to="/" aria-label="Home">
            <Logo compact />
          </Link>
        </div>
        <div className="flex items-center gap-2">
          {isTeacher && (
            <Link
              to="/teacher"
              aria-label={spaceTitle(fullName)}
              className="text-ink-orange inline-flex h-8 w-8 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--orange)_14%,transparent)]"
            >
              <School size={16} />
            </Link>
          )}
          {inClass && (
            <Link
              to="/tasks"
              aria-label="My tasks"
              className="text-ink-red inline-flex h-8 w-8 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--red)_13%,transparent)]"
            >
              <ClipboardCheck size={16} />
            </Link>
          )}
          <Link to="/profile" aria-label="Profile">
            <Avatar name={name} size={32} />
          </Link>
        </div>
      </div>
    </div>
  );
}

function TabBar() {
  const { pathname } = useLocation();
  return (
    <nav
      aria-label="Tabs"
      className="material-strong hairline-t pb-safe fixed inset-x-0 bottom-0 z-30 lg:hidden"
    >
      <div className="mx-auto flex h-[52px] max-w-lg items-stretch">
        {NAV.filter((n) => n.tab).map((item) => {
          const active = isActive(pathname, item.to);
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
                active ? 'text-ink-blue' : 'text-label-2',
              )}
            >
              <Icon size={23} strokeWidth={active ? 2.4 : 1.9} />
              {item.label}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

/** Teacher free-practice mode: a constant reminder that nothing is being saved. */
function SandboxBanner() {
  const on = useSettings((s) => s.practiceSandbox);
  const set = useSettings((s) => s.set);
  if (!on) return null;
  return (
    <div role="status" className="sticky top-12 z-20 flex items-center justify-center gap-2 bg-[color-mix(in_srgb,var(--orange)_16%,var(--bg))] px-4 py-2 text-[13px] font-medium lg:top-0">
      <FlaskConical size={15} className="text-ink-orange shrink-0" />
      <span>Free practice mode: your progress is not saved.</span>
      <button type="button" className="text-ink-blue font-semibold" onClick={() => set({ practiceSandbox: false })}>
        Turn off
      </button>
    </div>
  );
}

/** Screens with drawing boards, 3D or game canvases keep their own size when text is enlarged. */
const KEEP_SIZE = /^\/(games|ielts|boards|practice\/draw|learn\/foundations\/|learn\/grammar\/(time-machine|time-family|tenses))/;
const ZOOM = { normal: undefined, large: 1.12, xl: 1.25 } as const;

export function AppShell() {
  const { pathname } = useLocation();
  const textSize = useSettings((s) => s.textSize);
  const zoom = KEEP_SIZE.test(pathname) ? undefined : ZOOM[textSize];
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  // Lets the intro curtain (index.html) know the app has rendered.
  useEffect(() => {
    requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready')));
  }, []);
  return (
    <div className="min-h-dvh">
      <a
        href="#contenido"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('contenido')?.focus();
        }}
      >
        Skip to content
      </a>
      <Sidebar />
      {/* lg:pr-12: a gutter for the floating tool dock (NotesDock, right edge) so it never covers content. */}
      <div className="lg:pl-[264px] lg:pr-12">
        <MobileTopBar />
        <SandboxBanner />
        <div id="contenido" tabIndex={-1} className="outline-none" style={zoom ? { zoom } : undefined}>
          <Outlet />
        </div>
      </div>
      <RewardToast />
      <TabBar />
      <NotesDock />
    </div>
  );
}
