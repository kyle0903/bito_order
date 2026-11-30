'use client';

import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'emergency_fund_target';

/** 緊急預備金目標金額（TWD，0 表示未設定），存在 localStorage */
export function useEmergencyFundTarget() {
  const [target, setTarget] = useState(0);

  useEffect(() => {
    const stored = parseFloat(localStorage.getItem(STORAGE_KEY) || '');
    if (stored > 0) setTarget(stored);
  }, []);

  const saveTarget = useCallback((next: number) => {
    localStorage.setItem(STORAGE_KEY, String(next));
    setTarget(next);
  }, []);

  return { target, saveTarget };
}
