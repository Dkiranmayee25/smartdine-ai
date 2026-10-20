import React from 'react';
import { Sparkles, Award, ShieldCheck, Database, Cpu, MapPin } from 'lucide-react';

interface FooterProps {
  onSelectTab: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onSelectTab }) => {
  return (
    <footer className="bg-stone-950 text-stone-400 border-t border-stone-800 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-amber-600 flex items-center justify-center text-white">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="font-serif font-bold text-lg text-white">SmartDine AI</span>
            </div>
            <p className="text-stone-400 text-xs leading-relaxed">
              A Real-Time, Location-Aware and Personalized Restaurant Recommendation Platform Using Generative AI and Retrieval-Augmented Generation.
            </p>
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded bg-stone-900 border border-stone-800 text-[11px] text-amber-400">
              <Award className="w-3.5 h-3.5 text-amber-500" />
              <span>Final-Year B.Tech Computer Science Project</span>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-stone-200 uppercase tracking-wider text-[11px] mb-3">Discovery & AI</h4>
            <ul className="space-y-2">
              <li>
                <button onClick={() => onSelectTab('discovery')} className="hover:text-amber-400 transition-colors">
                  Restaurant Catalog
                </button>
              </li>
              <li>
                <button onClick={() => onSelectTab('ai-assistant')} className="hover:text-amber-400 transition-colors">
                  AI RAG Conversational Assistant
                </button>
              </li>
              <li>
                <button onClick={() => onSelectTab('compare')} className="hover:text-amber-400 transition-colors">
                  Multi-Restaurant Comparison
                </button>
              </li>
              <li>
                <button onClick={() => onSelectTab('preferences')} className="hover:text-amber-400 transition-colors">
                  Dietary & Ambience Preferences
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-stone-200 uppercase tracking-wider text-[11px] mb-3">Engineering Pillars</h4>
            <ul className="space-y-2 text-stone-400">
              <li className="flex items-center space-x-2">
                <Database className="w-3.5 h-3.5 text-stone-500" />
                <span>Deterministic Hard Filtering</span>
              </li>
              <li className="flex items-center space-x-2">
                <Cpu className="w-3.5 h-3.5 text-stone-500" />
                <span>Gemini Evidence Grounding</span>
              </li>
              <li className="flex items-center space-x-2">
                <MapPin className="w-3.5 h-3.5 text-stone-500" />
                <span>Haversine Geographic Index</span>
              </li>
              <li className="flex items-center space-x-2">
                <ShieldCheck className="w-3.5 h-3.5 text-stone-500" />
                <span>Strict Anti-Hallucination Audit</span>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-semibold text-stone-200 uppercase tracking-wider text-[11px]">Academic Evaluation</h4>
            <p className="text-stone-400 text-xs">
              Review live Precision@K, NDCG@K, constraint satisfaction rates, and latency benchmarks.
            </p>
            <button
              onClick={() => onSelectTab('evaluation')}
              className="w-full px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-850 border border-stone-700/80 hover:border-amber-500/50 text-amber-400 hover:text-amber-300 font-medium text-xs transition-colors flex items-center justify-center space-x-2 shadow-sm"
            >
              <Award className="w-4 h-4 text-amber-500" />
              <span>Launch Evaluation Dashboard</span>
            </button>
          </div>
        </div>

        <div className="border-t border-stone-850 mt-10 pt-6 flex flex-col sm:flex-row justify-between items-center text-[11px] text-stone-500">
          <p>© 2026 SmartDine AI — Academic Research & Demonstration Project. Grounded in live restaurant evidence.</p>
          <p className="mt-2 sm:mt-0 font-mono text-[10px]">React 19 • Express • TypeScript • Gemini 3.8 Flash • Tailwind CSS</p>
        </div>
      </div>
    </footer>
  );
};
