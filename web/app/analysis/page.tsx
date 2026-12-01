'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import Card, { CardHeader, CardContent } from '@/components/Card';
import PerformanceChart from '@/components/PerformanceChart';
import { CATEGORY_COLORS } from '@/components/AssetPieChart';
import AllocationHistoryChart from '@/components/AllocationHistoryChart';
import IncomeChart from '@/components/IncomeChart';
import { INCOME_KINDS, type IncomeMonth } from '@/lib/performance';
import { usePerformance, isUnderOneYear, formatPercent } from '@/hooks/usePerformance';

const pnlColor = (n: number | null) => (n === null ? 'text-neutral-400' : n >= 0 ? 'text-success-400' : 'text-danger-400');

const TABS = [
  { key: 'returns', label: '報酬' },
  { key: 'allocation', label: '配置' },
  { key: 'income', label: '收入' },
] as const;

export default function AnalysisPage() {
  const { data, loading, error, isConfigured, isCredLoading, refresh } = usePerformance();
  const [showAmounts, setShowAmounts] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('returns');

  // 沿用總覽頁的金額顯示設定
  useEffect(() => {
    setShowAmounts(localStorage.getItem('showAssetAmounts') === 'true');
  }, []);

  const money = (n: number, signed = false) =>
    showAmounts ? `${signed && n >= 0 ? '+' : ''}NT$ ${Math.round(n).toLocaleString('en-US')}` : '******';

  if (!isCredLoading && !isConfigured) {
    return (
      <DashboardLayout title="分析">
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-sm text-neutral-400">尚未設定 Notion 連線</p>
            <Link href="/settings" className="mt-2 inline-block text-sm text-primary-400 hover:underline">前往設定</Link>
          </CardContent>
        </Card>
      </DashboardLayout>
    );
  }

  const overall = data?.overall;
  const profit = overall ? overall.value - overall.invested : 0;
  const profitRate = overall && overall.invested > 0 ? profit / overall.invested : null;

  const kpis = [
    {
      label: '目前淨值',
      value: overall ? money(overall.value) : '...',
      color: 'text-primary-300',
      sub: overall ? `淨投入 ${money(overall.invested)}（存入 − 取回）` : undefined,
    },
    {
      label: '總損益',
      value: overall ? money(profit, true) : '...',
      color: pnlColor(overall ? profit : null),
      sub: profitRate !== null ? formatPercent(profitRate) : undefined,
    },
    {
      label: '年化報酬 (XIRR)',
      value: overall ? formatPercent(overall.xirr) : '...',
      color: pnlColor(overall?.xirr ?? null),
      sub: overall ? `自 ${overall.since}${isUnderOneYear(overall.since) ? '（未滿一年，僅供參考）' : ''}` : undefined,
    },
  ];

  // 收入：今年累計、近 12 個完整月份的月平均（不含本月，避免月中拉低）、本月至今
  const income = data?.income || [];
  const monthTotal = (m: IncomeMonth) => INCOME_KINDS.reduce((sum, k) => sum + m[k], 0);
  const thisMonth = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 7);
  const ytd = income.filter(m => m.month.slice(0, 4) === thisMonth.slice(0, 4)).reduce((sum, m) => sum + monthTotal(m), 0);
  const last12 = income.filter(m => m.month < thisMonth).slice(-12);
  const avg12 = last12.length > 0 ? last12.reduce((sum, m) => sum + monthTotal(m), 0) / last12.length : 0;
  const current = income.find(m => m.month === thisMonth);
  const incomeKpis = [
    { label: `${thisMonth.slice(0, 4)} 年累計`, value: ytd, sub: `1 月到本月的利息、股利與回饋` },
    { label: '近 12 個月月均', value: avg12, sub: last12.length > 0 ? `${last12[0].month} ～ ${last12[last12.length - 1].month}（不含本月）` : '尚無完整月份' },
    { label: '本月至今', value: current ? monthTotal(current) : 0, sub: '放貸利息通常月底才寫入' },
  ];

  return (
    <DashboardLayout title="分析" loading={isCredLoading || loading}>
      {error && (
        <div className="mb-6 p-4 rounded-2xl bg-danger-900/30 text-sm text-danger-400 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={refresh} className="text-primary-400 hover:underline">重試</button>
        </div>
      )}

      <div className="mb-6 inline-flex rounded-full bg-neutral-900 p-1">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              tab === t.key ? 'bg-white/[0.12] text-white' : 'text-neutral-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'income' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            {incomeKpis.map(kpi => (
              <Card key={kpi.label}>
                <CardContent className="py-5">
                  <p className="text-sm font-medium text-neutral-400 mb-1">{kpi.label}</p>
                  <p className="text-3xl font-bold tabular-nums text-success-400">{loading ? '...' : money(kpi.value)}</p>
                  {!loading && <p className="text-xs text-neutral-400 mt-1">{kpi.sub}</p>}
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <h3 className="text-base font-semibold text-neutral-100">每月收入</h3>
              <p className="text-xs text-neutral-500 mt-1">利息、配股與回饋以入帳當日價格換算台幣，現金股利為實收金額</p>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                {loading ? (
                  <div className="flex items-center justify-center h-full text-sm text-neutral-400">計算中...</div>
                ) : (
                  <IncomeChart data={income} showAmounts={showAmounts} />
                )}
              </div>
            </CardContent>
            <div className="px-6 py-3 text-xs text-neutral-500 border-t border-neutral-800 space-y-1">
              <p>* 放貸利息 = Bitfinex 的利息紀錄（每月寫入一次，記在月底，所以本月通常要到月底才會出現）</p>
              <p>* 股利 = 現金股利與配股；質押與其他 = 其他平台的利息（如質押獎勵）；回饋 = Ether.fi 卡片回饋</p>
            </div>
          </Card>
        </>
      )}

      {tab === 'allocation' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-neutral-100">配置變化</h3>
              <p className="text-xs text-neutral-500 mt-1">每週日各分類占投資資產的比例（最後一點為今日），不含生活帳戶與支付分類</p>
            </div>
            <Link href="/settings?tab=targets" className="text-sm text-primary-400 hover:text-primary-300 whitespace-nowrap">調整目標</Link>
          </CardHeader>
          <CardContent>
            <div className="h-96">
              {loading ? (
                <div className="flex items-center justify-center h-full text-sm text-neutral-400">計算中...</div>
              ) : (
                <AllocationHistoryChart data={data?.allocation || []} />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'returns' && (
      <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {kpis.map(kpi => (
          <Card key={kpi.label}>
            <CardContent className="py-5">
              <p className="text-sm font-medium text-neutral-400 mb-1">{kpi.label}</p>
              <p className={`text-3xl font-bold tabular-nums ${loading ? 'text-neutral-100' : kpi.color}`}>{loading ? '...' : kpi.value}</p>
              {!loading && kpi.sub && <p className="text-xs text-neutral-400 mt-1">{kpi.sub}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mb-6">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-neutral-100">累計損益走勢</h3>
            <p className="text-xs text-neutral-500 mt-1">每天的淨值減去當時為止的淨投入；虛線以上為賺、以下為賠</p>
          </div>
          <button onClick={refresh} disabled={loading} className="text-sm text-primary-400 hover:text-primary-300 disabled:opacity-50">
            {loading ? '計算中...' : '重新整理'}
          </button>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            {loading ? (
              <div className="flex items-center justify-center h-full text-sm text-neutral-400">計算中...</div>
            ) : (
              <PerformanceChart data={data?.series || []} showAmounts={showAmounts} />
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="text-base font-semibold text-neutral-100">各分類績效</h3>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-800">
                <tr className="text-xs font-semibold text-neutral-100">
                  <th className="px-4 py-3 text-left">分類</th>
                  <th className="px-4 py-3 text-right">現值</th>
                  <th className="px-4 py-3 text-right">總投入</th>
                  <th className="px-4 py-3 text-right">損益</th>
                  <th className="px-4 py-3 text-right">總報酬率</th>
                  <th className="px-4 py-3 text-right">年化 (XIRR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {(data?.categories || []).map(row => {
                  const rowProfit = row.value - row.invested;
                  const totalReturn = row.contributed > 0 ? rowProfit / row.contributed : null;
                  const closed = row.value < 1; // 已結清：年化數字被短期放大，改看總報酬率
                  return (
                    <tr key={row.category}>
                      <td className="px-4 py-3 font-medium text-neutral-100 whitespace-nowrap">
                        <span className="inline-block w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: CATEGORY_COLORS[row.category] }} />
                        {row.category}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-neutral-100">{money(row.value)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-neutral-300">{money(row.contributed)}</td>
                      <td className={`px-4 py-3 text-right tabular-nums ${pnlColor(rowProfit)}`}>{money(rowProfit, true)}</td>
                      <td className={`px-4 py-3 text-right tabular-nums ${pnlColor(totalReturn)}`}>{formatPercent(totalReturn)}</td>
                      <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                        {closed ? (
                          <span className="text-neutral-500">已結清</span>
                        ) : (
                          <>
                            <span className={pnlColor(row.xirr)}>{formatPercent(row.xirr)}</span>
                            {isUnderOneYear(row.since) && <span className="ml-1 text-xs text-neutral-500">未滿一年</span>}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 text-xs text-neutral-500 border-t border-neutral-800 space-y-1">
            <p>* 依帳本與每日收盤價（Yahoo Finance）重建，與總覽頁的即時價格可能略有差異；不含支付分類（轉去 Ether.fi 視為提領）</p>
            <p>* 跨分類的轉帳 / 兌換以當日市值計為來源分類的取回、目的分類的投入</p>
            <p>* 總報酬率 = 損益 ÷ 總投入（所有買入與轉入金額，不扣除賣出）；已結清的分類不顯示年化</p>
            {data && data.missingPrices.length > 0 && (
              <p className="text-warning-400">* 部分期間查無歷史價格，該期間以 0 計價：{data.missingPrices.join('、')}</p>
            )}
          </div>
        </CardContent>
      </Card>
      </>
      )}
    </DashboardLayout>
  );
}
