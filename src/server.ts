import Fastify from 'fastify';
import { config } from './config';
import { debounceQueue, redis, supabase } from './clients';
import {
  DEFAULT_SYSTEM_PROMPT,
  getRuntimeConfig,
  getSystemPrompt,
  setRuntimeConfig,
  setSystemPrompt,
} from './runtimeConfig';
import { renderAdminDashboard } from './adminHtml';
import { clearGeminiHistory } from './services/gemini';
import {
  buildPageSystemPrompt,
  deletePage,
  deleteProduct,
  listPages,
  listProducts,
  upsertPage,
  upsertProduct,
} from './services/catalog';
import { getActiveTransport } from './services/messenger';
import { isAiSentMessage } from './services/pancake';
import { startTelegramPolling } from './services/telegram';
import { BufferedMessage, startDebounceWorker } from './worker';

const app = Fastify({ logger: true, bodyLimit: 30 * 1024 * 1024 });

import fs from 'fs';
import crypto from 'crypto';

app.addHook('onRequest', async (req, reply) => {
  const line = `[${new Date().toISOString()}] ${req.method} ${req.url} - Headers: ${JSON.stringify(req.headers)}\n`;
  fs.appendFileSync('webhook.log', line);
});

// Parser nhị phân cho API upload trực tiếp Ảnh & Video (tối đa 30MB, không bị biến dạng chuỗi UTF-8)
app.addContentTypeParser(
  'application/octet-stream',
  { parseAs: 'buffer', bodyLimit: 30 * 1024 * 1024 },
  (_req, body, done) => {
    done(null, body);
  }
);

// Hỗ trợ tất cả Content-Type từ Botcake (chống lỗi 415 Unsupported Media Type và lỗi Empty Body)
app.addContentTypeParser(['application/json', 'text/plain', '*'], { parseAs: 'string' }, (req, body, done) => {
  const bodyStr = typeof body === 'string' ? body : '';
  fs.appendFileSync('webhook.log', `[${new Date().toISOString()}] Raw Body: ${bodyStr}\n`);
  if (!bodyStr || bodyStr.trim() === '') {
    return done(null, {});
  }
  try {
    done(null, JSON.parse(bodyStr));
  } catch {
    done(null, { rawText: bodyStr });
  }
});

// Hàm chuẩn hóa payload từ Pancake hoặc Botcake Webhook
function parsePancakeWebhook(body: any) {
  const pageId = String(
    body?.page_id ||
    body?.conversation?.page_id ||
    body?.fb_page_id ||
    body?.entry?.[0]?.id ||
    ''
  ).trim();

  // Xử lý message object hoặc string
  const msg = body?.message || body?.data || body;
  const messageId = String(
    (typeof msg === 'object' ? msg?.id : '') ||
    body?.message_id ||
    body?.mid ||
    ''
  );
  const senderId = String(
    (typeof msg === 'object' ? msg?.from?.id : '') ||
    body?.sender_id ||
    body?.psid ||
    ''
  );

  // Lấy PSID của khách hàng
  let psid = '';
  const convId = String(body?.conversation_id || (typeof msg === 'object' ? msg?.conversation_id : '') || '');
  if (body?.psid) {
    psid = String(body.psid);
  } else if (convId.includes('_')) {
    psid = convId.split('_')[1];
  } else if (senderId && senderId !== pageId) {
    psid = senderId;
  } else if (body?.customer?.fb_id) {
    psid = String(body.customer.fb_id);
  } else if (body?.user_id) {
    psid = String(body.user_id);
  }

  // Lấy nội dung tin nhắn dạng text
  let rawText = '';
  if (typeof body?.message === 'string') {
    rawText = body.message;
  } else if (typeof msg === 'object') {
    rawText = String(msg?.original_message || msg?.message || msg?.text || '');
  } else if (typeof msg === 'string') {
    rawText = msg;
  }
  rawText = rawText.replace(/<[^>]+>/g, '').trim();

  // Lấy hình ảnh nếu có
  const attachments: any[] = Array.isArray(msg?.attachments)
    ? msg.attachments
    : Array.isArray(body?.attachments)
    ? body.attachments
    : [];
  const imageUrls = attachments
    .filter((a) => a?.type === 'photo' || a?.type === 'image' || /\.(jpg|jpeg|png|webp)/i.test(a?.url || a?.file_url || ''))
    .map((a) => a.url || a.file_url)
    .filter(Boolean);

  // Tên khách hàng & Giới tính
  const customerName =
    body?.customer_name ||
    body?.customer?.name ||
    (typeof msg === 'object' && senderId !== pageId ? msg?.from?.name : undefined) ||
    undefined;

  const gender = String(body?.gender || '').replace(/[{}]/g, '').trim() || undefined;

  const isOutgoingFromPage = Boolean(pageId && senderId && senderId === pageId);

  return { pageId, psid, messageId, rawText, imageUrls, customerName, gender, isOutgoingFromPage };
}

