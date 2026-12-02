import React, { useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Filter,
  Cpu,
  Database,
  BarChart2,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Clock,
  Mic,
  AlertTriangle,
  RotateCcw,
  Zap,
  Layers,
  Search,
  Check,
  XCircle,
  HelpCircle,
  FileText
} from 'lucide-react';
import {
  RAGRecommendationResult,
  RAGStageEvent,
  RAGStageId,
  RAGStageStatus
} from '../types/index.js';

interface RAGVisualizerProps {
  result?: RAGRecommendationResult | null;
  isLoading?: boolean;
  liveEvents?: RAGStageEvent[];
  queryText?: string;
  querySource?: 'text' | 'voice';
  error?: string | null;
  onRetry?: () => void;
}

interface StageDefinition {
  id: RAGStageId;
  stageNumber: number;
  title: string;
  shortLabel: string;
  icon: React.ElementType;
  defaultDescription: string;
}

const STAGES_DEFINITIONS: StageDefinition[] = [
  {
    id: 'QUERY_RECEIVED',
    stageNumber: 1,
    title: 'Query received',
    shortLabel: '1. Query Intake',
    icon: Search,
    defaultDescription: 'Input query received, sanitized, and initialized in execution context.'
  },
  {
    id: 'VOICE_TRANSCRIPT_CONFIRMED',
    stageNumber: 2,
    title: 'Voice transcript confirmed, when applicable',
    shortLabel: '2. Voice Confirmation',
    icon: Mic,
    defaultDescription: 'Speech recognition transcript verified and confirmed by user.'
  },
  {
    id: 'CONSTRAINT_EXTRACTION',
    stageNumber: 3,
    title: 'Natural-language constraint extraction',
    shortLabel: '3. Constraint Extraction',
    icon: Cpu,
    defaultDescription: 'Parsing dietary, budget, cuisine, radius, and occasion constraints.'
  },
  {
    id: 'LOCATION_RESOLUTION',
    stageNumber: 4,
    title: 'Location resolution',
    shortLabel: '4. Location Resolution',
    icon: Zap,
    defaultDescription: 'Resolving coordinates from GPS coordinates or geocoded query landmarks.'
  },
  {
    id: 'RESTAURANT_RETRIEVAL',
    stageNumber: 5,
    title: 'Restaurant retrieval',
    shortLabel: '5. Spatial Retrieval',
    icon: Database,
    defaultDescription: 'Spatial candidate retrieval from catalog and live Google Places index.'
  },
  {
    id: 'HARD_FILTERING',
    stageNumber: 6,
    title: 'Hard constraint filtering',
    shortLabel: '6. Hard Filtering',
    icon: Filter,
    defaultDescription: 'Deterministic enforcement of mandatory dietary bounds and distance caps.'
  },
  {
    id: 'TF_IDF_RANKING',
    stageNumber: 7,
    title: 'TF-IDF/cosine similarity and ranking',
    shortLabel: '7. TF-IDF & Scoring',
    icon: BarChart2,
    defaultDescription: 'Vectorizing menu/cuisine text and computing cosine similarity match.'
  },
  {
    id: 'PERSONALIZATION_FEEDBACK',
    stageNumber: 8,
    title: 'Personalization and review-feedback integration',
    shortLabel: '8. Reviews & Feedback',
    icon: Layers,
    defaultDescription: 'Applying Bayesian smoothed ratings and user feedback adjustments.'
  },
  {
    id: 'EVIDENCE_PREPARATION',
    stageNumber: 9,
    title: 'Evidence preparation',
    shortLabel: '9. Evidence Assembly',
    icon: FileText,
    defaultDescription: 'Assembling factual context payload with catalog truth and crowd reports.'
  },
  {
    id: 'GEMINI_SYNTHESIS',
    stageNumber: 10,
    title: 'Gemini synthesis',
    shortLabel: '10. Gemini 2.5 Flash',
    icon: Sparkles,
    defaultDescription: 'Grounded reasoning synthesis via Gemini 2.5 Flash with fallback.'
  },
  {
    id: 'VALIDATION_AUDIT',
    stageNumber: 11,
    title: 'Response and candidate-ID validation',
    shortLabel: '11. Anti-Hallucination Audit',
    icon: ShieldCheck,
    defaultDescription: 'Cross-auditing citations against retrieved candidate IDs to eliminate hallucinations.'
  },
  {
    id: 'RECOMMENDATIONS_READY',
    stageNumber: 12,
    title: 'Recommendations ready',
    shortLabel: '12. Ready & Grounded',
    icon: CheckCircle2,
    defaultDescription: 'Final recommendations assembled with transparent scores and evidence.'
  }
];

