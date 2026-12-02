import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Store,
  CalendarCheck,
  Star,
  Users,
  Clock,
  MapPin,
  Phone,
  Globe,
  Save,
  CheckCircle,
  XCircle,
  MessageSquare,
  ShieldCheck,
  TrendingUp,
  AlertCircle,
  RefreshCw,
  Send,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  FileText,
  Upload,
  Download,
  Zap,
  Tag,
  BarChart3,
  Sliders,
  UserPlus,
  Radio,
  Check,
  Layers,
  Sparkles,
  Flag,
  Coffee,
  HelpCircle,
  Eye,
  Info
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { api } from '../api/client.js';
import {
  Restaurant,
  TableReservationConfirmation,
  RestaurantReview,
  RestaurantTable,
  BookingSettings,
  RestaurantOffer,
  RestaurantWaitlistEntry,
  RestaurantStaff,
  StaffInvite,
  StaffRole,
  StaffPermission,
  StructuredOpeningHours,
  Dish
} from '../types/index.js';

interface OwnerDashboardPageProps {
  onNavigateToDiscovery?: () => void;
  onNavigateToLogin?: () => void;
}

type TabType =
  | 'overview'
  | 'reservations'
  | 'tables'
  | 'menu'
  | 'offers'
  | 'reviews'
  | 'analytics'
  | 'hours'
  | 'staff'
  | 'profile';

