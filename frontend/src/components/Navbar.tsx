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
} from 'lucide-react';
import { FEATURES } from '../config/features';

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

  const navItems = [
    { id: 'home', label: 'Home', icon: Compass },
    { id: 'explore', label: 'Destinations', icon: Globe },
    { id: 'planner', label: 'AI Planner', icon: Sparkles },
    { id: 'saved', label: 'Saved Trips', icon: Bookmark },
  ];

  return (
    <nav className="sticky top-0 z-40 bg-[#111815]/95 backdrop-blur-xl border-b border-[#26362E] px-4 lg:px-8 py-3.5 shadow-lg shadow-black/40">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand Logo */}
        <button
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-3 group focus:outline-none cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#047857] to-[#10B981] flex items-center justify-center shadow-lg shadow-[#10B981]/20 border border-[#34D399]/30 group-hover:scale-105 transition-transform">
            <Compass className="w-5 h-5 text-[#F5F5F0] stroke-[2.2]" />
          </div>
          <div className="flex flex-col text-left">
            <span className="text-xl font-black tracking-tight text-[#F5F5F0] flex items-center gap-1.5">
              Yatra<span className="text-[#10B981]">AI</span>
              <span className="text-[10px] font-extrabold uppercase bg-[#202D26] text-[#D4B779] border border-[#D4B779]/35 px-2 py-0.5 rounded-full tracking-wider">
                Gold
              </span>
            </span>
            <span className="text-[10px] font-semibold text-[#A1A9A3] tracking-wider uppercase">
              Incredible India Travel OS
            </span>
          </div>
        </button>

        {/* Desktop Nav Items */}
        <div className="hidden md:flex items-center gap-1 bg-[#19251F] p-1.5 rounded-full border border-[#26362E]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-[#10B981] text-[#080B0A] shadow-md shadow-[#10B981]/25'
                    : 'text-[#A1A9A3] hover:text-[#F5F5F0] hover:bg-[#202D26]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'stroke-[2.5]' : ''}`} />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Action Buttons & Auth */}
        <div className="hidden md:flex items-center gap-3">
          {FEATURES.ENABLE_CHATBOT && (
            <button
              onClick={toggleChatbot}
              className="flex items-center gap-2 bg-[#19251F] hover:bg-[#202D26] border border-[#26362E] hover:border-[#10B981]/60 text-[#34D399] px-4 py-2 rounded-full text-sm font-bold transition-all shadow-sm cursor-pointer"
            >
              <Bot className="w-4 h-4 text-[#D4B779]" />
              AI Assistant
            </button>
          )}

          {/* User Auth Control */}
          {user.isAuthenticated ? (
            <div className="relative">
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 bg-[#19251F] border border-[#10B981]/40 text-[#F5F5F0] px-4 py-2 rounded-full text-sm font-bold shadow-xs hover:bg-[#202D26] transition-colors cursor-pointer"
              >
                <UserIcon className="w-4 h-4 text-[#D4B779]" />
                <span>{user.username}</span>
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-[#19251F] border border-[#26362E] rounded-2xl shadow-2xl py-2 z-50 text-left">
                  <button
                    onClick={() => {
                      setActiveTab('saved');
                      setUserDropdownOpen(false);
                    }}
                    className="w-full px-4 py-2 text-xs font-bold text-[#F5F5F0] hover:bg-[#202D26] flex items-center gap-2 cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4 text-[#10B981]" /> My Saved Trips
                  </button>
                  <div className="my-1 border-t border-[#26362E]" />
                  <button
                    onClick={() => {
                      onLogout();
                      setUserDropdownOpen(false);
                    }}
                    className="w-full px-4 py-2 text-xs font-bold text-rose-400 hover:bg-[#202D26] flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" /> Logout
                  </button>
                </div>
              )}
            </div>
          ) : showAuthButton ? (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-2 bg-[#202D26] hover:bg-[#19251F] border border-[#26362E] hover:border-[#D4B779]/60 text-[#F5F5F0] font-bold px-5 py-2 rounded-full text-sm transition-all cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-[#D4B779]" />
              Login / Register
            </button>
          ) : null}

          <button
            onClick={() => setActiveTab('planner')}
            className="flex items-center gap-2 bg-[#10B981] hover:bg-[#34D399] text-[#080B0A] font-black px-5 py-2 rounded-full text-sm shadow-lg shadow-[#10B981]/20 transition-all hover:scale-105 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 stroke-[2.5]" />
            Plan Trip
          </button>
        </div>

        {/* Mobile Hamburger Toggle */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle Menu"
          className="md:hidden p-2 text-[#F5F5F0] hover:text-[#34D399] rounded-xl bg-[#19251F] border border-[#26362E]"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-3 pt-3 border-t border-[#26362E] flex flex-col gap-2">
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
                    ? 'bg-[#10B981] text-[#080B0A]'
                    : 'text-[#A1A9A3] hover:text-[#F5F5F0] hover:bg-[#19251F]'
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
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-rose-400 bg-[#19251F] border border-[#26362E]"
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
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-[#F5F5F0] bg-[#19251F] border border-[#26362E]"
            >
              <LogIn className="w-5 h-5 text-[#D4B779]" />
              Login / Register
            </button>
          ) : null}

          {FEATURES.ENABLE_CHATBOT && (
            <button
              onClick={() => {
                toggleChatbot();
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-[#34D399] bg-[#19251F] border border-[#26362E]"
            >
              <Bot className="w-5 h-5 text-[#D4B779]" />
              AI Travel Assistant
            </button>
          )}
        </div>
      )}
    </nav>
  );
};
