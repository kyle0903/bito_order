'use client';

import { useState, useEffect, useCallback } from 'react';
import { useNotionCredentials } from '@/hooks/useNotionCredentials';
import { fetchWithNotionCredentials } from '@/lib/api';
import { summarizeLifeAccounts, type LifeAccount } from '@/lib/lifeAccounts';
import { useLifeAccountRoles } from '@/hooks/useLifeAccountRoles';

const CACHE_KEY = 'life_accounts_cache';
const CACHE_TTL_MS = 5 * 60 * 1000; // 交易全部讀一次較慢，5 分鐘內沿用

/** 記帳 App 的帳戶餘額；未設定生活帳戶的 Database ID 時 isConfigured 為 false */
export function useLifeAccounts() {
  const { credentials, isLoading: isCredLoading } = useNotionCredentials();
  const { roles } = useLifeAccountRoles();
  const [accounts, setAccounts] = useState<LifeAccount[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isConfigured = !!(credentials?.apiToken && credentials.accountsDbId && credentials.transactionsDbId);

  const load = useCallback(async (force = false) => {
    if (!isConfigured) return;
    if (!force) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
        if (cached && Date.now() - cached.time < CACHE_TTL_MS) {
          setAccounts(cached.data);
          return;
        }
      } catch {
        // 快取損毀就重新讀取
      }
    }
    try {
      setLoading(true);
      setError(null);
      const response = await fetchWithNotionCredentials('/api/notion/accounts', credentials);
      const data = await response.json();
      if (!response.ok) throw new Error(data.details || data.error || '讀取失敗');
      setAccounts(data.data);
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), data: data.data }));
    } catch (err) {
      setError(err instanceof Error ? err.message : '讀取失敗');
    } finally {
      setLoading(false);
    }
  }, [credentials, isConfigured]);

  useEffect(() => {
    if (!isCredLoading) load();
  }, [isCredLoading, load]);

  // 依設定頁指定的用途分成生活資金、緊急預備金、卡費（信用卡餘額，通常為負）；排除的帳戶不計
  const { cash, emergency, creditCard } = summarizeLifeAccounts(accounts || [], roles);

  return { accounts, cash, emergency, creditCard, loading, error, isConfigured, refresh: () => load(true) };
}
