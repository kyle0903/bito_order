'use client';

import { useState, useEffect, useCallback } from 'react';
import type { LifeAccountRole, LifeAccountRoles } from '@/lib/lifeAccounts';

const STORAGE_KEY = 'life_account_roles';

/** 生活帳戶的用途設定（帳戶 id → 生活資金 / 緊急預備金 / 排除），存在 localStorage */
export function useLifeAccountRoles() {
  const [roles, setRoles] = useState<LifeAccountRoles>({});

  useEffect(() => {
    try {
      setRoles(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
    } catch {
      // 設定損毀就當作未設定
    }
  }, []);

  const setRole = useCallback((accountId: string, role: LifeAccountRole) => {
    setRoles(prev => {
      const next = { ...prev, [accountId]: role };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { roles, setRole };
}
