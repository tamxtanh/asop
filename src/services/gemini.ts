import { config } from '../config';
import { redis } from '../clients';
import {
  buildPageSystemPrompt,
  buildSaleCatalogReference,
} from './catalog';

interface StoredTurn {
  role: 'user' | 'model';
  text: string;
  ts: number;
}

interface GeminiPart {
  text?: string;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

const HISTORY_LIMIT = 40;
const HISTORY_TTL_SECONDS = 60 * 60 * 24 * 30; // Lưu trí nhớ 30 ngày trong Redis

function historyKey(pageId: string, psid: string) {
  return `gemini:history:${pageId}:${psid}`;
}

function sentMediaKey(pageId: string, psid: string) {
  return `gemini:sent_media:${pageId}:${psid}`;
}

export function extractMediaCodesFromTurns(turns: Array<{ role: string; text: string }>): string[] {
  const codes = new Set<string>();
  const rx = /\[(SEND_IMAGE|SEND_VIDEO):\s*([A-Z0-9_-]+)\]/gi;
  for (const turn of turns) {
    if (turn.role !== 'model' || !turn.text) continue;
    for (const m of turn.text.matchAll(rx)) {
      const kind = m[1].toUpperCase() === 'SEND_VIDEO' ? 'VIDEO' : 'IMAGE';
      codes.add(`${kind}:${m[2].toUpperCase()}`);
    }
  }
  return Array.from(codes);
}

export async function getSentMediaCodes(
  pageId: string,
  psid: string,
  preloadedHistory?: StoredTurn[]
): Promise<string[]> {
  const codes = new Set<string>();
  try {
    const stored = await redis.smembers(sentMediaKey(pageId, psid));
    for (const item of stored) {
      if (item) codes.add(item.trim().toUpperCase());
    }
  } catch {
    // ignore redis read errors
  }

  const history = preloadedHistory ?? (await getGeminiHistory(pageId, psid));
  for (const code of extractMediaCodesFromTurns(history)) {
    codes.add(code);
  }
  return Array.from(codes);
}

export async function markMediaCodeSent(pageId: string, psid: string, code: string) {
  const norm = code.trim().toUpperCase();
  if (!norm) return;
  const key = sentMediaKey(pageId, psid);
  await redis.sadd(key, norm);
  await redis.expire(key, HISTORY_TTL_SECONDS);
}

export async function getGeminiHistory(pageId: string, psid: string): Promise<StoredTurn[]> {
  try {
    const raw = await redis.lrange(historyKey(pageId, psid), -HISTORY_LIMIT, -1);
    return raw
      .map((s) => {
        try {
          return JSON.parse(s) as StoredTurn;
        } catch {
          return null;
        }
      })
      .filter((x): x is StoredTurn => Boolean(x && x.role && x.text));
  } catch {
    return [];
  }
}

export async function appendGeminiHistory(
  pageId: string,
  psid: string,
  userText: string,
  modelAnswer: string
) {
  const key = historyKey(pageId, psid);
  const now = Date.now();
  const entries: string[] = [];
  if (userText.trim()) {
    entries.push(JSON.stringify({ role: 'user', text: userText.trim(), ts: now }));
  }
  if (modelAnswer.trim()) {
    entries.push(JSON.stringify({ role: 'model', text: modelAnswer.trim(), ts: now + 1 }));
  }
  if (entries.length === 0) return;

  await redis.rpush(key, ...entries);
  await redis.ltrim(key, -HISTORY_LIMIT, -1);
  await redis.expire(key, HISTORY_TTL_SECONDS);
}

export async function clearGeminiHistory(pageId: string, psid: string) {
  await redis.del(historyKey(pageId, psid), sentMediaKey(pageId, psid));
}

async function fetchImageAsInlinePart(url: string): Promise<GeminiPart | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    const mimeType = contentType.split(';')[0].trim();
    const buf = Buffer.from(await res.arrayBuffer());
    return {
      inline_data: {
        mime_type: mimeType,
        data: buf.toString('base64'),
      },
    };
  } catch (err) {
    console.error('[Gemini Vision] Failed to download image:', url, err);
    return null;
  }
}

