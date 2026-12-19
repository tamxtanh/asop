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

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

export function dedupConsecutiveTexts(rawTexts: string[]): string[] {
  const cleaned = rawTexts.map((t) => (t || '').trim()).filter(Boolean);
  return cleaned.filter(
    (t, idx) => idx === 0 || t.toLowerCase() !== cleaned[idx - 1].toLowerCase()
  );
}

export function startDebounceWorker() {
  const worker = new Worker<DebounceJobData>(
    DEBOUNCE_QUEUE_NAME,
    async (job) => {
      const { pageId, psid, customerName, gender, extended, expectedVer } = job.data;
      const baseKey = `chat:${pageId}:${psid}`;
      const bufKey = `${baseKey}:buf`;
      const verKey = `${baseKey}:ver`;
      const firstTsKey = `${baseKey}:first_ts`;
      const lockKey = `${baseKey}:lock`;

      // 0. Hủy ngay mọi Job thuộc lượt cũ nếu khách đã nhắn thêm tin mới
      if (expectedVer !== undefined) {
        const latestVerNow = Number((await redis.get(verKey)) || 0);
        if (latestVerNow !== expectedVer) {
          return;
        }
      }

      // 0.5. KHÓA TUẦN TỰ THEO TỪNG KHÁCH: Tuyệt đối không cho 2 luồng AI chạy song song trên cùng 1 khách
      const lockToken = `${job.id || Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const lockAcquired = await redis.set(lockKey, lockToken, 'PX', 35000, 'NX');
      if (!lockAcquired) {
        const latestVerNow = Number((await redis.get(verKey)) || 0);
        if (expectedVer === undefined || latestVerNow === expectedVer) {
          const retrySeq = await redis.incr(`${baseKey}:retry_seq`);
          const retryJobId = `debounce-${pageId}-${psid}-v${latestVerNow}-wait${retrySeq}`;
          await redis.set(`${baseKey}:last_job_id`, retryJobId, 'EX', 120);
          await debounceQueue.add(
            'flush',
            {
              pageId,
              psid,
              customerName,
              gender,
              extended,
              expectedVer: latestVerNow || expectedVer,
            },
            { jobId: retryJobId, delay: 1500 }
          );
        }
        return;
      }

      try {
        // Kiểm tra lại version ngay sau khi giành được khóa
        const currentVer = await redis.get(verKey);
        const currentVerNum = Number(currentVer || 0);
        if (expectedVer !== undefined && currentVerNum !== expectedVer) {
          return;
        }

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
        const rawItems = await redis.lrange(bufKey, 0, -1);
        if (rawItems.length === 0) return;

        // Nếu có tin mới nhảy vào đúng lúc đang query Supabase ở bước 1 -> nhường cho job version mới gom đủ tin
        if ((await redis.get(verKey)) !== currentVer) {
          return;
        }

        const messages: BufferedMessage[] = rawItems.map((s) => JSON.parse(s));
        const texts = dedupConsecutiveTexts(messages.map((m) => m.text));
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
            { pageId, psid, customerName, gender, extended: true, expectedVer: currentVerNum },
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

      // Kiểm tra lại verKey một lần nữa sát thời điểm cắt buffer (khép kín khoảng trễ khi query Supabase)
      if ((await redis.get(verKey)) !== currentVer) {
        return;
      }

      // Lưu/cập nhật thông tin hội thoại vào Supabase (chỉ ghi sau khi chắc chắn Sale chưa tắt AI)
      await supabase.from('conversations').upsert({
        page_id: pageId,
        psid,
        customer_name: customerName || conv?.customer_name,
        dify_conversation_id: difyConversationId,
        ai_enabled: true,
        updated_at: new Date().toISOString(),
      });

      // Xóa đúng số phần tử đã xử lý khỏi buffer (an toàn tuyệt đối)
      await redis.ltrim(bufKey, rawItems.length, -1);
      const remaining = await redis.llen(bufKey);
      if (remaining === 0) {
        await redis.del(firstTsKey);
      } else {
        await redis.set(firstTsKey, String(Date.now()), 'EX', 120);
      }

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

      // 8. Gửi lần lượt từng bong bóng chữ / hình ảnh / video với độ trễ tự nhiên.
      // Nếu đang nghỉ giữa các bong bóng mà khách nhắn bồi câu mới (hoặc Sale nhảy vào), PHANH LẠI NGAY!
      // Chỉ lưu vào trí nhớ Gemini đúng những bong bóng thực tế đã gửi tới tay khách.
      const deliveredBubbles: BubbleItem[] = [];
      try {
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

            // Phanh khẩn cấp: khách vừa gõ thêm tin mới hoặc Sale vừa nhắn tay -> dừng gửi các bong bóng còn lại
            if ((await redis.get(verKey)) !== currentVer) {
              break;
            }
          }

          const item = bubbles[i];
          if (item.type === 'text') {
            await sendTextMessage(pageId, psid, item.content);
            deliveredBubbles.push(item);
          } else if (item.type === 'image') {
            await sendImageBySku(pageId, psid, item.sku);
            await markMediaCodeSent(pageId, psid, `IMAGE:${item.sku}`);
            deliveredBubbles.push(item);
          } else {
            await sendVideoBySku(pageId, psid, item.sku);
            await markMediaCodeSent(pageId, psid, `VIDEO:${item.sku}`);
            deliveredBubbles.push(item);
          }
        }
      } finally {
        if (useGeminiDirect && deliveredBubbles.length > 0) {
          const historyAnswer = formatBubblesForHistory(deliveredBubbles);
          if (historyAnswer) {
            await appendGeminiHistory(pageId, psid, geminiUserTurnText, historyAnswer);
          }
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
      } finally {
        await redis.eval(RELEASE_LOCK_LUA, 1, lockKey, lockToken).catch(() => {});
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
