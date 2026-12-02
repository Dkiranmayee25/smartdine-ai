import React, { useState, useEffect } from 'react';
import {
  Utensils,
  Search,
  Plus,
  Archive,
  RotateCcw,
  Trash2,
  GitMerge,
  Upload,
  Star,
  MapPin,
  Check,
  X,
  AlertCircle
} from 'lucide-react';
import { Restaurant } from '../../types/index.js';
import { api } from '../../api/client.js';

interface AdminRestaurantsProps {
  onOpenCreate?: boolean;
  onCloseCreate?: () => void;
}

export const AdminRestaurants: React.FC<AdminRestaurantsProps> = ({
  onOpenCreate = false,
  onCloseCreate
}) => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(onOpenCreate);
  const [editingRestaurant, setEditingRestaurant] = useState<Restaurant | null>(null);
  const [mergePrimary, setMergePrimary] = useState<Restaurant | null>(null);
  const [mergeDuplicateId, setMergeDuplicateId] = useState('');
  const [isImportCsvOpen, setIsImportCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('');

  // Form state for Create / Edit
  const [formName, setFormName] = useState('');
  const [formNeighborhood, setFormNeighborhood] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formCuisines, setFormCuisines] = useState('');
  const [formPriceRange, setFormPriceRange] = useState('₹ 800 for two');
  const [formApproxCost, setFormApproxCost] = useState(800);
  const [formRating, setFormRating] = useState(4.0);
  const [formPureVeg, setFormPureVeg] = useState(false);

  useEffect(() => {
    if (onOpenCreate) setIsCreateOpen(true);
  }, [onOpenCreate]);

  const loadRestaurants = async () => {
    setLoading(true);
    try {
      const res = await api.adminGetRestaurants({
        search,
        status: statusFilter,
        page,
        limit: 20
      });
      setRestaurants(res.restaurants);
      setTotal(res.total);
    } catch (err) {
      console.warn('Failed to load restaurants:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRestaurants();
  }, [search, statusFilter, page]);

  const showMsg = (text: string, type: 'success' | 'error' = 'success') => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4000);
  };

  const handleArchive = async (id: string) => {
    try {
      await api.adminArchiveRestaurant(id);
      showMsg('Restaurant archived successfully.');
      loadRestaurants();
    } catch (err: any) {
      showMsg(err.message || 'Archive failed', 'error');
    }
  };

  const handleRestore = async (id: string) => {
    try {
      await api.adminRestoreRestaurant(id);
      showMsg('Restaurant restored to active catalog.');
      loadRestaurants();
    } catch (err: any) {
      showMsg(err.message || 'Restore failed', 'error');
    }
  };

  const handleDeletePermanent = async (id: string, name: string) => {
    if (!window.confirm(`Permanently delete "${name}"? This action cannot be undone.`)) return;
    try {
      await api.adminPermanentDeleteRestaurant(id);
      showMsg('Restaurant permanently deleted.');
      loadRestaurants();
    } catch (err: any) {
      showMsg(err.message || 'Deletion failed', 'error');
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      showMsg('Restaurant name is required.', 'error');
      return;
    }

    const cuisinesList = formCuisines
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    try {
      if (editingRestaurant) {
        await api.adminUpdateRestaurant(editingRestaurant.id, {
          name: formName.trim(),
          neighborhood: formNeighborhood.trim() || 'Central',
          address: formAddress.trim() || `${formNeighborhood}, Bengaluru`,
          cuisines: cuisinesList.length > 0 ? cuisinesList : ['Continental'],
          priceRange: formPriceRange,
          approxCostForTwo: formApproxCost,
          rating: formRating,
          dietary: {
            ...editingRestaurant.dietary,
            pureVeg: formPureVeg
          }
        });
        showMsg('Restaurant updated successfully.');
        setEditingRestaurant(null);
      } else {
        await api.adminCreateRestaurant({
          name: formName.trim(),
          neighborhood: formNeighborhood.trim() || 'Central',
          address: formAddress.trim() || `${formNeighborhood}, Bengaluru`,
          cuisines: cuisinesList.length > 0 ? cuisinesList : ['Continental'],
          priceRange: formPriceRange,
          approxCostForTwo: formApproxCost,
          rating: formRating,
          dietary: {
            pureVeg: formPureVeg,
            vegan: false,
            halal: false,
            glutenFree: false,
            jain: false,
            nutFree: false,
            nonveg: !formPureVeg
          }
        });
        showMsg('New restaurant created successfully.');
        setIsCreateOpen(false);
        if (onCloseCreate) onCloseCreate();
      }
      loadRestaurants();
    } catch (err: any) {
      showMsg(err.message || 'Operation failed', 'error');
    }
  };

  const openEdit = (restaurant: Restaurant) => {
    setEditingRestaurant(restaurant);
    setFormName(restaurant.name);
    setFormNeighborhood(restaurant.neighborhood);
    setFormAddress(restaurant.address);
    setFormCuisines(restaurant.cuisines.join(', '));
    setFormPriceRange(restaurant.priceRange);
    setFormApproxCost(restaurant.approxCostForTwo);
    setFormRating(restaurant.rating);
    setFormPureVeg(Boolean(restaurant.dietary?.pureVeg));
  };

  const handleMergeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergePrimary || !mergeDuplicateId.trim()) return;
    try {
      await api.adminMergeRestaurants(mergePrimary.id, mergeDuplicateId.trim());
      showMsg(`Merged duplicate into ${mergePrimary.name}.`);
      setMergePrimary(null);
      setMergeDuplicateId('');
      loadRestaurants();
    } catch (err: any) {
      showMsg(err.message || 'Merge failed', 'error');
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) return;
    try {
      const result = await api.adminImportCsv(csvText.trim());
      showMsg(`Imported ${result.importedCount} restaurants successfully.`);
      setIsImportCsvOpen(false);
      setCsvText('');
      loadRestaurants();
    } catch (err: any) {
      showMsg(err.message || 'CSV import failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-800">
        <div>
          <h2 className="font-serif text-2xl font-bold text-white">Restaurants Management</h2>
          <p className="text-xs text-stone-400 mt-1">
            Browse, add, edit, archive, merge duplicates, and bulk import restaurant records
          </p>
        </div>
        <div className="flex items-center space-x-2.5">
          <button
            onClick={() => setIsImportCsvOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-850 text-stone-300 hover:text-white border border-stone-800 text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-amber-500" />
            <span>Import CSV</span>
          </button>
          <button
            onClick={() => {
              setEditingRestaurant(null);
              setFormName('');
              setFormNeighborhood('');
              setFormAddress('');
              setFormCuisines('');
              setFormPriceRange('₹ 800 for two');
              setFormApproxCost(800);
              setFormRating(4.0);
              setFormPureVeg(false);
              setIsCreateOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs flex items-center space-x-1.5 transition-colors shadow-lg shadow-amber-600/20 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Restaurant</span>
          </button>
        </div>
      </div>

      {actionMsg && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center space-x-2 ${
            actionMsg.type === 'success'
              ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/60 border border-rose-500/40 text-rose-300'
          }`}
        >
          {actionMsg.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="flex-1 relative w-full">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by name, neighborhood, or ID..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setPage(1);
            }}
            className="px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-300 focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="all">All Statuses ({total})</option>
            <option value="active">Active Only</option>
            <option value="archived">Archived Only</option>
          </select>
        </div>
      </div>

      {/* Restaurants Table */}
      <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950 text-stone-400 uppercase text-[10px] tracking-wider border-b border-stone-800">
              <tr>
                <th className="px-4 py-3">Restaurant</th>
                <th className="px-4 py-3">Neighborhood</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3">Cost For Two</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800 text-stone-300">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-stone-500">
                    Loading restaurants...
                  </td>
                </tr>
              ) : restaurants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-stone-500">
                    No restaurants match your search criteria.
                  </td>
                </tr>
              ) : (
                restaurants.map((r) => (
                  <tr key={r.id} className="hover:bg-stone-850/60 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{r.name}</div>
                      <div className="text-[11px] text-stone-400 truncate max-w-xs">
                        {r.cuisines.join(', ')}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center text-stone-400">
                        <MapPin className="w-3 h-3 text-amber-500 mr-1 shrink-0" />
                        {r.neighborhood}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center space-x-1 text-amber-400 font-bold">
                        <Star className="w-3 h-3 fill-amber-400" />
                        <span>{r.rating.toFixed(1)}</span>
                        <span className="text-stone-500 font-normal">({r.reviewCount})</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-stone-300">
                      ₹{r.approxCostForTwo}
                    </td>
                    <td className="px-4 py-3">
                      {r.isArchived ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-stone-800 text-stone-400 border border-stone-700">
                          Archived
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => openEdit(r)}
                          className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-750 text-stone-200 text-[11px] transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            setMergePrimary(r);
                            setMergeDuplicateId('');
                          }}
                          title="Merge duplicate into this restaurant"
                          className="p-1 rounded bg-stone-800 hover:bg-stone-750 text-sky-400 text-[11px] transition-colors"
                        >
                          <GitMerge className="w-3.5 h-3.5" />
                        </button>
                        {r.isArchived ? (
                          <button
                            onClick={() => handleRestore(r.id)}
                            title="Restore restaurant"
                            className="p-1 rounded bg-stone-800 hover:bg-emerald-900 text-emerald-400 text-[11px] transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleArchive(r.id)}
                            title="Soft delete / archive"
                            className="p-1 rounded bg-stone-800 hover:bg-stone-750 text-amber-400 text-[11px] transition-colors"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDeletePermanent(r.id, r.name)}
                          title="Delete permanently"
                          className="p-1 rounded bg-stone-800 hover:bg-rose-900 text-rose-400 text-[11px] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div className="p-3 bg-stone-950 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400">
          <span>Showing page {page} • {total} total restaurants</span>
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
              disabled={page * 20 >= total}
              className="px-3 py-1 rounded-lg bg-stone-900 border border-stone-800 disabled:opacity-40 hover:bg-stone-850"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {(isCreateOpen || editingRestaurant) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-xl bg-stone-900 border border-stone-800 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <h3 className="font-serif font-bold text-lg text-white">
                {editingRestaurant ? `Edit "${editingRestaurant.name}"` : 'Create New Restaurant'}
              </h3>
              <button
                onClick={() => {
                  setIsCreateOpen(false);
                  setEditingRestaurant(null);
                  if (onCloseCreate) onCloseCreate();
                }}
                className="p-1.5 text-stone-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4 text-xs">
              <div>
                <label className="block text-stone-300 font-medium mb-1">Restaurant Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-300 font-medium mb-1">Neighborhood</label>
                  <input
                    type="text"
                    value={formNeighborhood}
                    onChange={(e) => setFormNeighborhood(e.target.value)}
                    placeholder="e.g. Indiranagar"
                    className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
                  />
                </div>
                <div>
                  <label className="block text-stone-300 font-medium mb-1">Cuisines (comma separated)</label>
                  <input
                    type="text"
                    value={formCuisines}
                    onChange={(e) => setFormCuisines(e.target.value)}
                    placeholder="e.g. South Indian, Cafe"
                    className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-stone-300 font-medium mb-1">Full Street Address</label>
                <input
                  type="text"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="e.g. 100ft Road, Indiranagar, Bengaluru"
                  className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-stone-300 font-medium mb-1">Price Range Label</label>
                  <input
                    type="text"
                    value={formPriceRange}
                    onChange={(e) => setFormPriceRange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
                  />
                </div>
                <div>
                  <label className="block text-stone-300 font-medium mb-1">Approx Cost For Two (₹)</label>
                  <input
                    type="number"
                    value={formApproxCost}
                    onChange={(e) => setFormApproxCost(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
                  />
                </div>
                <div>
                  <label className="block text-stone-300 font-medium mb-1">Rating (1 to 5)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={formRating}
                    onChange={(e) => setFormRating(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="formPureVeg"
                  checked={formPureVeg}
                  onChange={(e) => setFormPureVeg(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 bg-stone-850 border-stone-700"
                />
                <label htmlFor="formPureVeg" className="text-stone-300">
                  Pure Vegetarian Venue (Strict 100% veg kitchen)
                </label>
              </div>

              <div className="pt-4 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateOpen(false);
                    setEditingRestaurant(null);
                    if (onCloseCreate) onCloseCreate();
                  }}
                  className="px-4 py-2 rounded-xl bg-stone-800 text-stone-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold"
                >
                  {editingRestaurant ? 'Save Changes' : 'Create Restaurant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Merge Duplicate Modal */}
      {mergePrimary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-stone-900 border border-stone-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <h3 className="font-serif font-bold text-base text-white">
                Merge Duplicates into &ldquo;{mergePrimary.name}&rdquo;
              </h3>
              <button onClick={() => setMergePrimary(null)} className="p-1 text-stone-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-400 leading-relaxed">
              Reviews and menus from the duplicate restaurant will be transferred into <strong>{mergePrimary.name}</strong>, and the duplicate will be safely archived.
            </p>

            <form onSubmit={handleMergeSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-stone-300 font-medium mb-1">Duplicate Restaurant ID</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. rest-1234 or Nagarjuna-Indiranagar-dup"
                  value={mergeDuplicateId}
                  onChange={(e) => setMergeDuplicateId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-850 border border-stone-750 text-white"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMergePrimary(null)}
                  className="px-4 py-2 rounded-xl bg-stone-800 text-stone-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold"
                >
                  Execute Merge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV Import Modal */}
      {isImportCsvOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-xl bg-stone-900 border border-stone-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <h3 className="font-serif font-bold text-base text-white">
                Bulk Ingest Restaurants via CSV
              </h3>
              <button onClick={() => setIsImportCsvOpen(false)} className="p-1 text-stone-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-400 leading-relaxed">
              Paste CSV text with headers: <code>name,cuisines,neighborhood,priceRange,cost,rating,pureVeg</code>.
            </p>

            <form onSubmit={handleImportCsv} className="space-y-4 text-xs">
              <textarea
                rows={8}
                required
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="name,cuisines,neighborhood,priceRange,cost,rating,pureVeg&#10;Toit Brewpub,Continental;Pizza,Indiranagar,₹ 1500 for two,1500,4.6,false&#10;Sattva Veg,South Indian,Jayanagar,₹ 400 for two,400,4.5,true"
                className="w-full p-3 rounded-xl bg-stone-850 border border-stone-750 font-mono text-[11px] text-white focus:outline-none"
              />

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsImportCsvOpen(false)}
                  className="px-4 py-2 rounded-xl bg-stone-800 text-stone-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold"
                >
                  Import Records
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
