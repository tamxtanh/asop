# ASOP AI Sales System

Hệ thống trợ lý AI tự động tư vấn bán thiết bị tưới nông nghiệp 24/7 trên Facebook Messenger, tích hợp bàn giao chốt đơn tức thì qua Telegram và giao diện quản trị cấu hình trực quan.

---

## 1. Kiến trúc hệ thống

```mermaid
flowchart LR
    FB[Facebook Messenger] <--> BC[Botcake / Meta API]
    BC <--> API[ASOP Server<br/>Node.js + Fastify]
    API <--> Q[Redis + BullMQ<br/>Rolling Debounce & Memory]
    Q <--> AI[Google Gemini API<br/>Text + Vision]
    API <--> DB[(Supabase<br/>Products & Conversations)]
    Q --> TG[Telegram Sale Group<br/>Báo đơn + Nút Bật AI]
    ADMIN[Web Admin /admin] <--> API
```

### Luồng hoạt động chính
1. **Nhận tin & Gom tin thông minh (Adaptive Rolling Debounce):** Khi khách nhắn nhiều câu liên tiếp, Redis + BullMQ tự động gom lại thành 1 ngữ cảnh hoàn chỉnh trước khi gọi AI (có cơ chế Interrupt Guard nếu khách nhắn bồi giữa chừng).
2. **Tư vấn trực tiếp bằng Google Gemini API (Kiến trúc 3 tầng):** Đọc chữ + hình ảnh (Vision), nhớ 40 lượt hội thoại, tự động ghép **Luật giao tiếp chung + Đúng sản phẩm riêng của từng Fanpage**, tách bong bóng chat tự nhiên (`|||`) và tự động gửi kèm thẻ ảnh (`[SEND_IMAGE: SKU]`) + video thực tế (`[SEND_VIDEO: SKU]`).
3. **Bắt SĐT & Bàn giao Sale qua Telegram:** Khi phát hiện SĐT (9–11 chữ số hoặc AI nhận diện từ chữ/ảnh), hệ thống tự khóa AI (`ai_enabled = false`), tóm tắt nhu cầu và bắn thẻ chốt đơn vào nhóm Telegram kèm nút **`✅ Đã chốt sale (Bật lại AI)`**.
4. **Quản trị trực tiếp qua Web (`/admin`):** Chỉnh sửa System Prompt, tốc độ debounce, bật/tắt AI hoặc xóa trí nhớ từng khách ngay trên trình duyệt mà không cần restart server.

---

## 2. Cấu trúc thư mục

```text
src/
├── server.ts            # Fastify HTTP server, Webhook, /admin, /health, /privacy
├── worker.ts            # BullMQ worker: debounce, gọi AI, tách bong bóng, chốt SĐT
├── config.ts            # Đọc biến môi trường (.env)
├── runtimeConfig.ts     # Cấu hình tốc độ & System Prompt lưu động trong Redis
├── clients.ts           # Kết nối Redis, BullMQ Queue, Supabase
├── adminHtml.ts         # Giao diện quản trị /admin
├── utils/
│   └── text.ts          # Regex bắt SĐT, tách bong bóng ||| & thẻ [SEND_IMAGE]
└── services/
    ├── gemini.ts        # Gọi trực tiếp Google Gemini API + Redis Memory + Vision
    ├── catalog.ts       # Quản lý Kho Sản phẩm (Ảnh/Video), đa Fanpage & ghép Prompt động
    ├── botcake.ts       # Gửi text/ảnh/video qua Botcake Public API v2
    ├── messenger.ts     # Bộ định tuyến kênh gửi tin (Botcake / Pancake / Meta)
    ├── telegram.ts      # Gửi thẻ đơn hàng & Long Polling nút bấm Telegram
    ├── dify.ts          # Fallback Dify (tùy chọn)
    └── pancake.ts       # Fallback Pancake & đánh dấu tin nhắn AI gửi
```

---

## 3. Biến môi trường cần thiết

Sao chép `.env.example` thành `.env` và điền các giá trị:

| Biến | Bắt buộc | Mô tả |
| :--- | :---: | :--- |
| `PORT` | Có | Cổng chạy server (mặc định `3000`) |
| `REDIS_URL` | Có | Chuỗi kết nối Redis (VD: `redis://127.0.0.1:6379`) |
| `SUPABASE_URL` | Có | URL dự án Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Có | Service Role Key của Supabase |
| `GEMINI_API_KEY` | Có | API Key từ Google AI Studio |
| `GEMINI_MODEL` | Không | Model Gemini (mặc định `gemini-3.5-flash-lite`) |
| `BOTCAKE_PAGE_TOKEN` | Có | Page Access Token lấy từ Botcake (`Cấu hình -> Tích hợp`) |
| `BOTCAKE_PAGE_TOKENS` | Không | JSON map nhiều Page: `{"page_id_1":"token_1","page_id_2":"token_2"}` |
| `TELEGRAM_BOT_TOKEN` | Có | Token của Telegram Bot |
| `TELEGRAM_SALE_CHAT_ID` | Có | ID nhóm Telegram nhận đơn (VD: `-100...`) |

---

## 4. Hướng dẫn chạy dự án

### Cách 1: Chạy Local (Phát triển & Test)
Yêu cầu: **Node.js 22+** và **Docker** (để chạy Redis).

```bash
# 1. Cài đặt dependencies
npm install

# 2. Khởi chạy Redis bằng Docker
docker compose up -d redis

# 3. Chạy server chế độ dev (tự reload khi sửa code)
npm run dev
```

Mở trình duyệt truy cập:
* Kiểm tra hệ thống: `http://localhost:3000/health`
* Giao diện quản trị: `http://localhost:3000/admin`

### Cách 2: Chạy full Docker Compose (VPS)
```bash
docker compose up -d --build
```

### Cách 3: Deploy 24/7 trên Railway (Khuyên dùng)
1. Kết nối repository GitHub với **Railway** (dùng sẵn `Dockerfile` Node 22).
2. Thêm service **Redis** trong cùng Project, gán `REDIS_URL=${{Redis.REDIS_URL}}`.
3. Khai báo các biến môi trường ở mục **Variables** (`SUPABASE_*`, `GEMINI_API_KEY`, `BOTCAKE_PAGE_TOKEN`, `TELEGRAM_*`) và bấm **Deploy**.
4. Tạo domain công khai tại **Settings $\rightarrow$ Networking**, sau đó trỏ Webhook Botcake về:
   ```text
   https://<domain-railway>/webhook/pancake
   ```

---

## 5. Các đường dẫn chính
* `POST /webhook/pancake` — Nhận tin nhắn từ Botcake / Webhook.
* `GET /admin` — Bảng điều khiển tốc độ, chỉnh System Prompt, quản lý trạng thái AI từng khách.
* `GET /health` — Kiểm tra trạng thái sống, lõi AI và kênh gửi tin đang hoạt động.
* `GET /privacy` — Trang Chính sách bảo mật phục vụ Meta App Review.
