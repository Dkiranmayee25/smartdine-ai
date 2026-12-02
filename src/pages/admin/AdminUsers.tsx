import React, { useState, useEffect } from 'react';
import {
  Users,
  Shield,
  ShieldCheck,
  Ban,
  CheckCircle,
  KeyRound,
  Trash2,
  AlertCircle,
  Search,
  RefreshCw
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.js';

export const AdminUsers: React.FC = () => {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await api.adminGetUsers();
      setUsers(data);
    } catch (err: any) {
      console.warn('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const showMsg = (text: string, type: 'success' | 'error' = 'success') => {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleToggleRole = async (userId: string, currentRole: 'user' | 'admin') => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    try {
      await api.adminUpdateUserRole(userId, newRole);
      showMsg(`User role updated to ${newRole}.`);
      loadUsers();
    } catch (err: any) {
      showMsg(err.message || 'Failed to update role', 'error');
    }
  };

  const handleToggleStatus = async (userId: string, currentStatus: 'active' | 'suspended') => {
    const newStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
    try {
      await api.adminUpdateUserStatus(userId, newStatus);
      showMsg(`User account is now ${newStatus}.`);
      loadUsers();
    } catch (err: any) {
      showMsg(err.message || 'Failed to update status', 'error');
    }
  };

  const handleRevokeSessions = async (userId: string) => {
    try {
      await api.adminRevokeUserSessions(userId);
      showMsg('All active user sessions have been revoked.');
    } catch (err: any) {
      showMsg(err.message || 'Failed to revoke sessions', 'error');
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (!window.confirm(`Are you sure you want to delete user "${userName}"?`)) return;
    try {
      await api.adminDeleteUser(userId);
      showMsg(`User "${userName}" was deleted.`);
      loadUsers();
    } catch (err: any) {
      showMsg(err.message || 'Failed to delete user', 'error');
    }
  };

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.id?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-800">
        <div>
          <h2 className="font-serif text-2xl font-bold text-white">Users & Role Access</h2>
          <p className="text-xs text-stone-400 mt-1">
            Manage permissions, suspend fraudulent profiles, revoke sessions, and review activity
          </p>
        </div>
        <button
          onClick={loadUsers}
          className="p-2 rounded-xl bg-stone-900 hover:bg-stone-850 text-stone-300 hover:text-white border border-stone-800 transition-colors text-xs flex items-center space-x-1.5 self-start cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh Users</span>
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

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3 pointer-events-none" />
        <input
          type="text"
          placeholder="Filter by name, email, or user ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
        />
      </div>

      {/* Users Table */}
      <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950 text-stone-400 uppercase text-[10px] tracking-wider border-b border-stone-800">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Account Status</th>
                <th className="px-4 py-3">Reservations</th>
                <th className="px-4 py-3">Reviews</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800 text-stone-300">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-stone-500">
                    Loading users...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-stone-500">
                    No users match your search.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => {
                  const isSelf = currentAdmin?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-stone-850/60 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white flex items-center space-x-1.5">
                          <span>{u.name}</span>
                          {isSelf && (
                            <span className="text-[10px] text-amber-400 font-mono">(You)</span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-400">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        {u.role === 'admin' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center space-x-1 w-max">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Administrator</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-stone-800 text-stone-400 border border-stone-700 w-max">
                            Standard User
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {u.status === 'suspended' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-500/15 text-rose-300 border border-rose-500/30">
                            Suspended
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-stone-300">
                        {u.reservationCount ?? 0}
                      </td>
                      <td className="px-4 py-3 font-mono text-stone-300">
                        {u.reviewCount ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => handleToggleRole(u.id, u.role)}
                            disabled={isSelf && u.role === 'admin'}
                            className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-750 text-stone-200 text-[11px] disabled:opacity-30"
                            title={u.role === 'admin' ? 'Demote to User' : 'Promote to Admin'}
                          >
                            {u.role === 'admin' ? 'Demote' : 'Promote'}
                          </button>
                          <button
                            onClick={() => handleToggleStatus(u.id, u.status)}
                            disabled={isSelf}
                            className={`p-1 rounded text-[11px] disabled:opacity-30 ${
                              u.status === 'suspended'
                                ? 'bg-emerald-950 text-emerald-400 hover:bg-emerald-900'
                                : 'bg-stone-800 text-amber-400 hover:bg-stone-750'
                            }`}
                            title={u.status === 'suspended' ? 'Unsuspend' : 'Suspend Account'}
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleRevokeSessions(u.id)}
                            className="p-1 rounded bg-stone-800 hover:bg-stone-750 text-sky-400 text-[11px]"
                            title="Revoke all active sessions"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u.id, u.name)}
                            disabled={isSelf}
                            className="p-1 rounded bg-stone-800 hover:bg-rose-950 text-rose-400 text-[11px] disabled:opacity-30"
                            title="Delete User"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
      </div>
    </div>
  );
};
