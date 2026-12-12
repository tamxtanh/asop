import { redis, supabase } from '../clients';
import { getSystemPrompt } from '../runtimeConfig';

export interface ProductRecord {
  sku: string;
  name: string;
  price: number;
  specs: string;
  image_url: string;
  video_url: string;
}

export interface PageRecord {
  page_id: string;
  page_name: string;
  botcake_page_token: string;
  product_skus: string[];
  extra_note: string;
}

const PRODUCT_META_HASH = 'catalog:product_meta';
const PAGE_META_HASH = 'catalog:page_meta';

const DEFAULT_PRODUCT_SPECS: Record<string, string> = {
  SP1658: 'Ren ngoài 21/27, phun xa 7-10m, lưu lượng 600-900l/h | Hợp tưới phủ rộng, cỏ, hoa màu, cà phê',
  SP1511: 'Ren ngoài 21, bán kính 3-4,5m, hạt mịn chống nghẹt | Hợp rau màu, cây ăn trái tán vừa, tiết kiệm chi phí',
  SP1458: 'Ren ngoài 21, bán kính 3,5-5m, lưu lượng 350l/h, rotor êm chống cát bẩn | Hợp sầu riêng, mít, bơ, cam bưởi',
  SP1331: 'Đầu dán ống PVC 27mm, tách ra 2 dây mềm 10mm vào 2 gốc hoặc 2 béc, thi công nhanh',
};

async function readJsonHash<T>(hashKey: string): Promise<Record<string, T>> {
  try {
    const raw = await redis.hgetall(hashKey);
    const out: Record<string, T> = {};
    for (const [k, v] of Object.entries(raw)) {
      try {
        out[k] = JSON.parse(v) as T;
      } catch {
        // ignore invalid entry
      }
    }
    return out;
  } catch {
    return {};
  }
}

export async function listProducts(): Promise<ProductRecord[]> {
  const [{ data: rows }, metaMap] = await Promise.all([
    supabase.from('products').select('*').order('sku', { ascending: true }),
    readJsonHash<{ specs?: string; video_url?: string }>(PRODUCT_META_HASH),
  ]);

  return (rows || []).map((row: Record<string, any>) => {
    const sku = String(row.sku || '').toUpperCase();
    const meta = metaMap[sku] || {};
    const specs = String(row.specs || meta.specs || DEFAULT_PRODUCT_SPECS[sku] || '').trim();
    const video_url = String(row.video_url || meta.video_url || '').trim();
    return {
      sku,
      name: String(row.name || ''),
      price: Number(row.price || 0),
      specs,
      image_url: String(row.image_url || '').trim(),
      video_url,
    };
  });
}

export async function getProductBySku(sku: string): Promise<ProductRecord | null> {
  const normSku = sku.trim().toUpperCase();
  const [{ data: row }, rawMeta] = await Promise.all([
    supabase.from('products').select('*').eq('sku', normSku).maybeSingle(),
    redis.hget(PRODUCT_META_HASH, normSku).catch(() => null),
  ]);

  if (!row) return null;
  let meta: { specs?: string; video_url?: string } = {};
  if (rawMeta) {
    try {
      meta = JSON.parse(rawMeta);
    } catch {
      meta = {};
    }
  }
  const r = row as Record<string, any>;
  return {
    sku: normSku,
    name: String(r.name || ''),
    price: Number(r.price || 0),
    specs: String(r.specs || meta.specs || DEFAULT_PRODUCT_SPECS[normSku] || '').trim(),
    image_url: String(r.image_url || '').trim(),
    video_url: String(r.video_url || meta.video_url || '').trim(),
  };
}

