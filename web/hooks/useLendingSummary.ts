'use client';

import { useState, useEffect, useCallback } from 'react';
import { useBitfinexCredentials } from '@/hooks/useBitfinexCredentials';
import { fetchWithBitfinexCredentials } from '@/lib/api';
import type { LendingSummary } from '@/lib/bitfinex';

/** Bitfinex 放貸現況（未設定憑證時 isConfigured 為 false，不發請求） */
export function useLendingSummary() {
  const { credentials, isConfigured, isLoading: isCredLoading } = useBitfinexCredentials();
  const [summary, setSummary] = useState<LendingSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    if (!isConfigured) return;
    try {
      setError(null);
      const response = await fetchWithBitfinexCredentials('/api/bitfinex/summary', credentials);
      const data = await response.json();
      if (!response.ok) throw new Error(data.details || data.error || '讀取失敗');
      setSummary(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '讀取失敗');
    }
  }, [credentials, isConfigured]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  // 第一次讀取完成前（含讀取憑證中）為 true
  const loading = isCredLoading || (isConfigured && !summary && !error);

  return { summary, error, isConfigured, loading };
}
