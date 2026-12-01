'use client';

import { createContext, useContext, useEffect, useId } from 'react';

type Report = (id: string, loading: boolean) => void;

/** DashboardLayout 提供：頁面內元件回報自己的載入狀態 */
export const PageLoadingContext = createContext<Report | null>(null);

/**
 * 頁面內自己抓資料的元件（如匯入、行情面板）用這個回報載入狀態，
 * DashboardLayout 等頁面與所有元件都載完後才一次顯示整頁
 */
export function useReportPageLoading(loading: boolean) {
  const report = useContext(PageLoadingContext);
  const id = useId();
  useEffect(() => {
    report?.(id, loading);
  }, [report, id, loading]);
  useEffect(() => () => report?.(id, false), [report, id]);
}

/** 整頁載入動畫 */
export function PageLoader() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-40" role="status" aria-live="polite">
      <div className="relative w-10 h-10">
        <div className="absolute inset-0 rounded-full border-2 border-neutral-800" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary-400 animate-spin" />
      </div>
      <p className="text-sm text-neutral-500 animate-pulse">載入中...</p>
    </div>
  );
}
