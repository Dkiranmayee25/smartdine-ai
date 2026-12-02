import React, { useState, useEffect } from 'react';
import {
  Star,
  ShieldAlert,
  Trash2,
  Search,
  Filter,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  MessageSquare
} from 'lucide-react';
import { api } from '../../api/client.js';

export const AdminReviews: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<'reviews' | 'dietary'>('reviews');
  const [reviews, setReviews] = useState<any[]>([]);
  const [dietaryReports, setDietaryReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeSubTab === 'reviews') {
        const res = await api.adminGetReviews({
          search: search || undefined,
          flaggedOnly,
          limit: 50
        });
        setReviews(res.reviews);
      } else {
        const res = await api.adminGetDietaryReports({ limit: 50 });
        setDietaryReports(res.reports);
      }
    } catch (err) {
      console.warn('Failed to load review data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeSubTab, search, flaggedOnly]);

  const showMsg = (text: string, type: 'success' | 'error' = 'success') => {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleDeleteReview = async (reviewId: string, restaurantId?: string) => {
    if (!window.confirm('Delete this review permanently?')) return;
    try {
      await api.adminDeleteReview(reviewId, restaurantId);
      showMsg('Review deleted successfully.');
      loadData();
    } catch (err: any) {
      showMsg(err.message || 'Failed to delete review', 'error');
    }
  };

  const handleDeleteDietaryReport = async (reportId: string) => {
    if (!window.confirm('Delete this dietary safety report?')) return;
    try {
      await api.adminDeleteDietaryReport(reportId);
      showMsg('Dietary report removed.');
      loadData();
    } catch (err: any) {
      showMsg(err.message || 'Failed to delete dietary report', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-800">
        <div>
          <h2 className="font-serif text-2xl font-bold text-white">Review & Safety Moderation</h2>
          <p className="text-xs text-stone-400 mt-1">
            Audit customer ratings, remove abusive comments, and inspect user dietary safety alerts
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveSubTab('reviews')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center space-x-1.5 ${
              activeSubTab === 'reviews'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-stone-900 text-stone-400 border border-stone-800 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Customer Reviews</span>
          </button>
          <button
            onClick={() => setActiveSubTab('dietary')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center space-x-1.5 ${
              activeSubTab === 'dietary'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'bg-stone-900 text-stone-400 border border-stone-800 hover:text-white'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Dietary Safety Reports</span>
          </button>
        </div>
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

      {activeSubTab === 'reviews' ? (
        <>
          {/* Reviews Filters */}
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="flex-1 relative w-full">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by restaurant name, author, or comment words..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <label className="flex items-center space-x-2 text-xs text-stone-300 bg-stone-900 border border-stone-800 px-3.5 py-2.5 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={flaggedOnly}
                onChange={(e) => setFlaggedOnly(e.target.checked)}
                className="w-4 h-4 rounded text-amber-500 bg-stone-850 border-stone-700"
              />
              <span>Flagged (Low ratings or safety alerts)</span>
            </label>
          </div>

          {/* Reviews List */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-950 text-stone-400 uppercase text-[10px] tracking-wider border-b border-stone-800">
                  <tr>
                    <th className="px-4 py-3">Restaurant</th>
                    <th className="px-4 py-3">Rating</th>
                    <th className="px-4 py-3">Author</th>
                    <th className="px-4 py-3">Review Comment</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800 text-stone-300">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="text-center py-10 text-stone-500">
                        Loading reviews...
                      </td>
                    </tr>
                  ) : reviews.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-10 text-stone-500">
                        No reviews found.
                      </td>
                    </tr>
                  ) : (
                    reviews.map((rev) => (
                      <tr key={rev.id} className="hover:bg-stone-850/60 transition-colors">
                        <td className="px-4 py-3 font-semibold text-white max-w-xs truncate">
                          {rev.restaurantName || 'Restaurant'}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center space-x-1 text-amber-400 font-bold">
                            <Star className="w-3.5 h-3.5 fill-amber-400" />
                            <span>{rev.rating}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3 text-stone-400">
                          {rev.author}
                        </td>
                        <td className="px-4 py-3 text-stone-300 max-w-md">
                          <p className="line-clamp-2">{rev.comment}</p>
                          {rev.dietarySafetyReport && (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                              Dietary Alert Attached: {rev.dietarySafetyReport.dietaryRequirement}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-stone-500 text-[11px]">
                          {new Date(rev.date).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => handleDeleteReview(rev.id, rev.restaurantId)}
                            title="Delete review"
                            className="p-1.5 rounded bg-stone-800 hover:bg-rose-950 text-rose-400 text-xs transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Dietary Reports Tab */
        <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-950 text-stone-400 uppercase text-[10px] tracking-wider border-b border-stone-800">
                <tr>
                  <th className="px-4 py-3">Restaurant</th>
                  <th className="px-4 py-3">Requirement</th>
                  <th className="px-4 py-3">Reported Experience</th>
                  <th className="px-4 py-3">Cross-Contamination Risk</th>
                  <th className="px-4 py-3">Reporter</th>
                  <th className="px-4 py-3 text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800 text-stone-300">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-stone-500">
                      Loading dietary safety reports...
                    </td>
                  </tr>
                ) : dietaryReports.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-stone-500">
                      No dietary safety reports filed.
                    </td>
                  </tr>
                ) : (
                  dietaryReports.map((rep) => (
                    <tr key={rep.id} className="hover:bg-stone-850/60 transition-colors">
                      <td className="px-4 py-3 font-semibold text-white">
                        {rep.restaurantName}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          {rep.dietaryRequirement}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-stone-200">
                          {rep.experience?.replace(/_/g, ' ')}
                        </div>
                        {rep.notes && (
                          <p className="text-[11px] text-stone-400 mt-0.5 max-w-sm line-clamp-2">
                            {rep.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            rep.crossContaminationRisk === 'high'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : 'bg-stone-800 text-stone-400 border border-stone-700'
                          }`}
                        >
                          {rep.crossContaminationRisk || 'unknown'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-stone-400 text-[11px]">
                        {rep.userName || 'Anonymous'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDeleteDietaryReport(rep.id)}
                          title="Delete report"
                          className="p-1.5 rounded bg-stone-800 hover:bg-rose-950 text-rose-400 text-xs transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
