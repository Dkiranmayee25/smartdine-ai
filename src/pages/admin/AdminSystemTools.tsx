import React from 'react';
import { Cpu, Award, HardDrive, ShieldCheck } from 'lucide-react';
import { EvaluationPage } from '../EvaluationPage.js';

export const AdminSystemTools: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="pb-4 border-b border-stone-800">
        <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-amber-500 mb-1">
          <Award className="w-4 h-4" />
          <span>Internal Technical Administration</span>
        </div>
        <h2 className="font-serif text-2xl font-bold text-white">
          System Verification & Academic Benchmarks
        </h2>
        <p className="text-xs text-stone-400 mt-1">
          Internal diagnostics, retrieval metrics evaluation suite, and pipeline benchmark execution
        </p>
      </div>

      <div className="rounded-3xl overflow-hidden border border-stone-800 bg-stone-900/60 p-2 sm:p-6 shadow-2xl">
        <EvaluationPage />
      </div>
    </div>
  );
};
