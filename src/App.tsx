import { useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import {
  ChemistryReferenceModal,
  type ChemistryRefTab,
} from './components/ChemistryReferenceModal';
import { Dashboard } from './components/Dashboard';
import { Footer } from './components/Footer';
import { FormulaSheetModal } from './components/FormulaSheetModal';
import { Header } from './components/Header';
import { QuickQuizModal } from './components/QuickQuizModal';
import { Sidebar } from './components/Sidebar';
import { SolvedExamplesModal } from './components/SolvedExamplesModal';
import { TopicWorkspace } from './components/TopicWorkspace';
import { ProgressProvider } from './context/ProgressContext';
import type { SubjectId } from './data/subjects';
import { getTopicById } from './data/syllabusData';

const THEME_STORAGE_KEY = 'hsc-live-lab-theme';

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
  const [isChemRefOpen, setIsChemRefOpen] = useState(false);
  const [chemRefTab, setChemRefTab] = useState<ChemistryRefTab>('elements');
  const [simulationFocusNonce, setSimulationFocusNonce] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId | null>(null);
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);

  const activeTopic = activeTopicId ? getTopicById(activeTopicId) : null;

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

  const handleSelectSubject = (subjectId: SubjectId | null) => {
    setActiveTopicId(null);
    setSelectedSubjectId(subjectId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTopic = (topicId: string) => {
    const found = getTopicById(topicId);
    if (!found) return;
    setActiveTopicId(topicId);
    setSelectedSubjectId(found.paperId as SubjectId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoHome = () => {
    setActiveTopicId(null);
    setSelectedSubjectId(null);
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSolvedExamples = (topicId: string | null = null) => {
    setIsFormulaSheetOpen(false);
    setSolvedModalTopicId(topicId);
    setIsSolvedModalOpen(true);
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
          selectedSubjectId={selectedSubjectId}
          activeTopicId={activeTopicId}
          onGoHome={handleGoHome}
          onSelectSubject={(id) => handleSelectSubject(id)}
          onSelectTopic={handleSelectTopic}
          onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
          onOpenQuiz={() => setIsQuizOpen(true)}
          onOpenChemistryRef={handleOpenChemistryRef}
          onOpenSolvedExamples={handleOpenSolvedExamples}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
          isDesktopOpen={isDesktopSidebarOpen}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <main
            className={`mx-auto w-full max-w-6xl flex-1 px-2.5 sm:px-6 lg:px-8 ${
              activeTopic ? 'py-2.5 sm:py-6' : 'py-4 sm:py-7'
            }`}
          >
            {activeTopic ? (
              <TopicWorkspace
                topic={activeTopic}
                onGoHome={handleGoHome}
                onSelectSubject={(id) => handleSelectSubject(id)}
                onOpenSolvedExamples={(id) => handleOpenSolvedExamples(id)}
                simulationFocusNonce={simulationFocusNonce}
              />
            ) : (
              <Dashboard
                selectedSubjectId={selectedSubjectId}
                onSelectSubject={handleSelectSubject}
                onSelectTopic={handleSelectTopic}
                onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
                onOpenQuiz={() => setIsQuizOpen(true)}
                onOpenChemistryRef={handleOpenChemistryRef}
                onOpenSolvedExamples={handleOpenSolvedExamples}
              />
            )}
          </main>

          <Footer />
        </div>
      </div>

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <FormulaSheetModal
        isOpen={isFormulaSheetOpen}
        onClose={() => setIsFormulaSheetOpen(false)}
        onSelectTopic={handleSelectTopic}
        onOpenSolvedExamples={(id) => handleOpenSolvedExamples(id)}
      />
      <QuickQuizModal
        isOpen={isQuizOpen}
        onClose={() => setIsQuizOpen(false)}
        onSelectTopic={handleSelectTopic}
      />
      <SolvedExamplesModal
        isOpen={isSolvedModalOpen}
        topicId={solvedModalTopicId}
        onClose={() => setIsSolvedModalOpen(false)}
        onJumpToSimulation={handleJumpToSimulation}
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
