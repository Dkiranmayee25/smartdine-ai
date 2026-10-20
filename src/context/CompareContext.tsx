import React, { createContext, useContext, useState, useEffect } from 'react';
import { Restaurant } from '../types/index.js';

interface CompareContextType {
  compareList: Restaurant[];
  addToCompare: (restaurant: Restaurant) => boolean;
  removeFromCompare: (id: string) => void;
  clearCompare: () => void;
  isComparing: (id: string) => boolean;
  maxLimit: number;
}

const CompareContext = createContext<CompareContextType | undefined>(undefined);

export const CompareProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [compareList, setCompareList] = useState<Restaurant[]>(() => {
    try {
      const saved = localStorage.getItem('smartdine_compare');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const maxLimit = 4;

  useEffect(() => {
    try {
      localStorage.setItem('smartdine_compare', JSON.stringify(compareList));
    } catch (e) {
      console.warn('Failed to save compare list to local storage', e);
    }
  }, [compareList]);

  const addToCompare = (restaurant: Restaurant): boolean => {
    if (compareList.some((r) => r.id === restaurant.id)) {
      removeFromCompare(restaurant.id);
      return false;
    }

    if (compareList.length >= maxLimit) {
      alert(`You can compare up to ${maxLimit} restaurants simultaneously.`);
      return false;
    }

    setCompareList([...compareList, restaurant]);
    return true;
  };

  const removeFromCompare = (id: string) => {
    setCompareList(compareList.filter((r) => r.id !== id));
  };

  const clearCompare = () => {
    setCompareList([]);
  };

  const isComparing = (id: string) => {
    return compareList.some((r) => r.id === id);
  };

  return (
    <CompareContext.Provider
      value={{
        compareList,
        addToCompare,
        removeFromCompare,
        clearCompare,
        isComparing,
        maxLimit
      }}
    >
      {children}
    </CompareContext.Provider>
  );
};

export function useCompare() {
  const context = useContext(CompareContext);
  if (!context) {
    throw new Error('useCompare must be used within a CompareProvider');
  }
  return context;
}