function buildNormalizedContents(history: StoredTurn[], currentUserParts: GeminiPart[]): GeminiContent[] {
  const contents: GeminiContent[] = [];

  for (const turn of history) {
    // Gemini yêu cầu hội thoại bắt đầu bằng role 'user'
    if (contents.length === 0 && turn.role !== 'user') continue;

    const prev = contents[contents.length - 1];
    if (prev && prev.role === turn.role) {
      prev.parts.push({ text: turn.text });
    } else {
      contents.push({ role: turn.role, parts: [{ text: turn.text }] });
    }
  }

  const last = contents[contents.length - 1];
  if (last && last.role === 'user') {
    last.parts.push(...currentUserParts);
  } else {
    contents.push({ role: 'user', parts: currentUserParts });
  }

  return contents;
}

async function invokeGeminiApi(body: Record<string, unknown>): Promise<string> {
  if (!config.geminiApiKey) {
    throw new Error('Missing GEMINI_API_KEY in environment variables');
  }

  const model = config.geminiModel;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    config.geminiApiKey
  )}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${errText}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts
    .map((p) => p.text || '')
    .join('')
    .trim();
}

export async function callGeminiChat(params: {
  pageId: string;
  psid: string;
  query: string;
  imageUrls?: string[];
  customerName?: string;
  gender?: string;
  explicitMediaRequest?: boolean;
}): Promise<{ answer: string; userTurnText: string }> {
  const history = await getGeminiHistory(params.pageId, params.psid);
  const sentMediaCodes = await getSentMediaCodes(params.pageId, params.psid, history);

  const systemInstructionText = await buildPageSystemPrompt({
    pageId: params.pageId,
    customerName: params.customerName,
    gender: params.gender,
    sentMediaCodes,
    explicitMediaRequest: params.explicitMediaRequest,
  });

  const userTurnText =
    params.query?.trim() || 'Khách hàng vừa gửi hình ảnh, hãy xem ảnh và tư vấn ngắn gọn phù hợp.';

  const currentParts: GeminiPart[] = [{ text: userTurnText }];
  const imageUrls = (params.imageUrls || []).slice(0, 4);
  if (imageUrls.length > 0) {
    const imageParts = await Promise.all(imageUrls.map(fetchImageAsInlinePart));
    for (const part of imageParts) {
      if (part) currentParts.push(part);
    }
  }

  const contents = buildNormalizedContents(history, currentParts);
  const generationConfig: Record<string, unknown> = {
    temperature: 0.25,
    maxOutputTokens: 800,
  };

  // Tắt thinking trên Gemini 2.5 Flash để tốc độ phản hồi Messenger siêu nhanh (~1 giây)
  if (config.geminiModel.startsWith('gemini-2.5')) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const answer = await invokeGeminiApi({
    system_instruction: { parts: [{ text: systemInstructionText }] },
    contents,
    generationConfig,
  });

  return { answer, userTurnText };
}

export async function summarizeGeminiLead(
  pageId: string,
  psid: string,
  latestText: string
): Promise<string> {
  if (!config.geminiApiKey) return '';
  try {
    const [history, saleRef] = await Promise.all([
      getGeminiHistory(pageId, psid),
      buildSaleCatalogReference(pageId),
    ]);
    if (history.length === 0 && !latestText.trim()) return '';

    const transcript = history
      .slice(-16)
      .map((t) => `${t.role === 'user' ? 'Khách' : 'Shop'}: ${t.text}`)
      .join('\n');

    const prompt = [
      'Đọc đoạn hội thoại và bảng mã KiotViet nội bộ bên dưới để tóm tắt ngắn gọn trong 1-2 dòng văn bản thuần (không dùng dấu ** markdown) cho nhân viên Sale gọi chốt đơn.',
      'Yêu cầu: Ghi rõ nhu cầu (cây trồng, số lượng, mẫu béc, lưu lượng, cỡ ống) và nếu đã xác định được loại béc/lưu lượng/bộ nối thì ghi kèm đúng Mã KiotViet tương ứng để Sale lên đơn nhanh (nếu khách chưa chốt lưu lượng cụ thể thì liệt kê các mã lưu lượng có thể chọn).',
      '',
      '# BẢNG MÃ KIOTVIET NỘI BỘ:',
      saleRef || '(Không có)',
      '',
      '# HỘI THOẠI:',
      transcript,
      `Khách (mới nhất): ${latestText}`,
    ]
      .filter(Boolean)
      .join('\n');

    const generationConfig: Record<string, unknown> = {
      temperature: 0.2,
      maxOutputTokens: 250,
    };
    if (config.geminiModel.startsWith('gemini-2.5')) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }

    const summary = await invokeGeminiApi({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig,
    });
    return summary.replace(/\|\|\|/g, ' ').trim();
  } catch (err) {
    console.error('[Gemini Summary Error]', err);
    return '';
  }
}
