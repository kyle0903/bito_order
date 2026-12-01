'use client';

import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'high_risk_limit';

/** 高風險資產占淨資產的上限（%，0 表示未設定），存在 localStorage */
export function useHighRiskLimit() {
  const [limit, setLimit] = useState(0);

  useEffect(() => {
    const stored = parseFloat(localStorage.getItem(STORAGE_KEY) || '');
    if (stored > 0 && stored <= 100) setLimit(stored);
  }, []);

  const saveLimit = useCallback((next: number) => {
    localStorage.setItem(STORAGE_KEY, String(next));
    setLimit(next);
  }, []);

  return { limit, saveLimit };
}
