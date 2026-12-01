'use client';

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { CATEGORIES, type Category } from '@/lib/ledger';
import type { AllocationPoint } from '@/lib/performance';
import { CATEGORY_COLORS } from './AssetPieChart';

interface AllocationHistoryChartProps {
  data: AllocationPoint[];
}

/** 各分類占投資資產比例的每週走勢（百分比堆疊面積圖） */
export default function AllocationHistoryChart({ data }: AllocationHistoryChartProps) {
  if (data.length === 0) {
    return <div className="flex items-center justify-center h-full text-sm text-neutral-400">暫無資料</div>;
  }

  // 只畫曾經出現過的分類，順序固定（顏色跟著分類走）
  const categories = CATEGORIES.filter(c => data.some(p => (p[c] || 0) > 0));
  // 轉成百分比，tooltip 直接讀
  const points = data.map(p => {
    const total = categories.reduce((sum, c) => sum + Math.max(p[c] || 0, 0), 0);
    const row: Record<string, number | string> = { date: p.date };
    for (const c of categories) row[c] = total > 0 ? (Math.max(p[c] || 0, 0) / total) * 100 : 0;
    return row;
  });

  const CustomTooltip = ({ active, payload, label }: { active?: boolean; label?: string; payload?: Array<{ dataKey: Category; value: number }> }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-neutral-800 px-3 py-2 rounded-xl shadow-lg text-xs space-y-0.5">
        <p className="font-semibold text-neutral-100">{label}</p>
        {[...payload].reverse().filter(p => p.value > 0.05).map(p => (
          <p key={p.dataKey} className="flex items-center justify-between gap-4 text-neutral-200">
            <span>
              <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: CATEGORY_COLORS[p.dataKey] }} />
              {p.dataKey}
            </span>
            <span className="tabular-nums">{p.value.toFixed(1)}%</span>
          </p>
        ))}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#2c2c2e" />
            <XAxis
              dataKey="date"
              tick={{ fill: '#8e8e93', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a3a3c' }}
              tickFormatter={(d: string) => d.slice(0, 7)}
              minTickGap={40}
            />
            <YAxis
              width={40}
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tick={{ fill: '#8e8e93', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(n: number) => `${n}%`}
            />
            <Tooltip content={<CustomTooltip />} isAnimationActive={false} cursor={{ stroke: '#636366', strokeWidth: 1 }} />
            {categories.map(c => (
              <Area
                key={c}
                type="linear"
                dataKey={c}
                stackId="1"
                stroke="#1c1c1e"
                strokeWidth={1}
                fill={CATEGORY_COLORS[c]}
                fillOpacity={0.9}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {/* 圖例 */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 pt-3 text-xs text-neutral-300">
        {categories.map(c => (
          <span key={c}>
            <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: CATEGORY_COLORS[c] }} />
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}
