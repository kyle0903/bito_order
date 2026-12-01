'use client';

import { useEffect, useState } from 'react';
import Card, { CardHeader, CardContent } from '@/components/Card';
import Input from '@/components/Input';
import Button from '@/components/Button';
import { fetchWithNotionCredentials } from '@/lib/api';
import { CREDIT_CARD_TYPE, summarizeLifeAccounts, type LifeAccount, type LifeAccountRole } from '@/lib/lifeAccounts';
import type { NotionCredentials } from '@/hooks/useNotionCredentials';
import { useLifeAccountRoles } from '@/hooks/useLifeAccountRoles';
import { useEmergencyFundTarget } from '@/hooks/useEmergencyFundTarget';
import { useReportPageLoading } from '@/components/PageLoading';

interface LifeAccountsCardProps {
  credentials: NotionCredentials | null;
  saveCredentials: (creds: NotionCredentials) => void;
}

const LIFE_ACCOUNTS_CACHE_KEY = 'life_accounts_cache';

const formatTWD = (n: number) => `${n < 0 ? '−' : ''}NT$ ${Math.abs(Math.round(n)).toLocaleString('en-US')}`;

/** 設定頁：連結記帳 App 的帳戶與交易資料庫（共用 Notion token，唯讀） */
export default function LifeAccountsCard({ credentials, saveCredentials }: LifeAccountsCardProps) {
  const [accountsDbId, setAccountsDbId] = useState('');
  const [transactionsDbId, setTransactionsDbId] = useState('');
  const [status, setStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [accounts, setAccounts] = useState<LifeAccount[]>([]);
  const { roles, setRole } = useLifeAccountRoles();
  const { target: emergencyTarget, saveTarget: saveEmergencyTarget } = useEmergencyFundTarget();
  const [targetDraft, setTargetDraft] = useState('');
  const [targetSaved, setTargetSaved] = useState(false);

  useEffect(() => {
    setTargetDraft(emergencyTarget > 0 ? String(emergencyTarget) : '');
  }, [emergencyTarget]);

  const handleTargetSave = () => {
    saveEmergencyTarget(parseFloat(targetDraft || '0') || 0);
    setTargetSaved(true);
    setTimeout(() => setTargetSaved(false), 2000);
  };

  const hasToken = !!credentials?.apiToken;
  const isLinked = !!(credentials?.accountsDbId && credentials.transactionsDbId);

  useEffect(() => {
    setAccountsDbId(credentials?.accountsDbId || '');
    setTransactionsDbId(credentials?.transactionsDbId || '');
  }, [credentials]);

  const test = async (creds: NotionCredentials) => {
    setStatus('testing');
    setMessage('讀取中（交易筆數多時需要幾秒）...');
    try {
      const response = await fetchWithNotionCredentials('/api/notion/accounts', creds);
      const data = await response.json();
      if (!response.ok) throw new Error(data.details || data.error || '讀取失敗');
      setAccounts(data.data);
      setStatus('success');
      setMessage(`連線成功，共 ${data.data.length} 個帳戶`);
      sessionStorage.setItem(LIFE_ACCOUNTS_CACHE_KEY, JSON.stringify({ time: Date.now(), data: data.data }));
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : '讀取失敗');
    }
  };

  // 已設定時自動測試一次
  useEffect(() => {
    if (isLinked && status === 'idle' && credentials) test(credentials);
  }, [isLinked, status, credentials]); // eslint-disable-line react-hooks/exhaustive-deps
  useReportPageLoading(isLinked && (status === 'idle' || status === 'testing'));

  const handleSave = () => {
    if (!credentials) return;
    const next = { ...credentials, accountsDbId: accountsDbId.trim(), transactionsDbId: transactionsDbId.trim() };
    saveCredentials(next);
    sessionStorage.removeItem(LIFE_ACCOUNTS_CACHE_KEY);
    test(next);
  };

  const handleClear = () => {
    if (!credentials || !confirm('確定要取消連結生活帳戶嗎？')) return;
    saveCredentials({ ...credentials, accountsDbId: '', transactionsDbId: '' });
    sessionStorage.removeItem(LIFE_ACCOUNTS_CACHE_KEY);
    setAccounts([]);
    setStatus('idle');
    setMessage('');
  };

  const { cash, emergency, creditCard: card } = summarizeLifeAccounts(accounts, roles);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-neutral-100">生活帳戶</h3>
            <p className="text-sm text-neutral-400 mt-1">連結記帳 App 的帳戶餘額，計算淨資產（唯讀）</p>
          </div>
          <span className={`px-2 py-1 text-xs font-medium rounded ${isLinked ? 'bg-success-900/30 text-success-400' : 'bg-neutral-800 text-neutral-400'}`}>
            {isLinked ? '已連結' : '未連結'}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!hasToken ? (
          <p className="text-sm text-neutral-400">請先完成上方的 Notion 設定</p>
        ) : (
          <>
            <Input
              label="帳戶 Database ID"
              placeholder="記帳 App 的帳戶資料庫"
              value={accountsDbId}
              onChange={e => setAccountsDbId(e.target.value)}
            />
            <Input
              label="交易 Database ID"
              placeholder="記帳 App 的交易紀錄資料庫"
              value={transactionsDbId}
              onChange={e => setTransactionsDbId(e.target.value)}
              helperText="兩個資料庫都要在 Notion 右上角「⋯ → Connections」加入本站使用的同一個 integration"
            />

            {status !== 'idle' && (
              <p className={`text-sm ${status === 'success' ? 'text-success-400' : status === 'error' ? 'text-danger-400' : 'text-neutral-300'}`}>
                {message}
              </p>
            )}
            {status === 'success' && accounts.length > 0 && (
              <p className="text-xs text-neutral-500">與投資帳本重複的帳戶（例如記錄投入金額的交易所帳戶）請設為「不計入」，避免淨資產重複計算</p>
            )}

            {status === 'success' && accounts.length > 0 && (
              <div className="rounded-2xl bg-neutral-800/50 divide-y divide-neutral-800 text-sm">
                {accounts.map(a => {
                  const role = roles[a.id] || 'life';
                  const isCard = a.type === CREDIT_CARD_TYPE;
                  return (
                    <div key={a.id} className="px-3 py-2 flex items-center justify-between gap-3">
                      <span className={`min-w-0 truncate ${role === 'exclude' ? 'text-neutral-500 line-through' : 'text-neutral-200'}`}>
                        {a.name} <span className="text-xs text-neutral-500">{a.type}</span>
                      </span>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className={`tabular-nums ${role === 'exclude' ? 'text-neutral-500' : a.balance < 0 ? 'text-danger-400' : 'text-neutral-100'}`}>{formatTWD(a.balance)}</span>
                        <select
                          value={role === 'exclude' ? 'exclude' : isCard ? 'life' : role}
                          onChange={e => setRole(a.id, e.target.value as LifeAccountRole)}
                          className="bg-neutral-900 text-neutral-200 text-xs rounded-lg px-2 py-1 border border-neutral-700"
                        >
                          {isCard ? (
                            <option value="life">卡費</option>
                          ) : (
                            <>
                              <option value="life">生活資金</option>
                              <option value="emergency">緊急預備金</option>
                            </>
                          )}
                          <option value="exclude">不計入</option>
                        </select>
                      </div>
                    </div>
                  );
                })}
                <div className="px-3 py-2 flex items-center justify-between gap-3 text-xs text-neutral-400">
                  <span>生活資金 {formatTWD(cash)} · 緊急預備金 {formatTWD(emergency)} · 卡費 {formatTWD(card)}</span>
                  <span className="tabular-nums text-neutral-100 shrink-0">合計 {formatTWD(cash + emergency + card)}</span>
                </div>
              </div>
            )}

            {isLinked && (
              <div className="flex items-end gap-3">
                <div className="w-56">
                  <Input
                    label="緊急預備金目標金額（NT$）"
                    type="number"
                    min={0}
                    placeholder="例如 6 個月生活費"
                    value={targetDraft}
                    onChange={e => setTargetDraft(e.target.value)}
                  />
                </div>
                <Button variant="secondary" onClick={handleTargetSave}>
                  {targetSaved ? '已儲存' : '儲存目標'}
                </Button>
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <Button onClick={handleSave} disabled={!accountsDbId.trim() || !transactionsDbId.trim() || status === 'testing'}>
                {status === 'testing' ? '讀取中...' : '儲存並測試'}
              </Button>
              {isLinked && (
                <Button variant="secondary" onClick={handleClear}>取消連結</Button>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
