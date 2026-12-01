'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import Card, { CardHeader, CardContent } from '@/components/Card';
import Input from '@/components/Input';
import Button from '@/components/Button';
import AllocationTargetsCard from '@/components/AllocationTargetsCard';
import BitfinexSettingsCard from '@/components/BitfinexSettingsCard';
import LifeAccountsCard from '@/components/LifeAccountsCard';
import HighRiskLimitCard from '@/components/HighRiskLimitCard';
import { useCredentials } from '@/hooks/useCredentials';
import { useNotionCredentials } from '@/hooks/useNotionCredentials';
import { fetchWithNotionCredentials } from '@/lib/api';
import { getBalance } from '@/lib/bitoproClient';

type SettingsTab = 'targets' | 'life' | 'connections';

interface BalanceItem {
  currency: string;
  amount: string;
  available: string;
}

export default function SettingsPage() {
  const { credentials, isConfigured, isLoading, saveCredentials, clearCredentials } = useCredentials();
  const {
    credentials: notionCredentials,
    isConfigured: isNotionConfigured,
    isLoading: isNotionLoading,
    saveCredentials: saveNotionCredentials,
    clearCredentials: clearNotionCredentials
  } = useNotionCredentials();

  const [tab, setTab] = useState<SettingsTab>('targets');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [email, setEmail] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Notion 設定狀態
  const [notionApiToken, setNotionApiToken] = useState('');
  const [notionDatabaseId, setNotionDatabaseId] = useState('');
  const [notionSaveSuccess, setNotionSaveSuccess] = useState(false);
  const [notionConnectionStatus, setNotionConnectionStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [notionConnectionMessage, setNotionConnectionMessage] = useState('');

  // BitoPro 連線測試狀態
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [connectionMessage, setConnectionMessage] = useState('');
  const [accountBalances, setAccountBalances] = useState<BalanceItem[]>([]);
  const [lastTestTime, setLastTestTime] = useState<Date | null>(null);

  // 載入現有 BitoPro 憑證
  useEffect(() => {
    if (credentials) {
      setApiKey(credentials.apiKey);
      setApiSecret(credentials.apiSecret);
      setEmail(credentials.email);
    }
  }, [credentials]);

  // 載入現有 Notion 憑證
  useEffect(() => {
    if (notionCredentials) {
      setNotionApiToken(notionCredentials.apiToken);
      setNotionDatabaseId(notionCredentials.databaseId);
    }
  }, [notionCredentials]);

  // 測試 API 連線
  const testConnection = useCallback(async () => {
    if (!isConfigured) return;

    setConnectionStatus('testing');
    setConnectionMessage('正在測試連線...');

    try {
      const data = await getBalance(credentials!);
      const balances = (data.data || []).filter((b: BalanceItem) => parseFloat(b.amount) > 0.0001);
      setAccountBalances(balances);
      setConnectionStatus('success');
      setConnectionMessage('API 連線成功');
      setLastTestTime(new Date());
    } catch (err) {
      setConnectionStatus('error');
      setConnectionMessage(err instanceof Error ? err.message : '連線失敗');
    }
  }, [credentials, isConfigured]);

  // 自動測試連線（當憑證設定後）
  useEffect(() => {
    if (isConfigured && connectionStatus === 'idle') {
      testConnection();
    }
  }, [isConfigured, connectionStatus, testConnection]);

  const handleSave = () => {
    saveCredentials({ apiKey, apiSecret, email });
    setSaveSuccess(true);
    setConnectionStatus('idle'); // 重置連線狀態以便重新測試
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleClear = () => {
    if (confirm('確定要清除您的 BitoPro API 憑證嗎？')) {
      clearCredentials();
      setApiKey('');
      setApiSecret('');
      setEmail('');
      setConnectionStatus('idle');
      setAccountBalances([]);
    }
  };

  // Notion 儲存
  const handleNotionSave = () => {
    // 保留生活帳戶的 Database ID（由生活帳戶卡片設定）
    saveNotionCredentials({ ...notionCredentials, apiToken: notionApiToken, databaseId: notionDatabaseId });
    setNotionSaveSuccess(true);
    setNotionConnectionStatus('idle');
    setTimeout(() => setNotionSaveSuccess(false), 3000);
  };

  // Notion 清除
  const handleNotionClear = () => {
    if (confirm('確定要清除您的 Notion 憑證嗎？')) {
      clearNotionCredentials();
      setNotionApiToken('');
      setNotionDatabaseId('');
      setNotionConnectionStatus('idle');
    }
  };

  // 測試 Notion 連線
  const testNotionConnection = useCallback(async () => {
    if (!isNotionConfigured) return;

    setNotionConnectionStatus('testing');
    setNotionConnectionMessage('正在測試連線...');

    try {
      const response = await fetchWithNotionCredentials('/api/notion/assets', notionCredentials);

      if (response.ok) {
        const data = await response.json();
        setNotionConnectionStatus('success');
        setNotionConnectionMessage(`連線成功！找到 ${data.data?.length || 0} 項資產`);
      } else {
        const errorData = await response.json();
        setNotionConnectionStatus('error');
        setNotionConnectionMessage(errorData.error || 'Notion 連線失敗');
      }
    } catch (err) {
      setNotionConnectionStatus('error');
      setNotionConnectionMessage(err instanceof Error ? err.message : '連線失敗');
    }
  }, [notionCredentials, isNotionConfigured]);

  // 自動測試 Notion 連線
  useEffect(() => {
    if (isNotionConfigured && notionConnectionStatus === 'idle') {
      testNotionConnection();
    }
  }, [isNotionConfigured, notionConnectionStatus, testNotionConnection]);

  // 依 Notion 狀態決定預設頁籤；網址帶 ?tab= 時以網址為準（總覽頁的「調整目標」「帳戶設定」會帶）
  // 只在第一次載入完成時決定，之後儲存設定不會被跳走
  const tabInitialized = useRef(false);
  useEffect(() => {
    if (tabInitialized.current || isNotionLoading) return;
    tabInitialized.current = true;
    const fromUrl = new URLSearchParams(window.location.search).get('tab');
    if (fromUrl === 'targets' || fromUrl === 'life' || fromUrl === 'connections') setTab(fromUrl);
    else setTab(isNotionConfigured ? 'targets' : 'connections');
  }, [isNotionLoading, isNotionConfigured]);

  const statusBadge = (loading: boolean, configured: boolean) => (
    <span className={`px-2 py-1 text-xs font-medium rounded ${loading ? 'bg-neutral-800 text-neutral-400' :
      configured ? 'bg-success-900/30 text-success-400' : 'bg-warning-900/30 text-warning-400'
      }`}>
      {loading ? '載入中...' : configured ? '已設定' : '未設定'}
    </span>
  );

  const statusLine = (status: typeof connectionStatus, message: string, extra?: string) => (
    <div className="flex items-center gap-3 p-3 rounded-2xl bg-neutral-800/50">
      <div className={`w-2 h-2 rounded-full ${status === 'success' ? 'bg-success-500' :
        status === 'error' ? 'bg-danger-500' :
          status === 'testing' ? 'bg-warning-500 animate-pulse' :
            'bg-neutral-600'
        }`} />
      <p className={`text-sm ${status === 'success' ? 'text-success-400' : status === 'error' ? 'text-danger-400' : 'text-neutral-300'}`}>
        {message || '尚未測試'}
        {extra && <span className="text-xs text-neutral-500 ml-2">{extra}</span>}
      </p>
    </div>
  );

  const tabs: { key: SettingsTab; label: string }[] = [
    { key: 'targets', label: '投資目標' },
    { key: 'life', label: '生活帳戶' },
    { key: 'connections', label: '連線' },
  ];

  return (
    <DashboardLayout title="設定" loading={isLoading || isNotionLoading}>
      <div className="mb-6 inline-flex rounded-full bg-neutral-900 p-1">
        {tabs.map(t => (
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

      <div className="max-w-3xl space-y-6">
        {tab === 'targets' && (
          <>
            <AllocationTargetsCard />
            <HighRiskLimitCard />
          </>
        )}

        {tab === 'life' && <LifeAccountsCard credentials={notionCredentials} saveCredentials={saveNotionCredentials} />}

        {tab === 'connections' && (
          <>
            <p className="text-xs text-neutral-500">所有憑證都加密儲存在這個瀏覽器中，換裝置需要重新設定</p>

            {/* Notion：帳本資料庫（必填） */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-neutral-100">Notion</h3>
                    <p className="text-sm text-neutral-400 mt-1">投資帳本資料庫（必填，總覽與分析都靠它）</p>
                  </div>
                  {statusBadge(isNotionLoading, isNotionConfigured)}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label="Notion API Token"
                  type="password"
                  placeholder="輸入您的 Notion Integration Token"
                  value={notionApiToken}
                  onChange={(e) => setNotionApiToken(e.target.value)}
                  helperText="在 Notion Integrations 頁面建立整合後取得"
                />
                <Input
                  label="Database ID"
                  type="text"
                  placeholder="輸入您的資產資料庫 ID"
                  value={notionDatabaseId}
                  onChange={(e) => setNotionDatabaseId(e.target.value)}
                  helperText="從資料庫 URL 中複製 (notion.so/xxxxx?v=...)"
                />
                {isNotionConfigured && statusLine(notionConnectionStatus, notionConnectionMessage)}
                <div className="flex items-center gap-3 pt-2">
                  <Button variant="primary" onClick={handleNotionSave} disabled={!notionApiToken || !notionDatabaseId}>
                    {notionSaveSuccess ? '✓ 已儲存！' : '儲存設定'}
                  </Button>
                  {isNotionConfigured && (
                    <>
                      <Button variant="secondary" onClick={testNotionConnection} disabled={notionConnectionStatus === 'testing'}>
                        {notionConnectionStatus === 'testing' ? '測試中...' : '測試連線'}
                      </Button>
                      <Button variant="secondary" onClick={handleNotionClear}>清除設定</Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* BitoPro：憑證、連線狀態與餘額 */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-neutral-100">BitoPro</h3>
                    <p className="text-sm text-neutral-400 mt-1">下單與匯入成交紀錄用</p>
                  </div>
                  {statusBadge(isLoading, isConfigured)}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label="API 金鑰"
                  type="text"
                  placeholder="輸入您的 API 金鑰"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  helperText="您可以在 BitoPro 帳戶設定中找到您的 API 金鑰"
                />
                <Input
                  label="API 私鑰"
                  type="password"
                  placeholder="輸入您的 API 私鑰"
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  helperText="請妥善保管您的 API 私鑰，切勿分享給他人"
                />
                <Input
                  label="電子郵件"
                  type="email"
                  placeholder="輸入您的 BitoPro 電子郵件"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  helperText="與您 BitoPro 帳戶關聯的電子郵件"
                />
                {isConfigured && statusLine(
                  connectionStatus,
                  connectionMessage,
                  lastTestTime && connectionStatus === 'success' ? `最後測試：${lastTestTime.toLocaleTimeString('zh-TW')}` : undefined,
                )}
                {isConfigured && connectionStatus === 'success' && accountBalances.length > 0 && (
                  <div className="rounded-2xl bg-neutral-800/50 divide-y divide-neutral-800 text-sm">
                    {accountBalances.map((balance) => (
                      <div key={balance.currency} className="px-3 py-2 flex justify-between items-center">
                        <span className="font-medium text-neutral-300">{balance.currency.toUpperCase()}</span>
                        <span className="text-right tabular-nums text-neutral-100">
                          {parseFloat(balance.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 })}
                          <span className="block text-xs text-neutral-500">
                            可用 {parseFloat(balance.available).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 })}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-3 pt-2">
                  <Button variant="primary" onClick={handleSave} disabled={!apiKey || !apiSecret || !email}>
                    {saveSuccess ? '✓ 已儲存！' : '儲存憑證'}
                  </Button>
                  {isConfigured && (
                    <>
                      <Button variant="secondary" onClick={testConnection} disabled={connectionStatus === 'testing'}>
                        {connectionStatus === 'testing' ? '測試中...' : '測試連線'}
                      </Button>
                      <Button variant="secondary" onClick={handleClear}>清除憑證</Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            <BitfinexSettingsCard />
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
