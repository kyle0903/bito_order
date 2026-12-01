'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Navbar from './Navbar';
import { PageLoadingContext, PageLoader } from './PageLoading';

interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
  /** 頁面本身的資料是否還在載入（第一次載完前顯示載入動畫） */
  loading?: boolean;
}

export default function DashboardLayout({
  children,
  loading = false,
}: DashboardLayoutProps) {
  // 頁面內元件回報的載入狀態；用 ref 讓同一輪 effect 就能讀到子元件剛回報的值
  const pending = useRef(new Map<string, boolean>());
  const [reportCount, rerender] = useState(0);
  const [ready, setReady] = useState(false);

  const report = useCallback((id: string, isLoading: boolean) => {
    if (pending.current.get(id) === isLoading) return;
    pending.current.set(id, isLoading);
    rerender(n => n + 1);
  }, []);

  // 第一次全部載完就顯示，之後重新整理不再蓋住整頁（各卡片自己顯示載入中）
  useEffect(() => {
    if (!ready && !loading && !Array.from(pending.current.values()).some(Boolean)) setReady(true);
  }, [ready, loading, reportCount]);

  return (
    <div className="min-h-screen bg-neutral-950">
      <Navbar />
      <main>
        <div className="max-w-[1400px] mx-auto px-4 py-6 md:px-8 md:py-10">
          <PageLoadingContext.Provider value={report}>
            {!ready && <PageLoader />}
            {/* 載入期間先掛載但隱藏，讓裡面的元件照常抓資料 */}
            <div className={ready ? 'animate-fade-in' : 'hidden'}>{children}</div>
          </PageLoadingContext.Provider>
        </div>
      </main>
    </div>
  );
}