app.get('/health', async () => ({
  ok: true,
  status: 'healthy',
  aiEngine: config.geminiApiKey
    ? `gemini-direct (${config.geminiModel})`
    : config.difyApiKey
    ? 'dify'
    : 'missing_ai_key',
  transport: await getActiveTransport(),
  timestamp: new Date().toISOString(),
}));

// Trang Chính sách bảo mật phục vụ Meta App Review
app.get('/privacy', async (req, reply) => {
  reply.type('text/html; charset=utf-8').send(`<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Chính sách bảo mật - ASOP</title></head>
<body style="font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.7;color:#1e293b;">
  <h1>Chính Sách Bảo Mật (Privacy Policy)</h1>
  <p><strong>Cập nhật:</strong> 2026</p>
  <p>Hệ thống chăm sóc khách hàng ASOP thu thập và xử lý nội dung tin nhắn, tên hiển thị và số điện thoại mà khách hàng tự nguyện cung cấp qua Facebook Messenger nhằm mục đích duy nhất là tư vấn sản phẩm thiết bị tưới nông nghiệp, báo giá và giao hàng theo yêu cầu của khách hàng.</p>
  <h2>1. Dữ liệu thu thập</h2>
  <ul>
    <li>Tên hiển thị và mã định danh trang (PSID) do Meta/Facebook cung cấp khi khách hàng nhắn tin cho Fanpage.</li>
    <li>Nội dung trao đổi, hình ảnh sản phẩm/vườn cây và số điện thoại, địa chỉ giao hàng do khách hàng chủ động gửi.</li>
  </ul>
  <h2>2. Mục đích sử dụng & Bảo mật</h2>
  <p>Dữ liệu chỉ được sử dụng cho hoạt động tư vấn kỹ thuật, xác nhận và vận chuyển đơn hàng nội bộ của công ty. Chúng tôi không bán, trao đổi hoặc chia sẻ thông tin khách hàng cho bên thứ ba ngoài đơn vị vận chuyển thực hiện giao hàng.</p>
  <h2>3. Yêu cầu xóa dữ liệu</h2>
  <p>Khách hàng có thể yêu cầu xóa toàn bộ lịch sử trò chuyện và thông tin liên hệ bất kỳ lúc nào bằng cách nhắn trực tiếp vào Fanpage hoặc gửi yêu cầu về bộ phận CSKH của công ty.</p>
</body>
</html>`);
});

// Giao diện Bảng Điều Khiển Cấu Hình Admin
app.get('/admin', async (req, reply) => {
  reply.type('text/html; charset=utf-8').send(renderAdminDashboard());
});

app.get('/api/config', async () => {
  return await getRuntimeConfig();
});

app.post('/api/config', async (req) => {
  const body = req.body as any;
  const updated = await setRuntimeConfig(body || {});
  return { ok: true, config: updated };
});

app.get('/api/prompt', async () => {
  return {
    prompt: await getSystemPrompt(),
    defaultPrompt: DEFAULT_SYSTEM_PROMPT,
  };
});