export async function upsertProduct(input: Partial<ProductRecord>): Promise<ProductRecord> {
  const sku = String(input.sku || '').trim().toUpperCase();
  if (!sku) throw new Error('Mã SKU không được để trống');

  const name = String(input.name || '').trim();
  const price = Math.max(0, Number(input.price || 0));
  const image_url = String(input.image_url || '').trim();
  const specs = String(input.specs || '').trim();
  const video_url = String(input.video_url || '').trim();

  // Thử lưu đầy đủ cả cột specs & video_url trên Supabase; nếu bảng chưa thêm 2 cột này thì tự fallback lưu core vào Supabase + meta vào Redis
  const fullAttempt = await supabase.from('products').upsert({
    sku,
    name,
    price,
    image_url,
    specs,
    video_url,
  });

  if (fullAttempt.error) {
    const coreAttempt = await supabase.from('products').upsert({
      sku,
      name,
      price,
      image_url,
    });
    if (coreAttempt.error) {
      throw new Error(`Supabase products upsert failed: ${coreAttempt.error.message}`);
    }
  }

  await redis.hset(PRODUCT_META_HASH, sku, JSON.stringify({ specs, video_url }));
  return { sku, name, price, specs, image_url, video_url };
}

export async function deleteProduct(sku: string): Promise<void> {
  const normSku = sku.trim().toUpperCase();
  await supabase.from('products').delete().eq('sku', normSku);
  await redis.hdel(PRODUCT_META_HASH, normSku);
}

export async function listPages(): Promise<PageRecord[]> {
  const [{ data: rows }, metaMap] = await Promise.all([
    supabase.from('pages').select('*').order('page_id', { ascending: true }),
    readJsonHash<{
      botcake_page_token?: string;
      product_skus?: string[];
      extra_note?: string;
    }>(PAGE_META_HASH),
  ]);

  return (rows || []).map((row: Record<string, any>) => {
    const pageId = String(row.page_id || '').trim();
    const meta = metaMap[pageId] || {};
    const dbSkus = Array.isArray(row.product_skus) ? row.product_skus : undefined;
    const product_skus = (dbSkus && dbSkus.length > 0 ? dbSkus : meta.product_skus || [])
      .map((s: any) => String(s).trim().toUpperCase())
      .filter(Boolean);

    return {
      page_id: pageId,
      page_name: String(row.page_name || `Page ${pageId}`).trim(),
      botcake_page_token: String(row.botcake_page_token || meta.botcake_page_token || '').trim(),
      product_skus,
      extra_note: String(row.extra_note || meta.extra_note || '').trim(),
    };
  });
}

export async function getPageConfig(pageId: string): Promise<PageRecord | null> {
  const cleanId = pageId.trim();
  const [{ data: row }, rawMeta] = await Promise.all([
    supabase.from('pages').select('*').eq('page_id', cleanId).maybeSingle(),
    redis.hget(PAGE_META_HASH, cleanId).catch(() => null),
  ]);

  let meta: {
    botcake_page_token?: string;
    product_skus?: string[];
    extra_note?: string;
  } = {};
  if (rawMeta) {
    try {
      meta = JSON.parse(rawMeta);
    } catch {
      meta = {};
    }
  }

  if (!row && !rawMeta) return null;
  const r = (row || {}) as Record<string, any>;
  const dbSkus = Array.isArray(r.product_skus) ? r.product_skus : undefined;
  const product_skus = (dbSkus && dbSkus.length > 0 ? dbSkus : meta.product_skus || [])
    .map((s: any) => String(s).trim().toUpperCase())
    .filter(Boolean);

  return {
    page_id: cleanId,
    page_name: String(r.page_name || `Page ${cleanId}`).trim(),
    botcake_page_token: String(r.botcake_page_token || meta.botcake_page_token || '').trim(),
    product_skus,
    extra_note: String(r.extra_note || meta.extra_note || '').trim(),
  };
}

