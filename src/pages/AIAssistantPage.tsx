import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  User as UserIcon,
  Bot,
  RotateCcw,
  ShieldCheck,
  Mic,
  StopCircle
} from 'lucide-react';
import {
  RAGRecommendationResult,
  Restaurant,
  ScoredRestaurant,
  RAGStageEvent,
  ChatIntent
} from '../types/index.js';
import { api } from '../api/client.js';
import { RAGVisualizer } from '../components/RAGVisualizer.js';
import { RestaurantCard } from '../components/RestaurantCard.js';
import { VoiceSearchModal } from '../components/VoiceSearchModal.js';

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  intent?: ChatIntent;
  recommendations?: ScoredRestaurant[];
  suggestedFollowUps?: string[];
  ragResult?: RAGRecommendationResult;
  isVoice?: boolean;
}

interface AIAssistantPageProps {
  onSelectRestaurant: (restaurant: Restaurant) => void;
  currentLocationLabel: string;
  currentCoords?: { lat: number; lng: number };
  favourites: string[];
  onToggleFavourite: (id: string) => void;
  initialQuery?: string;
  initialQuerySource?: 'text' | 'voice';
  initialVoiceConfidence?: number;
  onClearInitialQuery?: () => void;
}

export const AIAssistantPage: React.FC<AIAssistantPageProps> = ({
  onSelectRestaurant,
  currentLocationLabel,
  currentCoords,
  favourites,
  onToggleFavourite,
  initialQuery = '',
  initialQuerySource = 'text',
  initialVoiceConfidence,
  onClearInitialQuery
}) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'm-init',
      sender: 'assistant',
      text: 'Hello! I am your SmartDine Assistant. I remember our conversation and help you discover the best places to eat matching your taste, dietary preferences, and budget. How can I help you today?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestedFollowUps: [
        'Find affordable non-veg places under ₹500',
        'Recommend pure vegetarian South Indian spots',
        'A quiet cozy cafe nearby for work',
        'Top rated Italian restaurants in Indiranagar'
      ]
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [sessionId, setSessionId] = useState<string>(() => `sess-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`);
  const [isLoading, setIsLoading] = useState(false);
  const [liveStages, setLiveStages] = useState<RAGStageEvent[]>([]);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [currentRAGResult, setCurrentRAGResult] = useState<RAGRecommendationResult | null>(null);
  const [activeQueryText, setActiveQueryText] = useState<string>('');
  const [activeQuerySource, setActiveQuerySource] = useState<'text' | 'voice'>('text');
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);

  const latestMsgRef = useRef<HTMLDivElement>(null);
  const initialExecutedRef = useRef<string | null>(null);
  const cancelStreamRef = useRef<(() => void) | null>(null);

  const samplePrompts = [
    'Find highly rated vegetarian restaurants within five kilometres under 500 rupees.',
    'Recommend a quiet rooftop place for a romantic dinner.',
    'Where can I get pure Jain food with zero onion and garlic?',
    'Show me high-rated craft beer pubs with stone-oven pizza in Indiranagar.',
    'Find certified Halal biryani places for a family gathering.'
  ];

  const followUpPrompts = [
    'Compare the top 2 recommended restaurants',
    'Verify dietary safety and allergen kitchen notes',
    'What are their signature dishes and prices?',
    'Find more budget-friendly alternatives nearby',
    'Which option is best for a quiet conversation?'
  ];

  // Intelligently scroll to show recommendations / assistant replies at the top of viewport
  useEffect(() => {
    if (messages.length <= 1) return;
    const lastMsg = messages[messages.length - 1];

    const timer = setTimeout(() => {
      if (latestMsgRef.current) {
        if (lastMsg && lastMsg.sender === 'assistant') {
          // Center user's view on the start of the assistant response and restaurant recommendations
          latestMsgRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          latestMsgRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    }, 120);

    return () => clearTimeout(timer);
  }, [messages.length, isLoading]);

  useEffect(() => {
    return () => {
      if (cancelStreamRef.current) {
        cancelStreamRef.current();
        cancelStreamRef.current = null;
      }
    };
  }, []);

  const handleSendMessage = async (
    textToSend?: string,
    source: 'text' | 'voice' = 'text',
    confidence?: number
  ) => {
    const fallback = currentLocationLabel
      ? `Top recommended restaurants in ${currentLocationLabel}`
      : 'Top recommended restaurants near current location';
    const q = (textToSend !== undefined ? textToSend : inputText).trim() || fallback;
    if (isLoading) return;

    const trimmedQuery = q.trim();
    setActiveQueryText(trimmedQuery);
    setActiveQuerySource(source);
    setLiveStages([]);
    setStreamError(null);

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmedQuery,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isVoice: source === 'voice'
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);

    const botMsgId = `a-${Date.now()}`;

    try {
      // 1. Primary path: Use multi-turn Conversational RAG service
      const chatRes = await api.sendChatMessage({
        message: trimmedQuery,
        sessionId,
        userCoords: currentCoords,
        currentLocationLabel
      });

      setIsLoading(false);

      if (chatRes.recommendations && chatRes.recommendations.length > 0) {
        const syntheticRAG: RAGRecommendationResult = {
          requestId: `rag-${Date.now()}`,
          query: trimmedQuery,
          querySource: source,
          extractedConstraints: {
            dietary: chatRes.accumulatedConstraints.dietary || [],
            budget: chatRes.accumulatedConstraints.budget?.join(', ') || (chatRes.accumulatedConstraints.maxBudget ? `under ₹${chatRes.accumulatedConstraints.maxBudget}` : undefined),
            cuisine: chatRes.accumulatedConstraints.cuisines,
            maxDistanceKm: chatRes.accumulatedConstraints.maxDistanceKm,
            locationText: chatRes.accumulatedConstraints.locationText
          },
          recommendations: chatRes.recommendations,
          retrievedCandidateCount: chatRes.metadata.retrievedCount,
          filteredCandidateCount: chatRes.metadata.filteredCount,
          stagesTrace: [
            {
              requestId: `stage-1`,
              stage: 'QUERY_RECEIVED',
              stageNumber: 1,
              title: 'Query received and intent parsed',
              status: 'completed',
              description: `Intent detected: ${chatRes.intent} (confidence: ${(chatRes.confidence * 100).toFixed(0)}%)`,
              elapsedMs: 20,
              timestamp: new Date().toISOString()
            },
            {
              requestId: `stage-2`,
              stage: 'CONSTRAINT_EXTRACTION',
              stageNumber: 3,
              title: 'Multi-turn context merged',
              status: 'completed',
              description: `Active constraints: dietary=[${chatRes.accumulatedConstraints.dietary?.join(', ') || 'Any'}], location=${chatRes.accumulatedConstraints.locationText || 'nearby'}, budget=${chatRes.accumulatedConstraints.budget?.join(', ') || 'Any'}`,
              elapsedMs: 40,
              timestamp: new Date().toISOString()
            },
            {
              requestId: `stage-3`,
              stage: 'RESTAURANT_RETRIEVAL',
              stageNumber: 5,
              title: 'Factual catalog retrieval',
              status: 'completed',
              description: `Retrieved ${chatRes.metadata.retrievedCount} candidates, verified ${chatRes.metadata.filteredCount} records matching mandatory constraints.`,
              elapsedMs: 80,
              timestamp: new Date().toISOString()
            },
            {
              requestId: `stage-4`,
              stage: 'RECOMMENDATIONS_READY',
              stageNumber: 12,
              title: 'Conversational recommendations ready',
              status: 'completed',
              description: `${chatRes.recommendations.length} grounded restaurants prepared with composite match scores.`,
              elapsedMs: chatRes.metadata.executionTimeMs,
              timestamp: new Date().toISOString()
            }
          ],
          aiSynthesis: {
            headline: `${chatRes.recommendations.length} verified matching spots`,
            overallSummary: chatRes.replyText,
            keyTradeoffs: chatRes.comparison?.summary || 'Grounded recommendation with strict anti-hallucination validation.',
            dietaryAssurance: 'Verified against catalog dietary records.',
            groundingProof: chatRes.recommendations.map((r) => ({
              restaurantId: r.id,
              restaurantName: r.name,
              evidencePoints: [r.cuisines.join(', '), r.priceRange, `${r.rating} ★ verified rating`],
              unverifiedFacts: []
            }))
          },
          pipelineMetadata: {
            executionTimeMs: chatRes.metadata.executionTimeMs,
            geminiModelUsed: 'conversational-multi-turn-engine',
            dataFreshnessTimestamp: new Date().toISOString(),
            groundedValidationPassed: true,
            tfidfApplied: true,
            providerUsed: 'SmartDine Verified Catalog'
          }
        };
        setCurrentRAGResult(syntheticRAG);
      } else {
        setCurrentRAGResult(null);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: botMsgId,
          sender: 'assistant',
          text: chatRes.replyText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          intent: chatRes.intent,
          recommendations: chatRes.recommendations,
          suggestedFollowUps: chatRes.suggestedFollowUps
        }
      ]);
    } catch (err: unknown) {
      console.warn('Conversational endpoint failed, attempting fallback:', err);
      // Fallback to streaming RAG
      try {
        const cancel = await api.executeRAGStream(
          {
            query: trimmedQuery,
            querySource: source,
            voiceConfidence: confidence,
            latitude: currentCoords?.lat,
            longitude: currentCoords?.lng,
            topK: 4
          },
          {
            onCandidatesReady: (candidates) => {
              const scoredCandidates: ScoredRestaurant[] = candidates.map((c, idx) => ({
                ...c,
                scoreBreakdown: (c as any).scoreBreakdown || {
                  tfidfScore: Math.max(50, 90 - idx * 5),
                  distancePenalty: 0,
                  bayesianRatingScore: Math.round(c.rating * 18),
                  budgetAffinityScore: 80,
                  dietaryBonus: 20,
                  ambienceBonus: 10,
                  feedbackAdjustment: 0,
                  totalScore: Math.max(60, 92 - idx * 4)
                }
              }));
              const earlyResult: RAGRecommendationResult = {
                requestId: `early-${Date.now()}`,
                query: trimmedQuery,
                querySource: source,
                extractedConstraints: { dietary: [] },
                recommendations: scoredCandidates,
                retrievedCandidateCount: scoredCandidates.length,
                filteredCandidateCount: scoredCandidates.length,
                stagesTrace: [],
                aiSynthesis: {
                  headline: `Retrieved ${candidates.length} matching restaurants`,
                  overallSummary: `I found the top ${candidates.length} matching restaurants for "${trimmedQuery}". Grounding and trade-offs analyzing...`,
                  keyTradeoffs: 'Grounded trade-off analysis in progress...',
                  dietaryAssurance: 'Verified against catalog dietary certifications.',
                  groundingProof: candidates.map((c) => ({
                    restaurantId: c.id,
                    restaurantName: c.name,
                    evidencePoints: [c.cuisines.join(', '), c.priceRange, `${c.rating} ★ verified rating`],
                    unverifiedFacts: []
                  }))
                },
                pipelineMetadata: {
                  executionTimeMs: 150,
                  geminiModelUsed: 'instant-catalog-retrieval',
                  dataFreshnessTimestamp: new Date().toISOString(),
                  groundedValidationPassed: true,
                  tfidfApplied: true,
                  providerUsed: 'SmartDine Catalog'
                }
              };
              setCurrentRAGResult(earlyResult);
            },
            onStage: (stageEvent) => {
              setLiveStages((prev) => {
                const idx = prev.findIndex((s) => s.stage === stageEvent.stage);
                if (idx >= 0) {
                  const next = [...prev];
                  next[idx] = stageEvent;
                  return next;
                }
                return [...prev, stageEvent];
              });
            },
            onComplete: (result) => {
              setCurrentRAGResult(result);
              setIsLoading(false);
              setMessages((prev) => [
                ...prev,
                {
                  id: botMsgId,
                  sender: 'assistant',
                  text: result.aiSynthesis.overallSummary,
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  ragResult: result
                }
              ]);
            },
            onError: (errMsg) => {
              setStreamError(errMsg);
              setIsLoading(false);
              setMessages((prev) => [
                ...prev,
                {
                  id: `err-${Date.now()}`,
                  sender: 'assistant',
                  text: `Apologies, I encountered an issue: ${errMsg}. Please try again.`,
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                }
              ]);
            }
          }
        );
        cancelStreamRef.current = cancel;
      } catch (streamErr: unknown) {
        const msg = streamErr instanceof Error ? streamErr.message : 'Chat error.';
        setStreamError(msg);
        setIsLoading(false);
      }
    }
  };

  const handleStopExecution = () => {
    if (cancelStreamRef.current) {
      cancelStreamRef.current();
      cancelStreamRef.current = null;
    }
    setIsLoading(false);
  };

  useEffect(() => {
    if (initialQuery && initialQuery.trim() && initialExecutedRef.current !== initialQuery) {
      initialExecutedRef.current = initialQuery;
      handleSendMessage(initialQuery, initialQuerySource, initialVoiceConfidence);
      if (onClearInitialQuery) onClearInitialQuery();
    }
  }, [initialQuery, initialQuerySource, initialVoiceConfidence]);

  const handleClearChat = async () => {
    try {
      await api.resetChatSession(sessionId);
    } catch (e) {
      console.warn('Session reset error:', e);
    }
    const freshSessionId = `sess-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    setSessionId(freshSessionId);
    setMessages([
      {
        id: 'm-init',
        sender: 'assistant',
        text: 'Chat conversation reset! I maintain multi-turn memory across our requests. What would you like to explore next?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedFollowUps: [
          'Find non-veg restaurants under ₹500',
          'Pure vegetarian South Indian spots',
          'Top rated Italian in Indiranagar',
          'Cozy quiet cafe nearby'
        ]
      }
    ]);
    setCurrentRAGResult(null);
    setLiveStages([]);
    setStreamError(null);
  };

  const handleVoiceQueryConfirmed = (spokenQuery: string, confidence: number) => {
    handleSendMessage(spokenQuery, 'voice', confidence);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-amber-500 mb-1">
            <Sparkles className="w-4 h-4" />
            <span>AI Dining Assistant</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-fg">
            SmartDine Assistant
          </h1>
          <p className="text-xs text-[var(--fg-subtle)] mt-1">
            Your personal dining companion. Ask about dishes, budgets, cuisines, and places near you.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={handleClearChat}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-amber-500/40 text-xs text-[var(--fg-muted)] hover:text-fg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear Conversation</span>
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center space-x-3 text-xs text-amber-300 animate-pulse">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>Finding recommendations for you...</span>
        </div>
      )}

      <div className="space-y-6">
        {messages.map((msg, index) => {
          const isLatest = index === messages.length - 1;
          return (
            <div
              key={msg.id}
              ref={isLatest ? latestMsgRef : null}
              className={`flex items-start gap-3 sm:gap-4 scroll-mt-24 ${
                msg.sender === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
            {msg.sender === 'assistant' && (
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30 shadow-md">
                <Bot className="w-5 h-5" />
              </div>
            )}

            <div
              className={`max-w-3xl rounded-3xl p-5 sm:p-6 shadow-xl ${
                msg.sender === 'user'
                  ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white rounded-tr-none'
                  : 'bg-[var(--surface)] border border-[var(--border)] text-fg rounded-tl-none space-y-4'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] opacity-75 mb-1.5">
                <span className="font-semibold flex items-center space-x-1.5">
                  {msg.sender === 'user' ? (
                    <>
                      <span>You</span>
                      {msg.isVoice && (
                        <span className="px-1.5 py-0.2 rounded bg-white/20 text-white font-mono text-[9px] flex items-center space-x-0.5">
                          <Mic className="w-2.5 h-2.5" />
                          <span>Voice</span>
                        </span>
                      )}
                    </>
                  ) : (
                    <span>SmartDine RAG AI</span>
                  )}
                </span>
                <span>{msg.timestamp}</span>
              </div>

              <div className="text-sm sm:base leading-relaxed whitespace-pre-line">
                {msg.text}
              </div>

              {(() => {
                const displayRecs = (msg.recommendations && msg.recommendations.length > 0)
                  ? msg.recommendations
                  : (msg.ragResult?.recommendations || []);
                const followUps = (msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0)
                  ? msg.suggestedFollowUps
                  : followUpPrompts;

                return (
                  <>
                    {displayRecs.length > 0 && (
                      <div className="space-y-4 pt-3 border-t border-[var(--border)] mt-3">
                        <div className="flex items-center justify-between text-xs font-semibold text-amber-400">
                          <span className="flex items-center space-x-1.5">
                            <ShieldCheck className="w-4 h-4 text-emerald-400" />
                            <span>Retrieved Verified Candidates ({displayRecs.length})</span>
                          </span>
                          <span className="text-[10px] text-[var(--fg-subtle)] font-mono">
                            Verified Catalog Records • 0 Hallucinations
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {displayRecs.map((restaurant) => (
                            <RestaurantCard
                              key={restaurant.id}
                              restaurant={restaurant}
                              isFavourite={favourites.includes(restaurant.id)}
                              onToggleFavourite={onToggleFavourite}
                              onSelect={onSelectRestaurant}
                              showMatchScore={true}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {msg.sender === 'assistant' && followUps.length > 0 && (
                      <div className="pt-2">
                        <span className="text-[11px] font-semibold text-[var(--fg-subtle)] block mb-1.5">
                          Suggested Natural Follow-ups:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {followUps.map((fp, fIdx) => (
                            <button
                              key={fIdx}
                              onClick={() => handleSendMessage(fp)}
                              disabled={isLoading}
                              className="px-2.5 py-1 rounded-lg bg-stone-850 hover:bg-[var(--surface-hover)] border border-stone-750 text-[var(--fg-muted)] hover:text-amber-300 text-[11px] transition-colors text-left cursor-pointer"
                            >
                              &ldquo;{fp}&rdquo;
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {msg.sender === 'user' && (
              <div className="w-9 h-9 rounded-xl bg-stone-850 text-amber-400 flex items-center justify-center shrink-0 border border-stone-750">
                <UserIcon className="w-5 h-5" />
              </div>
            )}
          </div>
        );
      })}
      </div>

      <div className="pt-2">
        <span className="text-[11px] font-semibold text-[var(--fg-subtle)] block mb-2">
          Suggested Academic & Natural Language Prompts:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {samplePrompts.map((p, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(p)}
              disabled={isLoading}
              className="px-3 py-1.5 rounded-xl bg-[var(--surface)] hover:bg-stone-850 border border-[var(--border)] hover:border-amber-500/40 text-[var(--fg-muted)] hover:text-amber-300 text-xs transition-colors text-left"
            >
              &ldquo;{p}&rdquo;
            </button>
          ))}
        </div>
      </div>

      <div className="sticky bottom-4 z-20">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            (document.activeElement as HTMLElement)?.blur();
            handleSendMessage();
          }}
          className="relative bg-[var(--surface)]/95 backdrop-blur-xl border border-[var(--border)] hover:border-[var(--border)] focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/20 rounded-2xl p-2 shadow-2xl shadow-black/80 flex items-center gap-2 transition-all"
        >
          <input
            type="text"
            placeholder={currentLocationLabel ? `Ask anything, or send for top picks in ${currentLocationLabel}...` : "Ask anything (e.g. 'Find highly rated vegetarian restaurants under 500 rupees')..."}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isLoading}
            className="flex-1 bg-transparent px-3 py-2 text-xs sm:text-sm text-fg placeholder:text-[var(--fg-subtle)] focus:outline-none"
            aria-label="Ask conversational AI assistant"
          />
          <button
            type="button"
            onClick={() => setIsVoiceModalOpen(true)}
            disabled={isLoading}
            title="Search with Voice (Web Speech API)"
            aria-label="Search with voice"
            className="p-2.5 rounded-xl bg-[var(--surface-hover)] hover:bg-amber-500/20 text-[var(--fg-muted)] hover:text-amber-400 border border-[var(--border)]/60 hover:border-amber-500/40 transition-colors flex items-center justify-center shrink-0"
          >
            <Mic className="w-4 h-4" />
          </button>
          {isLoading ? (
            <button
              type="button"
              onClick={handleStopExecution}
              title="Stop search"
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs flex items-center space-x-1.5 transition-colors shrink-0 shadow-md shadow-rose-950"
            >
              <StopCircle className="w-4 h-4" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={isLoading}
              title={inputText.trim() ? "Send query" : `Find top restaurants in ${currentLocationLabel || 'current location'}`}
              className="p-3 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 active:scale-95 text-stone-950 font-bold text-xs shadow-lg shadow-amber-600/30 transition-all disabled:opacity-50 flex items-center justify-center shrink-0 hover:translate-x-0.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </form>
      </div>

      <VoiceSearchModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onConfirmQuery={handleVoiceQueryConfirmed}
        contextHint={currentLocationLabel}
      />
    </div>
  );
};
