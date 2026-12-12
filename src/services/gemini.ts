import { config } from '../config';
import { redis } from '../clients';
import { getSystemPrompt } from '../runtimeConfig';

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
  await redis.del(historyKey(pageId, psid));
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
}): Promise<{ answer: string; userTurnText: string }> {
  const basePrompt = await getSystemPrompt();
  const xungho = params.gender?.toUpperCase().includes('FEMALE')
    ? 'chị'
    : params.gender?.toUpperCase().includes('MALE')
    ? 'anh'
    : 'anh/chị';

  const systemInstructionText = [
    basePrompt,
    '',
    '# NGỮ CẢNH KHÁCH HÀNG HIỆN TẠI',
    `- Cách gọi khách: "${xungho}" (luôn xưng là "em", không xưng tên riêng).`,
    params.customerName ? `- Tên Facebook khách: ${params.customerName}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const history = await getGeminiHistory(params.pageId, params.psid);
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
    temperature: 0.4,
    maxOutputTokens: 1500,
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
    const history = await getGeminiHistory(pageId, psid);
    if (history.length === 0) return '';

    const transcript = history
      .slice(-16)
      .map((t) => `${t.role === 'user' ? 'Khách' : 'Shop'}: ${t.text}`)
      .join('\n');

    const prompt = [
      'Đọc đoạn hội thoại sau và tóm tắt thật ngắn gọn trong đúng 1-2 câu tiếng Việt (loại cây, số gốc, mẫu béc khách quan tâm, yêu cầu đặc biệt) để chuyển nhân viên kỹ thuật gọi điện chốt đơn:',
      '',
      transcript,
      `Khách (mới nhất): ${latestText}`,
    ].join('\n');

    const generationConfig: Record<string, unknown> = {
      temperature: 0.2,
      maxOutputTokens: 200,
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
