import { config } from '../config';
import { redis, supabase } from '../clients';
import { markAiSent } from './pancake';

export type BotcakeMessageBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; url: string }
  | { type: 'video'; url: string };

function parseBotcakeTokenMap(): Record<string, string> {
  if (!config.botcakePageTokensJson) return {};
  try {
    const parsed = JSON.parse(config.botcakePageTokensJson);
    if (parsed && typeof parsed === 'object') return parsed as Record<string, string>;
  } catch (err) {
    console.error('[Botcake] Invalid BOTCAKE_PAGE_TOKENS JSON:', err);
  }
  return {};
}

export async function getBotcakePageToken(pageId: string): Promise<string | null> {
  const cacheKey = `botcake:token:${pageId}`;
  const cached = await redis.get(cacheKey);
  if (cached) return cached;

  // 1. Ưu tiên map nhiều Page trong biến môi trường BOTCAKE_PAGE_TOKENS
  const tokenMap = parseBotcakeTokenMap();
  if (tokenMap[pageId]) {
    await redis.set(cacheKey, tokenMap[pageId], 'EX', 3600);
    return tokenMap[pageId];
  }

  // 2. Kiểm tra cột botcake_page_token trong bảng pages trên Supabase (nếu đã thêm)
  try {
    const { data: pageRow } = await supabase
      .from('pages')
      .select('*')
      .eq('page_id', pageId)
      .maybeSingle();

    const dbToken = (pageRow as Record<string, any> | null)?.botcake_page_token;
    if (typeof dbToken === 'string' && dbToken.trim()) {
      await redis.set(cacheKey, dbToken.trim(), 'EX', 3600);
      return dbToken.trim();
    }
  } catch {
    // Bỏ qua nếu bảng pages chưa có cột botcake_page_token
  }

  // 3. Fallback sang biến BOTCAKE_PAGE_TOKEN mặc định
  if (config.botcakePageToken) {
    return config.botcakePageToken;
  }

  return null;
}

async function sendBotcakeContent(
  pageId: string,
  psid: string,
  messages: BotcakeMessageBlock[]
) {
  const token = await getBotcakePageToken(pageId);
  if (!token) {
    throw new Error(`Botcake page token not found for page ${pageId}`);
  }

  const url = `https://botcake.io/api/public_api/v1/pages/${pageId}/flows/send_content`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'access-token': token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      psid,
      data: {
        version: 'v2',
        content: {
          messages,
        },
      },
    }),
  });

  const data = (await res.json()) as { success?: boolean; message?: unknown; data?: unknown };
  if (!res.ok || data.success === false) {
    throw new Error(
      `Botcake send_content failed (${res.status}): ${JSON.stringify(data.message ?? data)}`
    );
  }
  return data;
}

export async function sendBotcakeText(pageId: string, psid: string, message: string) {
  await markAiSent(pageId, psid, undefined, message);
  await sendBotcakeContent(pageId, psid, [{ type: 'text', text: message }]);
}

export async function sendBotcakeImageBySku(pageId: string, psid: string, sku: string) {
  const { data: product } = await supabase
    .from('products')
    .select('image_url, name')
    .eq('sku', sku)
    .maybeSingle();

  if (!product?.image_url) return;

  await redis.set(`ai_sending_media:${pageId}:${psid}`, '1', 'EX', 30);
  await sendBotcakeContent(pageId, psid, [{ type: 'image', url: product.image_url }]);
}

export async function sendBotcakeVideoByUrl(pageId: string, psid: string, videoUrl: string) {
  if (!videoUrl) return;
  await redis.set(`ai_sending_media:${pageId}:${psid}`, '1', 'EX', 30);
  await sendBotcakeContent(pageId, psid, [{ type: 'video', url: videoUrl }]);
}
