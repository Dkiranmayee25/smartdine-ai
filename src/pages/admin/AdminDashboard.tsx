import React, { useState, useEffect } from 'react';
import {
  Users,
  Utensils,
  CalendarCheck,
  Star,
  ShieldCheck,
  Search,
  Database,
  Download,
  Plus,
  RefreshCw,
  HardDrive,
  Cpu,
  Clock,
  TrendingUp,
  AlertTriangle,
  CloudRain,
  Eye,
  Send
} from 'lucide-react';
import { api } from '../../api/client.js';

interface AdminDashboardProps {
  onNavigateTab: (tab: string) => void;
  onOpenCreateRestaurant: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigateTab,
  onOpenCreateRestaurant
}) => {
  const [stats, setStats] = useState<any>(null);
  const [notifAnalytics, setNotifAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  // Simulator state
  const [simSlot, setSimSlot] = useState<string>('lunch');
  const [simWeather, setSimWeather] = useState<string>('rain');
  const [simTemp, setSimTemp] = useState<number>(24);
  const [simIsRaining, setSimIsRaining] = useState<boolean>(true);
  const [simulating, setSimulating] = useState<boolean>(false);
  const [simResult, setSimResult] = useState<any | null>(null);

  const loadStats = async () => {
    setLoading(true);
    try {
      const [overviewData, notifData] = await Promise.all([
        api.adminGetOverview(),
        api.adminGetNotificationStats().catch(() => null)
      ]);
      setStats(overviewData);
      setNotifAnalytics(notifData);
    } catch (err) {
      console.warn('Failed to load admin stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleTriggerBackup = async () => {
    try {
      const res = await api.adminTriggerBackup();
      setBackupMsg(`Backup created: ${res.backupFile}`);
      setTimeout(() => setBackupMsg(null), 5000);
      loadStats();
    } catch (err) {
      setBackupMsg(`Backup failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setTimeout(() => setBackupMsg(null), 5000);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center space-x-3 text-stone-400">
        <RefreshCw className="w-5 h-5 animate-spin text-amber-500" />
        <span>Loading system analytics...</span>
      </div>
    );
  }

  const totals = stats?.totals || {};
  const reservations = stats?.reservations || {};
  const system = stats?.systemStatus || {};

  return (
    <div className="space-y-6">
      {/* Top Banner / Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-800">
        <div>
          <h2 className="font-serif text-2xl font-bold text-white">System Overview & Analytics</h2>
          <p className="text-xs text-stone-400 mt-1">
            Real-time operations, database health, and restaurant catalog governance
          </p>
        </div>
        <div className="flex items-center space-x-2.5">
          <button
            onClick={loadStats}
            className="p-2 rounded-xl bg-stone-900 hover:bg-stone-850 text-stone-300 hover:text-white border border-stone-800 transition-colors text-xs flex items-center space-x-1 cursor-pointer"
            title="Refresh statistics"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={handleTriggerBackup}
            className="px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-850 text-stone-200 hover:text-amber-300 border border-stone-800 transition-colors text-xs flex items-center space-x-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-500" />
            <span>Create Backup</span>
          </button>
          <button
            onClick={onOpenCreateRestaurant}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition-colors flex items-center space-x-1.5 shadow-lg shadow-amber-600/20 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Restaurant</span>
          </button>
        </div>
      </div>

      {backupMsg && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
          {backupMsg}
        </div>
      )}

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigateTab('restaurants')}
          className="p-4 rounded-2xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all cursor-pointer group space-y-2"
        >
          <div className="flex items-center justify-between text-stone-400">
            <span className="text-xs font-medium">Catalog Restaurants</span>
            <Utensils className="w-4 h-4 text-amber-500 group-hover:scale-110 transition-transform" />
          </div>
          <div className="font-serif text-2xl font-bold text-white">
            {totals.restaurants ?? 0}
          </div>
          <div className="text-[11px] text-stone-400 flex items-center space-x-1.5">
            <span className="text-emerald-400 font-semibold">{totals.activeRestaurants ?? 0} active</span>
            <span>•</span>
            <span className="text-stone-500">{totals.archivedRestaurants ?? 0} archived</span>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('users')}
          className="p-4 rounded-2xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all cursor-pointer group space-y-2"
        >
          <div className="flex items-center justify-between text-stone-400">
            <span className="text-xs font-medium">Registered Users</span>
            <Users className="w-4 h-4 text-sky-400 group-hover:scale-110 transition-transform" />
          </div>
          <div className="font-serif text-2xl font-bold text-white">
            {totals.users ?? 0}
          </div>
          <div className="text-[11px] text-stone-400">
            <span className="text-sky-300 font-semibold">+{stats?.newUsersThisWeek ?? 0} this week</span>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('reservations')}
          className="p-4 rounded-2xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all cursor-pointer group space-y-2"
        >
          <div className="flex items-center justify-between text-stone-400">
            <span className="text-xs font-medium">Table Reservations</span>
            <CalendarCheck className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
          </div>
          <div className="font-serif text-2xl font-bold text-white">
            {totals.reservations ?? 0}
          </div>
          <div className="text-[11px] text-stone-400 flex items-center space-x-1.5">
            <span className="text-emerald-300 font-semibold">{reservations.today ?? 0} today</span>
            <span>•</span>
            <span className="text-stone-400">{reservations.upcoming ?? 0} upcoming</span>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('reviews')}
          className="p-4 rounded-2xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all cursor-pointer group space-y-2"
        >
          <div className="flex items-center justify-between text-stone-400">
            <span className="text-xs font-medium">Customer Reviews</span>
            <Star className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
          </div>
          <div className="font-serif text-2xl font-bold text-white">
            {totals.reviews ?? 0}
          </div>
          <div className="text-[11px] text-stone-400">
            <span>Verified dining reviews</span>
          </div>
        </div>
      </div>

      {/* System Health & Top Cuisines */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* System Diagnostics Card */}
        <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-800">
            <h3 className="font-serif font-bold text-sm text-white flex items-center space-x-2">
              <HardDrive className="w-4 h-4 text-amber-500" />
              <span>System & Adapter Diagnostics</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              Operational
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-850">
              <span className="text-stone-400">Gemini AI Synthesis</span>
              <span className={`font-semibold ${system.geminiConfigured ? 'text-emerald-400' : 'text-amber-400'}`}>
                {system.geminiConfigured ? 'Active (Gemini 2.5 Flash)' : 'Mock Catalog Fallback'}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-850">
              <span className="text-stone-400">Google Places API</span>
              <span className={`font-semibold ${system.googlePlacesConfigured ? 'text-emerald-400' : 'text-stone-300'}`}>
                {system.googlePlacesConfigured ? 'Live Configured' : 'Offline Dataset Mock'}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-850">
              <span className="text-stone-400">Database Size</span>
              <span className="font-mono text-stone-200">
                {(system.dbSizeBytes / (1024 * 1024)).toFixed(2)} MB
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-850">
              <span className="text-stone-400">Server Uptime</span>
              <span className="font-mono text-stone-200">
                {Math.floor(system.uptimeSeconds / 3600)}h {Math.floor((system.uptimeSeconds % 3600) / 60)}m
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-850">
              <span className="text-stone-400">Last Snapshot Backup</span>
              <span className="text-stone-300 text-[11px]">
                {system.lastBackupTimestamp
                  ? new Date(system.lastBackupTimestamp).toLocaleDateString()
                  : 'No backup file'}
              </span>
            </div>
          </div>
        </div>

        {/* Top Demanded Cuisines */}
        <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-800">
            <h3 className="font-serif font-bold text-sm text-white flex items-center space-x-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <span>Top Searched Cuisines</span>
            </h3>
            <span className="text-[11px] text-stone-400">Demand Volume</span>
          </div>

          <div className="space-y-2">
            {(stats?.topSearchedCuisines || []).length === 0 ? (
              <p className="text-xs text-stone-500 py-4 text-center">No search activity recorded yet.</p>
            ) : (
              (stats?.topSearchedCuisines || []).map((item: any) => (
                <div key={item.cuisine} className="flex items-center justify-between p-2 rounded-xl bg-stone-850 text-xs">
                  <span className="text-stone-200 font-medium">{item.cuisine}</span>
                  <span className="px-2 py-0.5 rounded-lg bg-stone-800 text-amber-300 font-mono text-[11px]">
                    {item.count} queries
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Smart Notifications Performance & Meal Slots */}
        <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-800">
            <h3 className="font-serif font-bold text-sm text-white flex items-center space-x-2">
              <Clock className="w-4 h-4 text-sky-400" />
              <span>Zomato-Style Meal Notifications</span>
            </h3>
            <span className="text-[11px] text-stone-400">Scheduler Performance</span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-stone-850 text-center">
                <span className="text-stone-400 text-[10px] block">Open Rate</span>
                <span className="font-bold text-base text-emerald-400 font-serif">
                  {notifAnalytics?.openRate ?? stats?.notificationStats?.readRate ?? 0}%
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-stone-850 text-center">
                <span className="text-stone-400 text-[10px] block">Bookings</span>
                <span className="font-bold text-base text-amber-400 font-serif">
                  {notifAnalytics?.bookingConversion ?? 0}%
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-stone-850 text-center">
                <span className="text-stone-400 text-[10px] block">Dismiss Rate</span>
                <span className="font-bold text-base text-stone-300 font-serif">
                  {notifAnalytics?.dismissRate ?? 0}%
                </span>
              </div>
            </div>

            {/* Sent per slot */}
            <div className="p-3 rounded-xl bg-stone-850/80 space-y-1.5 text-[11px]">
              <span className="font-semibold text-stone-300 block mb-1">Delivered Per Meal Window:</span>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-stone-400">
                <div className="flex justify-between">
                  <span>Breakfast:</span>
                  <strong className="text-stone-200">{notifAnalytics?.sentPerSlot?.breakfast ?? 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Weekend Brunch:</span>
                  <strong className="text-stone-200">{notifAnalytics?.sentPerSlot?.brunch ?? 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Lunch:</span>
                  <strong className="text-stone-200">{notifAnalytics?.sentPerSlot?.lunch ?? 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Snacks / Tea:</span>
                  <strong className="text-stone-200">{notifAnalytics?.sentPerSlot?.snacks_tea ?? 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Dinner:</span>
                  <strong className="text-stone-200">{notifAnalytics?.sentPerSlot?.dinner ?? 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Late Night:</span>
                  <strong className="text-stone-200">{notifAnalytics?.sentPerSlot?.late_night ?? 0}</strong>
                </div>
              </div>
              <div className="pt-2 border-t border-stone-800 flex justify-between text-[10px] text-sky-400">
                <span>Weather-triggered: <strong>{notifAnalytics?.weatherTriggeredCount ?? 0}</strong></span>
                <span>Regular time-of-day: <strong>{notifAnalytics?.regularCount ?? 0}</strong></span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Admin "Preview as User" Notification Simulator */}
      <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4 text-xs">
        <div className="flex items-center justify-between pb-2 border-b border-stone-800">
          <div className="flex items-center space-x-2">
            <Eye className="w-4 h-4 text-amber-500" />
            <h3 className="font-serif font-bold text-sm text-white">Preview As User (Notification Simulator)</h3>
          </div>
          <span className="text-[11px] text-stone-400">Test algorithm without real dispatch</span>
        </div>

        <p className="text-[11px] text-stone-400">
          Simulate what a user would receive right now for any target meal slot and weather scenario:
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="text-[10px] text-stone-400 block mb-1">Target Slot:</label>
            <select
              value={simSlot}
              onChange={(e) => setSimSlot(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-stone-850 border border-stone-750 text-white text-xs"
            >
              <option value="breakfast">Breakfast</option>
              <option value="brunch">Weekend Brunch</option>
              <option value="lunch">Lunch</option>
              <option value="snacks_tea">Snacks & Tea</option>
              <option value="dinner">Dinner</option>
              <option value="late_night">Late Night</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] text-stone-400 block mb-1">Weather Condition:</label>
            <select
              value={simWeather}
              onChange={(e) => {
                const cond = e.target.value;
                setSimWeather(cond);
                if (cond === 'rain') {
                  setSimIsRaining(true);
                  setSimTemp(22);
                } else if (cond === 'cold') {
                  setSimIsRaining(false);
                  setSimTemp(14);
                } else if (cond === 'hot') {
                  setSimIsRaining(false);
                  setSimTemp(36);
                } else {
                  setSimIsRaining(false);
                  setSimTemp(24);
                }
              }}
              className="w-full px-2.5 py-1.5 rounded-lg bg-stone-850 border border-stone-750 text-white text-xs"
            >
              <option value="rain">Rain / Drizzle (22°C)</option>
              <option value="cold">Chilly Winter (14°C)</option>
              <option value="hot">Scorching Hot (36°C)</option>
              <option value="clear">Pleasant & Clear (24°C)</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={simulating}
              onClick={async () => {
                setSimulating(true);
                setSimResult(null);
                try {
                  const res = await api.adminPreviewSimulator({
                    targetSlot: simSlot,
                    weatherCondition: simWeather,
                    temperature: simTemp,
                    isRaining: simIsRaining
                  });
                  setSimResult(res);
                } catch (err: any) {
                  setSimResult({ error: err.message || 'Simulation failed' });
                } finally {
                  setSimulating(false);
                }
              }}
              className="w-full px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold flex items-center justify-center space-x-1.5 shadow-md shadow-amber-600/20"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{simulating ? 'Simulating...' : 'Run Simulation'}</span>
            </button>
          </div>
        </div>

        {simResult && !simResult.error && (
          <div className="p-4 rounded-xl bg-stone-850 border border-amber-500/30 space-y-2">
            <div className="flex items-center justify-between text-[11px] pb-2 border-b border-stone-800">
              <span className="text-amber-400 font-bold">{simResult.slot?.toUpperCase()} • {simResult.weatherMood?.moodTitle}</span>
              <span className="text-stone-400">Target User: {simResult.targetUser?.name}</span>
            </div>
            <div className="space-y-1">
              <span className="font-bold text-white text-xs block">{simResult.generatedTitle}</span>
              <p className="text-stone-300 text-xs italic">{simResult.generatedBody}</p>
            </div>
            <div className="pt-2 text-[11px] text-stone-400 flex flex-wrap gap-x-4 gap-y-1">
              <span>Top Pick: <strong className="text-white">{simResult.topPick?.name}</strong></span>
              <span>Matched Dish: <strong className="text-amber-300">{simResult.topPick?.matchedDish}</strong></span>
              <span>Rating: <strong className="text-amber-400">{simResult.topPick?.rating}★</strong></span>
              <span>Distance: <strong className="text-stone-200">{simResult.topPick?.distanceKm} km</strong></span>
              <span>Algorithm Score: <strong className="text-emerald-400">{simResult.topPick?.score}</strong></span>
            </div>
          </div>
        )}

        {simResult?.error && (
          <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/50 text-rose-300 text-xs">
            {simResult.error}
          </div>
        )}
      </div>
    </div>
  );
};
