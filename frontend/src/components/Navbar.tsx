import React, { useState } from 'react';
import {
  Compass,
  Sparkles,
  Bookmark,
  Bot,
  Menu,
  X,
  Globe,
  User as UserIcon,
  LogOut,
  LogIn,
  Sun,
  Moon,
} from 'lucide-react';
import { FEATURES } from '../config/features';
import { useTheme } from '../context/ThemeContext';
import { YatraLogo } from './YatraLogo';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  toggleChatbot: () => void;
  user: { isAuthenticated: boolean; username: string | null };
  onOpenAuth: () => void;
  onLogout: () => void;
  showAuthButton?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  toggleChatbot,
  user,
  onOpenAuth,
  onLogout,
  showAuthButton = true,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const { isDark, isLight, toggleTheme } = useTheme();

  const navItems = [
    { id: 'home', label: 'Home', icon: Compass },
    { id: 'explore', label: 'Destinations', icon: Globe },
    { id: 'planner', label: 'AI Planner', icon: Sparkles },
    { id: 'saved', label: 'Saved Trips', icon: Bookmark },
  ];

  return (
    <nav
      className="sticky top-0 z-40 backdrop-blur-xl border-b px-4 lg:px-8 py-3 transition-colors duration-250"
      style={{
        backgroundColor: 'var(--yt-bg-navbar-glass)',
        borderColor: 'var(--yt-border)',
        boxShadow: isLight
          ? '0 4px 20px -6px rgba(31, 41, 55, 0.08)'
          : '0 10px 25px -8px rgba(0, 0, 0, 0.45)',
      }}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        {/* Brand Logo (Transparent vector emblem + adaptive wordmark) */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="flex items-center group focus:outline-none cursor-pointer py-0.5 pr-2"
          aria-label="Yatra AI Home"
        >
          <YatraLogo variant="compact" className="group-hover:opacity-95 transition-opacity" />
        </button>

        {/* Desktop Nav Items */}
        <div
          className={`hidden md:flex items-center gap-1 p-1.5 rounded-full transition-colors ${
            isLight ? 'bg-transparent border-transparent' : 'bg-[#19251F] border border-[#26362E]'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-[var(--yt-accent)] text-[var(--yt-text-on-accent)] shadow-md'
                    : 'text-[var(--yt-text-secondary)] hover:text-[var(--yt-text-primary)] hover:bg-[var(--yt-accent-soft)]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'stroke-[2.5]' : ''}`} />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Desktop Action Buttons, Theme Switcher & Auth */}
        <div className="hidden md:flex items-center gap-2.5">
          {/* Theme Switcher Pill */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode (White & Orange)' : 'Switch to Dark Mode (Obsidian & Emerald)'}
            data-testid="theme-toggle-btn"
            className="flex items-center gap-1.5 bg-[var(--yt-bg-card)] hover:bg-[var(--yt-accent-soft)] border border-[var(--yt-border)] hover:border-[var(--yt-accent)] text-[var(--yt-text-primary)] px-3 py-2 rounded-full text-xs font-extrabold transition-all shadow-xs cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="w-4 h-4 text-[#F97316]" />
                <span className="hidden xl:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-[#F97316]" />
                <span className="hidden xl:inline">Dark</span>
              </>
            )}
          </button>

          {FEATURES.ENABLE_CHATBOT && (
            <button
              onClick={toggleChatbot}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-bold transition-all shadow-xs cursor-pointer border ${
                isLight
                  ? 'bg-[#EFF6FF] hover:bg-[#DBEAFE] border-[#BFDBFE] text-[#0369A1]'
                  : 'bg-[var(--yt-bg-card)] hover:bg-[var(--yt-accent-soft)] border-[var(--yt-border)] hover:border-[var(--yt-accent)] text-[var(--yt-accent)]'
              }`}
            >
              <Bot className={`w-4 h-4 ${isLight ? 'text-[#0284C7]' : 'text-[var(--yt-gold)]'}`} />
              <span className="hidden lg:inline">AI Assistant</span>
            </button>
          )}

          {/* User Auth Control */}
          {user.isAuthenticated ? (
            <div className="relative">
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 bg-[var(--yt-bg-card)] border border-[var(--yt-accent)]/40 text-[var(--yt-text-primary)] px-4 py-2 rounded-full text-sm font-bold shadow-xs hover:bg-[var(--yt-accent-soft)] transition-colors cursor-pointer"
              >
                <UserIcon className="w-4 h-4 text-[var(--yt-gold)]" />
                <span>{user.username}</span>
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-[var(--yt-bg-card)] border border-[var(--yt-border)] rounded-2xl shadow-2xl py-2 z-50 text-left">
                  <button
                    onClick={() => {
                      setActiveTab('saved');
                      setUserDropdownOpen(false);
                    }}
                    className="w-full px-4 py-2 text-xs font-bold text-[var(--yt-text-primary)] hover:bg-[var(--yt-accent-soft)] flex items-center gap-2 cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4 text-[var(--yt-accent)]" /> My Saved Trips
                  </button>
                  <div className="my-1 border-t border-[var(--yt-border)]" />
                  <button
                    onClick={() => {
                      onLogout();
                      setUserDropdownOpen(false);
                    }}
                    className="w-full px-4 py-2 text-xs font-bold text-[var(--yt-danger-text)] hover:bg-[var(--yt-accent-soft)] flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" /> Logout
                  </button>
                </div>
              )}
            </div>
          ) : showAuthButton ? (
            <button
              onClick={onOpenAuth}
              className={`flex items-center gap-2 font-bold px-4 py-2 rounded-full text-sm transition-all cursor-pointer border ${
                isLight
                  ? 'bg-[#111827] hover:bg-[#1F2937] text-white border-[#111827] shadow-sm'
                  : 'bg-[var(--yt-bg-surface)] hover:bg-[var(--yt-accent-soft)] border-[var(--yt-border)] hover:border-[var(--yt-accent)] text-[var(--yt-text-primary)]'
              }`}
            >
              <LogIn className={`w-4 h-4 ${isLight ? 'text-[#F97316]' : 'text-[var(--yt-gold)]'}`} />
              Login / Register
            </button>
          ) : null}

          <button
            onClick={() => setActiveTab('planner')}
            className="flex items-center gap-2 bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)] font-black px-5 py-2 rounded-full text-sm shadow-lg transition-all hover:scale-105 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 stroke-[2.5]" />
            Plan Trip
          </button>
        </div>

        {/* Mobile Theme Switcher + Hamburger Toggle */}
        <div className="md:hidden flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-xl bg-[var(--yt-bg-card)] border border-[var(--yt-border)] text-[var(--yt-accent)] cursor-pointer"
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Menu"
            className="p-2 text-[var(--yt-text-primary)] hover:text-[var(--yt-accent)] rounded-xl bg-[var(--yt-bg-card)] border border-[var(--yt-border)]"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-3 pt-3 border-t border-[var(--yt-border)] flex flex-col gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-left ${
                  isActive
                    ? 'bg-[var(--yt-accent)] text-[var(--yt-text-on-accent)]'
                    : 'text-[var(--yt-text-secondary)] hover:text-[var(--yt-text-primary)] hover:bg-[var(--yt-accent-soft)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </button>
            );
          })}

          {user.isAuthenticated ? (
            <button
              onClick={() => {
                onLogout();
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-[var(--yt-danger-text)] bg-[var(--yt-bg-card)] border border-[var(--yt-border)]"
            >
              <LogOut className="w-5 h-5" />
              Logout ({user.username})
            </button>
          ) : showAuthButton ? (
            <button
              onClick={() => {
                onOpenAuth();
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-[var(--yt-text-primary)] bg-[var(--yt-bg-card)] border border-[var(--yt-border)]"
            >
              <LogIn className="w-5 h-5 text-[var(--yt-gold)]" />
              Login / Register
            </button>
          ) : null}

          {FEATURES.ENABLE_CHATBOT && (
            <button
              onClick={() => {
                toggleChatbot();
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-[var(--yt-accent)] bg-[var(--yt-bg-card)] border border-[var(--yt-border)]"
            >
              <Bot className="w-5 h-5 text-[var(--yt-gold)]" />
              AI Travel Assistant
            </button>
          )}
        </div>
      )}
    </nav>
  );
};
