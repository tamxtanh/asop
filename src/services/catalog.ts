import { redis, supabase } from '../clients';
import { getSystemPrompt } from '../runtimeConfig';

export interface FlowVariant {
  label: string;        // VD: "300L/H (nắp đỏ)"
  kiotviet_sku: string; // VD: "SP1511" (chỉ hiển thị cho Sale / KiotViet, ẩn với khách)
  price?: number;       // Giá riêng nếu khác giá cơ bản
}

export interface ProductBundle {
  code: string;          // VD: "B1", "B2", "B3" -> tạo mã ảnh riêng [SEND_IMAGE: SP1511_B2] nếu có ảnh bộ
  name: string;          // VD: "Bộ gắn dây mềm LDPE 10mm"
  price: number;         // VD: 14200
  components: string;    // Mô tả tự nhiên cho khách: "Đầu béc + đuôi ren trong 21 socket + nối thẳng PE10"
  kiotviet_skus: string; // Mã nội bộ cho Sale lên đơn: "Đầu béc (SP1511/SP1512/SP1485) + SP1407 + SP0702"
  image_url?: string;    // Ảnh riêng của bộ lắp đặt (tùy chọn)
}

export interface ProductRecord {
  sku: string;
  name: string;
  price: number;
  flow_variants: FlowVariant[];
  bundles: ProductBundle[];
  technical_specs: string;
  highlights: string;
  suitable_for: string;
  specs: string; // Giữ tương thích ngược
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

interface StoredProductMeta {
  flow_variants?: FlowVariant[];
  bundles?: ProductBundle[];
  technical_specs?: string;
  highlights?: string;
  suitable_for?: string;
  specs?: string;
  video_url?: string;
}

const PRODUCT_META_HASH = 'catalog:product_meta';
const PAGE_META_HASH = 'catalog:page_meta';

const DEFAULT_PRODUCT_ENRICHMENT: Record<string, Partial<ProductRecord>> = {
  SP1658: {
    name: 'Béc tưới Cánh Đập Bướm Vàng 9703K',
    flow_variants: [{ label: '600 - 900L/H', kiotviet_sku: 'SP1658', price: 21000 }],
    bundles: [],
    technical_specs: 'Chân ren ngoài 21mm/27mm, bán kính phun 7m - 10m, lưu lượng 600 - 900L/H, áp suất 1.5 - 3.5 bar',
    highlights: 'Tia nước đập mạnh và phủ xa, độ đồng đều cao trên diện rộng',
    suitable_for: 'Tưới phủ diện tích rộng, cỏ, hoa màu, cà phê, cây ăn trái cần phun xa',
  },
  SP1511: {
    name: 'Béc tưới Hổ Mang ren ngoài 21mm',
    price: 11000,
    image_url: 'https://ffljsjxrjnzawiorcqix.supabase.co/storage/v1/object/public/product-images/SP1511_POSTER.jpg',
    flow_variants: [
      { label: '300L/H (nắp đỏ)', kiotviet_sku: 'SP1511', price: 11000 },
      { label: '400L/H (nắp xanh)', kiotviet_sku: 'SP1512', price: 11000 },
      { label: '570L/H (nắp đen)', kiotviet_sku: 'SP1485', price: 11000 },
    ],
    bundles: [
      {
        code: 'REN21',
        name: 'Bộ ren 21 kèm nối ống cứng PVC 21',
        price: 13700,
        components: 'Đầu béc Hổ Mang + nối ren trong 21-21mm dày',
        kiotviet_skus: 'Đầu béc (SP1511 300L / SP1512 400L / SP1485 570L) + SP0692 (Nối ren trong 21-21 dày)',
        image_url: 'https://ffljsjxrjnzawiorcqix.supabase.co/storage/v1/object/public/product-images/SP1511_REN21.jpg',
      },
      {
        code: 'PE10',
        name: 'Bộ gắn dây mềm LDPE 10mm',
        price: 14200,
        components: 'Đầu béc Hổ Mang + đuôi gắn béc ren trong 21 socket + nối thẳng 1 đầu trơn qua PE10',
        kiotviet_skus: 'Đầu béc (SP1511 300L / SP1512 400L / SP1485 570L) + SP1407 (Đuôi socket 21) + SP0702 (Nối thẳng PE10)',
        image_url: 'https://ffljsjxrjnzawiorcqix.supabase.co/storage/v1/object/public/product-images/SP1511_PE10.jpg',
      },
      {
        code: 'PE12',
        name: 'Bộ gắn dây mềm LDPE 12mm',
        price: 13000,
        components: 'Đầu béc Hổ Mang + đuôi ren 21mm ra ống PE 12mm',
        kiotviet_skus: 'Đầu béc (SP1511 300L / SP1512 400L / SP1485 570L) + SP1651 (Đuôi ren 21 ra PE 12mm)',
        image_url: 'https://ffljsjxrjnzawiorcqix.supabase.co/storage/v1/object/public/product-images/SP1511_PE12.jpg',
      },
    ],
    technical_specs: 'Chân ren ngoài 21mm, bán kính phun 4m - 6m (đường kính 8m - 12m), áp suất hoạt động 0.5 - 3.0 bar',
    highlights: 'Chỉnh góc phun từ 0 đến 360 độ (vặn khép về 0 độ là khóa tắt hẳn nước tại béc như một van khóa), bên trong có lưới lọc sẵn giúp hạn chế nghẹt béc',
    suitable_for: 'Rau màu, hoa màu, cây ăn trái tán vừa và lớn cần chỉnh góc hoặc khóa từng gốc, tối ưu chi phí',
  },
  SP1458: {
    name: 'Béc tưới Khủng Long xanh lá 350L/H',
    flow_variants: [{ label: '350L/H', kiotviet_sku: 'SP1458', price: 16000 }],
    bundles: [],
    technical_specs: 'Chân ren ngoài 21mm, bán kính phun 3,5m - 5m, lưu lượng 350L/H',
    highlights: 'Tưới đẫm nhanh, rotor quay êm, chống cát bẩn nghẹt béc rất tốt, nhựa dày bền',
    suitable_for: 'Cây ăn trái cần lượng nước đẫm như sầu riêng, mít, bơ, cam bưởi',
  },
  SP1331: {
    name: 'Chia 2 ống PVC 27 ra 2 dây 10mm',
    flow_variants: [{ label: 'PVC 27 ra 2x10mm', kiotviet_sku: 'SP1331', price: 3000 }],
    bundles: [],
    technical_specs: 'Đầu vào dán trực tiếp ống PVC 27mm, đầu ra chia 2 nhánh ống mềm 10mm',
    highlights: 'Tách nước từ ống cứng PVC 27 ra 2 dây 10mm vào 2 gốc hoặc 2 béc, thi công nhanh và tiết kiệm đầu nối',
    suitable_for: 'Đi đường ống nhánh tưới gốc sử dụng dây PE 10mm',
  },
};

export function formatPriceShort(price: number): string {
  if (price >= 1000 && price % 1000 === 0) {
    return `${price / 1000}k`;
  }
  if (price >= 1000 && price % 100 === 0) {
    return `${(price / 1000).toString().replace('.', ',')}k`;
  }
  return `${price}đ`;
}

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

function hydrateProduct(row: Record<string, any>, meta: StoredProductMeta = {}): ProductRecord {
  const sku = String(row.sku || '').trim().toUpperCase();
  const def = DEFAULT_PRODUCT_ENRICHMENT[sku] || {};

  const flow_variants: FlowVariant[] = Array.isArray(meta.flow_variants)
    ? meta.flow_variants
    : Array.isArray(row.flow_variants)
    ? row.flow_variants
    : def.flow_variants || [];

  const bundles: ProductBundle[] = Array.isArray(meta.bundles)
    ? meta.bundles
    : Array.isArray(row.bundles)
    ? row.bundles
    : def.bundles || [];

  const technical_specs = String(
    meta.technical_specs ?? row.technical_specs ?? def.technical_specs ?? ''
  ).trim();
  const highlights = String(
    meta.highlights ?? row.highlights ?? def.highlights ?? ''
  ).trim();
  const suitable_for = String(
    meta.suitable_for ?? row.suitable_for ?? def.suitable_for ?? ''
  ).trim();
  const legacySpecs = String(meta.specs ?? row.specs ?? '').trim();
  const specs =
    legacySpecs ||
    [technical_specs, highlights, suitable_for].filter(Boolean).join(' | ');

  // Nếu tên trong DB vẫn là tên in hoa dài kiểu KiotViet (VD: ĐẦU BÉC TƯỚI HỔ MANG... HM300A) và chưa sửa tay, ưu tiên tên dòng sản phẩm chung gọn đẹp
  const rawDbName = String(row.name || '').trim();
  const name =
    sku === 'SP1511' && rawDbName.includes('300L/H') && def.name
      ? def.name
      : rawDbName || def.name || sku;

  return {
    sku,
    name,
    price: Number(row.price ?? def.price ?? 0),
    flow_variants,
    bundles,
    technical_specs,
    highlights,
    suitable_for,
    specs,
    image_url: String(row.image_url || '').trim(),
    video_url: String(meta.video_url ?? row.video_url ?? '').trim(),
  };
}

export async function listProducts(): Promise<ProductRecord[]> {
  const [{ data: rows }, metaMap] = await Promise.all([
    supabase.from('products').select('*').order('sku', { ascending: true }),
    readJsonHash<StoredProductMeta>(PRODUCT_META_HASH),
  ]);

  return (rows || []).map((row: Record<string, any>) => {
    const sku = String(row.sku || '').trim().toUpperCase();
    return hydrateProduct(row, metaMap[sku] || {});
  });
}

export async function getProductBySku(sku: string): Promise<ProductRecord | null> {
  const normSku = sku.trim().toUpperCase();
  const [{ data: row }, rawMeta] = await Promise.all([
    supabase.from('products').select('*').eq('sku', normSku).maybeSingle(),
    redis.hget(PRODUCT_META_HASH, normSku).catch(() => null),
  ]);

  if (!row) return null;
  let meta: StoredProductMeta = {};
  if (rawMeta) {
    try {
      meta = JSON.parse(rawMeta);
    } catch {
      meta = {};
    }
  }
  return hydrateProduct(row as Record<string, any>, meta);
}

/**
 * Hỗ trợ giải mã cả mã ảnh sản phẩm chính (VD: SP1511) lẫn mã ảnh riêng của từng bộ phụ kiện (VD: SP1511_PE10)
 */
export async function resolveImageUrlByCode(code: string): Promise<string | null> {
  const clean = code.trim().toUpperCase();
  const direct = await getProductBySku(clean);
  if (direct?.image_url) return direct.image_url;

  const sepIdx = clean.indexOf('_');
  if (sepIdx > 0) {
    const baseSku = clean.slice(0, sepIdx);
    const bundleCode = clean.slice(sepIdx + 1);
    const parent = await getProductBySku(baseSku);
    if (parent) {
      const bundle = parent.bundles.find(
        (b) => b.code.trim().toUpperCase() === bundleCode
      );
      if (bundle?.image_url) return bundle.image_url;
      if (parent.image_url) return parent.image_url;
    }
  }
  return null;
}

export async function upsertProduct(input: Partial<ProductRecord>): Promise<ProductRecord> {
  const sku = String(input.sku || '').trim().toUpperCase();
  if (!sku) throw new Error('Mã SKU không được để trống');

  const name = String(input.name || '').trim();
  const price = Math.max(0, Number(input.price || 0));
  const image_url = String(input.image_url || '').trim();
  const video_url = String(input.video_url || '').trim();

  const flow_variants: FlowVariant[] = Array.isArray(input.flow_variants)
    ? input.flow_variants
        .map((v) => ({
          label: String(v?.label || '').trim(),
          kiotviet_sku: String(v?.kiotviet_sku || '').trim().toUpperCase(),
          ...(v?.price !== undefined && v?.price !== null && Number(v.price) > 0
            ? { price: Number(v.price) }
            : {}),
        }))
        .filter((v) => v.label)
    : [];

  const bundles: ProductBundle[] = Array.isArray(input.bundles)
    ? input.bundles
        .map((b, idx) => ({
          code: String(b?.code || `B${idx + 1}`)
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, ''),
          name: String(b?.name || '').trim(),
          price: Math.max(0, Number(b?.price || 0)),
          components: String(b?.components || '').trim(),
          kiotviet_skus: String(b?.kiotviet_skus || '').trim(),
          ...(b?.image_url ? { image_url: String(b.image_url).trim() } : {}),
        }))
        .filter((b) => b.name && b.price > 0)
    : [];

