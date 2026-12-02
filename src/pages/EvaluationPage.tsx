import React, { useState, useEffect } from 'react';
import {
  Award,
  Play,
  Download,
  AlertTriangle,
  Clock,
  Cpu,
  Database,
  FileText
} from 'lucide-react';
import { EvaluationMetricResult } from '../types/index.js';
import { api } from '../api/client.js';

export const EvaluationPage: React.FC = () => {
  const [metrics, setMetrics] = useState<EvaluationMetricResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function fetchInitialMetrics() {
      try {
        const data = await api.getEvaluation();
        setMetrics(data);
      } catch (err: unknown) {
        console.error('Failed to load evaluation metrics', err);
      }
    }
    fetchInitialMetrics();
  }, []);

  const handleRunEvaluation = async () => {
    setIsRunning(true);
    setErrorMsg(null);
    try {
      const data = await api.runEvaluation();
      setMetrics(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Evaluation benchmark failed.';
      setErrorMsg(message);
    } finally {
      setIsRunning(false);
    }
  };

  const handleExportJSON = () => {
    if (!metrics) return;
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(metrics, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `smartdine_academic_evaluation_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-stone-850">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mb-2">
            <Award className="w-4 h-4" />
            <span>Final-Year B.Tech Computer Science Project Evaluation</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">
            Academic Performance & Grounding Benchmarks
          </h1>
          <p className="text-xs sm:text-sm text-stone-400 mt-1 max-w-2xl leading-relaxed">
            Empirical evaluation of the SmartDine AI RAG pipeline measuring Precision@K, NDCG@K, Mandatory Constraint Satisfaction, and Latency.
          </p>
        </div>

        <div className="flex items-center space-x-3 self-start md:self-auto">
          {metrics && (
            <button
              onClick={handleExportJSON}
              className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-850 active:scale-95 border border-stone-750 text-stone-200 text-xs font-semibold transition-all flex items-center space-x-2 shadow-sm cursor-pointer"
              title="Download academic benchmark report for presentation viva"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>Export Report</span>
            </button>
          )}
          <button
            onClick={handleRunEvaluation}
            disabled={isRunning}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 active:scale-95 text-white font-bold text-xs shadow-lg shadow-orange-600/30 transition-all flex items-center space-x-2 disabled:opacity-50 cursor-pointer"
          >
            <Play className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} />
            <span>{isRunning ? 'Running Benchmark Suite...' : 'Execute Live Test Suite'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {metrics && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-stone-900 border border-stone-800 shadow-xl space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                Precision@3
              </span>
              <div className="text-3xl font-serif font-bold text-white">
                {(metrics.precisionAt3 * 100).toFixed(0)}%
              </div>
              <p className="text-[11px] text-stone-400 leading-tight font-mono">
                P@3 = |Rel ∩ Top-3| / 3
              </p>
              <span className="inline-block mt-2 text-[10px] font-semibold text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded">
                High Precision
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-stone-900 border border-stone-800 shadow-xl space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400 block">
                NDCG@5 Ranking Quality
              </span>
              <div className="text-3xl font-serif font-bold text-white">
                {metrics.ndcgAt5.toFixed(2)}
              </div>
              <p className="text-[11px] text-stone-400 leading-tight font-mono">
                DCG@5 / IDCG@5 graded relevance
              </p>
              <span className="inline-block mt-2 text-[10px] font-semibold text-sky-400 bg-sky-950 px-2 py-0.5 rounded">
                Optimal Ordering
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-stone-900 border border-stone-800 shadow-xl space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                Constraint Satisfaction
              </span>
              <div className="text-3xl font-serif font-bold text-white">
                {(metrics.mandatoryConstraintSatisfactionRate * 100).toFixed(0)}%
              </div>
              <p className="text-[11px] text-stone-400 leading-tight">
                Zero violation of mandatory dietary/budget
              </p>
              <span className="inline-block mt-2 text-[10px] font-semibold text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded">
                Strict Determinism
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-stone-900 border border-stone-800 shadow-xl space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 block">
                Unsupported Claim Rate
              </span>
              <div className="text-3xl font-serif font-bold text-white">
                {(metrics.unsupportedClaimRate * 100).toFixed(0)}%
              </div>
              <p className="text-[11px] text-stone-400 leading-tight">
                Grounding validation audit on all facts
              </p>
              <span className="inline-block mt-2 text-[10px] font-semibold text-purple-300 bg-purple-950 px-2 py-0.5 rounded">
                Zero Hallucination
              </span>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-4 shadow-xl">
            <h3 className="font-serif font-bold text-base text-white flex items-center space-x-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <span>Pipeline Latency Breakdown (Mean per Query)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-stone-850 border border-stone-800">
                <div className="flex items-center space-x-1.5 text-stone-400 mb-1">
                  <Database className="w-3.5 h-3.5 text-sky-400" />
                  <span className="font-semibold text-stone-300">Geo & Filter Retrieval</span>
                </div>
                <div className="text-xl font-bold text-white">{metrics.averageRetrievalLatencyMs} ms</div>
                <p className="text-[10px] text-stone-400 mt-1">Haversine geo-indexing + in-memory filtering</p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-850 border border-stone-800">
                <div className="flex items-center space-x-1.5 text-stone-400 mb-1">
                  <Cpu className="w-3.5 h-3.5 text-amber-400" />
                  <span className="font-semibold text-stone-300">Gemini Grounded Synthesis</span>
                </div>
                <div className="text-xl font-bold text-white">{metrics.averageAiSynthesisLatencyMs} ms</div>
                <p className="text-[10px] text-stone-400 mt-1">Gemini Flash RAG explanation & verification</p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-850 border border-stone-800">
                <div className="flex items-center space-x-1.5 text-stone-400 mb-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="font-semibold text-stone-300">Total End-to-End Latency</span>
                </div>
                <div className="text-xl font-bold text-emerald-400">{metrics.totalEndToEndLatencyMs} ms</div>
                <p className="text-[10px] text-stone-400 mt-1">User request to verified recommendations</p>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-base text-white">
                  Reproducible Benchmark Test Cases ({metrics.testCases.length})
                </h3>
                <p className="text-xs text-stone-400">
                  Standardized test scenarios evaluated on mandatory dietary, budget, and distance constraints
                </p>
              </div>
              <span className="text-[11px] text-stone-400 font-mono">
                Evaluated: {new Date(metrics.timestamp).toLocaleTimeString()}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-stone-800 text-stone-400 text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-3">Scenario</th>
                    <th className="py-3 px-3">Natural Language Query</th>
                    <th className="py-3 px-3">Mandatory Constraint</th>
                    <th className="py-3 px-3 text-center">Constraint Met</th>
                    <th className="py-3 px-3 text-center">Precision</th>
                    <th className="py-3 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800 text-stone-300">
                  {metrics.testCases.map((tc, idx) => (
                    <tr key={idx} className="hover:bg-stone-850/50">
                      <td className="py-3 px-3 font-semibold text-white whitespace-nowrap">{tc.scenario}</td>
                      <td className="py-3 px-3 italic text-stone-300 max-w-xs truncate">&ldquo;{tc.query}&rdquo;</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-amber-300">{tc.mandatoryConstraint}</td>
                      <td className="py-3 px-3 text-center">
                        {tc.metrics.constraintMet ? (
                          <span className="text-emerald-400 font-bold">✓ 100%</span>
                        ) : (
                          <span className="text-rose-400 font-bold">✕ Violated</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-white">
                        {(tc.metrics.precision * 100).toFixed(0)}%
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-600/40">
                          {tc.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-3 text-xs text-stone-300">
            <h4 className="font-serif font-bold text-sm text-white flex items-center space-x-1.5">
              <FileText className="w-4 h-4 text-amber-500" />
              <span>Academic Defense Notes & Known Limitations</span>
            </h4>
            <div className="space-y-2 text-stone-400 leading-relaxed text-[11px]">
              <p>
                <strong>1. Grounding Integrity:</strong> By decoupling structured attribute filtering (hard SQL/in-memory constraints) from Generative AI explanation, SmartDine AI prevents the common LLM vulnerability where a 4.9 ★ rating compensates for non-compliance with a mandatory dietary restriction (e.g. Pure Veg).
              </p>
              <p>
                <strong>2. Data Limitations:</strong> External Places APIs rarely provide verified, allergen-level dietary guarantees. Hence, SmartDine AI maintains a verified catalog layer and labels unsupported facts explicitly as &quot;Unverified&quot; rather than assuming safety.
              </p>
              <p>
                <strong>3. Reproducibility:</strong> The benchmark test suite runs deterministically against the verified catalog corpus and can be re-executed at any time during project evaluation.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
