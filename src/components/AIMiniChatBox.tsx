import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  X,
  Maximize2,
  RotateCcw,
  Bot,
  User as UserIcon,
  ChevronRight,
  MapPin,
  Star,
  ExternalLink,
  Loader2
} from 'lucide-react';
import { Restaurant, ScoredRestaurant } from '../types/index.js';
import { api } from '../api/client.js';

interface MiniChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  recommendations?: ScoredRestaurant[];
  suggestedFollowUps?: string[];
}

interface AIMiniChatBoxProps {
  isOpen: boolean;
  onClose: () => void;
  onExpandToFull: () => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  currentLocationLabel: string;
  currentCoords?: { lat: number; lng: number };
}

export const AIMiniChatBox: React.FC<AIMiniChatBoxProps> = ({
  isOpen,
  onClose,
  onExpandToFull,
  onSelectRestaurant,
  currentLocationLabel,
  currentCoords
}) => {
  const [messages, setMessages] = useState<MiniChatMessage[]>([
    {
      id: 'mini-welcome',
      sender: 'assistant',
      text: 'Hi! I am your SmartDine Assistant. What are you in the mood to eat right now?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestedFollowUps: [
        'Top spots near me',
        'Affordable veg food',
        'Cozy cafe for coffee'
      ]
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState<string>(() => `mini-sess-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  // Scroll to latest message smoothly
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  if (!isOpen) return null;

  const handleSendMessage = async (textToSend?: string) => {
    const q = (textToSend !== undefined ? textToSend : inputText).trim();
    if (!q || isLoading) return;

    const userMsg: MiniChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);

    try {
      const chatRes = await api.sendChatMessage({
        message: q,
        sessionId,
        userCoords: currentCoords,
        currentLocationLabel
      });

      const botMsg: MiniChatMessage = {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: chatRes.replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        recommendations: chatRes.recommendations || [],
        suggestedFollowUps: chatRes.suggestedFollowUps?.slice(0, 3) || []
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: 'Sorry, I ran into an issue connecting to the dining catalog. Please try again or open full assistant.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: `mini-init-${Date.now()}`,
        sender: 'assistant',
        text: 'Chat cleared! What restaurant or cuisine would you like to explore next?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedFollowUps: [
          'Top spots near me',
          'Affordable veg food',
          'Cozy cafe for coffee'
        ]
      }
    ]);
  };

  return (
    <div
      role="dialog"
      aria-label="SmartDine AI Mini Chat"
      className="fixed bottom-20 sm:bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[420px] max-h-[580px] h-[540px] flex flex-col bg-[var(--surface)] border border-[var(--border)]/80 rounded-2xl shadow-2xl shadow-black/80 overflow-hidden backdrop-blur-xl animate-in fade-in slide-in-from-bottom-4 duration-200"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-stone-850/90 border-b border-[var(--border)]">
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-amber-400 text-stone-950 flex items-center justify-center font-bold shadow-md shadow-amber-500/20 shrink-0">
            <Sparkles className="w-4 h-4 text-stone-950" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5">
              <h3 className="text-sm font-bold text-fg tracking-wide truncate">
                SmartDine AI
              </h3>
              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Online
              </span>
            </div>
            <p className="text-[11px] text-[var(--fg-subtle)] truncate flex items-center">
              <MapPin className="w-3 h-3 mr-1 text-amber-400 shrink-0" />
              <span className="truncate">{currentLocationLabel || 'Nearby'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-1 shrink-0">
          <button
            onClick={handleResetChat}
            title="Reset Chat"
            aria-label="Reset mini chat"
            className="p-1.5 text-[var(--fg-subtle)] hover:text-fg hover:bg-[var(--surface-hover)] rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={onExpandToFull}
            title="Open Full AI Assistant"
            aria-label="Open Full Assistant"
            className="p-1.5 text-[var(--fg-subtle)] hover:text-amber-400 hover:bg-[var(--surface-hover)] rounded-lg transition-colors cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            title="Close Chat"
            aria-label="Close mini chat"
            className="p-1.5 text-[var(--fg-subtle)] hover:text-rose-400 hover:bg-[var(--surface-hover)] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 scrollbar-thin scrollbar-thumb-stone-700">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed shadow-sm ${
                m.sender === 'user'
                  ? 'bg-gradient-to-r from-amber-600 to-amber-500 text-stone-950 font-medium rounded-tr-xs'
                  : 'bg-[var(--surface-hover)]/90 text-fg border border-[var(--border)]/60 rounded-tl-xs'
              }`}
            >
              <p className="whitespace-pre-wrap">{m.text}</p>
            </div>

            {/* If recommendations returned */}
            {m.recommendations && m.recommendations.length > 0 && (
              <div className="mt-2.5 w-full space-y-2">
                <div className="text-[11px] font-semibold text-amber-400 px-1 flex items-center justify-between">
                  <span>Found {m.recommendations.length} Matches</span>
                  <button
                    onClick={onExpandToFull}
                    className="text-[10px] text-[var(--fg-subtle)] hover:text-amber-300 underline cursor-pointer"
                  >
                    View in full page
                  </button>
                </div>
                <div className="space-y-1.5">
                  {m.recommendations.slice(0, 3).map((r) => (
                    <div
                      key={r.id}
                      onClick={() => onSelectRestaurant(r)}
                      className="group flex items-center justify-between p-2.5 rounded-xl bg-stone-850 hover:bg-stone-750 border border-stone-750 hover:border-amber-500/50 cursor-pointer transition-all"
                    >
                      <div className="flex items-center space-x-2.5 min-w-0 pr-2">
                        <img
                          src={r.photos?.[0] || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=100&auto=format&fit=crop&q=60'}
                          alt={r.name}
                          className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[var(--border)]"
                        />
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-fg group-hover:text-amber-300 truncate">
                            {r.name}
                          </h4>
                          <p className="text-[10px] text-[var(--fg-subtle)] truncate">
                            {r.cuisines?.slice(0, 2).join(', ')} • {r.priceRange || '₹₹'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <div className="flex items-center space-x-0.5 text-xs font-semibold text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>{r.rating.toFixed(1)}</span>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--fg-subtle)] group-hover:text-amber-400" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Follow-up chips */}
            {m.suggestedFollowUps && m.suggestedFollowUps.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {m.suggestedFollowUps.map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(chip)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--surface-hover)] hover:bg-amber-500/10 hover:border-amber-500/40 border border-[var(--border)] text-[var(--fg-muted)] hover:text-amber-300 transition-colors text-left cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}

            <span className="text-[10px] text-[var(--fg-subtle)] mt-1 px-1">
              {m.timestamp}
            </span>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center space-x-2 text-[var(--fg-subtle)] p-2.5 bg-stone-850/60 rounded-xl border border-[var(--border)]">
            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
            <span className="text-xs animate-pulse">Finding restaurants from catalog...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 bg-stone-850/95 border-t border-[var(--border)]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center space-x-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="E.g., rooftop cafe, biryani near me..."
            disabled={isLoading}
            className="flex-1 bg-[var(--surface)] border border-[var(--border)] focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-fg placeholder-stone-500 focus:outline-none focus:ring-1 focus:ring-amber-500 transition-colors"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isLoading}
            aria-label="Send message"
            className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-stone-950 font-bold transition-transform active:scale-95 cursor-pointer shadow-md shadow-amber-500/20"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
