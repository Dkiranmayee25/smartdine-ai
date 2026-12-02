import React from 'react';
import { X, Users, User, UserCheck } from 'lucide-react';
import { BudgetBasis } from '../types/index.js';
import { useLanguage } from '../context/LanguageContext.js';

export interface BudgetFilterControlProps {
  minPrice: number | null;
  maxPrice: number | null;
  basis: BudgetBasis;
  groupSize: number;
  onChange: (updates: {
    minPrice: number | null;
    maxPrice: number | null;
    basis: BudgetBasis;
    groupSize: number;
  }) => void;
  onClear: () => void;
}

export const BudgetFilterControl: React.FC<BudgetFilterControlProps> = ({
  minPrice,
  maxPrice,
  basis,
  groupSize,
  onChange,
  onClear
}) => {
  const { t, formatCurrency } = useLanguage();

  const quickPresets = [
    { label: t('budget.underAmount', { amount: formatCurrency(200) }), min: null, max: 200 },
    { label: t('budget.amountRange', { min: formatCurrency(200), max: formatCurrency(500) }), min: 200, max: 500 },
    { label: t('budget.amountRange', { min: formatCurrency(500), max: formatCurrency(1000) }), min: 500, max: 1000 },
    { label: t('budget.aboveAmount', { amount: formatCurrency(1000) }), min: 1000, max: null }
  ];

  const hasActiveBudget = minPrice !== null || maxPrice !== null;

  const getBasisLabel = (b: BudgetBasis) => {
    switch (b) {
      case 'forTwo':
        return t('budget.forTwo');
      case 'forGroup':
        return t('budget.groupOf', { count: groupSize });
      case 'perPerson':
      default:
        return t('budget.perPerson');
    }
  };

  const getActiveRangeText = () => {
    if (minPrice !== null && maxPrice !== null) {
      return `${formatCurrency(minPrice)} - ${formatCurrency(maxPrice)}`;
    }
    if (maxPrice !== null) {
      return `${t('budget.underAmount', { amount: formatCurrency(maxPrice) })}`;
    }
    if (minPrice !== null) {
      return `${t('budget.aboveAmount', { amount: formatCurrency(minPrice) })}`;
    }
    return '';
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-[var(--fg)] uppercase tracking-wider">
          {t('budget.title')}
        </label>
        {hasActiveBudget && (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] text-[var(--accent)] hover:underline font-medium transition cursor-pointer"
          >
            {t('budget.clearBudget')}
          </button>
        )}
      </div>

      {/* Basis Toggle: Per person | For two | For group */}
      <div className="grid grid-cols-3 gap-1 bg-[var(--surface-hover)] p-1 rounded-xl border border-[var(--border)] text-[11px] font-semibold">
        <button
          type="button"
          onClick={() => onChange({ minPrice, maxPrice, basis: 'perPerson', groupSize })}
          className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 transition cursor-pointer ${
            basis === 'perPerson'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs font-bold'
              : 'text-[var(--fg-muted)] hover:text-fg hover:bg-[var(--surface)]'
          }`}
        >
          <User className="w-3 h-3" />
          <span>{t('budget.perPerson')}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ minPrice, maxPrice, basis: 'forTwo', groupSize })}
          className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 transition cursor-pointer ${
            basis === 'forTwo'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs font-bold'
              : 'text-[var(--fg-muted)] hover:text-fg hover:bg-[var(--surface)]'
          }`}
        >
          <UserCheck className="w-3 h-3" />
          <span>{t('budget.forTwo')}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ minPrice, maxPrice, basis: 'forGroup', groupSize })}
          className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 transition cursor-pointer ${
            basis === 'forGroup'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs font-bold'
              : 'text-[var(--fg-muted)] hover:text-fg hover:bg-[var(--surface)]'
          }`}
        >
          <Users className="w-3 h-3" />
          <span>{t('budget.forGroup')}</span>
        </button>
      </div>

      {/* Group Size input if For Group */}
      {basis === 'forGroup' && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs">
          <span className="text-[var(--fg-muted)] font-medium">{t('budget.groupSize')}:</span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={groupSize <= 2}
              onClick={() => onChange({ minPrice, maxPrice, basis, groupSize: Math.max(2, groupSize - 1) })}
              className="w-6 h-6 rounded-md bg-[var(--surface-hover)] hover:bg-[var(--border)] disabled:opacity-30 text-[var(--fg)] font-bold flex items-center justify-center cursor-pointer"
            >
              -
            </button>
            <span className="font-mono font-bold text-[var(--accent)] w-6 text-center">{groupSize}</span>
            <button
              type="button"
              disabled={groupSize >= 50}
              onClick={() => onChange({ minPrice, maxPrice, basis, groupSize: Math.min(50, groupSize + 1) })}
              className="w-6 h-6 rounded-md bg-[var(--surface-hover)] hover:bg-[var(--border)] disabled:opacity-30 text-[var(--fg)] font-bold flex items-center justify-center cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      )}

      {/* Quick Chips */}
      <div className="grid grid-cols-2 gap-1.5">
        {quickPresets.map((preset, idx) => {
          const isSelected = minPrice === preset.min && maxPrice === preset.max;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onChange({ minPrice: preset.min, maxPrice: preset.max, basis, groupSize })}
              className={`p-2 rounded-xl text-center text-xs font-semibold transition border cursor-pointer ${
                isSelected
                  ? 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/50 shadow-xs'
                  : 'bg-[var(--surface-hover)] border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--border-subtle)] hover:text-fg'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Dual Slider / Input Controls */}
      <div className="pt-1 space-y-2">
        <div className="flex items-center justify-between text-xs text-[var(--fg-subtle)]">
          <span>Min: <span className="text-[var(--fg)] font-semibold">{minPrice !== null ? formatCurrency(minPrice) : formatCurrency(0)}</span></span>
          <span>Max: <span className="text-[var(--fg)] font-semibold">{maxPrice !== null ? formatCurrency(maxPrice) : 'Any'}</span></span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">Min (₹)</label>
            <input
              type="number"
              min="0"
              max="10000"
              step="50"
              value={minPrice ?? ''}
              placeholder="0"
              onChange={(e) => {
                const val = e.target.value === '' ? null : Math.max(0, parseInt(e.target.value, 10));
                onChange({ minPrice: val, maxPrice, basis, groupSize });
              }}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">Max (₹)</label>
            <input
              type="number"
              min="0"
              max="20000"
              step="50"
              value={maxPrice ?? ''}
              placeholder="No limit"
              onChange={(e) => {
                const val = e.target.value === '' ? null : Math.max(0, parseInt(e.target.value, 10));
                onChange({ minPrice, maxPrice: val, basis, groupSize });
              }}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>
      </div>

      {/* Active Removable Chip */}
      {hasActiveBudget && (
        <div className="pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent)]/15 border border-[var(--accent)]/30 text-[var(--accent)] text-xs font-medium">
            <span>
              {t('budget.activeBudgetChip', {
                range: getActiveRangeText(),
                basis: getBasisLabel(basis)
              })}
            </span>
            <button
              type="button"
              onClick={onClear}
              aria-label="Remove budget filter"
              className="p-0.5 hover:bg-[var(--accent)]/20 rounded-full transition text-[var(--accent)] hover:opacity-80"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
