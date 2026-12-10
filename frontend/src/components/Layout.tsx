import React, { Suspense, lazy, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth';
import api, { cachedGet, invalidateApiCache } from '../services/api';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  LayoutDashboard,
  Megaphone,
  BarChart3,
  FileText,
  Bell,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Building,
  Search,
  ChevronDown,
  ChevronRight,
  User,
  Settings,
  RefreshCw,
  Activity,
  Sparkles,
  AlertOctagon,
  Trash2,
  Check,
  Shield,
  Newspaper,
  Share2,
  Star,
  MessageSquare,
  MapPin,
  ShieldAlert,
  ListChecks,
  Cpu,
  Flame,
  Zap,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Compass,
  ArrowRight,
  Bot,
} from 'lucide-react';
import { getUserAvatarUrl, getInitials } from '../utils/avatar';
import { useCopilotContext } from '../context/CopilotContext';
import { ThemeToggle } from '../context/ThemeContext';
import { Badge, Button, Modal, PageTransition, Tooltip } from './ui';
import { EASE_OUT_EXPO, SPRING_SNAPPY, popoverVariants, resolveMotionVariants } from '../lib/motion';

const AIAssistantPanel = lazy(() => import('./AIAssistant'));

interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  category?: string;
  priority?: 'HIGH' | 'MEDIUM' | 'LOW' | string;
  isRead?: boolean;
  createdAt: string;
  actionUrl?: string;
  metadata?: {
    brandName?: string;
    city?: string;
  };
}

interface SearchIndexItem {
  title: string;
  subtitle?: string;
  type: 'nav' | 'brand' | 'mention' | 'report';
  id: string;
  brandId?: string;
  category: 'Navigation' | 'Brands' | 'Mentions' | 'Reports';
}

interface NavItem {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface ExpandableGroup {
  id: 'streams' | 'intelligence';
  label: string;
  items: NavItem[];
}

const CORE_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', name: 'Overview', icon: LayoutDashboard },
  { id: 'brands', name: 'My Brands', icon: Building },
  { id: 'mentions', name: 'Mentions', icon: Megaphone },
  { id: 'analytics', name: 'Analytics', icon: BarChart3 },
  { id: 'ai-hub', name: 'AI Insights', icon: Cpu },
  { id: 'reports', name: 'Reports', icon: FileText },
  { id: 'profile-settings', name: 'Settings', icon: Settings },
];

const EXPANDABLE_GROUPS: ExpandableGroup[] = [
  {
    id: 'streams',
    label: 'Listening Streams',
    items: [
      { id: 'news-media', name: 'News & Media', icon: Newspaper },
      { id: 'social-listening', name: 'Social Listening', icon: Share2 },
      { id: 'reviews-ratings', name: 'Reviews & Ratings', icon: Star },
    ],
  },
  {
    id: 'intelligence',
    label: 'Intelligence Modules',
    items: [
      { id: 'competitors', name: 'Competitors', icon: Scale },
      { id: 'customer-voice', name: 'Customer Voice', icon: MessageSquare },
      { id: 'location-intel', name: 'Location Intelligence', icon: MapPin },
      { id: 'priority-queue', name: 'Priority Queue', icon: Zap },
      { id: 'viral-issues', name: 'Viral Issues', icon: Flame },
      { id: 'risk-center', name: 'Risk & Crisis Center', icon: ShieldAlert },
      { id: 'action-center', name: 'Action Center', icon: ListChecks },
    ],
  },
];

const TAB_TITLES: Record<string, string> = {
  dashboard: 'Overview',
  brands: 'My Brands',
  mentions: 'Mentions',
  'news-media': 'News & Media',
  'social-listening': 'Social Listening',
  'reviews-ratings': 'Reviews & Ratings',
  analytics: 'Analytics',
  competitors: 'Competitors',
  'customer-voice': 'Customer Voice',
  'location-intel': 'Location Intelligence',
  'ai-hub': 'AI Insights',
  'risk-center': 'Risk & Crisis Center',
  'action-center': 'Action Center',
  'priority-queue': 'Priority Queue',
  'viral-issues': 'Viral Issues',
  reports: 'Reports',
  admin: 'Admin Panel',
  'profile-view': 'My Profile',
  'profile-edit': 'Edit Profile',
  'profile-password': 'Change Password',
  'profile-settings': 'Settings',
};

const getCategoryIcon = (category?: string) => {
  switch (category) {
    case 'ai':
      return <Sparkles className="h-4.5 w-4.5 text-[#635BFF] shrink-0" />;
    case 'report':
      return <FileText className="h-4.5 w-4.5 text-[#3B82F6] shrink-0" />;
    case 'monitoring':
      return <Activity className="h-4.5 w-4.5 text-[#0D9488] shrink-0" />;
    case 'threat':
      return <AlertOctagon className="h-4.5 w-4.5 text-[#E11D48] shrink-0" />;
    case 'sentiment':
      return <Megaphone className="h-4.5 w-4.5 text-[#D97706] shrink-0" />;
    case 'workspace':
      return <Building className="h-4.5 w-4.5 text-[#635BFF] shrink-0" />;
    case 'authentication':
      return <Shield className="h-4.5 w-4.5 text-[#0D9488] shrink-0" />;
    default:
      return <Bell className="h-4.5 w-4.5 text-[#64748B] shrink-0" />;
  }
};

