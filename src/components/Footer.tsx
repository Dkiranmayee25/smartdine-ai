import React from 'react';
import { Sparkles, Compass, Heart, CalendarCheck, Sliders, ShieldCheck } from 'lucide-react';

interface FooterProps {
  onSelectTab: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onSelectTab }) => {
  return (
    <footer className="bg-stone-950 text-stone-400 border-t border-stone-800 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-amber-600 flex items-center justify-center text-white">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="font-serif font-bold text-lg text-white">SmartDine AI</span>
            </div>
            <p className="text-stone-400 text-xs leading-relaxed">
              Find the perfect place to eat nearby with smart, personalized dining suggestions tailored to your taste, budget, and cravings.
            </p>
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded bg-stone-900 border border-stone-800 text-[11px] text-amber-400">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
              <span>Smart Dining Recommendations</span>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-stone-200 uppercase tracking-wider text-[11px] mb-3">Explore</h4>
            <ul className="space-y-2">
              <li>
                <button onClick={() => onSelectTab('discovery')} className="hover:text-amber-400 transition-colors">
                  Explore Dining
                </button>
              </li>
              <li>
                <button onClick={() => onSelectTab('ai-assistant')} className="hover:text-amber-400 transition-colors">
                  SmartDine Assistant
                </button>
              </li>
              <li>
                <button onClick={() => onSelectTab('compare')} className="hover:text-amber-400 transition-colors">
                  Compare Restaurants
                </button>
              </li>
              <li>
                <button onClick={() => onSelectTab('reservations')} className="hover:text-amber-400 transition-colors">
                  Table Reservations
                </button>
              </li>
              <li>
                <button onClick={() => onSelectTab('preferences')} className="hover:text-amber-400 transition-colors">
                  Dining Preferences
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-stone-200 uppercase tracking-wider text-[11px] mb-3">About SmartDine</h4>
            <ul className="space-y-2 text-stone-400">
              <li>Verified Restaurant Menus</li>
              <li>Real-Time Table Bookings</li>
              <li>Dietary & Allergen Filtering</li>
              <li>Location-Based Suggestions</li>
              <li>Community Ratings & Reviews</li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-semibold text-stone-200 uppercase tracking-wider text-[11px]">Help & Support</h4>
            <p className="text-stone-400 text-xs">
              Need assistance or have feedback on a dining experience? Our team is here to help.
            </p>
            <div className="flex flex-col space-y-1.5 text-stone-300 text-xs">
              <span className="hover:text-amber-300 cursor-pointer">Frequently Asked Questions</span>
              <span className="hover:text-amber-300 cursor-pointer">Privacy Policy</span>
              <span className="hover:text-amber-300 cursor-pointer">Terms of Service</span>
            </div>
          </div>
        </div>

        <div className="border-t border-stone-850 mt-10 pt-6 flex flex-col sm:flex-row justify-between items-center text-[11px] text-stone-500">
          <p>© 2026 SmartDine AI. All rights reserved.</p>
          <p className="mt-2 sm:mt-0 font-sans text-[11px] text-stone-500">Crafted for memorable dining experiences</p>
        </div>
      </div>
    </footer>
  );
};
