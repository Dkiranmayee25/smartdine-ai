import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Sparkles } from 'lucide-react';

interface CalendarPickerProps {
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (dateIso: string) => void;
  minDate?: string; // YYYY-MM-DD
  maxDate?: string; // YYYY-MM-DD
}

export const CalendarPicker: React.FC<CalendarPickerProps> = ({
  selectedDate,
  onSelectDate,
  minDate,
  maxDate
}) => {
  // Helper to format Date to YYYY-MM-DD in local time
  const formatISO = (d: Date): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const today = new Date();
  const todayISO = formatISO(today);
  const effectiveMin = minDate || todayISO;

  // Initial viewing month/year based on selectedDate or today
  const [viewYear, setViewYear] = useState<number>(() => {
    if (selectedDate) {
      const parts = selectedDate.split('-').map(Number);
      if (parts[0]) return parts[0];
    }
    return today.getFullYear();
  });

  const [viewMonth, setViewMonth] = useState<number>(() => {
    if (selectedDate) {
      const parts = selectedDate.split('-').map(Number);
      if (parts[1]) return parts[1] - 1;
    }
    return today.getMonth();
  });

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const weekdayShort = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  // Days in current viewing month
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  // Prevent navigating to months before the minimum date's month
  const minDateObj = new Date(effectiveMin + 'T00:00:00');
  const isPrevDisabled =
    viewYear < minDateObj.getFullYear() ||
    (viewYear === minDateObj.getFullYear() && viewMonth <= minDateObj.getMonth());

  // Quick helper dates
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowISO = formatISO(tomorrow);

  // Next Saturday for "Weekend"
  const getNextWeekendISO = () => {
    const d = new Date(today);
    const day = d.getDay();
    const diff = (6 - day + 7) % 7 || 7;
    d.setDate(d.getDate() + diff);
    return formatISO(d);
  };
  const weekendISO = getNextWeekendISO();

  // Selected date human readable
  const selectedFormatted = (() => {
    try {
      const parts = selectedDate.split('-').map(Number);
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      return d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return selectedDate;
    }
  })();

  return (
    <div className="bg-stone-850/90 border border-stone-800 rounded-2xl p-3.5 sm:p-4 space-y-3.5">
      {/* Quick selection chips */}
      <div className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-stone-800/80">
        <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider mr-1">
          Quick Date:
        </span>
        <button
          type="button"
          onClick={() => {
            onSelectDate(todayISO);
            setViewMonth(today.getMonth());
            setViewYear(today.getFullYear());
          }}
          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
            selectedDate === todayISO
              ? 'bg-amber-500 text-stone-950 font-bold shadow-sm'
              : 'bg-stone-900 border border-stone-750 text-stone-300 hover:text-white hover:border-stone-600'
          }`}
        >
          Today
        </button>
        <button
          type="button"
          onClick={() => {
            onSelectDate(tomorrowISO);
            setViewMonth(tomorrow.getMonth());
            setViewYear(tomorrow.getFullYear());
          }}
          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
            selectedDate === tomorrowISO
              ? 'bg-amber-500 text-stone-950 font-bold shadow-sm'
              : 'bg-stone-900 border border-stone-750 text-stone-300 hover:text-white hover:border-stone-600'
          }`}
        >
          Tomorrow
        </button>
        <button
          type="button"
          onClick={() => {
            onSelectDate(weekendISO);
            const wParts = weekendISO.split('-').map(Number);
            setViewMonth(wParts[1] - 1);
            setViewYear(wParts[0]);
          }}
          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
            selectedDate === weekendISO
              ? 'bg-amber-500 text-stone-950 font-bold shadow-sm'
              : 'bg-stone-900 border border-stone-750 text-stone-300 hover:text-white hover:border-stone-600'
          }`}
        >
          This Weekend
        </button>
      </div>

      {/* Month / Year Navigation */}
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          onClick={handlePrevMonth}
          disabled={isPrevDisabled}
          className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
          aria-label="Previous month"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center space-x-2 font-serif text-sm font-bold text-white tracking-wide">
          <CalendarIcon className="w-3.5 h-3.5 text-amber-500" />
          <span>
            {monthNames[viewMonth]} {viewYear}
          </span>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
          aria-label="Next month"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdayShort.map((day, idx) => (
          <div
            key={day}
            className={`text-[10px] font-bold uppercase tracking-wider py-1 ${
              idx === 0 || idx === 6 ? 'text-amber-400/80' : 'text-stone-400'
            }`}
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar days grid */}
      <div className="grid grid-cols-7 gap-1">
        {/* Leading empty cells */}
        {Array.from({ length: firstDayOfMonth }).map((_, i) => (
          <div key={`empty-${i}`} className="h-8 w-full" />
        ))}

        {/* Days of the month */}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const dayNum = i + 1;
          const cellDate = new Date(viewYear, viewMonth, dayNum);
          const cellDateISO = formatISO(cellDate);

          const isPast = cellDateISO < effectiveMin;
          const isMaxExceeded = maxDate ? cellDateISO > maxDate : false;
          const isDisabled = isPast || isMaxExceeded;
          const isSelected = selectedDate === cellDateISO;
          const isToday = todayISO === cellDateISO;

          return (
            <button
              type="button"
              key={cellDateISO}
              disabled={isDisabled}
              onClick={() => onSelectDate(cellDateISO)}
              className={`h-8 w-full rounded-xl text-xs font-semibold flex flex-col items-center justify-center relative transition-all ${
                isSelected
                  ? 'bg-amber-500 text-stone-950 font-bold shadow-md shadow-amber-500/25 scale-105 z-10'
                  : isDisabled
                  ? 'text-stone-600 opacity-40 cursor-not-allowed'
                  : 'text-stone-200 hover:bg-stone-800 hover:text-white'
              } ${isToday && !isSelected ? 'border border-amber-500/50 text-amber-300' : ''}`}
            >
              <span>{dayNum}</span>
              {isToday && !isSelected && (
                <span className="w-1 h-1 rounded-full bg-amber-400 absolute bottom-1" />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected date feedback bar */}
      <div className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 flex items-center justify-between text-xs text-stone-300">
        <span className="text-[11px] text-stone-400">Selected Date:</span>
        <span className="font-semibold text-amber-300 flex items-center space-x-1.5">
          <span>{selectedFormatted}</span>
        </span>
      </div>
    </div>
  );
};
