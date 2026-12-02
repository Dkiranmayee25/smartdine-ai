import React, { useState, useMemo } from 'react';
import {
  X,
  Users,
  User,
  Plus,
  Trash2,
  Percent,
  Receipt,
  Share2,
  Copy,
  ExternalLink,
  Check,
  QrCode,
  DollarSign,
  AlertCircle,
  HelpCircle,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import {
  Restaurant,
  SplitMode,
  SplitPerson,
  SplitItem,
  SplitBillConfig,
  SplitBillResult
} from '../types/index.js';
import { calculateSplitBill, generateUpiDeepLink } from '../utils/splitBillCalculator.js';
import { useLanguage } from '../context/LanguageContext.js';
import { api } from '../api/client.js';

interface SplitBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurant?: Restaurant;
  initialPartySize?: number;
  initialMembers?: Array<{ id: string; name: string }>;
}

export const SplitBillModal: React.FC<SplitBillModalProps> = ({
  isOpen,
  onClose,
  restaurant,
  initialPartySize = 2,
  initialMembers
}) => {
  const { t, formatCurrency } = useLanguage();

  // Initial people list
  const initialPeople: SplitPerson[] = useMemo(() => {
    if (initialMembers && initialMembers.length > 0) {
      return initialMembers.map((m, idx) => ({
        id: m.id || `p_${idx + 1}`,
        name: m.name || `Friend ${idx + 1}`,
        multiplier: 1.0,
        skipsAlcohol: false,
        paidAmount: idx === 0 ? 0 : 0
      }));
    }
    const count = Math.max(1, Math.min(50, initialPartySize));
    return Array.from({ length: count }, (_, idx) => ({
      id: `p_${idx + 1}`,
      name: idx === 0 ? 'You' : `Friend ${idx + 1}`,
      multiplier: 1.0,
      skipsAlcohol: false,
      paidAmount: 0
    }));
  }, [initialMembers, initialPartySize]);

  const [people, setPeople] = useState<SplitPerson[]>(initialPeople);
  const [mode, setMode] = useState<SplitMode>('equal');

  // Subtotal prefill from costPerPerson * partySize
  const defaultSubtotal = useMemo(() => {
    if (restaurant?.costPerPerson) {
      return restaurant.costPerPerson * Math.max(1, initialPartySize);
    }
    if (restaurant?.approxCostForTwo) {
      return Math.round((restaurant.approxCostForTwo / 2) * Math.max(1, initialPartySize));
    }
    return 800;
  }, [restaurant, initialPartySize]);

  const [subtotal, setSubtotal] = useState<number>(defaultSubtotal);
  const [items, setItems] = useState<SplitItem[]>([]);
  const [useItems, setUseItems] = useState<boolean>(false);

  // Billing additions
  const [taxRate, setTaxRate] = useState<number>(5.0); // 5% GST
  const [serviceChargeRate, setServiceChargeRate] = useState<number>(0.0);
  const [tipAmount, setTipAmount] = useState<number>(0);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [discountAmount, setDiscountAmount] = useState<number>(0);

  // Sharing states
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [activeQrShare, setActiveQrShare] = useState<{ personName: string; upiLink: string; amount: number } | null>(null);

  // Live calculation
  const config: SplitBillConfig = useMemo(() => {
    return {
      restaurantId: restaurant?.id,
      restaurantName: restaurant?.name || 'SmartDine',
      people,
      mode,
      items: useItems ? items : undefined,
      subtotal: useItems ? undefined : subtotal,
      taxRate,
      serviceChargeRate,
      tipAmount,
      discountPercent: discountPercent > 0 ? discountPercent : undefined,
      discountAmount: discountPercent === 0 && discountAmount > 0 ? discountAmount : undefined
    };
  }, [restaurant, people, mode, useItems, items, subtotal, taxRate, serviceChargeRate, tipAmount, discountPercent, discountAmount]);

  const result: SplitBillResult = useMemo(() => {
    try {
      return calculateSplitBill(config);
    } catch {
      return {
        subtotal: 0,
        subtotalPaise: 0,
        discount: 0,
        discountPaise: 0,
        taxableSubtotal: 0,
        taxableSubtotalPaise: 0,
        tax: 0,
        taxPaise: 0,
        serviceCharge: 0,
        serviceChargePaise: 0,
        tip: 0,
        tipPaise: 0,
        grandTotal: 0,
        grandTotalPaise: 0,
        shares: [],
        transfers: [],
        roundingAdjustmentPaise: 0
      };
    }
  }, [config]);

  if (!isOpen) return null;

  // Person management
  const addPerson = () => {
    if (people.length >= 50) return;
    const nextIdx = people.length + 1;
    setPeople([
      ...people,
      {
        id: `p_${Date.now()}_${nextIdx}`,
        name: `Friend ${nextIdx}`,
        multiplier: 1.0,
        skipsAlcohol: false,
        paidAmount: 0
      }
    ]);
  };

  const removePerson = (id: string) => {
    if (people.length <= 1) return;
    setPeople(people.filter((p) => p.id !== id));
  };

  const updatePerson = (id: string, updates: Partial<SplitPerson>) => {
    setPeople(people.map((p) => (p.id === id ? { ...p, ...updates } : p)));
  };

  // Item management
  const addItem = () => {
    setItems([
      ...items,
      {
        id: `item_${Date.now()}`,
        name: `Dish ${items.length + 1}`,
        price: 250,
        quantity: 1,
        isAlcohol: false,
        assignedTo: ['all']
      }
    ]);
  };

  const updateItem = (id: string, updates: Partial<SplitItem>) => {
    setItems(items.map((i) => (i.id === id ? { ...i, ...updates } : i)));
  };

  const removeItem = (id: string) => {
    setItems(items.filter((i) => i.id !== id));
  };

  // Share handlers
  const handleCopyBreakdown = () => {
    const lines: string[] = [];
    lines.push(`🍽️ SmartDine Bill Split: ${restaurant?.name || 'Dining'}`);
    lines.push(`Total: ₹${result.grandTotal.toFixed(2)} (${people.length} people)`);
    if (result.discount > 0) lines.push(`Discount: -₹${result.discount.toFixed(2)}`);
    lines.push(`Taxes & GST: ₹${result.tax.toFixed(2)}`);
    if (result.serviceCharge > 0) lines.push(`Service Charge: ₹${result.serviceCharge.toFixed(2)}`);
    if (result.tip > 0) lines.push(`Tip: ₹${result.tip.toFixed(2)}`);
    lines.push('');
    lines.push("👥 Each Person's Share:");
    for (const s of result.shares) {
      lines.push(`• ${s.personName}: ₹${s.totalShare.toFixed(2)}`);
    }
    if (result.transfers.length > 0) {
      lines.push('');
      lines.push('🤝 Settle-Up Transfers:');
      for (const t of result.transfers) {
        lines.push(`• ${t.fromName} pays ${t.toName}: ₹${t.amount.toFixed(2)}`);
      }
    }
    if (shareUrl) {
      lines.push('');
      lines.push(`View detailed breakdown online: ${shareUrl}`);
    }
    lines.push('');
    lines.push('Calculated with SmartDine AI');

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2500);
  };

  const handleShareWhatsApp = () => {
    const lines: string[] = [];
    lines.push(`*🍽️ SmartDine Bill Split: ${restaurant?.name || 'Dining'}*`);
    lines.push(`*Grand Total:* ₹${result.grandTotal.toFixed(2)} (${people.length} diners)`);
    lines.push('');
    lines.push('*👥 Per-Person Share:*');
    for (const s of result.shares) {
      lines.push(`• *${s.personName}:* ₹${s.totalShare.toFixed(2)}`);
    }
    if (result.transfers.length > 0) {
      lines.push('');
      lines.push('*🤝 Settle-Up Transfers:*');
      for (const t of result.transfers) {
        lines.push(`• ${t.fromName} pays ${t.toName}: ₹${t.amount.toFixed(2)}`);
      }
    }
    const text = encodeURIComponent(lines.join('\n'));
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleCreateShareLink = async () => {
    setShareLoading(true);
    try {
      const record = await api.shareSplitBill(config);
      const url = `${window.location.origin}/split/${record.token}`;
      setShareUrl(url);
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to create share link.');
    } finally {
      setShareLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-[var(--surface)] border border-[var(--border)] rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-[var(--border)]/90 flex items-center justify-between bg-[var(--bg-elevated)] shrink-0">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500/20 via-teal-500/15 to-amber-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/30 shadow-inner">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-serif font-bold text-fg flex items-center gap-2 flex-wrap">
                <span>{t('splitBill.title')}</span>
                {restaurant && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 font-sans font-medium">
                    {restaurant.name}
                  </span>
                )}
              </h2>
              <p className="text-xs text-[var(--fg-subtle)] font-light mt-0.5">{t('splitBill.subtitle')}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close split bill modal"
            className="p-2 text-[var(--fg-subtle)] hover:text-fg rounded-xl hover:bg-[var(--surface-hover)] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Disclaimer Banner */}
        <div className="px-4 sm:px-6 py-2 bg-emerald-500/10 border-b border-emerald-500/20 flex items-center space-x-2 text-[11px] text-emerald-300 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
          <span>{t('splitBill.disclaimer')}</span>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto flex-1 text-xs">
          {/* Split Mode Selector */}
          <div>
            <label className="text-xs font-bold text-fg uppercase tracking-wider block mb-2">
              {t('splitBill.splitMode')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-[var(--bg-elevated)] p-1.5 rounded-2xl border border-[var(--border)] font-semibold text-[11px]">
              {(
                [
                  { id: 'equal', label: t('splitBill.splitEqual') },
                  { id: 'by_items', label: t('splitBill.splitItems') },
                  { id: 'custom', label: t('splitBill.splitCustom') },
                  { id: 'treat', label: t('splitBill.splitTreat') },
                  { id: 'host_pays_remainder', label: t('splitBill.splitHost') }
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMode(m.id);
                    if (m.id === 'by_items') setUseItems(true);
                  }}
                  className={`py-2 px-2.5 rounded-xl transition cursor-pointer text-center ${
                    mode === m.id
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-stone-950 font-bold shadow-md shadow-emerald-500/20'
                      : 'text-[var(--fg-subtle)] hover:text-fg hover:bg-[var(--surface)]/80'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Subtotal or Menu Items */}
          <div className="space-y-3 bg-[var(--bg-elevated)]/70 p-4 rounded-2xl border border-[var(--border)]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-fg text-sm">{t('splitBill.subtotal')}</span>
              <div className="flex items-center space-x-2 text-xs">
                <button
                  type="button"
                  onClick={() => setUseItems(false)}
                  className={`px-2.5 py-1 rounded-lg border transition ${
                    !useItems
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 font-bold'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-subtle)]'
                  }`}
                >
                  Direct Total
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUseItems(true);
                    if (items.length === 0) addItem();
                  }}
                  className={`px-2.5 py-1 rounded-lg border transition ${
                    useItems
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 font-bold'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-subtle)]'
                  }`}
                >
                  Itemized Dishes ({items.length})
                </button>
              </div>
            </div>

            {!useItems ? (
              <div className="flex items-center space-x-3">
                <span className="text-[var(--fg-subtle)] font-serif text-lg">₹</span>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={subtotal}
                  onChange={(e) => setSubtotal(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="flex-1 py-2 px-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-sm font-bold text-fg focus:outline-none focus:border-amber-500 font-mono"
                  placeholder="800"
                />
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--surface)]/90 border border-[var(--border)]"
                  >
                    <div className="flex items-center space-x-2 flex-1 w-full sm:w-auto">
                      <span className="text-[var(--fg-subtle)] font-mono text-[10px]">#{idx + 1}</span>
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateItem(item.id, { name: e.target.value })}
                        placeholder="Item name"
                        className="py-1 px-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border)] text-xs text-fg flex-1 focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="flex items-center space-x-2 w-full sm:w-auto justify-between sm:justify-end">
                      <div className="flex items-center space-x-1">
                        <span className="text-[var(--fg-subtle)] text-[10px]">Qty:</span>
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={item.quantity}
                          onChange={(e) => updateItem(item.id, { quantity: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                          className="w-12 py-1 px-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border)] text-xs text-fg text-center font-mono"
                        />
                      </div>

                      <div className="flex items-center space-x-1">
                        <span className="text-[var(--fg-subtle)] text-[10px]">₹:</span>
                        <input
                          type="number"
                          min="0"
                          step="10"
                          value={item.price}
                          onChange={(e) => updateItem(item.id, { price: Math.max(0, parseFloat(e.target.value) || 0) })}
                          className="w-20 py-1 px-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border)] text-xs text-fg font-mono"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => updateItem(item.id, { isAlcohol: !item.isAlcohol })}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                          item.isAlcohol
                            ? 'bg-purple-950/70 border-purple-600 text-purple-300'
                            : 'bg-[var(--bg-elevated)] border-[var(--border)] text-[var(--fg-subtle)]'
                        }`}
                        title="Mark as Alcohol (excluded for alcohol skippers)"
                      >
                        Alcohol
                      </button>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="p-1 text-[var(--fg-subtle)] hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addItem}
                  className="w-full py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] border-dashed text-[var(--fg-subtle)] hover:text-amber-400 hover:border-amber-500/40 font-semibold flex items-center justify-center space-x-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Item to Bill</span>
                </button>
              </div>
            )}
          </div>

          {/* People & Adjustments */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-fg uppercase tracking-wider">
                {t('splitBill.numPeople')} ({people.length})
              </label>
              <button
                type="button"
                onClick={addPerson}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition flex items-center space-x-1 font-semibold text-xs"
              >
                <Plus className="w-3 h-3" />
                <span>Add Person</span>
              </button>
            </div>

            <div className="space-y-2">
              {people.map((person, idx) => (
                <div
                  key={person.id}
                  className="p-3 rounded-2xl bg-[var(--bg-elevated)]/80 border border-[var(--border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center space-x-2 flex-1">
                    <User className="w-4 h-4 text-amber-400/80 shrink-0" />
                    <input
                      type="text"
                      value={person.name}
                      onChange={(e) => updatePerson(person.id, { name: e.target.value })}
                      className="py-1 px-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-semibold text-fg flex-1 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  {/* Adjustments: Skip alcohol, Half portion, Light eater */}
                  <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => updatePerson(person.id, { skipsAlcohol: !person.skipsAlcohol })}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition ${
                        person.skipsAlcohol
                          ? 'bg-emerald-950/80 border-emerald-600 text-emerald-300'
                          : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-subtle)] hover:text-[var(--fg-muted)]'
                      }`}
                    >
                      {t('splitBill.skipAlcohol')}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updatePerson(person.id, {
                          multiplier: person.multiplier === 0.5 ? 1.0 : 0.5
                        })
                      }
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition ${
                        person.multiplier === 0.5
                          ? 'bg-amber-950/80 border-amber-600 text-amber-300'
                          : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-subtle)] hover:text-[var(--fg-muted)]'
                      }`}
                    >
                      {t('splitBill.halfPortion')}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updatePerson(person.id, {
                          multiplier: person.multiplier === 0.75 ? 1.0 : 0.75
                        })
                      }
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition ${
                        person.multiplier === 0.75
                          ? 'bg-cyan-950/80 border-cyan-600 text-cyan-300'
                          : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-subtle)] hover:text-[var(--fg-muted)]'
                      }`}
                    >
                      {t('splitBill.lightEater')}
                    </button>

                    {/* Paid at Counter input */}
                    <div className="flex items-center space-x-1 pl-1">
                      <span className="text-[10px] text-[var(--fg-subtle)]">Paid:</span>
                      <input
                        type="number"
                        min="0"
                        step="50"
                        value={person.paidAmount || ''}
                        placeholder="0"
                        onChange={(e) =>
                          updatePerson(person.id, {
                            paidAmount: Math.max(0, parseFloat(e.target.value) || 0)
                          })
                        }
                        className="w-16 py-1 px-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[11px] text-fg font-mono text-center"
                        title="Amount paid at the counter"
                      />
                    </div>

                    {/* UPI ID input */}
                    <input
                      type="text"
                      value={person.upiId || ''}
                      placeholder="UPI ID (e.g. name@upi)"
                      onChange={(e) => updatePerson(person.id, { upiId: e.target.value })}
                      className="w-32 py-1 px-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[10px] text-[var(--fg-muted)] focus:outline-none focus:border-amber-500"
                    />

                    {people.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removePerson(person.id)}
                        className="p-1 text-[var(--fg-subtle)] hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Taxes, Discounts, Service Charge, and Tip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[var(--bg-elevated)]/70 p-3.5 rounded-2xl border border-[var(--border)]">
            <div>
              <label className="block text-[10px] text-[var(--fg-subtle)] font-semibold mb-1">
                {t('splitBill.taxLabel', { rate: taxRate })}
              </label>
              <select
                value={taxRate}
                onChange={(e) => setTaxRate(parseFloat(e.target.value))}
                className="w-full py-1.5 px-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs text-fg"
              >
                <option value="5">5% GST (Standard)</option>
                <option value="18">18% GST (AC Luxury)</option>
                <option value="0">0% (Taxes included)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] text-[var(--fg-subtle)] font-semibold mb-1">
                {t('splitBill.serviceChargeLabel', { rate: serviceChargeRate })}
              </label>
              <select
                value={serviceChargeRate}
                onChange={(e) => setServiceChargeRate(parseFloat(e.target.value))}
                className="w-full py-1.5 px-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs text-fg"
              >
                <option value="0">0% (None / Discretionary)</option>
                <option value="10">10% Service Charge</option>
                <option value="5">5% Service Charge</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] text-[var(--fg-subtle)] font-semibold mb-1">
                {t('splitBill.discountLabel')}
              </label>
              <div className="flex items-center space-x-1">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={discountPercent || ''}
                  placeholder="0%"
                  onChange={(e) => setDiscountPercent(Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)))}
                  className="w-full py-1.5 px-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs text-fg font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-[var(--fg-subtle)] font-semibold mb-1">
                {t('splitBill.tipLabel')}
              </label>
              <div className="flex items-center space-x-1">
                <span className="text-[var(--fg-subtle)]">₹</span>
                <input
                  type="number"
                  min="0"
                  step="20"
                  value={tipAmount || ''}
                  placeholder="0"
                  onChange={(e) => setTipAmount(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full py-1.5 px-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs text-fg font-mono"
                />
              </div>
            </div>
          </div>

          {/* Results Summary Box */}
          <div className="p-4 rounded-3xl bg-[var(--bg-elevated)] border border-[var(--border)] shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
              <div>
                <span className="text-[var(--fg-subtle)] text-xs">{t('splitBill.grandTotal')}</span>
                <div className="text-2xl font-extrabold text-fg font-mono flex items-center gap-1.5">
                  <span>{formatCurrency(result.grandTotal)}</span>
                  {result.roundingAdjustmentPaise !== 0 && (
                    <span className="text-[10px] text-[var(--fg-subtle)] font-normal">
                      (exact paise balanced)
                    </span>
                  )}
                </div>
              </div>

              <div className="text-right text-[11px] text-[var(--fg-subtle)] space-y-0.5">
                <div>Subtotal: <span className="text-fg font-mono">{formatCurrency(result.subtotal)}</span></div>
                {result.discount > 0 && (
                  <div className="text-emerald-400">Discount: -{formatCurrency(result.discount)}</div>
                )}
                <div>Tax & Service: <span className="text-fg font-mono">{formatCurrency(result.tax + result.serviceCharge)}</span></div>
                {result.tip > 0 && <div>Tip: <span className="text-fg font-mono">{formatCurrency(result.tip)}</span></div>}
              </div>
            </div>

            {/* Per-Person Shares Grid */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--fg-muted)] block">{t('splitBill.perPersonShare')}:</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {result.shares.map((share) => (
                  <div
                    key={share.personId}
                    className="p-3 rounded-2xl bg-[var(--surface)]/90 border border-[var(--border)] flex items-center justify-between gap-2 shadow-sm"
                  >
                    <div>
                      <span className="font-bold text-fg text-xs block">{share.personName}</span>
                      <span className="text-[10px] text-[var(--fg-subtle)] block">
                        Base: {formatCurrency(share.itemSubtotal)} + Tax: {formatCurrency(share.tax)}
                      </span>
                    </div>

                    <div className="text-right flex items-center space-x-2">
                      <span className="text-sm font-extrabold text-amber-400 font-mono">
                        {formatCurrency(share.totalShare)}
                      </span>
                      {share.upiLink && (
                        <a
                          href={share.upiLink}
                          className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30 transition"
                          title="Open in UPI App (GPay / PhonePe / Paytm)"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Suggested Settle-Up Transfers */}
            {result.transfers.length > 0 && (
              <div className="pt-2 border-t border-[var(--border)]/80 space-y-2">
                <span className="text-xs font-bold text-[var(--fg-muted)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('splitBill.settleTransfers')}</span>
                </span>
                <div className="space-y-1.5">
                  {result.transfers.map((t, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-[var(--surface)]/60 border border-[var(--border)] flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center space-x-2">
                        <span className="font-semibold text-[var(--fg-muted)]">{t.fromName}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-amber-500" />
                        <span className="font-semibold text-fg">{t.toName}</span>
                      </div>

                      <div className="flex items-center space-x-2">
                        <span className="font-mono font-bold text-emerald-400 text-xs">
                          {formatCurrency(t.amount)}
                        </span>
                        {t.upiLink && (
                          <a
                            href={t.upiLink}
                            className="px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-600/50 text-emerald-300 text-[10px] font-bold flex items-center gap-1 hover:bg-emerald-900/60 transition"
                          >
                            <span>Pay UPI</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-[var(--border)] bg-[var(--bg-elevated)]/80 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyBreakdown}
              className="px-3.5 py-2 rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-hover)] active:scale-95 text-fg hover:text-[var(--accent)] border border-[var(--border)] font-semibold text-xs flex items-center space-x-1.5 transition cursor-pointer shadow-sm"
            >
              {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />}
              <span>{copiedText ? 'Copied!' : t('splitBill.shareSummary')}</span>
            </button>

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white border border-emerald-500 font-semibold text-xs flex items-center space-x-1.5 transition shadow-md shadow-emerald-600/25 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-white" />
              <span>{t('splitBill.shareViaWhatsApp')}</span>
            </button>

            <button
              type="button"
              disabled={shareLoading}
              onClick={handleCreateShareLink}
              className="px-3.5 py-2 rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-hover)] active:scale-95 disabled:opacity-50 text-[var(--accent)] border border-[var(--border)] font-semibold text-xs flex items-center space-x-1.5 transition cursor-pointer shadow-sm"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ExternalLink className="w-3.5 h-3.5 text-amber-400" />}
              <span>{copiedLink ? t('splitBill.copiedToast') : t('splitBill.copyLink')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-stone-950 font-bold text-xs shadow-md transition cursor-pointer"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
