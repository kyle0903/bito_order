import { redirect } from 'next/navigation';

/** 績效頁已改為分析頁，舊網址導向新頁 */
export default function PerformanceRedirect() {
  redirect('/analysis');
}