  const technical_specs = String(input.technical_specs || '').trim();
  const highlights = String(input.highlights || '').trim();
  const suitable_for = String(input.suitable_for || '').trim();
  const specs =
    String(input.specs || '').trim() ||
    [technical_specs, highlights, suitable_for].filter(Boolean).join(' | ');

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

  const metaToSave: StoredProductMeta = {
    flow_variants,
    bundles,
    technical_specs,
    highlights,
    suitable_for,
    specs,
    video_url,
  };
  await redis.hset(PRODUCT_META_HASH, sku, JSON.stringify(metaToSave));

  return {
    sku,
    name,
    price,
    flow_variants,
    bundles,
    technical_specs,
    highlights,
    suitable_for,
    specs,
    image_url,
    video_url,
  };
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
  const incomingToken =
    typeof input.botcake_page_token === 'string' ? input.botcake_page_token.trim() : '';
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
  await redis.del(`botcake:token:${page_id}`);

  return { page_id, page_name, botcake_page_token, product_skus, extra_note };
}

export async function deletePage(pageId: string): Promise<void> {
  const cleanId = pageId.trim();
  await supabase.from('pages').delete().eq('page_id', cleanId);
  await redis.hdel(PAGE_META_HASH, cleanId);
  await redis.del(`botcake:token:${cleanId}`);
}

