import React, { useState } from 'react';
import {
  Share2,
  Copy,
  Check,
  X,
  MessageCircle,
  Twitter,
  Send,
  Mail,
  ExternalLink,
  Star,
  MapPin,
  UtensilsCrossed,
  ShieldCheck
} from 'lucide-react';
import { Restaurant } from '../types/index.js';

interface ShareRestaurantModalProps {
  restaurant: Restaurant;
  isOpen: boolean;
  onClose: () => void;
}

export const ShareRestaurantModal: React.FC<ShareRestaurantModalProps> = ({
  restaurant,
  isOpen,
  onClose
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
  const deepLinkUrl = `${origin}${pathname}?restaurantId=${encodeURIComponent(restaurant.id)}`;
  const shareTitle = `SmartDine AI — ${restaurant.name}`;
  const shareText = `Check out ${restaurant.name} (${restaurant.rating.toFixed(1)} ★, ${restaurant.cuisines.join(', ')}) on SmartDine AI! ${restaurant.tagline ? `"${restaurant.tagline}"` : ''}`;

  const hasNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    try {
      if (hasNativeShare) {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: deepLinkUrl
        });
      }
    } catch (err: unknown) {
      if ((err as Error)?.name !== 'AbortError') {
        console.warn('Native share failed or was aborted:', err);
      }
    }
  };

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(deepLinkUrl);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = deepLinkUrl;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (e) {
      console.warn('Failed to copy link:', e);
    }
  };

  const shareOptions = [
    {
      name: 'WhatsApp',
      icon: MessageCircle,
      color: 'bg-emerald-600 hover:bg-emerald-500 text-white',
      url: `https://api.whatsapp.com/send?text=${encodeURIComponent(`${shareText}\n\n${deepLinkUrl}`)}`
    },
    {
      name: 'X (Twitter)',
      icon: Twitter,
      color: 'bg-sky-600 hover:bg-sky-500 text-white',
      url: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(deepLinkUrl)}`
    },
    {
      name: 'Telegram',
      icon: Send,
      color: 'bg-blue-600 hover:bg-blue-500 text-white',
      url: `https://t.me/share/url?url=${encodeURIComponent(deepLinkUrl)}&text=${encodeURIComponent(shareText)}`
    },
    {
      name: 'Email',
      icon: Mail,
      color: 'bg-stone-700 hover:bg-stone-600 text-white',
      url: `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(`${shareText}\n\nExplore recommendation and full audit:\n${deepLinkUrl}`)}`
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div
        className="relative w-full max-w-lg bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-6 shadow-2xl space-y-5"
        role="dialog"
        aria-labelledby="share-modal-title"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 id="share-modal-title" className="font-serif font-bold text-lg text-white">
                Share Recommendation
              </h2>
              <p className="text-xs text-[var(--fg-subtle)]">Generate a verified deep-link for this dining spot</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-850 hover:bg-[var(--surface-hover)] text-[var(--fg-subtle)] hover:text-white transition-colors"
            aria-label="Close share dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border)]/80 flex items-start gap-3.5">
          {restaurant.photos && restaurant.photos[0] ? (
            <img
              src={restaurant.photos[0]}
              alt={restaurant.name}
              className="w-20 h-20 rounded-xl object-cover shrink-0 border border-[var(--border)]"
            />
          ) : (
            <div className="w-20 h-20 rounded-xl bg-stone-850 flex items-center justify-center shrink-0 border border-[var(--border)]">
              <UtensilsCrossed className="w-6 h-6 text-[var(--fg-subtle)]" />
            </div>
          )}
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <h3 className="font-serif font-bold text-sm text-white truncate">{restaurant.name}</h3>
              <div className="flex items-center space-x-1 shrink-0 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 rounded text-[11px] font-bold text-amber-300">
                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                <span>{restaurant.rating.toFixed(1)}</span>
              </div>
            </div>
            <p className="text-[11px] text-[var(--fg-subtle)] truncate">
              {restaurant.cuisines.join(' • ')} • {restaurant.priceRange}
            </p>
            <div className="flex items-center text-[11px] text-[var(--fg-subtle)] truncate">
              <MapPin className="w-3 h-3 text-amber-500 shrink-0 mr-1" />
              <span className="truncate">{restaurant.neighborhood}, {restaurant.city}</span>
            </div>
            <div className="flex items-center space-x-1 pt-1 text-[10px] text-emerald-400">
              <ShieldCheck className="w-3 h-3 shrink-0" />
              <span>Grounded SmartDine AI Catalog Record</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-[var(--fg-muted)] block">
            Direct Deep-Link URL:
          </label>
          <div className="flex items-center gap-2 p-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border)] focus-within:border-amber-500/60">
            <input
              type="text"
              readOnly
              value={deepLinkUrl}
              className="flex-1 bg-transparent px-2.5 py-1 text-xs text-[var(--fg-muted)] font-mono select-all focus:outline-none truncate"
            />
            <button
              onClick={handleCopyLink}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all shrink-0 ${
                copied
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
                  : 'bg-amber-600 hover:bg-amber-500 text-white shadow-md shadow-amber-950'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
          {copied && (
            <p className="text-[11px] text-emerald-400 animate-fade-in">
              ✓ Deep link copied to clipboard! Anyone with this link will land directly on this restaurant recommendation.
            </p>
          )}
        </div>

        <div className="space-y-3 pt-1">
          {hasNativeShare && (
            <button
              onClick={handleNativeShare}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-semibold text-xs shadow-lg shadow-orange-600/25 transition-all flex items-center justify-center space-x-2"
            >
              <Share2 className="w-4 h-4" />
              <span>Open Device Share Sheet (AirDrop, Messages, Nearby)</span>
            </button>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {shareOptions.map((opt) => (
              <a
                key={opt.name}
                href={opt.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`p-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all shadow-md ${opt.color}`}
              >
                <opt.icon className="w-3.5 h-3.5 shrink-0" />
                <span>{opt.name}</span>
                <ExternalLink className="w-3 h-3 opacity-60 ml-0.5" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
