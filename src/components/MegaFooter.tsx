import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ShieldCheck, Download, Heart } from 'lucide-react';
import { LanguageSwitcher } from './LanguageSwitcher.js';
import { ThemeSwitcher } from './ThemeSwitcher.js';
import { useLocation } from '../context/LocationContext.js';
import { getPopularAreasForCity } from '../types/index.js';

export const MegaFooter: React.FC = () => {
  const locationCtx = useLocation();
  const { cityName, areas } = getPopularAreasForCity(locationCtx.label || 'Bengaluru');

  return (
    <footer className="w-full bg-[var(--surface)] text-[var(--fg-muted)] border-t border-[var(--border)] text-xs mt-16 pb-20 md:pb-12 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 md:gap-10">
          {/* Brand & Mission column */}
          <div className="space-y-4 lg:col-span-2 text-left">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center font-bold shadow-sm">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="font-serif font-bold text-lg text-[var(--fg)] tracking-tight">SmartDine AI</span>
            </Link>
            <p className="text-xs text-[var(--fg-subtle)] leading-relaxed max-w-sm">
              Discover verified local dining tailored to your taste, dietary preferences, and real-time cravings. Group planning, instant table bookings, and authentic recommendations.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--surface-hover)] border border-[var(--border)] text-[11px] text-[var(--accent)] font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified Menus & Safe Dining Assurance</span>
            </div>
          </div>

          {/* Cuisines */}
          <div className="text-left space-y-3">
            <h4 className="font-semibold text-[var(--fg)] uppercase tracking-wider text-[11px]">Popular Cuisines</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/explore?cuisine=South+Indian" className="hover:text-[var(--accent)] transition-colors">
                  South Indian & Tiffins
                </Link>
              </li>
              <li>
                <Link to="/explore?cuisine=Biryani" className="hover:text-[var(--accent)] transition-colors">
                  Authentic Biryani
                </Link>
              </li>
              <li>
                <Link to="/explore?cuisine=North+Indian" className="hover:text-[var(--accent)] transition-colors">
                  North Indian & Mughlai
                </Link>
              </li>
              <li>
                <Link to="/explore?cuisine=Asian" className="hover:text-[var(--accent)] transition-colors">
                  Pan-Asian & Dim Sum
                </Link>
              </li>
              <li>
                <Link to="/explore?cuisine=Continental" className="hover:text-[var(--accent)] transition-colors">
                  Cafes & Continental
                </Link>
              </li>
              <li>
                <Link to="/explore?dietary=pureVeg" className="hover:text-[var(--accent)] transition-colors">
                  Pure Vegetarian Delights
                </Link>
              </li>
            </ul>
          </div>

          {/* Neighborhoods / Popular Areas (Dynamically adapts to active city) */}
          <div className="text-left space-y-3">
            <h4 className="font-semibold text-[var(--fg)] uppercase tracking-wider text-[11px]">
              Popular Areas in {cityName}
            </h4>
            <ul className="space-y-2 text-xs">
              {areas.slice(0, 6).map((area) => (
                <li key={area.name}>
                  <Link
                    to={`/explore?area=${encodeURIComponent(area.query)}`}
                    className="hover:text-[var(--accent)] transition-colors"
                  >
                    {area.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Business & Legal */}
          <div className="text-left space-y-3">
            <h4 className="font-semibold text-[var(--fg)] uppercase tracking-wider text-[11px]">Business & Legal</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/partners" className="hover:text-[var(--accent)] transition-colors font-medium">
                  For restaurants
                </Link>
              </li>
              <li>
                <Link to="/plans" className="hover:text-[var(--accent)] transition-colors">
                  Group Dining Plans
                </Link>
              </li>
              <li>
                <Link to="/profile?section=privacy" className="hover:text-[var(--accent)] transition-colors">
                  Security & Privacy Controls
                </Link>
              </li>
              <li>
                <span className="text-[var(--fg-subtle)] cursor-default">
                  Terms of Service & Dining Policy
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar with switchers and copyright */}
        <div className="border-t border-[var(--border-subtle)] mt-10 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p className="text-[var(--fg-subtle)] text-[11px]">
            © {new Date().getFullYear()} SmartDine AI. Crafted for memorable dining experiences.
          </p>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
        </div>
      </div>
    </footer>
  );
};
