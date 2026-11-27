import React from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  FileText,
  History,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type { NavSection, UserProfileRecord } from '../shared/types';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onNewChat: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  user: UserProfileRecord | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenAccount: () => void;
  counts: {
    documents: number;
    saved: number;
    history: number;
  };
}

export const RkiLogo3D: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className="rki-perspective inline-flex items-center gap-2.5 select-none">
    <div className="rki-logo-3d w-8 h-8 rounded-lg border border-black/15 dark:border-white/15 bg-gradient-to-br from-zinc-200 to-zinc-300 dark:from-[#242628] dark:to-[#141516] shadow-sm flex items-center justify-center relative overflow-hidden">
      <svg viewBox="0 0 32 32" className="w-5 h-5 text-zinc-900 dark:text-[#F5F5F5]">
        <polygon
          points="16,3 27,9.5 27,22.5 16,29 5,22.5 5,9.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <polygon
          points="16,8 22.5,12 22.5,20 16,24 9.5,20 9.5,12"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <circle cx="16" cy="16" r="2.1" fill="currentColor" />
      </svg>
    </div>
    {!compact && (
      <div className="flex flex-col leading-none">
        <span className="text-sm font-bold tracking-tight font-display text-zinc-900 dark:text-[#F5F5F5]">
          RKI
        </span>
        <span className="text-[10px] font-mono text-zinc-500 dark:text-[#71717A] tracking-wider uppercase mt-0.5">
          V2 Engine
        </span>
      </div>
    )}
  </div>
);

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  onNewChat,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  isDark,
  onToggleTheme,
  user,
  authLoading,
  onSignIn,
  onSignOut,
  onOpenAccount,
  counts,
}) => {
  const navItems: {
    id: NavSection;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      id: 'documents',
      label: 'My Documents',
      icon: <FileText className="w-4 h-4 shrink-0" />,
      count: counts.documents,
    },
    {
      id: 'saved',
      label: 'Saved Knowledge',
      icon: <Bookmark className="w-4 h-4 shrink-0" />,
      count: counts.saved,
    },
    {
      id: 'history',
      label: 'History',
      icon: <History className="w-4 h-4 shrink-0" />,
      count: counts.history,
    },
  ];

  const handleNavClick = (id: NavSection) => {
    if (id === 'new-chat') {
      onNewChat();
    } else {
      onSelectSection(id);
    }
    onCloseMobile();
  };

  const sidebarContent = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;
    return (
      <div className="h-full flex flex-col justify-between bg-[#F4F4F5] dark:bg-[#141516] border-r border-black/10 dark:border-white/10 text-zinc-900 dark:text-[#F5F5F5] select-none">
        {/* Top Brand + New Chat */}
        <div className="p-3 space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => handleNavClick('new-chat')}
              className="text-left focus:outline-none"
              aria-label="RKI Home"
            >
              <RkiLogo3D compact={isCompact} />
            </button>

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-zinc-500 dark:text-[#A1A1AA] hover:bg-black/5 dark:hover:bg-[#202223]"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="p-1.5 rounded-lg text-zinc-500 dark:text-[#A1A1AA] hover:bg-black/5 dark:hover:bg-[#202223] transition-colors"
              >
                {collapsed ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronLeft className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleNavClick('new-chat')}
            className={`w-full flex items-center ${
              isCompact ? 'justify-center px-2' : 'justify-start px-3'
            } gap-2.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'new-chat'
                ? 'border-black/15 dark:border-white/20 bg-white dark:bg-[#202223] text-zinc-900 dark:text-[#F5F5F5]'
                : 'border-black/10 dark:border-white/10 bg-white/70 dark:bg-[#181A1B] hover:bg-zinc-100 dark:hover:bg-[#202223] text-zinc-700 dark:text-[#F5F5F5]'
            }`}
            title="Start a new analysis session"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            {!isCompact && <span>New Chat</span>}
          </button>

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="space-y-1 pt-2 border-t border-black/10 dark:border-[#292C2E]">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  title={isCompact ? item.label : undefined}
                  className={`w-full flex items-center ${
                    isCompact ? 'justify-center px-2' : 'justify-between px-3'
                  } py-2 rounded-lg text-xs transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-zinc-200/80 dark:bg-[#202223] text-zinc-900 dark:text-[#F5F5F5] font-medium border border-black/10 dark:border-white/10'
                      : 'text-zinc-600 dark:text-[#A1A1AA] hover:bg-black/5 dark:hover:bg-[#202223] hover:text-zinc-900 dark:hover:text-[#F5F5F5] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isCompact && typeof item.count === 'number' && item.count > 0 && (
                    <span className="text-[11px] font-mono text-zinc-500 dark:text-[#71717A] ml-2">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Theme Toggle & Google Account */}
        <div className="p-3 border-t border-black/10 dark:border-[#292C2E] space-y-2">
          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`w-full flex items-center ${
              isCompact ? 'justify-center px-2' : 'justify-between px-3'
            } py-2 rounded-lg text-xs text-zinc-600 dark:text-[#A1A1AA] hover:bg-black/5 dark:hover:bg-[#202223] hover:text-zinc-900 dark:hover:text-[#F5F5F5] transition-colors whitespace-nowrap shrink-0`}
          >
            <span className="flex items-center gap-2.5">
              {isDark ? <Sun className="w-4 h-4 shrink-0" /> : <Moon className="w-4 h-4 shrink-0" />}
              {!isCompact && <span>{isDark ? 'Light Theme' : 'Dark Theme'}</span>}
            </span>
          </button>

          {authLoading ? (
            <div className="px-3 py-2 text-xs text-zinc-500 dark:text-[#71717A]">
              {!isCompact ? 'Checking session...' : '...'}
            </div>
          ) : user ? (
            <div className="space-y-1.5">
              <div
                className={`flex items-center ${
                  isCompact ? 'justify-center p-1.5' : 'justify-between p-2'
                } rounded-lg bg-white dark:bg-[#181A1B] border border-black/10 dark:border-[#292C2E]`}
              >
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="flex items-center gap-2.5 min-w-0 text-left focus:outline-none"
                  title="Account Settings"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName}
                      className="w-7 h-7 rounded-md object-cover shrink-0 border border-black/10 dark:border-white/10"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-md bg-zinc-200 dark:bg-[#292C2E] flex items-center justify-center text-xs font-semibold shrink-0">
                      {user.displayName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  {!isCompact && (
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-900 dark:text-[#F5F5F5] truncate">
                        {user.displayName}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-[#71717A] truncate">
                        {user.email}
                      </div>
                    </div>
                  )}
                </button>

                {!isCompact && (
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    aria-label="Account Settings"
                    className="p-1.5 rounded-md text-zinc-500 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#202223] shrink-0"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {!isCompact && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-zinc-500 dark:text-[#A1A1AA] hover:bg-black/5 dark:hover:bg-[#202223] hover:text-zinc-900 dark:hover:text-[#F5F5F5] transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className={`w-full flex items-center ${
                isCompact ? 'justify-center px-2' : 'justify-center px-3'
              } gap-2 py-2 rounded-lg bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0`}
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              {!isCompact && <span>Sign in with Google</span>}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[264px] max-w-[85vw] h-full">
            {sidebarContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
