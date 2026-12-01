'use client';

import { useEffect, useState } from 'react';
import Card, { CardHeader, CardContent } from '@/components/Card';
import Input from '@/components/Input';
import Button from '@/components/Button';
import { useHighRiskLimit } from '@/hooks/useHighRiskLimit';

/** 設定頁：高風險資產（加密貨幣，不含穩定幣）占淨資產的上限 */
export default function HighRiskLimitCard() {
  const { limit, saveLimit } = useHighRiskLimit();
  const [draft, setDraft] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft(limit > 0 ? String(limit) : '');
  }, [limit]);

  const value = draft.trim() === '' ? 0 : parseFloat(draft);
  const isValid = value >= 0 && value <= 100;

  const handleSave = () => {
    if (!isValid) return;
    saveLimit(value);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <Card>
      <CardHeader>
        <h3 className="text-base font-semibold text-neutral-100">高風險上限</h3>
        <p className="text-xs text-neutral-400 mt-1">
          高風險 = BTC、ETH 與其他幣（不含穩定幣），占淨資產超過上限時列入總覽的「需要注意」。可用「能接受的最大跌幅 ÷ 75%」估算，例如最多跌 25% → 約 33%
        </p>
      </CardHeader>
      <CardContent className="flex items-end gap-3">
        <div className="w-40">
          <Input
            label="上限（%，空白為不提醒）"
            type="number"
            min={0}
            max={100}
            step="any"
            value={draft}
            onChange={e => setDraft(e.target.value)}
          />
        </div>
        <Button onClick={handleSave} disabled={!isValid}>
          {saved ? '已儲存' : '儲存'}
        </Button>
      </CardContent>
    </Card>
  );
}
