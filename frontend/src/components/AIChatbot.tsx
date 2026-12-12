import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, X, Sparkles, Trash2, ArrowRight } from 'lucide-react';
import { YatraLogo } from './YatraLogo';
import { useTheme } from '../context/ThemeContext';

interface ChatMessage {
  sender: 'user' | 'bot';
  text: string;
}

interface AIChatbotProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen?: () => void;
}

const QUICK_PROMPTS = [
  'Best places in Chhattisgarh to visit?',
  'Plan a 3 day trip to Rajasthan',
  'Suggest offbeat hidden gems in India',
  'I want to report a problem or give feedback',
];

const FormattedChatMessage: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split('\n');

  return (
    <div className="flex flex-col gap-1.5 leading-relaxed text-xs">
      {lines.map((line, lIdx) => {
        if (!line.trim()) return <div key={lIdx} className="h-1" />;

        const isBullet =
          line.trim().startsWith('•') || line.trim().startsWith('* ') || line.trim().startsWith('- ');
        const cleanLine = isBullet ? line.trim().replace(/^[•*-]\s*/, '') : line;
        const parts = cleanLine.split(/(\*\*.*?\*\*|\[.*?\]\(.*?\))/g);

        const renderedContent = parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={pIdx} className="font-extrabold text-[var(--yt-text-primary)]">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
            const match = part.match(/\[(.*?)\]\((.*?)\)/);
            if (match) {
              const label = match[1];
              const rawUrl = match[2];
              const routeMap: Record<string, string> = {
                '/plan/': '/planner',
                '/explore/': '/explore',
                '/my-trips/': '/saved',
                '/hidden-gems/': '/explore',
              };
              const targetHash = routeMap[rawUrl] || rawUrl;
              return (
                <a
                  key={pIdx}
                  href={`#${targetHash}`}
                  onClick={(e) => {
                    e.preventDefault();
                    window.location.hash = targetHash;
                  }}
                  className="inline-flex items-center gap-1 bg-[var(--yt-accent-soft)] text-[var(--yt-accent)] hover:bg-[var(--yt-accent)] hover:text-[var(--yt-text-on-accent)] font-extrabold px-2 py-0.5 rounded-full border border-[var(--yt-accent)]/35 transition-all mx-1 my-0.5 text-[11px]"
                >
                  <span>{label}</span>
                  <ArrowRight className="w-2.5 h-2.5" />
                </a>
              );
            }
          }
          return part;
        });

        if (isBullet) {
          return (
            <div key={lIdx} className="flex items-start gap-1.5 pl-1">
              <span className="text-[var(--yt-accent)] font-black text-sm leading-none">•</span>
              <div className="flex-1">{renderedContent}</div>
            </div>
          );
        }

        return <div key={lIdx}>{renderedContent}</div>;
      })}
    </div>
  );
};

