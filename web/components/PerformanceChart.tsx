'use client';

import { useId } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import type { DailyPoint } from '@/lib/performance';

interface PerformanceChartProps {
  data: DailyPoint[];
  showAmounts: boolean;
  compact?: boolean; // 總覽頁的迷你走勢：無座標軸與提示框
}

const GAIN_COLOR = '#30d158'; // success-400
const LOSS_COLOR = '#ff6961'; // danger-400

const formatTWD = (n: number) => `NT$ ${Math.round(n).toLocaleString('en-US')}`;
const formatAxis = (n: number) => (Math.abs(n) >= 10000 ? `${Math.round(n / 10000).toLocaleString('en-US')}萬` : String(Math.round(n)));

/** 累計損益（淨值 − 累計淨投入）走勢：0 以上為賺、以下為賠 */
export default function PerformanceChart({ data, showAmounts, compact = false }: PerformanceChartProps) {
  const gradientId = `pnl-${useId().replace(/:/g, '')}`;

  if (data.length === 0) {
    return <div className="flex items-center justify-center h-full text-sm text-neutral-400">暫無資料</div>;
  }

  const points = data.map(p => ({ ...p, profit: p.value - p.invested }));
  const max = Math.max(...points.map(p => p.profit));
  const min = Math.min(...points.map(p => p.profit));
  // 線條漸層在 0 的位置切換顏色（漸層座標以線的上下範圍為 0~1）
  const zeroOffset = max <= 0 ? 0 : min >= 0 ? 1 : max / (max - min);

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: Array<{ payload: (typeof points)[number] }> }) => {
    if (!active || !payload?.length) return null;
    const point = payload[0].payload;
    const mask = (text: string) => (showAmounts ? text : '******');
    return (
      <div className="bg-neutral-800 px-3 py-2 rounded-xl shadow-lg text-xs space-y-0.5">
        <p className="font-semibold text-neutral-100">{point.date}</p>
        <p style={{ color: point.profit >= 0 ? GAIN_COLOR : LOSS_COLOR }}>
          累計損益 {mask(`${point.profit >= 0 ? '+' : ''}${formatTWD(point.profit)}`)}
        </p>
        <p className="text-neutral-400">淨值 {mask(formatTWD(point.value))}</p>
      </div>
    );
  };

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={points} margin={compact ? { top: 4, right: 0, bottom: 4, left: 0 } : { top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset={zeroOffset} stopColor={GAIN_COLOR} />
            <stop offset={zeroOffset} stopColor={LOSS_COLOR} />
          </linearGradient>
        </defs>
        {!compact && <CartesianGrid vertical={false} stroke="#2c2c2e" />}
        <XAxis
          dataKey="date"
          hide={compact}
          tick={{ fill: '#8e8e93', fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: '#3a3a3c' }}
          tickFormatter={(d: string) => d.slice(0, 7)}
          minTickGap={40}
        />
        <YAxis
          hide={compact || !showAmounts}
          width={56}
          tick={{ fill: '#8e8e93', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={formatAxis}
          domain={['auto', 'auto']}
        />
        <ReferenceLine y={0} stroke="#636366" strokeDasharray="4 4" />
        {!compact && (
          <Tooltip
            content={<CustomTooltip />}
            isAnimationActive={false}
            cursor={{ stroke: '#636366', strokeWidth: 1 }}
          />
        )}
        <Line
          name="累計損益"
          type="monotone"
          dataKey="profit"
          stroke={`url(#${gradientId})`}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, stroke: '#1c1c1e', strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
