import { ThemeProvider } from './contexts/ThemeContext';
import { I18nProvider } from './contexts/I18nContext';
import { ToastProvider } from './contexts/ToastContext';
import { RouterProvider, useRouter } from './contexts/RouterContext';
import { Layout } from './components/Layout';
import { AdminLoginView } from './views/AdminLoginView';
import { AdminDashboardView } from './views/AdminDashboardView';
import { QuizEditorView } from './views/QuizEditorView';
import { DashboardView } from './views/DashboardView';
import { LibraryView } from './views/LibraryView';
import { StudyView } from './views/StudyView';
import { StudyRunnerView } from './views/StudyRunnerView';
import { FlashcardView } from './views/FlashcardView';
import { SettingsView } from './views/SettingsView';
import { TrashView } from './views/TrashView';
import { TranslatorView } from './views/TranslatorView';

import { LoginView } from './views/LoginView';
import { AdminUsersView } from './views/AdminUsersView';
import { db } from './lib/db';
import { useEffect, useState } from 'react';

const AppContent = () => {
  const { currentView, navigate } = useRouter();
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      // Check if user is logged in
      const user = db.getCurrentUser();
      // If no user and not on login page, redirect
      // (Actually RouterContext default is dashboard, so we intercept here)
      if ((!user || user === 'default') && (currentView as unknown as string) !== 'login') {
        // Force login if no user. 
        // Note: 'default' was the old legacy user. We might want to force them to identify or just treat as guest?
        // Plan said "Migration Strategy... Auto-migrate existing 'current user'".
        // For now, let's treat 'default' as NOT logged in if we want to enforce the new system.
        // BUT, to be safe, let's allow 'default' to map to Guest or just force Login.
        // User asked for "sign up feature... or choose to log as guest".
        // So we should show Login screen.
        if (currentView !== 'login') {
          navigate('login');
        }
      }
      setIsAuthChecking(false);
    };
    checkAuth();
  }, [currentView]); // Re-check? Or just once? 
  // Better: On mount check. If not auth, set view to login.

  // However, simple check:
  if (isAuthChecking) return <div className="h-screen flex items-center justify-center bg-dark-950 text-white">Loading...</div>;

  if (currentView === 'login') return <LoginView />;

  const renderView = () => {
    switch (currentView) {
      case 'dashboard': return <DashboardView />;
      case 'library': return <LibraryView />;
      case 'practice': return <StudyRunnerView />; // The actual quiz runner

      case 'study': return <StudyView />;          // The new Study sets view
      case 'translator': return <TranslatorView />;
      case 'flashcards': return <FlashcardView />;
      case 'adminLogin': return <AdminLoginView />;
      case 'adminDashboard': return <AdminDashboardView />;
      case 'adminUsers': return <AdminUsersView />;
      case 'quizEditor': return <QuizEditorView />;
      case 'settings': return <SettingsView />;
      case 'trash': return <TrashView />;
      default: return <DashboardView />;
    }
  };

  return (
    <Layout>
      {renderView()}
    </Layout>
  );
};


function App() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <ToastProvider>
          <RouterProvider>
            <AppContent />
          </RouterProvider>
        </ToastProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}

export default App;
