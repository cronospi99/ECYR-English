import { lazy, Suspense, type ComponentType } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { PageLoader } from './components/ui/Misc';
import { RouteError } from './features/RouteError';
import { retryImport } from './lib/chunks';

function page(load: () => Promise<{ default: ComponentType }>) {
  // A file missing after a deploy reloads quietly instead of crashing the page (lib/chunks.ts).
  const C = lazy(retryImport(load));
  return (
    <Suspense fallback={<PageLoader />}>
      <C />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: page(() => import('./features/home/HomePage')) },
      { path: 'learn', element: page(() => import('./features/learn/LearnPage')) },
      { path: 'learn/foundations', element: page(() => import('./features/foundations/FoundationsPage')) },
      { path: 'learn/foundations/:topicId', element: page(() => import('./features/foundations/TopicPage')) },
      { path: 'learn/grammar', element: page(() => import('./features/grammar/GrammarHubPage')) },
      { path: 'learn/grammar/time-machine', element: page(() => import('./features/grammar/time-machine/TimeMachinePage')) },
      { path: 'learn/grammar/modals', element: page(() => import('./features/grammar/modals/ModalsPage')) },
      { path: 'learn/grammar/do-make', element: page(() => import('./features/grammar/do-make/DoMakePage')) },
      { path: 'learn/grammar/tenses', element: page(() => import('./features/grammar/tenses/TensesPage')) },
      { path: 'learn/grammar/time-family', element: page(() => import('./features/grammar/time-family/TimeFamilyPage')) },
      { path: 'learn/grammar/animations', element: page(() => import('./features/grammar/animations/AnimationsPage')) },
      { path: 'learn/:level/bank', element: page(() => import('./features/vocabbank/BankListPage')) },
      { path: 'learn/:level/bank/:id', element: page(() => import('./features/vocabbank/BankLessonPage')) },
      { path: 'learn/:level', element: page(() => import('./features/learn/LevelPage')) },
      { path: 'learn/:level/:unit', element: page(() => import('./features/learn/UnitPage')) },
      { path: 'exams/:examId', element: page(() => import('./features/exams/ExamPage')) },
      { path: 'practice', element: page(() => import('./features/practice/PracticePage')) },
      { path: 'practice/verbs', element: page(() => import('./features/verblab/VerbLabPage')) },
      { path: 'practice/phrasal-verbs', element: page(() => import('./features/practice/PhrasalVerbsPage')) },
      { path: 'practice/reading', element: page(() => import('./features/practice/ReadingPage')) },
      { path: 'practice/listening', element: page(() => import('./features/practice/ListeningPage')) },
      { path: 'practice/speaking', element: page(() => import('./features/practice/SpeakingPage')) },
      { path: 'practice/writing', element: page(() => import('./features/practice/WritingPage')) },
      { path: 'practice/vocabulary', element: page(() => import('./features/vocabulary/VocabularyPage')) },
      { path: 'placement', element: page(() => import('./features/placement/PlacementPage')) },
      { path: 'practice/review', element: page(() => import('./features/review/ReviewPage')) },
      { path: 'practice/pronunciation', element: page(() => import('./features/pronunciation/PronunciationPage')) },
      { path: 'practice/quick-listening', element: page(() => import('./features/quicklisten/QuickListeningPage')) },
      { path: 'practice/workshops', element: page(() => import('./features/workshops/WorkshopsPage')) },
      { path: 'practice/workshops/:id', element: page(() => import('./features/workshops/WorkshopsPage')) },
      { path: 'notes', element: page(() => import('./features/notes/NotesPage')) },
      { path: 'portfolio', element: page(() => import('./features/portfolio/PortfolioPage')) },
      { path: 'import', element: page(() => import('./features/migrate/ImportPage')) },
      { path: 'teacher', element: page(() => import('./features/teacher/TeacherPage')) },
      { path: 'admin/teachers', element: page(() => import('./features/admin/TeacherInvitesPage')) },
      { path: 'admin/stats', element: page(() => import('./features/admin/UsageStatsPage')) },
      { path: 'boards', element: page(() => import('./features/boards/BoardsPage')) },
      { path: 'practice/draw', element: page(() => import('./features/draw/DrawPage')) },
      { path: 'teacher/thread', element: page(() => import('./features/teacher/LessonThreadPage')) },
      { path: 'teacher/plans', element: page(() => import('./features/teacher/LessonPlansPage')) },
      { path: 'teacher/live-quiz', element: page(() => import('./features/livequiz/LiveQuiz')) },
      { path: 'teacher/student/:id', element: page(() => import('./features/teacher/StudentPage')) },
      { path: 'tasks', element: page(() => import('./features/tasks/TasksPage')) },
      { path: 'learn/visuals', element: page(() => import('./features/visuals/VisualsPage')) },
      { path: 'plan', element: page(() => import('./features/plan/PlanPage')) },
      { path: 'games', element: page(() => import('./features/games/GamesPage')) },
      { path: 'games/border-hop', element: <Navigate to="/border-hop" replace /> },
      // Earth Modals Explorer is now the "Travel rules" mode of Border Hop
      { path: 'play/earth-modals', element: <Navigate to="/border-hop?mode=travel" replace /> },
      { path: 'games/earth-modals', element: <Navigate to="/border-hop?mode=travel" replace /> },
      { path: 'games/cards', element: page(() => import('./features/cards/CardsPage')) },
      { path: 'ielts/:mod?', element: page(() => import('./features/ielts/IeltsPage')) },
      { path: 'toefl/:task?', element: page(() => import('./features/toefl/ToeflPage')) },
      { path: 'itep/:task?', element: page(() => import('./features/itep/ItepPage')) },
      { path: 'linguaskill/:task?', element: page(() => import('./features/linguaskill/LinguaskillPage')) },
      { path: 'gep/:level?/:part?', element: page(() => import('./features/gep/GepPage')) },
      { path: 'aptis/:part?', element: page(() => import('./features/aptis/AptisPage')) },
      { path: 'international', element: page(() => import('./features/international/InternationalExamsPage')) },
      { path: 'legal', element: page(() => import('./features/legal/LegalPage')) },
      { path: 'progress', element: page(() => import('./features/progress/ProgressPage')) },
      { path: 'profile', element: page(() => import('./features/profile/ProfilePage')) },
      { path: '*', element: page(() => import('./features/NotFound')) },
    ],
  },
  // Former "games" that are now grammar modules: keep old links working.
  ...(
    [
      ['time-machine', 'time-machine'],
      ['time-family', 'time-family'],
      ['modal-verbs-zone', 'modals'],
    ] as const
  ).map(([from, to]) => ({ path: `play/${from}`, element: <Navigate to={`/learn/grammar/${to}`} replace /> })),
  // Full-screen players (no chrome)
  { path: 'board/:id', element: page(() => import('./features/boards/BoardPage')), errorElement: <RouteError /> },
  // Live board for guests (QR without an account): runs over the live-game relay.
  { path: 'board-guest/:code', element: page(() => import('./features/boards/GuestBoardPage')), errorElement: <RouteError /> },
  { path: 'teacher/screen', element: page(() => import('./features/screen/ClassroomScreenPage')), errorElement: <RouteError /> },
  // Team games' host screens are shown on the projector: no sidebar or tab bar.
  // Where Is It? no longer has a team (QR) mode: old links go back to the game.
  { path: 'games/where-is-it/live', element: <Navigate to="/games/where-is-it" replace /> },
  // Find Them! no longer has a team mode or a gallery of drawn people.
  { path: 'games/find-them/live', element: <Navigate to="/games/find-them" replace /> },
  { path: 'games/find-them/gallery', element: <Navigate to="/games/find-them" replace /> },
  // Live classroom games: own screens, nested routes inside each app.
  { path: 'classwars/*', element: page(() => import('./features/classwars/ClassWarsApp')), errorElement: <RouteError /> },
  { path: 'impostor/*', element: page(() => import('./features/impostor/ImpostorApp')), errorElement: <RouteError /> },
  { path: 'doodle/*', element: page(() => import('./features/doodle/DoodleApp')), errorElement: <RouteError /> },
  { path: 'youdraw/*', element: page(() => import('./features/youdraw/YouDrawApp')), errorElement: <RouteError /> },
  { path: 'run', element: page(() => import('./features/run/RunApp')), errorElement: <RouteError /> },
  { path: 'hunt/*', element: page(() => import('./features/cluehunt/HuntApp')), errorElement: <RouteError /> },
  { path: 'events', element: page(() => import('./features/events/menu/EventsMenu')), errorElement: <RouteError /> },
  { path: 'teams/*', element: page(() => import('./features/teamplay/TeamsApp')), errorElement: <RouteError /> },
  { path: 'bingo/*', element: page(() => import('./features/events/bingo/BingoApp')), errorElement: <RouteError /> },
  { path: 'truths/*', element: page(() => import('./features/truths/TruthsApp')), errorElement: <RouteError /> },
  { path: 'racers/*', element: page(() => import('./features/racers/RacersApp')), errorElement: <RouteError /> },
  { path: 'taxi/*', element: page(() => import('./features/taxilive/TaxiLiveApp')), errorElement: <RouteError /> },
  { path: 'defenders/*', element: page(() => import('./features/defenders/DefendersApp')), errorElement: <RouteError /> },
  // Consequence Engine: listed in Games → 3D games.
  { path: 'games/conditionals', element: page(() => import('./features/conditionals/ConditionalsPage')), errorElement: <RouteError /> },
  { path: 'games/where-is-it', element: page(() => import('./features/whereisit/WhereIsItPage')), errorElement: <RouteError /> },
  { path: 'games/find-them', element: page(() => import('./features/findthem/FindThemPage')), errorElement: <RouteError /> },
  { path: 'games/find-them/realistic', element: page(() => import('./features/findthem/realistic/RealisticPage')), errorElement: <RouteError /> },
  { path: 'border-hop', element: page(() => import('./features/borderhop/BorderHopPage')), errorElement: <RouteError /> },
  { path: 'roulette/*', element: page(() => import('./features/roulette/RouletteApp')), errorElement: <RouteError /> },
  { path: 'toons3d', element: page(() => import('./features/toons3d/GalleryPage')), errorElement: <RouteError /> },
  { path: 'play/:slug', element: page(() => import('./features/games/PlayerPage')), errorElement: <RouteError /> },
]);
