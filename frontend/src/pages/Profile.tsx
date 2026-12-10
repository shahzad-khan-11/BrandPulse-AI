import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  Bot,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  Phone,
  Shield,
  SlidersHorizontal,
  Sparkles,
  User as UserIcon,
  UserCog,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { getUserAvatarUrl } from '../utils/avatar';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../lib/motion';
import { cn } from '../lib/utils';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '../components/ui';
import { AvatarEditorModal } from '../components/profile/AvatarEditorModal';
import { ProfileHeaderCard } from '../components/profile/ProfileHeaderCard';
import { SettingToggleRow } from '../components/profile/SettingsControls';

declare global {
  interface Window {
    isSettingsDirty?: boolean;
    handleSettingsTabSwitchInterception?: (pendingTab: string) => void;
  }
}

type SettingsSectionId = 'profile' | 'security' | 'preferences' | 'notifications' | 'account';

interface ProfileProps {
  initialSubTab?: 'view' | 'edit' | 'password' | 'settings';
  setActiveTab?: (tab: string) => void;
}

interface SettingsState {
  workspaceName: string;
  timezone: string;
  language: string;
  region: string;
  aiAssistantEnabled: boolean;
  autoAiInsights: boolean;
  autoExecReports: boolean;
  aiResponseLanguage: string;
  emailNotifications: boolean;
  riskAlertNotifications: boolean;
  weeklySummary: boolean;
  desktopNotifications: boolean;
  theme: string;
  compactLayout: boolean;
  sidebarCollapsed: boolean;
  defaultPdfFormat: boolean;
  includeCharts: boolean;
  includeExecutiveSummary: boolean;
}

interface SecurityState {
  activeSessions: number;
  twoFactorEnabled: boolean;
  emailServiceAvailable?: boolean;
  lastLogin?: string | null;
  lastLoginDays?: number | null;
  passwordLastChangedDays?: number;
}

const DEFAULT_SETTINGS: SettingsState = {
  workspaceName: '',
  timezone: 'UTC+05:30 (IST)',
  language: 'English (US)',
  region: 'India / South Asia',
  aiAssistantEnabled: true,
  autoAiInsights: true,
  autoExecReports: false,
  aiResponseLanguage: 'English',
  emailNotifications: true,
  riskAlertNotifications: true,
  weeklySummary: false,
  desktopNotifications: false,
  theme: 'light',
  compactLayout: false,
  sidebarCollapsed: false,
  defaultPdfFormat: true,
  includeCharts: true,
  includeExecutiveSummary: true,
};

const NAV_ITEMS: Array<{
  id: SettingsSectionId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'profile', label: 'My Profile', shortLabel: 'My Profile', icon: UserIcon },
  { id: 'security', label: 'Password & Security', shortLabel: 'Security', icon: Shield },
  { id: 'preferences', label: 'Preferences', shortLabel: 'Preferences', icon: SlidersHorizontal },
  { id: 'notifications', label: 'Notifications', shortLabel: 'Notifications', icon: Bell },
  { id: 'account', label: 'Account Management', shortLabel: 'Account', icon: UserCog },
];

const mapInitialTabToSection = (tab: ProfileProps['initialSubTab']): SettingsSectionId => {
  if (tab === 'password') return 'security';
  if (tab === 'settings') return 'preferences';
  return 'profile';
};

const formatDaysAgo = (days: number | null | undefined): string => {
  if (days === null || days === undefined) return 'Today';
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
  }
  const months = Math.floor(days / 30);
  return `${months} month${months > 1 ? 's' : ''} ago`;
};

