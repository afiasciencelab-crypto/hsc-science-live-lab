import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { BottomNav, type BottomNavTab } from './components/BottomNav';
import {
  ExamHubView,
  LabsHubView,
  ProfileView,
  StudyRoomView,
} from './components/BottomTabViews';
import {
  ChemistryReferenceModal,
  type ChemistryRefTab,
} from './components/ChemistryReferenceModal';
import { ChapterView } from './components/ChapterView';
import { Dashboard } from './components/Dashboard';
import { FormulaSheetModal } from './components/FormulaSheetModal';
import { Header } from './components/Header';
import { QuickQuizModal } from './components/QuickQuizModal';
import { ReverseSolverModal } from './components/ReverseSolverModal';
import { Sidebar } from './components/Sidebar';
import { SolvedExamplesModal } from './components/SolvedExamplesModal';
import { TopicWorkspace } from './components/TopicWorkspace';
import { ProgressProvider } from './context/ProgressContext';
import { SUBJECTS, type SubjectId } from './data/subjects';
import { getPaperById, getTopicById } from './data/syllabusData';
import { REVERSE_SOLVERS } from './utils/reverseSolvers';

const THEME_STORAGE_KEY = 'hsc-live-lab-theme';

type NavView = 'home' | 'subject' | 'chapter' | 'topic' | 'labs' | 'exam' | 'study' | 'profile';
type TopicNavSource = 'search' | 'subject' | 'chapter' | 'direct';

interface NavState {
  view: NavView;
  subjectId: SubjectId | null;
  chapterId?: string | null;
  topicId: string | null;
  openedFromSearch?: boolean;
}

const HOME_NAV_STATE: NavState = {
  view: 'home',
  subjectId: null,
  chapterId: null,
  topicId: null,
  openedFromSearch: false,
};

function isValidSubjectId(value: unknown): value is SubjectId {
  return typeof value === 'string' && SUBJECTS.some((s) => s.id === value);
}

function normalizeNavState(raw: unknown): NavState {
  if (!raw || typeof raw !== 'object') return HOME_NAV_STATE;
  const candidate = raw as Partial<NavState>;

  if (candidate.view === 'topic' && typeof candidate.topicId === 'string') {
    const found = getTopicById(candidate.topicId);
    if (found) {
      return {
        view: 'topic',
        subjectId: found.paperId as SubjectId,
        chapterId: candidate.chapterId === found.chapterId ? found.chapterId : null,
        topicId: found.id,
        openedFromSearch: Boolean(candidate.openedFromSearch),
      };
    }
  }

  if (
    candidate.view === 'chapter' &&
    isValidSubjectId(candidate.subjectId) &&
    typeof candidate.chapterId === 'string'
  ) {
    const paper = getPaperById(candidate.subjectId);
    if (paper?.chapters.some((ch) => ch.id === candidate.chapterId)) {
      return {
        view: 'chapter',
        subjectId: candidate.subjectId,
        chapterId: candidate.chapterId,
        topicId: null,
        openedFromSearch: false,
      };
    }
  }

  if (candidate.view === 'subject' && isValidSubjectId(candidate.subjectId)) {
    return {
      view: 'subject',
      subjectId: candidate.subjectId,
      chapterId: null,
      topicId: null,
      openedFromSearch: false,
    };
  }

  if (
    candidate.view === 'labs' ||
    candidate.view === 'exam' ||
    candidate.view === 'study' ||
    candidate.view === 'profile'
  ) {
    return {
      view: candidate.view,
      subjectId: null,
      chapterId: null,
      topicId: null,
      openedFromSearch: false,
    };
  }

  return HOME_NAV_STATE;
}

function getInitialNavState(): NavState {
  if (typeof window === 'undefined') return HOME_NAV_STATE;
  return normalizeNavState(window.history.state);
}

function getInitialDarkMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return false;
}

