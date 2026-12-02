import React, { useState, useEffect } from 'react';
import { History, Trash2, Search, ArrowRight, Clock, MapPin } from 'lucide-react';
import { SearchHistoryItem } from '../types/index.js';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.js';

interface HistoryPageProps {
  onRerunQuery: (query: string) => void;
  onRerunInAssistant?: (query: string) => void;
  onNavigateToDiscovery: () => void;
  onNavigateToLogin?: () => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  onRerunQuery,
  onRerunInAssistant,
  onNavigateToDiscovery,
  onNavigateToLogin
}) => {
  const { user } = useAuth();
  const [historyItems, setHistoryItems] = useState<SearchHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadHistory() {
      if (!user) {
        setHistoryItems([]);
        setLoading(false);
        return;
      }
      try {
        const list = await api.getHistory();
        setHistoryItems(list);
      } catch (err) {
        console.error('Failed to load history', err);
      } finally {
        setLoading(false);
      }
    }
    loadHistory();
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-sky-500/10 text-sky-500 mx-auto flex items-center justify-center">
          <History className="w-8 h-8" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-fg">Sign In to View Search History</h2>
        <p className="text-xs text-[var(--fg-subtle)] max-w-md mx-auto">
          Your search history and RAG recommendation queries are saved securely to your account. Sign in to view and re-run queries.
        </p>
        {onNavigateToLogin && (
          <button
            onClick={onNavigateToLogin}
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs transition-colors shadow-md"
          >
            Sign In or Register
          </button>
        )}
      </div>
    );
  }

  const handleClear = async () => {
    try {
      await api.clearHistory();
      setHistoryItems([]);
    } catch (e) {
      console.error('Failed to clear history', e);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-sky-500 mb-1">
            <History className="w-4 h-4" />
            <span>Audit & Activity Log</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-fg">
            Search & RAG Query History
          </h1>
          <p className="text-xs text-[var(--fg-subtle)] mt-1">
            Review past dining queries, constraints extracted, and re-execute searches
          </p>
        </div>
        {historyItems.length > 0 && (
          <button
            onClick={handleClear}
            className="px-3.5 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-rose-500/50 text-rose-300 hover:text-rose-200 text-xs font-medium flex items-center space-x-1.5 transition-colors self-start sm:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-[var(--surface)] rounded-2xl animate-pulse border border-[var(--border)]" />
          ))}
        </div>
      ) : historyItems.length === 0 ? (
        <div className="p-16 text-center bg-[var(--surface)] border border-[var(--border)] rounded-3xl space-y-4 max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-3xl bg-sky-500/10 text-sky-500 mx-auto flex items-center justify-center">
            <History className="w-8 h-8" />
          </div>
          <h3 className="font-serif font-bold text-xl text-fg">No Search History</h3>
          <p className="text-xs text-[var(--fg-subtle)] leading-relaxed">
            Your recent natural-language requests and restaurant searches will appear here.
          </p>
          <button
            onClick={onNavigateToDiscovery}
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs shadow-md transition-colors"
          >
            Start Searching
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {historyItems.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] hover:border-amber-500/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md"
            >
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <Search className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="font-semibold text-sm text-fg">&ldquo;{item.query}&rdquo;</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--fg-subtle)]">
                  <span className="flex items-center space-x-1">
                    <Clock className="w-3 h-3 text-[var(--fg-subtle)]" />
                    <span>{new Date(item.timestamp).toLocaleString()}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <MapPin className="w-3 h-3 text-[var(--fg-subtle)]" />
                    <span>{item.locationLabel}</span>
                  </span>
                  <span className="px-2 py-0.2 rounded bg-[var(--surface-hover)] text-[var(--fg-muted)]">
                    {item.resultsCount} places retrieved
                  </span>
                </div>
              </div>

              <div className="flex items-center space-x-2 shrink-0 self-end sm:self-auto">
                {onRerunInAssistant && (
                  <button
                    onClick={() => onRerunInAssistant(item.query)}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs transition-colors flex items-center space-x-1 shadow-sm"
                    title="Execute query in Grounded RAG Assistant"
                  >
                    <span>Ask AI</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={() => onRerunQuery(item.query)}
                  className="px-3 py-1.5 rounded-xl bg-stone-850 hover:bg-[var(--surface-hover)] text-fg font-semibold text-xs border border-stone-750 transition-colors flex items-center space-x-1"
                  title="Filter restaurants in Discovery catalog"
                >
                  <span>In Catalog</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
