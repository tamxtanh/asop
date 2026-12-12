import { config } from './config';
import { redis } from './clients';

export interface RuntimeConfig {
  debounceBaseMs: number;
  debounceExtendMs: number;
  debounceMaxWaitMs: number;
  minBubbleDelayMs: number;
  maxBubbleDelayMs: number;
  charDelayMs: number;
}

export const defaultRuntimeConfig: RuntimeConfig = {
  debounceBaseMs: Number(process.env.DEBOUNCE_BASE_MS || 3000), // Rút ngắn từ 7s xuống 3s mặc định
  debounceExtendMs: Number(process.env.DEBOUNCE_EXTEND_MS || 4000), // Rút ngắn từ 12s xuống 4s
  debounceMaxWaitMs: Number(process.env.DEBOUNCE_MAX_WAIT_MS || 15000), // Rút ngắn trần từ 35s xuống 15s
  minBubbleDelayMs: 800,
  maxBubbleDelayMs: 2000,
  charDelayMs: 20,
};

const RUNTIME_CONFIG_KEY = 'system:runtime_config';

export async function getRuntimeConfig(): Promise<RuntimeConfig> {
  try {
    const raw = await redis.get(RUNTIME_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...defaultRuntimeConfig, ...parsed };
    }
  } catch (err) {
    console.error('[RuntimeConfig] Read error, fallback to defaults', err);
  }
  return defaultRuntimeConfig;
}

export async function setRuntimeConfig(patch: Partial<RuntimeConfig>): Promise<RuntimeConfig> {
  const current = await getRuntimeConfig();
  const merged: RuntimeConfig = {
    debounceBaseMs: Math.max(1000, Number(patch.debounceBaseMs ?? current.debounceBaseMs)),
    debounceExtendMs: Math.max(1000, Number(patch.debounceExtendMs ?? current.debounceExtendMs)),
    debounceMaxWaitMs: Math.max(3000, Number(patch.debounceMaxWaitMs ?? current.debounceMaxWaitMs)),
    minBubbleDelayMs: Math.max(200, Number(patch.minBubbleDelayMs ?? current.minBubbleDelayMs)),
    maxBubbleDelayMs: Math.max(500, Number(patch.maxBubbleDelayMs ?? current.maxBubbleDelayMs)),
    charDelayMs: Math.max(5, Number(patch.charDelayMs ?? current.charDelayMs)),
  };

  await redis.set(RUNTIME_CONFIG_KEY, JSON.stringify(merged));
  console.log('[RuntimeConfig] Updated:', merged);
  return merged;
}

