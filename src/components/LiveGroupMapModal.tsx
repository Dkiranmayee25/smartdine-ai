import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  X,
  Navigation,
  Compass,
  Car,
  Footprints,
  Bike,
  Bus,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Radio,
  Send,
  BellRing,
  ExternalLink,
  Shield,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Heart,
  Sparkles,
  Maximize2,
  Minimize2,
  HelpCircle,
  MessageSquare
} from 'lucide-react';
import {
  GroupPlan,
  PlanMember,
  LiveGroupMapSnapshot,
  PlanLivePosition,
  LiveShareMode,
  TravelMode,
  MemberLiveStatus,
  StartWhenMovingConfig
} from '../types/index.js';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useTheme } from '../context/ThemeContext.js';

interface LiveGroupMapModalProps {
  planId: string;
  initialPlan?: GroupPlan | null;
  guestToken?: string;
  onClose: () => void;
  onOpenChat?: () => void;
}

const MAP_THEME_TOKENS: Record<string, {
  bg: string;
  grid: string;
  radarCircles: string;
  labels: string;
  accent: string;
  pinBg: string;
  labelFill: string;
  bubbleBg: string;
  approxFill: string;
  routeColor: string;
}> = {
  daylight: {
    bg: '#f8fafc',
    grid: '#e2e8f0',
    radarCircles: '#cbd5e1',
    labels: '#64748b',
    accent: '#c2410c',
    pinBg: '#ffffff',
    labelFill: '#0f172a',
    bubbleBg: '#ffffff',
    approxFill: 'rgba(194, 65, 12, 0.15)',
    routeColor: '#ea580c'
  },
  night: {
    bg: '#0c0a09',
    grid: '#292524',
    radarCircles: '#44403c',
    labels: '#a8a29e',
    accent: '#f59e0b',
    pinBg: '#1c1917',
    labelFill: '#fafaf9',
    bubbleBg: '#1c1917',
    approxFill: 'rgba(245, 158, 11, 0.15)',
    routeColor: '#f59e0b'
  },
  cozy: {
    bg: '#1c1917',
    grid: '#44403c',
    radarCircles: '#57534e',
    labels: '#d6d3d1',
    accent: '#b44315',
    pinBg: '#292524',
    labelFill: '#fafaf9',
    bubbleBg: '#292524',
    approxFill: 'rgba(180, 67, 21, 0.15)',
    routeColor: '#ea580c'
  },
  romantic: {
    bg: '#180d1e',
    grid: '#3b1d44',
    radarCircles: '#5a2d68',
    labels: '#d8b4e2',
    accent: '#e11d48',
    pinBg: '#2a1133',
    labelFill: '#fff1f2',
    bubbleBg: '#2a1133',
    approxFill: 'rgba(225, 29, 72, 0.2)',
    routeColor: '#f43f5e'
  }
};