const evaluatePasswordStrength = (pw: string) => {
  if (!pw) {
    return { score: 0, label: 'Enter a password', tone: 'bg-[#E2E8F0]', textTone: 'text-[#64748B]' };
  }
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (pw.length < 6) {
    return { score: 1, label: 'Too short', tone: 'bg-[#E11D48]', textTone: 'text-[#E11D48]' };
  }
  if (score <= 1) {
    return { score: 1, label: 'Weak', tone: 'bg-[#E11D48]', textTone: 'text-[#E11D48]' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', tone: 'bg-[#D97706]', textTone: 'text-[#D97706]' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', tone: 'bg-[#3B82F6]', textTone: 'text-[#2563EB]' };
  }
  return { score: 4, label: 'Strong', tone: 'bg-[#0D9488]', textTone: 'text-[#0D9488]' };
};

const applyAppearanceEffects = (compactLayout: boolean, sidebarCollapsed: boolean) => {
  const root = window.document.documentElement;
  if (compactLayout) {
    root.classList.add('compact-layout');
    localStorage.setItem('compact-layout', 'true');
  } else {
    root.classList.remove('compact-layout');
    localStorage.setItem('compact-layout', 'false');
  }
  localStorage.setItem('sidebar-collapsed', String(sidebarCollapsed));
  window.dispatchEvent(new CustomEvent('sync-sidebar-collapse', { detail: sidebarCollapsed }));
};

const Profile: React.FC<ProfileProps> = ({ initialSubTab = 'view', setActiveTab }) => {
  const { user, updateUser, logout } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();
  const shouldReduceMotion = useReducedMotion();

  const [section, setSection] = useState<SettingsSectionId>(() =>
    mapInitialTabToSection(initialSubTab)
  );

  // Refs for focusing fields cleanly
  const fullNameInputRef = useRef<HTMLInputElement>(null);
  const usernameInputRef = useRef<HTMLInputElement>(null);

  // Personal Information state
  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [company, setCompany] = useState(user?.company || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileSavedRecently, setProfileSavedRecently] = useState(false);

  // Photo modals
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [confirmRemovePhotoOpen, setConfirmRemovePhotoOpen] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);

  // Password state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordSavedRecently, setPasswordSavedRecently] = useState(false);

  // Settings & security state
  const [savedSettings, setSavedSettings] = useState<SettingsState | null>(null);
  const [settings, setSettings] = useState<SettingsState>(DEFAULT_SETTINGS);
  const [security, setSecurity] = useState<SecurityState | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsLoadedOnce, setSettingsLoadedOnce] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsSavedRecently, setSettingsSavedRecently] = useState(false);
  const [isSettingsDirty, setIsSettingsDirty] = useState(false);

  // Unsaved changes navigation confirmation
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<
    { kind: 'section'; value: SettingsSectionId } | { kind: 'appTab'; value: string } | null
  >(null);

  // Account management danger modals
  const [showDeleteWorkspaceModal, setShowDeleteWorkspaceModal] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [dangerPassword, setDangerPassword] = useState('');
  const [dangerSubmitting, setDangerSubmitting] = useState(false);

  // Sync external initialSubTab prop changes
  useEffect(() => {
    const targetSection = mapInitialTabToSection(initialSubTab);
    setSection(targetSection);
    if (initialSubTab === 'edit') {
      requestAnimationFrame(() => fullNameInputRef.current?.focus());
    }
  }, [initialSubTab]);

  // Sync user values into Personal Info form when user changes
  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setUsername(user.username || '');
      setPhoneNumber(user.phoneNumber || '');
      setCompany(user.company || '');
      setBio(user.bio || '');
    }
  }, [user]);

  const loadSettings = useCallback(async () => {
    setSettingsLoading(true);
    try {
      const res = await api.get('/settings');
      if (res.data?.success) {
        const s = res.data.data?.settings || {};
        const loaded: SettingsState = {
          workspaceName: s.workspaceName || user?.company || user?.organization?.name || '',
          timezone: s.timezone || 'UTC+05:30 (IST)',
          language: s.language || 'English (US)',
          region: s.region || 'India / South Asia',
          aiAssistantEnabled: s.aiAssistantEnabled ?? true,
          autoAiInsights: s.autoAiInsights ?? true,
          autoExecReports: s.autoExecReports ?? false,
          aiResponseLanguage: s.aiResponseLanguage || 'English',
          emailNotifications: s.emailNotifications ?? true,
          riskAlertNotifications: s.riskAlertNotifications ?? true,
          weeklySummary: s.weeklySummary ?? false,
          desktopNotifications: s.desktopNotifications ?? false,
          theme: 'light',
          compactLayout: s.compactLayout ?? false,
          sidebarCollapsed: s.sidebarCollapsed ?? false,
          defaultPdfFormat: s.defaultPdfFormat ?? true,
          includeCharts: s.includeCharts ?? true,
          includeExecutiveSummary: s.includeExecutiveSummary ?? true,
        };
        setSettings(loaded);
        setSavedSettings(loaded);
        setSecurity(res.data.data?.security || null);
        setIsSettingsDirty(false);
        setSettingsLoadedOnce(true);
      }
    } catch {
      toastError('Could not load settings', 'Please refresh and try again.');
    } finally {
      setSettingsLoading(false);
    }
  }, [user?.company, user?.organization?.name, toastError]);

  // Load workspace settings + security metadata once on mount / section visit
  useEffect(() => {
    if (
      !settingsLoadedOnce &&
      (section === 'security' || section === 'preferences' || section === 'notifications')
    ) {
      loadSettings();
    }
  }, [section, settingsLoadedOnce, loadSettings]);

  // Dirty check for Personal Information
  const isProfileDirty = useMemo(() => {
    if (!user) return false;
    return (
      name.trim() !== (user.name || '').trim() ||
      username.trim() !== (user.username || '').trim() ||
      phoneNumber.trim() !== (user.phoneNumber || '').trim() ||
      company.trim() !== (user.company || '').trim() ||
      bio.trim() !== (user.bio || '').trim()
    );
  }, [user, name, username, phoneNumber, company, bio]);

  // Validation for Personal Information
  const profileErrors = useMemo(() => {
    const errors: { name?: string; username?: string; phoneNumber?: string } = {};
    if (!name.trim()) {
      errors.name = 'Full name is required.';
    } else if (name.trim().length < 2) {
      errors.name = 'Name should be at least 2 characters.';
    }

    const trimmedUsername = username.trim();
    if (trimmedUsername && !/^[a-zA-Z0-9._-]{3,30}$/.test(trimmedUsername)) {
      errors.username = 'Use 3–30 letters, numbers, ".", "_", or "-".';
    }

    const trimmedPhone = phoneNumber.trim();
    if (trimmedPhone && !/^[+\d\s()-]{6,22}$/.test(trimmedPhone)) {
      errors.phoneNumber = 'Enter a valid phone number.';
    }
    return errors;
  }, [name, username, phoneNumber]);

  const hasProfileErrors = Object.keys(profileErrors).length > 0;
  const anyDirty = isProfileDirty || isSettingsDirty;

  // Bind global tab-switch & beforeunload protection
  useEffect(() => {
    window.isSettingsDirty = anyDirty;
    return () => {
      window.isSettingsDirty = false;
    };
  }, [anyDirty]);

  useEffect(() => {
    window.handleSettingsTabSwitchInterception = (pendingTab: string) => {
      setPendingTarget({ kind: 'appTab', value: pendingTab });
      setShowLeaveModal(true);
    };
    return () => {
      delete window.handleSettingsTabSwitchInterception;
    };
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (window.isSettingsDirty) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes.';
        return e.returnValue;
      }
      return undefined;
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const handleSectionSelect = (target: SettingsSectionId) => {
    if (target === section) return;

    const switchingAwayFromDirtyProfile = section === 'profile' && isProfileDirty;
    const switchingAwayFromDirtySettings =
      (section === 'preferences' || section === 'notifications') &&
      isSettingsDirty &&
      target !== 'preferences' &&
      target !== 'notifications';

    if (switchingAwayFromDirtyProfile || switchingAwayFromDirtySettings) {
      setPendingTarget({ kind: 'section', value: target });
      setShowLeaveModal(true);
      return;
    }
    setSection(target);
  };

  const resetProfileForm = () => {
    if (!user) return;
    setName(user.name || '');
    setUsername(user.username || '');
    setPhoneNumber(user.phoneNumber || '');
    setCompany(user.company || '');
    setBio(user.bio || '');
  };

  const handleUpdateProfile = async (e?: React.FormEvent): Promise<boolean> => {
    if (e) e.preventDefault();
    if (hasProfileErrors || profileSubmitting || !isProfileDirty) return false;

    setProfileSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('username', username.trim());
      formData.append('phoneNumber', phoneNumber.trim());
      formData.append('company', company.trim());
      formData.append('bio', bio.trim());

      const res = await api.put('/users/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success && res.data?.data) {
        updateUser(res.data.data);
        setProfileSavedRecently(true);
        setTimeout(() => setProfileSavedRecently(false), 3000);
        toastSuccess('Profile updated', 'Your personal details have been saved.');
        return true;
      }
      return false;
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError(
        'Update failed',
        apiErr.response?.data?.message || 'Could not save profile changes.'
      );
      return false;
    } finally {
      setProfileSubmitting(false);
    }
  };

  const confirmRemovePhoto = async () => {
    if (!user || removingPhoto) return;
    setRemovingPhoto(true);
    try {
      const res = await api.put('/users/profile', { removeProfileImage: true });
      localStorage.removeItem(`avatar-removed-${user._id || user.id}`);
      if (res.data?.success && res.data?.data) {
        updateUser(res.data.data);
      } else {
        updateUser({ ...user, profileImage: '' });
      }
      setConfirmRemovePhotoOpen(false);
      toastSuccess('Profile photo removed');
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError('Could not remove photo', apiErr.response?.data?.message || 'Please try again.');
    } finally {
      setRemovingPhoto(false);
    }
  };

  // Password validation & strength
  const passwordStrength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

  const passwordErrors = useMemo(() => {
    const errs: { newPassword?: string; confirmPassword?: string } = {};
    if (newPassword && newPassword.length < 6) {
      errs.newPassword = 'Password must be at least 6 characters.';
    } else if (oldPassword && newPassword && oldPassword === newPassword) {
      errs.newPassword = 'New password must be different from your current password.';
    }
    if (confirmPassword && newPassword !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }
    return errs;
  }, [oldPassword, newPassword, confirmPassword]);

  const canSubmitPassword =
    Boolean(oldPassword && newPassword && confirmPassword) &&
    newPassword.length >= 6 &&
    newPassword === confirmPassword &&
    oldPassword !== newPassword &&
    !passwordSubmitting;

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitPassword) return;

    setPasswordSubmitting(true);
    try {
      const res = await api.put('/users/change-password', { oldPassword, newPassword });
      if (res.data?.success) {
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordSavedRecently(true);
        setTimeout(() => setPasswordSavedRecently(false), 3500);
        toastSuccess('Password updated', 'Your new password is now active.');
        loadSettings();
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError(
        'Password update failed',
        apiErr.response?.data?.message || 'Please verify your current password.'
      );
    } finally {
      setPasswordSubmitting(false);
    }
  };

  const updateSetting = <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      setIsSettingsDirty(
        savedSettings ? JSON.stringify(next) !== JSON.stringify(savedSettings) : true
      );

      if (key === 'compactLayout') {
        applyAppearanceEffects(Boolean(value), next.sidebarCollapsed);
      }
      if (key === 'sidebarCollapsed') {
        applyAppearanceEffects(next.compactLayout, Boolean(value));
      }
      return next;
    });

    if (
      key === 'desktopNotifications' &&
      value === true &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'default'
    ) {
      window.Notification.requestPermission().catch(() => {});
    }
  };

  const resetSettingsForm = () => {
    if (!savedSettings) return;
    setSettings(savedSettings);
    applyAppearanceEffects(savedSettings.compactLayout, savedSettings.sidebarCollapsed);
    setIsSettingsDirty(false);
  };

  const handleSaveSettings = async (): Promise<boolean> => {
    if (settingsSaving || !isSettingsDirty) return false;
    const payload: SettingsState = {
      ...settings,
      workspaceName: settings.workspaceName.trim(),
    };
    setSettingsSaving(true);
    try {
      const res = await api.put('/settings', payload);
      if (res.data?.success) {
        setSettings(payload);
        setSavedSettings(payload);
        setIsSettingsDirty(false);
        setSettingsSavedRecently(true);
        setTimeout(() => setSettingsSavedRecently(false), 3000);
        toastSuccess('Preferences saved', 'Your workspace settings have been updated.');
        return true;
      }
      return false;
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError('Save failed', apiErr.response?.data?.message || 'Unable to save settings.');
      return false;
    } finally {
      setSettingsSaving(false);
    }
  };

  const proceedPendingNavigation = (target: typeof pendingTarget) => {
    setShowLeaveModal(false);
    setPendingTarget(null);
    if (!target) return;
    if (target.kind === 'section') {
      setSection(target.value);
    } else if (setActiveTab) {
      setActiveTab(target.value);
    }
  };

  const handleLeaveDiscard = () => {
    if (isProfileDirty) resetProfileForm();
    if (isSettingsDirty) resetSettingsForm();
    proceedPendingNavigation(pendingTarget);
  };

  const handleLeaveSaveAndGo = async () => {
    let ok = true;
    if (isProfileDirty) {
      ok = await handleUpdateProfile();
    }
    if (ok && isSettingsDirty) {
      ok = await handleSaveSettings();
    }
    if (ok) {
      proceedPendingNavigation(pendingTarget);
    }
  };

  const handleDeleteWorkspace = async () => {
    setDangerSubmitting(true);
    try {
      const res = await api.delete('/settings/delete-workspace', {
        data: { password: dangerPassword },
      });
      if (res.data?.success) {
        setShowDeleteWorkspaceModal(false);
        setDangerPassword('');
        toastSuccess('Workspace cleared', 'All monitored brands, mentions, and reports were removed.');
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError(
        'Deletion failed',
        apiErr.response?.data?.message || 'Check your password and try again.'
      );
    } finally {
      setDangerSubmitting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDangerSubmitting(true);
    try {
      const res = await api.delete('/settings/delete-account', {
        data: { password: dangerPassword },
      });
      if (res.data?.success) {
        setShowDeleteAccountModal(false);
        toastSuccess('Account deleted', 'Signing you out...');
        setTimeout(() => logout(), 1200);
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError(
        'Deletion failed',
        apiErr.response?.data?.message || 'Check your password and try again.'
      );
    } finally {
      setDangerSubmitting(false);
    }
  };

  const handleNavKeyDown = (e: React.KeyboardEvent, idx: number, horizontal: boolean) => {
    const prevKey = horizontal ? 'ArrowLeft' : 'ArrowUp';
    const nextKey = horizontal ? 'ArrowRight' : 'ArrowDown';
    if (e.key === prevKey) {
      e.preventDefault();
      handleSectionSelect(NAV_ITEMS[(idx - 1 + NAV_ITEMS.length) % NAV_ITEMS.length].id);
    } else if (e.key === nextKey) {
      e.preventDefault();
      handleSectionSelect(NAV_ITEMS[(idx + 1) % NAV_ITEMS.length].id);
    } else if (e.key === 'Home') {
      e.preventDefault();
      handleSectionSelect(NAV_ITEMS[0].id);
    } else if (e.key === 'End') {
      e.preventDefault();
      handleSectionSelect(NAV_ITEMS[NAV_ITEMS.length - 1].id);
    }
  };

  const avatarUrl = getUserAvatarUrl(user);

  const sectionVariants = shouldReduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE_OUT_EXPO } },
        exit: { opacity: 0, y: -6, transition: { duration: 0.14 } },
      };

  const desktopBrowserPermission =
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported';

  return (
    <div className="space-y-6 pb-24 sm:pb-16 text-[#111827] max-w-6xl mx-auto">
      <PageHeader
        title="Account settings"
        description="Manage your personal information, security and workspace preferences."
      />

      {/* Profile Identity Header */}
      <ProfileHeaderCard
        user={user}
        avatarUrl={avatarUrl}
        onChangePhoto={() => setShowPhotoModal(true)}
        onRemovePhoto={() => setConfirmRemovePhotoOpen(true)}
        onEditProfile={() => {
          if (section !== 'profile') {
            handleSectionSelect('profile');
          }
          setTimeout(() => fullNameInputRef.current?.focus(), 140);
        }}
        onAddUsername={() => {
          if (section !== 'profile') {
            handleSectionSelect('profile');
          }
          setTimeout(() => usernameInputRef.current?.focus(), 140);
        }}
      />

      {/* Two-Column Settings Shell: Sidebar (Desktop) + Mobile Horizontal Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-[232px_1fr] gap-6 items-start">
        {/* Mobile/Tablet Navigation Strip (< lg) */}
        <nav
          aria-label="Account settings navigation"
          className="lg:hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-1.5 shadow-xs overflow-x-auto"
        >
          <div role="tablist" className="flex items-center gap-1 min-w-max">
            {NAV_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              const showDirtyDot =
                (item.id === 'profile' && isProfileDirty) ||
                ((item.id === 'preferences' || item.id === 'notifications') && isSettingsDirty);

              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSectionSelect(item.id)}
                  onKeyDown={(e) => handleNavKeyDown(e, idx, true)}
                  className={cn(
                    'relative inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40',
                    isActive ? 'text-[#635BFF]' : 'text-[#64748B] hover:text-[#111827]'
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId={shouldReduceMotion ? undefined : 'settings-nav-mobile'}
                      transition={shouldReduceMotion ? { duration: 0 } : SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-[#EDE9FE]/80 border border-[#DDD6FE]"
                    />
                  )}
                  <Icon className="h-3.5 w-3.5 relative z-10 shrink-0" />
                  <span className="relative z-10">{item.shortLabel}</span>
                  {showDirtyDot && (
                    <span
                      title="Unsaved changes"
                      className="relative z-10 h-1.5 w-1.5 rounded-full bg-[#D97706]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Desktop Sidebar Navigation (lg+) */}
        <aside className="hidden lg:block sticky top-20">
          <nav
            aria-label="Account settings sections"
            role="tablist"
            aria-orientation="vertical"
            className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-2 shadow-card-light space-y-1"
          >
            {NAV_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              const showDirtyDot =
                (item.id === 'profile' && isProfileDirty) ||
                ((item.id === 'preferences' || item.id === 'notifications') && isSettingsDirty);

              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSectionSelect(item.id)}
                  onKeyDown={(e) => handleNavKeyDown(e, idx, false)}
                  className={cn(
                    'relative w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40',
                    isActive
                      ? 'text-[#635BFF]'
                      : 'text-[#64748B] hover:text-[#111827] hover:bg-[#F7F8FC]'
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId={shouldReduceMotion ? undefined : 'settings-nav-desktop'}
                      transition={shouldReduceMotion ? { duration: 0 } : SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-[#EDE9FE]/75 border border-[#DDD6FE]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        isActive ? 'text-[#635BFF]' : 'text-[#64748B]'
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {showDirtyDot && (
                    <span
                      title="Unsaved changes"
                      className="relative z-10 h-2 w-2 rounded-full bg-[#D97706] shrink-0"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Panel */}
        <div className="min-w-0">
          <AnimatePresence mode="wait">
            {/* 1. MY PROFILE */}
            {section === 'profile' && (
              <motion.div
                key="section-profile"
                variants={sectionVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="space-y-5"
              >
                {/* Compact Account Overview */}
                <Card padding="md" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center shrink-0">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#64748B]">Primary Email</p>
                      <p className="text-xs font-semibold text-[#111827] truncate">
                        {user?.email || 'Not available'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#64748B]">Workspace</p>
                      <p className="text-xs font-semibold text-[#111827] truncate">
                        {user?.organization?.name || user?.company || 'Personal Workspace'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center shrink-0">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#64748B]">Member Since</p>
                      <p className="text-xs font-semibold text-[#111827] truncate">
                        {user?.createdAt
                          ? new Date(user.createdAt).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })
                          : 'Active'}
                      </p>
                    </div>
                  </div>
                </Card>

                {/* Personal Information Form */}
                <Card padding="lg" className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#111827]">
                        Personal information
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Update how your name, handle, and contact details appear across your workspace.
                      </p>
                    </div>

                    {profileSavedRecently && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#CCFBF1] border border-[#99F6E4] px-2.5 py-1 text-xs font-semibold text-[#0F766E]"
                      >
                        <Check className="h-3.5 w-3.5" /> Saved
                      </motion.span>
                    )}
                  </div>

                  <form onSubmit={handleUpdateProfile} className="space-y-5" noValidate>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input
                        ref={fullNameInputRef}
                        label="Full Name"
                        requiredMark
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        error={profileErrors.name}
                        placeholder="e.g. Jordan Patel"
                        leftIcon={<UserIcon className="h-4 w-4" />}
                      />

                      <Input
                        ref={usernameInputRef}
                        label="Username (Optional)"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        error={profileErrors.username}
                        hint="3–30 characters using letters, numbers, '.', '_', or '-'"
                        placeholder="e.g. jordan_patel"
                        leftIcon={<span className="text-xs font-bold text-[#64748B]">@</span>}
                      />

                      <Input
                        label="Email Address"
                        value={user?.email || ''}
                        readOnly
                        disabled
                        leftIcon={<Mail className="h-4 w-4" />}
                        rightSlot={<Lock className="h-3.5 w-3.5 text-[#94A3B8]" />}
                        hint="Your sign-in email cannot be edited here."
                      />

                      <Input
                        label="Phone Number (Optional)"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        error={profileErrors.phoneNumber}
                        placeholder="+91 98765 43210"
                        leftIcon={<Phone className="h-4 w-4" />}
                      />

                      <div className="md:col-span-2">
                        <Input
                          label="Company / Organization (Optional)"
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                          placeholder="e.g. Acme Brand Studio"
                          leftIcon={<Building2 className="h-4 w-4" />}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Textarea
                        label="About You (Optional)"
                        rows={3}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        maxLength={500}
                        placeholder="Briefly describe your role or focus areas..."
                      />
                      <div className="flex justify-end">
                        <span className="text-[11px] text-[#64748B]">{bio.length} / 500</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E2E8F0]">
                      <span className="text-xs text-[#64748B]">
                        {isProfileDirty
                          ? 'You have unsaved profile changes.'
                          : 'All profile details are up to date.'}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={!isProfileDirty || profileSubmitting}
                          onClick={resetProfileForm}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          disabled={!isProfileDirty || profileSubmitting || hasProfileErrors}
                          loading={profileSubmitting}
                        >
                          Save Changes
                        </Button>
                      </div>
                    </div>
                  </form>
                </Card>
              </motion.div>
            )}

            {/* 2. PASSWORD & SECURITY */}
            {section === 'security' && (
              <motion.div
                key="section-security"
                variants={sectionVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="space-y-5"
              >
                <Card padding="lg" className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#111827]">
                        Password &amp; security
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Keep your account safe by managing your password and security preferences.
                      </p>
                    </div>
                    {passwordSavedRecently && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#CCFBF1] border border-[#99F6E4] px-2.5 py-1 text-xs font-semibold text-[#0F766E]"
                      >
                        <Check className="h-3.5 w-3.5" /> Updated
                      </motion.span>
                    )}
                  </div>

                  <form onSubmit={handleChangePassword} className="space-y-4 max-w-xl" noValidate>
                    <Input
                      label="Current Password"
                      requiredMark
                      type={showOldPw ? 'text' : 'password'}
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      autoComplete="current-password"
                      leftIcon={<Lock className="h-4 w-4" />}
                      placeholder="Enter current password"
                      rightSlot={
                        <button
                          type="button"
                          onClick={() => setShowOldPw((v) => !v)}
                          aria-label={showOldPw ? 'Hide current password' : 'Show current password'}
                          className="text-[#64748B] hover:text-[#111827] p-1 rounded cursor-pointer"
                        >
                          {showOldPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      }
                    />

                    <div className="space-y-2">
                      <Input
                        label="New Password"
                        requiredMark
                        type={showNewPw ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        error={passwordErrors.newPassword}
                        autoComplete="new-password"
                        leftIcon={<Lock className="h-4 w-4" />}
                        placeholder="Create a new password"
                        rightSlot={
                          <button
                            type="button"
                            onClick={() => setShowNewPw((v) => !v)}
                            aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                            className="text-[#64748B] hover:text-[#111827] p-1 rounded cursor-pointer"
                          >
                            {showNewPw ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        }
                      />

                      {/* Password Strength Meter */}
                      <div className="space-y-1.5 pt-0.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#64748B] font-medium">Password strength</span>
                          <span className={cn('font-semibold', passwordStrength.textTone)}>
                            {passwordStrength.label}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((step) => (
                            <div
                              key={step}
                              className={cn(
                                'h-1.5 rounded-full transition-colors duration-200',
                                passwordStrength.score >= step
                                  ? passwordStrength.tone
                                  : 'bg-[#E2E8F0]'
                              )}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <Input
                      label="Confirm New Password"
                      requiredMark
                      type={showConfirmPw ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      error={passwordErrors.confirmPassword}
                      autoComplete="new-password"
                      leftIcon={<Lock className="h-4 w-4" />}
                      placeholder="Re-enter your new password"
                      rightSlot={
                        <button
                          type="button"
                          onClick={() => setShowConfirmPw((v) => !v)}
                          aria-label={
                            showConfirmPw ? 'Hide confirm password' : 'Show confirm password'
                          }
                          className="text-[#64748B] hover:text-[#111827] p-1 rounded cursor-pointer"
                        >
                          {showConfirmPw ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      }
                    />

                    {/* Requirements checklist */}
                    <div className="rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] p-3.5 space-y-1.5">
                      <p className="text-xs font-semibold text-[#111827]">Password requirements</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                        {[
                          { met: newPassword.length >= 6, text: 'At least 6 characters (required)' },
                          {
                            met: /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword),
                            text: 'Upper & lowercase letters (recommended)',
                          },
                          {
                            met: /\d/.test(newPassword) && /[^A-Za-z0-9]/.test(newPassword),
                            text: 'Number & symbol (recommended)',
                          },
                          {
                            met: Boolean(confirmPassword) && newPassword === confirmPassword,
                            text: 'Confirmation matches',
                          },
                        ].map((rule) => (
                          <div
                            key={rule.text}
                            className={cn(
                              'flex items-center gap-1.5 transition-colors',
                              rule.met ? 'text-[#0F766E]' : 'text-[#64748B]'
                            )}
                          >
                            <CheckCircle2
                              className={cn(
                                'h-3.5 w-3.5 shrink-0',
                                rule.met ? 'text-[#0D9488]' : 'text-[#CBD5E1]'
                              )}
                            />
                            <span>{rule.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-end pt-2 border-t border-[#E2E8F0]">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={!canSubmitPassword}
                        loading={passwordSubmitting}
                      >
                        Update Password
                      </Button>
                    </div>
                  </form>
                </Card>

                {/* Genuine Session & Account Status */}
                <Card padding="lg" className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
                    <Shield className="h-4 w-4 text-[#635BFF]" />
                    <h4 className="font-display text-sm font-bold text-[#111827]">
                      Account activity overview
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F7F8FC] p-3.5 space-y-1">
                      <span className="text-[#64748B] font-medium">Current Session</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="positive" size="sm" dot>
                          {security?.activeSessions || 1} active
                        </Badge>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F7F8FC] p-3.5 space-y-1">
                      <span className="text-[#64748B] font-medium">Last Sign-In</span>
                      <p className="text-sm font-semibold text-[#111827] flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#64748B]" />
                        {formatDaysAgo(security?.lastLoginDays)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F7F8FC] p-3.5 space-y-1">
                      <span className="text-[#64748B] font-medium">Account Updated</span>
                      <p className="text-sm font-semibold text-[#111827]">
                        {security?.passwordLastChangedDays !== undefined
                          ? formatDaysAgo(security.passwordLastChangedDays)
                          : 'Recent'}
                      </p>
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}

            {/* 3. WORKSPACE PREFERENCES */}
            {section === 'preferences' && (
              <motion.div
                key="section-preferences"
                variants={sectionVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="space-y-5"
              >
                {settingsLoading ? (
                  <Card padding="lg" className="py-16 text-center text-xs text-[#64748B]">
                    Loading workspace preferences...
                  </Card>
                ) : (
                  <>
                    {/* Regional & Workspace */}
                    <Card padding="lg" className="space-y-4">
                      <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
                        <div className="flex items-center gap-2">
                          <Globe className="h-4 w-4 text-[#635BFF]" />
                          <div>
                            <h3 className="font-display text-sm font-bold text-[#111827]">
                              Workspace &amp; regional preferences
                            </h3>
                            <p className="text-xs text-[#64748B]">
                              Set your default workspace label, time zone, language, and primary region.
                            </p>
                          </div>
                        </div>
                        {settingsSavedRecently && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#CCFBF1] border border-[#99F6E4] px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
                            <Check className="h-3.5 w-3.5" /> Saved
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                          label="Workspace Label"
                          value={settings.workspaceName}
                          onChange={(e) => updateSetting('workspaceName', e.target.value)}
                          placeholder="e.g. BrandPulse Studio"
                          leftIcon={<Building2 className="h-4 w-4" />}
                        />

                        <Select
                          label="Time Zone"
                          value={settings.timezone}
                          onChange={(e) => updateSetting('timezone', e.target.value)}
                        >
                          <option value="UTC+05:30 (IST)">UTC+05:30 (IST — India)</option>
                          <option value="UTC+00:00 (GMT)">UTC+00:00 (GMT — London)</option>
                          <option value="UTC-05:00 (EST)">UTC-05:00 (EST — New York)</option>
                          <option value="UTC-08:00 (PST)">UTC-08:00 (PST — Pacific)</option>
                          <option value="UTC+01:00 (CET)">UTC+01:00 (CET — Central Europe)</option>
                          <option value="UTC+08:00 (SGT)">UTC+08:00 (SGT — Singapore)</option>
                        </Select>

                        <Select
                          label="Display Language"
                          value={settings.language}
                          onChange={(e) => updateSetting('language', e.target.value)}
                        >
                          <option value="English (US)">English (US)</option>
                          <option value="English (UK)">English (UK)</option>
                          <option value="Hindi (IN)">Hindi (IN)</option>
                          <option value="Spanish (ES)">Spanish (ES)</option>
                        </Select>

                        <Select
                          label="Primary Market Region"
                          value={settings.region}
                          onChange={(e) => updateSetting('region', e.target.value)}
                        >
                          <option value="India / South Asia">India / South Asia</option>
                          <option value="North America">North America</option>
                          <option value="Europe">Europe</option>
                          <option value="Asia Pacific">Asia Pacific</option>
                        </Select>
                      </div>
                    </Card>

                    {/* Appearance */}
                    <Card padding="lg" className="space-y-3">
                      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3.5">
                        <Eye className="h-4 w-4 text-[#635BFF]" />
                        <div>
                          <h3 className="font-display text-sm font-bold text-[#111827]">
                            Appearance &amp; layout
                          </h3>
                          <p className="text-xs text-[#64748B]">
                            Customize interface density and navigation rail behavior.
                          </p>
                        </div>
                      </div>

                      <div className="divide-y divide-[#E2E8F0]/80">
                        <div className="flex items-center justify-between gap-4 py-3">
                          <div>
                            <p className="text-sm font-semibold text-[#111827]">Appearance Mode</p>
                            <p className="text-xs text-[#64748B]">
                              BrandPulse AI uses the unified Hybrid Light SaaS workspace theme.
                            </p>
                          </div>
                          <Badge variant="purple" size="sm">
                            Light SaaS
                          </Badge>
                        </div>

                        <SettingToggleRow
                          id="pref-compact-layout"
                          title="Compact layout density"
                          description="Tighten card padding and table rows to display more analytics per screen."
                          checked={settings.compactLayout}
                          onChange={(val) => updateSetting('compactLayout', val)}
                        />

                        <SettingToggleRow
                          id="pref-sidebar-collapsed"
                          title="Collapse sidebar by default"
                          description="Start workspace sessions with the compact icon-only left navigation rail."
                          checked={settings.sidebarCollapsed}
                          onChange={(val) => updateSetting('sidebarCollapsed', val)}
                        />
                      </div>
                    </Card>

                    {/* Dashboard & AI Preferences */}
                    <Card padding="lg" className="space-y-4">
                      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3.5">
                        <Bot className="h-4 w-4 text-[#635BFF]" />
                        <div>
                          <h3 className="font-display text-sm font-bold text-[#111827]">
                            Dashboard &amp; AI assistant
                          </h3>
                          <p className="text-xs text-[#64748B]">
                            Control automated AI intelligence and response behavior.
                          </p>
                        </div>
                      </div>

                      <div className="divide-y divide-[#E2E8F0]/80">
                        <SettingToggleRow
                          id="pref-ai-assistant"
                          title="AI Copilot launcher"
                          description="Keep the quick-ask Copilot button accessible in dashboard modules."
                          checked={settings.aiAssistantEnabled}
                          onChange={(val) => updateSetting('aiAssistantEnabled', val)}
                        />
                        <SettingToggleRow
                          id="pref-auto-insights"
                          title="Automatic AI insights"
                          description="Generate sentiment themes, anomalies, and reputation guidance when mentions sync."
                          checked={settings.autoAiInsights}
                          onChange={(val) => updateSetting('autoAiInsights', val)}
                        />
                        <SettingToggleRow
                          id="pref-auto-reports"
                          title="Auto executive commentary"
                          description="Include AI-authored narrative highlights when generating executive reports."
                          checked={settings.autoExecReports}
                          onChange={(val) => updateSetting('autoExecReports', val)}
                        />
                      </div>

                      <div className="max-w-sm pt-1">
                        <Select
                          label="AI Response Language"
                          value={settings.aiResponseLanguage}
                          onChange={(e) => updateSetting('aiResponseLanguage', e.target.value)}
                        >
                          <option value="English">English</option>
                          <option value="Hindi (हिंदी)">Hindi</option>
                          <option value="Bilingual (English + Hindi)">
                            Bilingual (English + Hindi)
                          </option>
                        </Select>
                      </div>
                    </Card>

                    {/* Report Exports */}
                    <Card padding="lg" className="space-y-3">
                      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3.5">
                        <Download className="h-4 w-4 text-[#635BFF]" />
                        <div>
                          <h3 className="font-display text-sm font-bold text-[#111827]">
                            Report export defaults
                          </h3>
                          <p className="text-xs text-[#64748B]">
                            Configure default formatting options when exporting executive reports.
                          </p>
                        </div>
                      </div>

                      <div className="divide-y divide-[#E2E8F0]/80">
                        <SettingToggleRow
                          id="pref-default-pdf"
                          title="Default A4 PDF format"
                          description="Format generated reports cleanly for stakeholder sharing and printing."
                          checked={settings.defaultPdfFormat}
                          onChange={(val) => updateSetting('defaultPdfFormat', val)}
                        />
                        <SettingToggleRow
                          id="pref-include-charts"
                          title="Include analytics charts"
                          description="Embed sentiment and source distribution visuals inside exported documents."
                          checked={settings.includeCharts}
                          onChange={(val) => updateSetting('includeCharts', val)}
                        />
                        <SettingToggleRow
                          id="pref-include-summary"
                          title="Include executive summary"
                          description="Prepend key risks, top themes, and brand health summary to reports."
                          checked={settings.includeExecutiveSummary}
                          onChange={(val) => updateSetting('includeExecutiveSummary', val)}
                        />
                      </div>
                    </Card>

                    {/* Aligned Save Footer */}
                    <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-[#64748B]">
                        {isSettingsDirty
                          ? 'You have unsaved workspace preferences.'
                          : 'All workspace preferences are saved.'}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={!isSettingsDirty || settingsSaving}
                          onClick={resetSettingsForm}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={!isSettingsDirty || settingsSaving}
                          loading={settingsSaving}
                          onClick={handleSaveSettings}
                        >
                          Save Changes
                        </Button>
                      </div>
                    </Card>
                  </>
                )}
              </motion.div>
            )}

            {/* 4. NOTIFICATIONS */}
            {section === 'notifications' && (
              <motion.div
                key="section-notifications"
                variants={sectionVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="space-y-5"
              >
                {settingsLoading ? (
                  <Card padding="lg" className="py-16 text-center text-xs text-[#64748B]">
                    Loading notification settings...
                  </Card>
                ) : (
                  <>
                    <Card padding="lg" className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
                        <div className="flex items-center gap-2">
                          <Bell className="h-4 w-4 text-[#635BFF]" />
                          <div>
                            <h3 className="font-display text-base font-bold text-[#111827]">
                              Notification preferences
                            </h3>
                            <p className="text-xs text-[#64748B] mt-0.5">
                              Choose which brand monitoring alerts, insights, and digests you receive.
                            </p>
                          </div>
                        </div>

                        {settingsSavedRecently && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#CCFBF1] border border-[#99F6E4] px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
                            <Check className="h-3.5 w-3.5" /> Saved
                          </span>
                        )}
                      </div>

                      <div className="divide-y divide-[#E2E8F0]/80">
                        <SettingToggleRow
                          id="notif-risk-alerts"
                          title="Brand monitoring & reputation risk alerts"
                          description="Alert you when negative sentiment spikes or high-risk media mentions are detected."
                          checked={settings.riskAlertNotifications}
                          onChange={(val) => updateSetting('riskAlertNotifications', val)}
                        />

                        <SettingToggleRow
                          id="notif-ai-insights"
                          title="AI insight updates"
                          description="Automatically surface new sentiment themes and recommendations after mention syncs."
                          checked={settings.autoAiInsights}
                          onChange={(val) => updateSetting('autoAiInsights', val)}
                          badge={
                            <Badge variant="purple" size="sm" icon={<Sparkles className="h-3 w-3" />}>
                              AI Intelligence
                            </Badge>
                          }
                        />

                        <SettingToggleRow
                          id="notif-weekly-digest"
                          title="Weekly report digest"
                          description="Receive a weekly summary covering mention volume, sentiment shifts, and report readiness."
                          checked={settings.weeklySummary}
                          onChange={(val) => updateSetting('weeklySummary', val)}
                        />

                        <SettingToggleRow
                          id="notif-browser-desktop"
                          title="In-app & browser notifications"
                          description={
                            desktopBrowserPermission === 'denied'
                              ? 'Browser notifications are currently blocked in your browser site settings.'
                              : 'Show desktop notification prompts while BrandPulse AI is open in your browser.'
                          }
                          checked={settings.desktopNotifications}
                          onChange={(val) => updateSetting('desktopNotifications', val)}
                        />

                        <SettingToggleRow
                          id="notif-email-alerts"
                          title="Email alerts"
                          description={
                            security?.emailServiceAvailable
                              ? 'Send critical reputation and security notifications using your configured local SMTP server.'
                              : 'Email delivery is disabled in this environment (SMTP disabled in production); alerts remain visible in-app.'
                          }
                          checked={settings.emailNotifications}
                          onChange={(val) => updateSetting('emailNotifications', val)}
                          badge={
                            security?.emailServiceAvailable !== undefined ? (
                              <Badge
                                variant={security.emailServiceAvailable ? 'positive' : 'muted'}
                                size="sm"
                              >
                                {security.emailServiceAvailable
                                  ? 'SMTP active locally'
                                  : 'Disabled in production'}
                              </Badge>
                            ) : undefined
                          }
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E2E8F0]">
                        <span className="text-xs text-[#64748B]">
                          {isSettingsDirty
                            ? 'You have unsaved notification changes.'
                            : 'Notification preferences are up to date.'}
                        </span>
                        <div className="flex items-center gap-2.5">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={!isSettingsDirty || settingsSaving}
                            onClick={resetSettingsForm}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={!isSettingsDirty || settingsSaving}
                            loading={settingsSaving}
                            onClick={handleSaveSettings}
                          >
                            Save Changes
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </>
                )}
              </motion.div>
            )}

            {/* 5. ACCOUNT MANAGEMENT */}
            {section === 'account' && (
              <motion.div
                key="section-account"
                variants={sectionVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="space-y-5"
              >
                <Card padding="lg" className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3.5">
                    <UserCog className="h-4 w-4 text-[#635BFF]" />
                    <div>
                      <h3 className="font-display text-base font-bold text-[#111827]">
                        Account management
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Review workspace ownership and permanent deletion actions.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F7F8FC] p-4 space-y-1">
                      <span className="text-[#64748B] font-medium">Account Role</span>
                      <p className="text-sm font-semibold text-[#111827] capitalize">
                        {user?.role || 'user'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F7F8FC] p-4 space-y-1">
                      <span className="text-[#64748B] font-medium">Workspace</span>
                      <p className="text-sm font-semibold text-[#111827] truncate">
                        {user?.organization?.name || user?.company || 'Personal Workspace'}
                      </p>
                    </div>
                  </div>
                </Card>

                <Card padding="lg" className="border-[#FECDD3] bg-[#FFE4E6]/25 space-y-4">
                  <div className="flex items-center gap-2 border-b border-[#FECDD3] pb-3.5">
                    <AlertTriangle className="h-4 w-4 text-[#E11D48]" />
                    <div>
                      <h4 className="font-display text-sm font-bold text-[#BE123C]">Danger zone</h4>
                      <p className="text-xs text-[#64748B]">
                        Destructive actions require password verification and cannot be undone.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-4 rounded-xl bg-[#FFFFFF] border border-[#FECDD3] flex flex-col justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-[#111827]">Delete workspace data</p>
                        <p className="text-[#64748B] leading-relaxed">
                          Permanently remove all monitored brands, mentions, and executive reports in
                          your workspace while keeping your login account.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setShowDeleteWorkspaceModal(true)}
                        className="w-fit text-[#BE123C] border-[#FECDD3] hover:bg-[#FFE4E6]/50"
                      >
                        Delete Workspace Data
                      </Button>
                    </div>

                    <div className="p-4 rounded-xl bg-[#FFFFFF] border border-[#FECDD3] flex flex-col justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-[#111827]">Delete account</p>
                        <p className="text-[#64748B] leading-relaxed">
                          Permanently remove your BrandPulse AI account, profile details, and saved
                          preferences.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setShowDeleteAccountModal(true)}
                        className="w-fit"
                      >
                        Delete Account
                      </Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Unsaved Changes Leave Confirmation */}
      <Modal
        open={showLeaveModal}
        onClose={() => {
          setShowLeaveModal(false);
          setPendingTarget(null);
        }}
        title="Unsaved changes"
        subtitle="Would you like to save your changes before leaving this section?"
        size="sm"
      >
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setShowLeaveModal(false);
              setPendingTarget(null);
            }}
          >
            Stay Here
          </Button>
          <Button type="button" variant="danger" size="sm" onClick={handleLeaveDiscard}>
            Discard
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={profileSubmitting || settingsSaving}
            onClick={handleLeaveSaveAndGo}
          >
            Save &amp; Continue
          </Button>
        </div>
      </Modal>

      {/* Delete Workspace Modal */}
      <Modal
        open={showDeleteWorkspaceModal}
        onClose={() => {
          if (!dangerSubmitting) {
            setShowDeleteWorkspaceModal(false);
            setDangerPassword('');
          }
        }}
        title="Delete workspace data"
        subtitle="Enter your password to confirm. This permanently removes all brands, mentions, and reports."
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Confirm Password"
            type="password"
            value={dangerPassword}
            onChange={(e) => setDangerPassword(e.target.value)}
            placeholder="Enter your password"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={dangerSubmitting}
              onClick={() => {
                setShowDeleteWorkspaceModal(false);
                setDangerPassword('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={!dangerPassword}
              loading={dangerSubmitting}
              onClick={handleDeleteWorkspace}
            >
              Delete Workspace Data
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Account Modal */}
      <Modal
        open={showDeleteAccountModal}
        onClose={() => {
          if (!dangerSubmitting) {
            setShowDeleteAccountModal(false);
            setDangerPassword('');
          }
        }}
        title="Delete account permanently"
        subtitle="Enter your password to permanently delete your profile and sign out."
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Confirm Password"
            type="password"
            value={dangerPassword}
            onChange={(e) => setDangerPassword(e.target.value)}
            placeholder="Enter your password"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={dangerSubmitting}
              onClick={() => {
                setShowDeleteAccountModal(false);
                setDangerPassword('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={!dangerPassword}
              loading={dangerSubmitting}
              onClick={handleDeleteAccount}
            >
              Delete Account
            </Button>
          </div>
        </div>
      </Modal>

      {/* Profile Photo Upload & Crop Modal */}
      <AvatarEditorModal
        open={showPhotoModal}
        onClose={() => setShowPhotoModal(false)}
        user={user}
        onUploaded={(updatedUser) => updateUser(updatedUser)}
      />

      {/* Confirm Remove Photo Dialog */}
      <ConfirmDialog
        open={confirmRemovePhotoOpen}
        onClose={() => {
          if (!removingPhoto) setConfirmRemovePhotoOpen(false);
        }}
        onConfirm={confirmRemovePhoto}
        variant="danger"
        loading={removingPhoto}
        title="Remove profile photo?"
        description="Your avatar will fall back to your initials until you upload a new photo."
        confirmLabel="Remove Photo"
        cancelLabel="Keep Photo"
      />
    </div>
  );
};

export default Profile;
export type { ProfileProps };
