import { NextResponse, NextRequest } from 'next/server';
import { Client } from '@notionhq/client';
import { getLifeAccounts } from '@/lib/lifeAccounts';

export const dynamic = 'force-dynamic';

// 回傳記帳 App 各帳戶的目前餘額（唯讀）
export async function GET(request: NextRequest) {
  const apiToken = request.headers.get('X-Notion-Token');
  const accountsDbId = request.headers.get('X-Notion-Accounts-Db-Id');
  const transactionsDbId = request.headers.get('X-Notion-Transactions-Db-Id');
  if (!apiToken || !accountsDbId || !transactionsDbId) {
    return NextResponse.json({ error: '生活帳戶的 Database ID 未設定', notConfigured: true }, { status: 401 });
  }

  try {
    const accounts = await getLifeAccounts(new Client({ auth: apiToken }), accountsDbId, transactionsDbId);
    return NextResponse.json({ success: true, data: accounts });
  } catch (error) {
    console.error('Failed to fetch life accounts:', error);
    return NextResponse.json(
      { error: '讀取生活帳戶失敗', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