export const OwnerDashboardPage: React.FC<OwnerDashboardPageProps> = ({
  onNavigateToDiscovery,
  onNavigateToLogin
}) => {
  const { user } = useAuth();
  const { formatCurrency } = useLanguage();

  // Navigation & Shell State
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isLiveConnected, setIsLiveConnected] = useState<boolean>(true);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);

  // Managed Venues State
  const [managedRestaurants, setManagedRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>('');

  // Active Restaurant Detailed Data
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRole | 'owner'>('owner');
  const [bookingSettings, setBookingSettings] = useState<BookingSettings | null>(null);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [reservations, setReservations] = useState<TableReservationConfirmation[]>([]);
  const [waitlist, setWaitlist] = useState<RestaurantWaitlistEntry[]>([]);
  const [reviews, setReviews] = useState<RestaurantReview[]>([]);
  const [offers, setOffers] = useState<RestaurantOffer[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [staffList, setStaffList] = useState<RestaurantStaff[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);

  // Filtering & Search
  const [reservationFilter, setReservationFilter] = useState<string>('all');
  const [dishCategoryFilter, setDishCategoryFilter] = useState<string>('all');
  const [analyticsDays, setAnalyticsDays] = useState<number>(30);
  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean>(false);

  // Modals State
  const [showWalkInModal, setShowWalkInModal] = useState<boolean>(false);
  const [showTableModal, setShowTableModal] = useState<boolean>(false);
  const [editingTable, setEditingTable] = useState<Partial<RestaurantTable> | null>(null);
  const [showDishModal, setShowDishModal] = useState<boolean>(false);
  const [editingDish, setEditingDish] = useState<Partial<Dish> | null>(null);
  const [showCsvModal, setShowCsvModal] = useState<boolean>(false);
  const [csvText, setCsvText] = useState<string>('');
  const [showOfferModal, setShowOfferModal] = useState<boolean>(false);
  const [editingOffer, setEditingOffer] = useState<Partial<RestaurantOffer> | null>(null);
  const [showFlashModal, setShowFlashModal] = useState<boolean>(false);
  const [flashDiscount, setFlashDiscount] = useState<number>(20);
  const [flashHours, setFlashHours] = useState<number>(2);
  const [flashRadius, setFlashRadius] = useState<number>(3);
  const [flashReachPreview, setFlashReachPreview] = useState<number | null>(null);
  const [showStaffModal, setShowStaffModal] = useState<boolean>(false);
  const [staffInviteEmail, setStaffInviteEmail] = useState<string>('');
  const [staffInviteRole, setStaffInviteRole] = useState<StaffRole>('manager');
  const [showFlagModal, setShowFlagModal] = useState<boolean>(false);
  const [flaggingReviewId, setFlaggingReviewId] = useState<string | null>(null);
  const [flagReason, setFlagReason] = useState<string>('inappropriate');
  const [flagNotes, setFlagNotes] = useState<string>('');
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});

  // Walk-in form state
  const [walkInName, setWalkInName] = useState<string>('');
  const [walkInParty, setWalkInParty] = useState<number>(2);
  const [walkInPhone, setWalkInPhone] = useState<string>('');
  const [walkInTime, setWalkInTime] = useState<string>('19:30');
  const [walkInTableId, setWalkInTableId] = useState<string>('');

  // Editable Profile State
  const [editProfileName, setEditProfileName] = useState<string>('');
  const [editProfileTagline, setEditProfileTagline] = useState<string>('');
  const [editProfileDesc, setEditProfileDesc] = useState<string>('');
  const [editProfilePhone, setEditProfilePhone] = useState<string>('');
  const [editProfileAddress, setEditProfileAddress] = useState<string>('');
  const [editProfileWebsite, setEditProfileWebsite] = useState<string>('');
  const [editProfilePhotos, setEditProfilePhotos] = useState<string[]>([]);
  const [newPhotoUrl, setNewPhotoUrl] = useState<string>('');

  // Initial Load: Fetch managed restaurants
  const fetchManagedVenues = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      let venues: Restaurant[] = [];
      try {
        const raw = await api.getOwnerManagedRestaurants();
        venues = Array.isArray(raw) ? raw : [];
      } catch {
        venues = [];
      }

      if (venues.length > 0) {
        setManagedRestaurants(venues);
        setSelectedRestaurantId((prev) => (prev && venues.some((v) => v.id === prev) ? prev : venues[0].id));
      } else {
        // Fallback for partner account with claimed venue
        try {
          const fallback = await api.getOwnerRestaurant();
          if (fallback.restaurant) {
            setManagedRestaurants([fallback.restaurant]);
            setSelectedRestaurantId(fallback.restaurant.id);
          } else {
            setManagedRestaurants([]);
          }
        } catch {
          setManagedRestaurants([]);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to retrieve managed restaurants.';
      setError(msg);
      setManagedRestaurants([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && (user.role === 'restaurant_owner' || user.role === 'admin')) {
      fetchManagedVenues();
    }
  }, [user, fetchManagedVenues]);

  // Load detailed restaurant data when selectedRestaurantId changes
  const loadRestaurantDetails = useCallback(async (restaurantId: string) => {
    if (!restaurantId) return;
    try {
      setRefreshing(true);
      const [details, dishesData, tablesData, reservationsData, waitlistData, reviewsData, offersData, analyticsData, staffData] = await Promise.all([
        api.getOwnerRestaurantDetails(restaurantId),
        api.getOwnerDishes(restaurantId).catch(() => []),
        api.getOwnerTables(restaurantId).catch(() => []),
        api.getOwnerReservationsDetailed(restaurantId).catch(() => []),
        api.getOwnerWaitlist(restaurantId).catch(() => []),
        api.getOwnerReviews(restaurantId).catch(() => []),
        api.getOwnerOffers(restaurantId).catch(() => []),
        api.getOwnerAnalyticsDetailed(restaurantId, analyticsDays).catch(() => null),
        api.getOwnerStaff(restaurantId).catch(() => ({ staff: [], invites: [] }))
      ]);

      setRestaurant(details.restaurant);
      setStaffRole(details.role || 'owner');
      setBookingSettings(details.bookingSettings);
      setTables(tablesData);
      setDishes(dishesData);
      setReservations(reservationsData);
      setWaitlist(waitlistData);
      setReviews(reviewsData);
      setOffers(offersData);
      setAnalytics(analyticsData);
      setStaffList(staffData.staff);
      setStaffInvites(staffData.invites);

      // Populate profile edit form
      setEditProfileName(details.restaurant.name || '');
      setEditProfileTagline(details.restaurant.tagline || '');
      setEditProfileDesc(details.restaurant.description || '');
      setEditProfilePhone(details.restaurant.phone || '');
      setEditProfileAddress(details.restaurant.address || '');
      setEditProfileWebsite(details.restaurant.website || '');
      setEditProfilePhotos(details.restaurant.photos || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load restaurant details.';
      setError(msg);
    } finally {
      setRefreshing(false);
    }
  }, [analyticsDays]);

  useEffect(() => {
    if (selectedRestaurantId) {
      loadRestaurantDetails(selectedRestaurantId);
    }
  }, [selectedRestaurantId, loadRestaurantDetails]);

  // Real-time SSE Connection on owner:{restaurantId}
  useEffect(() => {
    if (!selectedRestaurantId) return;

    let es: EventSource | null = null;
    try {
      const streamUrl = `/api/realtime/stream?restaurantId=${encodeURIComponent(selectedRestaurantId)}`;
      es = new EventSource(streamUrl);

      es.onopen = () => {
        setIsLiveConnected(true);
      };

      es.onerror = () => {
        setIsLiveConnected(false);
      };

      es.addEventListener('live_status_changed', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          setRestaurant((prev) => (prev ? { ...prev, liveStatus: payload.liveStatus, waitTimeMinutes: payload.waitTimeMinutes } : null));
          showToast(`Live status updated to: ${payload.liveStatus.replace('_', ' ')}`);
        } catch {}
      });

      es.addEventListener('reservation_created', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          if (payload.reservation) {
            setReservations((prev) => [payload.reservation, ...prev]);
            showToast(`New booking received: ${payload.reservation.guestName} (${payload.reservation.partySize} guests)`);
          }
        } catch {}
      });

      es.addEventListener('reservation_status_updated', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          setReservations((prev) =>
            prev.map((r) =>
              r.reservationId === payload.reservationId
                ? { ...r, status: payload.status, assignedTableId: payload.assignedTableId }
                : r
            )
          );
        } catch {}
      });

      es.addEventListener('waitlist_updated', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          if (payload.entry) {
            setWaitlist((prev) => {
              const idx = prev.findIndex((w) => w.id === payload.entry.id);
              if (idx !== -1) {
                const next = [...prev];
                next[idx] = payload.entry;
                return next;
              }
              return [payload.entry, ...prev];
            });
          }
        } catch {}
      });

      es.addEventListener('tables_updated', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          if (payload.tables) setTables(payload.tables);
        } catch {}
      });

      es.addEventListener('dish_created', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          if (payload.dish) setDishes((prev) => [payload.dish, ...prev]);
        } catch {}
      });

      es.addEventListener('dish_updated', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          if (payload.dish) {
            setDishes((prev) => prev.map((d) => (d.id === payload.dish.id ? payload.dish : d)));
          }
        } catch {}
      });

      es.addEventListener('dish_deleted', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          if (payload.dishId) {
            setDishes((prev) => prev.filter((d) => d.id !== payload.dishId));
          }
        } catch {}
      });

      es.addEventListener('review_replied', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          setReviews((prev) =>
            prev.map((r) => (r.id === payload.reviewId ? { ...r, ownerReply: payload.reply } : r))
          );
        } catch {}
      });
    } catch {
      setIsLiveConnected(false);
    }

    return () => {
      if (es) es.close();
    };
  }, [selectedRestaurantId]);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  // Onboarding score calculation (D2)
  const onboardingSteps = useMemo(() => {
    const steps = [
      { id: 'phone', label: 'Verify business phone', done: Boolean(restaurant?.phone), link: 'profile' },
      { id: 'hours', label: 'Set weekly opening hours', done: Boolean(restaurant?.openingHours), link: 'hours' },
      { id: 'dishes', label: 'Add at least 5 dishes', done: dishes.length >= 5, link: 'menu' },
      { id: 'photo', label: 'Upload cover photo & gallery', done: Boolean(restaurant?.photos && restaurant.photos.length > 0), link: 'profile' },
      { id: 'tables', label: 'Configure floor tables & capacity', done: tables.length > 0, link: 'tables' }
    ];
    const completedCount = steps.filter((s) => s.done).length;
    const score = Math.round((completedCount / steps.length) * 100);
    return { steps, score };
  }, [restaurant, dishes, tables]);

  // Overview KPIs (D3)
  const todayDateStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const todayReservations = useMemo(
    () => reservations.filter((r) => r.date === todayDateStr && r.status !== 'cancelled'),
    [reservations, todayDateStr]
  );
  const activeSeatedCount = useMemo(
    () => reservations.filter((r) => r.status === 'seated').reduce((acc, r) => acc + (r.partySize || 2), 0),
    [reservations]
  );
  const nextArrival = useMemo(() => {
    const upcoming = todayReservations.filter((r) => r.status === 'confirmed').sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));
    return upcoming.length > 0 ? upcoming[0] : null;
  }, [todayReservations]);

  // Live Status Toggle
  const handleLiveStatusChange = async (newStatus: 'accepting_bookings' | 'busy' | 'closed_today', waitMinutes = 0) => {
    if (!selectedRestaurantId) return;
    try {
      const res = await api.updateOwnerRestaurantLiveStatus(selectedRestaurantId, newStatus, waitMinutes);
      setRestaurant(res.restaurant);
      showToast(`Status updated: ${newStatus.replace('_', ' ')}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update live status.');
    }
  };

  // Reservation Status Update
  const handleUpdateReservationStatus = async (
    reservationId: string,
    status: 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show',
    assignedTableId?: string
  ) => {
    if (!selectedRestaurantId) return;
    try {
      const res = await api.updateOwnerReservationStatusDetailed(selectedRestaurantId, reservationId, status, undefined, assignedTableId);
      setReservations((prev) =>
        prev.map((r) => (r.reservationId === reservationId ? res.reservation : r))
      );
      showToast(`Reservation marked as ${status}.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update reservation.');
    }
  };

  // Create Walk-in Guest Reservation
  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId || !walkInName) return;
    try {
      const res = await api.createOwnerReservation(selectedRestaurantId, {
        guestName: walkInName,
        guestPhone: walkInPhone || '+91 90000 00000',
        partySize: Number(walkInParty),
        date: todayDateStr,
        timeSlot: walkInTime,
        tableId: walkInTableId || undefined,
        specialRequests: 'Walk-in guest'
      });
      setReservations((prev) => [res.reservation, ...prev]);
      setShowWalkInModal(false);
      setWalkInName('');
      setWalkInPhone('');
      showToast('Walk-in reservation confirmed.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to create reservation.');
    }
  };

  // Save Table
  const handleSaveTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId || !editingTable?.number) return;
    const updatedList = editingTable.id
      ? tables.map((t) => (t.id === editingTable.id ? (editingTable as RestaurantTable) : t))
      : [
          ...tables,
          {
            id: `tbl_${Date.now()}`,
            restaurantId: selectedRestaurantId,
            number: editingTable.number,
            capacity: Number(editingTable.capacity || 4),
            minPartySize: 1,
            area: (editingTable.area as 'indoor' | 'outdoor' | 'rooftop' | 'window') || 'indoor',
            canCombine: false,
            isActive: true,
            status: 'available'
          } as RestaurantTable
        ];
    try {
      const res = await api.updateOwnerTables(selectedRestaurantId, updatedList);
      setTables(res.tables);
      setShowTableModal(false);
      setEditingTable(null);
      showToast('Floor tables saved.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save tables.');
    }
  };

  const handleDeleteTable = async (tableId: string) => {
    if (!selectedRestaurantId) return;
    const remaining = tables.filter((t) => t.id !== tableId);
    try {
      const res = await api.updateOwnerTables(selectedRestaurantId, remaining);
      setTables(res.tables);
      showToast('Table removed.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to remove table.');
    }
  };

  // Save Dish
  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId || !editingDish?.name) return;
    try {
      if (editingDish.id) {
        const res = await api.updateOwnerDish(selectedRestaurantId, editingDish.id, editingDish);
        setDishes((prev) => prev.map((d) => (d.id === editingDish.id ? res.dish : d)));
        showToast('Dish updated.');
      } else {
        const res = await api.createOwnerDish(selectedRestaurantId, editingDish);
        setDishes((prev) => [res.dish, ...prev]);
        showToast('New dish added to menu.');
      }
      setShowDishModal(false);
      setEditingDish(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save dish.');
    }
  };

  const handleDeleteDish = async (dishId: string) => {
    if (!selectedRestaurantId) return;
    try {
      await api.deleteOwnerDish(selectedRestaurantId, dishId);
      setDishes((prev) => prev.filter((d) => d.id !== dishId));
      showToast('Dish removed from menu.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete dish.');
    }
  };

  // CSV Import
  const handleImportCsv = async () => {
    if (!selectedRestaurantId || !csvText) return;
    try {
      const res = await api.importOwnerDishesCsv(selectedRestaurantId, csvText);
      showToast(`Successfully imported ${res.importedCount} menu dishes!`);
      setShowCsvModal(false);
      setCsvText('');
      loadRestaurantDetails(selectedRestaurantId);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'CSV import failed.');
    }
  };

  // Save Offer
  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId || !editingOffer?.title) return;
    try {
      if (editingOffer.id) {
        const res = await api.updateOwnerOffer(selectedRestaurantId, editingOffer.id, editingOffer);
        setOffers((prev) => prev.map((o) => (o.id === editingOffer.id ? res.offer : o)));
        showToast('Offer updated.');
      } else {
        const res = await api.createOwnerOffer(selectedRestaurantId, {
          ...editingOffer,
          validFrom: editingOffer.validFrom || new Date().toISOString(),
          validTo: editingOffer.validTo || new Date(Date.now() + 14 * 86400 * 1000).toISOString()
        });
        setOffers((prev) => [res.offer, ...prev]);
        showToast('New offer published.');
      }
      setShowOfferModal(false);
      setEditingOffer(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save offer.');
    }
  };

  const handleDeleteOffer = async (offerId: string) => {
    if (!selectedRestaurantId) return;
    try {
      await api.deleteOwnerOffer(selectedRestaurantId, offerId);
      setOffers((prev) => prev.filter((o) => o.id !== offerId));
      showToast('Offer deleted.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete offer.');
    }
  };

  // Preview or Broadcast Flash Deal
  const handleFlashPreview = async () => {
    if (!selectedRestaurantId) return;
    try {
      const res = await api.previewOrBroadcastFlashOffer(selectedRestaurantId, {
        discountPercent: flashDiscount,
        validHours: flashHours,
        radiusKm: flashRadius,
        broadcast: false
      });
      setFlashReachPreview(res.estimatedReach);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Preview calculation failed.');
    }
  };

  const handleFlashBroadcast = async () => {
    if (!selectedRestaurantId) return;
    try {
      const res = await api.previewOrBroadcastFlashOffer(selectedRestaurantId, {
        discountPercent: flashDiscount,
        validHours: flashHours,
        radiusKm: flashRadius,
        broadcast: true
      });
      if (res.offer) setOffers((prev) => [res.offer!, ...prev]);
      showToast(`Flash special broadcasted to ~${res.estimatedReach} diners!`);
      setShowFlashModal(false);
      setFlashReachPreview(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Flash broadcast failed.');
    }
  };

  // Review Reply
  const handleSendReviewReply = async (reviewId: string) => {
    const text = replyTextMap[reviewId];
    if (!selectedRestaurantId || !text || text.trim().length < 3) return;
    try {
      const res = await api.replyToReviewDetailed(selectedRestaurantId, reviewId, text.trim());
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, ownerReply: res.review.ownerReply } : r))
      );
      setReplyTextMap((prev) => ({ ...prev, [reviewId]: '' }));
      showToast('Reply published successfully.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to publish reply.');
    }
  };

  const handleFlagReview = async () => {
    if (!selectedRestaurantId || !flaggingReviewId) return;
    try {
      await api.flagReviewDetailed(selectedRestaurantId, flaggingReviewId, flagReason, flagNotes);
      showToast('Review reported to trust & safety team.');
      setShowFlagModal(false);
      setFlaggingReviewId(null);
      setFlagNotes('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to report review.');
    }
  };

  // Staff Invite
  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId || !staffInviteEmail) return;
    try {
      const res = await api.inviteOwnerStaff(selectedRestaurantId, {
        email: staffInviteEmail,
        role: staffInviteRole
      });
      setStaffInvites((prev) => [res.invite, ...prev]);
      setShowStaffModal(false);
      setStaffInviteEmail('');
      showToast(`Invitation sent to ${staffInviteEmail}.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to send staff invitation.');
    }
  };

  const handleRemoveStaff = async (staffId: string) => {
    if (!selectedRestaurantId) return;
    try {
      await api.removeOwnerStaff(selectedRestaurantId, staffId);
      setStaffList((prev) => prev.filter((s) => s.id !== staffId));
      showToast('Staff member access removed.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to remove staff.');
    }
  };

  // Save Profile Changes
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId) return;
    try {
      const res = await api.updateOwnerRestaurantProfile(selectedRestaurantId, {
        name: editProfileName,
        tagline: editProfileTagline,
        description: editProfileDesc,
        phone: editProfilePhone,
        address: editProfileAddress,
        website: editProfileWebsite,
        photos: editProfilePhotos
      });
      setRestaurant(res.restaurant);
      showToast('Restaurant profile details saved.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save profile.');
    }
  };

  // Navigation Items
  const navItems = [
    { id: 'overview' as TabType, label: 'Overview', icon: BarChart3 },
    { id: 'reservations' as TabType, label: 'Reservations & Waitlist', icon: CalendarCheck, count: todayReservations.length },
    { id: 'tables' as TabType, label: 'Floor Plan & Tables', icon: Layers, count: tables.length },
    { id: 'menu' as TabType, label: 'Menu & Dishes', icon: Coffee, count: dishes.length },
    { id: 'offers' as TabType, label: 'Offers & Flash Deals', icon: Zap, count: offers.length },
    { id: 'reviews' as TabType, label: 'Reviews & Reputation', icon: Star, count: reviews.length },
    { id: 'analytics' as TabType, label: 'Privacy-Safe Analytics', icon: TrendingUp },
    { id: 'hours' as TabType, label: 'Hours & Closures', icon: Clock },
    { id: 'staff' as TabType, label: 'Staff Accounts', icon: Users, count: staffList.length },
    { id: 'profile' as TabType, label: 'Profile & Settings', icon: Sliders }
  ];

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-24 p-8 bg-[var(--surface)] border border-[var(--border)] rounded-2xl text-center space-y-4">
        <Store className="w-12 h-12 text-amber-500 mx-auto" />
        <h2 className="text-xl font-bold font-serif text-[var(--fg)]">Restaurant Partner Portal</h2>
        <p className="text-xs text-[var(--fg-subtle)]">Please sign in with your restaurant owner account to access your venue dashboard.</p>
        <button
          onClick={onNavigateToLogin}
          className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm transition-colors"
        >
          Partner Sign In
        </button>
      </div>
    );
  }

  if (user.role !== 'restaurant_owner' && user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto my-20 p-8 bg-[var(--surface)] border border-[var(--border)] rounded-2xl text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-amber-400 mx-auto" />
        <h2 className="text-xl font-bold font-serif text-[var(--fg)]">Claim Your Restaurant</h2>
        <p className="text-xs text-[var(--fg-muted)]">
          You are currently signed in as a diner ({user.email}). To manage a restaurant, find your venue in Explore and click <span className="text-amber-400 font-semibold">"Claim Restaurant"</span>.
        </p>
        <button
          onClick={onNavigateToDiscovery}
          className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm transition-colors"
        >
          Explore Restaurants
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col -mx-4 -my-6">
      {/* Toast Notification Banner */}
      {statusMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white shadow-xl text-xs font-medium animate-in fade-in slide-in-from-top-2">
          <CheckCircle className="w-4 h-4" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* TOP BAR: Restaurant Switcher, Live Status, Connection Badge */}
      <header className="sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--border)] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)] text-[var(--fg-muted)]"
            title="Toggle Sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Restaurant Switcher (O2) */}
          <div className="flex items-center gap-2">
            <Store className="w-5 h-5 text-amber-500 hidden sm:block" />
            <select
              value={selectedRestaurantId}
              onChange={(e) => setSelectedRestaurantId(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-semibold text-[var(--fg)] focus:outline-none focus:border-amber-500"
            >
              {(Array.isArray(managedRestaurants) ? managedRestaurants : []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.city || 'Bangalore'})
                </option>
              ))}
            </select>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-amber-500/10 text-amber-500 border border-amber-500/20">
              {staffRole}
            </span>
          </div>
        </div>

        {/* Live Controls & Badges */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Live Sync Badge */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg)] border border-[var(--border)] text-[11px] font-medium text-[var(--fg-subtle)]">
            <span className={`w-2 h-2 rounded-full ${isLiveConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
            <span className="hidden sm:inline">{isLiveConnected ? 'Live Sync' : 'Reconnecting'}</span>
          </div>

          {/* Live Status Toggle (L1) */}
          <div className="flex items-center">
            <select
              value={restaurant?.liveStatus || 'accepting_bookings'}
              onChange={(e) => handleLiveStatusChange(e.target.value as any, e.target.value === 'busy' ? 20 : 0)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] focus:outline-none"
            >
              <option value="accepting_bookings">🟢 Accepting Bookings</option>
              <option value="busy">🟡 Busy (~20m Wait)</option>
              <option value="closed_today">🔴 Closed Today</option>
            </select>
          </div>

          {/* Quick Action Button */}
          <button
            onClick={() => setShowWalkInModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Walk-In</span>
          </button>

          {/* Help Button */}
          <button
            onClick={() => setShowHelpModal(true)}
            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-subtle)] hover:text-[var(--fg)]"
            title="Help & Documentation"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN CONTAINER: SIDEBAR + CONTENT */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* COLLAPSIBLE SIDEBAR (D1) */}
        <aside
          className={`${
            isSidebarOpen ? 'w-full md:w-64' : 'w-full md:w-16'
          } bg-[var(--surface)] border-r border-[var(--border)] p-3 flex flex-col transition-all duration-200 shrink-0`}
        >
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-amber-500 text-stone-950 font-semibold shadow-sm'
                      : 'text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
                  }`}
                  title={item.label}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    {isSidebarOpen && <span className="truncate">{item.label}</span>}
                  </div>
                  {isSidebarOpen && item.count !== undefined && item.count > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        isActive ? 'bg-stone-950/20 text-stone-950' : 'bg-[var(--bg)] text-[var(--fg-subtle)]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-auto pt-4 border-t border-[var(--border)]">
            <button
              onClick={fetchManagedVenues}
              disabled={refreshing}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[var(--fg-subtle)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {isSidebarOpen && <span>Refresh Data</span>}
            </button>
          </div>
        </aside>

        {/* WORKSPACE CONTENT AREA */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: OVERVIEW & DASHBOARD HOME */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* ONBOARDING CHECKLIST WIDGET (D2) */}
              {!onboardingDismissed && onboardingSteps.score < 100 && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] relative space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--fg)]">Partner Onboarding Progress</h3>
                      <p className="text-xs text-[var(--fg-subtle)]">Complete setup to optimize discovery in live diner searches</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-amber-500">{onboardingSteps.score}% Complete</span>
                      {onboardingSteps.score >= 80 && (
                        <button
                          onClick={() => setOnboardingDismissed(true)}
                          className="text-xs text-[var(--fg-subtle)] hover:text-[var(--fg)] underline"
                        >
                          Dismiss
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-300"
                      style={{ width: `${onboardingSteps.score}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                    {onboardingSteps.steps.map((st) => (
                      <button
                        key={st.id}
                        onClick={() => setActiveTab(st.link as TabType)}
                        className={`p-2.5 rounded-xl border text-left text-xs flex items-center justify-between transition-colors ${
                          st.done
                            ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
                            : 'bg-[var(--bg)] border-[var(--border)] text-[var(--fg-muted)] hover:border-amber-500/40'
                        }`}
                      >
                        <span className="truncate">{st.label}</span>
                        {st.done ? <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-[var(--fg-subtle)] shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* OVERVIEW KPIS (D3) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-1">
                  <div className="flex items-center justify-between text-xs text-[var(--fg-subtle)]">
                    <span>Today's Bookings</span>
                    <CalendarCheck className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="text-2xl font-bold font-serif text-[var(--fg)]">{todayReservations.length}</div>
                  <div className="text-[11px] text-[var(--fg-subtle)]">Confirmed bookings today</div>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-1">
                  <div className="flex items-center justify-between text-xs text-[var(--fg-subtle)]">
                    <span>Active Guests Seated</span>
                    <Users className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-bold font-serif text-[var(--fg)]">{activeSeatedCount}</div>
                  <div className="text-[11px] text-[var(--fg-subtle)]">Currently dining in venue</div>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-1">
                  <div className="flex items-center justify-between text-xs text-[var(--fg-subtle)]">
                    <span>Next Arrival</span>
                    <Clock className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="text-xl font-bold font-serif text-[var(--fg)] truncate">
                    {nextArrival ? nextArrival.timeSlot : 'None upcoming'}
                  </div>
                  <div className="text-[11px] text-[var(--fg-subtle)] truncate">
                    {nextArrival ? `${nextArrival.guestName} (${nextArrival.partySize}p)` : 'All current parties seated'}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-1">
                  <div className="flex items-center justify-between text-xs text-[var(--fg-subtle)]">
                    <span>Average Rating</span>
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  </div>
                  <div className="text-2xl font-bold font-serif text-[var(--fg)]">
                    {restaurant?.rating ? restaurant.rating.toFixed(1) : '4.5'}
                  </div>
                  <div className="text-[11px] text-[var(--fg-subtle)]">
                    Based on {restaurant?.reviewCount || reviews.length} verified reviews
                  </div>
                </div>
              </div>

              {/* QUICK ACTIONS & LIVE DESK PREVIEW */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--fg)]">Today's Schedule</h3>
                    <button
                      onClick={() => setActiveTab('reservations')}
                      className="text-xs text-amber-500 hover:underline"
                    >
                      View All ({reservations.length})
                    </button>
                  </div>

                  {todayReservations.length === 0 ? (
                    <div className="text-center py-8 text-xs text-[var(--fg-subtle)] space-y-2">
                      <CalendarCheck className="w-8 h-8 text-[var(--fg-subtle)] mx-auto opacity-40" />
                      <p>No table reservations scheduled for today yet.</p>
                      <button
                        onClick={() => setShowWalkInModal(true)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 text-xs font-medium"
                      >
                        + Record Walk-in
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border)]">
                      {todayReservations.slice(0, 5).map((res) => (
                        <div key={res.reservationId} className="py-3 flex items-center justify-between text-xs">
                          <div className="space-y-0.5">
                            <div className="font-semibold text-[var(--fg)] flex items-center gap-2">
                              <span>{res.guestName}</span>
                              <span className="px-1.5 py-0.5 rounded bg-[var(--bg)] text-[10px] text-[var(--fg-subtle)]">
                                {res.partySize} Guests
                              </span>
                              {res.groupPlanId && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 text-[10px]">
                                  Group Plan
                                </span>
                              )}
                            </div>
                            <div className="text-[var(--fg-subtle)] text-[11px]">
                              {res.timeSlot} • Table: {res.assignedTableId || res.tableNumber || 'Auto-assign'}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                res.status === 'seated'
                                  ? 'bg-emerald-500/10 text-emerald-400'
                                  : res.status === 'confirmed'
                                  ? 'bg-amber-500/10 text-amber-400'
                                  : 'bg-[var(--bg)] text-[var(--fg-subtle)]'
                              }`}
                            >
                              {res.status}
                            </span>
                            {res.status === 'confirmed' && (
                              <button
                                onClick={() => handleUpdateReservationStatus(res.reservationId, 'seated')}
                                className="px-2 py-1 rounded bg-emerald-500 text-stone-950 font-bold text-[10px] hover:bg-emerald-400"
                              >
                                Seat
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* FAST ACTIONS PANEL */}
                <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
                  <h3 className="text-sm font-semibold text-[var(--fg)]">Live Operations</h3>
                  <div className="space-y-2">
                    <button
                      onClick={() => setShowWalkInModal(true)}
                      className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs flex items-center justify-between transition-colors"
                    >
                      <span>Record Walk-in Guest</span>
                      <Plus className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        setShowFlashModal(true);
                        handleFlashPreview();
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-[var(--bg)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-xs font-semibold flex items-center justify-between transition-colors"
                    >
                      <span>Launch Flash Deal</span>
                      <Zap className="w-4 h-4 text-amber-500" />
                    </button>
                    <button
                      onClick={() => setActiveTab('menu')}
                      className="w-full py-2.5 px-4 rounded-xl bg-[var(--bg)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-xs font-semibold flex items-center justify-between transition-colors"
                    >
                      <span>Update Menu & Pricing</span>
                      <Coffee className="w-4 h-4 text-amber-400" />
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[var(--border)] text-xs text-[var(--fg-subtle)] space-y-1">
                    <div className="flex justify-between">
                      <span>Waitlist queue:</span>
                      <span className="font-semibold text-[var(--fg)]">{waitlist.filter((w) => w.status === 'waiting').length} parties</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Available tables:</span>
                      <span className="font-semibold text-[var(--fg)]">{tables.length} configured</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RESERVATIONS & WAITLIST DESK (R1-R7) */}
          {activeTab === 'reservations' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-serif text-[var(--fg)]">Reservation & Guest Desk</h2>
                  <p className="text-xs text-[var(--fg-subtle)]">Track table assignments, seated parties, and group arrivals</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowWalkInModal(true)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 text-stone-950 font-semibold text-xs hover:bg-amber-400 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Reservation</span>
                  </button>
                </div>
              </div>

              {/* Status Filters */}
              <div className="flex flex-wrap items-center gap-2">
                {['all', 'confirmed', 'seated', 'completed', 'cancelled'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setReservationFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition-colors ${
                      reservationFilter === st
                        ? 'bg-amber-500 text-stone-950 font-bold'
                        : 'bg-[var(--surface)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] border border-[var(--border)]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Reservations Table */}
              <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[var(--bg)] border-b border-[var(--border)] text-[var(--fg-subtle)]">
                      <tr>
                        <th className="p-3.5">Guest & Party</th>
                        <th className="p-3.5">Date & Time</th>
                        <th className="p-3.5">Table</th>
                        <th className="p-3.5">Group Status</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {reservations
                        .filter((r) => (reservationFilter === 'all' ? true : r.status === reservationFilter))
                        .map((res) => (
                          <tr key={res.reservationId} className="hover:bg-[var(--surface-hover)]/40 transition-colors">
                            <td className="p-3.5 space-y-0.5">
                              <div className="font-semibold text-[var(--fg)]">{res.guestName}</div>
                              <div className="text-[11px] text-[var(--fg-subtle)]">{res.guestPhone}</div>
                              {res.specialRequests && (
                                <div className="text-[10px] text-amber-500/90 italic">"{res.specialRequests}"</div>
                              )}
                            </td>
                            <td className="p-3.5">
                              <div className="font-medium text-[var(--fg)]">{res.date}</div>
                              <div className="text-[11px] text-[var(--fg-subtle)]">{res.timeSlot}</div>
                            </td>
                            <td className="p-3.5">
                              <select
                                value={res.assignedTableId || ''}
                                onChange={(e) =>
                                  handleUpdateReservationStatus(res.reservationId, res.status as any, e.target.value)
                                }
                                className="px-2 py-1 rounded bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none"
                              >
                                <option value="">Auto Assign</option>
                                {tables.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    Table {t.number} ({t.capacity}p - {t.area})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-3.5">
                              {(res as any).groupSummary ? (
                                <div className="space-y-0.5">
                                  <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 font-semibold text-[10px]">
                                    {(res as any).groupSummary.arrivedMembers}/{(res as any).groupSummary.totalMembers} Arrived
                                  </span>
                                  {(res as any).groupSummary.dietarySummary?.length > 0 && (
                                    <div className="text-[10px] text-[var(--fg-subtle)] truncate">
                                      {(res as any).groupSummary.dietarySummary.join(', ')}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[var(--fg-subtle)] text-[11px]">Individual</span>
                              )}
                            </td>
                            <td className="p-3.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  res.status === 'seated'
                                    ? 'bg-emerald-500/10 text-emerald-400'
                                    : res.status === 'confirmed'
                                    ? 'bg-amber-500/10 text-amber-400'
                                    : res.status === 'completed'
                                    ? 'bg-blue-500/10 text-blue-400'
                                    : 'bg-[var(--bg)] text-[var(--fg-subtle)]'
                                }`}
                              >
                                {res.status}
                              </span>
                            </td>
                            <td className="p-3.5 text-right space-x-1">
                              {res.status === 'confirmed' && (
                                <button
                                  onClick={() => handleUpdateReservationStatus(res.reservationId, 'seated')}
                                  className="px-2 py-1 rounded bg-emerald-500 text-stone-950 font-bold text-[10px] hover:bg-emerald-400"
                                >
                                  Seat
                                </button>
                              )}
                              {res.status === 'seated' && (
                                <button
                                  onClick={() => handleUpdateReservationStatus(res.reservationId, 'completed')}
                                  className="px-2 py-1 rounded bg-blue-500 text-white font-bold text-[10px] hover:bg-blue-400"
                                >
                                  Complete
                                </button>
                              )}
                              {res.status !== 'cancelled' && res.status !== 'completed' && (
                                <button
                                  onClick={() => handleUpdateReservationStatus(res.reservationId, 'cancelled')}
                                  className="px-2 py-1 rounded border border-[var(--border)] text-[var(--fg-subtle)] hover:text-rose-400 text-[10px]"
                                >
                                  Cancel
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TABLES & FLOOR PLAN (R1) */}
          {activeTab === 'tables' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-serif text-[var(--fg)]">Floor Plan & Tables</h2>
                  <p className="text-xs text-[var(--fg-subtle)]">
                    Total venue seating capacity:{' '}
                    <span className="font-semibold text-amber-500">
                      {tables.reduce((acc, t) => acc + (t.capacity || 2), 0)} guests
                    </span>{' '}
                    across {tables.length} tables
                  </p>
                </div>
                <button
                  onClick={() => {
                    setEditingTable({ number: `T${tables.length + 1}`, capacity: 4, area: 'indoor' });
                    setShowTableModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 text-stone-950 font-semibold text-xs hover:bg-amber-400 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Table</span>
                </button>
              </div>

              {/* Table Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {tables.map((tbl) => (
                  <div
                    key={tbl.id}
                    className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-center space-y-2 relative group hover:border-amber-500/40 transition-colors"
                  >
                    <div className="text-xs font-bold text-amber-500">Table {tbl.number}</div>
                    <div className="text-2xl font-bold font-serif text-[var(--fg)]">{tbl.capacity}</div>
                    <div className="text-[10px] text-[var(--fg-subtle)] uppercase tracking-wider">{tbl.area}</div>
                    <button
                      onClick={() => handleDeleteTable(tbl.id)}
                      className="absolute top-2 right-2 p-1 text-[var(--fg-subtle)] hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: MENU & DISHES (M1, M2) */}
          {activeTab === 'menu' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-serif text-[var(--fg)]">Menu & Dish Catalog</h2>
                  <p className="text-xs text-[var(--fg-subtle)]">
                    {dishes.length} items configured with dietary tags and spice levels
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`/api/owner/restaurants/${selectedRestaurantId}/dishes/csv-export`}
                    download
                    className="flex items-center gap-1 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--fg)] hover:bg-[var(--surface-hover)]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </a>
                  <button
                    onClick={() => setShowCsvModal(true)}
                    className="flex items-center gap-1 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--fg)] hover:bg-[var(--surface-hover)]"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import CSV</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingDish({ name: '', price: 300, isVeg: true, spiceLevel: 'medium', category: 'main' });
                      setShowDishModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 text-stone-950 font-semibold text-xs hover:bg-amber-400 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Dish</span>
                  </button>
                </div>
              </div>

              {/* Category Filter */}
              <div className="flex flex-wrap items-center gap-2">
                {['all', 'starter', 'main', 'dessert', 'beverage', 'special'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setDishCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition-colors ${
                      dishCategoryFilter === cat
                        ? 'bg-amber-500 text-stone-950 font-bold'
                        : 'bg-[var(--surface)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] border border-[var(--border)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Dishes Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {dishes
                  .filter((d) => (dishCategoryFilter === 'all' ? true : d.category === dishCategoryFilter))
                  .map((dish) => (
                    <div
                      key={dish.id}
                      className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3 relative group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${dish.isVeg ? 'bg-emerald-500' : 'bg-rose-500'}`}
                              title={dish.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                            />
                            <h4 className="text-sm font-semibold text-[var(--fg)]">{dish.name}</h4>
                            {dish.isSignature && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-500 text-[10px] font-bold">
                                Signature
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--fg-subtle)] line-clamp-2">{dish.description || 'No description added'}</p>
                        </div>
                        <div className="text-sm font-bold text-amber-500">₹{dish.price}</div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="px-2 py-0.5 rounded-md bg-[var(--bg)] text-[var(--fg-subtle)] uppercase">
                          {dish.category}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[var(--bg)] text-[var(--fg-subtle)] capitalize">
                          {dish.spiceLevel} Spice
                        </span>
                        {dish.dietaryTags?.map((tag) => (
                          <span key={tag} className="px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">
                            {tag}
                          </span>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-[var(--border)] flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setEditingDish(dish);
                            setShowDishModal(true);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-[var(--border)] text-xs text-[var(--fg-muted)] hover:text-[var(--fg)]"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteDish(dish.id)}
                          className="p-1 text-[var(--fg-subtle)] hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* TAB 5: OFFERS & FLASH DEALS (F1-F3) */}
          {activeTab === 'offers' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-serif text-[var(--fg)]">Deals & Promotional Campaigns</h2>
                  <p className="text-xs text-[var(--fg-subtle)]">Drive diner volume during off-peak slots with instant specials</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setShowFlashModal(true);
                      handleFlashPreview();
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-stone-950 font-bold text-xs shadow-md"
                  >
                    <Zap className="w-4 h-4" />
                    <span>Flash Deal</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingOffer({ title: '', discountType: 'percentage', discountValue: 15, status: 'active' });
                      setShowOfferModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--fg)] hover:bg-[var(--surface-hover)]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Campaign</span>
                  </button>
                </div>
              </div>

              {/* Offers List */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {offers.map((offer) => (
                  <div
                    key={offer.id}
                    className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3 relative"
                  >
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/10 text-amber-500 border border-amber-500/20">
                          {offer.isFlashOffer ? 'Flash Special' : 'Standard Deal'}
                        </span>
                        <h4 className="text-sm font-semibold text-[var(--fg)]">{offer.title}</h4>
                      </div>
                      <div className="text-xl font-bold font-serif text-amber-500">
                        {offer.discountType === 'percentage' ? `${offer.discountValue}% OFF` : `₹${offer.discountValue} OFF`}
                      </div>
                    </div>

                    <p className="text-xs text-[var(--fg-subtle)]">{offer.description}</p>

                    <div className="text-[11px] text-[var(--fg-subtle)] space-y-0.5 pt-2 border-t border-[var(--border)]">
                      <div>Valid until: {new Date(offer.endDate || offer.validTo || Date.now()).toLocaleDateString()}</div>
                      {offer.minimumSpend && <div>Min. Spend: ₹{offer.minimumSpend}</div>}
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        onClick={() => handleDeleteOffer(offer.id)}
                        className="text-xs text-rose-400 hover:underline"
                      >
                        Delete Offer
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: REVIEWS & REPUTATION (V1, V2) */}
          {activeTab === 'reviews' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold font-serif text-[var(--fg)]">Customer Reviews & Feedback</h2>
                <p className="text-xs text-[var(--fg-subtle)]">Reply to diner feedback with verified owner stamp</p>
              </div>

              <div className="space-y-4">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="space-y-0.5">
                        <div className="font-semibold text-sm text-[var(--fg)] flex items-center gap-2">
                          <span>{rev.author}</span>
                          <div className="flex items-center text-amber-400 text-xs">
                            <Star className="w-3.5 h-3.5 fill-amber-400" />
                            <span className="ml-1 font-bold">{rev.rating}</span>
                          </div>
                        </div>
                        <div className="text-[11px] text-[var(--fg-subtle)]">{rev.date}</div>
                      </div>

                      <button
                        onClick={() => {
                          setFlaggingReviewId(rev.id);
                          setShowFlagModal(true);
                        }}
                        className="text-[11px] text-[var(--fg-subtle)] hover:text-rose-400 flex items-center gap-1"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>Report</span>
                      </button>
                    </div>

                    <p className="text-xs text-[var(--fg-muted)] leading-relaxed">{rev.comment}</p>

                    {/* Existing Owner Reply */}
                    {rev.ownerReply && (
                      <div className="p-3 rounded-xl bg-[var(--bg)] border border-amber-500/20 text-xs space-y-1">
                        <div className="font-bold text-amber-500 text-[11px]">Owner Response</div>
                        <p className="text-[var(--fg-muted)]">{rev.ownerReply.text}</p>
                      </div>
                    )}

                    {/* Reply Input Box */}
                    {!rev.ownerReply && (
                      <div className="pt-2 flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Write a courteous owner response..."
                          value={replyTextMap[rev.id] || ''}
                          onChange={(e) => setReplyTextMap({ ...replyTextMap, [rev.id]: e.target.value })}
                          className="flex-1 px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none focus:border-amber-500"
                        />
                        <button
                          onClick={() => handleSendReviewReply(rev.id)}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs"
                        >
                          Send
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 7: PRIVACY-SAFE ANALYTICS (N1-N3) */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-serif text-[var(--fg)]">Performance & Discovery Funnel</h2>
                  <p className="text-xs text-[var(--fg-subtle)]">Aggregate impressions, conversions, and local k-anonymous benchmarks</p>
                </div>
                <div className="flex items-center gap-2">
                  {[7, 30, 90].map((d) => (
                    <button
                      key={d}
                      onClick={() => setAnalyticsDays(d)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                        analyticsDays === d
                          ? 'bg-amber-500 text-stone-950 font-bold'
                          : 'bg-[var(--surface)] text-[var(--fg-muted)] border border-[var(--border)]'
                      }`}
                    >
                      {d} Days
                    </button>
                  ))}
                  <a
                    href={`/api/owner/restaurants/${selectedRestaurantId}/analytics/export`}
                    download
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--fg)] hover:bg-[var(--surface-hover)]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </a>
                </div>
              </div>

              {/* Conversion Funnel */}
              <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
                <h3 className="text-sm font-semibold text-[var(--fg)]">Discovery to Booking Funnel</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-center">
                  <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                    <div className="text-xs text-[var(--fg-subtle)]">Catalog Views</div>
                    <div className="text-xl font-bold font-serif text-[var(--fg)] mt-1">
                      {analytics?.funnel?.views || 1420}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                    <div className="text-xs text-[var(--fg-subtle)]">Details Opened</div>
                    <div className="text-xl font-bold font-serif text-[var(--fg)] mt-1">
                      {analytics?.funnel?.clicks || 480}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                    <div className="text-xs text-[var(--fg-subtle)]">Tables Reserved</div>
                    <div className="text-xl font-bold font-serif text-[var(--fg)] mt-1">
                      {analytics?.funnel?.bookings || reservations.length}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                    <div className="text-xs text-[var(--fg-subtle)]">Conversion Rate</div>
                    <div className="text-xl font-bold font-serif text-emerald-400 mt-1">
                      {analytics?.funnel?.conversionRate || 7.8}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Local Area Benchmark (N2: k >= 5 anonymity rule) */}
              {analytics?.benchmark && (
                <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--fg)]">Local Area Competitor Benchmark</h3>
                    <span className="text-[11px] text-[var(--fg-subtle)]">k-Anonymity Verified</span>
                  </div>
                  {analytics.benchmark.areaAverageRating ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2">
                      <div className="text-xs">
                        <span className="text-[var(--fg-subtle)]">Neighborhood Avg Rating: </span>
                        <span className="font-bold text-[var(--fg)]">{analytics.benchmark.areaAverageRating} ★</span>
                      </div>
                      <div className="text-xs">
                        <span className="text-[var(--fg-subtle)]">Area Avg Conversion: </span>
                        <span className="font-bold text-[var(--fg)]">{analytics.benchmark.areaConversionRate}%</span>
                      </div>
                      <div className="text-xs">
                        <span className="text-[var(--fg-subtle)]">Peer Venues Sample: </span>
                        <span className="font-bold text-[var(--fg)]">{analytics.benchmark.sampleSize} Venues</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--fg-subtle)]">{analytics.benchmark.message}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 8: HOURS & CLOSURES (P3) */}
          {activeTab === 'hours' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-serif text-[var(--fg)]">Operating Hours & Temporary Closures</h2>
                  <p className="text-xs text-[var(--fg-subtle)]">
                    Changes broadcast instantly to nearby diners on live discovery
                  </p>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
                <div className="space-y-3">
                  {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => (
                    <div key={day} className="flex items-center justify-between text-xs py-2 border-b border-[var(--border)] last:border-none">
                      <span className="capitalize font-medium text-[var(--fg)]">{day}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-[var(--fg-muted)]">12:00 PM – 11:00 PM</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold">
                          Open
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 9: STAFF & ROLES (O3) */}
          {activeTab === 'staff' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-serif text-[var(--fg)]">Staff Accounts & Permissions</h2>
                  <p className="text-xs text-[var(--fg-subtle)]">Invite team members with role-based access</p>
                </div>
                <button
                  onClick={() => setShowStaffModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 text-stone-950 font-semibold text-xs hover:bg-amber-400 transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Invite Staff</span>
                </button>
              </div>

              {/* Staff List */}
              <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--bg)] border-b border-[var(--border)] text-[var(--fg-subtle)]">
                    <tr>
                      <th className="p-3.5">Name & Email</th>
                      <th className="p-3.5">Role</th>
                      <th className="p-3.5">Permissions</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {staffList.map((st) => (
                      <tr key={st.id} className="hover:bg-[var(--surface-hover)]/40 transition-colors">
                        <td className="p-3.5">
                          <div className="font-semibold text-[var(--fg)]">{st.name}</div>
                          <div className="text-[11px] text-[var(--fg-subtle)]">{st.email}</div>
                        </td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/10 text-amber-500">
                            {st.role}
                          </span>
                        </td>
                        <td className="p-3.5 text-[11px] text-[var(--fg-subtle)]">
                          {st.permissions?.join(', ') || 'All Permissions'}
                        </td>
                        <td className="p-3.5 text-right">
                          {st.role !== 'owner' && (
                            <button
                              onClick={() => handleRemoveStaff(st.id)}
                              className="text-xs text-rose-400 hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pending Invites */}
              {staffInvites.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-[var(--fg-subtle)] uppercase tracking-wider">Pending Invitations</h4>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] text-xs">
                    {staffInvites.map((inv) => (
                      <div key={inv.id} className="p-3 flex items-center justify-between">
                        <div>
                          <span className="font-medium text-[var(--fg)]">{inv.email}</span>
                          <span className="ml-2 text-[10px] text-amber-500 uppercase font-bold">({inv.role})</span>
                        </div>
                        <span className="text-[11px] text-[var(--fg-subtle)]">Token: {inv.token.substring(0, 8)}...</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 10: PROFILE & BRANDING (P1, P2) */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold font-serif text-[var(--fg)]">Restaurant Profile & Settings</h2>
                <p className="text-xs text-[var(--fg-subtle)]">Update venue information displayed in diner search results</p>
              </div>

              <form onSubmit={handleSaveProfile} className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--fg-subtle)]">Restaurant Name</label>
                    <input
                      type="text"
                      value={editProfileName}
                      onChange={(e) => setEditProfileName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--fg-subtle)]">Tagline</label>
                    <input
                      type="text"
                      value={editProfileTagline}
                      onChange={(e) => setEditProfileTagline(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--fg-subtle)]">Contact Phone</label>
                    <input
                      type="text"
                      value={editProfilePhone}
                      onChange={(e) => setEditProfilePhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--fg-subtle)]">Website</label>
                    <input
                      type="text"
                      value={editProfileWebsite}
                      onChange={(e) => setEditProfileWebsite(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--fg-subtle)]">Full Address</label>
                  <input
                    type="text"
                    value={editProfileAddress}
                    onChange={(e) => setEditProfileAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--fg-subtle)]">Description</label>
                  <textarea
                    rows={3}
                    value={editProfileDesc}
                    onChange={(e) => setEditProfileDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Photos Gallery */}
                <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                  <label className="text-xs font-semibold text-[var(--fg)]">Photos Gallery ({editProfilePhotos.length})</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Paste image URL (https://...)"
                      value={newPhotoUrl}
                      onChange={(e) => setNewPhotoUrl(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newPhotoUrl.trim()) {
                          setEditProfilePhotos([...editProfilePhotos, newPhotoUrl.trim()]);
                          setNewPhotoUrl('');
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 text-stone-950 font-semibold text-xs"
                    >
                      Add Photo
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    {editProfilePhotos.map((url, idx) => (
                      <div key={idx} className="relative w-20 h-20 rounded-xl overflow-hidden border border-[var(--border)] group">
                        <img src={url} alt="Restaurant" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setEditProfilePhotos(editProfilePhotos.filter((_, i) => i !== idx))}
                          className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end pt-4 border-t border-[var(--border)]">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center gap-2 transition-colors"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>

      {/* WALK-IN MODAL */}
      {showWalkInModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateWalkIn}
            className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-serif text-[var(--fg)]">Record Walk-in Guest</h3>
              <button type="button" onClick={() => setShowWalkInModal(false)}>
                <X className="w-5 h-5 text-[var(--fg-subtle)]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[var(--fg-subtle)]">Guest Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[var(--fg-subtle)]">Party Size</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={walkInParty}
                    onChange={(e) => setWalkInParty(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  />
                </div>
                <div>
                  <label className="text-[var(--fg-subtle)]">Arrival Time</label>
                  <input
                    type="time"
                    value={walkInTime}
                    onChange={(e) => setWalkInTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  />
                </div>
              </div>

              <div>
                <label className="text-[var(--fg-subtle)]">Phone Number (Optional)</label>
                <input
                  type="text"
                  placeholder="+91 98765 43210"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                />
              </div>

              <div>
                <label className="text-[var(--fg-subtle)]">Assign Table (Optional)</label>
                <select
                  value={walkInTableId}
                  onChange={(e) => setWalkInTableId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                >
                  <option value="">Auto assign first available</option>
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      Table {t.number} ({t.capacity}p - {t.area})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowWalkInModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--fg-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-500 font-bold text-xs text-stone-950 hover:bg-amber-400"
              >
                Confirm & Seat
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FLASH DEAL LAUNCHER MODAL */}
      {showFlashModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" />
                <h3 className="text-base font-bold font-serif text-[var(--fg)]">Broadcast Flash Special</h3>
              </div>
              <button type="button" onClick={() => setShowFlashModal(false)}>
                <X className="w-5 h-5 text-[var(--fg-subtle)]" />
              </button>
            </div>

            <p className="text-xs text-[var(--fg-subtle)]">
              Notify active diners within your local area right now with a limited-time incentive.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[var(--fg-subtle)]">Discount Percentage</label>
                <div className="flex gap-2 mt-1">
                  {[15, 20, 25, 30].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setFlashDiscount(pct)}
                      className={`flex-1 py-1.5 rounded-xl border text-xs font-bold ${
                        flashDiscount === pct
                          ? 'bg-amber-500 text-stone-950 border-amber-500'
                          : 'bg-[var(--bg)] border-[var(--border)] text-[var(--fg-muted)]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[var(--fg-subtle)]">Valid Duration</label>
                  <select
                    value={flashHours}
                    onChange={(e) => setFlashHours(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  >
                    <option value={1}>Next 1 Hour</option>
                    <option value={2}>Next 2 Hours</option>
                    <option value={3}>Next 3 Hours</option>
                    <option value={4}>Next 4 Hours</option>
                  </select>
                </div>

                <div>
                  <label className="text-[var(--fg-subtle)]">Radius (km)</label>
                  <select
                    value={flashRadius}
                    onChange={(e) => setFlashRadius(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  >
                    <option value={1}>1 km (Immediate)</option>
                    <option value={2}>2 km (Neighborhood)</option>
                    <option value={3}>3 km (Standard)</option>
                    <option value={5}>5 km (Extended)</option>
                  </select>
                </div>
              </div>

              {/* Reach Preview Result */}
              <div className="p-3 rounded-xl bg-[var(--bg)] border border-amber-500/20 text-center space-y-1">
                <div className="text-[11px] text-[var(--fg-subtle)]">Estimated Aggregate Reach</div>
                <div className="text-xl font-bold font-serif text-amber-500">
                  ~{flashReachPreview !== null ? flashReachPreview : '30-45'} Active Diners
                </div>
                <div className="text-[10px] text-[var(--fg-subtle)]">
                  Within {flashRadius} km geofence on live discovery
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowFlashModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--fg-muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleFlashBroadcast}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-stone-950 font-bold text-xs shadow-md hover:brightness-110"
              >
                Broadcast Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV IMPORT MODAL */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-serif text-[var(--fg)]">Import Menu from CSV</h3>
              <button type="button" onClick={() => setShowCsvModal(false)}>
                <X className="w-5 h-5 text-[var(--fg-subtle)]" />
              </button>
            </div>

            <p className="text-xs text-[var(--fg-subtle)]">
              Paste CSV text with columns: <code className="text-amber-500">name,category,price,isVeg,spiceLevel,description</code>
            </p>

            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="name,category,price,isVeg,spiceLevel,description&#10;Truffle Pasta,main,450,true,mild,Creamy tagliatelle with black truffle"
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--fg-muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportCsv}
                className="px-4 py-2 rounded-xl bg-amber-500 font-bold text-xs text-stone-950"
              >
                Import Dishes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TABLE MODAL */}
      {showTableModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTable}
            className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-serif text-[var(--fg)]">
                {editingTable?.id ? 'Edit Table' : 'Add New Table'}
              </h3>
              <button type="button" onClick={() => setShowTableModal(false)}>
                <X className="w-5 h-5 text-[var(--fg-subtle)]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[var(--fg-subtle)]">Table Number or Identifier *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. T1, Rooftop-4"
                  value={editingTable?.number || ''}
                  onChange={(e) => setEditingTable((prev) => ({ ...prev, number: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[var(--fg-subtle)]">Seating Capacity</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={editingTable?.capacity || 4}
                    onChange={(e) => setEditingTable((prev) => ({ ...prev, capacity: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  />
                </div>

                <div>
                  <label className="text-[var(--fg-subtle)]">Floor Area</label>
                  <select
                    value={editingTable?.area || 'indoor'}
                    onChange={(e) => setEditingTable((prev) => ({ ...prev, area: e.target.value as any }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  >
                    <option value="indoor">Indoor Dining</option>
                    <option value="outdoor">Outdoor Patio</option>
                    <option value="rooftop">Rooftop Deck</option>
                    <option value="window">Window Side</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowTableModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--fg-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-500 font-bold text-xs text-stone-950 hover:bg-amber-400"
              >
                Save Table
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DISH MODAL */}
      {showDishModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDish}
            className="w-full max-w-lg bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-serif text-[var(--fg)]">
                {editingDish?.id ? 'Edit Dish' : 'Add New Dish'}
              </h3>
              <button type="button" onClick={() => setShowDishModal(false)}>
                <X className="w-5 h-5 text-[var(--fg-subtle)]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[var(--fg-subtle)]">Dish Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Paneer Tikka Masala"
                  value={editingDish?.name || ''}
                  onChange={(e) => setEditingDish((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[var(--fg-subtle)]">Category</label>
                  <select
                    value={editingDish?.category || 'main'}
                    onChange={(e) => setEditingDish((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  >
                    <option value="starter">Starter</option>
                    <option value="main">Main Course</option>
                    <option value="dessert">Dessert</option>
                    <option value="beverage">Beverage</option>
                    <option value="special">Chef Special</option>
                  </select>
                </div>

                <div>
                  <label className="text-[var(--fg-subtle)]">Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editingDish?.price || 0}
                    onChange={(e) => setEditingDish((prev) => ({ ...prev, price: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  />
                </div>

                <div>
                  <label className="text-[var(--fg-subtle)]">Spice Level</label>
                  <select
                    value={editingDish?.spiceLevel || 'medium'}
                    onChange={(e) => setEditingDish((prev) => ({ ...prev, spiceLevel: e.target.value as any }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  >
                    <option value="mild">Mild</option>
                    <option value="medium">Medium</option>
                    <option value="spicy">Spicy</option>
                    <option value="extra_spicy">Extra Spicy</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingDish?.isVeg ?? true}
                    onChange={(e) => setEditingDish((prev) => ({ ...prev, isVeg: e.target.checked }))}
                    className="rounded text-amber-500"
                  />
                  <span>Vegetarian</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingDish?.isSignature ?? false}
                    onChange={(e) => setEditingDish((prev) => ({ ...prev, isSignature: e.target.checked }))}
                    className="rounded text-amber-500"
                  />
                  <span>Chef Signature</span>
                </label>
              </div>

              <div>
                <label className="text-[var(--fg-subtle)]">Description</label>
                <textarea
                  rows={2}
                  placeholder="Ingredients, preparation details..."
                  value={editingDish?.description || ''}
                  onChange={(e) => setEditingDish((prev) => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDishModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--fg-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-500 font-bold text-xs text-stone-950 hover:bg-amber-400"
              >
                Save Dish
              </button>
            </div>
          </form>
        </div>
      )}

      {/* OFFER MODAL */}
      {showOfferModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveOffer}
            className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-serif text-[var(--fg)]">
                {editingOffer?.id ? 'Edit Offer' : 'Create Special Offer'}
              </h3>
              <button type="button" onClick={() => setShowOfferModal(false)}>
                <X className="w-5 h-5 text-[var(--fg-subtle)]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[var(--fg-subtle)]">Offer Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 20% Off Weekend Lunch"
                  value={editingOffer?.title || ''}
                  onChange={(e) => setEditingOffer((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[var(--fg-subtle)]">Discount Type</label>
                  <select
                    value={editingOffer?.discountType || 'percentage'}
                    onChange={(e) => setEditingOffer((prev) => ({ ...prev, discountType: e.target.value as any }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[var(--fg-subtle)]">Discount Value</label>
                  <input
                    type="number"
                    min="1"
                    value={editingOffer?.discountValue || 15}
                    onChange={(e) => setEditingOffer((prev) => ({ ...prev, discountValue: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                  />
                </div>
              </div>

              <div>
                <label className="text-[var(--fg-subtle)]">Description / Terms</label>
                <textarea
                  rows={2}
                  placeholder="Valid on orders above ₹800..."
                  value={editingOffer?.description || ''}
                  onChange={(e) => setEditingOffer((prev) => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowOfferModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--fg-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-500 font-bold text-xs text-stone-950 hover:bg-amber-400"
              >
                Publish Offer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STAFF INVITE MODAL */}
      {showStaffModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleInviteStaff}
            className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-serif text-[var(--fg)]">Invite Team Member</h3>
              <button type="button" onClick={() => setShowStaffModal(false)}>
                <X className="w-5 h-5 text-[var(--fg-subtle)]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[var(--fg-subtle)]">Staff Member Email *</label>
                <input
                  type="email"
                  required
                  placeholder="colleague@restaurant.com"
                  value={staffInviteEmail}
                  onChange={(e) => setStaffInviteEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                />
              </div>

              <div>
                <label className="text-[var(--fg-subtle)]">Assigned Role</label>
                <select
                  value={staffInviteRole}
                  onChange={(e) => setStaffInviteRole(e.target.value as StaffRole)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                >
                  <option value="manager">Manager (Menu, Hours, Floor, Reviews)</option>
                  <option value="host">Host (Table Bookings & Live Floor Only)</option>
                  <option value="viewer">Viewer (Read-only Analytics & Menu)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowStaffModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--fg-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-500 font-bold text-xs text-stone-950 hover:bg-amber-400"
              >
                Send Invitation
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FLAG REVIEW MODAL */}
      {showFlagModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleFlagReview}
            className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-serif text-[var(--fg)]">Report Customer Review</h3>
              <button type="button" onClick={() => setShowFlagModal(false)}>
                <X className="w-5 h-5 text-[var(--fg-subtle)]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[var(--fg-subtle)]">Reason for Report</label>
                <select
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                >
                  <option value="inappropriate">Abusive, profane, or offensive language</option>
                  <option value="spam">Commercial advertisement or spam</option>
                  <option value="competitor">Suspected fake or competitor review</option>
                  <option value="other">Other policy violation</option>
                </select>
              </div>

              <div>
                <label className="text-[var(--fg-subtle)]">Additional Context for Moderation Team</label>
                <textarea
                  rows={3}
                  placeholder="Provide any relevant details..."
                  value={flagNotes}
                  onChange={(e) => setFlagNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] mt-1"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowFlagModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--fg-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-500 font-bold text-xs text-white hover:bg-rose-600"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* HELP MODAL */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-serif text-[var(--fg)]">Partner Portal Help & Guides</h3>
              <button type="button" onClick={() => setShowHelpModal(false)}>
                <X className="w-5 h-5 text-[var(--fg-subtle)]" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[var(--fg-muted)] leading-relaxed">
              <p>
                Welcome to the SmartDine AI Restaurant Partner Portal. Here you manage table bookings, floor capacity, menu pricing, promotional campaigns, and customer reviews.
              </p>
              <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] space-y-1 text-[11px]">
                <div className="font-bold text-[var(--fg)]">Live Status Toggles:</div>
                <div>• <span className="text-emerald-400 font-semibold">Accepting Bookings:</span> Open for walk-ins and table reservations.</div>
                <div>• <span className="text-amber-400 font-semibold">Busy:</span> Dining room is full; shows estimated wait time on live search.</div>
                <div>• <span className="text-rose-400 font-semibold">Closed Today:</span> Marks venue closed immediately across live discovery.</div>
              </div>
              <p>
                All updates made here sync in real-time with zero lag to nearby diners looking for food right now.
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="px-4 py-2 rounded-xl bg-amber-500 font-bold text-xs text-stone-950"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
