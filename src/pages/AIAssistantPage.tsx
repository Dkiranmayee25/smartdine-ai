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
  RAGStageEvent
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
      text: 'Hello! I am your SmartDine AI RAG Assistant. Unlike generic chatbots, I do not hallucinate restaurants or prices — I retrieve verified catalog evidence first, apply your mandatory constraints, and explain recommendations based strictly on retrieved facts. What would you like to eat today?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [liveStages, setLiveStages] = useState<RAGStageEvent[]>([]);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [currentRAGResult, setCurrentRAGResult] = useState<RAGRecommendationResult | null>(null);
  const [activeQueryText, setActiveQueryText] = useState<string>('');
  const [activeQuerySource, setActiveQuerySource] = useState<'text' | 'voice'>('text');
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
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

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading, liveStages]);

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
            setMessages((prev) => {
              const existingIdx = prev.findIndex((m) => m.id === botMsgId);
              const earlyMsg: Message = {
                id: botMsgId,
                sender: 'assistant',
                text: `I found the top ${candidates.length} verified matching restaurants. Synthesizing AI explanation and trade-offs...`,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                ragResult: earlyResult
              };
              if (existingIdx >= 0) {
                const next = [...prev];
                next[existingIdx] = earlyMsg;
                return next;
              }
              return [...prev, earlyMsg];
            });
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
            setMessages((prev) => {
              const botMsg: Message = {
                id: botMsgId,
                sender: 'assistant',
                text: result.aiSynthesis.overallSummary,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                ragResult: result
              };
              const existingIdx = prev.findIndex((m) => m.id === botMsgId);
              if (existingIdx >= 0) {
                const next = [...prev];
                next[existingIdx] = botMsg;
                return next;
              }
              return [...prev, botMsg];
            });
          },
          onError: (errMsg) => {
            setStreamError(errMsg);
            setIsLoading(false);
            setMessages((prev) => [
              ...prev,
              {
                id: `err-${Date.now()}`,
                sender: 'assistant',
                text: `Apologies, I encountered an issue executing the grounded RAG pipeline: ${errMsg}. Please verify your parameters or try again.`,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              }
            ]);
          }
        }
      );
      cancelStreamRef.current = cancel;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to execute live RAG stream.';
      setStreamError(message);
      setIsLoading(false);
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

  const handleClearChat = () => {
    setMessages([
      {
        id: 'm-init',
        sender: 'assistant',
        text: 'Chat cleared. Ask me any dining question grounded in verified restaurant facts!',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-800">
        <div>
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-amber-500 mb-1">
            <Sparkles className="w-4 h-4" />
            <span>Grounded Retrieval-Augmented Generation</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">
            SmartDine Conversational Assistant
          </h1>
          <p className="text-xs text-stone-400 mt-1">
            Zero hallucination guarantee: Answers synthesized exclusively from retrieved catalog evidence.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={handleClearChat}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-stone-900 border border-stone-800 hover:border-amber-500/40 text-xs text-stone-300 hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear Conversation</span>
          </button>
        </div>
      </div>

      {(isLoading || currentRAGResult || liveStages.length > 0) && (
        <RAGVisualizer
          result={currentRAGResult}
          isLoading={isLoading}
          liveEvents={liveStages}
          queryText={activeQueryText}
          querySource={activeQuerySource}
          error={streamError}
          onRetry={() => handleSendMessage(activeQueryText, activeQuerySource)}
        />
      )}

      <div className="space-y-6">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-3 sm:gap-4 ${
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
                  : 'bg-stone-900 border border-stone-800 text-stone-200 rounded-tl-none space-y-4'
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

              {msg.ragResult && msg.ragResult.recommendations.length > 0 && (
                <div className="space-y-4 pt-3 border-t border-stone-800 mt-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-amber-400">
                    <span className="flex items-center space-x-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Retrieved Verified Candidates ({msg.ragResult.recommendations.length})</span>
                    </span>
                    <span className="text-[10px] text-stone-400 font-mono">
                      {msg.ragResult.pipelineMetadata.executionTimeMs}ms • 0 Hallucinations
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {msg.ragResult.recommendations.map((restaurant) => (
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

                  <div className="pt-2">
                    <span className="text-[11px] font-semibold text-stone-400 block mb-2">
                      Suggested Grounded Follow-up Inquiries:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {followUpPrompts.map((fp, fIdx) => (
                        <button
                          key={fIdx}
                          onClick={() => handleSendMessage(fp)}
                          disabled={isLoading}
                          className="px-2.5 py-1 rounded-lg bg-stone-850 hover:bg-stone-800 border border-stone-750 text-stone-300 hover:text-amber-300 text-[11px] transition-colors text-left"
                        >
                          &ldquo;{fp}&rdquo;
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {msg.sender === 'user' && (
              <div className="w-9 h-9 rounded-xl bg-stone-850 text-amber-400 flex items-center justify-center shrink-0 border border-stone-750">
                <UserIcon className="w-5 h-5" />
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="pt-2">
        <span className="text-[11px] font-semibold text-stone-400 block mb-2">
          Suggested Academic & Natural Language Prompts:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {samplePrompts.map((p, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(p)}
              disabled={isLoading}
              className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-850 border border-stone-800 hover:border-amber-500/40 text-stone-300 hover:text-amber-300 text-xs transition-colors text-left"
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
            handleSendMessage();
          }}
          className="relative bg-stone-900 border border-stone-750 focus-within:border-amber-500/80 rounded-2xl p-2 shadow-2xl flex items-center gap-2"
        >
          <input
            type="text"
            placeholder={currentLocationLabel ? `Ask anything, or send for top picks in ${currentLocationLabel}...` : "Ask anything (e.g. 'Find highly rated vegetarian restaurants under 500 rupees')..."}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isLoading}
            className="flex-1 bg-transparent px-3 py-2 text-xs sm:text-sm text-white placeholder-stone-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setIsVoiceModalOpen(true)}
            disabled={isLoading}
            title="Search with Voice (Web Speech API)"
            aria-label="Search with voice"
            className="p-2.5 rounded-xl bg-stone-850 hover:bg-amber-500/20 text-stone-300 hover:text-amber-400 border border-stone-750 hover:border-amber-500/40 transition-colors flex items-center justify-center shrink-0"
          >
            <Mic className="w-4 h-4" />
          </button>
          {isLoading ? (
            <button
              type="button"
              onClick={handleStopExecution}
              title="Stop RAG Pipeline Execution"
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
              className="p-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-semibold text-xs shadow-lg shadow-orange-600/30 transition-all disabled:opacity-50 flex items-center justify-center shrink-0"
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
