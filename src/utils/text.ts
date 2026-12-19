const VN_PHONE_REGEX = /(?<!\d)(?:\+?84|0)(?:3|5|7|8|9)(?:[\s.\-]*\d){7,9}(?!\d)/g;

export function extractPhoneNumber(text: string): string | null {
  const matches = text.match(VN_PHONE_REGEX);
  if (!matches || matches.length === 0) return null;
  const cleaned = matches[0].replace(/[\s.\-]/g, '');
  if (cleaned.startsWith('+84')) return '0' + cleaned.slice(3);
  if (cleaned.startsWith('84')) return '0' + cleaned.slice(2);
  return cleaned;
}

export function extractAiHandoverPhone(aiText: string): {
  phone: string | null;
  cleanText: string;
} {
  const match = aiText.match(/\[HANDOVER_PHONE:\s*([0-9+\s.-]+)\]/i);
  const cleanText = aiText.replace(/\[HANDOVER_PHONE:[^\]]*\]/gi, '').trim();
  const phone = match ? extractPhoneNumber(match[1]) : null;
  return { phone, cleanText };
}

// Kiểm tra xem tin nhắn gom được có phải mới là câu mào đầu chưa đủ ý không
const INCOMPLETE_OPENERS = [
  /^(shop|ad|em|bạn|anh|chị)?\s*(ơi|oi|ạ|a|nhé|nha)?[.!?]*$/i,
  /^(alo|hello|hi|chào|chao)(\s+(shop|em|bạn|ad))?[.!?]*$/i,
  /^(cho\s+(anh|chị|mình|em)\s+hỏi|tư\s+vấn(\s+giúp)?|hỏi\s+chút)[.!?]*$/i,
];

export function isLikelyIncomplete(texts: string[], imageUrls: string[]): boolean {
  const joined = texts.join(' ').trim();
  // Khách mới gửi mỗi ảnh mà chưa nhắn câu hỏi nào -> chờ thêm ít giây xem có gõ tiếp không
  if (!joined && imageUrls.length > 0) return true;
  if (!joined) return true;
  if (joined.length <= 18 && INCOMPLETE_OPENERS.some((rx) => rx.test(joined))) {
    return true;
  }
  return false;
}

export type BubbleItem =
  | { type: 'text'; content: string }
  | { type: 'image'; sku: string }
  | { type: 'video'; sku: string };

// Nhận diện khi khách CHỦ ĐỘNG yêu cầu xem ảnh / hình / mẫu / video.
// Lưu ý: Tuyệt đối KHÔNG bắt chữ "anh" không dấu (đại từ xưng hô) và loại trừ "địa hình", "tình hình", "mô hình", "ảnh hưởng".
const EXPLICIT_MEDIA_PATTERNS: RegExp[] = [
  /(?<![\p{L}\p{N}])ảnh(?!\s*hưởng)(?![\p{L}\p{N}])/iu,
  /(?<!(?:địa|dia|tình|tinh|mô|mo|màn|man|đội|doi)\s)(?<![\p{L}\p{N}])(?:hình|hinh)(?![\p{L}\p{N}])/iu,
  /(?<![\p{L}\p{N}])(?:video|clip)(?![\p{L}\p{N}])/iu,
  /quay\s+(?:thử|thu|thực\s*tế|thuc\s*te)/iu,
  /(?:xem|coi)\s+(?:thử\s+|thu\s+|lại\s+|lai\s+)?(?:mẫu|mau|béc|bec|bộ|bo|hàng|hang|ảnh|hình|hinh|video|clip|thực\s*tế|thuc\s*te|tia\s*nước|tia\s*nuoc)(?![\p{L}\p{N}])/iu,
  /cho\s+(?:anh|chị|chi|em|mình|minh|tôi|toi)\s+(?:xem|coi)(?:\s+(?:với|voi|nha|nhé|nhe|thử|thu|lại|lai|chút|chut|tí|ti))?(?:$|[^\p{L}\p{N}])/iu,
  /(?:gửi|gui|chụp|chup)\s+(?:cho\s+(?:anh|chị|chi|em|mình|minh|tôi|toi)\s+)?(?:xem\s+|coi\s+)?(?:lại\s+|lai\s+|thêm\s+|them\s+)?(?:ảnh|hình|hinh|mẫu|mau|video|clip)(?![\p{L}\p{N}])/iu,
  /nhìn\s+(?:như\s+)?(?:thế\s*nào|the\s*nao|sao|ra\s*sao)/iu,
];

export function isExplicitMediaRequest(text: string): boolean {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return false;
  return EXPLICIT_MEDIA_PATTERNS.some((rx) => rx.test(normalized));
}

export function formatBubblesForHistory(bubbles: BubbleItem[]): string {
  return bubbles
    .map((b) => {
      if (b.type === 'text') return b.content;
      if (b.type === 'image') return `[SEND_IMAGE: ${b.sku}]`;
      return `[SEND_VIDEO: ${b.sku}]`;
    })
    .filter(Boolean)
    .join(' ||| ');
}

function cleanNaturalText(text: string): string {
  const trimmed = text.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed)) return trimmed;
  // Loại bỏ dấu chấm, chấm hỏi, chấm than dư ở cuối câu cho tự nhiên, giữ nguyên số tiền/thông số bên trong
  return trimmed.replace(/\s*[.?!]+$/g, '').trim();
}

export function parseBubbles(rawAnswer: string): BubbleItem[] {
  const parts = rawAnswer
    .split('|||')
    .map((p) => p.trim())
    .filter(Boolean);

  const items: BubbleItem[] = [];
  const mediaTagRegex = /\[(SEND_IMAGE|SEND_VIDEO):\s*([A-Z0-9_-]+)\]/gi;

  for (const part of parts) {
    const mediaMatches = Array.from(part.matchAll(mediaTagRegex));
    if (mediaMatches.length === 0) {
      const cleaned = cleanNaturalText(part);
      if (cleaned) items.push({ type: 'text', content: cleaned });
      continue;
    }

    // Nếu LLM lỡ để lẫn chữ và thẻ ảnh/video trong cùng 1 đoạn -> tách chữ ra trước rồi gửi media theo đúng thứ tự
    const textOnly = cleanNaturalText(part.replace(mediaTagRegex, ''));
    if (textOnly) items.push({ type: 'text', content: textOnly });

    for (const m of mediaMatches) {
      const kind = m[1].toUpperCase();
      const sku = m[2].toUpperCase();
      if (kind === 'SEND_VIDEO') {
        items.push({ type: 'video', sku });
      } else {
        items.push({ type: 'image', sku });
      }
    }
  }
  return items;
}
