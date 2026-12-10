import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { CopilotProvider } from './context/CopilotContext';
import { ThemeProvider } from './context/ThemeContext';
import { useAuth } from './hooks/useAuth';
import { clearIntroBootMask } from './lib/introLifecycle';
import { PageTransition, SkeletonCard, SkeletonChart, ToastProvider } from './components/ui';
import { AuthLayout } from './components/auth/AuthShell';
import { ServerStatusBanner } from './components/ui/ServerStatusBanner';
import Home from './pages/Home';

// Route-level code splitting for Auth & Authenticated App Pages
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));

const Layout = lazy(() => import('./components/Layout'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Brands = lazy(() => import('./pages/Brands'));
const Mentions = lazy(() => import('./pages/Mentions'));
const ReviewsRatings = lazy(() => import('./pages/ReviewsRatings'));
const SocialListening = lazy(() => import('./pages/SocialListening'));
const NewsMedia = lazy(() => import('./pages/NewsMedia'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Competitors = lazy(() => import('./pages/Competitors'));
const Reports = lazy(() => import('./pages/Reports'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const Profile = lazy(() => import('./pages/Profile'));

declare global {
  interface Window {
    isSettingsDirty?: boolean;
    handleSettingsTabSwitchInterception?: (newTab: string) => void;
  }
}

const getInitialAuthView = (): 'home' | 'login' | 'register' | 'forgot' | 'reset' | 'verify' => {
  const path = window.location.pathname;
  if (path.includes('reset-password')) return 'reset';
  if (path.includes('verify-email')) return 'verify';
  return 'home';
};

const RouteFallback: React.FC = () => (
  <div className="space-y-6 p-2" aria-busy="true" aria-label="Loading view">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
    </div>
    <SkeletonChart />
  </div>
);

const FullPageLoader: React.FC<{ label?: string }> = ({ label = 'Loading workspace...' }) => (
  <div className="min-h-screen app-root bg-[#F8F9FC] dark:bg-[#090D19] flex flex-col items-center justify-center space-y-3">
    <div className="animate-spin h-8 w-8 border-4 border-[#635BFF] dark:border-[#818CF8] border-t-transparent rounded-full" />
    <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] font-bold uppercase tracking-widest">
      {label}
    </p>
  </div>
);

const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  const [authView, setAuthView] = useState<'home' | 'login' | 'register' | 'forgot' | 'reset' | 'verify'>(
    getInitialAuthView
  );
  const [authDirection, setAuthDirection] = useState<number>(0);

  useEffect(() => {
    clearIntroBootMask();
  }, []);

  const navigateAuthView = (nextView: 'home' | 'login' | 'register' | 'forgot' | 'reset' | 'verify') => {
    if (authView === 'login' && nextView === 'register') {
      setAuthDirection(1);
    } else if (authView === 'register' && nextView === 'login') {
      setAuthDirection(-1);
    } else {
      setAuthDirection(0);
    }
    setAuthView(nextView);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleActiveTabChange = (newTab: string) => {
    if (window.isSettingsDirty && window.handleSettingsTabSwitchInterception) {
      window.handleSettingsTabSwitchInterception(newTab);
    } else {
      setActiveTab(newTab);
    }
  };

  // Auth state initialization loading screen (only when verifying an existing token)
  if (loading) {
    return <FullPageLoader label="Verifying Session..." />;
  }

  // Unauthenticated state rendering Public Homepage & Auth Views
  if (!user) {
    return (
      <>
        <AnimatePresence mode="wait">
          {(authView === 'login' || authView === 'register') && (
            <AuthLayout key="auth-flow">
              <Suspense fallback={<div className="w-full max-w-md h-[480px] rounded-3xl bp-skeleton" />}>
                <AnimatePresence mode="wait" custom={authDirection}>
                  {authView === 'login' ? (
                    <Login
                      key="auth-login"
                      direction={authDirection}
                      onRegisterClick={() => navigateAuthView('register')}
                      onForgotClick={() => navigateAuthView('forgot')}
                      onBackToHome={() => navigateAuthView('home')}
                    />
                  ) : (
                    <Register
                      key="auth-register"
                      direction={authDirection}
                      onLoginClick={() => navigateAuthView('login')}
                      onBackToHome={() => navigateAuthView('home')}
                    />
                  )}
                </AnimatePresence>
              </Suspense>
            </AuthLayout>
          )}
          {authView === 'forgot' && (
            <PageTransition key="auth-forgot">
              <Suspense fallback={<FullPageLoader label="Loading recovery..." />}>
                <ForgotPassword onBackToLogin={() => navigateAuthView('login')} />
              </Suspense>
            </PageTransition>
          )}
          {authView === 'reset' && (
            <PageTransition key="auth-reset">
              <Suspense fallback={<FullPageLoader label="Loading reset..." />}>
                <ResetPassword onBackToLogin={() => navigateAuthView('login')} />
              </Suspense>
            </PageTransition>
          )}
          {authView === 'verify' && (
            <PageTransition key="auth-verify">
              <Suspense fallback={<FullPageLoader label="Verifying email..." />}>
                <VerifyEmail onBackToLogin={() => navigateAuthView('login')} />
              </Suspense>
            </PageTransition>
          )}
          {authView === 'home' && (
            <Home
              key="auth-home"
              introRevealed={true}
              onSignInClick={() => navigateAuthView('login')}
              onGetStartedClick={() => navigateAuthView('register')}
            />
          )}
        </AnimatePresence>
        <ServerStatusBanner />
      </>
    );
  }

  // Main Authenticated App Layout
  return (
    <>
      <Suspense fallback={<FullPageLoader label="Loading BrandPulse Workspace..." />}>
        <Layout activeTab={activeTab} setActiveTab={handleActiveTabChange}>
          <Suspense fallback={<RouteFallback />}>
            <AnimatePresence mode="wait">
              <PageTransition key={activeTab}>
                {activeTab === 'dashboard' && <Dashboard setActiveTab={handleActiveTabChange} />}
                {activeTab === 'brands' && <Brands setActiveTab={handleActiveTabChange} />}
                {activeTab === 'mentions' && <Mentions />}
                {activeTab === 'news-media' && <NewsMedia setActiveTab={handleActiveTabChange} />}
                {activeTab === 'social-listening' && <SocialListening />}
                {activeTab === 'reviews-ratings' && <ReviewsRatings />}
                {activeTab === 'analytics' && <Analytics />}
                {activeTab === 'competitors' && <Competitors setActiveTab={handleActiveTabChange} />}
                {activeTab === 'customer-voice' && (
                  <Analytics focusSection="customer-voice" sectionTitle="Customer Voice & Sentiment" />
                )}
                {activeTab === 'location-intel' && (
                  <Analytics focusSection="location" sectionTitle="Location Intelligence" />
                )}
                {activeTab === 'ai-hub' && (
                  <Analytics focusSection="hub" sectionTitle="AI Intelligence Hub" />
                )}
                {activeTab === 'risk-center' && (
                  <Analytics focusSection="risk" sectionTitle="Risk & Crisis Center" />
                )}
                {activeTab === 'action-center' && (
                  <Analytics focusSection="action-plan" sectionTitle="AI Action Center" />
                )}
                {activeTab === 'priority-queue' && (
                  <Analytics focusSection="action-plan" sectionTitle="Priority Queue" />
                )}
                {activeTab === 'viral-issues' && (
                  <Analytics focusSection="risk" sectionTitle="Viral Issues Monitor" />
                )}
                {activeTab === 'reports' && <Reports />}
                {activeTab === 'admin' && user.role === 'admin' && <AdminPanel />}
                {activeTab === 'profile-view' && (
                  <Profile initialSubTab="view" setActiveTab={handleActiveTabChange} />
                )}
                {activeTab === 'profile-edit' && (
                  <Profile initialSubTab="edit" setActiveTab={handleActiveTabChange} />
                )}
                {activeTab === 'profile-password' && (
                  <Profile initialSubTab="password" setActiveTab={handleActiveTabChange} />
                )}
                {activeTab === 'profile-settings' && (
                  <Profile initialSubTab="settings" setActiveTab={handleActiveTabChange} />
                )}
              </PageTransition>
            </AnimatePresence>
          </Suspense>
        </Layout>
      </Suspense>
      <ServerStatusBanner />
    </>
  );
};

const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <CopilotProvider>
              <AppContent />
            </CopilotProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MotionConfig>
  );
};

export default App;
