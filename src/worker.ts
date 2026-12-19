import { Worker } from 'bullmq';
import { config } from './config';
import {
  DEBOUNCE_QUEUE_NAME,
  DebounceJobData,
  debounceQueue,
  redis,
  supabase,
} from './clients';
import { getRuntimeConfig } from './runtimeConfig';
import { callDifyChat } from './services/dify';
import {
  appendGeminiHistory,
  callGeminiChat,
  getSentMediaCodes,
  markMediaCodeSent,
  summarizeGeminiLead,
} from './services/gemini';
import { sendImageBySku, sendTextMessage, sendVideoBySku } from './services/messenger';
import { notifySalesPhoneLead } from './services/telegram';
import {
  BubbleItem,
  extractAiHandoverPhone,
  extractPhoneNumber,
  formatBubblesForHistory,
  isExplicitMediaRequest,
  isLikelyIncomplete,
  parseBubbles,
} from './utils/text';

export interface BufferedMessage {
  text: string;
  images: string[];
  ts: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function startDebounceWorker() {
  const worker = new Worker<DebounceJobData>(
    DEBOUNCE_QUEUE_NAME,
    async (job) => {
      const { pageId, psid, customerName, gender, extended } = job.data;
      const baseKey = `chat:${pageId}:${psid}`;
      const bufKey = `${baseKey}:buf`;
      const verKey = `${baseKey}:ver`;
      const firstTsKey = `${baseKey}:first_ts`;

      // 1. Kiểm tra trạng thái AI trong DB (nếu đã tắt hẳn -> dừng và dọn buffer)
      const { data: conv } = await supabase
        .from('conversations')
        .select('*')
        .eq('page_id', pageId)
        .eq('psid', psid)
        .maybeSingle();

      if (conv && conv.ai_enabled === false) {
        await redis.del(bufKey, firstTsKey);
        return;
      }

      // 2. Snapshot toàn bộ tin trong buffer (CHƯA xóa ngay để chống mất tin nếu bị ngắt)
      const currentVer = await redis.get(verKey);
      const rawItems = await redis.lrange(bufKey, 0, -1);
      if (rawItems.length === 0) return;

      const messages: BufferedMessage[] = rawItems.map((s) => JSON.parse(s));
      const texts = messages.map((m) => m.text).filter(Boolean);
      const images = messages.flatMap((m) => m.images);
      const combinedText = texts.join('\n').trim();

      // 3. ADAPTIVE DEBOUNCE: Nếu mới gõ câu mào đầu hoặc mới thả ảnh và chưa vượt trần max_wait -> gia hạn chờ thêm
      const firstTs = Number((await redis.get(firstTsKey)) || Date.now());
      const waitedMs = Date.now() - firstTs;

      const runtimeCfg = await getRuntimeConfig();

      if (!extended && waitedMs < runtimeCfg.debounceMaxWaitMs && isLikelyIncomplete(texts, images)) {
        const extJobId = `debounce-${pageId}-${psid}-ext-${currentVer}`;
        await redis.set(`${baseKey}:last_job_id`, extJobId, 'EX', 120);
        await debounceQueue.add(
          'flush',
          { pageId, psid, customerName, gender, extended: true },
          { jobId: extJobId, delay: runtimeCfg.debounceExtendMs }
        );
        return;
      }

      // 4. BẮT SĐT LỚP 1 (REGEX): Đã đủ thời gian chờ im lặng nên gom luôn câu dặn dò đi kèm
      const phone = extractPhoneNumber(combinedText);
      if (phone) {
        await supabase.from('conversations').upsert({
          page_id: pageId,
          psid,
          customer_name: customerName || conv?.customer_name,
          dify_conversation_id: conv?.dify_conversation_id || null,
          ai_enabled: false,
          handover_reason: 'phone_detected',
          phone_number: phone,
          updated_at: new Date().toISOString(),
        });

        await redis.del(bufKey, firstTsKey);

        // Tóm tắt nhanh 1-2 câu nhu cầu khách cho Sale
        let summary = '';
        if (config.geminiApiKey) {
          summary = await summarizeGeminiLead(pageId, psid, combinedText);
        } else if (config.difyApiKey && conv?.dify_conversation_id) {
          try {
            const sumRes = await callDifyChat({
              pageId,
              psid,
              conversationId: conv.dify_conversation_id,
              query:
                '[HỆ THỐNG NỘI BỘ - KHÔNG GỬI KHÁCH]: Tóm tắt ngắn gọn trong 2 câu nhu cầu vườn, cây trồng, sản phẩm khách quan tâm để chuyển nhân viên kỹ thuật gọi điện.',
            });
            summary = sumRes.answer.replace(/\|\|\|/g, ' ').trim();
          } catch {
            summary = '';
          }
        }

        await sendTextMessage(
          pageId,
          psid,
          `Em đã nhận được SĐT ${phone}. Bên mình đợi giúp em chút nhé, bạn kỹ thuật sẽ liên hệ lại ngay ạ.`
        );

        const isReorder = conv?.handover_reason === 'sale_re-enabled' || Boolean(conv?.phone_number);
        await notifySalesPhoneLead({
          pageId,
          psid,
          customerName: customerName || conv?.customer_name,
          phone,
          latestText: combinedText,
          summary,
          isReorder,
        });
        return;
      }

      // 5. Gọi AI (ưu tiên gọi thẳng Google Gemini API; fallback Dify nếu vẫn dùng Dify)
      let aiAnswer = '';
      let difyConversationId: string | null = conv?.dify_conversation_id || null;
      let geminiUserTurnText = '';
      const useGeminiDirect = Boolean(config.geminiApiKey);

      const explicitMediaRequest = isExplicitMediaRequest(combinedText);

      if (useGeminiDirect) {
        const geminiRes = await callGeminiChat({
          pageId,
          psid,
          query: combinedText,
          imageUrls: images,
          customerName: customerName || conv?.customer_name,
          gender,
          explicitMediaRequest,
        });
        aiAnswer = geminiRes.answer;
        geminiUserTurnText = geminiRes.userTurnText;
      } else if (config.difyApiKey) {
        const difyRes = await callDifyChat({
          pageId,
          psid,
          query: combinedText,
          conversationId: conv?.dify_conversation_id,
          imageUrls: images,
          customerName: customerName || conv?.customer_name,
          gender,
        });
        aiAnswer = difyRes.answer;
        difyConversationId = difyRes.conversation_id;
      } else {
        throw new Error('Missing GEMINI_API_KEY (and DIFY_API_KEY is not set)');
      }

      // Lưu/cập nhật thông tin hội thoại vào Supabase
      await supabase.from('conversations').upsert({
        page_id: pageId,
        psid,
        customer_name: customerName || conv?.customer_name,
        dify_conversation_id: difyConversationId,
        ai_enabled: true,
        updated_at: new Date().toISOString(),
      });

      // 6. INTERRUPT GUARD: Kiểm tra xem trong lúc AI đang tạo câu trả lời,
      //    khách có nhắn bồi thêm câu mới hoặc Sale có vừa nhắn tay không
      const latestVer = await redis.get(verKey);
      if (latestVer !== currentVer) {
        // Khách vừa nhắn bồi -> KHÔNG xóa buffer, KHÔNG lưu lịch sử nháp, KHÔNG gửi câu cũ;
        // Job mới của tin nhắn mới sẽ tự động gom cả cũ lẫn mới để trả lời 1 lần!
        return;
      }

      const { data: latestConv } = await supabase
        .from('conversations')
        .select('ai_enabled')
        .eq('page_id', pageId)
        .eq('psid', psid)
        .maybeSingle();

      if (latestConv && latestConv.ai_enabled === false) {
        await redis.del(bufKey, firstTsKey);
        return;
      }

      // Xóa đúng số phần tử đã xử lý khỏi buffer (an toàn tuyệt đối)
      await redis.ltrim(bufKey, rawItems.length, -1);
      const remaining = await redis.llen(bufKey);
      if (remaining === 0) await redis.del(firstTsKey);

      // 7. Kiểm tra SĐT Lớp 2 (khách viết bằng chữ hoặc gửi ảnh QR -> AI gắn thẻ ẩn)
      const { phone: aiPhone, cleanText } = extractAiHandoverPhone(aiAnswer);
      const rawBubbles = parseBubbles(cleanText);

      // Chốt chặn cứng chống gửi lặp ảnh/video:
      // - Mã ảnh/video nào đã gửi trước đó thì TUYỆT ĐỐI không gửi lại (trừ khi khách chủ động yêu cầu xem ảnh/video).
      // - Nếu khách không chủ động yêu cầu, tối đa chỉ cho phép 1 media duy nhất trong 1 lượt phản hồi.
      // - Dù khách có chủ động yêu cầu, không gửi trùng 2 lần cùng 1 mã trong cùng 1 lượt.
      const alreadySentSet = new Set(await getSentMediaCodes(pageId, psid));
      const sentInThisTurn = new Set<string>();
      const bubbles: BubbleItem[] = [];
      let mediaCountInTurn = 0;

      for (const item of rawBubbles) {
        if (item.type === 'text') {
          bubbles.push(item);
          continue;
        }
        const mediaCode = `${item.type.toUpperCase()}:${item.sku}`;
        if (sentInThisTurn.has(mediaCode)) {
          continue;
        }
        if (!explicitMediaRequest) {
          if (alreadySentSet.has(mediaCode)) {
            continue;
          }
          if (mediaCountInTurn >= 1) {
            continue;
          }
        }
        sentInThisTurn.add(mediaCode);
        alreadySentSet.add(mediaCode);
        mediaCountInTurn++;
        bubbles.push(item);
      }

      // Lưu trí nhớ hội thoại vào Redis (chỉ lưu đúng các bong bóng thực tế được phép gửi để AI không học thói quen lặp thẻ ảnh)
      if (useGeminiDirect) {
        const historyAnswer = formatBubblesForHistory(bubbles) || cleanText;
        await appendGeminiHistory(pageId, psid, geminiUserTurnText, historyAnswer);
      }

      // 8. Gửi lần lượt từng bong bóng chữ / hình ảnh / video với độ trễ tự nhiên
      for (let i = 0; i < bubbles.length; i++) {
        if (i > 0) {
          const prev = bubbles[i - 1];
          const delayMs =
            prev.type === 'text'
              ? Math.min(
                  Math.max(prev.content.length * runtimeCfg.charDelayMs, runtimeCfg.minBubbleDelayMs),
                  runtimeCfg.maxBubbleDelayMs
                )
              : prev.type === 'video'
              ? 1600
              : 1000;
          await sleep(delayMs);
        }

        const item = bubbles[i];
        if (item.type === 'text') {
          await sendTextMessage(pageId, psid, item.content);
        } else if (item.type === 'image') {
          await sendImageBySku(pageId, psid, item.sku);
          await markMediaCodeSent(pageId, psid, `IMAGE:${item.sku}`);
        } else {
          await sendVideoBySku(pageId, psid, item.sku);
          await markMediaCodeSent(pageId, psid, `VIDEO:${item.sku}`);
        }
      }

      // Nếu AI phát hiện SĐT bằng chữ/QR -> khóa AI & báo Sale luôn
      if (aiPhone) {
        await supabase
          .from('conversations')
          .update({
            ai_enabled: false,
            handover_reason: 'phone_detected',
            phone_number: aiPhone,
            updated_at: new Date().toISOString(),
          })
          .eq('page_id', pageId)
          .eq('psid', psid);

        const summary = useGeminiDirect
          ? await summarizeGeminiLead(pageId, psid, combinedText)
          : '';
        const isReorder = conv?.handover_reason === 'sale_re-enabled' || Boolean(conv?.phone_number);
        await notifySalesPhoneLead({
          pageId,
          psid,
          customerName: customerName || conv?.customer_name,
          phone: aiPhone,
          latestText: combinedText,
          summary,
          isReorder,
        });
      }
    },
    {
      connection: { url: config.redisUrl },
      concurrency: 10,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[Worker Failed] job=${job?.id}`, err);
  });

  return worker;
}
