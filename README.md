# 🎓 Hệ Thống Thi Trắc Nghiệm Lớp 6

Phần mềm thi trắc nghiệm trực tuyến dành cho học sinh lớp 6, được xây dựng cho trường **THCS Trần Phú, Kiến An, Hải Phòng**.

> **Triết lý:** Làm nhiều – Ghi nhớ nhiều – Điểm cao hơn! 📚

![Preview](https://img.shields.io/badge/Node.js-v22%2B-green) ![License](https://img.shields.io/badge/License-MIT-blue)

---

## ✨ Tính năng

### Học sinh
- Chọn môn học và thi ngay (câu hỏi **random** mỗi lần thi)
- Đáp án xáo trộn ngẫu nhiên, phản hồi tức thì sau mỗi câu
- Hệ thống điểm ⭐, cấp độ, chuỗi ngày học 🔥
- Bảng xếp hạng lớp 🏆
- Thống kê tiến bộ theo từng môn

### Giáo viên / Admin
- Quản lý câu hỏi theo môn (thêm, sửa, xóa, nhập hàng loạt)
- **Tải tài liệu lên (PDF/DOCX/TXT) → AI tự động tạo câu hỏi** 🤖
- Quản lý tài khoản học sinh
- Xem kết quả thi toàn trường

### 7 môn học (theo SGK đang dùng)
| Môn | Sách giáo khoa |
|-----|---------------|
| 📐 Toán học | Kết nối tri thức |
| 📚 Ngữ Văn | Kết nối tri thức |
| 🌍 Tiếng Anh | Global Success |
| 🔬 Khoa học tự nhiên | Kết nối tri thức |
| 🗺️ Lịch sử & Địa lý | Kết nối tri thức |
| 💻 Tin học | Cánh Diều |
| ⚙️ Công nghệ | Cánh Diều |

---

## 🚀 Cài đặt và chạy

### Yêu cầu
- [Node.js v22 trở lên](https://nodejs.org) (tải bản LTS)
- Kết nối internet (lần đầu cài gói)

### Bước 1 – Tải về
```bash
git clone https://github.com/YOUR_USERNAME/thi-trac-nghiem-lop6.git
cd thi-trac-nghiem-lop6
```
Hoặc tải ZIP từ GitHub → giải nén ra thư mục.

### Bước 2 – Cài gói và chạy
**Trên Windows:** Nhấp đúp vào file `START.bat`

**Hoặc dùng terminal:**
```bash
npm install
node server.js
```

### Bước 3 – Mở trình duyệt
Truy cập: **http://localhost:3030**

| Tài khoản | Tên đăng nhập | Mật khẩu |
|-----------|---------------|----------|
| Admin | `admin` | `Admin@123456` |
| Học sinh | do admin tạo | — |

> ⚠️ **Đổi mật khẩu admin ngay sau lần đăng nhập đầu tiên!**

---

## 🤖 Cài đặt AI tạo câu hỏi tự động

Tính năng AI dùng **Claude API** (Anthropic) để phân tích tài liệu và tạo câu hỏi.

### Lấy API key miễn phí
1. Vào [console.anthropic.com](https://console.anthropic.com)
2. Đăng ký tài khoản (dùng Google hoặc Email)
3. Vào **API Keys** → nhấn **Create Key**
4. Sao chép key (bắt đầu bằng `sk-ant-...`)

### Nhập key vào hệ thống
1. Đăng nhập admin → chọn **⚙️ Cài đặt**
2. Dán API key → nhấn **Lưu cài đặt**
3. Nhấn **Kiểm tra kết nối** để xác nhận

### Sử dụng tính năng AI
1. Vào **📄 Tài liệu AI**
2. Chọn môn học + tải file lên (PDF/DOCX/TXT)
3. Nhấn **🤖 Tải lên & Tạo câu hỏi**
4. Chờ ~30 giây → câu hỏi tự động thêm vào ngân hàng đề

---

## 🛠️ Công nghệ sử dụng

**Backend:** Node.js · Express · SQLite (node:sqlite built-in) · JWT · bcrypt
**AI:** Claude Haiku (@anthropic-ai/sdk) · pdf-parse · mammoth
**Frontend:** HTML · CSS · Vanilla JavaScript
**File upload:** Multer

---

## 📁 Cấu trúc thư mục

```
thi-trac-nghiem-lop6/
├── server.js          # Backend API (Express + SQLite)
├── package.json
├── START.bat          # Khởi động nhanh (Windows)
├── public/
│   ├── index.html     # Trang đăng nhập
│   ├── student.html   # Trang học sinh
│   ├── admin.html     # Trang quản trị
│   ├── quiz.html      # Trang làm bài thi
│   └── style.css      # Giao diện
└── uploads/           # Thư mục chứa tài liệu (tự tạo)
```

---

## 🔒 Bảo mật

- Mật khẩu được mã hóa bằng **bcrypt**
- Xác thực bằng **JWT token** (hết hạn sau 7 ngày)
- File upload chỉ chấp nhận PDF/DOCX/TXT, tối đa 15MB
- API key Claude được lưu trong database, không xuất ra client

---

## 📝 Giấy phép

MIT License – Tự do sử dụng, chỉnh sửa và phân phối.

---

*Được xây dựng với ❤️ cho học sinh lớp 6 trường THCS Trần Phú, Kiến An, Hải Phòng*