app.post('/api/prompt', async (req) => {
  const body = req.body as { prompt?: string; reset?: boolean };
  const updated = body?.reset
    ? await setSystemPrompt('')
    : await setSystemPrompt(String(body?.prompt || ''));
  return { ok: true, prompt: updated };
});

app.get('/api/conversations', async () => {
  const { data } = await supabase
    .from('conversations')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(20);
  return data || [];
});

app.post('/api/conversations/clear-memory', async (req, reply) => {
  const { pageId, psid } = req.body as { pageId: string; psid: string };
  if (!pageId || !psid) return reply.code(400).send({ error: 'missing_params' });
  await clearGeminiHistory(pageId, psid);
  return { ok: true, pageId, psid };
});

app.post('/api/conversations/toggle-ai', async (req, reply) => {
  const { pageId, psid, enable } = req.body as { pageId: string; psid: string; enable: boolean };
  if (!pageId || !psid) return reply.code(400).send({ error: 'missing_params' });

  await supabase
    .from('conversations')
    .update({
      ai_enabled: Boolean(enable),
      handover_reason: enable ? 'manual_admin_enabled' : 'manual_admin_disabled',
      updated_at: new Date().toISOString(),
    })
    .eq('page_id', pageId)
    .eq('psid', psid);

  return { ok: true, pageId, psid, ai_enabled: Boolean(enable) };
});

// === API UPLOAD TRỰC TIẾP ẢNH & VIDEO LÊN KHO LƯU TRỮ ===
app.post('/api/upload', async (req, reply) => {
  try {
    const rawBuf = req.body as Buffer;
    if (!Buffer.isBuffer(rawBuf) || rawBuf.length === 0) {
      return reply.code(400).send({ ok: false, error: 'Không nhận được dữ liệu file' });
    }
    const maxBytes = 25 * 1024 * 1024; // Giới hạn cứng 25MB của Facebook Messenger
    if (rawBuf.length > maxBytes) {
      return reply
        .code(400)
        .send({ ok: false, error: 'File vượt quá giới hạn 25MB của Facebook Messenger, vui lòng nén nhỏ hơn' });
    }

    const query = (req.query as { filename?: string }) || {};
    const origName = String(query.filename || 'file.bin').trim();
    const dotIdx = origName.lastIndexOf('.');
    const ext = (dotIdx >= 0 ? origName.slice(dotIdx) : '').toLowerCase().replace(/[^.a-z0-9]/g, '') || '.bin';
    const stem = (dotIdx >= 0 ? origName.slice(0, dotIdx) : origName)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40) || 'media';

    const headerMime = String(req.headers['x-file-mime'] || '').trim();
    const mimeByExt: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.mp4': 'video/mp4',
      '.mov': 'video/quicktime',
    };
    const contentType = headerMime || mimeByExt[ext] || 'application/octet-stream';
    const objectPath = `uploads/${Date.now()}_${stem}${ext}`;

    const { error } = await supabase.storage
      .from('product-images')
      .upload(objectPath, rawBuf, { contentType, upsert: true });

    if (error) {
      return reply.code(500).send({ ok: false, error: `Upload lỗi: ${error.message}` });
    }

    const { data: pub } = supabase.storage.from('product-images').getPublicUrl(objectPath);
    return { ok: true, url: pub.publicUrl, size: rawBuf.length, path: objectPath };
  } catch (err: any) {
    return reply.code(500).send({ ok: false, error: err?.message || 'upload_failed' });
  }
});

// === API QUẢN LÝ KHO SẢN PHẨM (ẢNH & VIDEO) ===
app.get('/api/products', async () => {
  return await listProducts();
});

app.post('/api/products', async (req, reply) => {
  try {
    const product = await upsertProduct((req.body as any) || {});
    return { ok: true, product };
  } catch (err: any) {
    return reply.code(400).send({ ok: false, error: err?.message || 'save_product_failed' });
  }
});

app.delete('/api/products/:sku', async (req) => {
  const { sku } = req.params as { sku: string };
  await deleteProduct(sku);
  return { ok: true, sku };
});

