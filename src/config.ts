import 'dotenv/config';

function mustGet(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing env variable: ${key}`);
  return val;
}

export const config = {
  port: Number(process.env.PORT || 3000),
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  supabaseUrl: mustGet('SUPABASE_URL'),
  supabaseKey: mustGet('SUPABASE_SERVICE_ROLE_KEY'),
  // AI Engine: ưu tiên gọi thẳng Google Gemini API (0đ Dify Cloud); hỗ trợ fallback Dify nếu còn key
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  difyApiUrl: process.env.DIFY_API_URL || 'https://api.dify.ai/v1',
  difyApiKey: process.env.DIFY_API_KEY || '',
  // Kênh gửi tin: ưu tiên Botcake Public API (miễn phí 500k tin/Page); hỗ trợ nhiều Page qua BOTCAKE_PAGE_TOKENS (JSON)
  botcakePageToken: process.env.BOTCAKE_PAGE_TOKEN || '',
  botcakePageTokensJson: process.env.BOTCAKE_PAGE_TOKENS || '',
  pancakeUserToken: process.env.PANCAKE_USER_ACCESS_TOKEN || '',
  // Chuẩn bị sẵn cho Meta Graph API chính chủ
  metaVerifyToken: process.env.META_VERIFY_TOKEN || 'asop_meta_verify_2026',
  telegramBotToken: mustGet('TELEGRAM_BOT_TOKEN'),
  telegramChatId: mustGet('TELEGRAM_SALE_CHAT_ID'),
  debounceBaseMs: Number(process.env.DEBOUNCE_BASE_MS || 3000),
  debounceExtendMs: Number(process.env.DEBOUNCE_EXTEND_MS || 4000),
  debounceMaxWaitMs: Number(process.env.DEBOUNCE_MAX_WAIT_MS || 15000),
};