function AppShell() {
  const [isDarkMode, setIsDarkMode] = useState<boolean>(getInitialDarkMode);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isFormulaSheetOpen, setIsFormulaSheetOpen] = useState(false);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [isSolvedModalOpen, setIsSolvedModalOpen] = useState(false);
  const [solvedModalTopicId, setSolvedModalTopicId] = useState<string | null>(null);
  const [isSolverModalOpen, setIsSolverModalOpen] = useState(false);
  const [solverModalId, setSolverModalId] = useState<string | null>(null);
  const [isChemRefOpen, setIsChemRefOpen] = useState(false);
  const [chemRefTab, setChemRefTab] = useState<ChemistryRefTab>('elements');
  const [simulationFocusNonce, setSimulationFocusNonce] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [navState, setNavState] = useState<NavState>(getInitialNavState);

  const navStateRef = useRef<NavState>(navState);
  navStateRef.current = navState;
  const historyTrailRef = useRef<NavState[]>([navState]);

  const selectedSubjectId = navState.subjectId;
  const activeTopicId = navState.topicId;
  const activeTopic = activeTopicId ? getTopicById(activeTopicId) : null;

  const activeChapterContext = (() => {
    if (navState.view !== 'chapter' || !navState.subjectId || !navState.chapterId) return null;
    const subject = SUBJECTS.find((item) => item.id === navState.subjectId);
    const paper = getPaperById(navState.subjectId);
    if (!subject || !paper) return null;
    const chapterIndex = paper.chapters.findIndex((ch) => ch.id === navState.chapterId);
    if (chapterIndex < 0) return null;
    return {
      subject,
      chapter: paper.chapters[chapterIndex],
      chapterIndex,
    };
  })();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const normalized = normalizeNavState(window.history.state);
    window.history.replaceState(normalized, '');
    historyTrailRef.current = [normalized];

    const onPopState = (event: PopStateEvent) => {
      const next = normalizeNavState(event.state);
      setNavState(next);
      const trail = historyTrailRef.current;
      if (
        trail.length > 1 &&
        trail[trail.length - 2].view === next.view &&
        trail[trail.length - 2].subjectId === next.subjectId &&
        (trail[trail.length - 2].chapterId ?? null) === (next.chapterId ?? null) &&
        trail[trail.length - 2].topicId === next.topicId
      ) {
        trail.pop();
      } else {
        historyTrailRef.current = [next];
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDarkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage write errors in restricted contexts
    }
  }, [isDarkMode]);

  const pushNavState = useCallback((next: NavState) => {
    const prev = navStateRef.current;
    if (
      prev.view === next.view &&
      prev.subjectId === next.subjectId &&
      (prev.chapterId ?? null) === (next.chapterId ?? null) &&
      prev.topicId === next.topicId
    ) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setNavState(next);
    historyTrailRef.current = [...historyTrailRef.current, next];
    if (typeof window !== 'undefined') {
      window.history.pushState(next, '');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectSubject = useCallback(
    (subjectId: SubjectId | null) => {
      if (!subjectId) {
        pushNavState(HOME_NAV_STATE);
        return;
      }
      pushNavState({
        view: 'subject',
        subjectId,
        chapterId: null,
        topicId: null,
        openedFromSearch: false,
      });
    },
    [pushNavState]
  );

  const handleSelectChapter = useCallback(
    (subjectId: SubjectId, chapterId: string) => {
      pushNavState({
        view: 'chapter',
        subjectId,
        chapterId,
        topicId: null,
        openedFromSearch: false,
      });
    },
    [pushNavState]
  );

  const handleSelectTopic = useCallback(
    (topicId: string, source: TopicNavSource = 'direct') => {
      const found = getTopicById(topicId);
      if (!found) return;
      pushNavState({
        view: 'topic',
        subjectId: found.paperId as SubjectId,
        chapterId: source === 'chapter' ? found.chapterId : null,
        topicId,
        openedFromSearch: source === 'search',
      });
    },
    [pushNavState]
  );

  const handleGoHome = useCallback(() => {
    setSearchQuery('');
    const trail = historyTrailRef.current;
    if (trail.length > 1 && trail[trail.length - 2].view === 'home') {
      window.history.back();
      return;
    }
    pushNavState(HOME_NAV_STATE);
  }, [pushNavState]);

  const handleBackFromSubject = useCallback(() => {
    const trail = historyTrailRef.current;
    if (trail.length > 1 && trail[trail.length - 2].view === 'home') {
      window.history.back();
      return;
    }
    pushNavState(HOME_NAV_STATE);
  }, [pushNavState]);

  const handleBackFromChapter = useCallback(() => {
    const current = navStateRef.current;
    const trail = historyTrailRef.current;
    if (
      current.subjectId &&
      trail.length > 1 &&
      trail[trail.length - 2].view === 'subject' &&
      trail[trail.length - 2].subjectId === current.subjectId
    ) {
      window.history.back();
      return;
    }
    if (current.subjectId) {
      pushNavState({
        view: 'subject',
        subjectId: current.subjectId,
        chapterId: null,
        topicId: null,
        openedFromSearch: false,
      });
      return;
    }
    pushNavState(HOME_NAV_STATE);
  }, [pushNavState]);

  const handleBackFromTopic = useCallback(() => {
    const current = navStateRef.current;
    const trail = historyTrailRef.current;

    if (current.openedFromSearch) {
      if (trail.length > 1 && trail[trail.length - 2].view === 'home') {
        window.history.back();
        return;
      }
      pushNavState(HOME_NAV_STATE);
      return;
    }

    if (current.chapterId && current.subjectId) {
      if (
        trail.length > 1 &&
        trail[trail.length - 2].view === 'chapter' &&
        trail[trail.length - 2].subjectId === current.subjectId &&
        trail[trail.length - 2].chapterId === current.chapterId
      ) {
        window.history.back();
        return;
      }
      pushNavState({
        view: 'chapter',
        subjectId: current.subjectId,
        chapterId: current.chapterId,
        topicId: null,
        openedFromSearch: false,
      });
      return;
    }

    if (current.subjectId) {
      if (
        trail.length > 1 &&
        trail[trail.length - 2].view === 'subject' &&
        trail[trail.length - 2].subjectId === current.subjectId
      ) {
        window.history.back();
        return;
      }
      pushNavState({
        view: 'subject',
        subjectId: current.subjectId,
        chapterId: null,
        topicId: null,
        openedFromSearch: false,
      });
      return;
    }

    pushNavState(HOME_NAV_STATE);
  }, [pushNavState]);

  const handleSelectSection = useCallback(
    (section: 'labs' | 'exam' | 'study' | 'profile') => {
      setSearchQuery('');
      pushNavState({
        view: section,
        subjectId: null,
        chapterId: null,
        topicId: null,
        openedFromSearch: false,
      });
    },
    [pushNavState]
  );

  const handleSelectBottomTab = useCallback(
    (tab: BottomNavTab) => {
      if (tab === 'home') {
        handleGoHome();
        return;
      }
      handleSelectSection('labs');
    },
    [handleGoHome, handleSelectSection]
  );

  const activeBottomTab: BottomNavTab =
    navState.view === 'labs' ||
    navState.view === 'subject' ||
    navState.view === 'chapter' ||
    navState.view === 'topic'
      ? 'labs'
      : 'home';

  const handleOpenSolvedExamples = (topicId: string | null = null) => {
    setIsFormulaSheetOpen(false);
    setSolvedModalTopicId(topicId);
    setIsSolvedModalOpen(true);
  };

  const handleOpenReverseSolver = (topicOrSolverId: string | null = null) => {
    setIsFormulaSheetOpen(false);
    if (!topicOrSolverId) {
      setSolverModalId(REVERSE_SOLVERS[0].id);
    } else {
      // Map topicId to relevant solver if possible, or use id directly
      const match = REVERSE_SOLVERS.find(
        (s) => s.id === topicOrSolverId || s.id.includes(topicOrSolverId)
      );
      setSolverModalId(match ? match.id : REVERSE_SOLVERS[0].id);
    }
    setIsSolverModalOpen(true);
  };

  const handleJumpToSimulation = (topicId: string) => {
    setIsSolvedModalOpen(false);
    handleSelectTopic(topicId);
    setSimulationFocusNonce((prev) => prev + 1);
  };

  const handleOpenChemistryRef = (tab: ChemistryRefTab) => {
    setChemRefTab(tab);
    setIsChemRefOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-sky-100/90 via-indigo-50/90 to-teal-100/90 text-slate-900 transition-colors duration-200 dark:from-slate-950/95 dark:via-indigo-950/90 dark:to-slate-900/95 dark:text-slate-100">
      <Header
        activeTopic={activeTopic}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onClearSearch={() => setSearchQuery('')}
        onSelectTopic={handleSelectTopic}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        onToggleDesktopSidebar={() => setIsDesktopSidebarOpen((prev) => !prev)}
        isDesktopSidebarOpen={isDesktopSidebarOpen}
        onGoHome={handleGoHome}
      />

      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        <Sidebar
          activeView={navState.view}
          selectedSubjectId={selectedSubjectId}
          activeTopicId={activeTopicId}
          onGoHome={handleGoHome}
          onOpenSection={handleSelectSection}
          onSelectSubject={(id) => handleSelectSubject(id)}
          onSelectTopic={(id) => handleSelectTopic(id, 'direct')}
          onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
          onOpenQuiz={() => setIsQuizOpen(true)}
          onOpenChemistryRef={handleOpenChemistryRef}
          onOpenSolvedExamples={handleOpenSolvedExamples}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
          isDesktopOpen={isDesktopSidebarOpen}
        />

        <div className="flex min-w-0 flex-1 flex-col pb-20">
          <main
            className={`mx-auto w-full max-w-6xl flex-1 px-2 sm:px-6 lg:px-8 ${
              activeTopic ? 'py-1.5 sm:py-3' : 'py-3 sm:py-6'
            }`}
          >
            {activeTopic ? (
              <TopicWorkspace
                topic={activeTopic}
                onBack={handleBackFromTopic}
                onSelectSubject={(id) => handleSelectSubject(id)}
                onOpenSolvedExamples={(id) => handleOpenSolvedExamples(id)}
                onOpenReverseSolver={(id) => handleOpenReverseSolver(id)}
                simulationFocusNonce={simulationFocusNonce}
              />
            ) : activeChapterContext ? (
              <ChapterView
                subject={activeChapterContext.subject}
                chapter={activeChapterContext.chapter}
                chapterIndex={activeChapterContext.chapterIndex}
                onBack={handleBackFromChapter}
                onSelectTopic={(id) => handleSelectTopic(id, 'chapter')}
                onOpenSolvedExamples={handleOpenSolvedExamples}
                onOpenReverseSolver={handleOpenReverseSolver}
                onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
              />
            ) : navState.view === 'labs' ? (
              <LabsHubView
                onSelectSubject={handleSelectSubject}
                onSelectTopic={(id) => handleSelectTopic(id, 'direct')}
                onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
                onOpenChemistryRef={handleOpenChemistryRef}
              />
            ) : navState.view === 'exam' ? (
              <ExamHubView
                onOpenQuiz={() => setIsQuizOpen(true)}
                onOpenSolvedExamples={handleOpenSolvedExamples}
              />
            ) : navState.view === 'study' ? (
              <StudyRoomView
                onSelectTopic={(id) => handleSelectTopic(id, 'direct')}
                onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
              />
            ) : navState.view === 'profile' ? (
              <ProfileView
                onOpenAuthModal={() => setIsAuthModalOpen(true)}
                onSelectSubject={handleSelectSubject}
              />
            ) : (
              <Dashboard
                selectedSubjectId={selectedSubjectId}
                onSelectSubject={handleSelectSubject}
                onSelectChapter={handleSelectChapter}
                onBackFromSubject={handleBackFromSubject}
                onSelectTopic={(id) =>
                  handleSelectTopic(id, selectedSubjectId ? 'subject' : 'direct')
                }
                onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
                onOpenQuiz={() => setIsQuizOpen(true)}
                onOpenChemistryRef={handleOpenChemistryRef}
                onOpenSolvedExamples={handleOpenSolvedExamples}
              />
            )}
          </main>
        </div>
      </div>

      <BottomNav activeTab={activeBottomTab} onSelectTab={handleSelectBottomTab} />

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <FormulaSheetModal
        isOpen={isFormulaSheetOpen}
        onClose={() => setIsFormulaSheetOpen(false)}
        onSelectTopic={(id) => handleSelectTopic(id, 'direct')}
        onOpenSolvedExamples={(id) => handleOpenSolvedExamples(id)}
        onOpenReverseSolver={(id) => handleOpenReverseSolver(id)}
      />
      <QuickQuizModal
        isOpen={isQuizOpen}
        onClose={() => setIsQuizOpen(false)}
        onSelectTopic={(id) => handleSelectTopic(id, 'direct')}
      />
      <SolvedExamplesModal
        isOpen={isSolvedModalOpen}
        topicId={solvedModalTopicId}
        onClose={() => setIsSolvedModalOpen(false)}
        onJumpToSimulation={handleJumpToSimulation}
      />
      <ReverseSolverModal
        isOpen={isSolverModalOpen}
        initialSolverId={solverModalId}
        onClose={() => setIsSolverModalOpen(false)}
      />
      <ChemistryReferenceModal
        isOpen={isChemRefOpen}
        initialTab={chemRefTab}
        onClose={() => setIsChemRefOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ProgressProvider>
      <AppShell />
    </ProgressProvider>
  );
}
