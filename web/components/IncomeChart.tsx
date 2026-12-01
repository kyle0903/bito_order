'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { INCOME_KINDS, type IncomeKind, type IncomeMonth } from '@/lib/performance';

interface IncomeChartProps {
  data: IncomeMonth[];
  showAmounts: boolean;
}

/** 收入來源顏色（已用 dataviz 驗證器檢查深色模式的辨識度） */
export const INCOME_COLORS: Record<IncomeKind, string> = {
  放貸利息: '#16B157',
  股利: '#0BA5C4',
  質押與其他: '#7C6CF0',
  回饋: '#D98200',
};

const formatTWD = (n: number) => `NT$ ${Math.round(n).toLocaleString('en-US')}`;
const formatAxis = (n: number) => (Math.abs(n) >= 10000 ? `${(n / 10000).toLocaleString('en-US', { maximumFractionDigits: 1 })}萬` : String(Math.round(n)));

/** 每月收入的堆疊長條圖 */
export default function IncomeChart({ data, showAmounts }: IncomeChartProps) {
  if (data.length === 0) {
    return <div className="flex items-center justify-center h-full text-sm text-neutral-400">尚無利息、股利或回饋紀錄</div>;
  }

  // 只畫有出現過的來源
  const kinds = INCOME_KINDS.filter(k => data.some(m => m[k] > 0));
  const mask = (text: string) => (showAmounts ? text : '******');

  const CustomTooltip = ({ active, payload, label }: { active?: boolean; label?: string; payload?: Array<{ dataKey: IncomeKind; value: number }> }) => {
    if (!active || !payload?.length) return null;
    const total = payload.reduce((sum, p) => sum + p.value, 0);
    return (
      <div className="bg-neutral-800 px-3 py-2 rounded-xl shadow-lg text-xs space-y-0.5">
        <p className="font-semibold text-neutral-100">{label}　合計 {mask(formatTWD(total))}</p>
        {[...payload].reverse().filter(p => p.value > 0).map(p => (
          <p key={p.dataKey} className="flex items-center justify-between gap-4 text-neutral-200">
            <span>
              <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: INCOME_COLORS[p.dataKey] }} />
              {p.dataKey}
            </span>
            <span className="tabular-nums">{mask(formatTWD(p.value))}</span>
          </p>
        ))}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#2c2c2e" />
            <XAxis
              dataKey="month"
              tick={{ fill: '#8e8e93', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a3a3c' }}
              minTickGap={20}
            />
            <YAxis
              hide={!showAmounts}
              width={48}
              tick={{ fill: '#8e8e93', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={formatAxis}
            />
            <Tooltip content={<CustomTooltip />} isAnimationActive={false} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
            {kinds.map((k, i) => (
              <Bar
                key={k}
                dataKey={k}
                stackId="income"
                fill={INCOME_COLORS[k]}
                stroke="#1c1c1e"
                strokeWidth={1}
                radius={i === kinds.length - 1 ? [4, 4, 0, 0] : undefined}
                maxBarSize={36}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* 圖例 */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 pt-3 text-xs text-neutral-300">
        {kinds.map(k => (
          <span key={k}>
            <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: INCOME_COLORS[k] }} />
            {k}
          </span>
        ))}
      </div>
    </div>
  );
}