/**
 * Định dạng thông tin 1 sản phẩm cho AI tư vấn KHÁCH HÀNG:
 * Tuyệt đối ẩn toàn bộ mã KiotViet nội bộ (SP1512, SP1485, SP0692...), chỉ cấp thẻ media ẩn [SEND_IMAGE] / [SEND_VIDEO].
 */
export function formatProductForCustomerPrompt(p: ProductRecord, index: number): string {
  const lines: string[] = [];
  const mediaTags: string[] = [];
  if (p.image_url) mediaTags.push(`Thẻ gửi ảnh: [SEND_IMAGE: ${p.sku}]`);
  if (p.video_url) mediaTags.push(`Thẻ gửi video: [SEND_VIDEO: ${p.sku}]`);

  lines.push(
    `${index + 1}. ${p.name} — Giá lẻ: ${formatPriceShort(p.price)}/cái${
      mediaTags.length > 0 ? ` (${mediaTags.join(' | ')})` : ''
    }`
  );

  if (p.flow_variants.length > 0) {
    const flows = p.flow_variants
      .map((v) =>
        v.price && v.price !== p.price
          ? `${v.label} (${formatPriceShort(v.price)})`
          : v.label
      )
      .join(', ');
    lines.push(`   - Các mức lưu lượng: ${flows}`);
  }

  if (p.technical_specs) {
    lines.push(`   - Thông số: ${p.technical_specs}`);
  }
  if (p.highlights) {
    lines.push(`   - Đặc điểm nổi bật: ${p.highlights}`);
  }
  if (p.suitable_for) {
    lines.push(`   - Phù hợp: ${p.suitable_for}`);
  }

  if (p.bundles.length > 0) {
    lines.push(`   - Các bộ lắp đặt trọn gói (báo giá bộ tương ứng khi khách dùng ống đó):`);
    for (const b of p.bundles) {
      const bundleImgTag = b.image_url ? ` | Thẻ gửi ảnh bộ này: [SEND_IMAGE: ${p.sku}_${b.code}]` : '';
      lines.push(
        `     + ${b.name}: ${formatPriceShort(b.price)}/bộ (Gồm: ${b.components})${bundleImgTag}`
      );
    }
  }

  return lines.join('\n');
}