export const AIChatbot: React.FC<AIChatbotProps> = ({ isOpen, onClose, onOpen }) => {
  const { isLight } = useTheme();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: 'bot',
      text: "Hi! I'm your **Yatra AI Assistant**. I can help you plan trips, explore verified Indian destinations, solve website questions, or record feedback and complaints. How can I help you today?",
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, isOpen]);

  const sendMessage = async (textToSend?: string) => {
    const query = (textToSend !== undefined ? textToSend : input).trim();
    if (!query || loading) return;

    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
    }));

    const newMsgs: ChatMessage[] = [...messages, { sender: 'user', text: query }];
    setMessages(newMsgs);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      const res = await axios.post('/api/chat/', { message: query, history: historyPayload });
      if (res.data && res.data.reply) {
        setMessages([...newMsgs, { sender: 'bot', text: res.data.reply }]);
      } else {
        setMessages([
          ...newMsgs,
          { sender: 'bot', text: 'I am here to help you explore destinations and plan trips across India!' },
        ]);
      }
    } catch {
      setMessages([
        ...newMsgs,
        {
          sender: 'bot',
          text: "I'm having trouble connecting right now. Please try again in a moment.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        sender: 'bot',
        text: "Hi! I'm your **Yatra AI Assistant**. Ask me about destinations, itineraries, website navigation, or feedback!",
      },
    ]);
  };

  return (
    <>
      {!isOpen && onOpen && (
        <motion.button
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.95 }}
          onClick={onOpen}
          aria-label="Open Yatra AI Assistant"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[var(--yt-bg-card)] hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] font-black px-4 py-3 rounded-full shadow-2xl border border-[var(--yt-accent)]/50 cursor-pointer transition-colors"
        >
          <span className="relative flex items-center justify-center w-8 h-8 rounded-full bg-[var(--yt-accent-soft)] border border-[var(--yt-accent)]/30">
            <YatraLogo variant="chatbot" />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--yt-accent)] animate-ping" />
          </span>
          <span className="text-xs tracking-wide hidden sm:inline text-[var(--yt-accent)]">Ask Yatra AI</span>
        </motion.button>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.95 }}
            className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-md bg-[var(--yt-bg-secondary)] rounded-3xl border border-[var(--yt-border)] shadow-2xl overflow-hidden flex flex-col h-[540px] max-h-[calc(100vh-5rem)]"
          >
            {/* Header */}
            <div
              className={`shrink-0 border-b p-4 flex items-center justify-between ${
                isLight
                  ? 'bg-gradient-to-r from-[#F97316] to-[#F59E0B] border-[#EA580C]/40 text-white'
                  : 'bg-[var(--yt-bg-card)] border-[var(--yt-border)] text-[var(--yt-text-primary)]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center border ${
                    isLight
                      ? 'bg-white/95 border-white shadow-sm'
                      : 'bg-[var(--yt-accent-soft)] border-[var(--yt-accent)]/40'
                  }`}
                >
                  <YatraLogo variant="chatbot" />
                </div>
                <div className="text-left">
                  <h3 className={`text-sm font-black leading-tight ${isLight ? 'text-white' : 'text-[var(--yt-text-primary)]'}`}>
                    Yatra AI Assistant
                  </h3>
                  <span className={`text-[10px] font-bold flex items-center gap-1.5 ${isLight ? 'text-white/90' : 'text-[var(--yt-accent)]'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${isLight ? 'bg-emerald-300' : 'bg-[var(--yt-accent)]'}`} />
                    Your travel &amp; support companion
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={handleClearChat}
                  title="Clear Chat"
                  aria-label="Clear Conversation"
                  className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                    isLight
                      ? 'hover:bg-white/20 text-white/90 hover:text-white'
                      : 'hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-secondary)] hover:text-[var(--yt-text-primary)]'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <button
                  onClick={onClose}
                  aria-label="Close Yatra AI Assistant"
                  className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                    isLight
                      ? 'hover:bg-white/20 text-white/90 hover:text-white'
                      : 'hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-secondary)] hover:text-[var(--yt-text-primary)]'
                  }`}
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>
            </div>

            {/* Chat Body */}
            <div
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              className="flex-1 min-h-0 p-4 overflow-y-auto overscroll-contain flex flex-col gap-3 text-xs text-left bg-[var(--yt-bg-main)]"
            >
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex gap-2 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.sender === 'bot' && (
                    <div className="w-7 h-7 rounded-full bg-[var(--yt-accent-soft)] flex items-center justify-center flex-shrink-0 mt-0.5 border border-[var(--yt-border)]">
                      <YatraLogo variant="chatbot" className="scale-75" />
                    </div>
                  )}
                  <div
                    className={`p-3.5 rounded-2xl max-w-[85%] leading-relaxed ${
                      m.sender === 'user'
                        ? isLight
                          ? 'bg-[#FFF1E6] text-[#1F2937] border border-[#FED7AA] font-bold rounded-br-xs shadow-xs text-xs'
                          : 'bg-[var(--yt-accent)] text-[var(--yt-text-on-accent)] font-bold rounded-br-xs shadow-sm text-xs'
                        : 'bg-[var(--yt-bg-card)] text-[var(--yt-text-secondary)] border border-[var(--yt-border)] rounded-bl-xs'
                    }`}
                  >
                    {m.sender === 'bot' ? <FormattedChatMessage text={m.text} /> : <div>{m.text}</div>}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex gap-2 justify-start items-center text-[var(--yt-accent)] text-xs font-semibold py-2">
                  <Sparkles className="w-4 h-4 animate-spin" />
                  Yatra AI is thinking...
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompt Chips */}
            <div
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              className="shrink-0 px-3 py-2 bg-[var(--yt-bg-secondary)] border-t border-[var(--yt-border)] flex gap-1.5 overflow-x-auto overscroll-contain no-scrollbar"
            >
              {QUICK_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => sendMessage(prompt)}
                  className="text-[10px] font-bold bg-[var(--yt-accent-soft)] text-[var(--yt-accent)] border border-[var(--yt-border)] px-2.5 py-1 rounded-full whitespace-nowrap hover:border-[var(--yt-accent)] transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Input Footer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="shrink-0 p-3 bg-[var(--yt-bg-card)] border-t border-[var(--yt-border)] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Yatra AI anything..."
                className="flex-grow bg-[var(--yt-bg-surface)] border border-[var(--yt-border)] rounded-xl px-3 py-2.5 text-[var(--yt-text-primary)] placeholder-[var(--yt-text-secondary)]/60 text-xs font-semibold focus:outline-none focus:border-[var(--yt-accent)]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send Message"
                className="w-9 h-9 rounded-xl bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)] font-bold flex items-center justify-center disabled:opacity-50 transition-transform hover:scale-105 cursor-pointer"
              >
                <Send className="w-4 h-4 stroke-[2.5]" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
