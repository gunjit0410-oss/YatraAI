import React, { useState } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { X, User, Lock, Mail, LogIn, UserPlus, Sparkles, AlertCircle } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (username: string) => void;
  promptMessage?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onAuthSuccess, promptMessage }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const endpoint = mode === 'login' ? '/api/auth/login/' : '/api/auth/register/';
    const payload = mode === 'login' ? { username, password } : { username, password, email };

    try {
      const res = await axios.post(endpoint, payload);
      if (res.data && res.data.success) {
        onAuthSuccess(res.data.username);
        onClose();
      } else {
        setError(res.data.message || 'Authentication failed.');
      }
    } catch (err: any) {
      if (err.response && err.response.data && err.response.data.message) {
        setError(err.response.data.message);
      } else {
        setError('Connection error. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080B0A]/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-[#19251F] max-w-md w-full rounded-3xl p-6 sm:p-8 border border-[#26362E] shadow-2xl relative text-left"
        >
          <button
            onClick={onClose}
            aria-label="Close Auth Modal"
            className="absolute top-4 right-4 p-2 text-[#A1A9A3] hover:text-[#F5F5F0] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-[#202D26] border border-[#10B981]/35 text-[#D4B779] flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="font-display text-3xl font-bold text-[#F5F5F0]">
              {mode === 'login' ? 'Welcome Back' : 'Create Yatra AI Account'}
            </h2>
            <p className="text-xs text-[#A1A9A3] font-semibold mt-1">
              {promptMessage ||
                (mode === 'login'
                  ? 'Sign in to unlock your trip matrix, favourites & saved itineraries'
                  : 'Register to access personalized itineraries and saved trips')}
            </p>
          </div>

          <div className="grid grid-cols-2 bg-[#111815] p-1 rounded-2xl border border-[#26362E] mb-6">
            <button
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#10B981] text-[#080B0A]'
                  : 'text-[#A1A9A3] hover:text-[#F5F5F0]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 inline me-1.5" /> Login
            </button>
            <button
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#10B981] text-[#080B0A]'
                  : 'text-[#A1A9A3] hover:text-[#F5F5F0]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 inline me-1.5" /> Register
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-bold text-[#A1A9A3] uppercase tracking-wider mb-1">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#10B981] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. aarav_travels"
                  required
                  className="w-full bg-[#202D26] border border-[#26362E] rounded-2xl pl-10 pr-4 py-3 text-[#F5F5F0] placeholder-[#A1A9A3]/50 text-xs font-semibold focus:outline-none focus:border-[#10B981]"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-[#A1A9A3] uppercase tracking-wider mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#10B981] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. aarav@example.com"
                    className="w-full bg-[#202D26] border border-[#26362E] rounded-2xl pl-10 pr-4 py-3 text-[#F5F5F0] placeholder-[#A1A9A3]/50 text-xs font-semibold focus:outline-none focus:border-[#10B981]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#A1A9A3] uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#10B981] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-[#202D26] border border-[#26362E] rounded-2xl pl-10 pr-4 py-3 text-[#F5F5F0] placeholder-[#A1A9A3]/50 text-xs font-semibold focus:outline-none focus:border-[#10B981]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full py-3.5 rounded-2xl bg-[#10B981] hover:bg-[#34D399] text-[#080B0A] font-black text-sm shadow-lg shadow-[#10B981]/20 transition-all hover:scale-[1.02] disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Sparkles className="w-4 h-4 animate-spin" /> Authenticating...
                </span>
              ) : mode === 'login' ? (
                'Login to Yatra AI'
              ) : (
                'Create Account'
              )}
            </button>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