// === API QUẢN LÝ ĐA FANPAGE (10+ PAGE) ===
app.get('/api/pages', async () => {
  const pages = await listPages();
  return pages.map((p) => ({
    page_id: p.page_id,
    page_name: p.page_name,
    product_skus: p.product_skus,
    extra_note: p.extra_note,
    has_botcake_token: Boolean(p.botcake_page_token),
    token_preview: p.botcake_page_token
      ? `${p.botcake_page_token.slice(0, 10)}...${p.botcake_page_token.slice(-6)}`
      : '',
  }));
});

app.post('/api/pages', async (req, reply) => {
  try {
    const page = await upsertPage((req.body as any) || {});
    return {
      ok: true,
      page: {
        page_id: page.page_id,
        page_name: page.page_name,
        product_skus: page.product_skus,
        extra_note: page.extra_note,
        has_botcake_token: Boolean(page.botcake_page_token),
      },
    };
  } catch (err: any) {
    return reply.code(400).send({ ok: false, error: err?.message || 'save_page_failed' });
  }
});

app.delete('/api/pages/:pageId', async (req) => {
  const { pageId } = req.params as { pageId: string };
  await deletePage(pageId);
  return { ok: true, pageId };
});

app.get('/api/pages/:pageId/prompt-preview', async (req) => {
  const { pageId } = req.params as { pageId: string };
  const prompt = await buildPageSystemPrompt({
    pageId,
    customerName: 'Khách Mẫu',
    gender: 'MALE',
  });
  return { ok: true, pageId, prompt };
});

