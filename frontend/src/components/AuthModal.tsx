import React, { useState } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { X, User, Lock, Mail, LogIn, UserPlus, Sparkles, AlertCircle } from 'lucide-react';
import { YatraLogo } from './YatraLogo';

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
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
        style={{ backgroundColor: 'var(--yt-modal-backdrop)' }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-[var(--yt-bg-card)] max-w-md w-full rounded-3xl p-6 sm:p-8 border border-[var(--yt-border)] shadow-2xl relative text-left"
        >
          <button
            onClick={onClose}
            aria-label="Close Auth Modal"
            className="absolute top-4 right-4 p-2 text-[var(--yt-text-secondary)] hover:text-[var(--yt-text-primary)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="text-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-[var(--yt-accent-soft)] border border-[var(--yt-accent)]/30 flex items-center justify-center mx-auto mb-3 shadow-sm">
              <YatraLogo variant="icon" />
            </div>
            <h2 className="font-display text-3xl font-bold text-[var(--yt-text-primary)]">
              {mode === 'login' ? 'Welcome Back' : 'Create Yatra AI Account'}
            </h2>
            <p className="text-xs text-[var(--yt-text-secondary)] font-semibold mt-1">
              {promptMessage ||
                (mode === 'login'
                  ? 'Sign in to unlock your trip matrix, favourites & saved itineraries'
                  : 'Register to access personalized itineraries and saved trips')}
            </p>
          </div>

          <div className="grid grid-cols-2 bg-[var(--yt-bg-secondary)] p-1 rounded-2xl border border-[var(--yt-border)] mb-6">
            <button
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-[var(--yt-accent)] text-[var(--yt-text-on-accent)]'
                  : 'text-[var(--yt-text-secondary)] hover:text-[var(--yt-text-primary)]'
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
                  ? 'bg-[var(--yt-accent)] text-[var(--yt-text-on-accent)]'
                  : 'text-[var(--yt-text-secondary)] hover:text-[var(--yt-text-primary)]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 inline me-1.5" /> Register
            </button>
          </div>

          {error && (
            <div
              className="mb-4 p-3 rounded-2xl text-xs font-bold flex items-center gap-2 border"
              style={{
                backgroundColor: 'var(--yt-error-bg)',
                borderColor: 'var(--yt-error-border)',
                color: 'var(--yt-error-text)',
              }}
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-bold text-[var(--yt-text-secondary)] uppercase tracking-wider mb-1">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[var(--yt-accent)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. aarav_travels"
                  required
                  className="w-full bg-[var(--yt-bg-surface)] border border-[var(--yt-border)] rounded-2xl pl-10 pr-4 py-3 text-[var(--yt-text-primary)] placeholder-[var(--yt-text-secondary)]/60 text-xs font-semibold focus:outline-none focus:border-[var(--yt-accent)]"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-[var(--yt-text-secondary)] uppercase tracking-wider mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--yt-accent)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. aarav@example.com"
                    className="w-full bg-[var(--yt-bg-surface)] border border-[var(--yt-border)] rounded-2xl pl-10 pr-4 py-3 text-[var(--yt-text-primary)] placeholder-[var(--yt-text-secondary)]/60 text-xs font-semibold focus:outline-none focus:border-[var(--yt-accent)]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[var(--yt-text-secondary)] uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--yt-accent)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-[var(--yt-bg-surface)] border border-[var(--yt-border)] rounded-2xl pl-10 pr-4 py-3 text-[var(--yt-text-primary)] placeholder-[var(--yt-text-secondary)]/60 text-xs font-semibold focus:outline-none focus:border-[var(--yt-accent)]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full py-3.5 rounded-2xl bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)] font-black text-sm shadow-lg transition-all hover:scale-[1.02] disabled:opacity-50 cursor-pointer"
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
