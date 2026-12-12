export function renderAdminDashboard(): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ASOP AI Sales System - Trung Tâm Quản Trị Đa Fanpage</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  <style>
    body { background-color: #0f172a; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 18px; height: 18px; border-radius: 50%; background: #38bdf8; cursor: pointer; }
    .slider::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: #38bdf8; cursor: pointer; }
    .tab-btn.active { background: linear-gradient(135deg, #06b6d4, #2563eb); color: #ffffff; border-color: transparent; box-shadow: 0 6px 20px rgba(6,182,212,0.25); }
  </style>
</head>
<body class="p-4 md:p-8 max-w-7xl mx-auto">
  <!-- Hidden global file input for direct uploads -->
  <input type="file" id="globalMediaPicker" class="hidden">

  <!-- Header -->
  <header class="flex flex-col md:flex-row md:items-center justify-between pb-5 mb-6 border-b border-slate-800 gap-4">
    <div>
      <div class="flex items-center gap-3">
        <span class="text-3xl">🚀</span>
        <h1 class="text-2xl md:text-3xl font-bold bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
          ASOP AI Sales — Quản Trị Đa Fanpage & Kho Sản Phẩm
        </h1>
      </div>
      <p class="text-slate-400 text-xs md:text-sm mt-1">Kiến trúc 3 tầng: Luật chung + Kho Sản Phẩm chuẩn hóa (ẩn mã với khách, hiện mã KiotViet cho Sale) + Đa Fanpage</p>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <span id="headerAiBadge" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-emerald-950/80 text-emerald-400 border border-emerald-800">
        <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
        <span>AI: ...</span>
      </span>
      <span id="headerTransportBadge" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-cyan-950/80 text-cyan-300 border border-cyan-800">
        Kênh: ...
      </span>
      <button onclick="loadAll()" class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs transition flex items-center gap-1.5 border border-slate-700">
        <i class="fa-solid fa-rotate"></i> Làm mới
      </button>
    </div>
  </header>

  <!-- Navigation Tabs -->
  <nav class="flex flex-wrap gap-2 mb-7">
    <button id="tab-btn-pages" onclick="switchTab('pages')" class="tab-btn active px-4 py-2.5 rounded-xl text-xs md:text-sm font-semibold bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800 transition flex items-center gap-2">
      <i class="fa-solid fa-store"></i> Quản lý Fanpage (10+ Page)
    </button>
    <button id="tab-btn-products" onclick="switchTab('products')" class="tab-btn px-4 py-2.5 rounded-xl text-xs md:text-sm font-semibold bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800 transition flex items-center gap-2">
      <i class="fa-solid fa-box-open"></i> Kho Sản Phẩm (Ảnh, Video & Bộ KiotViet)
    </button>
    <button id="tab-btn-prompt" onclick="switchTab('prompt')" class="tab-btn px-4 py-2.5 rounded-xl text-xs md:text-sm font-semibold bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800 transition flex items-center gap-2">
      <i class="fa-solid fa-wand-magic-sparkles"></i> Luật Giao Tiếp Chung
    </button>
    <button id="tab-btn-runtime" onclick="switchTab('runtime')" class="tab-btn px-4 py-2.5 rounded-xl text-xs md:text-sm font-semibold bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800 transition flex items-center gap-2">
      <i class="fa-solid fa-sliders"></i> Tốc Độ & Hội Thoại
    </button>
  </nav>

  <!-- ==================== TAB 1: FANPAGES ==================== -->
  <section id="tab-pages" class="space-y-6">
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <!-- Page Form -->
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
          <h2 id="pageFormTitle" class="text-base font-bold text-white flex items-center gap-2">
            <i class="fa-solid fa-plus-circle text-cyan-400"></i> Thêm / Sửa Fanpage
          </h2>
          <button type="button" onclick="resetPageForm()" class="text-[11px] text-slate-400 hover:text-white">Tạo mới</button>
        </div>

        <form onsubmit="savePage(event)" class="space-y-3.5 text-xs">
          <div>
            <label class="block text-slate-300 font-semibold mb-1">Page ID (Facebook)</label>
            <input id="pageIdInput" required placeholder="VD: 110283804756679" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono focus:outline-none focus:border-cyan-500">
          </div>
          <div>
            <label class="block text-slate-300 font-semibold mb-1">Tên Fanpage</label>
            <input id="pageNameInput" required placeholder="VD: GIẢI PHÁP NHANH" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-cyan-500">
          </div>
          <div>
            <label class="block text-slate-300 font-semibold mb-1">Botcake Page Token</label>
            <input id="pageTokenInput" placeholder="Dán token riêng của Page (để trống nếu giữ nguyên)" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono focus:outline-none focus:border-cyan-500">
            <p class="text-[11px] text-slate-500 mt-1">Lấy ở Botcake: Cấu hình → Tích hợp. Nếu để trống khi sửa sẽ giữ token cũ.</p>
          </div>
          <div>
            <label class="block text-slate-300 font-semibold mb-1.5">Dòng sản phẩm bán riêng trên Page này</label>
            <div id="pageProductCheckboxes" class="space-y-1.5 max-h-48 overflow-y-auto p-2.5 rounded-lg bg-slate-950 border border-slate-800">
              <p class="text-slate-500">Đang tải kho sản phẩm...</p>
            </div>
            <p class="text-[11px] text-slate-500 mt-1">Không tick ô nào = AI tư vấn toàn bộ kho. Tick 1 hoặc vài dòng = Page chỉ bán đúng các dòng đó.</p>
          </div>
          <div>
            <label class="block text-slate-300 font-semibold mb-1">Ghi chú riêng cho Page (tùy chọn)</label>
            <textarea id="pageNoteInput" rows="2" placeholder="VD: Page này chuyên chạy ads vườn sầu riêng miền Tây" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"></textarea>
          </div>

          <button type="submit" class="w-full py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold rounded-xl shadow-lg shadow-cyan-500/20 transition flex items-center justify-center gap-2">
            <i class="fa-solid fa-floppy-disk"></i> Lưu Cấu Hình Fanpage
          </button>
        </form>
      </div>

      <!-- Page List -->
      <div class="lg:col-span-2 space-y-4">
        <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
            <h2 class="text-base font-bold text-white flex items-center gap-2">
              <i class="fa-brands fa-facebook text-blue-400"></i> Danh sách Fanpage đang kết nối
            </h2>
            <span id="pageCountBadge" class="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-cyan-400 font-mono">0 Page</span>
          </div>
          <div id="pagesList" class="space-y-3">
            <p class="text-xs text-slate-500">Đang tải danh sách Fanpage...</p>
          </div>
        </div>

        <!-- Prompt Preview Box -->
        <div id="promptPreviewBox" class="hidden bg-slate-900/90 border border-cyan-800/60 rounded-2xl p-5 shadow-xl">
          <div class="flex items-center justify-between mb-2">
            <h3 id="promptPreviewTitle" class="text-sm font-bold text-cyan-300 flex items-center gap-2">
              <i class="fa-solid fa-eye"></i> Xem trước Prompt thực tế gửi cho Gemini (đã ẩn mã KiotViet nội bộ)
            </h3>
            <button onclick="document.getElementById('promptPreviewBox').classList.add('hidden')" class="text-xs text-slate-400 hover:text-white">Đóng ✕</button>
          </div>
          <pre id="promptPreviewContent" class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300 whitespace-pre-wrap max-h-96 overflow-y-auto"></pre>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== TAB 2: PRODUCTS (8 STANDARD FIELDS) ==================== -->
  <section id="tab-products" class="hidden space-y-6">
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <!-- Product Form (5 cols) -->
      <div class="xl:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
          <h2 id="productFormTitle" class="text-base font-bold text-white flex items-center gap-2">
            <i class="fa-solid fa-plus-circle text-emerald-400"></i> Thêm / Sửa Dòng Sản Phẩm
          </h2>
          <button type="button" onclick="resetProductForm()" class="text-[11px] px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:text-white">Nhập mới</button>
        </div>

        <form onsubmit="saveProduct(event)" class="space-y-3.5 text-xs">
          <!-- 1 & 2: Mã định danh + Giá lẻ + Tên dòng -->
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-300 font-semibold mb-1">1. Mã định danh Media</label>
              <input id="prodSkuInput" required placeholder="VD: SP1511" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono uppercase focus:outline-none focus:border-emerald-500">
              <span class="text-[10px] text-slate-500">Dùng cho thẻ ẩn gửi ảnh/video</span>
            </div>
            <div>
              <label class="block text-slate-300 font-semibold mb-1">2. Giá lẻ cơ bản (VNĐ)</label>
              <input id="prodPriceInput" type="number" required min="0" placeholder="11000" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono focus:outline-none focus:border-emerald-500">
              <span class="text-[10px] text-slate-500">Giá đầu béc lẻ (chưa phụ kiện)</span>
            </div>
          </div>

          <div>
            <label class="block text-slate-300 font-semibold mb-1">Tên dòng sản phẩm (gọi với khách, không chứa mã)</label>
            <input id="prodNameInput" required placeholder="VD: Béc tưới Hổ Mang ren ngoài 21mm" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-emerald-500">
          </div>

          <!-- 3: Phân loại lưu lượng & Mã KiotViet nội bộ -->
          <div class="p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-slate-200 font-semibold">3. Các mức lưu lượng & Mã KiotViet (cho Sale)</label>
              <button type="button" onclick="addFlowRow()" class="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[11px] hover:bg-emerald-900">+ Thêm lưu lượng</button>
            </div>
            <p class="text-[10px] text-slate-500">AI chỉ báo mức lưu lượng cho khách; Mã KiotViet được giữ kín để gửi riêng cho Sale trên Telegram khi chốt đơn.</p>
            <div id="flowRowsContainer" class="space-y-2"></div>
          </div>

          <!-- 4: Các Bộ / Combo phụ kiện -->
          <div class="p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-slate-200 font-semibold">4. Các Bộ / Combo nối ống trọn gói</label>
              <button type="button" onclick="addBundleRow()" class="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 text-[11px] hover:bg-cyan-900">+ Thêm bộ lắp đặt</button>
            </div>
            <p class="text-[10px] text-slate-500">Khách đi ống nào AI báo đúng giá trọn bộ đó (có thể gắn ảnh riêng cho từng bộ).</p>
            <div id="bundleRowsContainer" class="space-y-2.5"></div>
          </div>

          <!-- 5, 6, 7: Thông số, Đặc điểm nổi bật, Phù hợp -->
          <div>
            <label class="block text-slate-300 font-semibold mb-1">5. Thông số kỹ thuật cốt lõi</label>
            <input id="prodTechSpecsInput" placeholder="VD: Chân ren ngoài 21mm, bán kính phun 4m - 6m, áp suất 0.5 - 3.0 bar" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-emerald-500">
          </div>

          <div>
            <label class="block text-slate-300 font-semibold mb-1">6. Đặc điểm nổi bật (Ưu điểm thuyết phục khách)</label>
            <textarea id="prodHighlightsInput" rows="2" placeholder="VD: Chỉnh góc 0 đến 360 độ, không tưới vặn tắt như van khóa, bên trong có lọc hạn chế nghẹt béc" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"></textarea>
          </div>

          <div>
            <label class="block text-slate-300 font-semibold mb-1">7. Cây trồng & Ứng dụng phù hợp</label>
            <input id="prodSuitableInput" placeholder="VD: Rau màu, hoa màu, cây ăn trái tán vừa và lớn" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-emerald-500">
          </div>

          <!-- 8: Media Ảnh chính & Video (có nút Upload trực tiếp & Xem trước) -->
          <div class="p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-3">
            <label class="block text-slate-200 font-semibold">8. Kho Ảnh & Video Sản Phẩm (Tối đa 25MB/file)</label>
            <div>
              <span class="block text-[11px] text-slate-400 mb-1">Ảnh chính (Poster / Ảnh tổng hợp sản phẩm)</span>
              <div class="flex gap-2">
                <input id="prodImageInput" oninput="refreshMainMediaPreviews()" placeholder="https://.../poster.jpg" class="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono focus:outline-none focus:border-emerald-500">
                <button type="button" onclick="pickAndUpload('prodImageInput', 'image/*', this)" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 whitespace-nowrap">
                  <i class="fa-solid fa-upload mr-1"></i>Tải ảnh
                </button>
              </div>
              <div id="prodImagePreviewWrap" class="mt-2 hidden"></div>
            </div>
            <div>
              <span class="block text-[11px] text-slate-400 mb-1">Video phun thực tế (.mp4 dưới 25MB)</span>
              <div class="flex gap-2">
                <input id="prodVideoInput" oninput="refreshMainMediaPreviews()" placeholder="https://.../video.mp4" class="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono focus:outline-none focus:border-emerald-500">
                <button type="button" onclick="pickAndUpload('prodVideoInput', 'video/mp4,video/*', this)" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 whitespace-nowrap">
                  <i class="fa-solid fa-video mr-1"></i>Tải video
                </button>
              </div>
              <div id="prodVideoPreviewWrap" class="mt-2 hidden"></div>
            </div>
          </div>

          <button type="submit" class="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2">
            <i class="fa-solid fa-floppy-disk"></i> Lưu Toàn Bộ Thông Tin Sản Phẩm
          </button>
        </form>
      </div>

      <!-- Product List (7 cols) -->
      <div class="xl:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
          <h2 class="text-base font-bold text-white flex items-center gap-2">
            <i class="fa-solid fa-boxes-stacked text-emerald-400"></i> Danh Sách Dòng Sản Phẩm Trong Kho
          </h2>
          <span id="productCountBadge" class="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-emerald-400 font-mono">0 SP</span>
        </div>
        <div id="productsList" class="space-y-3.5">
          <p class="text-xs text-slate-500">Đang tải sản phẩm...</p>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== TAB 3: GLOBAL PROMPT ==================== -->
  <section id="tab-prompt" class="hidden space-y-6">
    <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
      <div class="flex flex-col md:flex-row md:items-center justify-between mb-4 pb-3 border-b border-slate-800 gap-3">
        <div>
          <h2 class="text-lg font-bold text-white flex items-center gap-2">
            <i class="fa-solid fa-wand-magic-sparkles text-amber-400"></i> Luật Giao Tiếp & Chính Sách Chung (Áp dụng cho cả 10 Fanpage)
          </h2>
          <p class="text-xs text-slate-400 mt-1">
            KHÔNG cần ghi danh sách sản phẩm vào đây — hệ thống tự động ghép đúng các sản phẩm bạn đã tick cho từng Fanpage ở Tab 1 (và tự ẩn mã KiotViet với khách).
          </p>
        </div>
        <button onclick="resetPromptDefault()" class="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg text-xs border border-amber-800/50 transition whitespace-nowrap">
          <i class="fa-solid fa-rotate-left"></i> Nạp bản mẫu chân chất (bỏ dấu . ?, cấm đọc mã)
        </button>
      </div>

      <textarea id="systemPromptInput" rows="18" class="w-full p-4 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-xs font-mono leading-relaxed focus:outline-none focus:border-amber-500" placeholder="Đang tải System Prompt..."></textarea>

      <div class="flex items-center justify-between pt-4">
        <span id="promptSaveStatus" class="text-xs text-emerald-400 font-medium hidden flex items-center gap-1.5">
          <i class="fa-solid fa-circle-check"></i> Đã lưu luật chung cho toàn bộ Fanpage!
        </span>
        <button onclick="savePrompt()" class="ml-auto px-6 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-amber-500/20 transition flex items-center gap-2">
          <i class="fa-solid fa-floppy-disk"></i> Lưu Luật Giao Tiếp Chung
        </button>
      </div>
    </div>
  </section>

  <!-- ==================== TAB 4: RUNTIME & CONVERSATIONS ==================== -->
  <section id="tab-runtime" class="hidden space-y-8">
    <div>
      <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
        <i class="fa-solid fa-bolt text-amber-400"></i> Cấu hình tốc độ nhanh (Presets)
      </h2>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button onclick="applyPreset('fast')" class="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-500/50 hover:bg-slate-800/60 transition text-left">
          <div class="flex items-center justify-between mb-1">
            <span class="font-bold text-cyan-400 text-sm">⚡ Siêu Tốc (Fast Mode)</span>
            <span class="text-xs px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono">2.5s</span>
          </div>
          <p class="text-xs text-slate-400">Chờ 2.5s gom tin, trả lời cực nhanh ngay khi khách ngừng gõ.</p>
        </button>
        <button onclick="applyPreset('balanced')" class="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-800/60 transition text-left">
          <div class="flex items-center justify-between mb-1">
            <span class="font-bold text-emerald-400 text-sm">⚖️ Cân Bằng (Khuyên dùng)</span>
            <span class="text-xs px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 font-mono">3.5s</span>
          </div>
          <p class="text-xs text-slate-400">Chờ 3.5s cơ bản, trần 15s. Gom đủ ý tự nhiên như người thật.</p>
        </button>
        <button onclick="applyPreset('standard')" class="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-800/60 transition text-left">
          <div class="flex items-center justify-between mb-1">
            <span class="font-bold text-indigo-400 text-sm">🛡️ Gom Chậm (Patient)</span>
            <span class="text-xs px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 font-mono">6.0s</span>
          </div>
          <p class="text-xs text-slate-400">Chờ 6.0s cho khách hay gõ tách nhiều dòng.</p>
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h2 class="text-base font-bold text-white mb-5 pb-3 border-b border-slate-800 flex items-center gap-2">
          <i class="fa-solid fa-sliders text-cyan-400"></i> Điều chỉnh Rolling Debounce & Độ trễ bong bóng
        </h2>
        <form onsubmit="saveConfig(event)" class="space-y-5">
          <div>
            <div class="flex justify-between items-center mb-1">
              <label class="text-xs font-semibold text-slate-200">Thời gian chờ cơ bản (Base Delay)</label>
              <span id="baseVal" class="text-xs font-bold text-cyan-400 font-mono px-2 py-0.5 bg-slate-800 rounded">3000 ms</span>
            </div>
            <input type="range" id="debounceBaseMs" min="1000" max="10000" step="500" class="slider w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer" oninput="updateLabel('baseVal', this.value)">
          </div>

          <div>
            <div class="flex justify-between items-center mb-1">
              <label class="text-xs font-semibold text-slate-200">Thời gian gia hạn câu mào đầu (Extend Delay)</label>
              <span id="extendVal" class="text-xs font-bold text-cyan-400 font-mono px-2 py-0.5 bg-slate-800 rounded">4000 ms</span>
            </div>
            <input type="range" id="debounceExtendMs" min="1000" max="15000" step="500" class="slider w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer" oninput="updateLabel('extendVal', this.value)">
          </div>

          <div>
            <div class="flex justify-between items-center mb-1">
              <label class="text-xs font-semibold text-slate-200">Trần chờ tối đa (Max Wait Cap)</label>
              <span id="maxVal" class="text-xs font-bold text-cyan-400 font-mono px-2 py-0.5 bg-slate-800 rounded">15000 ms</span>
            </div>
            <input type="range" id="debounceMaxWaitMs" min="5000" max="40000" step="1000" class="slider w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer" oninput="updateLabel('maxVal', this.value)">
          </div>

          <div class="pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-xs font-semibold text-slate-300">Độ trễ tối thiểu giữa các câu</label>
                <span id="minBubbleVal" class="text-xs font-mono text-cyan-400">800 ms</span>
              </div>
              <input type="range" id="minBubbleDelayMs" min="300" max="2500" step="100" class="slider w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer" oninput="updateLabel('minBubbleVal', this.value)">
            </div>
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-xs font-semibold text-slate-300">Độ trễ tối đa giữa các câu</label>
                <span id="maxBubbleVal" class="text-xs font-mono text-cyan-400">2000 ms</span>
              </div>
              <input type="range" id="maxBubbleDelayMs" min="800" max="4000" step="100" class="slider w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer" oninput="updateLabel('maxBubbleVal', this.value)">
            </div>
          </div>

          <div class="flex items-center justify-between pt-2">
            <span id="saveStatus" class="text-xs text-emerald-400 font-medium hidden flex items-center gap-1.5">
              <i class="fa-solid fa-circle-check"></i> Đã lưu cấu hình tốc độ!
            </span>
            <button type="submit" class="ml-auto px-5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold rounded-xl text-xs transition flex items-center gap-2">
              <i class="fa-solid fa-floppy-disk"></i> Lưu Tốc Độ
            </button>
          </div>
        </form>
      </div>

      <div class="space-y-4">
        <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
            <i class="fa-solid fa-heart-pulse text-rose-400"></i> Trạng thái dịch vụ
          </h3>
          <div class="space-y-2.5 text-xs">
            <div class="flex items-center justify-between p-2.5 rounded-lg bg-slate-800/50">
              <span class="text-slate-300"><i class="fa-solid fa-brain text-amber-400 mr-1.5"></i>Lõi AI</span>
              <span id="aiEngineBadge" class="font-mono text-emerald-400">...</span>
            </div>
            <div class="flex items-center justify-between p-2.5 rounded-lg bg-slate-800/50">
              <span class="text-slate-300"><i class="fa-solid fa-paper-plane text-cyan-400 mr-1.5"></i>Kênh gửi tin</span>
              <span id="transportBadge" class="font-mono text-emerald-400">...</span>
            </div>
            <div class="flex items-center justify-between p-2.5 rounded-lg bg-slate-800/50">
              <span class="text-slate-300"><i class="fa-solid fa-microchip text-indigo-400 mr-1.5"></i>Redis / BullMQ</span>
              <span class="font-mono text-emerald-400">Hoạt động</span>
            </div>
            <div class="flex items-center justify-between p-2.5 rounded-lg bg-slate-800/50">
              <span class="text-slate-300"><i class="fa-brands fa-telegram text-sky-400 mr-1.5"></i>Telegram Bot</span>
              <span class="font-mono text-emerald-400">Trực 24/7</span>
            </div>
          </div>
        </div>

        <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
            <i class="fa-solid fa-wrench text-cyan-400"></i> Thao tác test nhanh
          </h3>
          <button onclick="resetTestingUser()" class="w-full py-2 bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-semibold rounded-lg border border-emerald-800/50 transition flex items-center justify-center gap-2">
            <i class="fa-solid fa-toggle-on"></i> Mở AI & Xóa nhớ nick Tâm Trần
          </button>
        </div>
      </div>
    </div>

    <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
      <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
        <h2 class="text-base font-bold text-white flex items-center gap-2">
          <i class="fa-solid fa-comments text-cyan-400"></i> Trạng thái AI theo Khách Hàng
        </h2>
        <span class="text-xs text-slate-400">Bật/tắt AI hoặc xóa trí nhớ hội thoại từng khách</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-slate-800/60 text-slate-400 uppercase tracking-wider font-semibold">
            <tr>
              <th class="p-3 rounded-l-lg">Khách hàng</th>
              <th class="p-3">Page / PSID</th>
              <th class="p-3">SĐT chốt đơn</th>
              <th class="p-3">Trạng thái AI</th>
              <th class="p-3">Lý do</th>
              <th class="p-3">Cập nhật</th>
              <th class="p-3 rounded-r-lg text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody id="convTableBody" class="divide-y divide-slate-800/50 text-slate-300">
            <tr><td colspan="7" class="p-4 text-center text-slate-500">Đang tải danh sách...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <!-- ==================== MODAL XEM CHI TIẾT TOÀN BỘ SẢN PHẨM ==================== -->
  <div id="productDetailModal" onclick="if(event.target===this)closeProductDetail()" class="hidden fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 md:p-6">
    <div class="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
      <div class="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/70">
        <div id="detailModalHeader" class="flex flex-wrap items-center gap-2.5 min-w-0"></div>
        <div class="flex items-center gap-2 shrink-0">
          <button id="detailEditBtn" class="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition">
            <i class="fa-solid fa-pen mr-1"></i>Sửa sản phẩm
          </button>
          <button onclick="closeProductDetail()" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs">
            Đóng ✕
          </button>
        </div>
      </div>
      <div id="detailModalBody" class="p-5 overflow-y-auto space-y-5 text-xs"></div>
    </div>
  </div>

  <script>
    let allProductsCache = [];
    let allPagesCache = [];
    let bundleRowCounter = 0;

    function escHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function switchTab(name) {
      ['pages', 'products', 'prompt', 'runtime'].forEach(t => {
        document.getElementById('tab-' + t).classList.toggle('hidden', t !== name);
        document.getElementById('tab-btn-' + t).classList.toggle('active', t === name);
      });
    }

    function updateLabel(id, val) {
      document.getElementById(id).innerText = val + ' ms';
    }

    // === DIRECT BINARY UPLOAD (ẢNH & VIDEO) ===
    function pickAndUpload(targetInputId, acceptMime, triggerBtn) {
      const picker = document.getElementById('globalMediaPicker');
      picker.accept = acceptMime || '*/*';
      picker.value = '';
      picker.onchange = async () => {
        const file = picker.files && picker.files[0];
        if (!file) return;
        if (file.size > 25 * 1024 * 1024) {
          alert('File lớn hơn 25MB (' + (file.size / 1024 / 1024).toFixed(1) + 'MB). Vui lòng nén dưới 25MB để gửi trực tiếp qua Messenger!');
          return;
        }
        const origHtml = triggerBtn ? triggerBtn.innerHTML : '';
        if (triggerBtn) {
          triggerBtn.disabled = true;
          triggerBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang tải...';
        }
        try {
          const res = await fetch('/api/upload?filename=' + encodeURIComponent(file.name), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/octet-stream',
              'x-file-mime': file.type || 'application/octet-stream',
            },
            body: file,
          });
          const data = await res.json();
          if (!data.ok) {
            alert('Tải file thất bại: ' + (data.error || 'Unknown'));
          } else {
            const inp = document.getElementById(targetInputId);
            if (inp) {
              inp.value = data.url;
              inp.dispatchEvent(new Event('input'));
            }
          }
        } catch (err) {
          alert('Lỗi kết nối khi tải file: ' + err.message);
        } finally {
          if (triggerBtn) {
            triggerBtn.disabled = false;
            triggerBtn.innerHTML = origHtml;
          }
        }
      };
      picker.click();
    }

    // === DYNAMIC FLOW VARIANT ROWS ===
    function addFlowRow(item) {
      const v = item || { label: '', kiotviet_sku: '', price: '' };
      const container = document.getElementById('flowRowsContainer');
      const div = document.createElement('div');
      div.className = 'flow-row grid grid-cols-12 gap-1.5 items-center';
      div.innerHTML =
        '<input placeholder="Lưu lượng (VD: 300L/H nắp đỏ)" value="' + escHtml(v.label || '') + '" class="flow-label col-span-6 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white">' +
        '<input placeholder="Mã KiotViet (SP1511)" value="' + escHtml(v.kiotviet_sku || '') + '" class="flow-sku col-span-4 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-amber-300 font-mono uppercase">' +
        '<button type="button" onclick="this.parentElement.remove()" class="col-span-2 py-1.5 rounded bg-slate-800 hover:bg-rose-900/50 text-rose-400">✕</button>';
      container.appendChild(div);
    }

    // === DYNAMIC BUNDLE ROWS ===
    function updateBundleThumb(imgInputId, thumbId) {
      const inp = document.getElementById(imgInputId);
      const wrap = document.getElementById(thumbId);
      if (!inp || !wrap) return;
      const url = inp.value.trim();
      if (!url) {
        wrap.innerHTML = '';
        wrap.classList.add('hidden');
        return;
      }
      wrap.classList.remove('hidden');
      wrap.innerHTML = '<a href="' + escHtml(url) + '" target="_blank" class="inline-flex items-center gap-2 p-1.5 rounded bg-slate-950 border border-slate-800 hover:border-cyan-600">' +
        '<img src="' + escHtml(url) + '" class="h-12 w-auto rounded object-contain bg-white" onerror="this.style.display=\\'none\\'">' +
        '<span class="text-[10px] text-cyan-400">Xem ảnh gốc ↗</span>' +
      '</a>';
    }

    function refreshMainMediaPreviews() {
      const imgUrl = (document.getElementById('prodImageInput').value || '').trim();
      const imgWrap = document.getElementById('prodImagePreviewWrap');
      if (imgUrl) {
        imgWrap.classList.remove('hidden');
        imgWrap.innerHTML = '<a href="' + escHtml(imgUrl) + '" target="_blank" class="inline-flex items-center gap-2 p-1.5 rounded bg-slate-900 border border-slate-800">' +
          '<img src="' + escHtml(imgUrl) + '" class="h-16 w-auto rounded object-contain bg-white" onerror="this.style.display=\\'none\\'">' +
          '<span class="text-[11px] text-cyan-400">Mở ảnh chính ↗</span>' +
        '</a>';
      } else {
        imgWrap.innerHTML = '';
        imgWrap.classList.add('hidden');
      }

      const vidUrl = (document.getElementById('prodVideoInput').value || '').trim();
      const vidWrap = document.getElementById('prodVideoPreviewWrap');
      if (vidUrl) {
        vidWrap.classList.remove('hidden');
        vidWrap.innerHTML = '<video src="' + escHtml(vidUrl) + '" controls preload="metadata" class="w-full max-h-40 rounded-lg border border-slate-800 bg-black"></video>';
      } else {
        vidWrap.innerHTML = '';
        vidWrap.classList.add('hidden');
      }
    }

    function addBundleRow(item) {
      const b = item || { code: '', name: '', price: '', components: '', kiotviet_skus: '', image_url: '' };
      bundleRowCounter += 1;
      const imgInputId = 'bundleImg_' + bundleRowCounter;
      const thumbId = 'bundleThumb_' + bundleRowCounter;
      const container = document.getElementById('bundleRowsContainer');
      const div = document.createElement('div');
      div.className = 'bundle-row p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5';
      div.innerHTML =
        '<div class="grid grid-cols-12 gap-1.5 items-center">' +
          '<input placeholder="Mã ngắn (PE10)" value="' + escHtml(b.code || '') + '" class="bundle-code col-span-3 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-cyan-300 font-mono uppercase">' +
          '<input placeholder="Tên bộ (VD: Bộ gắn dây mềm 10mm)" value="' + escHtml(b.name || '') + '" class="bundle-name col-span-5 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white">' +
          '<input type="number" min="0" placeholder="Giá bộ" value="' + escHtml(b.price || '') + '" class="bundle-price col-span-3 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-emerald-400 font-mono">' +
          '<button type="button" onclick="this.closest(\\'.bundle-row\\').remove()" class="col-span-1 py-1 rounded bg-slate-800 hover:bg-rose-900/50 text-rose-400">✕</button>' +
        '</div>' +
        '<input placeholder="Thành phần nói với khách (VD: Đầu béc + đuôi socket 21 + nối thẳng PE10)" value="' + escHtml(b.components || '') + '" class="bundle-comp w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-200">' +
        '<input placeholder="Mã KiotViet nội bộ cho Sale (VD: SP1511/SP1512/SP1485 + SP1407 + SP0702)" value="' + escHtml(b.kiotviet_skus || '') + '" class="bundle-kiot w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-amber-300 font-mono">' +
        '<div class="flex gap-1.5">' +
          '<input id="' + imgInputId + '" oninput="updateBundleThumb(\\'' + imgInputId + '\\', \\'' + thumbId + '\\')" placeholder="Link ảnh riêng của bộ (tùy chọn)" value="' + escHtml(b.image_url || '') + '" class="bundle-img flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-300 font-mono">' +
          '<button type="button" onclick="pickAndUpload(\\'' + imgInputId + '\\', \\'image/*\\', this)" class="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 whitespace-nowrap"><i class="fa-solid fa-upload mr-1"></i>Ảnh bộ</button>' +
        '</div>' +
        '<div id="' + thumbId + '" class="hidden"></div>';
      container.appendChild(div);
      updateBundleThumb(imgInputId, thumbId);
    }

    // === HEALTH ===
    async function loadHealth() {
      try {
        const res = await fetch('/health');
        const data = await res.json();
        const ai = data.aiEngine || '-';
        const tr = (data.transport || '-').toUpperCase();
        document.getElementById('aiEngineBadge').innerText = ai;
        document.getElementById('transportBadge').innerText = tr;
        document.getElementById('headerAiBadge').innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span><span>' + escHtml(ai) + '</span>';
        document.getElementById('headerTransportBadge').innerText = 'Kênh: ' + tr;
      } catch {}
    }

    // === PRODUCTS ===
    function renderProductCheckboxes(selectedSkus) {
      const box = document.getElementById('pageProductCheckboxes');
      const selectedSet = new Set((selectedSkus || []).map(s => String(s).toUpperCase()));
      if (allProductsCache.length === 0) {
        box.innerHTML = '<p class="text-slate-500">Chưa có sản phẩm nào trong kho</p>';
        return;
      }
      box.innerHTML = allProductsCache.map(p => {
        const checked = selectedSet.has(p.sku) ? 'checked' : '';
        const hasVid = p.video_url ? ' <span class="text-amber-400">[Video]</span>' : '';
        return '<label class="flex items-center gap-2 p-1.5 rounded hover:bg-slate-900 cursor-pointer">' +
          '<input type="checkbox" class="page-prod-cb accent-cyan-500" value="' + escHtml(p.sku) + '" ' + checked + '>' +
          '<span class="font-mono text-cyan-400">' + escHtml(p.sku) + '</span>' +
          '<span class="text-slate-200 truncate">' + escHtml(p.name) + '</span>' + hasVid +
        '</label>';
      }).join('');
    }

    async function loadProducts() {
      try {
        const res = await fetch('/api/products');
        allProductsCache = await res.json();
        document.getElementById('productCountBadge').innerText = allProductsCache.length + ' dòng SP';

        const list = document.getElementById('productsList');
        if (allProductsCache.length === 0) {
          list.innerHTML = '<p class="text-xs text-slate-500">Chưa có sản phẩm nào. Hãy thêm ở form bên trái.</p>';
        } else {
          list.innerHTML = allProductsCache.map(p => {
            const thumb = p.image_url
              ? '<img onclick="viewProductDetail(\\'' + escHtml(p.sku) + '\\')" title="Bấm để xem chi tiết" src="' + escHtml(p.image_url) + '" class="w-16 h-16 rounded-xl object-cover border border-slate-700 bg-slate-950 shrink-0 cursor-pointer hover:border-cyan-400 transition" onerror="this.style.display=\\'none\\'">'
              : '<div onclick="viewProductDetail(\\'' + escHtml(p.sku) + '\\')" class="w-16 h-16 rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-center text-slate-600 shrink-0 cursor-pointer"><i class="fa-regular fa-image"></i></div>';

            const videoBadge = p.video_url
              ? '<button type="button" onclick="viewProductDetail(\\'' + escHtml(p.sku) + '\\')" class="px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800 text-[11px] hover:bg-amber-900">🎬 Có Video</button>'
              : '<span class="px-2 py-0.5 rounded bg-slate-800 text-slate-500 text-[11px]">Chưa có video</span>';

            const priceText = Number(p.price || 0).toLocaleString('vi-VN') + 'đ';

            const flowBadges = (p.flow_variants || []).map(v =>
              '<span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-200">' +
                escHtml(v.label) +
                (v.kiotviet_sku ? ' <code class="text-amber-300 font-mono">[' + escHtml(v.kiotviet_sku) + ']</code>' : '') +
              '</span>'
            ).join(' ');

            const bundleBadges = (p.bundles || []).map(b => {
              const bThumb = b.image_url
                ? '<img src="' + escHtml(b.image_url) + '" class="w-12 h-10 rounded object-contain bg-white border border-slate-700 shrink-0">'
                : '';
              return '<div class="text-[11px] text-cyan-300 bg-cyan-950/40 border border-cyan-900/60 rounded-lg p-1.5 flex items-center gap-2.5">' +
                bThumb +
                '<div class="min-w-0">' +
                  '<div><span class="font-mono text-[10px] px-1 py-0.5 rounded bg-slate-900 text-cyan-400 mr-1">' + escHtml(b.code || '') + '</span><strong>' + escHtml(b.name) + ': ' + Number(b.price || 0).toLocaleString('vi-VN') + 'đ</strong></div>' +
                  (b.components ? '<div class="text-slate-400">' + escHtml(b.components) + '</div>' : '') +
                  (b.kiotviet_skus ? '<div class="text-amber-300 font-mono">KiotViet: ' + escHtml(b.kiotviet_skus) + '</div>' : '') +
                '</div>' +
              '</div>';
            }).join('');

            return '<div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-start gap-3.5">' +
              thumb +
              '<div class="flex-1 min-w-0 space-y-1.5">' +
                '<div class="flex flex-wrap items-center gap-2">' +
                  '<span class="font-mono text-[11px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">' + escHtml(p.sku) + '</span>' +
                  '<button type="button" onclick="viewProductDetail(\\'' + escHtml(p.sku) + '\\')" class="font-bold text-sm text-white hover:text-cyan-300 text-left">' + escHtml(p.name) + '</button>' +
                  '<span class="font-mono text-xs text-cyan-400 font-bold">Lẻ: ' + priceText + '</span>' +
                  videoBadge +
                '</div>' +
                (flowBadges ? '<div class="flex flex-wrap gap-1.5">' + flowBadges + '</div>' : '') +
                (bundleBadges ? '<div class="space-y-1.5 pt-0.5">' + bundleBadges + '</div>' : '') +
                (p.technical_specs ? '<p class="text-[11px] text-slate-300"><strong>Thông số:</strong> ' + escHtml(p.technical_specs) + '</p>' : '') +
                (p.highlights ? '<p class="text-[11px] text-emerald-300/90"><strong>Ưu điểm:</strong> ' + escHtml(p.highlights) + '</p>' : '') +
                (p.suitable_for ? '<p class="text-[11px] text-slate-400"><strong>Phù hợp:</strong> ' + escHtml(p.suitable_for) + '</p>' : '') +
              '</div>' +
              '<div class="flex flex-col gap-1.5 shrink-0">' +
                '<button onclick="viewProductDetail(\\'' + escHtml(p.sku) + '\\')" class="px-3 py-1 bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 rounded text-[11px] font-semibold"><i class="fa-regular fa-eye mr-1"></i>Chi tiết</button>' +
                '<button onclick="editProduct(\\'' + escHtml(p.sku) + '\\')" class="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded text-[11px]">Sửa</button>' +
                '<button onclick="removeProduct(\\'' + escHtml(p.sku) + '\\')" class="px-3 py-1 bg-slate-800 hover:bg-rose-900/50 text-rose-400 rounded text-[11px]">Xóa</button>' +
              '</div>' +
            '</div>';
          }).join('');
        }

        const currentSelected = Array.from(document.querySelectorAll('.page-prod-cb:checked')).map(el => el.value);
        renderProductCheckboxes(currentSelected);
      } catch (err) {
        console.error('Load products error:', err);
      }
    }

    function editProduct(sku) {
      const p = allProductsCache.find(x => x.sku === sku);
      if (!p) return;
      document.getElementById('productFormTitle').innerHTML = '<i class="fa-solid fa-pen text-emerald-400"></i> Đang sửa: ' + escHtml(p.name);
      document.getElementById('prodSkuInput').value = p.sku;
      document.getElementById('prodNameInput').value = p.name;
      document.getElementById('prodPriceInput').value = p.price;
      document.getElementById('prodTechSpecsInput').value = p.technical_specs || '';
      document.getElementById('prodHighlightsInput').value = p.highlights || '';
      document.getElementById('prodSuitableInput').value = p.suitable_for || '';
      document.getElementById('prodImageInput').value = p.image_url || '';
      document.getElementById('prodVideoInput').value = p.video_url || '';
      refreshMainMediaPreviews();

      document.getElementById('flowRowsContainer').innerHTML = '';
      (p.flow_variants || []).forEach(v => addFlowRow(v));

      document.getElementById('bundleRowsContainer').innerHTML = '';
      (p.bundles || []).forEach(b => addBundleRow(b));

      switchTab('products');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function closeProductDetail() {
      const modal = document.getElementById('productDetailModal');
      modal.classList.add('hidden');
      document.getElementById('detailModalBody').innerHTML = '';
    }

    function viewProductDetail(sku) {
      const p = allProductsCache.find(x => x.sku === sku);
      if (!p) return;
      const priceText = Number(p.price || 0).toLocaleString('vi-VN') + 'đ';

      document.getElementById('detailModalHeader').innerHTML =
        '<span class="font-mono text-xs px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">' + escHtml(p.sku) + '</span>' +
        '<h3 class="text-base md:text-lg font-bold text-white">' + escHtml(p.name) + '</h3>' +
        '<span class="font-mono text-sm font-bold text-cyan-400">Giá lẻ cơ bản: ' + priceText + '/cái</span>';

      document.getElementById('detailEditBtn').onclick = () => {
        closeProductDetail();
        editProduct(p.sku);
      };

      const mainImgHtml = p.image_url
        ? '<a href="' + escHtml(p.image_url) + '" target="_blank" class="block"><img src="' + escHtml(p.image_url) + '" class="w-full max-h-72 object-contain rounded-xl bg-white border border-slate-700"></a>' +
          '<div class="text-[11px] text-slate-400 mt-1.5 flex items-center justify-between"><span>Thẻ AI gửi ảnh chính: <code class="text-emerald-400 font-mono">[SEND_IMAGE: ' + escHtml(p.sku) + ']</code></span><a href="' + escHtml(p.image_url) + '" target="_blank" class="text-cyan-400 hover:underline">Mở ảnh gốc ↗</a></div>'
        : '<div class="h-48 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-500">Chưa có ảnh chính</div>';

      const videoHtml = p.video_url
        ? '<video src="' + escHtml(p.video_url) + '" controls preload="metadata" class="w-full max-h-72 rounded-xl bg-black border border-slate-700"></video>' +
          '<div class="text-[11px] text-slate-400 mt-1.5 flex items-center justify-between"><span>Thẻ AI gửi video: <code class="text-amber-300 font-mono">[SEND_VIDEO: ' + escHtml(p.sku) + ']</code></span><a href="' + escHtml(p.video_url) + '" target="_blank" class="text-amber-300 hover:underline">Mở link video ↗</a></div>'
        : '<div class="h-48 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-500">Chưa tải video thực tế</div>';

      const flowsHtml = (p.flow_variants && p.flow_variants.length > 0)
        ? '<div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">' +
            p.flow_variants.map(v =>
              '<div class="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">' +
                '<span class="font-semibold text-white">' + escHtml(v.label) + '</span>' +
                '<span class="px-2 py-0.5 rounded bg-amber-950/70 text-amber-300 border border-amber-800/70 font-mono text-[11px]">KiotViet: ' + escHtml(v.kiotviet_sku || p.sku) + '</span>' +
              '</div>'
            ).join('') +
          '</div>'
        : '<p class="text-slate-500">Không có phân loại lưu lượng riêng</p>';

      const bundlesHtml = (p.bundles && p.bundles.length > 0)
        ? '<div class="grid grid-cols-1 gap-3">' +
            p.bundles.map(b => {
              const imgCol = b.image_url
                ? '<a href="' + escHtml(b.image_url) + '" target="_blank" class="shrink-0 block"><img src="' + escHtml(b.image_url) + '" class="w-full md:w-44 h-28 object-contain rounded-lg bg-white border border-slate-700"></a>'
                : '<div class="w-full md:w-44 h-28 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 shrink-0">Chưa có ảnh bộ</div>';
              const tagInfo = b.image_url
                ? '<div class="text-[11px] text-emerald-400 font-mono">Thẻ AI gửi ảnh bộ này: [SEND_IMAGE: ' + escHtml(p.sku + '_' + b.code) + ']</div>'
                : '';
              return '<div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col md:flex-row gap-3.5 items-start">' +
                imgCol +
                '<div class="flex-1 space-y-1">' +
                  '<div class="flex flex-wrap items-center gap-2">' +
                    '<span class="font-mono text-[11px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">' + escHtml(b.code) + '</span>' +
                    '<span class="font-bold text-sm text-white">' + escHtml(b.name) + '</span>' +
                    '<span class="font-mono text-sm font-bold text-emerald-400">' + Number(b.price || 0).toLocaleString('vi-VN') + 'đ / bộ</span>' +
                  '</div>' +
                  '<p class="text-slate-300"><strong>Thành phần tư vấn khách:</strong> ' + escHtml(b.components || '-') + '</p>' +
                  '<p class="text-amber-300 font-mono"><strong>Mã KiotViet cho Sale lên đơn:</strong> ' + escHtml(b.kiotviet_skus || '-') + '</p>' +
                  tagInfo +
                '</div>' +
              '</div>';
            }).join('') +
          '</div>'
        : '<p class="text-slate-500">Không có bộ phụ kiện đi kèm</p>';

      document.getElementById('detailModalBody').innerHTML =
        '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">' +
          '<div class="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800"><h4 class="font-bold text-slate-200 mb-2"><i class="fa-regular fa-image text-cyan-400 mr-1.5"></i>Ảnh Chính Sản Phẩm</h4>' + mainImgHtml + '</div>' +
          '<div class="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800"><h4 class="font-bold text-slate-200 mb-2"><i class="fa-solid fa-film text-amber-400 mr-1.5"></i>Video Thực Tế</h4>' + videoHtml + '</div>' +
        '</div>' +
        '<div class="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">' +
          '<h4 class="font-bold text-slate-200"><i class="fa-solid fa-gauge-high text-emerald-400 mr-1.5"></i>Các Mức Lưu Lượng & Mã KiotViet Nội Bộ (Ẩn mã với khách)</h4>' +
          flowsHtml +
        '</div>' +
        '<div class="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2.5">' +
          '<h4 class="font-bold text-slate-200"><i class="fa-solid fa-puzzle-piece text-cyan-400 mr-1.5"></i>Các Bộ / Combo Nối Ống Trọn Gói</h4>' +
          bundlesHtml +
        '</div>' +
        '<div class="grid grid-cols-1 md:grid-cols-3 gap-3">' +
          '<div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800"><div class="text-slate-400 font-semibold mb-1">5. Thông số kỹ thuật</div><div class="text-slate-200">' + escHtml(p.technical_specs || '-') + '</div></div>' +
          '<div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800"><div class="text-emerald-400 font-semibold mb-1">6. Đặc điểm nổi bật</div><div class="text-slate-200">' + escHtml(p.highlights || '-') + '</div></div>' +
          '<div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800"><div class="text-cyan-400 font-semibold mb-1">7. Cây trồng & Ứng dụng phù hợp</div><div class="text-slate-200">' + escHtml(p.suitable_for || '-') + '</div></div>' +
        '</div>';

      document.getElementById('productDetailModal').classList.remove('hidden');
    }

    function resetProductForm() {
      document.getElementById('productFormTitle').innerHTML = '<i class="fa-solid fa-plus-circle text-emerald-400"></i> Thêm / Sửa Dòng Sản Phẩm';
      document.getElementById('prodSkuInput').value = '';
      document.getElementById('prodNameInput').value = '';
      document.getElementById('prodPriceInput').value = '';
      document.getElementById('prodTechSpecsInput').value = '';
      document.getElementById('prodHighlightsInput').value = '';
      document.getElementById('prodSuitableInput').value = '';
      document.getElementById('prodImageInput').value = '';
      document.getElementById('prodVideoInput').value = '';
      refreshMainMediaPreviews();
      document.getElementById('flowRowsContainer').innerHTML = '';
      document.getElementById('bundleRowsContainer').innerHTML = '';
    }

    async function saveProduct(e) {
      e.preventDefault();
      const flow_variants = Array.from(document.querySelectorAll('#flowRowsContainer .flow-row')).map(row => ({
        label: row.querySelector('.flow-label').value.trim(),
        kiotviet_sku: row.querySelector('.flow-sku').value.trim().toUpperCase(),
      })).filter(v => v.label);

      const bundles = Array.from(document.querySelectorAll('#bundleRowsContainer .bundle-row')).map(row => ({
        code: row.querySelector('.bundle-code').value.trim().toUpperCase(),
        name: row.querySelector('.bundle-name').value.trim(),
        price: Number(row.querySelector('.bundle-price').value || 0),
        components: row.querySelector('.bundle-comp').value.trim(),
        kiotviet_skus: row.querySelector('.bundle-kiot').value.trim(),
        image_url: row.querySelector('.bundle-img').value.trim(),
      })).filter(b => b.name && b.price > 0);

      const payload = {
        sku: document.getElementById('prodSkuInput').value.trim().toUpperCase(),
        name: document.getElementById('prodNameInput').value.trim(),
        price: Number(document.getElementById('prodPriceInput').value || 0),
        flow_variants,
        bundles,
        technical_specs: document.getElementById('prodTechSpecsInput').value.trim(),
        highlights: document.getElementById('prodHighlightsInput').value.trim(),
        suitable_for: document.getElementById('prodSuitableInput').value.trim(),
        image_url: document.getElementById('prodImageInput').value.trim(),
        video_url: document.getElementById('prodVideoInput').value.trim(),
      };

      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.ok) {
        alert('Lỗi lưu sản phẩm: ' + (data.error || 'Unknown'));
        return;
      }
      resetProductForm();
      await loadProducts();
      await loadPages();
    }

    async function removeProduct(sku) {
      if (!confirm('Xóa dòng sản phẩm ' + sku + ' khỏi kho?')) return;
      await fetch('/api/products/' + encodeURIComponent(sku), { method: 'DELETE' });
      await loadProducts();
      await loadPages();
    }

    // === PAGES ===
    async function loadPages() {
      try {
        const res = await fetch('/api/pages');
        allPagesCache = await res.json();
        document.getElementById('pageCountBadge').innerText = allPagesCache.length + ' Page';

        const list = document.getElementById('pagesList');
        if (allPagesCache.length === 0) {
          list.innerHTML = '<p class="text-xs text-slate-500">Chưa có Fanpage nào.</p>';
          return;
        }

        list.innerHTML = allPagesCache.map(p => {
          const tokenBadge = p.has_botcake_token
            ? '<span class="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[11px]">🔑 Có Token riêng</span>'
            : '<span class="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[11px]">⚙️ Dùng Token mặc định</span>';

          const skuTags = (p.product_skus && p.product_skus.length > 0)
            ? p.product_skus.map(s => {
                const found = allProductsCache.find(x => x.sku === s);
                const label = found ? found.name : s;
                return '<span class="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/70 text-[11px]">' + escHtml(label) + '</span>';
              }).join(' ')
            : '<span class="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/70 text-[11px]">Bán toàn bộ kho</span>';

          const noteHtml = p.extra_note
            ? '<p class="text-[11px] text-amber-300/90 mt-1.5"><i class="fa-regular fa-note-sticky mr-1"></i>' + escHtml(p.extra_note) + '</p>'
            : '';

          return '<div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">' +
            '<div class="min-w-0">' +
              '<div class="flex flex-wrap items-center gap-2">' +
                '<span class="font-bold text-sm text-white">' + escHtml(p.page_name) + '</span>' +
                '<span class="font-mono text-xs text-slate-400">' + escHtml(p.page_id) + '</span>' +
                tokenBadge +
              '</div>' +
              '<div class="flex flex-wrap items-center gap-1.5 mt-2">' + skuTags + '</div>' +
              noteHtml +
            '</div>' +
            '<div class="flex flex-wrap gap-1.5 shrink-0">' +
              '<button onclick="previewPagePrompt(\\'' + escHtml(p.page_id) + '\\', \\'' + escHtml(p.page_name) + '\\')" class="px-2.5 py-1.5 bg-slate-800 hover:bg-cyan-900/50 text-cyan-300 rounded text-[11px]"><i class="fa-solid fa-eye mr-1"></i>Xem Prompt</button>' +
              '<button onclick="editPage(\\'' + escHtml(p.page_id) + '\\')" class="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded text-[11px]">Sửa</button>' +
              '<button onclick="removePage(\\'' + escHtml(p.page_id) + '\\')" class="px-2.5 py-1.5 bg-slate-800 hover:bg-rose-900/50 text-rose-400 rounded text-[11px]">Xóa</button>' +
            '</div>' +
          '</div>';
        }).join('');
      } catch (err) {
        console.error('Load pages error:', err);
      }
    }

    function editPage(pageId) {
      const p = allPagesCache.find(x => x.page_id === pageId);
      if (!p) return;
      document.getElementById('pageFormTitle').innerHTML = '<i class="fa-solid fa-pen text-cyan-400"></i> Đang sửa: ' + escHtml(p.page_name);
      document.getElementById('pageIdInput').value = p.page_id;
      document.getElementById('pageNameInput').value = p.page_name;
      document.getElementById('pageTokenInput').value = '';
      document.getElementById('pageNoteInput').value = p.extra_note || '';
      renderProductCheckboxes(p.product_skus || []);
      switchTab('pages');
    }

    function resetPageForm() {
      document.getElementById('pageFormTitle').innerHTML = '<i class="fa-solid fa-plus-circle text-cyan-400"></i> Thêm / Sửa Fanpage';
      document.getElementById('pageIdInput').value = '';
      document.getElementById('pageNameInput').value = '';
      document.getElementById('pageTokenInput').value = '';
      document.getElementById('pageNoteInput').value = '';
      renderProductCheckboxes([]);
    }

    async function savePage(e) {
      e.preventDefault();
      const selectedSkus = Array.from(document.querySelectorAll('.page-prod-cb:checked')).map(el => el.value);
      const payload = {
        page_id: document.getElementById('pageIdInput').value.trim(),
        page_name: document.getElementById('pageNameInput').value.trim(),
        botcake_page_token: document.getElementById('pageTokenInput').value.trim(),
        product_skus: selectedSkus,
        extra_note: document.getElementById('pageNoteInput').value.trim(),
      };
      const res = await fetch('/api/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.ok) {
        alert('Lỗi lưu Fanpage: ' + (data.error || 'Unknown'));
        return;
      }
      resetPageForm();
      await loadPages();
    }

    async function removePage(pageId) {
      if (!confirm('Xóa cấu hình Fanpage ' + pageId + '?')) return;
      await fetch('/api/pages/' + encodeURIComponent(pageId), { method: 'DELETE' });
      await loadPages();
    }

    async function previewPagePrompt(pageId, pageName) {
      const res = await fetch('/api/pages/' + encodeURIComponent(pageId) + '/prompt-preview');
      const data = await res.json();
      document.getElementById('promptPreviewTitle').innerHTML = '<i class="fa-solid fa-eye"></i> Prompt thực tế gửi Gemini cho Page: ' + escHtml(pageName);
      document.getElementById('promptPreviewContent').innerText = data.prompt || '';
      document.getElementById('promptPreviewBox').classList.remove('hidden');
    }

    // === GLOBAL PROMPT ===
    async function loadPrompt() {
      try {
        const res = await fetch('/api/prompt');
        const data = await res.json();
        document.getElementById('systemPromptInput').value = data.prompt || '';
      } catch {}
    }

    async function savePrompt() {
      const prompt = document.getElementById('systemPromptInput').value;
      const res = await fetch('/api/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      const data = await res.json();
      if (data.ok) {
        const st = document.getElementById('promptSaveStatus');
        st.classList.remove('hidden');
        setTimeout(() => statusHide(st), 3000);
      }
    }

    function statusHide(el) { el.classList.add('hidden'); }

    async function resetPromptDefault() {
      if (!confirm('Nạp lại bản Luật Giao Tiếp Chung chân chất mặc định (bỏ dấu . ?, cấm đọc mã hàng)?')) return;
      const res = await fetch('/api/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset: true })
      });
      const data = await res.json();
      if (data.ok) {
        document.getElementById('systemPromptInput').value = data.prompt || '';
      }
    }

    // === RUNTIME CONFIG & CONVERSATIONS ===
    const PRESETS = {
      fast: { debounceBaseMs: 2500, debounceExtendMs: 3000, debounceMaxWaitMs: 10000, minBubbleDelayMs: 600, maxBubbleDelayMs: 1500 },
      balanced: { debounceBaseMs: 3500, debounceExtendMs: 4000, debounceMaxWaitMs: 15000, minBubbleDelayMs: 800, maxBubbleDelayMs: 2000 },
      standard: { debounceBaseMs: 6000, debounceExtendMs: 7000, debounceMaxWaitMs: 25000, minBubbleDelayMs: 1000, maxBubbleDelayMs: 2500 }
    };

    function applyPreset(name) {
      const p = PRESETS[name];
      if (!p) return;
      document.getElementById('debounceBaseMs').value = p.debounceBaseMs;
      document.getElementById('debounceExtendMs').value = p.debounceExtendMs;
      document.getElementById('debounceMaxWaitMs').value = p.debounceMaxWaitMs;
      document.getElementById('minBubbleDelayMs').value = p.minBubbleDelayMs;
      document.getElementById('maxBubbleDelayMs').value = p.maxBubbleDelayMs;
      updateLabel('baseVal', p.debounceBaseMs);
      updateLabel('extendVal', p.debounceExtendMs);
      updateLabel('maxVal', p.debounceMaxWaitMs);
      updateLabel('minBubbleVal', p.minBubbleDelayMs);
      updateLabel('maxBubbleVal', p.maxBubbleDelayMs);
      saveConfig();
    }

    async function loadConfig() {
      try {
        const res = await fetch('/api/config');
        const data = await res.json();
        document.getElementById('debounceBaseMs').value = data.debounceBaseMs;
        document.getElementById('debounceExtendMs').value = data.debounceExtendMs;
        document.getElementById('debounceMaxWaitMs').value = data.debounceMaxWaitMs;
        document.getElementById('minBubbleDelayMs').value = data.minBubbleDelayMs;
        document.getElementById('maxBubbleDelayMs').value = data.maxBubbleDelayMs;
        updateLabel('baseVal', data.debounceBaseMs);
        updateLabel('extendVal', data.debounceExtendMs);
        updateLabel('maxVal', data.debounceMaxWaitMs);
        updateLabel('minBubbleVal', data.minBubbleDelayMs);
        updateLabel('maxBubbleVal', data.maxBubbleDelayMs);
      } catch {}
    }

    async function saveConfig(e) {
      if (e) e.preventDefault();
      const payload = {
        debounceBaseMs: Number(document.getElementById('debounceBaseMs').value),
        debounceExtendMs: Number(document.getElementById('debounceExtendMs').value),
        debounceMaxWaitMs: Number(document.getElementById('debounceMaxWaitMs').value),
        minBubbleDelayMs: Number(document.getElementById('minBubbleDelayMs').value),
        maxBubbleDelayMs: Number(document.getElementById('maxBubbleDelayMs').value),
      };
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.ok) {
        const status = document.getElementById('saveStatus');
        status.classList.remove('hidden');
        setTimeout(() => status.classList.add('hidden'), 3000);
      }
    }

    async function loadConversations() {
      try {
        const res = await fetch('/api/conversations');
        const list = await res.json();
        const tbody = document.getElementById('convTableBody');
        if (!list || list.length === 0) {
          tbody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-slate-500">Chưa có hội thoại nào</td></tr>';
          return;
        }
        tbody.innerHTML = list.map(c => {
          const isAiOn = c.ai_enabled !== false;
          const statusBadge = isAiOn
            ? '<span class="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 font-semibold border border-emerald-800">🟢 BẬT</span>'
            : '<span class="px-2 py-0.5 rounded bg-rose-950 text-rose-400 font-semibold border border-rose-800">🔴 TẮT</span>';
          const actionBtn = isAiOn
            ? '<button onclick="toggleAi(\\'' + escHtml(c.page_id) + '\\', \\'' + escHtml(c.psid) + '\\', false)" class="px-2.5 py-1 bg-slate-800 hover:bg-rose-900/50 text-rose-400 rounded border border-rose-800/50 transition text-[11px]">Tắt AI</button>'
            : '<button onclick="toggleAi(\\'' + escHtml(c.page_id) + '\\', \\'' + escHtml(c.psid) + '\\', true)" class="px-2.5 py-1 bg-slate-800 hover:bg-emerald-900/50 text-emerald-400 rounded border border-emerald-800/50 transition text-[11px]">Bật lại</button>';
          const clearMemBtn = '<button onclick="clearMemory(\\'' + escHtml(c.page_id) + '\\', \\'' + escHtml(c.psid) + '\\')" class="ml-1.5 px-2.5 py-1 bg-slate-800 hover:bg-amber-900/40 text-amber-300 rounded border border-amber-800/50 transition text-[11px]">Xóa nhớ</button>';
          const dateStr = c.updated_at ? new Date(c.updated_at).toLocaleTimeString('vi-VN') : '-';
          return '<tr class="hover:bg-slate-800/30 transition">' +
            '<td class="p-3 font-semibold text-white">' + escHtml(c.customer_name || 'Khách Facebook') + '</td>' +
            '<td class="p-3 font-mono text-slate-400 text-[11px]">' + escHtml(c.page_id) + '<br>' + escHtml(c.psid) + '</td>' +
            '<td class="p-3 font-mono text-cyan-400 font-semibold">' + escHtml(c.phone_number || '-') + '</td>' +
            '<td class="p-3">' + statusBadge + '</td>' +
            '<td class="p-3 text-slate-400 text-[11px]">' + escHtml(c.handover_reason || '-') + '</td>' +
            '<td class="p-3 text-slate-400">' + dateStr + '</td>' +
            '<td class="p-3 text-right whitespace-nowrap">' + actionBtn + clearMemBtn + '</td>' +
          '</tr>';
        }).join('');
      } catch {}
    }

    async function toggleAi(pageId, psid, enable) {
      await fetch('/api/conversations/toggle-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageId, psid, enable })
      });
      loadConversations();
    }

    async function clearMemory(pageId, psid) {
      await fetch('/api/conversations/clear-memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageId, psid })
      });
      alert('Đã xóa lịch sử trí nhớ AI của khách này!');
    }

    async function resetTestingUser() {
      await toggleAi('110283804756679', '28277783578561278', true);
      await fetch('/api/conversations/clear-memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageId: '110283804756679', psid: '28277783578561278' })
      });
      alert('Đã mở lại AI và xóa trí nhớ cũ cho nick Tâm Trần!');
    }

    async function loadAll() {
      loadHealth();
      await loadProducts();
      await loadPages();
      loadPrompt();
      loadConfig();
      loadConversations();
    }

    loadAll();
    setInterval(loadConversations, 15000);
  </script>
</body>
</html>
`;
}
