import React, { useState, useEffect } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './hooks/useAuth';
import Layout from './components/Layout';
import { SplashScreen, WelcomeScreen } from './components/SplashAndWelcome';
import { PageTransition } from './components/ui';
import { AuthLayout } from './components/auth/AuthShell';
import { getUserAvatarUrl } from './utils/avatar';

// Pages
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';
import Dashboard from './pages/Dashboard';
import Brands from './pages/Brands';
import Mentions from './pages/Mentions';
import Analytics from './pages/Analytics';
import Reports from './pages/Reports';
import AdminPanel from './pages/AdminPanel';
import Profile from './pages/Profile';

declare global {
  interface Window {
    isSettingsDirty?: boolean;
    handleSettingsTabSwitchInterception?: (newTab: string) => void;
  }
}

const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  
  const [showSplash, setShowSplash] = useState<boolean>(() => Boolean(localStorage.getItem('token')));
  const [showWelcome, setShowWelcome] = useState<boolean>(false);
  const [hasGreeted, setHasGreeted] = useState<boolean>(false);
  
  const [authView, setAuthView] = useState<'home' | 'login' | 'register' | 'forgot' | 'reset' | 'verify'>(() => {
    const path = window.location.pathname;
    if (path.includes('reset-password')) return 'reset';
    if (path.includes('verify-email')) return 'verify';
    return 'home';
  });
  const [authDirection, setAuthDirection] = useState<number>(0);

  const navigateAuthView = (nextView: 'home' | 'login' | 'register' | 'forgot' | 'reset' | 'verify') => {
    if (authView === 'login' && nextView === 'register') {
      setAuthDirection(1);
    } else if (authView === 'register' && nextView === 'login') {
      setAuthDirection(-1);
    } else {
      setAuthDirection(0);
    }
    setAuthView(nextView);
  };

  // Track authenticated user to play Welcome Screen and Voice Intro
  useEffect(() => {
    if (user && !hasGreeted) {
      setShowWelcome(true);
      
      // Play voice greeting
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const firstName = user.name ? user.name.split(' ')[0] : 'Specialist';
        const utterance = new SpeechSynthesisUtterance(
          `Welcome back, ${firstName}. BrandPulse system initialized and fully operational.`
        );
        utterance.rate = 0.95;
        utterance.pitch = 1.0;
        window.speechSynthesis.speak(utterance);
      }

      const timer = setTimeout(() => {
        setShowWelcome(false);
        setHasGreeted(true);
      }, 3000); // 3 seconds welcome animation

      return () => clearTimeout(timer);
    }
  }, [user, hasGreeted]);

  // Reset greeting status upon logout
  useEffect(() => {
    if (!user) {
      setHasGreeted(false);
      setShowWelcome(false);
    }
  }, [user]);

  const handleActiveTabChange = (newTab: string) => {
    if (window.isSettingsDirty && window.handleSettingsTabSwitchInterception) {
      window.handleSettingsTabSwitchInterception(newTab);
    } else {
      setActiveTab(newTab);
    }
  };

  // 1. Cinematic Splash Screen
  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  // 2. Auth state initialization loading screen
  if (loading) {
    return (
      <div className="min-h-screen app-root bg-[#F8F9FC] flex flex-col items-center justify-center space-y-4">
        <div className="animate-spin h-8 w-8 border-4 border-[#6D4AFF] border-t-transparent rounded-full" />
        <p className="text-xs text-[#687087] font-bold uppercase tracking-widest animate-pulse">Authenticating Command Center...</p>
      </div>
    );
  }

  // 3. Unauthenticated state rendering Public Homepage & Auth Views
  if (!user) {
    return (
      <AnimatePresence mode="wait">
        {(authView === 'login' || authView === 'register') && (
          <AuthLayout key="auth-flow">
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
          </AuthLayout>
        )}
        {authView === 'forgot' && (
          <PageTransition key="auth-forgot">
            <ForgotPassword onBackToLogin={() => navigateAuthView('login')} />
          </PageTransition>
        )}
        {authView === 'reset' && (
          <PageTransition key="auth-reset">
            <ResetPassword onBackToLogin={() => navigateAuthView('login')} />
          </PageTransition>
        )}
        {authView === 'verify' && (
          <PageTransition key="auth-verify">
            <VerifyEmail onBackToLogin={() => navigateAuthView('login')} />
          </PageTransition>
        )}
        {authView === 'home' && (
          <Home
            key="auth-home"
            onSignInClick={() => navigateAuthView('login')}
            onGetStartedClick={() => navigateAuthView('register')}
          />
        )}
      </AnimatePresence>
    );
  }

  // 4. Welcome Screen Animation & Voice greeting
  if (showWelcome) {
    return <WelcomeScreen userName={user.name} userRole={user.role} profileImage={getUserAvatarUrl(user)} />;
  }

  // 5. Main Authenticated App Layout
  return (
    <Layout activeTab={activeTab} setActiveTab={handleActiveTabChange}>
      <AnimatePresence mode="wait">
        <PageTransition key={activeTab}>
          {activeTab === 'dashboard' && <Dashboard setActiveTab={handleActiveTabChange} />}
          {activeTab === 'brands' && <Brands />}
          {activeTab === 'mentions' && <Mentions />}
          {activeTab === 'news-media' && (
            <Mentions initialSource="news" sectionTitle="News & Media Coverage" />
          )}
          {activeTab === 'social-listening' && (
            <Mentions initialSource="twitter" sectionTitle="Social Listening Feed" />
          )}
          {activeTab === 'reviews-ratings' && (
            <Mentions initialSource="google_reviews" sectionTitle="Reviews & Ratings Monitor" />
          )}
          {activeTab === 'analytics' && <Analytics />}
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
          {activeTab === 'profile-view' && <Profile initialSubTab="view" setActiveTab={handleActiveTabChange} />}
          {activeTab === 'profile-edit' && <Profile initialSubTab="edit" setActiveTab={handleActiveTabChange} />}
          {activeTab === 'profile-password' && <Profile initialSubTab="password" setActiveTab={handleActiveTabChange} />}
          {activeTab === 'profile-settings' && <Profile initialSubTab="settings" setActiveTab={handleActiveTabChange} />}
        </PageTransition>
      </AnimatePresence>
    </Layout>
  );
};

const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </MotionConfig>
  );
};

export default App;
