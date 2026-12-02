import React, { useState, useEffect } from 'react';
import {
  Settings,
  Save,
  CheckCircle,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Bell,
  Compass,
  Sparkles,
  CalendarCheck,
  Mic,
  Megaphone
} from 'lucide-react';
import { ApplicationSettings } from '../../types/index.js';
import { api } from '../../api/client.js';

export const AdminSettings: React.FC = () => {
  const [settings, setSettings] = useState<ApplicationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Form local state
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [defaultRadius, setDefaultRadius] = useState(15);
  const [flagNotifications, setFlagNotifications] = useState(true);
  const [flagAssistant, setFlagAssistant] = useState(true);
  const [flagReservations, setFlagReservations] = useState(true);
  const [flagVoice, setFlagVoice] = useState(true);

  // Notification limits
  const [maxPerDay, setMaxPerDay] = useState(3);
  const [quietStart, setQuietStart] = useState('22:00');
  const [quietEnd, setQuietEnd] = useState('08:00');
  const [minGap, setMinGap] = useState(2);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.6);

  // Meal Slots & Weather Notification Configuration
  const [mealSlotsEnabled, setMealSlotsEnabled] = useState(true);
  const [weatherAlertsGlobal, setWeatherAlertsGlobal] = useState(true);
  const [slotsConfig, setSlotsConfig] = useState<Record<string, { startHour: number; endHour: number; enabled: boolean }>>({
    breakfast: { startHour: 7.5, endHour: 9.5, enabled: true },
    brunch: { startHour: 10.5, endHour: 11.5, enabled: true },
    lunch: { startHour: 12.0, endHour: 13.5, enabled: true },
    snacks_tea: { startHour: 16.5, endHour: 18.0, enabled: true },
    dinner: { startHour: 19.0, endHour: 21.0, enabled: true },
    late_night: { startHour: 22.0, endHour: 23.5, enabled: false }
  });

  // Banner
  const [bannerEnabled, setBannerEnabled] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');
  const [bannerType, setBannerType] = useState<'info' | 'warning' | 'alert'>('info');

  // Live Discovery Telemetry (A1)
  const [liveMetrics, setLiveMetrics] = useState<any>(null);
  const [isPurging, setIsPurging] = useState(false);
  const [isTogglingCatalogue, setIsTogglingCatalogue] = useState(false);

  const loadLiveMetrics = async () => {
    try {
      const data = await api.getLiveAdminMetrics();
      setLiveMetrics(data);
    } catch {}
  };

  const loadSettings = async () => {
    setLoading(true);
    try {
      const data = await api.adminGetSettings();
      setSettings(data);
      setMaintenanceMode(data.maintenanceMode);
      setDefaultRadius(data.defaultSearchRadius);
      setFlagNotifications(data.featureFlags.liveNotifications);
      setFlagAssistant(data.featureFlags.aiAssistant);
      setFlagReservations(data.featureFlags.reservations);
      setFlagVoice(data.featureFlags.voiceSearch);

      setMaxPerDay(data.notificationLimits.maxPerUserPerDay);
      setQuietStart(data.notificationLimits.quietHoursStart);
      setQuietEnd(data.notificationLimits.quietHoursEnd);
      setMinGap(data.notificationLimits.minGapHours);
      setConfidenceThreshold(data.notificationLimits.confidenceThreshold);

      if (data.mealSlotsConfig) {
        setMealSlotsEnabled(data.mealSlotsConfig.enabled !== false);
        setWeatherAlertsGlobal(data.mealSlotsConfig.weatherAlertsEnabled !== false);
        if (data.mealSlotsConfig.slots) {
          setSlotsConfig((prev) => ({
            ...prev,
            ...data.mealSlotsConfig!.slots
          }));
        }
      }

      setBannerEnabled(data.announcementBanner.enabled);
      setBannerMsg(data.announcementBanner.message);
      setBannerType(data.announcementBanner.type);
    } catch (err) {
      console.warn('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    loadLiveMetrics();
  }, []);

  const handlePurgeCache = async () => {
    setIsPurging(true);
    try {
      await api.purgeLiveCache();
      await loadLiveMetrics();
      setMsg({ text: 'Live discovery cache successfully purged.', type: 'success' });
    } catch {
      setMsg({ text: 'Failed to purge live discovery cache.', type: 'error' });
    } finally {
      setIsPurging(false);
    }
  };

  const handleToggleCatalogueMode = async (enabled: boolean) => {
    setIsTogglingCatalogue(true);
    try {
      await api.toggleLiveCatalogueMode(enabled);
      await loadLiveMetrics();
      setMsg({
        text: enabled ? 'Forced Catalogue-Only mode enabled.' : 'Live Google Provider mode enabled.',
        type: 'success'
      });
    } catch {
      setMsg({ text: 'Failed to toggle catalogue mode.', type: 'error' });
    } finally {
      setIsTogglingCatalogue(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await api.adminUpdateSettings({
        maintenanceMode,
        defaultSearchRadius: defaultRadius,
        featureFlags: {
          liveNotifications: flagNotifications,
          aiAssistant: flagAssistant,
          reservations: flagReservations,
          voiceSearch: flagVoice
        },
        notificationLimits: {
          maxPerUserPerDay: maxPerDay,
          quietHoursStart: quietStart,
          quietHoursEnd: quietEnd,
          minGapHours: minGap,
          confidenceThreshold
        },
        mealSlotsConfig: {
          enabled: mealSlotsEnabled,
          weatherAlertsEnabled: weatherAlertsGlobal,
          slots: slotsConfig as any
        },
        announcementBanner: {
          enabled: bannerEnabled,
          message: bannerMsg,
          type: bannerType
        }
      });
      setMsg({ text: 'Application configuration saved successfully.', type: 'success' });
      setTimeout(() => setMsg(null), 4000);
      loadSettings();
    } catch (err: any) {
      setMsg({ text: err.message || 'Failed to save settings', type: 'error' });
      setTimeout(() => setMsg(null), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-stone-500 text-xs">Loading application configuration...</div>;
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="pb-4 border-b border-stone-800">
        <h2 className="font-serif text-2xl font-bold text-white">Application Settings & Configuration</h2>
        <p className="text-xs text-stone-400 mt-1">
          Global runtime feature flags, notification rate thresholds, banners, and search parameters
        </p>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center space-x-2 ${
            msg.type === 'success'
              ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/60 border border-rose-500/40 text-rose-300'
          }`}
        >
          {msg.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Feature Flags Section */}
        <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4">
          <h3 className="font-serif font-bold text-sm text-white">System Feature Flags</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="flex items-center justify-between p-3 rounded-xl bg-stone-850 cursor-pointer">
              <span className="text-stone-300">Live Context Notifications</span>
              <input
                type="checkbox"
                checked={flagNotifications}
                onChange={(e) => setFlagNotifications(e.target.checked)}
                className="w-4 h-4 rounded text-amber-500 bg-stone-900 border-stone-700"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-stone-850 cursor-pointer">
              <span className="text-stone-300">SmartDine AI Assistant</span>
              <input
                type="checkbox"
                checked={flagAssistant}
                onChange={(e) => setFlagAssistant(e.target.checked)}
                className="w-4 h-4 rounded text-amber-500 bg-stone-900 border-stone-700"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-stone-850 cursor-pointer">
              <span className="text-stone-300">Table Reservations Engine</span>
              <input
                type="checkbox"
                checked={flagReservations}
                onChange={(e) => setFlagReservations(e.target.checked)}
                className="w-4 h-4 rounded text-amber-500 bg-stone-900 border-stone-700"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-stone-850 cursor-pointer">
              <span className="text-stone-300">Voice Speech Input (Web Speech)</span>
              <input
                type="checkbox"
                checked={flagVoice}
                onChange={(e) => setFlagVoice(e.target.checked)}
                className="w-4 h-4 rounded text-amber-500 bg-stone-900 border-stone-700"
              />
            </label>
          </div>
        </div>

        {/* Global Search Radius & Maintenance */}
        <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4">
          <h3 className="font-serif font-bold text-sm text-white">Search Defaults</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-stone-300 mb-1">Default Search Radius (km)</label>
              <input
                type="number"
                min="1"
                max="50"
                value={defaultRadius}
                onChange={(e) => setDefaultRadius(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-stone-850 self-end">
              <div>
                <span className="text-stone-300 block font-medium">Maintenance Mode</span>
                <span className="text-[11px] text-stone-400">Restricts public access</span>
              </div>
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="w-4 h-4 rounded text-rose-500 bg-stone-900 border-stone-700"
              />
            </div>
          </div>
        </div>

        {/* Global Notification Rate Limits */}
        <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4">
          <h3 className="font-serif font-bold text-sm text-white">Notification Frequency & Quiet Hours</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-stone-300 mb-1">Max Per User Per Day</label>
              <input
                type="number"
                min="1"
                max="10"
                value={maxPerDay}
                onChange={(e) => setMaxPerDay(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
              />
            </div>
            <div>
              <label className="block text-stone-300 mb-1">Default Quiet Start</label>
              <input
                type="time"
                value={quietStart}
                onChange={(e) => setQuietStart(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
              />
            </div>
            <div>
              <label className="block text-stone-300 mb-1">Default Quiet End</label>
              <input
                type="time"
                value={quietEnd}
                onChange={(e) => setQuietEnd(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
              />
            </div>
          </div>
        </div>

        {/* Meal Slot Windows & Scheduler Kill Switch */}
        <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-stone-800">
            <div>
              <h3 className="font-serif font-bold text-sm text-white">Meal-Slot Scheduler & Weather Engine</h3>
              <p className="text-[11px] text-stone-400">Server-side scheduled notifications (ticks every 5 mins, checks local IANA time)</p>
            </div>
            <div className="flex items-center space-x-4 text-xs">
              <label className="flex items-center space-x-2 text-stone-300 cursor-pointer">
                <span>Scheduler Active</span>
                <input
                  type="checkbox"
                  checked={mealSlotsEnabled}
                  onChange={(e) => setMealSlotsEnabled(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-500 bg-stone-850 border-stone-700"
                />
              </label>
              <label className="flex items-center space-x-2 text-stone-300 cursor-pointer">
                <span>Weather Adjustments</span>
                <input
                  type="checkbox"
                  checked={weatherAlertsGlobal}
                  onChange={(e) => setWeatherAlertsGlobal(e.target.checked)}
                  className="w-4 h-4 rounded text-sky-400 bg-stone-850 border-stone-700"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {[
              { key: 'breakfast', label: 'Breakfast', defaultHours: '07:30 - 09:30' },
              { key: 'brunch', label: 'Weekend Brunch', defaultHours: '10:30 - 11:30' },
              { key: 'lunch', label: 'Lunch', defaultHours: '12:00 - 13:30' },
              { key: 'snacks_tea', label: 'Snacks & Tea', defaultHours: '16:30 - 18:00' },
              { key: 'dinner', label: 'Dinner', defaultHours: '19:00 - 21:00' },
              { key: 'late_night', label: 'Late Night', defaultHours: '22:00 - 23:30' }
            ].map((slot) => {
              const conf = slotsConfig[slot.key] || { startHour: 7.5, endHour: 9.5, enabled: true };
              return (
                <div key={slot.key} className="p-3 rounded-xl bg-stone-850 border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-stone-200">{slot.label}</span>
                    <input
                      type="checkbox"
                      checked={conf.enabled}
                      onChange={(e) => {
                        setSlotsConfig((prev) => ({
                          ...prev,
                          [slot.key]: { ...conf, enabled: e.target.checked }
                        }));
                      }}
                      className="w-4 h-4 rounded text-amber-500 bg-stone-900 border-stone-700"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-stone-400 block">Start Hr:</span>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="23.5"
                        value={conf.startHour}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setSlotsConfig((prev) => ({
                            ...prev,
                            [slot.key]: { ...conf, startHour: val }
                          }));
                        }}
                        className="w-full px-2 py-1 rounded bg-stone-900 border border-stone-750 text-white"
                      />
                    </div>
                    <div>
                      <span className="text-stone-400 block">End Hr:</span>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="24"
                        value={conf.endHour}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setSlotsConfig((prev) => ({
                            ...prev,
                            [slot.key]: { ...conf, endHour: val }
                          }));
                        }}
                        className="w-full px-2 py-1 rounded bg-stone-900 border border-stone-750 text-white"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Global Announcement Banner */}
        <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-stone-800">
            <h3 className="font-serif font-bold text-sm text-white flex items-center space-x-2">
              <Megaphone className="w-4 h-4 text-amber-500" />
              <span>Announcement Banner</span>
            </h3>
            <label className="flex items-center space-x-2 text-xs text-stone-300 cursor-pointer">
              <span>Enabled</span>
              <input
                type="checkbox"
                checked={bannerEnabled}
                onChange={(e) => setBannerEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-amber-500 bg-stone-850 border-stone-700"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div className="sm:col-span-3">
              <label className="block text-stone-300 mb-1">Banner Message Text</label>
              <input
                type="text"
                placeholder="e.g. Special weekend food festival across Bengaluru!"
                value={bannerMsg}
                onChange={(e) => setBannerMsg(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
              />
            </div>
            <div>
              <label className="block text-stone-300 mb-1">Style Type</label>
              <select
                value={bannerType}
                onChange={(e) => setBannerType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white cursor-pointer"
              >
                <option value="info">Info (Blue)</option>
                <option value="warning">Warning (Amber)</option>
                <option value="alert">Alert (Rose)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Live Discovery & Cost / Cache Control Panel (A1) */}
        <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-stone-800">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <h3 className="font-serif font-bold text-sm text-white">Live Discovery Telemetry & Cost Control</h3>
            </div>
            {liveMetrics && (
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                liveMetrics.isBudgetAlert ? 'bg-rose-950 text-rose-300 border border-rose-600/50' : 'bg-emerald-950 text-emerald-300 border border-emerald-600/50'
              }`}>
                {liveMetrics.isBudgetAlert ? 'Budget Alert (>80%)' : 'Healthy Quota'}
              </span>
            )}
          </div>

          {liveMetrics ? (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-stone-850 border border-stone-800">
                  <span className="text-[10px] text-stone-400 block uppercase">Cache Hit Rate</span>
                  <span className="text-lg font-bold text-emerald-400 font-mono">{liveMetrics.hitRatePercent}%</span>
                  <span className="text-[10px] text-stone-500 block">{liveMetrics.cacheHits} / {liveMetrics.totalRequests} reqs</span>
                </div>
                <div className="p-3 rounded-xl bg-stone-850 border border-stone-800">
                  <span className="text-[10px] text-stone-400 block uppercase">Upstream Calls Today</span>
                  <span className="text-lg font-bold text-amber-400 font-mono">{liveMetrics.upstreamCallsToday} / {liveMetrics.dailyBudgetCalls}</span>
                  <span className="text-[10px] text-stone-500 block">{liveMetrics.budgetUsedPercent}% of daily quota</span>
                </div>
                <div className="p-3 rounded-xl bg-stone-850 border border-stone-800">
                  <span className="text-[10px] text-stone-400 block uppercase">Estimated Cost Today</span>
                  <span className="text-lg font-bold text-white font-mono">${liveMetrics.estimatedCostTodayUsd}</span>
                  <span className="text-[10px] text-stone-500 block">@ $32/1k calls</span>
                </div>
                <div className="p-3 rounded-xl bg-stone-850 border border-stone-800">
                  <span className="text-[10px] text-stone-400 block uppercase">Active Geo-Cells</span>
                  <span className="text-lg font-bold text-purple-400 font-mono">{liveMetrics.activeGeoCellsCount}</span>
                  <span className="text-[10px] text-stone-500 block">{liveMetrics.activeClientSubscriptions} SSE subscribers</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="flex items-center space-x-2 cursor-pointer text-stone-300">
                  <input
                    type="checkbox"
                    checked={liveMetrics.forceCatalogueOnly}
                    onChange={(e) => handleToggleCatalogueMode(e.target.checked)}
                    disabled={isTogglingCatalogue}
                    className="w-4 h-4 rounded text-amber-500 bg-stone-850 border-stone-750"
                  />
                  <span>Force Catalogue-Only Mode (Bypass upstream API calls)</span>
                </label>

                <button
                  type="button"
                  onClick={handlePurgeCache}
                  disabled={isPurging}
                  className="px-3 py-1.5 rounded-xl bg-rose-950 hover:bg-rose-900 border border-rose-800 text-rose-200 text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isPurging ? 'Purging Cache...' : 'Purge Live Geo-Cache'}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-stone-400">Loading telemetry data...</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="w-full py-3 px-6 rounded-2xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs shadow-xl shadow-amber-600/20 transition-all flex items-center justify-center space-x-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Saving Configurations...' : 'Save Application Settings'}</span>
        </button>
      </form>
    </div>
  );
};
