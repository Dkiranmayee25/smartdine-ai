import React, { useState, useEffect } from 'react';
import {
  CalendarCheck,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  UserCheck,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { api } from '../../api/client.js';

export const AdminReservations: React.FC = () => {
  const [reservations, setReservations] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadReservations = async () => {
    setLoading(true);
    try {
      const res = await api.adminGetReservations({
        status: statusFilter || undefined,
        page,
        limit: 25
      });
      setReservations(res.reservations);
      setTotal(res.total);
    } catch (err) {
      console.warn('Failed to load reservations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReservations();
  }, [statusFilter, page]);

  const showMsg = (text: string, type: 'success' | 'error' = 'success') => {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      await api.adminUpdateReservation(id, newStatus);
      showMsg(`Reservation marked as ${newStatus}.`);
      loadReservations();
    } catch (err: any) {
      showMsg(err.message || 'Failed to update reservation', 'error');
    }
  };

  const filtered = reservations.filter((r) => {
    const q = search.toLowerCase();
    return (
      r.confirmationCode?.toLowerCase().includes(q) ||
      r.restaurantName?.toLowerCase().includes(q) ||
      r.guestName?.toLowerCase().includes(q) ||
      r.guestEmail?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-800">
        <div>
          <h2 className="font-serif text-2xl font-bold text-white">Table Reservations Oversight</h2>
          <p className="text-xs text-stone-400 mt-1">
            Monitor real-time bookings, update seating statuses, and handle customer changes
          </p>
        </div>
        <button
          onClick={loadReservations}
          className="p-2 rounded-xl bg-stone-900 hover:bg-stone-850 text-stone-300 hover:text-white border border-stone-800 transition-colors text-xs flex items-center space-x-1.5 self-start cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh Bookings</span>
        </button>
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

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="flex-1 relative w-full">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by code, restaurant, or guest name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-300 focus:outline-none focus:border-amber-500 cursor-pointer"
        >
          <option value="">All Statuses ({total})</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="no_show">No Show</option>
        </select>
      </div>

      {/* Reservations Table */}
      <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950 text-stone-400 uppercase text-[10px] tracking-wider border-b border-stone-800">
              <tr>
                <th className="px-4 py-3">Code & Restaurant</th>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Date & Time</th>
                <th className="px-4 py-3">Party Size</th>
                <th className="px-4 py-3">Table</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800 text-stone-300">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-stone-500">
                    Loading reservations...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-stone-500">
                    No reservations match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const targetId = r.reservationId || r.id;
                  return (
                    <tr key={targetId} className="hover:bg-stone-850/60 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-mono text-amber-400 font-bold block">
                          {r.confirmationCode}
                        </span>
                        <span className="font-semibold text-white block truncate max-w-xs">
                          {r.restaurantName}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-white font-medium">{r.guestName}</div>
                        <div className="text-[11px] text-stone-400">{r.guestEmail}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-white">{r.date}</div>
                        <div className="text-[11px] text-stone-400">{r.timeSlot}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-stone-200">
                        {r.partySize} guests
                      </td>
                      <td className="px-4 py-3 text-stone-300 text-[11px]">
                        {r.tableNumber || 'Floor seating'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            r.status === 'confirmed'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : r.status === 'completed'
                              ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                              : r.status === 'cancelled'
                              ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                              : 'bg-stone-800 text-stone-400 border border-stone-700'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => handleUpdateStatus(targetId, 'completed')}
                            title="Mark as Completed"
                            className="p-1 rounded bg-stone-800 hover:bg-sky-900 text-sky-400 text-[11px]"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(targetId, 'cancelled')}
                            title="Mark as Cancelled"
                            className="p-1 rounded bg-stone-800 hover:bg-rose-900 text-rose-400 text-[11px]"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(targetId, 'no_show')}
                            title="Mark as No Show"
                            className="p-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-400 text-[11px]"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div className="p-3 bg-stone-950 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400">
          <span>Showing {filtered.length} of {total} reservations</span>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1 rounded-lg bg-stone-900 border border-stone-800 disabled:opacity-40 hover:bg-stone-850"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page * 25 >= total}
              className="px-3 py-1 rounded-lg bg-stone-900 border border-stone-800 disabled:opacity-40 hover:bg-stone-850"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
