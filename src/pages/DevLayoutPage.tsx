import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  Sparkles,
  Heart,
  CalendarCheck,
  Users,
  Search,
  CheckCircle2,
  Layers,
  Smartphone,
  Monitor,
  Palette,
  Shield,
  Sliders,
  Eye,
  ArrowRight,
  Info
} from 'lucide-react';
import { PageMeta } from '../components/PageMeta.js';
import {
  Button,
  IconButton,
  Input,
  Select,
  Checkbox,
  Radio,
  Switch,
  Slider,
  Chip,
  Badge,
  Avatar,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardBody,
  CardFooter,
  Tabs,
  Accordion,
  Modal,
  Drawer,
  BottomSheet,
  Dropdown,
  Tooltip,
  Skeleton,
  EmptyState,
  Pagination,
  Breadcrumbs,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Rating,
  PriceTag,
  StatusChip
} from '../components/ui/index.js';
import { useTheme } from '../context/ThemeContext.js';
import { ThemeSwitcher } from '../components/ThemeSwitcher.js';
import { LanguageSwitcher } from '../components/LanguageSwitcher.js';

export const DevLayoutPage: React.FC = () => {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('sandbox');
  const [sandboxSubTab, setSandboxSubTab] = useState<'explore' | 'restaurant' | 'home'>('explore');
  const [sandboxViewMode, setSandboxViewMode] = useState<'grid' | 'list' | 'split' | 'map'>('split');
  const [sandboxVegOnly, setSandboxVegOnly] = useState(false);
  const [sandboxRating, setSandboxRating] = useState(4.0);
  const [sandboxLightbox, setSandboxLightbox] = useState(false);
  const [sandboxGuests, setSandboxGuests] = useState(2);
  const [sandboxMenuCat, setSandboxMenuCat] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [switchChecked, setSwitchChecked] = useState(true);
  const [sliderVal, setSliderVal] = useState(60);
  const [page, setPage] = useState(1);

  const routeMap = [
    { path: '/', label: 'Home Page', desc: 'Category carousels, top picks, collections, owner CTA' },
    { path: '/explore', label: 'Explore & Search', desc: 'Filter sidebar, interactive map, compare tray' },
    { path: '/restaurant/rest-blr-01', label: 'Restaurant Detail', desc: 'Photo hero, sticky booking card, full menu, reviews' },
    { path: '/assistant', label: 'AI Dining Assistant', desc: 'Conversational agent, 12-stage RAG, proof blocks' },
    { path: '/plans', label: 'Group Dining Plans', desc: 'Group RSVP, live radar map, split bill, voting' },
    { path: '/reservations', label: 'Reservations', desc: 'Upcoming and past bookings, modification, cancellation' },
    { path: '/favourites', label: 'Saved Favourites', desc: 'Bookmarked venues with quick reservations' },
    { path: '/compare', label: 'Compare Restaurants', desc: 'Side-by-side aspect, dietary, and budget evaluation' },
    { path: '/profile', label: 'Profile Dashboard', desc: 'Preferences, dining passport, badges, security & privacy' },
    { path: '/owner', label: 'Owner Portal', desc: 'Claimed restaurant management, reservations, reviews' },
    { path: '/admin', label: 'Admin Control Center', desc: 'Moderation, audit logs, catalog deduplication' },
    { path: '/login', label: 'Sign In', desc: 'Split layout, email OTP, social login' },
    { path: '/register', label: 'Register Account', desc: 'New diner onboarding with dietary preferences' }
  ];

  return (
    <div className="space-y-10 text-left">
      <PageMeta
        title="Layout & Design System Review"
        description="SmartDine AI layout architecture, UI components, responsive breakpoints, and theme inspection."
      />

      {/* Breadcrumb navigation */}
      <Breadcrumbs
        items={[
          { label: 'Developer', href: '/dev/layout' },
          { label: 'Layout & Design System', current: true }
        ]}
      />

      {/* Hero Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-[var(--border)]">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] text-xs font-bold uppercase tracking-wider mb-2">
            <Layers className="w-3.5 h-3.5" />
            <span>Architecture & Layout Review</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--fg)] tracking-tight">
            Design System & Layout Architecture
          </h1>
          <p className="text-sm text-[var(--fg-muted)] mt-1.5 max-w-2xl leading-relaxed">
            Standardized information architecture and component primitives inspired by industry benchmarks (Zomato, Swiggy, OpenTable), operating strictly on semantic theme tokens.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ThemeSwitcher />
          <LanguageSwitcher />
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        activeId={activeTab}
        onChange={setActiveTab}
        variant="pills"
        tabs={[
          { id: 'sandbox', label: 'Interactive Page Layouts', icon: <Eye className="w-4 h-4" /> },
          { id: 'components', label: 'UI Component Library', icon: <Layers className="w-4 h-4" /> },
          { id: 'routes', label: 'Route Map & Navigation', icon: <Compass className="w-4 h-4" /> },
          { id: 'themes', label: 'Theme & Tokens Audit', icon: <Palette className="w-4 h-4" /> },
          { id: 'layout', label: 'Grid & Responsive Rules', icon: <Monitor className="w-4 h-4" /> }
        ]}
      />

      {/* TAB 0: INTERACTIVE PAGE LAYOUTS (SANDBOX) */}
      {activeTab === 'sandbox' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          <div className="p-4 rounded-2xl bg-[var(--accent)]/10 border border-[var(--accent)]/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-[var(--accent)] uppercase tracking-wider">
                Interactive Food Discovery Benchmarks
              </p>
              <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                Test responsive architecture, split-view map modes, and sticky reservation patterns in real time across Daylight and Night themes.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={sandboxSubTab === 'explore' ? 'primary' : 'outline'}
                onClick={() => setSandboxSubTab('explore')}
              >
                Explore Split View
              </Button>
              <Button
                size="sm"
                variant={sandboxSubTab === 'restaurant' ? 'primary' : 'outline'}
                onClick={() => setSandboxSubTab('restaurant')}
              >
                Restaurant Detail
              </Button>
              <Button
                size="sm"
                variant={sandboxSubTab === 'home' ? 'primary' : 'outline'}
                onClick={() => setSandboxSubTab('home')}
              >
                Home Feed
              </Button>
            </div>
          </div>

          {/* SUB-VIEW 1: EXPLORE SPLIT VIEW */}
          {sandboxSubTab === 'explore' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-[var(--border)]">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[var(--fg)]">Explore & Search (Split Map Architecture)</h3>
                  <p className="text-xs text-[var(--fg-subtle)]">Interactive demonstration of sidebar filters, result cards, and sticky radar map.</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center bg-[var(--surface-hover)] border border-[var(--border)] rounded-lg p-0.5 text-xs">
                    {(['grid', 'list', 'split', 'map'] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => setSandboxViewMode(mode)}
                        className={`px-2.5 py-1 rounded capitalize font-medium cursor-pointer transition-colors ${
                          sandboxViewMode === mode ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold' : 'text-[var(--fg-muted)] hover:text-fg'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                  <Link to="/explore">
                    <Button size="sm" variant="primary" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                      Open Live /explore
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Active Filter Chips Row */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[var(--fg-subtle)]">Active filters:</span>
                {sandboxVegOnly && (
                  <Chip selected onRemove={() => setSandboxVegOnly(false)}>Pure Veg Only</Chip>
                )}
                {sandboxRating > 0 && (
                  <Chip selected onRemove={() => setSandboxRating(0)}>{sandboxRating}+ Stars</Chip>
                )}
                <Chip variant="default" onClick={() => {}}>Within 15 km</Chip>
                <Chip variant="default" onClick={() => {}}>Price: Low to High</Chip>
              </div>

              {/* Layout Content */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                {/* Left Filter Sidebar */}
                <div className="md:col-span-3 p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
                  <span className="font-bold text-xs uppercase tracking-wider text-[var(--accent)] block">
                    Filter & Refine
                  </span>
                  <div className="space-y-2">
                    <Checkbox
                      label="Pure Vegetarian"
                      description="100% strict veg catalog"
                      checked={sandboxVegOnly}
                      onChange={(e) => setSandboxVegOnly(e.target.checked)}
                    />
                    <Checkbox
                      label="Open Now Only"
                      description="Seating tables right now"
                      defaultChecked
                    />
                    <Checkbox
                      label="Outdoor Seating"
                      description="Rooftop or garden patio"
                    />
                  </div>
                  <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                    <label className="text-xs font-semibold text-[var(--fg)]">Minimum Rating</label>
                    <div className="flex gap-1.5">
                      {[3.5, 4.0, 4.5].map((r) => (
                        <button
                          key={r}
                          onClick={() => setSandboxRating(r)}
                          className={`flex-1 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                            sandboxRating === r
                              ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                              : 'bg-[var(--surface-hover)] border-[var(--border)] text-[var(--fg-muted)]'
                          }`}
                        >
                          {r}★
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Center Results List */}
                <div className={`${sandboxViewMode === 'split' ? 'md:col-span-5' : sandboxViewMode === 'map' ? 'hidden' : 'md:col-span-9'} space-y-4`}>
                  {[
                    {
                      id: 'rest-blr-01',
                      name: 'Nagarjuna Andhra Style Restaurant',
                      cuisine: 'Andhra • South Indian • Biryani',
                      rating: 4.6,
                      price: '₹800 for two',
                      distance: '3.2 km',
                      veg: false
                    },
                    {
                      id: 'rest-blr-02',
                      name: 'Sattvam Pure Vegetarian Fine Dining',
                      cuisine: 'Sattvic • Pure Veg • North Indian',
                      rating: 4.7,
                      price: '₹1,200 for two',
                      distance: '4.8 km',
                      veg: true
                    },
                    {
                      id: 'rest-blr-03',
                      name: 'Toscano Rooftop Italian',
                      cuisine: 'Italian • Wood-Fired Pizza • Wine',
                      rating: 4.5,
                      price: '₹1,800 for two',
                      distance: '5.1 km',
                      veg: false
                    }
                  ]
                    .filter((r) => (!sandboxVegOnly || r.veg) && r.rating >= sandboxRating)
                    .map((r) => (
                      <Card key={r.id} padding="md" className="hover:border-[var(--accent)]/50 transition-all">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-serif font-bold text-base text-[var(--fg)]">{r.name}</h4>
                              {r.veg && <Badge variant="success">Pure Veg</Badge>}
                            </div>
                            <p className="text-xs text-[var(--fg-subtle)] mt-0.5">{r.cuisine}</p>
                          </div>
                          <Badge variant="accent">{r.rating} ★</Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-[var(--fg-muted)] pt-3 mt-3 border-t border-[var(--border-subtle)]">
                          <span>{r.price} • {r.distance}</span>
                          <div className="flex gap-2">
                            <Link to={`/restaurant/${r.id}`}>
                              <Button size="sm" variant="primary">View Venue</Button>
                            </Link>
                          </div>
                        </div>
                      </Card>
                    ))}
                </div>

                {/* Right Sticky Map */}
                {(sandboxViewMode === 'split' || sandboxViewMode === 'map') && (
                  <div className={`${sandboxViewMode === 'map' ? 'md:col-span-9' : 'md:col-span-4'} h-80 md:h-[420px] rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] p-4 flex flex-col items-center justify-center text-center relative overflow-hidden`}>
                    <div className="w-12 h-12 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center mb-2">
                      <Compass className="w-6 h-6 animate-pulse" />
                    </div>
                    <p className="font-serif font-bold text-sm text-[var(--fg)]">Interactive Radar Map Preview</p>
                    <p className="text-xs text-[var(--fg-subtle)] max-w-xs mt-1">
                      Pins synchronize with active filter bounds in Koramangala & Indiranagar coordinates.
                    </p>
                    <div className="mt-4 flex gap-2">
                      <Badge variant="default">3 Venues Pinned</Badge>
                      <Badge variant="accent">15 km Radius</Badge>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SUB-VIEW 2: RESTAURANT DETAIL */}
          {sandboxSubTab === 'restaurant' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-[var(--border)]">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[var(--fg)]">Restaurant Page Architecture</h3>
                  <p className="text-xs text-[var(--fg-subtle)]">Photo gallery with lightbox, in-page tab navigation, menu filtering, and sticky table booking.</p>
                </div>
                <Link to="/restaurant/rest-blr-01">
                  <Button size="sm" variant="primary" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                    Open Live Restaurant Page
                  </Button>
                </Link>
              </div>

              {/* Photo Hero with Lightbox trigger */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                <div className="md:col-span-2 space-y-4">
                  <div
                    onClick={() => setSandboxLightbox(true)}
                    className="relative h-64 sm:h-80 rounded-2xl overflow-hidden bg-[var(--surface-hover)] border border-[var(--border)] cursor-pointer group shadow-sm"
                  >
                    <img
                      src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80"
                      alt="Restaurant Hero"
                      className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                    />
                    <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-black/60 text-white text-xs font-semibold backdrop-blur-md">
                      Click to Test Lightbox (4 Photos)
                    </div>
                  </div>

                  {/* In-Page Navigation Bar */}
                  <div className="flex gap-2 overflow-x-auto pb-1 border-b border-[var(--border)] text-xs">
                    {['Overview', 'Full Menu', 'Dietary Safety', 'Verified Reviews'].map((tab, idx) => (
                      <button
                        key={tab}
                        className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                          idx === 0 ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'bg-[var(--surface)] text-[var(--fg-muted)] hover:text-fg'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>

                  {/* Menu Category Switcher */}
                  <div className="space-y-3 pt-2">
                    <div className="flex gap-2 text-xs">
                      {['all', 'starters', 'mains', 'desserts'].map((cat) => (
                        <button
                          key={cat}
                          onClick={() => setSandboxMenuCat(cat)}
                          className={`px-3 py-1 rounded-full capitalize font-medium transition-colors cursor-pointer ${
                            sandboxMenuCat === cat
                              ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold'
                              : 'bg-[var(--surface-hover)] text-[var(--fg-muted)]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Card padding="sm">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-semibold text-xs text-[var(--fg)]">Andhra Special Thali</p>
                            <p className="text-[11px] text-[var(--fg-subtle)] mt-0.5">Steamed rice, gunpowder, sambar & curd</p>
                          </div>
                          <span className="font-mono text-xs font-bold text-[var(--accent)]">₹320</span>
                        </div>
                      </Card>
                      <Card padding="sm">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-semibold text-xs text-[var(--fg)]">Guntur Paneer Roast</p>
                            <p className="text-[11px] text-[var(--fg-subtle)] mt-0.5">Spicy red pepper roasted cottage cheese</p>
                          </div>
                          <span className="font-mono text-xs font-bold text-[var(--accent)]">₹290</span>
                        </div>
                      </Card>
                    </div>
                  </div>
                </div>

                {/* Right Sticky Booking Card */}
                <Card padding="md" className="space-y-4 shadow-md border-[var(--accent)]/30">
                  <div className="border-b border-[var(--border-subtle)] pb-3">
                    <h4 className="font-serif font-bold text-base text-[var(--fg)]">Instant Table Booking</h4>
                    <p className="text-xs text-[var(--fg-subtle)] mt-0.5">Guaranteed seating with live restaurant confirmation</p>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="font-semibold text-[var(--fg)] block mb-1">Party Size</label>
                      <div className="flex items-center justify-between p-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)]">
                        <span>{sandboxGuests} {sandboxGuests === 1 ? 'Guest' : 'Guests'}</span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => setSandboxGuests((g) => Math.max(1, g - 1))}
                            className="w-7 h-7 rounded-lg bg-[var(--surface)] text-[var(--fg)] font-bold border border-[var(--border)] cursor-pointer"
                          >
                            -
                          </button>
                          <button
                            onClick={() => setSandboxGuests((g) => Math.min(10, g + 1))}
                            className="w-7 h-7 rounded-lg bg-[var(--surface)] text-[var(--fg)] font-bold border border-[var(--border)] cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-[var(--fg)] block mb-1">Select Time Slot</label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {['12:30 PM', '1:00 PM', '1:30 PM', '7:30 PM', '8:00 PM', '8:30 PM'].map((slot, i) => (
                          <button
                            key={slot}
                            className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                              i === 1
                                ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                                : 'bg-[var(--surface-hover)] border-[var(--border)] text-[var(--fg-muted)]'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>

                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={() => alert(`Confirmed booking simulation for ${sandboxGuests} guests!`)}
                    >
                      Reserve Table for {sandboxGuests} Guests
                    </Button>
                  </div>
                </Card>
              </div>

              {/* Lightbox Simulation Modal */}
              {sandboxLightbox && (
                <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
                  <div className="relative max-w-2xl w-full text-center space-y-4">
                    <img
                      src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80"
                      alt="Lightbox"
                      className="rounded-2xl max-h-[70vh] mx-auto shadow-2xl"
                    />
                    <Button variant="secondary" onClick={() => setSandboxLightbox(false)}>
                      Close Lightbox
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SUB-VIEW 3: HOME FEED */}
          {sandboxSubTab === 'home' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-[var(--border)]">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[var(--fg)]">Home Page Discovery Feed</h3>
                  <p className="text-xs text-[var(--fg-subtle)]">Quick craving chips, circular "What's on your mind?" carousel, and curated collections.</p>
                </div>
                <Link to="/">
                  <Button size="sm" variant="primary" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                    Open Live Home Page
                  </Button>
                </Link>
              </div>

              {/* Quick Chips */}
              <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
                <span className="text-xs font-bold text-[var(--fg-subtle)] uppercase">Quick Search Filters:</span>
                <div className="flex flex-wrap gap-2">
                  <Chip variant="default">🟢 Open Now</Chip>
                  <Chip variant="default">📍 Near Me (&lt; 5 km)</Chip>
                  <Chip variant="default">🌿 Pure Veg</Chip>
                  <Chip variant="default">💳 Under ₹400</Chip>
                  <Chip variant="default">🍷 Date Night</Chip>
                  <Chip variant="default">⭐ 4.5+ Rating</Chip>
                </div>
              </div>

              {/* Circular Carousel Preview */}
              <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
                <span className="text-xs font-bold text-[var(--fg-subtle)] uppercase">Circular Category Carousel:</span>
                <div className="flex gap-4 overflow-x-auto pb-2">
                  {[
                    { name: 'Biryani', icon: '🥘' },
                    { name: 'Dosa', icon: '🥞' },
                    { name: 'Pizza', icon: '🍕' },
                    { name: 'Burgers', icon: '🍔' },
                    { name: 'Chai & Cafe', icon: '☕' },
                    { name: 'Pure Veg', icon: '🌿' }
                  ].map((c) => (
                    <div key={c.name} className="flex flex-col items-center gap-1.5 shrink-0">
                      <div className="w-16 h-16 rounded-full bg-[var(--surface-hover)] border-2 border-[var(--border)] flex items-center justify-center text-2xl shadow-xs">
                        {c.icon}
                      </div>
                      <span className="text-[11px] font-medium text-[var(--fg)]">{c.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: UI COMPONENT LIBRARY */}
      {activeTab === 'components' && (
        <div className="space-y-10 animate-in fade-in duration-200">
          {/* Buttons */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--fg)] flex items-center gap-2">
              <span>Buttons & IconButtons</span>
              <Badge variant="accent">Semantic Tokens</Badge>
            </h2>
            <Card padding="md">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary">Primary Button</Button>
                  <Button variant="secondary">Secondary Button</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="danger">Danger</Button>
                  <Button variant="primary" isLoading>Loading State</Button>
                  <Button variant="primary" leftIcon={<Sparkles className="w-4 h-4" />}>With Icon</Button>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-[var(--border-subtle)]">
                  <Button size="sm" variant="primary">Small (h-8)</Button>
                  <Button size="md" variant="primary">Medium (h-10)</Button>
                  <Button size="lg" variant="primary">Large (h-12)</Button>
                  <IconButton aria-label="Search" variant="secondary" size="md">
                    <Search className="w-4 h-4" />
                  </IconButton>
                  <IconButton aria-label="Favourite" variant="primary" size="md">
                    <Heart className="w-4 h-4" />
                  </IconButton>
                </div>
              </div>
            </Card>
          </section>

          {/* Form Controls */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--fg)]">Form Controls & Inputs</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card padding="md">
                <Input
                  label="Search Venue or Dish"
                  placeholder="e.g. Nagarjuna, Biryani..."
                  leftIcon={<Search className="w-4 h-4" />}
                  helperText="Press Enter to discover matching spots"
                />
              </Card>

              <Card padding="md">
                <Select
                  label="Sort By"
                  options={[
                    { value: 'recommended', label: 'SmartDine Recommended' },
                    { value: 'rating', label: 'Highest Rated (4.5+)' },
                    { value: 'distance', label: 'Nearest First' },
                    { value: 'cost_asc', label: 'Price: Low to High' }
                  ]}
                />
              </Card>

              <Card padding="md">
                <Slider
                  label="Maximum Distance (km)"
                  valueDisplay={`${sliderVal} km`}
                  min={1}
                  max={25}
                  value={sliderVal}
                  onChange={(e) => setSliderVal(Number(e.target.value))}
                />
              </Card>
            </div>

            <Card padding="md">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <Checkbox
                  label="Pure Vegetarian Only"
                  description="Mandatory 100% veg catalog filter"
                  defaultChecked
                />
                <Radio
                  name="dining_type"
                  label="Dine-In Table Reservation"
                  description="Instant guaranteed seating confirmation"
                  defaultChecked
                />
                <Switch
                  label="Live Location Sync"
                  description="Continuously bias search by GPS coords"
                  checked={switchChecked}
                  onChange={(e) => setSwitchChecked(e.target.checked)}
                />
              </div>
            </Card>
          </section>

          {/* Badges, Chips, Ratings & Statuses */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--fg)]">Chips, Badges, Ratings & Statuses</h2>
            <Card padding="md">
              <div className="space-y-5">
                <div>
                  <h4 className="text-xs font-bold text-[var(--fg-subtle)] uppercase tracking-wider mb-2.5">
                    Filter Chips (Interactive)
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    <Chip selected onRemove={() => {}}>South Indian</Chip>
                    <Chip selected onRemove={() => {}}>Pure Veg</Chip>
                    <Chip variant="default" onClick={() => {}}>Under ₹400</Chip>
                    <Chip variant="default" onClick={() => {}}>Outdoor Rooftop</Chip>
                    <Chip variant="accent" onClick={() => {}}>Romantic Mood</Chip>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)]">
                  <h4 className="text-xs font-bold text-[var(--fg-subtle)] uppercase tracking-wider mb-2.5">
                    Ratings & Status Chips
                  </h4>
                  <div className="flex flex-wrap items-center gap-4">
                    <Rating score={4.8} reviewCount={1420} size="md" />
                    <Rating score={3.7} reviewCount={310} size="md" />
                    <PriceTag costForTwo={850} />
                    <PriceTag priceLevel="luxury" />
                    <StatusChip status="open" />
                    <StatusChip status="closing_soon" />
                    <StatusChip status="arrived" />
                    <StatusChip status="running_late" />
                    <StatusChip status="confirmed" />
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)]">
                  <h4 className="text-xs font-bold text-[var(--fg-subtle)] uppercase tracking-wider mb-2.5">
                    Avatars & Badges
                  </h4>
                  <div className="flex flex-wrap items-center gap-4">
                    <Avatar name="Alice Organizer" size="sm" status="online" />
                    <Avatar name="Bob Diner" size="md" status="online" />
                    <Avatar name="Charlie Gourmet" size="lg" status="busy" />
                    <Badge variant="accent" dot>Trending</Badge>
                    <Badge variant="success">Verified Venue</Badge>
                    <Badge variant="warning">Fast Selling</Badge>
                    <Badge variant="danger">Limited Slots</Badge>
                  </div>
                </div>
              </div>
            </Card>
          </section>

          {/* Overlays: Modal, Drawer, BottomSheet */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--fg)]">Overlays & Dialogs</h2>
            <Card padding="md">
              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" onClick={() => setIsModalOpen(true)}>
                  Open Modal Dialog
                </Button>
                <Button variant="secondary" onClick={() => setIsDrawerOpen(true)}>
                  Open Side Drawer
                </Button>
                <Button variant="secondary" onClick={() => setIsBottomSheetOpen(true)}>
                  Open Mobile Bottom Sheet
                </Button>
              </div>
            </Card>

            <Modal
              isOpen={isModalOpen}
              onClose={() => setIsModalOpen(false)}
              title="Standard Dialog Modal"
              description="Accessible dialog with backdrop blur, focus management, and escape key listener."
            >
              <div className="space-y-4 text-xs text-[var(--fg-muted)]">
                <p>
                  This modal component adheres to WCAG AA guidelines with keyboard trap and dismissible backdrop.
                </p>
                <Button variant="primary" onClick={() => setIsModalOpen(false)}>
                  Understood
                </Button>
              </div>
            </Modal>

            <Drawer
              isOpen={isDrawerOpen}
              onClose={() => setIsDrawerOpen(false)}
              title="Filters & Options Drawer"
            >
              <div className="space-y-4 text-xs text-[var(--fg-muted)]">
                <p>Side drawer layout for comprehensive filter controls or detailed inspections.</p>
                <Button variant="primary" onClick={() => setIsDrawerOpen(false)}>
                  Apply Settings
                </Button>
              </div>
            </Drawer>

            <BottomSheet
              isOpen={isBottomSheetOpen}
              onClose={() => setIsBottomSheetOpen(false)}
              title="Mobile Quick Actions"
            >
              <div className="space-y-4 text-xs text-[var(--fg-muted)]">
                <p>Mobile-first draggable sheet for rapid venue filtering and booking controls.</p>
                <Button variant="primary" onClick={() => setIsBottomSheetOpen(false)} className="w-full">
                  Close Sheet
                </Button>
              </div>
            </BottomSheet>
          </section>

          {/* Data Table */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--fg)]">Data Table Component</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Restaurant</TableHead>
                  <TableHead>Cuisine</TableHead>
                  <TableHead>Neighborhood</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-semibold text-[var(--fg)]">Truffles & Herbs Bistro</TableCell>
                  <TableCell>Continental, Burgers</TableCell>
                  <TableCell>Koramangala</TableCell>
                  <TableCell><Rating score={4.7} showCount={false} size="sm" /></TableCell>
                  <TableCell><StatusChip status="open" /></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-semibold text-[var(--fg)]">Sattvam Pure Veg</TableCell>
                  <TableCell>Sattvic, North Indian</TableCell>
                  <TableCell>Sadashivanagar</TableCell>
                  <TableCell><Rating score={4.8} showCount={false} size="sm" /></TableCell>
                  <TableCell><StatusChip status="open" /></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-semibold text-[var(--fg)]">Nagarjuna Andhra Style</TableCell>
                  <TableCell>Andhra, South Indian</TableCell>
                  <TableCell>Residency Road</TableCell>
                  <TableCell><Rating score={4.6} showCount={false} size="sm" /></TableCell>
                  <TableCell><StatusChip status="closing_soon" /></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </section>
        </div>
      )}

      {/* TAB 2: ROUTE MAP */}
      {activeTab === 'routes' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[var(--fg)]">Real URL Route Map (React Router)</h2>
            <Badge variant="success">Deep-Linkable & SEO Ready</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {routeMap.map((route) => (
              <Link
                key={route.path}
                to={route.path}
                className="p-5 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] hover:shadow-[var(--shadow-md)] transition-all group select-none flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-mono text-xs font-bold text-[var(--accent)]">{route.path}</span>
                    <ArrowRight className="w-4 h-4 text-[var(--fg-subtle)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
                  </div>
                  <h3 className="font-semibold text-sm text-[var(--fg)] group-hover:text-[var(--accent)] transition-colors">
                    {route.label}
                  </h3>
                  <p className="text-xs text-[var(--fg-subtle)] mt-1">{route.desc}</p>
                </div>
              </Link>
            ))}
          </div>

          <Card padding="md">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
              <div className="text-xs text-[var(--fg-muted)] space-y-1">
                <span className="font-bold text-[var(--fg)]">Backward Compatibility Guarantee</span>
                <p>
                  Any existing links with legacy query parameters like <code className="text-[var(--accent)]">?tab=discovery</code>, <code className="text-[var(--accent)]">?tab=plans&planCode=xyz</code>, or <code className="text-[var(--accent)]">?restaurantId=123</code> are automatically intercepted by <code className="font-mono text-[var(--accent)]">LegacyTabRedirector</code> and transitioned to their canonical real URL route with zero broken links.
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: THEMES & TOKENS AUDIT */}
      {activeTab === 'themes' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-bold text-[var(--fg)]">Active Theme Tokens Audit</h2>
              <p className="text-xs text-[var(--fg-subtle)]">
                Active Theme: <span className="font-bold uppercase text-[var(--accent)]">{resolvedTheme}</span> (Selected: {theme})
              </p>
            </div>
            <ThemeSwitcher />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
            {[
              { token: '--bg', label: 'Background', color: 'var(--bg)' },
              { token: '--surface', label: 'Surface Card', color: 'var(--surface)' },
              { token: '--surface-hover', label: 'Hover Surface', color: 'var(--surface-hover)' },
              { token: '--border', label: 'Border', color: 'var(--border)' },
              { token: '--fg', label: 'Primary Text', color: 'var(--fg)' },
              { token: '--fg-muted', label: 'Muted Text', color: 'var(--fg-muted)' },
              { token: '--fg-subtle', label: 'Subtle Text', color: 'var(--fg-subtle)' },
              { token: '--accent', label: 'Accent Brand', color: 'var(--accent)' },
              { token: '--accent-hover', label: 'Accent Hover', color: 'var(--accent-hover)' },
              { token: '--success', label: 'Success / Veg', color: 'var(--success)' },
              { token: '--warning', label: 'Warning / Late', color: 'var(--warning)' },
              { token: '--danger', label: 'Danger / Non-Veg', color: 'var(--danger)' }
            ].map((t) => (
              <div key={t.token} className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] space-y-2">
                <div
                  className="w-full h-10 rounded-lg border border-[var(--border)] shadow-xs"
                  style={{ backgroundColor: t.color }}
                />
                <div>
                  <p className="font-mono text-[11px] font-bold text-[var(--fg)]">{t.token}</p>
                  <p className="text-[10px] text-[var(--fg-subtle)]">{t.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: RESPONSIVE GRID & RULES */}
      {activeTab === 'layout' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <h2 className="font-serif text-xl font-bold text-[var(--fg)]">Responsive Layout Specifications</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-[var(--fg-muted)]">
            <Card padding="md">
              <CardTitle className="mb-2">Desktop Layout (&ge; 1024px)</CardTitle>
              <ul className="space-y-2 list-disc list-inside">
                <li>Strict max-width of 1280px (<code className="font-mono text-[var(--accent)]">max-w-7xl</code>) centered on screen.</li>
                <li>12-column responsive layout grid (<code className="font-mono text-[var(--accent)]">grid-cols-12</code>).</li>
                <li>Sticky 64px header with central persistent search bar and location selector.</li>
                <li>Explore page dual-pane: Left collapsible filter column (3 cols), Center results (5 cols), Right sticky map (4 cols).</li>
                <li>Single primary action emphasized above the fold.</li>
              </ul>
            </Card>

            <Card padding="md">
              <CardTitle className="mb-2">Mobile Layout (&lt; 768px)</CardTitle>
              <ul className="space-y-2 list-disc list-inside">
                <li>4-column mobile fluid grid with zero horizontal scroll.</li>
                <li>Compact top header with logo, location chip, and search trigger.</li>
                <li>5-tab persistent bottom navigation bar with 44px touch targets.</li>
                <li>Full-screen search overlay with instant auto-suggestions.</li>
                <li>Bottom sheets for restaurant filters and booking workflows.</li>
              </ul>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};