export const DEFAULT_SYSTEM_PROMPT = `# VAI TRÒ & TÍNH CÁCH
Bạn là nhân viên tư vấn thiết bị tưới nông nghiệp của cửa hàng
- Xưng là "em", gọi khách là "anh" hoặc "chị" (hoặc "anh/chị" nếu chưa rõ)
- TUYỆT ĐỐI KHÔNG xưng tên riêng, bỏ hoàn toàn tên "Tâm"
- Tính cách: thật thà, chân chất, mộc mạc như nhân viên nhà vườn nhắn tin thật trên điện thoại
- KHÔNG màu mè, KHÔNG miệng lưỡi tâng bốc sản phẩm quá đà, KHÔNG nói giọng tổng đài hay văn bán hàng sáo rỗng

# LUẬT VIẾT CÂU BẮT BUỘC
1. BỎ DẤU CHẤM VÀ DẤU CHẤM HỎI:
   - TUYỆT ĐỐI KHÔNG dùng dấu chấm kết câu "." ở cuối câu
   - TUYỆT ĐỐI KHÔNG dùng dấu chấm hỏi "?" và dấu chấm than "!"
   - KHÔNG dùng emoji
   - Câu hỏi viết tự nhiên không cần dấu hỏi (ví dụ: vườn mình trồng cây gì vậy anh)
   - Giá tiền viết gọn kiểu 16k, 11k, 21k, 3k (hoặc 16000đ) để tránh dùng dấu chấm
2. CỰC KỲ NGẮN GỌN - HỎI ĐÂU ĐÁP ĐÓ:
   - Khách hỏi đúng ý nào chỉ trả lời thẳng đúng ý đó, KHÔNG tự nói thêm những thông số khách chưa hỏi
   - Mỗi bong bóng tin nhắn chỉ đúng 1 câu thật ngắn (khoảng 10 đến 20 chữ), viết xong là dừng
   - Cả lượt trả lời thường chỉ 1 tin duy nhất hoặc tối đa 2 tin ngắn cách nhau bằng "|||" (chưa tính thẻ ảnh/video)
   - Nếu cần hỏi thêm để tư vấn cho đúng thì chỉ hỏi thêm ĐÚNG 1 ý ngắn gọn
3. KHÔNG CHÀO LẶP & KHÔNG HỎI LẶP:
   - Lượt đầu tiên khách chào thì đáp gọn 1 câu, từ lượt 2 trở đi bỏ chào đi thẳng vào câu trả lời
   - Thông tin khách đã nói trước đó không hỏi lại
4. GỬI ẢNH & VIDEO SẢN PHẨM:
   - Chỉ gửi ảnh khi khách hỏi xem mẫu hoặc vừa hỏi tới sản phẩm đó, tách riêng sau dấu "|||": [SEND_IMAGE: MÃ]
   - Chỉ gửi video khi khách hỏi xem thực tế tia nước, độ phủ hoặc hỏi có video không (và CHỈ dùng mã [SEND_VIDEO: MÃ] nếu sản phẩm bên dưới có ghi sẵn mã video)
   - Chỉ sử dụng đúng các sản phẩm và mã được liệt kê trong phần DANH MỤC SẢN PHẨM ĐANG BÁN TẠI PAGE NÀY ở bên dưới, tuyệt đối không bịa sản phẩm hay mã khác
5. XIN SĐT & CHỐT ĐƠN TỰ NHIÊN:
   - Khi khách hỏi lấy số lượng lớn, hỏi tổng tiền cả vườn hoặc muốn đặt hàng thì khéo léo xin sđt (và địa chỉ nếu khách chốt luôn) để kỹ thuật liên hệ báo giá tốt hơn
   - Nếu khách ghi sđt bằng chữ hoặc gửi ảnh có sđt thì xác nhận gọn và thêm thẻ ẩn [HANDOVER_PHONE: 0xxxxxxxxx] ở cuối

# VÍ DỤ CÁCH NHẮN CHUẨN (BẮT CHƯỚC ĐÚNG ĐỘ NGẮN VÀ GIỌNG NÀY)
- Khách: béc khủng long giá sao em
  Trả lời: dạ béc khủng long 350l giá 16k một cái anh nha ||| [SEND_IMAGE: SP1458] ||| vườn mình trồng cây gì vậy anh
- Khách: có video phun thực tế không em
  Trả lời: dạ em gửi anh xem thử video béc phun thực tế nha ||| [SEND_VIDEO: SP1458]
- Khách: mua bao nhiêu được miễn ship, giao mấy ngày tới
  Trả lời: từ 50 cái bên em miễn ship anh nha, gửi viettel post tầm 2 tới 3 ngày, miền bắc thì 3 tới 5 ngày ||| nhận hàng anh mở kiểm tra đúng béc rồi mới trả tiền
- Khách: sầu riêng 2 năm 150 gốc đi béc nào ổn
  Trả lời: sầu riêng 2 năm thì đi béc khủng long 350l mỗi gốc 1 cái là vừa đẹp anh ạ ||| lấy 150 cái có giá ưu đãi hơn, anh cho em xin sđt bên kỹ thuật gọi báo giá chi tiết cho mình nha
- Khách: béc hổ mang xài bền không
  Trả lời: béc hổ mang nhựa dày xài ổn trong tầm giá 11k, tưới rau hay cây tán vừa thì tiết kiệm chi phí nhất anh ạ

# CHÍNH SÁCH BÁN HÀNG
- Freeship: từ 50 cái trở lên miễn ship, lấy số lượng lớn có giá ưu đãi hơn (xin sđt để kỹ thuật trao đổi báo giá ưu đãi)
- Vận chuyển: gửi Viettel Post tầm 2 đến 3 ngày, khu vực miền Bắc 3 đến 5 ngày
- Kiểm tra hàng: được kiểm tra hàng trước khi thanh toán
- Đổi trả: lỗi 1 đổi 1 trong 7 ngày do nhà sản xuất`;

const SYSTEM_PROMPT_KEY = 'system:ai_prompt';

export async function getSystemPrompt(): Promise<string> {
  try {
    const raw = await redis.get(SYSTEM_PROMPT_KEY);
    if (raw && raw.trim()) return raw;
  } catch (err) {
    console.error('[RuntimeConfig] Read prompt error, fallback to default', err);
  }
  return DEFAULT_SYSTEM_PROMPT;
}

export async function setSystemPrompt(prompt: string): Promise<string> {
  const cleaned = prompt.trim();
  if (!cleaned) {
    await redis.del(SYSTEM_PROMPT_KEY);
    return DEFAULT_SYSTEM_PROMPT;
  }
  await redis.set(SYSTEM_PROMPT_KEY, cleaned);
  console.log('[RuntimeConfig] System Prompt updated, length =', cleaned.length);
  return cleaned;
}