const formatRelativeTime = (dateString: string) => {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.max(1, Math.floor(diffMs / 60000));

  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
};

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab }) => {
  const { user, logout } = useAuth();
  const { setActivePageContext } = useCopilotContext();
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    setActivePageContext(activeTab);
  }, [activeTab, setActivePageContext]);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifSearch, setNotifSearch] = useState('');
  const [notifFilter, setNotifFilter] = useState('ALL');
  const [selectedNotif, setSelectedNotif] = useState<NotificationItem | null>(null);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);

  // Global Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchIndex, setSearchIndex] = useState<SearchIndexItem[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [activeSearchIndex, setActiveSearchIndex] = useState<number>(0);
  const searchCacheTsRef = useRef<number>(0);

  // Optional First-Time Product Tour
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [showTourBanner, setShowTourBanner] = useState<boolean>(() => {
    return localStorage.getItem('brandpulse-tour-dismissed') !== 'true';
  });

  // Active workspace brand context
  const [workspaceBrands, setWorkspaceBrands] = useState<Array<{ _id: string; name: string }>>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>(() => {
    return localStorage.getItem('active-brand-id') || '';
  });
  const [isAssistantOpen, setIsAssistantOpen] = useState<boolean>(false);
  const [hasMountedAssistant, setHasMountedAssistant] = useState<boolean>(false);
  const [pendingCopilotPrompt, setPendingCopilotPrompt] = useState<string | null>(null);

  const profileRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const sidebarNavRef = useRef<HTMLElement>(null);

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('sidebar-collapsed') === 'true';
  });

  // Expandable sidebar sections (auto-open when a child route is active)
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    streams: false,
    intelligence: false,
  });

  useEffect(() => {
    EXPANDABLE_GROUPS.forEach((group) => {
      if (group.items.some((item) => item.id === activeTab)) {
        setExpandedGroups((prev) => (prev[group.id] ? prev : { ...prev, [group.id]: true }));
      }
    });
  }, [activeTab]);

  const allNavigableItems = useMemo<NavItem[]>(() => {
    const items = [
      ...CORE_NAV_ITEMS,
      ...EXPANDABLE_GROUPS.flatMap((g) => g.items),
    ];
    if (user?.role === 'admin') {
      items.push({ id: 'admin', name: 'Admin Panel', icon: ShieldCheck });
    }
    return items;
  }, [user?.role]);

  const handleNavSelect = useCallback(
    (tabId: string) => {
      setIsMobileMenuOpen(false);
      setActiveTab(tabId);
    },
    [setActiveTab]
  );

  const toggleExpandGroup = (groupId: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  // Accessible keyboard navigation (ArrowUp/ArrowDown/Home/End) across sidebar controls
  const handleSidebarKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const container = sidebarNavRef.current;
    if (!container) return;

    const focusables = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button[data-nav-focusable="true"]')
    );
    if (focusables.length === 0) return;

    const currentIndex = focusables.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIndex === -1) return;

    e.preventDefault();
    let nextIndex = currentIndex;
    if (e.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % focusables.length;
    } else if (e.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + focusables.length) % focusables.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = focusables.length - 1;
    }
    focusables[nextIndex]?.focus();
  };

  const fetchBrandsContext = useCallback(async () => {
    try {
      const brandsRes = await cachedGet('/brands', undefined, 15000);
      const loadedBrands: Array<{ _id: string; name: string }> = brandsRes.data.data || [];
      setWorkspaceBrands(loadedBrands);
      const savedBrandId = localStorage.getItem('active-brand-id');
      const isValidSaved = savedBrandId && loadedBrands.some((b) => b._id === savedBrandId);
      if (isValidSaved && savedBrandId) {
        setSelectedBrandId(savedBrandId);
      } else if (loadedBrands.length > 0) {
        setSelectedBrandId(loadedBrands[0]._id);
        localStorage.setItem('active-brand-id', loadedBrands[0]._id);
      } else {
        setSelectedBrandId('');
      }
    } catch (err) {
      console.error('Failed to pre-fetch brand context:', err);
    }
  }, []);

  useEffect(() => {
    fetchBrandsContext();
  }, [fetchBrandsContext]);

  useEffect(() => {
    const handleBrandChange = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail) {
        setSelectedBrandId(customEvent.detail);
      }
    };
    const handleBrandsUpdated = () => {
      invalidateApiCache('/brands');
      searchCacheTsRef.current = 0;
      fetchBrandsContext();
    };
    const handleAskCopilot = (e: Event) => {
      const prompt = (e as CustomEvent<{ prompt?: string }>).detail?.prompt;
      setHasMountedAssistant(true);
      setIsAssistantOpen(true);
      if (prompt) {
        setPendingCopilotPrompt(prompt);
      }
    };

    window.addEventListener('brand-changed', handleBrandChange);
    window.addEventListener('brands-updated', handleBrandsUpdated);
    window.addEventListener('brandpulse-ask-copilot', handleAskCopilot);
    return () => {
      window.removeEventListener('brand-changed', handleBrandChange);
      window.removeEventListener('brands-updated', handleBrandsUpdated);
      window.removeEventListener('brandpulse-ask-copilot', handleAskCopilot);
    };
  }, [fetchBrandsContext]);

  const handleTopbarBrandSelect = (brandId: string) => {
    setSelectedBrandId(brandId);
    localStorage.setItem('active-brand-id', brandId);
    window.dispatchEvent(new CustomEvent('brand-changed', { detail: brandId }));
  };

  useEffect(() => {
    localStorage.setItem('sidebar-collapsed', String(isCollapsed));
  }, [isCollapsed]);

  useEffect(() => {
    const handleToggleCollapse = (e: Event) => {
      const customEvent = e as CustomEvent<boolean>;
      setIsCollapsed(Boolean(customEvent.detail));
    };
    window.addEventListener('sync-sidebar-collapse', handleToggleCollapse);
    return () => window.removeEventListener('sync-sidebar-collapse', handleToggleCollapse);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowProfileDropdown(false);
        setShowNotifications(false);
        setIsMobileMenuOpen(false);
        setIsSearchOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    setShowProfileDropdown(false);
    setShowNotifications(false);
  }, [activeTab]);

  useEffect(() => {
    const saved = localStorage.getItem('recent-searches');
    if (saved) {
      try {
        setRecentSearches(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!isSearchOpen) return;
    // Reuse recent search index for 60s to avoid redundant API fan-out on repeated Ctrl+K
    if (searchIndex.length > 0 && Date.now() - searchCacheTsRef.current < 60000) {
      return;
    }

    let cancelled = false;
    const buildSearchIndex = async () => {
      setIsSearching(true);
      try {
        const index: SearchIndexItem[] = [];

        allNavigableItems.forEach((item) => {
          index.push({
            title: `Go to ${item.name}`,
            subtitle: `Open ${item.name} workspace`,
            type: 'nav',
            id: item.id,
            category: 'Navigation',
          });
        });

        const brandsRes = await cachedGet('/brands', undefined, 10000);
        const loadedBrands: Array<{ _id: string; name: string; keywords: string[] }> =
          brandsRes.data.data || [];
        loadedBrands.forEach((b) => {
          index.push({
            title: b.name,
            subtitle: `Brand keywords: ${(b.keywords || []).join(', ')}`,
            type: 'brand',
            id: b._id,
            category: 'Brands',
          });
        });

        const targetBrands = loadedBrands.slice(0, 3);
        await Promise.all(
          targetBrands.map(async (b) => {
            try {
              const [mentionsRes, execReportsRes, manualReportsRes] = await Promise.all([
                api.get(`/mentions/brand/${b._id}?limit=20`).catch(() => ({ data: { data: [] } })),
                api.get(`/executive-reports/brand/${b._id}`).catch(() => ({ data: { data: [] } })),
                api.get(`/reports/brand/${b._id}`).catch(() => ({ data: { data: [] } })),
              ]);

              const mentionsList: Array<{
                _id: string;
                author: string;
                source: string;
                content: string;
              }> = mentionsRes.data.data || [];
              mentionsList.forEach((m) => {
                index.push({
                  title: `${m.author} on ${m.source}`,
                  subtitle: m.content,
                  type: 'mention',
                  brandId: b._id,
                  id: m._id,
                  category: 'Mentions',
                });
              });

              const execReports: Array<{ _id: string; name: string; createdAt: string }> =
                execReportsRes.data.data || [];
              execReports.forEach((r) => {
                index.push({
                  title: r.name,
                  subtitle: `AI Executive Report • ${new Date(r.createdAt).toLocaleDateString()}`,
                  type: 'report',
                  brandId: b._id,
                  id: r._id,
                  category: 'Reports',
                });
              });

              const manualReports: Array<{ _id: string; name: string; summary: string }> =
                manualReportsRes.data.data || [];
              manualReports.forEach((r) => {
                index.push({
                  title: r.name,
                  subtitle: `Report Summary: ${r.summary}`,
                  type: 'report',
                  brandId: b._id,
                  id: r._id,
                  category: 'Reports',
                });
              });
            } catch (err) {
              console.error(`Failed to index search data for brand ${b.name}`, err);
            }
          })
        );

        if (!cancelled) {
          setSearchIndex(index);
          searchCacheTsRef.current = Date.now();
        }
      } catch (err) {
        console.error('Failed to build search index', err);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    };

    buildSearchIndex();
    return () => {
      cancelled = true;
    };
  }, [isSearchOpen, allNavigableItems, searchIndex.length]);

  const fetchNotifications = useCallback(async (force = false) => {
    try {
      if (force) invalidateApiCache('/notifications');
      const res = await cachedGet('/notifications', undefined, 10000);
      if (res.data.success) {
        setNotifications(res.data.data || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch (err) {
      console.error('Error fetching notifications:', err);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(() => {
      if (!document.hidden) {
        fetchNotifications(true);
      }
    }, 45000);
    const handleRefetch = () => {
      fetchNotifications(true);
    };
    window.addEventListener('refetch-notifications', handleRefetch);
    return () => {
      clearInterval(interval);
      window.removeEventListener('refetch-notifications', handleRefetch);
    };
  }, [fetchNotifications]);

  const markAllNotificationsAsRead = async () => {
    try {
      await api.put('/notifications/read');
      fetchNotifications(true);
    } catch (err) {
      console.error('Error marking notifications read:', err);
    }
  };

  const markNotificationAsRead = async (id: string) => {
    try {
      await api.put(`/notifications/${id}/read`);
      fetchNotifications(true);
    } catch (err) {
      console.error('Error marking single notification read:', err);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await api.delete(`/notifications/${id}`);
      fetchNotifications(true);
    } catch (err) {
      console.error('Error deleting notification:', err);
    }
  };

  const clearAllNotifications = async () => {
    try {
      await api.delete('/notifications');
      fetchNotifications(true);
    } catch (err) {
      console.error('Error clearing all notifications:', err);
    }
  };

  const filteredNotifications = notifications.filter((notif) => {
    if (notifFilter !== 'ALL' && notif.category !== notifFilter.toLowerCase()) {
      return false;
    }
    if (notifSearch.trim()) {
      const q = notifSearch.toLowerCase();
      return (
        notif.title?.toLowerCase().includes(q) ||
        notif.message?.toLowerCase().includes(q) ||
        notif.metadata?.brandName?.toLowerCase().includes(q) ||
        notif.category?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const getProfessionalRole = (role: string | undefined) => {
    if (role === 'admin') return 'Workspace Admin';
    return 'Brand Analyst';
  };

  const avatarUrl = getUserAvatarUrl(user);

  const filteredResults = useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchIndex.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q))
    );
  }, [debouncedSearchQuery, searchIndex]);

  const handleNavigation = (tabId: string) => {
    setActiveTab(tabId);
    setIsSearchOpen(false);
    setSearchQuery('');
  };

  const handleResultClick = (item: SearchIndexItem) => {
    const cleanQuery = searchQuery.trim();
    if (cleanQuery) {
      const updated = [cleanQuery, ...recentSearches.filter((s) => s !== cleanQuery)].slice(0, 5);
      setRecentSearches(updated);
      localStorage.setItem('recent-searches', JSON.stringify(updated));
    }

    if (item.type === 'nav') {
      setActiveTab(item.id);
    } else if (item.type === 'brand') {
      setActiveTab('brands');
    } else if (item.type === 'mention') {
      setActiveTab('mentions');
    } else if (item.type === 'report') {
      setActiveTab('reports');
    }

    setIsSearchOpen(false);
    setSearchQuery('');
    setActiveSearchIndex(0);
  };

  const quickActions = useMemo(
    () => [
      { id: 'act-copilot', label: 'Ask AI Copilot', run: () => setIsAssistantOpen(true) },
      { id: 'act-brands', label: 'Manage My Brands', run: () => handleNavigation('brands') },
      { id: 'act-mentions', label: 'Open Conversation Inbox', run: () => handleNavigation('mentions') },
      { id: 'act-analytics', label: 'Explore Analytics & Risks', run: () => handleNavigation('analytics') },
      { id: 'act-reports', label: 'Generate Executive Report', run: () => handleNavigation('reports') },
      {
        id: 'act-tour',
        label: 'Start Workspace Product Tour',
        run: () => {
          setIsSearchOpen(false);
          setTourStep(0);
          setIsTourOpen(true);
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleDismissTourBanner = () => {
    setShowTourBanner(false);
    localStorage.setItem('brandpulse-tour-dismissed', 'true');
  };

  const TOUR_STEPS = [
    {
      title: '1. Organize Your Brands',
      description:
        'Start in My Brands with just a brand name. Customize keywords, regional focus, or competitors whenever you need.',
      actionLabel: 'Open My Brands',
      tab: 'brands',
    },
    {
      title: '2. Triage Every Conversation',
      description:
        'Use the Mentions Inbox to filter by source, sentiment, and date, open the AI details drawer, or generate context-aware replies.',
      actionLabel: 'Go to Mentions',
      tab: 'mentions',
    },
    {
      title: '3. Track Trends & Risks',
      description:
        'Analytics combines interactive charts, priority queues, and emerging risk signals without fabricated baselines.',
      actionLabel: 'Explore Analytics',
      tab: 'analytics',
    },
    {
      title: '4. Move Faster with ⌘K & Copilot',
      description:
        'Press Ctrl+K / ⌘K anytime to jump across brands, mentions, and modules, or open AI Copilot in the bottom-right corner.',
      actionLabel: 'Finish Tour',
      tab: null,
    },
  ];

  const renderNavButton = (item: NavItem, compact = false, inMobileDrawer = false) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    const showCollapsed = isCollapsed && !inMobileDrawer;

    return (
      <button
        key={item.id}
        type="button"
        data-nav-focusable="true"
        aria-current={isActive ? 'page' : undefined}
        onClick={() => handleNavSelect(item.id)}
        title={showCollapsed ? item.name : undefined}
        className={`relative w-full flex items-center rounded-xl font-semibold transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40 ${
          showCollapsed
            ? 'justify-center px-2 py-2.5'
            : compact
            ? 'px-3 py-2 gap-2.5 text-xs'
            : 'px-3 py-2.5 gap-3 text-xs'
        } ${
          isActive
            ? 'text-[#4F46E5]'
            : 'text-[#64748B] hover:text-[#111827] hover:bg-[#F7F8FC]'
        }`}
      >
        {isActive && (
          <motion.span
            layoutId={
              shouldReduceMotion
                ? undefined
                : inMobileDrawer
                ? 'mobile-sidebar-active'
                : 'desktop-sidebar-active'
            }
            transition={shouldReduceMotion ? { duration: 0 } : SPRING_SNAPPY}
            aria-hidden="true"
            className="absolute inset-0 rounded-xl bg-[#EDE9FE] border border-[#DDD6FE]"
          />
        )}
        <Icon
          className={`relative z-10 h-4 w-4 shrink-0 ${
            isActive ? 'text-[#635BFF]' : 'text-[#64748B]'
          }`}
        />
        {!showCollapsed && (
          <span className="relative z-10 truncate flex-1 text-left">{item.name}</span>
        )}
      </button>
    );
  };

  const renderSidebarNavigation = (inMobileDrawer = false) => {
    const showCollapsed = isCollapsed && !inMobileDrawer;

    return (
      <div className="space-y-4">
        {/* Core Navigation */}
        <div className="space-y-1">
          {!showCollapsed && (
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
              Workspace
            </p>
          )}
          {CORE_NAV_ITEMS.map((item) => renderNavButton(item, false, inMobileDrawer))}
        </div>

        {/* Expandable Advanced Groups */}
        {EXPANDABLE_GROUPS.map((group) => {
          const isOpen = expandedGroups[group.id];
          const hasActiveChild = group.items.some((item) => item.id === activeTab);

          if (showCollapsed) {
            return (
              <div key={group.id} className="pt-2 border-t border-[#EDF2F7] space-y-1">
                {group.items.map((item) => renderNavButton(item, true, inMobileDrawer))}
              </div>
            );
          }

          return (
            <div key={group.id} className="pt-2 border-t border-[#EDF2F7] space-y-1">
              <button
                type="button"
                data-nav-focusable="true"
                aria-expanded={isOpen}
                onClick={() => toggleExpandGroup(group.id)}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40 ${
                  hasActiveChild
                    ? 'text-[#4F46E5]'
                    : 'text-[#64748B] hover:text-[#111827] hover:bg-[#F7F8FC]'
                }`}
              >
                <span className="truncate">{group.label}</span>
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                )}
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                    className="overflow-hidden pl-2 space-y-0.5"
                  >
                    {group.items.map((item) => renderNavButton(item, true, inMobileDrawer))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}

        {/* Role-gated Admin Panel */}
        {user?.role === 'admin' && (
          <div className="pt-2 border-t border-[#EDF2F7] space-y-1">
            {!showCollapsed && (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                Administration
              </p>
            )}
            {renderNavButton(
              { id: 'admin', name: 'Admin Panel', icon: ShieldCheck },
              false,
              inMobileDrawer
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-screen bg-[#F7F8FC] text-[#111827] flex overflow-hidden font-body relative">
      {/* Desktop Collapsible Sidebar */}
      <motion.aside
        animate={{ width: isCollapsed ? 76 : 256 }}
        transition={
          shouldReduceMotion ? { duration: 0 } : { duration: 0.24, ease: EASE_OUT_EXPO }
        }
        className="hidden md:flex flex-col shrink-0 bg-[#FFFFFF] border-r border-[#E2E8F0] relative z-30 overflow-hidden"
      >
        {/* Sidebar Header */}
        <div
          className={`h-16 flex items-center border-b border-[#E2E8F0] shrink-0 ${
            isCollapsed ? 'justify-center px-0' : 'pl-4 pr-3 justify-between'
          }`}
        >
          {!isCollapsed ? (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="flex items-center gap-2.5 cursor-pointer hover:opacity-90 transition-opacity text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40 rounded-xl min-w-0"
              >
                <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] flex items-center justify-center text-white shadow-[0_3px_10px_rgba(99,91,255,0.28)]">
                  <Activity className="h-4.5 w-4.5" />
                </div>
                <div className="flex flex-col truncate">
                  <span className="font-display font-extrabold text-sm tracking-tight text-[#111827] flex items-center gap-1.5 leading-none">
                    BrandPulse
                    <span className="text-[9px] bg-[#EDE9FE] text-[#4F46E5] border border-[#DDD6FE] px-1.5 py-0.5 rounded font-bold tracking-wider uppercase">
                      AI
                    </span>
                  </span>
                  <span className="text-[10px] text-[#64748B] font-medium leading-none mt-1">
                    Workspace
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                className="h-7 w-7 flex items-center justify-center rounded-lg bg-[#F7F8FC] border border-[#E2E8F0] text-[#64748B] hover:text-[#111827] hover:bg-[#EDE9FE] transition-colors cursor-pointer shrink-0"
                title="Collapse Sidebar"
                aria-label="Collapse Sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              className="h-9 w-9 flex items-center justify-center rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] text-[#64748B] hover:text-[#111827] hover:bg-[#EDE9FE] transition-colors cursor-pointer"
              title="Expand Sidebar"
              aria-label="Expand Sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          ref={sidebarNavRef}
          onKeyDown={handleSidebarKeyDown}
          aria-label="Workspace navigation"
          className="flex-1 px-2.5 py-4 overflow-y-auto overflow-x-hidden"
        >
          {renderSidebarNavigation(false)}
        </nav>
      </motion.aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative z-25">
        {/* Compact Top Navigation (Title, Brand Selector, Global Search, Notifications, Profile) */}
        <header className="sticky top-0 z-40 bg-[#FFFFFF]/92 backdrop-blur-md border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="p-2 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] text-[#111827] md:hidden cursor-pointer hover:bg-[#EDE9FE]"
            >
              <Menu className="h-5 w-5" />
            </button>

            <h1 className="font-display font-bold text-base sm:text-lg text-[#111827] truncate">
              {TAB_TITLES[activeTab] || activeTab.replace('-', ' ')}
            </h1>
          </div>

          {/* Right Topbar Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Brand Selector */}
            {workspaceBrands.length > 0 && (
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 h-9 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] hover:border-[#C4B5FD] transition-colors">
                <Building className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />
                <select
                  aria-label="Active brand"
                  value={selectedBrandId}
                  onChange={(e) => handleTopbarBrandSelect(e.target.value)}
                  className="bg-transparent border-0 text-xs font-semibold text-[#111827] outline-none focus:ring-0 cursor-pointer pr-1 max-w-[140px] truncate"
                >
                  {workspaceBrands.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Open global search"
              className="hidden lg:flex items-center justify-between w-56 xl:w-64 h-9 pl-3 pr-2 rounded-xl bg-[#F7F8FC] hover:bg-[#EDE9FE]/50 border border-[#E2E8F0] hover:border-[#C4B5FD] text-xs text-[#64748B] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />
                <span className="truncate">Search workspace...</span>
              </span>
              <kbd className="text-[10px] font-bold bg-[#FFFFFF] px-1.5 py-0.5 rounded border border-[#E2E8F0] text-[#64748B] shrink-0">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Search workspace"
              className="lg:hidden h-9 w-9 flex items-center justify-center rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] hover:border-[#C4B5FD] text-[#635BFF] transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            <Tooltip content="Workspace Quick Tour">
              <button
                type="button"
                onClick={() => {
                  setTourStep(0);
                  setIsTourOpen(true);
                }}
                aria-label="Take quick product tour"
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F7F8FC] hover:bg-[#EDE9FE]/60 border border-[#E2E8F0] hover:border-[#C4B5FD] text-[#64748B] hover:text-[#635BFF] transition-colors cursor-pointer"
              >
                <Compass className="h-4 w-4" />
              </button>
            </Tooltip>

            {/* Theme Switcher */}
            <ThemeToggle compact />

            {/* Notifications */}
            <div className="relative" ref={notificationsRef}>
              <motion.button
                type="button"
                onClick={() => setShowNotifications((prev) => !prev)}
                whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                className="h-9 w-9 flex items-center justify-center rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] hover:border-[#C4B5FD] text-[#64748B] hover:text-[#111827] transition-colors relative cursor-pointer"
                title="Notifications"
                aria-label="Notifications"
                aria-expanded={showNotifications}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#E11D48] px-1 text-[9px] font-bold text-white border border-[#FFFFFF]">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </motion.button>

              <AnimatePresence>
                {showNotifications && (
                  <motion.div
                    variants={resolveMotionVariants(popoverVariants, shouldReduceMotion)}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="absolute right-0 mt-2.5 w-80 sm:w-96 bg-[#FFFFFF] border border-[#E2E8F0] shadow-dropdown rounded-2xl z-50 overflow-hidden py-2"
                  >
                    <div className="px-4 py-3 border-b border-[#E2E8F0] flex justify-between items-center">
                      <h4 className="font-display font-bold text-xs uppercase tracking-wider text-[#111827] flex items-center gap-1.5">
                        <Bell className="h-3.5 w-3.5 text-[#635BFF]" /> Notifications
                      </h4>
                      <div className="flex gap-2.5">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsAsRead}
                            className="text-[10px] uppercase tracking-wider text-[#635BFF] hover:underline font-bold cursor-pointer"
                          >
                            Mark All Read
                          </button>
                        )}
                        {notifications.length > 0 && (
                          <button
                            type="button"
                            onClick={clearAllNotifications}
                            className="text-[10px] uppercase tracking-wider text-[#E11D48] hover:underline font-bold cursor-pointer"
                          >
                            Clear All
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="px-4 py-2.5 space-y-2 border-b border-[#E2E8F0]">
                      <input
                        type="text"
                        placeholder="Search notifications..."
                        value={notifSearch}
                        onChange={(e) => setNotifSearch(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg bg-[#F7F8FC] border border-[#E2E8F0] focus:border-[#635BFF] text-xs outline-none text-[#111827] placeholder:text-[#94A3B8]"
                      />
                      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                        {['ALL', 'AI', 'THREAT', 'REPORT', 'MONITORING'].map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setNotifFilter(cat)}
                            className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                              notifFilter === cat
                                ? 'bg-[#635BFF] text-white border-[#635BFF]'
                                : 'bg-[#F7F8FC] text-[#64748B] border-[#E2E8F0] hover:text-[#111827]'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#EDF2F7]">
                      {filteredNotifications.length === 0 ? (
                        <div className="text-center py-10 space-y-2">
                          <Bell className="h-7 w-7 text-[#94A3B8] mx-auto" />
                          <p className="text-xs font-medium text-[#64748B]">
                            No matching notifications.
                          </p>
                        </div>
                      ) : (
                        filteredNotifications.map((notif) => {
                          const badgeVariant =
                            notif.priority === 'HIGH'
                              ? 'negative'
                              : notif.priority === 'MEDIUM'
                              ? 'neutral'
                              : 'blue';

                          return (
                            <div
                              key={notif._id}
                              onClick={() => setSelectedNotif(notif)}
                              className={`px-4 py-3 transition-colors flex items-start gap-3 group cursor-pointer hover:bg-[#F7F8FC] ${
                                notif.isRead ? 'opacity-75 hover:opacity-100' : 'bg-[#EDE9FE]/35'
                              }`}
                            >
                              <div className="mt-0.5 shrink-0">
                                {getCategoryIcon(notif.category)}
                              </div>

                              <div className="flex-1 space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-bold text-[#111827] leading-snug">
                                    {notif.title}
                                  </span>
                                  {notif.priority && (
                                    <Badge variant={badgeVariant} size="sm">
                                      {notif.priority}
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-[11px] text-[#64748B] leading-relaxed break-words">
                                  {notif.message}
                                </p>
                                <div className="flex items-center justify-between pt-1">
                                  <span className="text-[10px] text-[#94A3B8] font-medium">
                                    {formatRelativeTime(notif.createdAt)}
                                  </span>
                                  {notif.actionUrl && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (notif.actionUrl?.includes('mentions'))
                                          setActiveTab('mentions');
                                        else if (notif.actionUrl?.includes('reports'))
                                          setActiveTab('reports');
                                        else if (notif.actionUrl?.includes('analytics'))
                                          setActiveTab('analytics');
                                        else setActiveTab('dashboard');
                                        setShowNotifications(false);
                                      }}
                                      className="px-2 py-0.5 rounded bg-[#635BFF] hover:bg-[#5249F5] text-white text-[9px] font-bold uppercase tracking-wider cursor-pointer"
                                    >
                                      Open
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shrink-0">
                                {!notif.isRead && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      markNotificationAsRead(notif._id);
                                    }}
                                    className="p-1 rounded bg-[#CCFBF1] text-[#0F766E] cursor-pointer"
                                    title="Mark as read"
                                  >
                                    <Check className="h-3 w-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteNotification(notif._id);
                                  }}
                                  className="p-1 rounded bg-[#FFE4E6] text-[#BE123C] cursor-pointer"
                                  title="Delete notification"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* User Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <motion.button
                type="button"
                onClick={() => setShowProfileDropdown((prev) => !prev)}
                whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                aria-expanded={showProfileDropdown}
                className="flex items-center gap-2 p-1 pr-2.5 rounded-full bg-[#F7F8FC] hover:bg-[#EDE9FE]/70 border border-[#E2E8F0] hover:border-[#C4B5FD] transition-colors text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40"
              >
                <div className="relative h-7.5 w-7.5 rounded-full overflow-hidden border border-[#DDD6FE] shrink-0">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={user?.name}
                      className="w-full h-full object-cover object-center rounded-full block"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#635BFF] text-white font-bold flex items-center justify-center text-xs">
                      {getInitials(user?.name)}
                    </div>
                  )}
                  <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-[#0D9488] border border-[#FFFFFF]" />
                </div>
                <div className="hidden sm:block pr-0.5">
                  <p className="text-xs font-bold leading-none text-[#111827]">{user?.name}</p>
                  <p className="text-[10px] text-[#64748B] font-medium leading-none mt-1">
                    {getProfessionalRole(user?.role)}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#64748B] hidden sm:block" />
              </motion.button>

              <AnimatePresence>
                {showProfileDropdown && (
                  <motion.div
                    variants={resolveMotionVariants(popoverVariants, shouldReduceMotion)}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="absolute right-0 mt-2.5 w-56 bg-[#FFFFFF] border border-[#E2E8F0] shadow-dropdown rounded-2xl z-50 overflow-hidden py-2"
                  >
                    <div className="px-4 py-2.5 border-b border-[#EDF2F7]">
                      <p className="text-xs font-bold text-[#111827]">{user?.name}</p>
                      <p className="text-[11px] text-[#64748B] truncate mt-0.5">{user?.email}</p>
                    </div>

                    <div className="py-1">
                      {[
                        { tab: 'profile-view', label: 'My Profile', icon: User },
                        { tab: 'profile-edit', label: 'Edit Profile', icon: Settings },
                        { tab: 'profile-password', label: 'Change Password', icon: Shield },
                        { tab: 'profile-settings', label: 'Settings', icon: Settings },
                      ].map((entry) => {
                        const EntryIcon = entry.icon;
                        return (
                          <button
                            key={entry.tab}
                            type="button"
                            onClick={() => {
                              setActiveTab(entry.tab);
                              setShowProfileDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2 hover:bg-[#EDE9FE]/60 text-xs font-semibold text-[#111827] flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <EntryIcon className="h-3.5 w-3.5 text-[#635BFF]" />
                            {entry.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="border-t border-[#EDF2F7] pt-1 mt-1">
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-4 py-2 hover:bg-[#FFE4E6] text-xs font-bold text-[#BE123C] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Logout
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <div className="fixed inset-0 z-[100] flex md:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-[#111827]/40 backdrop-blur-[2px]"
                onClick={() => setIsMobileMenuOpen(false)}
              />
              <motion.div
                initial={shouldReduceMotion ? { opacity: 0 } : { x: '-100%' }}
                animate={{ opacity: 1, x: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { x: '-100%' }}
                transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                className="relative flex flex-col w-72 max-w-[85vw] bg-[#FFFFFF] border-r border-[#E2E8F0] p-4 z-50 text-[#111827] overflow-y-auto shadow-2xl"
              >
                <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0] mb-4">
                  <button
                    type="button"
                    onClick={() => handleNavSelect('dashboard')}
                    className="flex items-center gap-2.5 text-left"
                  >
                    <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] flex items-center justify-center text-white">
                      <Activity className="h-4.5 w-4.5" />
                    </div>
                    <span className="font-display font-extrabold text-sm text-[#111827]">
                      BrandPulse AI
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-2 rounded-xl hover:bg-[#F7F8FC] text-[#64748B]"
                    aria-label="Close mobile menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {workspaceBrands.length > 0 && (
                  <div className="mb-4 pb-3 border-b border-[#EDF2F7]">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
                      Active Brand
                    </label>
                    <select
                      aria-label="Active brand mobile"
                      value={selectedBrandId}
                      onChange={(e) => handleTopbarBrandSelect(e.target.value)}
                      className="w-full h-9 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] px-3 text-xs font-semibold text-[#111827]"
                    >
                      {workspaceBrands.map((b) => (
                        <option key={b._id} value={b._id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <nav className="flex-1">{renderSidebarNavigation(true)}</nav>

                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-bold text-xs text-[#BE123C] hover:bg-[#FFE4E6] mt-4 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Main Scrollable Viewport */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col">
          <main className="flex-1 overflow-visible p-4 sm:p-6 lg:p-8 space-y-6">
            <AnimatePresence>
              {showTourBanner && activeTab === 'dashboard' && (
                <motion.div
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                  className="rounded-2xl bg-gradient-to-r from-[#EDE9FE]/80 via-[#FFFFFF] to-[#DBEAFE]/70 border border-[#DDD6FE] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="h-8 w-8 rounded-xl bg-[#635BFF] text-white flex items-center justify-center shrink-0">
                      <Compass className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-bold text-[#111827]">New to BrandPulse AI?</p>
                      <p className="text-[#64748B]">
                        Take a quick 4-step tour or press <kbd className="px-1 py-0.5 rounded bg-white border border-[#E2E8F0] font-mono text-[10px]">Ctrl+K</kbd> anytime to jump fast.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => {
                        setTourStep(0);
                        setIsTourOpen(true);
                        handleDismissTourBanner();
                      }}
                    >
                      Start Quick Tour
                    </Button>
                    <Button variant="ghost" size="xs" onClick={handleDismissTourBanner}>
                      Dismiss
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              <PageTransition key={activeTab}>{children}</PageTransition>
            </AnimatePresence>
          </main>

          <footer className="bg-[#FFFFFF] border-t border-[#E2E8F0] py-4 px-4 sm:px-6 lg:px-8 shrink-0 z-20 w-full text-[#64748B]">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs">
              <div>
                <span className="font-display font-bold text-[#111827]">BrandPulse AI</span>
                <span className="text-[#64748B] ml-2">
                  • Every conversation matters. Make yours count.
                </span>
              </div>
              <span className="text-[11px] text-[#64748B] font-medium">
                &copy; {new Date().getFullYear()} BrandPulse AI
              </span>
            </div>
          </footer>
        </div>
      </div>

      {/* Global Search Command Palette Modal */}
      <AnimatePresence>
        {isSearchOpen && (
          <div className="fixed inset-0 z-[100] flex items-start justify-center p-4 sm:p-10 select-none">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSearchOpen(false)}
              className="fixed inset-0 bg-[#111827]/40 backdrop-blur-[2px]"
            />

            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { scale: 0.96, opacity: 0, y: -12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { scale: 0.96, opacity: 0, y: -12 }}
              transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
              className="relative w-full max-w-xl bg-[#FFFFFF] rounded-2xl z-50 overflow-hidden mt-10 md:mt-20 flex flex-col max-h-[70vh] border border-[#E2E8F0] shadow-2xl"
            >
              <div className="p-4 border-b border-[#E2E8F0] flex items-center gap-3">
                <Search
                  className={`h-4.5 w-4.5 text-[#635BFF] ${isSearching ? 'animate-spin' : ''}`}
                />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search brands, mentions, reports, or press ↑↓ + Enter..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setActiveSearchIndex(0);
                  }}
                  onKeyDown={(e) => {
                    if (searchQuery.trim() === '') {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setActiveSearchIndex((i) => (i + 1) % quickActions.length);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setActiveSearchIndex((i) => (i - 1 + quickActions.length) % quickActions.length);
                      } else if (e.key === 'Enter' && quickActions[activeSearchIndex]) {
                        e.preventDefault();
                        quickActions[activeSearchIndex].run();
                        setIsSearchOpen(false);
                      }
                      return;
                    }
                    if (filteredResults.length > 0) {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setActiveSearchIndex((i) => (i + 1) % filteredResults.length);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setActiveSearchIndex(
                          (i) => (i - 1 + filteredResults.length) % filteredResults.length
                        );
                      } else if (e.key === 'Enter' && filteredResults[activeSearchIndex]) {
                        e.preventDefault();
                        handleResultClick(filteredResults[activeSearchIndex]);
                      }
                    }
                  }}
                  className="flex-1 bg-transparent border-0 text-[#111827] placeholder:text-[#94A3B8] outline-none text-sm font-medium focus:ring-0"
                />
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(false)}
                  aria-label="Close search"
                  className="p-1.5 rounded-lg bg-[#F7F8FC] text-[#64748B] hover:text-[#111827] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {isSearching ? (
                  <div className="text-center py-10 space-y-2">
                    <RefreshCw className="h-6 w-6 text-[#635BFF] animate-spin mx-auto" />
                    <p className="text-xs text-[#64748B]">Indexing workspace resources...</p>
                  </div>
                ) : searchQuery.trim() === '' ? (
                  <div className="space-y-4 p-2">
                    {recentSearches.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block">
                          Recent Searches
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {recentSearches.map((term, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setSearchQuery(term)}
                              className="px-3 py-1.5 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] hover:border-[#C4B5FD] text-xs text-[#111827] font-semibold cursor-pointer"
                            >
                              {term}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block">
                        Quick Actions (↑↓ + Enter)
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-semibold">
                        {quickActions.map((act, idx) => (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => {
                              act.run();
                              setIsSearchOpen(false);
                            }}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              activeSearchIndex === idx
                                ? 'bg-[#EDE9FE] border-[#C4B5FD] text-[#4F46E5]'
                                : 'bg-white border-transparent hover:bg-[#EDE9FE]/55 text-[#111827]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              {act.id === 'act-copilot' ? (
                                <Bot className="h-3.5 w-3.5 text-[#635BFF]" />
                              ) : (
                                <Zap className="h-3.5 w-3.5 text-[#635BFF]" />
                              )}
                              <span className="truncate">{act.label}</span>
                            </span>
                            <ArrowRight className="h-3 w-3 opacity-60 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block">
                        Workspace Modules
                      </span>
                      <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                        {allNavigableItems.slice(0, 8).map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleNavigation(item.id)}
                              className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-[#EDE9FE]/70 border border-transparent hover:border-[#DDD6FE] text-[#111827] text-left transition-colors cursor-pointer"
                            >
                              <Icon className="h-4 w-4 text-[#635BFF]" />
                              <span className="truncate">{item.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : filteredResults.length === 0 ? (
                  <div className="text-center py-10 space-y-2">
                    <Search className="h-8 w-8 text-[#94A3B8] mx-auto" />
                    <p className="text-xs text-[#64748B]">
                      No matches found for &ldquo;{searchQuery}&rdquo;
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(['Navigation', 'Brands', 'Mentions', 'Reports'] as const).map((category) => {
                      const categoryItems = filteredResults.filter(
                        (item) => item.category === category
                      );
                      if (categoryItems.length === 0) return null;
                      return (
                        <div key={category} className="space-y-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] px-2.5 block">
                            {category}
                          </span>
                          <div className="space-y-1">
                            {categoryItems.map((item, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => handleResultClick(item)}
                                className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-[#EDE9FE]/70 border border-transparent hover:border-[#DDD6FE] text-[#111827] text-left transition-colors cursor-pointer"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  {category === 'Navigation' && (
                                    <LayoutDashboard className="h-4 w-4 text-[#635BFF]" />
                                  )}
                                  {category === 'Brands' && (
                                    <Building className="h-4 w-4 text-[#3B82F6]" />
                                  )}
                                  {category === 'Mentions' && (
                                    <Megaphone className="h-4 w-4 text-[#0D9488]" />
                                  )}
                                  {category === 'Reports' && (
                                    <FileText className="h-4 w-4 text-[#635BFF]" />
                                  )}
                                  <div className="truncate">
                                    <p className="text-xs font-bold text-[#111827] truncate">
                                      {item.title}
                                    </p>
                                    {item.subtitle && (
                                      <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                                        {item.subtitle}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="p-3 bg-[#F7F8FC] border-t border-[#E2E8F0] text-[10px] text-[#64748B] font-bold uppercase tracking-wider flex justify-between shrink-0">
                <span>↑↓ Navigate · Enter Open</span>
                <span>ESC Close</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Compact Floating AI Copilot Launcher & Lazy-Loaded Panel */}
      {!isAssistantOpen && (
        <button
          type="button"
          onClick={() => {
            setHasMountedAssistant(true);
            setIsAssistantOpen(true);
          }}
          aria-label="Open AI Copilot"
          title="Ask BrandPulse AI Copilot"
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 h-11 w-11 rounded-full bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] text-white shadow-[0_10px_26px_-6px_rgba(99,91,255,0.48)] ring-4 ring-[#635BFF]/15 flex items-center justify-center cursor-pointer select-none transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]"
        >
          <Sparkles className="h-4.5 w-4.5 text-white" />
        </button>
      )}

      {hasMountedAssistant && (
        <Suspense fallback={null}>
          <AIAssistantPanel
            brandId={selectedBrandId}
            activeTab={activeTab}
            onNavigateTab={handleNavSelect}
            isOpen={isAssistantOpen}
            onOpen={() => {
              setHasMountedAssistant(true);
              setIsAssistantOpen(true);
            }}
            onClose={() => setIsAssistantOpen(false)}
            initialPrompt={pendingCopilotPrompt}
            onConsumeInitialPrompt={() => setPendingCopilotPrompt(null)}
          />
        </Suspense>
      )}

      {/* Optional Interactive Product Tour Modal */}
      <Modal
        open={isTourOpen}
        onClose={() => setIsTourOpen(false)}
        title={TOUR_STEPS[tourStep]?.title || 'Workspace Tour'}
        subtitle={`Step ${tourStep + 1} of ${TOUR_STEPS.length}`}
        icon={<Compass className="h-4.5 w-4.5" />}
        size="md"
      >
        <div className="space-y-5">
          <div className="flex gap-1.5">
            {TOUR_STEPS.map((_, idx) => (
              <div
                key={idx}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  idx <= tourStep ? 'bg-[#635BFF]' : 'bg-[#E2E8F0]'
                }`}
              />
            ))}
          </div>

          <p className="text-sm text-[#111827] leading-relaxed">
            {TOUR_STEPS[tourStep]?.description}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setIsTourOpen(false);
                handleDismissTourBanner();
              }}
            >
              Skip Tour
            </Button>

            <div className="flex items-center gap-2">
              {tourStep > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setTourStep((s) => Math.max(0, s - 1))}
                >
                  Back
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                onClick={() => {
                  const targetTab = TOUR_STEPS[tourStep]?.tab;
                  if (targetTab) {
                    setActiveTab(targetTab);
                  }
                  if (tourStep < TOUR_STEPS.length - 1) {
                    setTourStep((s) => s + 1);
                  } else {
                    setIsTourOpen(false);
                    handleDismissTourBanner();
                  }
                }}
              >
                {TOUR_STEPS[tourStep]?.actionLabel || 'Next'}
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Notification Details Modal */}
      <Modal
        open={Boolean(selectedNotif)}
        onClose={() => setSelectedNotif(null)}
        title="Notification Details"
        icon={<Bell className="h-4.5 w-4.5" />}
        size="md"
        footer={
          selectedNotif && (
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {!selectedNotif.isRead && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      markNotificationAsRead(selectedNotif._id);
                      setSelectedNotif(null);
                    }}
                  >
                    Mark Read
                  </Button>
                )}
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    deleteNotification(selectedNotif._id);
                    setSelectedNotif(null);
                  }}
                >
                  Delete
                </Button>
              </div>
              {selectedNotif.actionUrl && (
                <Button
                  variant="outline-glow"
                  size="sm"
                  onClick={() => {
                    if (selectedNotif.actionUrl?.includes('mentions')) setActiveTab('mentions');
                    else if (selectedNotif.actionUrl?.includes('reports')) setActiveTab('reports');
                    else if (selectedNotif.actionUrl?.includes('analytics'))
                      setActiveTab('analytics');
                    else setActiveTab('dashboard');
                    setSelectedNotif(null);
                    setShowNotifications(false);
                  }}
                >
                  Open Page
                </Button>
              )}
            </div>
          )
        }
      >
        {selectedNotif && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 text-[10px] font-bold uppercase tracking-wider">
              <div className="bg-[#F7F8FC] p-3 rounded-xl border border-[#E2E8F0]">
                <span className="text-[#64748B] block">Target Brand</span>
                <span className="text-[#635BFF] mt-0.5 block">
                  {selectedNotif.metadata?.brandName || 'Workspace'}
                </span>
              </div>
              <div className="bg-[#F7F8FC] p-3 rounded-xl border border-[#E2E8F0]">
                <span className="text-[#64748B] block">Priority</span>
                <span className="text-[#111827] mt-0.5 block">
                  {selectedNotif.priority || 'INFO'}
                </span>
              </div>
            </div>

            <div className="bg-[#F7F8FC] p-3.5 rounded-xl border border-[#E2E8F0] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block">
                {selectedNotif.title}
              </span>
              <p className="text-xs text-[#111827] leading-relaxed">{selectedNotif.message}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Layout;