app.post('/webhook/pancake', async (req, reply) => {
  const body = req.body as any;

  // Log raw payload để đối chiếu trường dữ liệu từ Pancake
  app.log.info({ rawWebhook: body }, 'Received Pancake webhook');

  // Trả 200 OK ngay lập tức (<50ms) để Pancake không timeout/retry
  const parsed = parsePancakeWebhook(body);
  if (
    !parsed.pageId ||
    !parsed.psid ||
    parsed.pageId.includes('{{') ||
    parsed.psid.includes('{{')
  ) {
    return reply.code(200).send({ ok: true, ignored: 'mock_test_request' });
  }

  // 1. Chống trùng Webhook bằng messageId (TTL 24h)
  if (parsed.messageId) {
    const dedup = await redis.set(`dedup:${parsed.messageId}`, '1', 'EX', 86400, 'NX');
    if (!dedup) return reply.code(200).send({ ignored: 'duplicate' });
  }

  const { pageId, psid, messageId, rawText, imageUrls, customerName, gender, isOutgoingFromPage } = parsed;
  const baseKey = `chat:${pageId}:${psid}`;
  const lastJobKey = `${baseKey}:last_job_id`;

  // 2. NẾU LÀ TIN NHẮN CHIỀU ĐI TỪ PAGE -> PHÂN BIỆT AI GỬI HAY SALE GÕ TAY TRÊN FACEBOOK
  if (isOutgoingFromPage) {
    const sentByAi =
      (await isAiSentMessage(pageId, psid, messageId, rawText)) ||
      (imageUrls.length > 0 && Boolean(await redis.get(`ai_sending_media:${pageId}:${psid}`)));

    if (!sentByAi) {
      // Sale vừa mở Facebook/Pancake nhắn tay -> TẮT HẲN AI VĨNH VIỄN cho khách này
      await supabase.from('conversations').upsert({
        page_id: pageId,
        psid,
        ai_enabled: false,
        handover_reason: 'sale_manual_reply',
        updated_at: new Date().toISOString(),
      });

      // Xóa buffer, tăng ver để phanh ngay luồng AI đang gửi dở (nếu có) và hủy job debounce đang chờ
      await redis.del(`${baseKey}:buf`, `${baseKey}:first_ts`);
      await redis.incr(`${baseKey}:ver`);
      const oldJobId = await redis.get(lastJobKey);
      if (oldJobId) {
        try {
          const pendingJob = await debounceQueue.getJob(oldJobId);
          if (pendingJob) {
            const state = await pendingJob.getState();
            if (state === 'delayed' || state === 'waiting') {
              await pendingJob.remove();
            }
          }
        } catch {
          // Job có thể vừa chuyển sang active, worker sẽ tự dừng nhờ ver đã tăng
        }
      }
      app.log.info(`Sale took over manually -> Disabled AI for ${pageId}_${psid}`);
    }
    return reply.code(200).send({ ok: true });
  }

  // Bỏ qua nếu tin khách gửi không có cả chữ lẫn ảnh (VD: reaction, sticker rỗng)
  if (!rawText && imageUrls.length === 0) {
    return reply.code(200).send({ ignored: 'empty_content' });
  }

  // Chống trùng ngắn hạn (2 giây) cho Botcake External Request khi payload không có message_id
  if (!parsed.messageId) {
    const fingerprint = crypto
      .createHash('sha256')
      .update(`${pageId}|${psid}|${rawText}|${imageUrls.join(',')}`)
      .digest('hex')
      .slice(0, 24);
    const dedupPayload = await redis.set(`dedup:payload:${fingerprint}`, '1', 'EX', 2, 'NX');
    if (!dedupPayload) {
      return reply.code(200).send({ ignored: 'duplicate_payload' });
    }
  }

  // 3. Kiểm tra nhanh nếu khách này đã bị tắt AI -> bỏ qua luôn, không đẩy vào Redis
  const { data: conv } = await supabase
    .from('conversations')
    .select('ai_enabled')
    .eq('page_id', pageId)
    .eq('psid', psid)
    .maybeSingle();

  if (conv && conv.ai_enabled === false) {
    return reply.code(200).send({ ignored: 'ai_disabled' });
  }

  // 4. Đẩy tin (Text + Ảnh) vào Redis Buffer & tăng Version
  const now = Date.now();
  const item: BufferedMessage = { text: rawText, images: imageUrls, ts: now };
  const bufLen = await redis.rpush(`${baseKey}:buf`, JSON.stringify(item));
  if (bufLen === 1) {
    // Mở đầu cụm tin nhắn mới -> luôn đặt lại mốc first_ts mới để tránh first_ts cũ làm delay = 0ms
    await redis.set(`${baseKey}:first_ts`, String(now), 'EX', 120);
  } else {
    await redis.set(`${baseKey}:first_ts`, String(now), 'EX', 120, 'NX');
  }
  const version = await redis.incr(`${baseKey}:ver`);

  // 5. TRUE ROLLING DEBOUNCE: Hủy job cũ (nếu đang đợi) và đặt lại đồng hồ mới
  const oldJobId = await redis.get(lastJobKey);
  if (oldJobId) {
    try {
      const existingJob = await debounceQueue.getJob(oldJobId);
      if (existingJob) {
        const state = await existingJob.getState();
        if (state === 'delayed' || state === 'waiting') {
          await existingJob.remove();
        }
      }
    } catch {
      // Nếu job cũ vừa chuyển sang active đúng lúc remove() thì bỏ qua, worker sẽ kiểm tra expectedVer và lock
    }
  }

  // Tính thời gian chờ còn lại theo runtime config (có thể chỉnh qua Dashboard /admin)
  const runtimeCfg = await getRuntimeConfig();
  const firstTs = Number((await redis.get(`${baseKey}:first_ts`)) || now);
  const remainingMax = Math.max(0, runtimeCfg.debounceMaxWaitMs - (Date.now() - firstTs));
  const delay = Math.min(runtimeCfg.debounceBaseMs, remainingMax);

  const newJobId = `debounce-${pageId}-${psid}-v${version}`;
  await redis.set(lastJobKey, newJobId, 'EX', 120);

  await debounceQueue.add(
    'flush',
    { pageId, psid, customerName, gender, extended: false, expectedVer: version },
    { jobId: newJobId, delay }
  );

  return reply.code(200).send({ queued: true, version, delay });
});

async function bootstrap() {
  startDebounceWorker();
  startTelegramPolling();
  await app.listen({ port: config.port, host: '0.0.0.0' });
}

bootstrap().catch((err) => {
  app.log.error(err);
  process.exit(1);
});
