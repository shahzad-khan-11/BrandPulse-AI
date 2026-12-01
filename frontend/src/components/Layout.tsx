import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';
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
  User,
  Settings,
  RefreshCw,
  Bot,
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
} from 'lucide-react';
import { getUserAvatarUrl, getInitials } from '../utils/avatar';
import { AIAssistantFab, AIAssistantWidget, AIAssistantPanel } from './AIAssistant';
import { EASE_OUT_EXPO } from '../lib/motion';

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
  action?: 'copilot' | 'notifications';
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const getCategoryIcon = (category?: string) => {
  switch (category) {
    case 'ai':
      return <Sparkles className="h-4.5 w-4.5 text-[#6D4AFF] shrink-0" />;
    case 'report':
      return <FileText className="h-4.5 w-4.5 text-[#4785F5] shrink-0" />;
    case 'monitoring':
      return <Activity className="h-4.5 w-4.5 text-[#16A36A] shrink-0" />;
    case 'threat':
      return <AlertOctagon className="h-4.5 w-4.5 text-[#EF476F] shrink-0 animate-pulse" />;
    case 'sentiment':
      return <Megaphone className="h-4.5 w-4.5 text-[#F4A62A] shrink-0" />;
    case 'workspace':
      return <Building className="h-4.5 w-4.5 text-[#6D4AFF] shrink-0" />;
    case 'authentication':
      return <Shield className="h-4.5 w-4.5 text-[#14B8A6] shrink-0" />;
    default:
      return <Bell className="h-4.5 w-4.5 text-[#687087] shrink-0" />;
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

const TAB_TITLES: Record<string, string> = {
  dashboard: 'Dashboard Overview',
  brands: 'My Brands',
  mentions: 'Unified Mentions',
  'news-media': 'News & Media Monitoring',
  'social-listening': 'Social Listening',
  'reviews-ratings': 'Reviews & Ratings',
  analytics: 'Analytics & Insights',
  'customer-voice': 'Customer Voice',
  'location-intel': 'Location Intelligence',
  'ai-hub': 'AI Intelligence Hub',
  'risk-center': 'Risk & Crisis Center',
  'action-center': 'Action Center',
  'priority-queue': 'Priority Queue',
  'viral-issues': 'Viral Issues',
  reports: 'Executive Reports',
  admin: 'Admin Panel',
  'profile-view': 'My Profile',
  'profile-edit': 'Edit Profile',
  'profile-password': 'Change Password',
  'profile-settings': 'Workspace Settings',
};

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab }) => {
  const { user, logout } = useAuth();
  const shouldReduceMotion = useReducedMotion();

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
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchIndex, setSearchIndex] = useState<SearchIndexItem[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  // AI Copilot states
  const [selectedBrandId, setSelectedBrandId] = useState<string>(() => {
    return localStorage.getItem('active-brand-id') || '';
  });
  const [isAssistantOpen, setIsAssistantOpen] = useState<boolean>(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('sidebar-collapsed') === 'true';
  });

  const navGroups: NavGroup[] = useMemo(() => {
    const managementItems: NavItem[] = [
      { id: 'reports', name: 'Reports', icon: FileText },
      { id: '__open_notifications__', name: 'Notifications', icon: Bell, action: 'notifications' },
      { id: 'profile-settings', name: 'Settings', icon: Settings },
    ];

    if (user?.role === 'admin') {
      managementItems.push({ id: 'admin', name: 'Admin Panel', icon: ShieldCheck });
    }

    return [
      {
        label: 'OVERVIEW',
        items: [{ id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard }],
      },
      {
        label: 'BRAND INTELLIGENCE',
        items: [
          { id: 'brands', name: 'My Brands', icon: Building },
          { id: 'mentions', name: 'Mentions', icon: Megaphone },
          { id: 'news-media', name: 'News & Media', icon: Newspaper },
          { id: 'social-listening', name: 'Social Listening', icon: Share2 },
          { id: 'reviews-ratings', name: 'Reviews & Ratings', icon: Star },
        ],
      },
      {
        label: 'ANALYTICS',
        items: [
          { id: 'analytics', name: 'Analytics', icon: BarChart3 },
          { id: 'customer-voice', name: 'Customer Voice', icon: MessageSquare },
          { id: 'location-intel', name: 'Location Intelligence', icon: MapPin },
        ],
      },
      {
        label: 'AI INTELLIGENCE',
        items: [
          { id: 'ai-hub', name: 'AI Intelligence Hub', icon: Cpu },
          { id: '__open_copilot__', name: 'AI Copilot', icon: Bot, action: 'copilot' },
          { id: 'risk-center', name: 'Risk & Crisis Center', icon: ShieldAlert },
          { id: 'action-center', name: 'Action Center', icon: ListChecks },
          { id: 'priority-queue', name: 'Priority Queue', icon: Zap },
          { id: 'viral-issues', name: 'Viral Issues', icon: Flame },
        ],
      },
      {
        label: 'MANAGEMENT',
        items: managementItems,
      },
    ];
  }, [user?.role]);

  const navigableItems = useMemo(
    () => navGroups.flatMap((group) => group.items.filter((item) => !item.action)),
    [navGroups]
  );

  const handleNavClick = useCallback(
    (item: NavItem) => {
      setIsMobileMenuOpen(false);
      if (item.action === 'copilot') {
        setIsAssistantOpen(true);
        return;
      }
      if (item.action === 'notifications') {
        setShowNotifications((prev) => !prev);
        return;
      }
      setActiveTab(item.id);
    },
    [setActiveTab]
  );

  useEffect(() => {
    const fetchBrandsContext = async () => {
      try {
        const savedBrandId = localStorage.getItem('active-brand-id');
        if (savedBrandId) {
          setSelectedBrandId(savedBrandId);
          return;
        }
        const brandsRes = await api.get('/brands');
        const loadedBrands: Array<{ _id: string }> = brandsRes.data.data || [];
        if (loadedBrands.length > 0) {
          setSelectedBrandId(loadedBrands[0]._id);
          localStorage.setItem('active-brand-id', loadedBrands[0]._id);
        }
      } catch (err) {
        console.error('Failed to pre-fetch brand context:', err);
      }
    };
    fetchBrandsContext();
  }, []);

  useEffect(() => {
    const handleBrandChange = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail) {
        setSelectedBrandId(customEvent.detail);
      }
    };
    window.addEventListener('brand-changed', handleBrandChange);
    return () => window.removeEventListener('brand-changed', handleBrandChange);
  }, []);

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
    if (!isSearchOpen) return;

    const buildSearchIndex = async () => {
      setIsSearching(true);
      try {
        const index: SearchIndexItem[] = [];

        navigableItems.forEach((item) => {
          index.push({
            title: `Go to ${item.name}`,
            subtitle: `Open ${item.name} workspace`,
            type: 'nav',
            id: item.id,
            category: 'Navigation',
          });
        });

        const brandsRes = await api.get('/brands');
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

        await Promise.all(
          loadedBrands.map(async (b) => {
            try {
              const mentionsRes = await api.get(`/mentions/brand/${b._id}?limit=40`);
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
            } catch (err) {
              console.error(`Failed to fetch mentions for brand ${b.name}`, err);
            }

            try {
              const execReportsRes = await api
                .get(`/executive-reports/brand/${b._id}`)
                .catch(() => ({ data: { data: [] } }));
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

              const manualReportsRes = await api
                .get(`/reports/brand/${b._id}`)
                .catch(() => ({ data: { data: [] } }));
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
              console.error(`Failed to fetch reports for brand ${b.name}`, err);
            }
          })
        );

        setSearchIndex(index);
      } catch (err) {
        console.error('Failed to build search index', err);
      } finally {
        setIsSearching(false);
      }
    };

    buildSearchIndex();
  }, [isSearchOpen, navigableItems]);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await api.get('/notifications');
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
    const interval = setInterval(fetchNotifications, 30000);
    const handleRefetch = () => {
      fetchNotifications();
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
      fetchNotifications();
    } catch (err) {
      console.error('Error marking notifications read:', err);
    }
  };

  const markNotificationAsRead = async (id: string) => {
    try {
      await api.put(`/notifications/${id}/read`);
      fetchNotifications();
    } catch (err) {
      console.error('Error marking single notification read:', err);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await api.delete(`/notifications/${id}`);
      fetchNotifications();
    } catch (err) {
      console.error('Error deleting notification:', err);
    }
  };

  const clearAllNotifications = async () => {
    try {
      await api.delete('/notifications');
      fetchNotifications();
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
    if (role === 'admin') return 'Brand Intelligence Manager';
    return 'Brand Intelligence Analyst';
  };

  const avatarUrl = getUserAvatarUrl(user);

  const filteredResults =
    searchQuery.trim() === ''
      ? []
      : searchIndex.filter((item) => {
          const q = searchQuery.toLowerCase();
          return (
            item.title.toLowerCase().includes(q) ||
            (item.subtitle && item.subtitle.toLowerCase().includes(q))
          );
        });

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
  };

  return (
    <div className="h-screen bg-[#F8F9FC] text-[#171A2B] flex overflow-hidden font-sans relative">
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: isCollapsed ? 80 : 264 }}
        transition={
          shouldReduceMotion ? { duration: 0 } : { duration: 0.25, ease: EASE_OUT_EXPO }
        }
        className="hidden md:flex flex-col shrink-0 bg-[#FFFFFF] border-r border-[#E8EAF2] relative z-30 overflow-hidden"
      >
        {/* Sidebar Header */}
        <div
          className={`h-16 flex items-center border-b border-[#E8EAF2] shrink-0 ${
            isCollapsed ? 'justify-center px-0' : 'pl-5 pr-3.5 justify-between'
          }`}
        >
          {!isCollapsed ? (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="flex items-center gap-3 cursor-pointer hover:opacity-90 transition-opacity text-left focus:outline-none min-w-0"
              >
                <div className="h-9 w-9 shrink-0 rounded-xl bg-[#6D4AFF] flex items-center justify-center text-white shadow-[0_3px_10px_rgba(109,74,255,0.28)]">
                  <Activity className="h-4.5 w-4.5" />
                </div>
                <div className="flex flex-col truncate">
                  <h1 className="font-display font-extrabold text-sm tracking-tight text-[#171A2B] flex items-center gap-1.5 leading-none">
                    BrandPulse
                    <span className="text-[9px] bg-[#F1EDFF] text-[#6D4AFF] border border-[#DCD2FF] px-1.5 py-0.5 rounded font-bold tracking-wider uppercase">
                      AI
                    </span>
                  </h1>
                  <p className="text-[9px] text-[#687087] font-semibold uppercase tracking-wider leading-none mt-1">
                    Brand Intelligence
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                className="h-7 w-7 flex items-center justify-center rounded-lg bg-[#F8F9FC] border border-[#E8EAF2] text-[#687087] hover:text-[#171A2B] hover:bg-[#F1EDFF] transition-colors cursor-pointer shrink-0"
                title="Collapse Sidebar"
                aria-label="Collapse Sidebar"
              >
                <span className="text-[10px] font-bold">◀</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              className="h-8 w-8 flex items-center justify-center rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] text-[#687087] hover:text-[#171A2B] hover:bg-[#F1EDFF] transition-colors cursor-pointer"
              title="Expand Sidebar"
              aria-label="Expand Sidebar"
            >
              <span className="text-[10px] font-bold">▶</span>
            </button>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav
          aria-label="Dashboard navigation"
          className="flex-1 px-3 py-4 space-y-5 overflow-y-auto overflow-x-hidden"
        >
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1.5">
              {!isCollapsed && (
                <p className="px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E95AA]">
                  {group.label}
                </p>
              )}

              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const showBadge = item.action === 'notifications' && unreadCount > 0;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item)}
                      title={isCollapsed ? item.name : undefined}
                      className={`w-full flex items-center rounded-xl font-semibold text-xs transition-colors duration-150 relative cursor-pointer ${
                        isCollapsed ? 'justify-center px-2 py-2.5' : 'px-3.5 py-2.5 gap-3'
                      } ${
                        isActive
                          ? 'bg-[#6D4AFF] text-white shadow-[0_3px_10px_rgba(109,74,255,0.25)]'
                          : 'text-[#687087] hover:text-[#171A2B] hover:bg-[#F8F9FC]'
                      }`}
                    >
                      <Icon
                        className={`h-4.5 w-4.5 shrink-0 ${
                          isActive ? 'text-white' : 'text-[#687087]'
                        }`}
                      />
                      {!isCollapsed && <span className="truncate flex-1 text-left">{item.name}</span>}
                      {!isCollapsed && showBadge && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#EF476F] text-white text-[9px] font-bold">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar AI Copilot Widget */}
        {!isCollapsed ? (
          <AIAssistantWidget onOpen={() => setIsAssistantOpen(true)} />
        ) : (
          <div className="flex justify-center p-3 mt-auto mb-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsAssistantOpen(true)}
              className="h-10 w-10 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F0] text-white flex items-center justify-center shadow-[0_3px_10px_rgba(109,74,255,0.28)] cursor-pointer transition-colors"
              title="Open AI Copilot"
              aria-label="Open AI Copilot"
            >
              <Bot className="h-5 w-5" />
            </button>
          </div>
        )}
      </motion.aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative z-25">
        {/* Top Navbar */}
        <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E8EAF2] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle mobile menu"
              className="p-2 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] text-[#171A2B] md:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumbs */}
            <div className="hidden sm:flex items-center gap-2 text-xs font-semibold min-w-0">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="hidden lg:inline shrink-0 text-[#687087] hover:text-[#6D4AFF] transition-colors cursor-pointer"
              >
                BrandPulse AI
              </button>
              <span className="hidden lg:inline text-[#CBD1E1]">/</span>
              <span className="px-2.5 py-1 rounded-lg bg-[#F1EDFF] text-[#6D4AFF] border border-[#DCD2FF] font-bold truncate max-w-[170px] xl:max-w-none">
                {TAB_TITLES[activeTab] || activeTab.replace('-', ' ')}
              </span>
            </div>

            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="hidden lg:flex items-center justify-between w-64 xl:w-72 pl-3.5 pr-2.5 py-2 rounded-xl bg-[#F8F9FC] hover:bg-[#F1EDFF]/50 border border-[#E8EAF2] hover:border-[#DCD2FF] text-xs text-[#687087] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Search className="h-4 w-4 text-[#6D4AFF]" />
                <span>Search brands, mentions, reports...</span>
              </span>
              <span className="text-[10px] font-bold bg-[#FFFFFF] px-2 py-0.5 rounded border border-[#E8EAF2] text-[#687087]">
                ⌘K
              </span>
            </button>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Compact Search Trigger (< lg) */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Open global search"
              className="lg:hidden p-2.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] hover:border-[#DCD2FF] text-[#171A2B] transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4 text-[#6D4AFF]" />
            </button>

            {/* Notifications Dropdown */}
            <div className="relative" ref={notificationsRef}>
              <motion.button
                type="button"
                onClick={() => setShowNotifications(!showNotifications)}
                whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                className="p-2.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] hover:border-[#DCD2FF] text-[#687087] hover:text-[#171A2B] transition-colors relative cursor-pointer"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#EF476F] px-1 text-[9px] font-bold text-white border border-[#FFFFFF]">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </motion.button>

              <AnimatePresence>
                {showNotifications && (
                  <motion.div
                    initial={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
                    animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 mt-3 w-80 sm:w-96 bg-[#FFFFFF] border border-[#E8EAF2] shadow-xl rounded-2xl z-[9999] overflow-hidden py-2"
                  >
                    <div className="px-4 py-3 border-b border-[#E8EAF2] flex justify-between items-center">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-[#171A2B] flex items-center gap-1.5">
                        <Bell className="h-3.5 w-3.5 text-[#6D4AFF]" /> Notifications
                      </h4>
                      <div className="flex gap-2.5">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsAsRead}
                            className="text-[10px] uppercase tracking-wider text-[#6D4AFF] hover:underline font-bold cursor-pointer"
                          >
                            Mark All Read
                          </button>
                        )}
                        {notifications.length > 0 && (
                          <button
                            type="button"
                            onClick={clearAllNotifications}
                            className="text-[10px] uppercase tracking-wider text-[#EF476F] hover:underline font-bold cursor-pointer"
                          >
                            Clear All
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="px-4 py-2.5 space-y-2 border-b border-[#E8EAF2]">
                      <input
                        type="text"
                        placeholder="Search notifications..."
                        value={notifSearch}
                        onChange={(e) => setNotifSearch(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg bg-[#F8F9FC] border border-[#E8EAF2] focus:border-[#6D4AFF] text-xs outline-none text-[#171A2B] placeholder-[#8E95AA]"
                      />
                      <div className="flex gap-1.5 overflow-x-auto pb-1">
                        {['ALL', 'AI', 'THREAT', 'REPORT', 'MONITORING'].map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setNotifFilter(cat)}
                            className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                              notifFilter === cat
                                ? 'bg-[#6D4AFF] text-white border-[#6D4AFF]'
                                : 'bg-[#F8F9FC] text-[#687087] border-[#E8EAF2] hover:text-[#171A2B]'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#E8EAF2]">
                      {filteredNotifications.length === 0 ? (
                        <div className="text-center py-10 space-y-2">
                          <Bell className="h-8 w-8 text-[#8E95AA] mx-auto" />
                          <p className="text-xs font-semibold text-[#687087]">
                            No matching notifications.
                          </p>
                        </div>
                      ) : (
                        filteredNotifications.map((notif) => {
                          const priorityColor =
                            notif.priority === 'HIGH'
                              ? 'border-[#FCCCD8] bg-[#FFF0F3] text-[#EF476F]'
                              : notif.priority === 'MEDIUM'
                              ? 'border-[#FBE3B4] bg-[#FFF8EB] text-[#C87D0A]'
                              : 'border-[#C9DFFE] bg-[#EAF2FF] text-[#4785F5]';

                          return (
                            <div
                              key={notif._id}
                              onClick={() => setSelectedNotif(notif)}
                              className={`px-4 py-3 transition-colors flex items-start gap-3 group cursor-pointer hover:bg-[#F8F9FC] ${
                                notif.isRead ? 'opacity-75 hover:opacity-100' : 'bg-[#F1EDFF]/40'
                              }`}
                            >
                              <div className="mt-0.5 shrink-0">
                                {getCategoryIcon(notif.category)}
                              </div>

                              <div className="flex-1 space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-bold text-[#171A2B] leading-snug">
                                    {notif.title}
                                  </span>
                                  {notif.priority && (
                                    <span
                                      className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded border ${priorityColor}`}
                                    >
                                      {notif.priority}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-[#687087] leading-relaxed break-words">
                                  {notif.message}
                                </p>
                                <div className="flex items-center justify-between pt-1">
                                  <span className="text-[10px] text-[#8E95AA] font-semibold">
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
                                      className="px-2 py-0.5 rounded bg-[#6D4AFF] hover:bg-[#5B38F0] text-white text-[9px] font-bold uppercase tracking-wider cursor-pointer"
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
                                    className="p-1 rounded bg-[#E8F8F0] text-[#16A36A] cursor-pointer"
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
                                  className="p-1 rounded bg-[#FFF0F3] text-[#EF476F] cursor-pointer"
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

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <motion.button
                type="button"
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                className="flex items-center gap-2.5 p-1 pr-3 rounded-full bg-[#F8F9FC] hover:bg-[#F1EDFF] border border-[#E8EAF2] hover:border-[#DCD2FF] transition-colors text-left cursor-pointer focus:outline-none"
              >
                <div
                  className="relative rounded-full overflow-hidden border border-[#DCD2FF] shrink-0"
                  style={{ width: '32px', height: '32px' }}
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={user?.name}
                      className="w-full h-full object-cover object-center rounded-full block"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#6D4AFF] text-white font-bold flex items-center justify-center text-xs">
                      {getInitials(user?.name)}
                    </div>
                  )}
                  <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-[#16A36A] border border-[#FFFFFF]" />
                </div>
                <div className="hidden sm:block pr-1">
                  <p className="text-xs font-bold leading-none text-[#171A2B]">{user?.name}</p>
                  <p className="text-[9px] text-[#687087] font-semibold uppercase tracking-wider leading-none mt-1">
                    {getProfessionalRole(user?.role)}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#687087] hidden sm:block" />
              </motion.button>

              <AnimatePresence>
                {showProfileDropdown && (
                  <motion.div
                    initial={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
                    animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-3 w-56 bg-[#FFFFFF] border border-[#E8EAF2] shadow-xl rounded-2xl z-[9999] overflow-hidden py-2"
                  >
                    <div className="px-4 py-3 border-b border-[#E8EAF2]">
                      <p className="text-xs font-bold text-[#171A2B]">
                        {user?.name}
                      </p>
                      <p className="text-[11px] text-[#687087] truncate mt-0.5">{user?.email}</p>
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
                            className="w-full text-left px-4 py-2.5 hover:bg-[#F1EDFF]/70 text-xs font-semibold text-[#171A2B] flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <EntryIcon className="h-4 w-4 text-[#6D4AFF]" />
                            {entry.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="border-t border-[#E8EAF2] pt-1 mt-1">
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#FFF0F3] text-xs font-bold text-[#EF476F] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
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
            <div className="fixed inset-0 z-[100] flex md:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-[#171A2B]/35 backdrop-blur-xs"
                onClick={() => setIsMobileMenuOpen(false)}
              />
              <motion.div
                initial={shouldReduceMotion ? undefined : { x: '-100%' }}
                animate={shouldReduceMotion ? undefined : { x: 0 }}
                exit={shouldReduceMotion ? undefined : { x: '-100%' }}
                transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                className="relative flex flex-col w-72 max-w-[85vw] bg-[#FFFFFF] border-r border-[#E8EAF2] p-5 z-50 text-[#171A2B] overflow-y-auto shadow-2xl"
              >
                <div className="flex items-center justify-between pb-4 border-b border-[#E8EAF2] mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('dashboard');
                      setIsMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-2.5 text-left"
                  >
                    <div className="h-9 w-9 rounded-xl bg-[#6D4AFF] flex items-center justify-center text-white">
                      <Activity className="h-4.5 w-4.5" />
                    </div>
                    <span className="font-display font-extrabold text-sm text-[#171A2B]">
                      BrandPulse AI
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-2 rounded-xl hover:bg-[#F8F9FC] text-[#687087]"
                    aria-label="Close mobile menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="flex-1 space-y-4">
                  {navGroups.map((group) => (
                    <div key={group.label} className="space-y-1">
                      <p className="px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E95AA]">
                        {group.label}
                      </p>
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNavClick(item)}
                            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-xs transition-colors ${
                              isActive
                                ? 'bg-[#6D4AFF] text-white'
                                : 'text-[#687087] hover:text-[#171A2B] hover:bg-[#F8F9FC]'
                            }`}
                          >
                            <Icon className="h-4.5 w-4.5" />
                            <span>{item.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </nav>

                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-bold text-xs text-[#EF476F] hover:bg-[#FFF0F3] mt-5 cursor-pointer"
                >
                  <LogOut className="h-4.5 w-4.5" />
                  Logout
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Main Scrollable Viewport */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col">
          <main className="flex-1 overflow-visible p-4 sm:p-6 lg:p-8 space-y-6">
            {children}
          </main>

          <footer className="bg-[#FFFFFF] border-t border-[#E8EAF2] py-5 px-4 sm:px-6 lg:px-8 shrink-0 z-30 w-full text-[#687087]">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs">
              <div>
                <span className="font-display font-bold text-[#171A2B]">BrandPulse AI</span>
                <span className="text-[#687087] ml-2">
                  • Every Conversation. Every Brand. One Intelligence Platform.
                </span>
              </div>
              <span className="text-[11px] text-[#687087] font-medium">
                &copy; {new Date().getFullYear()} BrandPulse AI
              </span>
            </div>
          </footer>
        </div>
      </div>

      {/* Global Search Command Palette Modal */}
      <AnimatePresence>
        {isSearchOpen && (
          <div className="fixed inset-0 z-[100000] flex items-start justify-center p-4 sm:p-10 select-none">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSearchOpen(false)}
              className="fixed inset-0 bg-[#171A2B]/35 backdrop-blur-xs"
            />

            <motion.div
              initial={shouldReduceMotion ? undefined : { scale: 0.96, opacity: 0, y: -12 }}
              animate={shouldReduceMotion ? undefined : { scale: 1, opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { scale: 0.96, opacity: 0, y: -12 }}
              transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
              className="relative w-full max-w-xl bg-[#FFFFFF] rounded-2xl z-50 overflow-hidden mt-10 md:mt-20 flex flex-col max-h-[70vh] border border-[#E8EAF2] shadow-2xl"
            >
              <div className="p-4 border-b border-[#E8EAF2] flex items-center gap-3">
                <Search
                  className={`h-5 w-5 text-[#6D4AFF] ${isSearching ? 'animate-spin' : ''}`}
                />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search brands, mentions, reports, or pages..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 bg-transparent border-none text-[#171A2B] placeholder-[#8E95AA] outline-none text-sm font-medium focus:ring-0"
                />
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(false)}
                  className="p-1.5 rounded-lg bg-[#F8F9FC] text-[#687087] hover:text-[#171A2B] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {isSearching ? (
                  <div className="text-center py-10 space-y-2">
                    <RefreshCw className="h-6 w-6 text-[#6D4AFF] animate-spin mx-auto" />
                    <p className="text-xs text-[#687087]">Indexing workspace resources...</p>
                  </div>
                ) : searchQuery.trim() === '' ? (
                  <div className="space-y-4 p-2">
                    {recentSearches.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#687087] block">
                          Recent Searches
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {recentSearches.map((term, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setSearchQuery(term)}
                              className="px-3 py-1.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] hover:border-[#DCD2FF] text-xs text-[#171A2B] font-semibold cursor-pointer"
                            >
                              {term}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#687087] block">
                        Quick Navigation
                      </span>
                      <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                        {navigableItems.slice(0, 8).map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleNavigation(item.id)}
                              className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-[#F1EDFF]/70 border border-transparent hover:border-[#DCD2FF] text-[#171A2B] text-left transition-colors cursor-pointer"
                            >
                              <Icon className="h-4 w-4 text-[#6D4AFF]" />
                              <span className="truncate">{item.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : filteredResults.length === 0 ? (
                  <div className="text-center py-10 space-y-2">
                    <Search className="h-8 w-8 text-[#8E95AA] mx-auto" />
                    <p className="text-xs text-[#687087]">No matches found for "{searchQuery}"</p>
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
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#687087] px-2.5 block">
                            {category}
                          </span>
                          <div className="space-y-1">
                            {categoryItems.map((item, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => handleResultClick(item)}
                                className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-[#F1EDFF]/70 border border-transparent hover:border-[#DCD2FF] text-[#171A2B] text-left transition-colors cursor-pointer group"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  {category === 'Navigation' && (
                                    <LayoutDashboard className="h-4 w-4 text-[#6D4AFF]" />
                                  )}
                                  {category === 'Brands' && (
                                    <Building className="h-4 w-4 text-[#4785F5]" />
                                  )}
                                  {category === 'Mentions' && (
                                    <Megaphone className="h-4 w-4 text-[#16A36A]" />
                                  )}
                                  {category === 'Reports' && (
                                    <FileText className="h-4 w-4 text-[#6D4AFF]" />
                                  )}
                                  <div className="truncate">
                                    <p className="text-xs font-bold text-[#171A2B] truncate">
                                      {item.title}
                                    </p>
                                    {item.subtitle && (
                                      <p className="text-[11px] text-[#687087] truncate mt-0.5">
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

              <div className="p-3 bg-[#F8F9FC] border-t border-[#E8EAF2] text-[10px] text-[#687087] font-bold uppercase tracking-wider flex justify-between shrink-0">
                <span>Press item to jump</span>
                <span>ESC to close</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating AI Copilot Button & Sliding Drawer */}
      {!isAssistantOpen && <AIAssistantFab onOpen={() => setIsAssistantOpen(true)} />}

      <AIAssistantPanel
        brandId={selectedBrandId}
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
      />

      {/* Notification Audit Modal */}
      {selectedNotif && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#171A2B]/35 backdrop-blur-xs"
            onClick={() => setSelectedNotif(null)}
          />
          <div className="relative w-full max-w-lg bg-[#FFFFFF] border border-[#E8EAF2] rounded-2xl p-6 shadow-2xl z-[100000] text-[#171A2B] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8EAF2] pb-3.5 mb-4">
              <h3 className="text-base font-bold text-[#171A2B] flex items-center gap-2">
                <Bell className="h-4.5 w-4.5 text-[#6D4AFF]" />
                Notification Details
              </h3>
              <button
                type="button"
                onClick={() => setSelectedNotif(null)}
                className="p-1.5 rounded-lg text-[#687087] hover:bg-[#F8F9FC] hover:text-[#171A2B] cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 text-[10px] font-bold uppercase tracking-wider">
                <div className="bg-[#F8F9FC] p-3 rounded-xl border border-[#E8EAF2]">
                  <span className="text-[#687087] block">Target Brand</span>
                  <span className="text-[#6D4AFF] mt-0.5 block">
                    {selectedNotif.metadata?.brandName || 'Workspace'}
                  </span>
                </div>
                <div className="bg-[#F8F9FC] p-3 rounded-xl border border-[#E8EAF2]">
                  <span className="text-[#687087] block">Priority</span>
                  <span className="text-[#171A2B] mt-0.5 block">
                    {selectedNotif.priority || 'INFO'}
                  </span>
                </div>
              </div>

              <div className="bg-[#F8F9FC] p-3.5 rounded-xl border border-[#E8EAF2] space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#687087] block">
                  {selectedNotif.title}
                </span>
                <p className="text-xs text-[#171A2B] leading-relaxed">{selectedNotif.message}</p>
              </div>

              <div className="flex justify-between items-center pt-3 border-t border-[#E8EAF2] gap-3">
                <div className="flex items-center gap-2">
                  {!selectedNotif.isRead && (
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationAsRead(selectedNotif._id);
                        setSelectedNotif(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F0] text-white font-semibold text-xs cursor-pointer"
                    >
                      Mark Read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      deleteNotification(selectedNotif._id);
                      setSelectedNotif(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#FFF0F3] text-[#EF476F] border border-[#FCCCD8] font-semibold text-xs cursor-pointer"
                  >
                    Delete
                  </button>
                </div>

                {selectedNotif.actionUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedNotif.actionUrl?.includes('mentions')) setActiveTab('mentions');
                      else if (selectedNotif.actionUrl?.includes('reports'))
                        setActiveTab('reports');
                      else if (selectedNotif.actionUrl?.includes('analytics'))
                        setActiveTab('analytics');
                      else setActiveTab('dashboard');
                      setSelectedNotif(null);
                      setShowNotifications(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#F1EDFF] border border-[#DCD2FF] text-[#6D4AFF] font-semibold text-xs cursor-pointer"
                  >
                    Open Page
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Layout;
