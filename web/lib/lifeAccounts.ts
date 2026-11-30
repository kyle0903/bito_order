// 只引入型別：前端 hook 也會 import 本檔的型別與常數，避免把 Notion SDK 打包進前端
import type { Client } from '@notionhq/client';

/** 記帳 App（app-expense-tracker）的帳戶：銀行、現金、電子支付、信用卡 */
export interface LifeAccount {
  id: string;
  name: string;
  type: string; // 現金 / 銀行 / 信用卡 / 電子支付
  balance: number; // TWD；信用卡為負數（未繳卡費）
}

export const CREDIT_CARD_TYPE = '信用卡';

/** 帳戶用途（在設定頁指定，存 localStorage）：生活資金、緊急預備金，或排除（例如與投資帳本重複的帳戶） */
export type LifeAccountRole = 'life' | 'emergency' | 'exclude';
export type LifeAccountRoles = Record<string, LifeAccountRole>;

/** 未指定時：一般帳戶算生活資金、信用卡算卡費 */
export function summarizeLifeAccounts(accounts: LifeAccount[], roles: LifeAccountRoles) {
  let cash = 0, emergency = 0, creditCard = 0;
  for (const a of accounts) {
    const role = roles[a.id] || 'life';
    if (role === 'exclude') continue;
    if (a.type === CREDIT_CARD_TYPE) creditCard += a.balance;
    else if (role === 'emergency') emergency += a.balance;
    else cash += a.balance;
  }
  return { cash, emergency, creditCard };
}

async function queryAll(notion: Client, databaseId: string): Promise<any[]> {
  const pages: any[] = [];
  let cursor: string | undefined = undefined;
  do {
    const response: any = await notion.databases.query({ database_id: databaseId, start_cursor: cursor, page_size: 100 });
    pages.push(...response.results.filter((p: any) => 'properties' in p));
    cursor = response.has_more ? response.next_cursor : undefined;
  } while (cursor);
  return pages;
}

const plainText = (rich: any[] | undefined) => (rich || []).map(t => t.plain_text || '').join('');

/**
 * 與記帳 App 相同的算法：餘額 = 初始金額 + 該帳戶所有交易金額（正收入、負支出）
 * 帳戶資料庫欄位：帳戶名稱(title)、帳戶類型(select)、初始金額(number)
 * 交易資料庫欄位：金額(number)、帳戶(relation)
 */
export async function getLifeAccounts(notion: Client, accountsDbId: string, transactionsDbId: string): Promise<LifeAccount[]> {
  const [accountPages, txPages] = await Promise.all([
    queryAll(notion, accountsDbId),
    queryAll(notion, transactionsDbId),
  ]);

  const sums = new Map<string, number>();
  for (const tx of txPages) {
    const amount = tx.properties['金額']?.number || 0;
    for (const rel of tx.properties['帳戶']?.relation || []) {
      sums.set(rel.id, (sums.get(rel.id) || 0) + amount);
    }
  }

  return accountPages.map(page => {
    const props = page.properties;
    return {
      id: page.id,
      name: plainText(props['帳戶名稱']?.title),
      type: props['帳戶類型']?.select?.name || '',
      balance: (props['初始金額']?.number || 0) + (sums.get(page.id) || 0),
    };
  });
}