export const LiveGroupMapModal: React.FC<LiveGroupMapModalProps> = ({
  planId,
  initialPlan,
  guestToken,
  onClose,
  onOpenChat
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { resolvedTheme } = useTheme();
  const tokens = MAP_THEME_TOKENS[resolvedTheme] || MAP_THEME_TOKENS.night;
  const isRomantic = resolvedTheme === 'romantic';

  const [snapshot, setSnapshot] = useState<LiveGroupMapSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sharing states
  const [shareMode, setShareMode] = useState<LiveShareMode>('off');
  const [travelMode, setTravelMode] = useState<TravelMode>('driving');
  const [startWhenMoving, setStartWhenMoving] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Screen Wake Lock state
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [backgroundPaused, setBackgroundPaused] = useState(false);
  const wakeLockRef = useRef<any>(null);

  // Map viewport & zoom
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Geolocation watch
  const watchIdRef = useRef<number | null>(null);
  const lastPositionSentRef = useRef<{ lat: number; lng: number; time: number } | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Polling fallback ref
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Load snapshot
  const loadSnapshot = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await api.getPlanLiveSnapshot(planId, guestToken);
      setSnapshot(data);
      if (data.myConsent?.mode) {
        setShareMode(data.myConsent.mode);
      }
      if (data.myConsent?.travelMode) {
        setTravelMode(data.myConsent.travelMode);
      }
      if (data.myConsent?.startWhenMoving?.enabled) {
        setStartWhenMoving(true);
      }
      setError(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load live map.';
      setError(msg);
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [planId, guestToken]);

  // Initial load
  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  // Polling fallback (every 10s)
  useEffect(() => {
    pollIntervalRef.current = setInterval(() => {
      loadSnapshot(true);
    }, 10000);

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [loadSnapshot]);

  // Realtime SSE Event Listeners
  useEffect(() => {
    const handlePosition = (e: any) => {
      const detail = e.detail;
      if (detail && detail.planId === planId) {
        setSnapshot((prev) => {
          if (!prev) return prev;
          const updatedMembers = prev.members.map((m) => {
            if (m.memberId === detail.memberId) {
              return {
                ...m,
                lat: detail.lat,
                lng: detail.lng,
                heading: detail.heading,
                speed: detail.speed,
                status: detail.status || m.status,
                etaMinutes: detail.etaMinutes !== undefined ? detail.etaMinutes : m.etaMinutes,
                travelMode: detail.travelMode || m.travelMode,
                mode: detail.mode || m.mode,
                approximateRadiusMeters: detail.approximateRadiusMeters,
                updatedAt: detail.updatedAt || new Date().toISOString(),
                isStale: false,
                isInactive: false
              };
            }
            return m;
          });
          return { ...prev, members: updatedMembers };
        });
      }
    };

    const handleStatus = (e: any) => {
      const detail = e.detail;
      if (detail && detail.planId === planId) {
        setSnapshot((prev) => {
          if (!prev) return prev;
          const updatedMembers = prev.members.map((m) => {
            if (m.memberId === detail.memberId) {
              return {
                ...m,
                status: detail.status,
                statusNote: detail.note,
                updatedAt: detail.updatedAt || new Date().toISOString()
              };
            }
            return m;
          });
          return { ...prev, members: updatedMembers };
        });
      }
    };

    const handleArrived = (e: any) => {
      const detail = e.detail;
      if (detail && detail.planId === planId) {
        setToastMessage(`${detail.memberName || 'A member'} has arrived at the venue! 🎉`);
        loadSnapshot(true);
      }
    };

    const handleStopped = (e: any) => {
      const detail = e.detail;
      if (detail && detail.planId === planId) {
        loadSnapshot(true);
      }
    };

    const handlePing = (e: any) => {
      const detail = e.detail;
      if (detail && detail.planId === planId) {
        setToastMessage(`👋 Nudge from ${detail.fromName || 'a member'}!`);
      }
    };

    const handleEnded = (e: any) => {
      const detail = e.detail;
      if (detail && detail.planId === planId) {
        loadSnapshot(true);
      }
    };

    window.addEventListener('smartdine:plan.live_position', handlePosition);
    window.addEventListener('smartdine:plan.live_status', handleStatus);
    window.addEventListener('smartdine:plan.member_arrived', handleArrived);
    window.addEventListener('smartdine:plan.member_stopped', handleStopped);
    window.addEventListener('smartdine:plan.ping', handlePing);
    window.addEventListener('smartdine:plan.live_ended', handleEnded);

    return () => {
      window.removeEventListener('smartdine:plan.live_position', handlePosition);
      window.removeEventListener('smartdine:plan.live_status', handleStatus);
      window.removeEventListener('smartdine:plan.member_arrived', handleArrived);
      window.removeEventListener('smartdine:plan.member_stopped', handleStopped);
      window.removeEventListener('smartdine:plan.ping', handlePing);
      window.removeEventListener('smartdine:plan.live_ended', handleEnded);
    };
  }, [planId, loadSnapshot]);

  // Tab visibility detection
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && !wakeLockActive && shareMode !== 'off') {
        setBackgroundPaused(true);
      } else {
        setBackgroundPaused(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [wakeLockActive, shareMode]);

  // Screen Wake Lock API
  const toggleWakeLock = async () => {
    if ('wakeLock' in navigator) {
      try {
        if (!wakeLockActive) {
          wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
          setWakeLockActive(true);
          setBackgroundPaused(false);
        } else {
          if (wakeLockRef.current) {
            await wakeLockRef.current.release();
            wakeLockRef.current = null;
          }
          setWakeLockActive(false);
        }
      } catch {
        setWakeLockActive(false);
      }
    }
  };

  // Watch position when sharing is active
  useEffect(() => {
    if (shareMode === 'off' || shareMode === 'eta_only') {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!('geolocation' in navigator)) {
      setPermissionDenied(true);
      return;
    }

    const sendCoords = async (pos: GeolocationPosition) => {
      const { latitude, longitude, accuracy, heading, speed } = pos.coords;
      const now = Date.now();

      // Check distance & throttle: ~10s while moving (> 25m), ~60s stationary
      const last = lastPositionSentRef.current;
      if (last) {
        const timeDiff = now - last.time;
        // Haversine approximation in meters
        const dy = (latitude - last.lat) * 111000;
        const dx = (longitude - last.lng) * 111000 * Math.cos((latitude * Math.PI) / 180);
        const distMeters = Math.sqrt(dx * dx + dy * dy);

        if (distMeters < 25 && timeDiff < 60000) {
          return; // Skip stationary update
        }
        if (timeDiff < 5000) {
          return; // Server rate limit is 5s
        }
      }

      try {
        lastPositionSentRef.current = { lat: latitude, lng: longitude, time: now };
        await api.updatePlanLivePosition(
          planId,
          {
            lat: latitude,
            lng: longitude,
            accuracy: accuracy || 10,
            heading: heading !== null && !isNaN(heading) ? heading : undefined,
            speed: speed !== null && !isNaN(speed) ? speed : undefined
          },
          guestToken
        );
      } catch {}
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setPermissionDenied(false);
        sendCoords(pos);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setPermissionDenied(true);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 5000
      }
    );

    watchIdRef.current = watchId;

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [shareMode, planId, guestToken]);

  // Stop sharing action
  const handleStopSharing = async () => {
    setActionLoading(true);
    try {
      await api.stopPlanLiveSharing(planId, guestToken);
      setShareMode('off');
      setToastMessage(t('liveMap.sharingStopped') || 'Location sharing stopped');
      loadSnapshot(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to stop sharing.';
      setToastMessage(msg);
    } finally {
      setActionLoading(false);
    }
  };

  // Change consent mode
  const handleChangeMode = async (newMode: LiveShareMode) => {
    if (newMode === 'off') {
      await handleStopSharing();
      return;
    }

    setActionLoading(true);
    try {
      let config: StartWhenMovingConfig | undefined;
      if (startWhenMoving) {
        config = {
          enabled: true,
          trigger: 'movement',
          thresholdMeters: 300
        };
      }

      await api.setPlanLiveConsent(
        planId,
        {
          mode: newMode,
          travelMode,
          startWhenMoving: config
        },
        guestToken
      );

      setShareMode(newMode);
      setShowConsentModal(false);
      setToastMessage(`${t('liveMap.mode')}: ${newMode}`);
      loadSnapshot(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update sharing mode.';
      setToastMessage(msg);
    } finally {
      setActionLoading(false);
    }
  };

  // Send Ping
  const handlePing = async (recipientId: string) => {
    setActionLoading(true);
    try {
      const res = await api.sendPlanLivePing(planId, recipientId, guestToken);
      setToastMessage(res.message || 'Nudge sent!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Nudge rate limited.';
      setToastMessage(msg);
    } finally {
      setActionLoading(false);
    }
  };

  // Quick reply
  const handleQuickReply = async (text: string, status?: MemberLiveStatus) => {
    setActionLoading(true);
    try {
      if (status) {
        await api.updatePlanLiveStatus(planId, { status, note: text }, guestToken);
      }
      await api.sendPlanMessage(planId, { text });
      setToastMessage(`Sent: "${text}"`);
      loadSnapshot(true);
    } catch {
      setToastMessage('Failed to post reply.');
    } finally {
      setActionLoading(false);
    }
  };

  // Map calculations
  const viewBoxSize = 800;
  const center = viewBoxSize / 2;

  // Venue coordinates
  const destination = snapshot?.destination;
  const venueLat = destination?.lat || 12.9716;
  const venueLng = destination?.lng || 77.5946;

  // Sharing members on map
  const mapMembers = useMemo(() => {
    if (!snapshot || !snapshot.members) return [];
    return snapshot.members.filter(
      (m) => m.mode !== 'off' && m.mode !== 'eta_only' && m.lat !== undefined && m.lng !== undefined
    );
  }, [snapshot]);

  // Compute scale and bounds
  const pxPerKm = useMemo(() => {
    let maxDist = 2; // default 2 km view
    for (const m of mapMembers) {
      if (m.lat !== undefined && m.lng !== undefined) {
        const dy = (m.lat - venueLat) * 110.574;
        const dx = (m.lng - venueLng) * 111.32 * Math.cos((venueLat * Math.PI) / 180);
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > maxDist) maxDist = dist;
      }
    }
    const maxViewRadius = (viewBoxSize * 0.4) * zoom;
    return maxViewRadius / Math.max(1, maxDist * 1.3);
  }, [mapMembers, venueLat, venueLng, zoom]);

  // Plotted members with offset clustering
  const plottedMembers = useMemo(() => {
    const latRad = (venueLat * Math.PI) / 180;
    const items = mapMembers.map((m, idx) => {
      const dxKm = (m.lng! - venueLng) * Math.cos(latRad) * 111.32;
      const dyKm = (m.lat! - venueLat) * 110.574;
      const rawX = center + dxKm * pxPerKm + panOffset.x;
      const rawY = center - dyKm * pxPerKm + panOffset.y;
      return {
        ...m,
        rawX,
        rawY,
        dxKm,
        dyKm,
        idx
      };
    });

    // Apply offset for overlapping avatars (< 30px apart)
    return items.map((item, i) => {
      let offsetX = 0;
      let offsetY = 0;
      for (let j = 0; j < i; j++) {
        const other = items[j];
        const dist = Math.hypot(item.rawX - other.rawX, item.rawY - other.rawY);
        if (dist < 32) {
          offsetX += 16 * (i % 2 === 0 ? 1 : -1);
          offsetY += 16 * (i % 3 === 0 ? 1 : -1);
        }
      }
      return {
        ...item,
        x: item.rawX + offsetX,
        y: item.rawY + offsetY
      };
    });
  }, [mapMembers, venueLat, venueLng, center, pxPerKm, panOffset]);

  // Center on my location
  const handleRecenter = () => {
    const myPos = plottedMembers.find((p) => p.userId === user?.id);
    if (myPos) {
      setPanOffset({
        x: center - (center + myPos.dxKm * pxPerKm),
        y: center - (center - myPos.dyKm * pxPerKm)
      });
      setZoom(1.2);
    } else {
      setPanOffset({ x: 0, y: 0 });
      setZoom(1);
    }
  };

  const handleFitEveryone = () => {
    setPanOffset({ x: 0, y: 0 });
    setZoom(1);
  };

  // Find user's own position for drawing route line
  const myPlottedPos = plottedMembers.find((p) => p.userId === user?.id);

  // Sharing count
  const sharingCount = useMemo(() => {
    if (!snapshot?.members) return 0;
    return snapshot.members.filter((m) => m.mode && m.mode !== 'off').length;
  }, [snapshot]);

  // All arrived check
  const allArrived = useMemo(() => {
    if (!snapshot?.groupReadiness) return false;
    return (
      snapshot.groupReadiness.totalGoingCount > 0 &&
      snapshot.groupReadiness.arrivedCount >= snapshot.groupReadiness.totalGoingCount
    );
  }, [snapshot]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('liveMap.title') || 'Live Group Map'}
      className="fixed inset-0 z-50 flex flex-col bg-stone-950 text-white select-none overflow-hidden animate-fade-in"
    >
      {/* Toast message notification */}
      {toastMessage && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-stone-900/95 border border-amber-500/50 text-amber-200 px-4 py-2 rounded-full text-xs font-medium shadow-2xl backdrop-blur-md animate-bounce">
          {toastMessage}
        </div>
      )}

      {/* Persistent sharing banner if sharing */}
      {shareMode !== 'off' && (
        <div className="bg-emerald-600/90 text-white px-4 py-2 z-40 flex items-center justify-between text-xs backdrop-blur-md border-b border-emerald-500/40">
          <div className="flex items-center space-x-2">
            <Radio className="w-4 h-4 animate-pulse text-white" />
            <span className="font-medium">
              {t('liveMap.sharingBanner', { count: sharingCount }) || `You're sharing your location with ${sharingCount} people`}
            </span>
            <span className="opacity-80">({shareMode})</span>
          </div>
          <button
            onClick={handleStopSharing}
            disabled={actionLoading}
            className="bg-white/20 hover:bg-white/30 text-white font-bold px-3 py-1 rounded-full transition-colors ml-2"
          >
            {t('liveMap.stopSharing') || 'Stop sharing'}
          </button>
        </div>
      )}

      {/* Background paused alert banner */}
      {backgroundPaused && shareMode !== 'off' && (
        <div className="bg-amber-600/90 text-white px-4 py-2 z-40 flex items-center justify-between text-xs backdrop-blur-md border-b border-amber-500/40">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-white shrink-0" />
            <span>{t('liveMap.backgroundPaused') || 'Background updates paused. Keep screen on to broadcast.'}</span>
          </div>
          <button
            onClick={toggleWakeLock}
            className="bg-stone-950/40 hover:bg-stone-950/60 font-semibold px-2.5 py-1 rounded-full shrink-0 ml-2"
          >
            {wakeLockActive ? 'Screen Locked On' : t('liveMap.keepScreenOn') || 'Keep screen on'}
          </button>
        </div>
      )}

      {/* TOP BAR */}
      <header className="h-16 border-b border-stone-800 bg-stone-950/90 backdrop-blur-md px-4 flex items-center justify-between z-30 shrink-0">
        <div className="flex items-center space-x-3 min-w-0">
          <button
            onClick={onClose}
            className="p-2 hover:bg-stone-800 rounded-full transition-colors"
            title={t('common.close') || 'Close'}
            aria-label="Close"
          >
            <X className="w-5 h-5 text-stone-300" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <h2 className="font-serif font-bold text-base truncate">{snapshot?.planTitle || 'Live Group Map'}</h2>
              <span className="bg-rose-500 text-white text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-full flex items-center space-x-1 animate-pulse">
                <Radio className="w-2.5 h-2.5" />
                <span>{t('liveMap.liveBadge') || 'LIVE'}</span>
              </span>
            </div>
            <div className="flex items-center space-x-2 text-xs text-stone-400 truncate">
              {destination && (
                <span className="truncate text-amber-400 font-medium">@ {destination.name}</span>
              )}
              {snapshot?.groupReadiness?.groupEtaTime && (
                <>
                  <span>•</span>
                  <span>{t('liveMap.groupEta', { time: snapshot.groupReadiness.groupEtaTime }) || `Group ETA: ${snapshot.groupReadiness.groupEtaTime}`}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Readiness pill */}
          {snapshot?.groupReadiness && (
            <div className="hidden sm:flex items-center space-x-1.5 bg-stone-900 border border-stone-800 px-3 py-1.5 rounded-full text-xs text-stone-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {snapshot.groupReadiness.arrivedCount} / {snapshot.groupReadiness.totalGoingCount} arrived
              </span>
            </div>
          )}

          {/* Share mode switcher pill */}
          <button
            onClick={() => setShowConsentModal(true)}
            className="bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs px-3 py-1.5 rounded-full transition-colors flex items-center space-x-1 shadow-md"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{shareMode === 'off' ? (t('liveMap.startSharingCta') || 'Share location') : shareMode}</span>
          </button>
        </div>
      </header>

      {/* MAIN VIEWPORT */}
      <div className="relative flex-1 bg-stone-950 overflow-hidden flex flex-col justify-between">
        {/* All arrived celebration overlay */}
        {allArrived && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-emerald-500/95 border border-emerald-400 text-white px-5 py-2.5 rounded-full shadow-2xl flex items-center space-x-2 animate-bounce">
            {isRomantic ? <Heart className="w-5 h-5 fill-white text-white animate-pulse" /> : <Sparkles className="w-5 h-5" />}
            <span className="text-xs font-bold">
              {t('liveMap.allArrivedCelebration') || 'Everyone has arrived! Enjoy your dining experience! 🎉'}
            </span>
          </div>
        )}

        {/* Map controls floating buttons */}
        <div className="absolute top-4 right-4 z-20 flex flex-col space-y-2 pointer-events-auto">
          <button
            onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
            className="p-2.5 bg-stone-900/90 hover:bg-stone-800 border border-stone-800 rounded-full text-stone-200 shadow-xl transition-colors"
            title="Zoom In"
            aria-label="Zoom in"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
            className="p-2.5 bg-stone-900/90 hover:bg-stone-800 border border-stone-800 rounded-full text-stone-200 shadow-xl transition-colors"
            title="Zoom Out"
            aria-label="Zoom out"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRecenter}
            className="p-2.5 bg-stone-900/90 hover:bg-stone-800 border border-stone-800 rounded-full text-stone-200 shadow-xl transition-colors"
            title="Recenter"
            aria-label="Recenter map"
          >
            <Compass className="w-4 h-4" />
          </button>
          <button
            onClick={toggleWakeLock}
            className={`p-2.5 border rounded-full shadow-xl transition-colors ${wakeLockActive ? 'bg-amber-500 text-stone-950 border-amber-400' : 'bg-stone-900/90 text-stone-400 border-stone-800 hover:text-white'}`}
            title={wakeLockActive ? 'Keep screen on: Active' : 'Keep screen on: Off'}
            aria-label="Toggle wake lock"
          >
            <Sun className="w-4 h-4" />
          </button>
        </div>

        {/* Empty state overlay if nobody is sharing */}
        {plottedMembers.length === 0 && snapshot?.status === 'active' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
            <div className="bg-stone-900/90 border border-stone-800 p-6 rounded-3xl max-w-sm pointer-events-auto shadow-2xl backdrop-blur-md">
              <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto mb-3">
                <Navigation className="w-6 h-6 animate-pulse" />
              </div>
              <h3 className="font-serif font-bold text-base text-white mb-1">
                {t('liveMap.nobodySharing') || 'Nobody is sharing their location yet'}
              </h3>
              <p className="text-xs text-stone-400 mb-4">
                {t('liveMap.privacyExplainer') || 'Only people in this plan can see you, only until you arrive. You can stop any time.'}
              </p>
              <button
                onClick={() => setShowConsentModal(true)}
                className="w-full bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs py-2.5 rounded-xl transition-colors shadow-lg"
              >
                {t('liveMap.startSharingCta') || 'Share my location'}
              </button>
            </div>
          </div>
        )}

        {/* Permission Denied guidance */}
        {permissionDenied && (
          <div className="absolute top-4 left-4 right-4 z-20 bg-rose-950/90 border border-rose-500/50 p-4 rounded-2xl text-xs text-rose-200 backdrop-blur-md shadow-xl">
            <div className="flex items-start space-x-2">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Location permission was denied.</p>
                <p className="mt-1 opacity-90">
                  {t('liveMap.locationDenied') || 'You can enable it in your browser settings or share your ETA manually below.'}
                </p>
                <button
                  onClick={() => handleChangeMode('eta_only')}
                  className="mt-2 bg-rose-600 hover:bg-rose-500 text-white font-bold px-3 py-1 rounded-lg text-[11px]"
                >
                  {t('liveMap.shareEtaOnly') || 'Share only my ETA'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SVG MAP CANVAS */}
        <svg
          viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
          className="w-full h-full cursor-grab active:cursor-grabbing select-none"
          onMouseDown={(e) => {
            isDraggingRef.current = true;
            dragStartRef.current = { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y };
          }}
          onMouseMove={(e) => {
            if (isDraggingRef.current) {
              setPanOffset({
                x: e.clientX - dragStartRef.current.x,
                y: e.clientY - dragStartRef.current.y
              });
            }
          }}
          onMouseUp={() => {
            isDraggingRef.current = false;
          }}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            if (touch) {
              isDraggingRef.current = true;
              dragStartRef.current = { x: touch.clientX - panOffset.x, y: touch.clientY - panOffset.y };
            }
          }}
          onTouchMove={(e) => {
            if (isDraggingRef.current) {
              const touch = e.touches[0];
              if (touch) {
                setPanOffset({
                  x: touch.clientX - dragStartRef.current.x,
                  y: touch.clientY - dragStartRef.current.y
                });
              }
            }
          }}
          onTouchEnd={() => {
            isDraggingRef.current = false;
          }}
        >
          <defs>
            <pattern id="liveMapGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke={tokens.grid} strokeWidth="0.75" />
            </pattern>
            <radialGradient id="venueGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={tokens.accent} stopOpacity="0.25" />
              <stop offset="60%" stopColor={tokens.accent} stopOpacity="0.08" />
              <stop offset="100%" stopColor={tokens.accent} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Background grid */}
          <rect width={viewBoxSize} height={viewBoxSize} fill={tokens.bg} />
          <rect width={viewBoxSize} height={viewBoxSize} fill="url(#liveMapGrid)" />

          {/* Distance radar rings */}
          {[0.25, 0.5, 0.75, 1.0].map((ratio, i) => (
            <g key={i}>
              <circle
                cx={center + panOffset.x}
                cy={center + panOffset.y}
                r={(viewBoxSize * 0.38 * zoom) * ratio}
                fill={ratio === 1.0 ? 'url(#venueGlow)' : 'none'}
                stroke={tokens.radarCircles}
                strokeDasharray={ratio === 1.0 ? '4 4' : '2 3'}
                strokeWidth={ratio === 1.0 ? '1.5' : '1'}
              />
            </g>
          ))}

          {/* Subtle Route Line (Own route only) */}
          {myPlottedPos && (
            <line
              x1={myPlottedPos.x}
              y1={myPlottedPos.y}
              x2={center + panOffset.x}
              y2={center + panOffset.y}
              stroke={tokens.routeColor}
              strokeWidth="2.5"
              strokeDasharray="4 4"
              strokeOpacity="0.6"
              className="animate-pulse"
            />
          )}

          {/* Translucent Circles for Approximate mode members (~500m radius) */}
          {plottedMembers.map((m) => {
            if (m.mode !== 'approximate') return null;
            const approxRadiusPx = Math.max(25, 0.5 * pxPerKm);
            return (
              <circle
                key={`approx-${m.memberId}`}
                cx={m.x}
                cy={m.y}
                r={approxRadiusPx}
                fill={tokens.approxFill}
                stroke={tokens.accent}
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            );
          })}

          {/* DESTINATION VENUE PIN (Center) */}
          <g
            transform={`translate(${center + panOffset.x}, ${center + panOffset.y})`}
            className="cursor-pointer"
          >
            {/* Pulsing glow */}
            <circle r="28" fill={tokens.accent} fillOpacity="0.2" className="animate-ping" />
            <circle r="18" fill={tokens.accent} fillOpacity="0.3" />

            {/* Pin body */}
            {isRomantic ? (
              // Heart shaped pin for Romantic theme!
              <g transform="translate(-16, -16)">
                <rect width="32" height="32" rx="16" fill={tokens.pinBg} stroke="#e11d48" strokeWidth="2.5" />
                <path
                  d="M16 23.5l-1.45-1.32C9.4 17.6 6 14.52 6 10.75 6 7.68 8.42 5.25 11.5 5.25c1.74 0 3.41.81 4.5 2.09 1.09-1.28 2.76-2.09 4.5-2.09 3.08 0 5.5 2.43 5.5 5.5 0 3.77-3.4 6.85-8.55 11.43L16 23.5z"
                  fill="#e11d48"
                />
              </g>
            ) : (
              <g transform="translate(-16, -16)">
                <rect width="32" height="32" rx="16" fill={tokens.pinBg} stroke={tokens.accent} strokeWidth="2.5" />
                <circle cx="16" cy="16" r="6" fill={tokens.accent} />
              </g>
            )}

            {/* Destination Name Label */}
            <text
              y="28"
              fill={tokens.labelFill}
              fontSize="11"
              fontWeight="bold"
              textAnchor="middle"
              className="drop-shadow-md pointer-events-none"
            >
              {destination?.name || 'Venue'}
            </text>
          </g>

          {/* MEMBER AVATAR BUBBLES */}
          {plottedMembers.map((m) => {
            const isSelected = selectedMemberId === m.memberId;
            const isArrived = m.status === 'arrived';
            const isLate = m.status === 'running_late';
            const isMe = m.userId === user?.id;

            let badgeColor = '#f59e0b';
            if (isArrived) badgeColor = '#10b981';
            else if (isLate) badgeColor = '#ef4444';

            const initials = m.memberName ? m.memberName.substring(0, 2).toUpperCase() : 'ME';

            return (
              <g
                key={m.memberId}
                transform={`translate(${m.x}, ${m.y})`}
                onClick={() => setSelectedMemberId(m.memberId)}
                className="cursor-pointer transition-all duration-700 ease-out"
              >
                {/* Heading Arrow if heading available */}
                {m.heading !== undefined && !isArrived && (
                  <g transform={`rotate(${m.heading}) translate(0, -24)`}>
                    <polygon points="0,-6 5,6 -5,6" fill={badgeColor} />
                  </g>
                )}

                {/* Updating pulse ring */}
                <circle
                  r={isSelected ? '24' : '20'}
                  fill={badgeColor}
                  fillOpacity="0.2"
                  className={m.isStale ? '' : 'animate-ping'}
                />

                {/* Avatar Bubble */}
                <circle
                  r={isSelected ? '18' : '15'}
                  fill={m.isInactive ? '#57534e' : tokens.bubbleBg}
                  stroke={badgeColor}
                  strokeWidth={isSelected ? '3' : '2'}
                  className="shadow-xl"
                />

                {/* Initials / Icon */}
                <text
                  y="4"
                  fill={m.isInactive ? '#a8a29e' : tokens.labelFill}
                  fontSize={isSelected ? '11' : '10'}
                  fontWeight="bold"
                  textAnchor="middle"
                  className="pointer-events-none select-none"
                >
                  {initials}
                </text>

                {/* Name & ETA chip */}
                <g transform="translate(0, 26)">
                  <rect
                    x="-45"
                    y="-9"
                    width="90"
                    height="18"
                    rx="9"
                    fill="rgba(15, 23, 42, 0.85)"
                    stroke="rgba(255, 255, 255, 0.15)"
                    strokeWidth="0.5"
                  />
                  <text
                    y="3"
                    fill="#ffffff"
                    fontSize="9"
                    fontWeight={isSelected ? 'bold' : 'normal'}
                    textAnchor="middle"
                    className="pointer-events-none select-none"
                  >
                    {m.memberName.length > 9 ? m.memberName.substring(0, 8) + '…' : m.memberName}
                    {m.etaMinutes !== undefined ? ` • ${m.etaMinutes}m` : ''}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>

        {/* BOTTOM SHEET MEMBER LIST & CONTROLS */}
        <section
          aria-label="Member list"
          className="z-30 bg-stone-900/95 backdrop-blur-md border-t border-stone-800 p-4 max-h-[45vh] overflow-y-auto shadow-2xl flex flex-col justify-between"
        >
          {/* Quick Replies Bar */}
          <div className="flex items-center space-x-2 overflow-x-auto pb-3 scrollbar-none shrink-0">
            <span className="text-[11px] text-stone-400 font-semibold shrink-0">Quick reply:</span>
            {[
              { text: t('liveMap.running10MinLate') || 'Running 10 min late', status: 'running_late' as MemberLiveStatus },
              { text: t('liveMap.parkingNow') || 'Parking now', status: 'on_the_way' as MemberLiveStatus },
              { text: t('liveMap.reached') || 'Reached', status: 'arrived' as MemberLiveStatus },
              { text: t('liveMap.cantFindPlace') || "Can't find the place" }
            ].map((q, idx) => (
              <button
                key={idx}
                disabled={actionLoading}
                onClick={() => handleQuickReply(q.text, q.status)}
                className="bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs px-3 py-1.5 rounded-full shrink-0 transition-colors border border-stone-700 font-medium"
              >
                {q.text}
              </button>
            ))}
            {onOpenChat && (
              <button
                onClick={onOpenChat}
                className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs px-3 py-1.5 rounded-full shrink-0 transition-colors border border-amber-500/30 font-medium flex items-center space-x-1"
              >
                <MessageSquare className="w-3 h-3" />
                <span>Plan Chat</span>
              </button>
            )}
          </div>

          {/* Members list */}
          <div className="divide-y divide-stone-800/60 overflow-y-auto">
            {snapshot?.members.map((m) => {
              const isMe = m.userId === user?.id;
              const isArrived = m.status === 'arrived';
              const isLate = m.status === 'running_late';

              let statusLabel = 'On the way';
              let statusClass = 'bg-amber-500/10 text-amber-300 border-amber-500/30';
              if (isArrived) {
                statusLabel = 'Arrived';
                statusClass = 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
              } else if (isLate) {
                statusLabel = 'Running late';
                statusClass = 'bg-rose-500/10 text-rose-300 border-rose-500/30';
              } else if (m.status === 'not_started') {
                statusLabel = 'Not sharing';
                statusClass = 'bg-stone-800 text-stone-400 border-stone-700';
              }

              return (
                <div
                  key={m.memberId}
                  className={`py-2.5 flex items-center justify-between gap-3 ${selectedMemberId === m.memberId ? 'bg-amber-500/5 rounded-xl px-2' : ''}`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-stone-800 border border-stone-700 flex items-center justify-center font-bold text-xs text-amber-400 shrink-0">
                      {m.memberName ? m.memberName.substring(0, 2).toUpperCase() : 'ME'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium text-xs text-white truncate">
                          {m.memberName} {isMe ? '(You)' : ''}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </div>
                      <div className="flex items-center space-x-2 text-[11px] text-stone-400 truncate mt-0.5">
                        {m.mode !== 'off' && m.distanceKm !== undefined && (
                          <span>{m.distanceKm} km away</span>
                        )}
                        {m.mode !== 'off' && m.etaMinutes !== undefined && (
                          <>
                            <span>•</span>
                            <span className="text-amber-400 font-semibold">{m.etaMinutes} min approx.</span>
                          </>
                        )}
                        {m.travelMode && (
                          <>
                            <span>•</span>
                            <span className="capitalize">{m.travelMode}</span>
                          </>
                        )}
                        {m.isStale && (
                          <>
                            <span>•</span>
                            <span className="text-stone-500">last seen {m.lastSeenMinutesAgo || 2}m ago</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions for member */}
                  <div className="flex items-center space-x-1.5 shrink-0">
                    {!isMe && !isArrived && (
                      <button
                        onClick={() => handlePing(m.memberId)}
                        disabled={actionLoading}
                        className="p-1.5 bg-stone-800 hover:bg-stone-700 text-amber-400 rounded-lg text-xs font-medium transition-colors flex items-center space-x-1 border border-stone-700"
                        title="Send gentle nudge"
                        aria-label={`Nudge ${m.memberName}`}
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Nudge</span>
                      </button>
                    )}
                    {destination && (
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white rounded-lg text-xs font-medium transition-colors border border-stone-700 flex items-center"
                        title="Directions to venue"
                        aria-label="Directions to venue"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* CONSENT / SHARING MODE MODAL DIALOG */}
      {showConsentModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-stone-900 border border-stone-800 rounded-3xl p-6 max-w-md w-full shadow-2xl animate-scale-up space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-base text-white">
                    {t('liveMap.consentPromptTitle', { title: snapshot?.planTitle || 'this plan' }) || 'Share live location?'}
                  </h3>
                  <p className="text-[11px] text-stone-400">Privacy first • Only for this plan</p>
                </div>
              </div>
              <button
                onClick={() => setShowConsentModal(false)}
                className="p-1.5 text-stone-400 hover:text-white rounded-full hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              {t('liveMap.consentPromptDesc') || 'Help your group find each other and coordinate arrivals. Sharing stops automatically when you arrive.'}
            </p>

            {/* Travel Mode Selector */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                {t('liveMap.travelMode') || 'Travel Mode'}
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { mode: 'driving' as TravelMode, icon: Car, label: 'Drive' },
                  { mode: 'walking' as TravelMode, icon: Footprints, label: 'Walk' },
                  { mode: 'bicycling' as TravelMode, icon: Bike, label: 'Bike' },
                  { mode: 'transit' as TravelMode, icon: Bus, label: 'Transit' }
                ].map(({ mode, icon: Icon, label }) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTravelMode(mode)}
                    className={`py-2 px-1 rounded-xl text-xs flex flex-col items-center justify-center space-y-1 border transition-all ${travelMode === mode ? 'bg-amber-500 text-stone-950 font-bold border-amber-400' : 'bg-stone-800/80 text-stone-300 border-stone-700 hover:bg-stone-800'}`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[10px]">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Start When Moving Checkbox */}
            <label className="flex items-start space-x-3 bg-stone-800/40 p-3 rounded-2xl border border-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={startWhenMoving}
                onChange={(e) => setStartWhenMoving(e.target.checked)}
                className="mt-0.5 rounded text-amber-500 focus:ring-amber-400"
              />
              <div className="text-xs">
                <span className="font-semibold text-white block">
                  {t('liveMap.startWhenMoving') || 'Start sharing when I start moving'}
                </span>
                <span className="text-[11px] text-stone-400 leading-normal block mt-0.5">
                  {t('liveMap.startWhenMovingDesc') || 'Protects your home privacy by delaying location sharing until you move > 300m.'}
                </span>
              </div>
            </label>

            {/* Sharing Mode Options */}
            <div className="space-y-2">
              <button
                disabled={actionLoading}
                onClick={() => handleChangeMode('live')}
                className="w-full bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs py-3 rounded-2xl transition-colors shadow-lg flex items-center justify-center space-x-2"
              >
                <Eye className="w-4 h-4" />
                <span>{t('liveMap.shareLive') || 'Share live location (exact position)'}</span>
              </button>

              <button
                disabled={actionLoading}
                onClick={() => handleChangeMode('approximate')}
                className="w-full bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold text-xs py-2.5 rounded-2xl transition-colors border border-stone-700 flex items-center justify-center space-x-2"
              >
                <Compass className="w-4 h-4 text-amber-400" />
                <span>{t('liveMap.shareApproximate') || 'Share approximate location (~500m)'}</span>
              </button>

              <button
                disabled={actionLoading}
                onClick={() => handleChangeMode('eta_only')}
                className="w-full bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold text-xs py-2.5 rounded-2xl transition-colors border border-stone-700 flex items-center justify-center space-x-2"
              >
                <Clock className="w-4 h-4 text-emerald-400" />
                <span>{t('liveMap.shareEtaOnly') || 'Share only my ETA (no map dot)'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowConsentModal(false)}
                className="w-full text-stone-400 hover:text-white text-xs py-2 transition-colors font-medium"
              >
                {t('liveMap.notNow') || 'Not now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
