import { useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { Dashboard } from './components/Dashboard';
import { Footer } from './components/Footer';
import { FormulaSheetModal } from './components/FormulaSheetModal';
import { Header } from './components/Header';
import { QuickQuizModal } from './components/QuickQuizModal';
import { Sidebar } from './components/Sidebar';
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

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <Header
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
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
          isDesktopOpen={isDesktopSidebarOpen}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {activeTopic ? (
              <TopicWorkspace
                topic={activeTopic}
                onGoHome={handleGoHome}
                onSelectSubject={(id) => handleSelectSubject(id)}
              />
            ) : (
              <Dashboard
                selectedSubjectId={selectedSubjectId}
                onSelectSubject={handleSelectSubject}
                onSelectTopic={handleSelectTopic}
                onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
                onOpenQuiz={() => setIsQuizOpen(true)}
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
      />
      <QuickQuizModal
        isOpen={isQuizOpen}
        onClose={() => setIsQuizOpen(false)}
        onSelectTopic={handleSelectTopic}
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