export async function upsertPage(input: Partial<PageRecord>): Promise<PageRecord> {
  const page_id = String(input.page_id || '').trim();
  if (!page_id) throw new Error('Page ID không được để trống');

  const existing = await getPageConfig(page_id);
  const page_name = String(input.page_name ?? existing?.page_name ?? `Page ${page_id}`).trim();
  // Nếu không truyền token mới (hoặc để trống khi sửa page cũ), giữ lại token cũ tránh ghi đè mất
  const incomingToken = typeof input.botcake_page_token === 'string' ? input.botcake_page_token.trim() : '';
  const botcake_page_token = incomingToken || existing?.botcake_page_token || '';
  const product_skus = Array.isArray(input.product_skus)
    ? input.product_skus.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
    : existing?.product_skus || [];
  const extra_note = String(input.extra_note ?? existing?.extra_note ?? '').trim();

  const fullAttempt = await supabase.from('pages').upsert({
    page_id,
    page_name,
    botcake_page_token,
    product_skus,
    extra_note,
  });

  if (fullAttempt.error) {
    const coreAttempt = await supabase.from('pages').upsert({
      page_id,
      page_name,
    });
    if (coreAttempt.error) {
      throw new Error(`Supabase pages upsert failed: ${coreAttempt.error.message}`);
    }
  }

  await redis.hset(
    PAGE_META_HASH,
    page_id,
    JSON.stringify({ botcake_page_token, product_skus, extra_note })
  );
  // Xóa cache token Botcake cũ nếu vừa cập nhật token mới
  await redis.del(`botcake:token:${page_id}`);

  return { page_id, page_name, botcake_page_token, product_skus, extra_note };
}

export async function deletePage(pageId: string): Promise<void> {
  const cleanId = pageId.trim();
  await supabase.from('pages').delete().eq('page_id', cleanId);
  await redis.hdel(PAGE_META_HASH, cleanId);
  await redis.del(`botcake:token:${cleanId}`);
}

function formatPriceShort(price: number): string {
  if (price >= 1000 && price % 1000 === 0) {
    return `${price / 1000}k`;
  }
  return `${price}đ`;
}

export async function buildPageSystemPrompt(params: {
  pageId: string;
  customerName?: string;
  gender?: string;
}): Promise<string> {
  const [globalPrompt, pageCfg, allProducts] = await Promise.all([
    getSystemPrompt(),
    getPageConfig(params.pageId),
    listProducts(),
  ]);

  // Nếu Page có tick chọn sản phẩm riêng -> chỉ nạp đúng sản phẩm đó; ngược lại nạp toàn bộ kho
  const assignedSkus = pageCfg?.product_skus || [];
  const scopedProducts =
    assignedSkus.length > 0
      ? allProducts.filter((p) => assignedSkus.includes(p.sku))
      : allProducts;

  const productLines = scopedProducts.map((p, idx) => {
    const mediaTags: string[] = [];
    if (p.image_url) mediaTags.push(`Mã ảnh: [SEND_IMAGE: ${p.sku}]`);
    if (p.video_url) mediaTags.push(`Mã video: [SEND_VIDEO: ${p.sku}]`);
    const parts = [
      `${idx + 1}. ${p.name}`,
      `Giá: ${formatPriceShort(p.price)}/cái`,
      mediaTags.join(' | '),
      p.specs ? `Đặc điểm: ${p.specs}` : '',
    ].filter(Boolean);
    return parts.join(' | ');
  });

  const xungho = params.gender?.toUpperCase().includes('FEMALE')
    ? 'chị'
    : params.gender?.toUpperCase().includes('MALE')
    ? 'anh'
    : 'anh/chị';

  const sections = [
    globalPrompt.trim(),
    '',
    `# DANH MỤC SẢN PHẨM ĐANG BÁN TẠI PAGE ${pageCfg?.page_name || params.pageId}`,
    '(Chỉ trích đúng thông tin khách hỏi, không xả hết thông số cùng lúc)',
    productLines.length > 0
      ? productLines.join('\n')
      : '(Chưa cấu hình sản phẩm trong kho)',
  ];

  if (pageCfg?.extra_note) {
    sections.push('', `# GHI CHÚ RIÊNG CHO PAGE NÀY`, pageCfg.extra_note);
  }

  sections.push(
    '',
    '# NGỮ CẢNH KHÁCH HÀNG HIỆN TẠI',
    `- Cách gọi khách: "${xungho}" (luôn xưng là "em", không xưng tên riêng)`,
    params.customerName ? `- Tên Facebook khách: ${params.customerName}` : ''
  );

  return sections.filter((s) => s !== undefined && s !== '').join('\n');
}
