import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Search,
  Download,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronRight,
  Filter,
  RefreshCw
} from 'lucide-react';
import { AuditLogEntry } from '../../types/index.js';
import { api } from '../../api/client.js';

export const AdminAuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [actorEmail, setActorEmail] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await api.adminGetAuditLogs({
        actorEmail: actorEmail || undefined,
        action: actionFilter || undefined,
        page,
        limit: 30
      });
      setLogs(res.logs);
      setTotal(res.total);
    } catch (err) {
      console.warn('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [actorEmail, actionFilter, page]);

  const handleExportCsv = async () => {
    try {
      const csv = await api.adminExportAuditLogsCsv({
        actorEmail: actorEmail || undefined,
        action: actionFilter || undefined
      });
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smartdine-audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.warn('Failed to export CSV:', err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-800">
        <div>
          <h2 className="font-serif text-2xl font-bold text-white">Append-Only Audit Logs</h2>
          <p className="text-xs text-stone-400 mt-1">
            Immutable tracking of administrative actions, user role mutations, restaurant merges, and sensitive security events
          </p>
        </div>
        <div className="flex items-center space-x-2.5">
          <button
            onClick={loadLogs}
            className="p-2 rounded-xl bg-stone-900 hover:bg-stone-850 text-stone-300 hover:text-white border border-stone-800 transition-colors text-xs flex items-center space-x-1 cursor-pointer"
            title="Refresh logs"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-850 text-stone-200 hover:text-amber-300 border border-stone-800 transition-colors text-xs font-semibold flex items-center space-x-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-500" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="flex-1 relative w-full">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by actor email..."
            value={actorEmail}
            onChange={(e) => {
              setActorEmail(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        <select
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-300 focus:outline-none focus:border-amber-500 cursor-pointer"
        >
          <option value="">All Actions ({total})</option>
          <option value="login">login</option>
          <option value="demo_login">demo_login</option>
          <option value="logout">logout</option>
          <option value="create_restaurant">create_restaurant</option>
          <option value="update_restaurant">update_restaurant</option>
          <option value="archive_restaurant">archive_restaurant</option>
          <option value="merge_restaurants">merge_restaurants</option>
          <option value="update_user_role">update_user_role</option>
          <option value="update_user_status">update_user_status</option>
          <option value="delete_review">delete_review</option>
          <option value="update_settings">update_settings</option>
          <option value="trigger_backup">trigger_backup</option>
          <option value="permission_denied">permission_denied</option>
        </select>
      </div>

      {/* Audit Logs Table */}
      <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950 text-stone-400 uppercase text-[10px] tracking-wider border-b border-stone-800">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target Entity</th>
                <th className="px-4 py-3">Result</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800 text-stone-300">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-stone-500">
                    Loading audit trail...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-stone-500">
                    No audit records match your filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const isExpanded = expandedId === log.id;
                  const hasDetails = log.before || log.after || log.errorMessage;

                  return (
                    <React.Fragment key={log.id}>
                      <tr className="hover:bg-stone-850/60 transition-colors">
                        <td className="px-4 py-3 font-mono text-[11px] text-stone-400 whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-white">{log.actorEmail}</div>
                          <div className="text-[10px] text-stone-500 font-mono">{log.ip || 'local'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono px-2 py-0.5 rounded bg-stone-850 border border-stone-750 text-amber-300 text-[11px]">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-stone-300">
                          <span className="text-[11px] text-stone-400 font-mono block">
                            {log.entityType}
                          </span>
                          <span className="text-xs text-white truncate max-w-xs block">
                            {log.entityId || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {log.result === 'success' ? (
                            <span className="inline-flex items-center space-x-1 text-emerald-400 text-[11px]">
                              <CheckCircle className="w-3 h-3" />
                              <span>Success</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 text-rose-400 text-[11px]">
                              <XCircle className="w-3 h-3" />
                              <span>Failure</span>
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {hasDetails && (
                            <button
                              onClick={() => setExpandedId(isExpanded ? null : log.id)}
                              className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-750 text-stone-300 text-[11px] inline-flex items-center space-x-1"
                            >
                              <span>{isExpanded ? 'Hide' : 'Inspect'}</span>
                              {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                            </button>
                          )}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-stone-950/90 border-b border-stone-800">
                          <td colSpan={6} className="px-6 py-4 space-y-3">
                            {log.errorMessage && (
                              <div className="text-xs text-rose-400">
                                <strong>Error Message:</strong> {log.errorMessage}
                              </div>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
                              {log.before && (
                                <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                                  <span className="text-stone-400 block mb-1 font-sans text-[11px]">State Before:</span>
                                  <pre className="text-[10px] text-rose-300 overflow-x-auto whitespace-pre-wrap">
                                    {JSON.stringify(log.before, null, 2)}
                                  </pre>
                                </div>
                              )}
                              {log.after && (
                                <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                                  <span className="text-stone-400 block mb-1 font-sans text-[11px]">State After:</span>
                                  <pre className="text-[10px] text-emerald-300 overflow-x-auto whitespace-pre-wrap">
                                    {JSON.stringify(log.after, null, 2)}
                                  </pre>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div className="p-3 bg-stone-950 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400">
          <span>Showing page {page} • {total} total audit records</span>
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
              disabled={page * 30 >= total}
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