/**
 * Định dạng bảng tra cứu Mã KiotViet nội bộ CHỈ DÀNH CHO SALE khi tóm tắt đơn gửi Telegram.
 */
export async function buildSaleCatalogReference(pageId: string): Promise<string> {
  const [pageCfg, allProducts] = await Promise.all([
    getPageConfig(pageId),
    listProducts(),
  ]);
  const assignedSkus = pageCfg?.product_skus || [];
  const scopedProducts =
    assignedSkus.length > 0
      ? allProducts.filter((p) => assignedSkus.includes(p.sku))
      : allProducts;

  return scopedProducts
    .map((p) => {
      const parts: string[] = [`- ${p.name}:`];
      if (p.flow_variants.length > 0) {
        parts.push(
          `  + Mã theo lưu lượng: ${p.flow_variants
            .map((v) => `${v.label} -> ${v.kiotviet_sku || p.sku}`)
            .join('; ')}`
        );
      } else {
        parts.push(`  + Mã KiotViet: ${p.sku}`);
      }
      for (const b of p.bundles) {
        parts.push(`  + ${b.name} (${formatPriceShort(b.price)}): ${b.kiotviet_skus}`);
      }
      return parts.join('\n');
    })
    .join('\n');
}

export async function buildPageSystemPrompt(params: {
  pageId: string;
  customerName?: string;
  gender?: string;
  sentMediaCodes?: string[];
  explicitMediaRequest?: boolean;
}): Promise<string> {
  const [globalPrompt, pageCfg, allProducts] = await Promise.all([
    getSystemPrompt(),
    getPageConfig(params.pageId),
    listProducts(),
  ]);

  const assignedSkus = pageCfg?.product_skus || [];
  const scopedProducts =
    assignedSkus.length > 0
      ? allProducts.filter((p) => assignedSkus.includes(p.sku))
      : allProducts;

  const productBlocks = scopedProducts.map((p, idx) =>
    formatProductForCustomerPrompt(p, idx)
  );

  const xungho = params.gender?.toUpperCase().includes('FEMALE')
    ? 'chị'
    : params.gender?.toUpperCase().includes('MALE')
    ? 'anh'
    : 'anh/chị';

  const sections = [
    globalPrompt.trim(),
    '',
    `# DANH MỤC SẢN PHẨM ĐANG BÁN TẠI PAGE ${pageCfg?.page_name || params.pageId}`,
    '(Chỉ lấy đúng ý khách hỏi để đáp gọn 1 câu, KHÔNG xả thông số chưa hỏi, TUYỆT ĐỐI KHÔNG đọc mã SP... ra chữ cho khách)',
    productBlocks.length > 0
      ? productBlocks.join('\n\n')
      : '(Chưa cấu hình sản phẩm trong kho)',
  ];

  if (pageCfg?.extra_note) {
    sections.push('', `# GHI CHÚ RIÊNG CHO PAGE NÀY`, pageCfg.extra_note);
  }

  const sentList = params.sentMediaCodes || [];
  let mediaContextLine = '';
  if (params.explicitMediaRequest) {
    mediaContextLine =
      '- Trạng thái media lượt này: Khách ĐANG chủ động yêu cầu xem ảnh/video -> gắn đúng thẻ [SEND_IMAGE: ...] và/hoặc [SEND_VIDEO: ...] khớp với thứ khách hỏi (khách xin ảnh thì gắn ảnh, xin video thì gắn video, xin cả hai thì gắn cả hai, mỗi loại tối đa 1 thẻ đúng mã)';
  } else if (sentList.length > 0) {
    mediaContextLine = `- Ảnh/video ĐÃ GỬI cho khách này trước đó: ${sentList.join(
      ', '
    )} -> Khách KHÔNG xin xem lại ảnh ở tin này, TUYỆT ĐỐI KHÔNG chèn lại các mã đã gửi trên và KHÔNG tự gửi thêm ảnh nếu khách chỉ hỏi chữ/giá/ship`;
  } else {
    mediaContextLine =
      '- Trạng thái media: Chưa gửi ảnh nào. Chỉ gửi tối đa 1 ảnh nếu thật sự cần minh họa mẫu béc/bộ nối mà khách đang hỏi trực tiếp; nếu khách chỉ chào hoặc hỏi giá/ship/độ bền đơn thuần thì KHÔNG gửi ảnh';
  }

  sections.push(
    '',
    '# NGỮ CẢNH KHÁCH HÀNG HIỆN TẠI',
    `- Cách gọi khách: "${xungho}" (luôn xưng là "em", không xưng tên riêng)`,
    params.customerName ? `- Tên Facebook khách: ${params.customerName}` : '',
    mediaContextLine
  );

  return sections.filter((s) => s !== undefined && s !== '').join('\n');
}