export const RAGVisualizer: React.FC<RAGVisualizerProps> = ({
  result,
  isLoading = false,
  liveEvents = [],
  queryText = '',
  querySource = 'text',
  error = null,
  onRetry
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const recordedEvents: RAGStageEvent[] = React.useMemo(() => {
    if (result?.stagesTrace && result.stagesTrace.length > 0) {
      return result.stagesTrace;
    }
    return liveEvents;
  }, [result, liveEvents]);

  const eventMap = React.useMemo(() => {
    const map = new Map<RAGStageId, RAGStageEvent>();
    for (const ev of recordedEvents) {
      map.set(ev.stage, ev);
    }
    return map;
  }, [recordedEvents]);

  const displayQuery = result?.query || queryText || 'Active Search Query';
  const displaySource = result?.querySource || querySource;

  if (!isLoading && !result && recordedEvents.length === 0 && !error) {
    return null;
  }

  const completedCount = recordedEvents.filter((e) => e.status === 'completed' || e.status === 'fallback').length;
  const skippedCount = recordedEvents.filter((e) => e.status === 'skipped').length;
  const runningEvent = recordedEvents.find((e) => e.status === 'running');
  const latestElapsedMs = recordedEvents.length > 0 ? recordedEvents[recordedEvents.length - 1].elapsedMs || 0 : 0;

  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] hover:border-amber-500/40 rounded-3xl p-5 sm:p-6 mb-8 shadow-2xl transition-all relative overflow-hidden">
      <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="flex items-start sm:items-center space-x-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
              error
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                : isLoading
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 animate-pulse'
                : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
            }`}
          >
            {error ? (
              <AlertTriangle className="w-5 h-5" />
            ) : isLoading ? (
              <Sparkles className="w-5 h-5 animate-spin" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif font-bold text-base text-white">
                SmartDine AI RAG Grounding Engine
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  error
                    ? 'bg-rose-950 text-rose-300 border-rose-600/40'
                    : isLoading
                    ? 'bg-amber-950 text-amber-300 border-amber-600/40 animate-pulse'
                    : 'bg-emerald-950 text-emerald-300 border-emerald-600/40'
                }`}
              >
                {error
                  ? 'Pipeline Error'
                  : isLoading
                  ? 'Real-Time Backend Execution'
                  : '100% Grounded Trace Verified'}
              </span>
              {displaySource === 'voice' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-950 text-purple-300 border border-purple-600/40 flex items-center space-x-1">
                  <Mic className="w-2.5 h-2.5" />
                  <span>Voice Transcribed</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--fg-subtle)] mt-0.5 flex flex-wrap items-center gap-x-2">
              <span>Query: &ldquo;{displayQuery}&rdquo;</span>
              <span>•</span>
              <span>12 Real Pipeline Stages</span>
              {latestElapsedMs > 0 && (
                <>
                  <span>•</span>
                  <span className="font-mono text-amber-400">{latestElapsedMs}ms elapsed</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 self-start sm:self-auto">
          {error && onRetry && (
            <button
              onClick={onRetry}
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center space-x-1.5 shadow-md transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry Pipeline</span>
            </button>
          )}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="px-3.5 py-1.5 rounded-xl bg-stone-850 hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-white text-xs font-medium border border-stone-750 transition-colors flex items-center space-x-1.5 shadow-sm"
          >
            <span>{isExpanded ? 'Collapse Architecture Audit' : 'Inspect All 12 Stages'}</span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-[var(--fg-subtle)] mt-4 mb-2">
        <span>Backend Pipeline Progress</span>
        <span className="font-mono text-amber-400">
          {completedCount + skippedCount} of 12 stages accounted for
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-2.5">
        {STAGES_DEFINITIONS.map((def) => {
          const ev = eventMap.get(def.id);
          const Icon = def.icon;
          let status: RAGStageStatus = 'pending';
          if (ev) {
            status = ev.status;
          } else if (isLoading && !ev) {
            status = 'pending';
          }

          let cardBorder = 'border-[var(--border)] bg-stone-850/50 text-[var(--fg-subtle)]';
          let badgeColor = 'text-[var(--fg-subtle)] bg-[var(--surface-hover)]';
          let statusLabel = 'Pending';

          if (status === 'completed') {
            cardBorder = 'border-emerald-600/40 bg-emerald-950/20 text-emerald-300';
            badgeColor = 'text-emerald-400 bg-emerald-950 border border-emerald-600/40';
            statusLabel = 'Completed';
          } else if (status === 'running') {
            cardBorder = 'border-amber-500/60 bg-amber-950/30 text-amber-200 animate-pulse';
            badgeColor = 'text-amber-400 bg-amber-950 border border-amber-500/50';
            statusLabel = 'Running...';
          } else if (status === 'skipped') {
            cardBorder = 'border-stone-750 bg-[var(--surface)]/60 text-[var(--fg-subtle)] border-dashed';
            badgeColor = 'text-[var(--fg-subtle)] bg-[var(--surface-hover)]';
            statusLabel = 'Skipped';
          } else if (status === 'fallback') {
            cardBorder = 'border-amber-500/40 bg-amber-950/20 text-amber-300';
            badgeColor = 'text-amber-300 bg-amber-950 border border-amber-600/40';
            statusLabel = 'Fallback';
          } else if (status === 'failed') {
            cardBorder = 'border-rose-500/50 bg-rose-950/30 text-rose-300';
            badgeColor = 'text-rose-400 bg-rose-950 border border-rose-600/40';
            statusLabel = 'Failed';
          }

          return (
            <div
              key={def.id}
              className={`p-3 rounded-2xl border ${cardBorder} flex flex-col justify-between transition-all duration-200 min-h-[96px]`}
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center space-x-1.5">
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider">
                      Stage {def.stageNumber}
                    </span>
                  </div>
                  {status === 'completed' && <Check className="w-3 h-3 text-emerald-400" />}
                  {status === 'running' && <Sparkles className="w-3 h-3 text-amber-400 animate-spin" />}
                  {status === 'fallback' && <AlertTriangle className="w-3 h-3 text-amber-400" />}
                  {status === 'failed' && <XCircle className="w-3 h-3 text-rose-400" />}
                </div>
                <div className="text-xs font-semibold leading-tight line-clamp-1 text-white">
                  {def.title}
                </div>
              </div>

              <div className="mt-2 pt-1.5 border-t border-white/5 flex items-center justify-between text-[10px]">
                <span className={`px-1.5 py-0.2 rounded font-medium ${badgeColor}`}>
                  {statusLabel}
                </span>
                {ev?.elapsedMs !== undefined ? (
                  <span className="font-mono text-[var(--fg-subtle)] text-[10px]">{ev.elapsedMs}ms</span>
                ) : (
                  <span className="text-stone-600 text-[10px]">--</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {isLoading && runningEvent && (
        <div className="mt-4 p-3 rounded-2xl bg-amber-950/30 border border-amber-500/40 text-amber-200 text-xs flex items-center space-x-3">
          <Sparkles className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
          <div className="flex-1">
            <span className="font-bold text-white">Stage {runningEvent.stageNumber}: {runningEvent.title}</span>
            <p className="text-[11px] text-amber-300 mt-0.5 leading-relaxed">{runningEvent.description}</p>
          </div>
          {runningEvent.elapsedMs !== undefined && (
            <span className="font-mono text-amber-400 text-xs shrink-0">{runningEvent.elapsedMs}ms</span>
          )}
        </div>
      )}

      {isExpanded && (
        <div className="mt-6 pt-5 border-t border-[var(--border)] space-y-5 animate-fade-in text-xs">
          {result?.aiSynthesis && (
            <div className="p-4 sm:p-5 rounded-2xl bg-[var(--bg-elevated)] border border-amber-500/30 text-fg space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-amber-400 font-serif font-bold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Synthesized AI Analysis: {result.aiSynthesis.headline}</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30">
                  {result.pipelineMetadata.geminiModelUsed}
                </span>
              </div>
              <p className="text-[var(--fg-muted)] text-xs leading-relaxed">
                {result.aiSynthesis.overallSummary}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-[var(--border)] text-[11px]">
                <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
                  <strong className="text-amber-300 block mb-1">Key Trade-off Comparison:</strong>
                  <p className="text-[var(--fg-subtle)]">{result.aiSynthesis.keyTradeoffs}</p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
                  <strong className="text-emerald-400 block mb-1">Dietary & Allergen Verification:</strong>
                  <p className="text-[var(--fg-subtle)]">{result.aiSynthesis.dietaryAssurance}</p>
                </div>
              </div>
            </div>
          )}

          <div>
            <h4 className="font-serif font-bold text-sm text-white mb-3 flex items-center space-x-2">
              <Layers className="w-4 h-4 text-amber-500" />
              <span>Full 12-Stage Backend Execution Trace & Metrics Audit</span>
            </h4>
            <div className="space-y-2">
              {STAGES_DEFINITIONS.map((def) => {
                const ev = eventMap.get(def.id);
                const Icon = def.icon;
                const status = ev ? ev.status : 'pending';
                return (
                  <div
                    key={def.id}
                    className="p-3 rounded-xl bg-stone-850/60 border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-start space-x-2.5">
                      <div className="w-6 h-6 rounded-lg bg-[var(--surface-hover)] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-3.5 h-3.5 text-amber-400" />
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-white text-xs">
                            {def.stageNumber}. {def.title}
                          </span>
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.2 rounded uppercase ${
                              status === 'completed'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/40'
                                : status === 'fallback'
                                ? 'bg-amber-950 text-amber-300 border border-amber-600/40'
                                : status === 'skipped'
                                ? 'bg-[var(--surface-hover)] text-[var(--fg-subtle)]'
                                : status === 'running'
                                ? 'bg-amber-950 text-amber-300 animate-pulse'
                                : 'bg-[var(--surface-hover)] text-[var(--fg-subtle)]'
                            }`}
                          >
                            {status}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--fg-subtle)] mt-0.5">
                          {ev ? ev.description : def.defaultDescription}
                        </p>
                        {ev?.metrics && Object.keys(ev.metrics).length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {Object.entries(ev.metrics).map(([k, v]) => (
                              <span
                                key={k}
                                className="font-mono text-[9px] px-1.5 py-0.2 rounded bg-[var(--surface)] border border-stone-750 text-[var(--fg-muted)]"
                              >
                                {k}: <strong className="text-amber-400">{String(v)}</strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-xs text-[var(--fg-subtle)]">
                        {ev?.elapsedMs !== undefined ? `+${ev.elapsedMs}ms` : '--'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {result?.aiSynthesis?.groundingProof && result.aiSynthesis.groundingProof.length > 0 && (
            <div className="pt-2">
              <h5 className="font-semibold text-fg mb-2 flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Verified Candidate-ID Citation Audit Log</span>
              </h5>
              <div className="space-y-2">
                {result.aiSynthesis.groundingProof.map((proof, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[var(--bg-elevated)]/80 border border-[var(--border)]">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-amber-300 text-xs">{proof.restaurantName}</span>
                      <span className="font-mono text-[10px] text-emerald-400">ID: {proof.restaurantId} (Verified)</span>
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 text-[var(--fg-muted)] text-[11px]">
                      {proof.evidencePoints.map((pt, pIdx) => (
                        <li key={pIdx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
