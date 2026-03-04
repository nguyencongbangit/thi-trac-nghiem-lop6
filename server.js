const express = require('express');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const app = express();
const PORT = 3030;
const JWT_SECRET = 'quiz-lop6-tranphu-kienan-haiphong-2025';
const DB_PATH = path.join(__dirname, 'quiz.db');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ─── File Upload Config ──────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + '-' + Math.random().toString(36).slice(2) + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.docx', '.doc', '.txt'];
    if (allowed.includes(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new Error('Chỉ chấp nhận file PDF, DOCX, DOC, TXT'));
  }
});

// ─── Database Setup ─────────────────────────────────────────────────────────
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student',
    name TEXT NOT NULL,
    class TEXT DEFAULT '',
    total_points INTEGER DEFAULT 0,
    quiz_count INTEGER DEFAULT 0,
    streak INTEGER DEFAULT 0,
    last_quiz_date TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    textbook TEXT DEFAULT '',
    icon TEXT DEFAULT '📖',
    color TEXT DEFAULT '#4F46E5',
    description TEXT DEFAULT '',
    sort_order INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT,
    correct TEXT NOT NULL,
    explanation TEXT DEFAULT '',
    difficulty INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS quiz_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    time_taken INTEGER DEFAULT 0,
    points_earned INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_id INTEGER NOT NULL,
    original_name TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_type TEXT NOT NULL,
    content TEXT DEFAULT '',
    status TEXT DEFAULT 'pending',
    error_msg TEXT DEFAULT '',
    question_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  );
`);

// Migration: add source_document_id to questions if not exists
try { db.exec('ALTER TABLE questions ADD COLUMN source_document_id INTEGER'); } catch {}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function q1(sql, ...params) { return db.prepare(sql).get(...params); }
function qAll(sql, ...params) { return db.prepare(sql).all(...params); }
function run(sql, ...params) { return db.prepare(sql).run(...params); }
function txRun(stmtSql, rows) {
  const stmt = db.prepare(stmtSql);
  db.exec('BEGIN');
  try { rows.forEach(r => stmt.run(...r)); db.exec('COMMIT'); }
  catch(e) { db.exec('ROLLBACK'); throw e; }
}

// ─── Seed Data ───────────────────────────────────────────────────────────────
function seedDatabase() {
  if (!q1('SELECT id FROM users WHERE username = ?', 'admin')) {
    run('INSERT INTO users (username,password,role,name) VALUES (?,?,?,?)',
      'admin', bcrypt.hashSync('Admin@123456', 10), 'admin', 'Quản trị viên');
    console.log('✅ Tài khoản admin: admin / Admin@123456');
  }
  if (q1('SELECT COUNT(*) as c FROM subjects').c === 0) {
    const subjects = [
      [1,'Toán học','Kết nối tri thức','📐','#4F46E5','Số học, Hình học, Đại số',1],
      [2,'Ngữ Văn','Kết nối tri thức','📚','#7C3AED','Đọc hiểu, Ngữ pháp, Tập làm văn',2],
      [3,'Tiếng Anh','Global Success','🌍','#0284C7','Vocabulary, Grammar, Reading',3],
      [4,'Khoa học tự nhiên','Kết nối tri thức','🔬','#059669','Vật lí, Hóa học, Sinh học',4],
      [5,'Lịch sử & Địa lý','Kết nối tri thức','🗺️','#D97706','Lịch sử và Địa lý',5],
      [6,'Tin học','Cánh Diều','💻','#0891B2','Tin học cơ bản, Lập trình',6],
      [7,'Công nghệ','Cánh Diều','⚙️','#DC2626','Công nghệ trong cuộc sống',7],
    ];
    // Note: subjects table has no id column in insert (auto)
    subjects.forEach(([,name,tb,icon,color,desc,ord]) =>
      run('INSERT INTO subjects (name,textbook,icon,color,description,sort_order) VALUES (?,?,?,?,?,?)', name,tb,icon,color,desc,ord));
    console.log('✅ Đã tạo 7 môn học');
    seedQuestions();
  }
}

function seedQuestions() {
  // [subject_id, content, a, b, c, d, correct, explanation, difficulty]
  const Q = [
    // ── TOÁN (1) ──────────────────────────────────────────────────────────
    [1,'Kết quả của phép tính 24 × 25 là bao nhiêu?','500','560','600','480','C','24 × 25 = 600',1],
    [1,'Số nào sau đây là bội của 6?','14','20','18','25','C','18 = 6 × 3',1],
    [1,'ƯCLN(12, 18) bằng bao nhiêu?','2','3','6','9','C','Ước chung lớn nhất của 12 và 18 là 6',1],
    [1,'BCNN(4, 6) bằng bao nhiêu?','8','12','18','24','B','BCNN(4,6) = 12 vì 12 = 4×3 = 6×2',1],
    [1,'Số đối của số nguyên −7 là:','7','−7','17','−17','A','Số đối của −7 là +7',1],
    [1,'Tính: (−3) + (−5) = ?','−8','8','−2','2','A','(−3)+(−5) = −8',1],
    [1,'Phân số 12/16 rút gọn đến tối giản bằng:','3/4','6/8','2/3','4/5','A','12÷4 / 16÷4 = 3/4',1],
    [1,'Chu vi hình chữ nhật có chiều dài 8cm, chiều rộng 5cm là:','13 cm','40 cm','26 cm','80 cm','C','C = 2×(8+5) = 26 cm',1],
    [1,'Diện tích hình vuông có cạnh 7cm là:','28 cm²','49 cm²','14 cm²','42 cm²','B','S = 7² = 49 cm²',1],
    [1,'Giá trị của biểu thức 3x + 5 khi x = 4 là:','17','19','12','15','A','3×4 + 5 = 17',2],
    [1,'Tìm x biết: 2x − 3 = 11','4','7','8','5','B','2x = 14 → x = 7',2],
    [1,'Góc bẹt có số đo bằng:','90°','120°','180°','360°','C','Góc bẹt = 180°',1],
    [1,'Tam giác đều có ba góc, mỗi góc bằng:','45°','60°','90°','120°','B','180 ÷ 3 = 60°',1],
    [1,'Tính: 2/3 + 1/4 = ?','3/7','8/12','11/12','3/12','C','8/12 + 3/12 = 11/12',2],
    [1,'Số 105 có bao nhiêu ước?','6','8','10','12','B','105=3×5×7, ước=(1+1)³=8',3],
    // ── NGỮ VĂN (2) ───────────────────────────────────────────────────────
    [2,'Từ nào sau đây là từ láy?','mưa gió','lung linh','sách vở','bàn ghế','B','"lung linh" là từ láy lặp âm đầu l',1],
    [2,'Câu "Trời đẹp quá!" thuộc kiểu câu gì?','Câu kể','Câu hỏi','Câu cảm thán','Câu cầu khiến','C','Câu cảm thán thể hiện cảm xúc',1],
    [2,'"Sách là người bạn tốt nhất." - Câu này dùng biện pháp tu từ gì?','So sánh','Nhân hóa','Ẩn dụ','Điệp ngữ','A','So sánh "sách" với "người bạn"',1],
    [2,'Trong câu "Bông hoa cúc nở vàng rực.", chủ ngữ là:','Bông hoa cúc','nở','vàng rực','hoa cúc nở','A','Chủ ngữ = Bông hoa cúc',1],
    [2,'Tác giả của bài thơ "Lượm" là ai?','Tố Hữu','Xuân Quỳnh','Hồ Chí Minh','Nguyễn Du','A','Tố Hữu sáng tác năm 1949',1],
    [2,'Dấu câu nào kết thúc câu cầu khiến?','Dấu chấm hỏi','Dấu chấm than','Dấu chấm','Dấu phẩy','B','Câu cầu khiến kết thúc bằng dấu !',1],
    [2,'"Mặt trời xuống biển như hòn lửa" dùng biện pháp tu từ gì?','Nhân hóa','Ẩn dụ','So sánh','Điệp ngữ','C','Có từ "như" → so sánh',1],
    [2,'"Bài học đường đời đầu tiên" trích từ tác phẩm nào?','Dế Mèn phiêu lưu ký','Đất rừng phương Nam','Quê nội','Tuổi thơ dữ dội','A','Tác phẩm của nhà văn Tô Hoài',1],
    [2,'Từ "chạy" trong "Đồng hồ chạy đúng giờ" được dùng theo nghĩa gì?','Nghĩa gốc','Nghĩa chuyển','Nghĩa bóng','Đồng âm','B','Nghĩa chuyển từ hoạt động của đồng hồ',2],
    [2,'Từ ghép đẳng lập là từ ghép mà các tiếng:','Tiếng trước bổ nghĩa sau','Bình đẳng về ngữ pháp','Chỉ có hai tiếng','Đều là Hán Việt','B','Ví dụ: sách vở, bàn ghế',2],
    // ── TIẾNG ANH (3) ─────────────────────────────────────────────────────
    [3,'Choose the correct form: "She ___ to school every day."','go','goes','going','gone','B','She + V-s/es (Simple Present)',1],
    [3,'What is the plural of "child"?','childs','childes','children','childrens','C','"children" là dạng số nhiều bất quy tắc',1],
    [3,'"Delicious" có nghĩa là gì trong tiếng Việt?','Đắt tiền','Thơm ngon','Đẹp','Lớn','B','"Delicious" = thơm ngon',1],
    [3,'Choose: "There ___ a book on the table."','are','is','be','am','B','"There is" + danh từ số ít',1],
    [3,'What is the opposite of "cheap"?','expensive','big','ugly','slow','A','"expensive" (đắt) ≠ "cheap" (rẻ)',1],
    [3,'"My school has a ___ where students can read books."','cinema','library','stadium','factory','B','"library" = thư viện',1],
    [3,'Complete: "What ___ you do last weekend?"','do','does','did','are','C','Simple Past dùng "did"',1],
    [3,'Which sentence is correct?','I am going to school yesterday.','She go to the market now.','We played football last Sunday.','They is happy.','C','"Played" đúng với Simple Past',2],
    [3,'"Cloudy" describes the:','food','weather','person','sport','B','"Cloudy" = nhiều mây → thời tiết',1],
    [3,'Choose the correct preposition: "I live ___ 25 Tran Phu Street."','in','on','at','by','C','Địa chỉ cụ thể dùng "at"',2],
    [3,'"How often" được dùng để hỏi về điều gì?','Số lượng','Tần suất','Giá cả','Khoảng cách','B','"How often" = Bao lâu một lần?',1],
    [3,'Chọn từ điền: "She is ___ than her sister."','tall','more tall','taller','tallest','C','So sánh hơn: + er → taller',1],
    // ── KHTN (4) ──────────────────────────────────────────────────────────
    [4,'Đơn vị đo khối lượng trong hệ SI là:','Gam (g)','Kilogam (kg)','Tấn (t)','Miligam (mg)','B','Đơn vị cơ bản là kilogam (kg)',1],
    [4,'Nước đóng băng là quá trình:','Bay hơi','Nóng chảy','Đông đặc','Ngưng tụ','C','Đông đặc: lỏng → rắn',1],
    [4,'Oxy chiếm khoảng bao nhiêu % thể tích không khí?','78%','21%','1%','50%','B','Không khí: ~78% N₂, ~21% O₂',1],
    [4,'Tế bào là đơn vị cơ bản của:','Hóa học','Vật lý','Sự sống','Toán học','C','Tế bào = đơn vị cấu trúc sự sống',1],
    [4,'Lực nào giữ các vật không nổi lên khỏi Trái Đất?','Lực ma sát','Lực hấp dẫn','Lực đàn hồi','Lực từ','B','Trọng lực = lực hấp dẫn của Trái Đất',1],
    [4,'Quang hợp ở thực vật cần:','Nước và muối khoáng','Ánh sáng, nước và CO₂','Chỉ cần ánh sáng','O₂ và glucose','B','CO₂ + H₂O + ánh sáng → glucose + O₂',1],
    [4,'Nhiệt kế hoạt động dựa trên tính chất nào?','Dẫn điện','Giãn nở vì nhiệt','Từ tính','Phát sáng','B','Chất lỏng giãn nở khi nóng',1],
    [4,'Nước có công thức hóa học là:','H₂O₂','HO','H₂O','OH₂','C','2 Hydro + 1 Oxy = H₂O',1],
    [4,'Vật nào sau đây dẫn điện tốt?','Gỗ','Nhựa','Thủy tinh','Đồng','D','Kim loại như đồng dẫn điện tốt',1],
    [4,'Bộ phận nào hút nước và muối khoáng?','Lá','Thân','Rễ','Hoa','C','Rễ có lông hút hấp thụ nước từ đất',1],
    // ── LỊCH SỬ & ĐỊA LÝ (5) ─────────────────────────────────────────────
    [5,'Kinh đô của Đại Cồ Việt (nhà Đinh) đặt ở đâu?','Hà Nội','Hoa Lư (Ninh Bình)','Huế','Thanh Hóa','B','Đinh Tiên Hoàng lập kinh đô Hoa Lư',1],
    [5,'Lý Công Uẩn dời đô về Thăng Long vào năm nào?','938','968','1009','1010','D','Năm 1010, dời đô ra Thăng Long',1],
    [5,'Sông nào dài nhất Việt Nam?','Sông Hồng','Sông Mê Công','Sông Cửu Long','Sông Đà','B','Sông Mê Công dài ~4.880 km',1],
    [5,'Việt Nam nằm ở khu vực nào của châu Á?','Đông Á','Nam Á','Đông Nam Á','Trung Á','C','Việt Nam thuộc Đông Nam Á',1],
    [5,'Thành phố Hải Phòng nằm ở vùng nào?','Đồng bằng sông Cửu Long','Tây Nguyên','Đồng bằng sông Hồng','Bắc Trung Bộ','C','Hải Phòng thuộc ĐBSH',1],
    [5,'Dãy Trường Sơn chạy theo hướng nào?','Đông - Tây','Bắc - Nam','Đông Bắc - Tây Nam','Tây Bắc - Đông Nam','B','Trường Sơn chạy theo hướng Bắc - Nam',1],
    [5,'Ai lãnh đạo khởi nghĩa Lam Sơn chống quân Minh?','Lý Thường Kiệt','Trần Hưng Đạo','Lê Lợi','Nguyễn Huệ','C','Lê Lợi khởi nghĩa Lam Sơn 1418-1427',1],
    [5,'Trận Bạch Đằng năm 938 do ai lãnh đạo?','Lý Thường Kiệt','Trần Hưng Đạo','Ngô Quyền','Đinh Bộ Lĩnh','C','Ngô Quyền đánh bại quân Nam Hán năm 938',1],
    // ── TIN HỌC (6) ───────────────────────────────────────────────────────
    [6,'CPU viết tắt của từ nào?','Computer Processing Unit','Central Processing Unit','Common Program Unit','Control Power Unit','B','CPU = Central Processing Unit',1],
    [6,'Phần mềm Microsoft Word dùng để:','Vẽ đồ họa','Soạn thảo văn bản','Xử lý bảng tính','Lập trình','B','Word là phần mềm soạn thảo văn bản',1],
    [6,'Đơn vị lưu trữ nhỏ nhất là:','Byte','Kilobyte','Bit','Megabyte','C','Bit là đơn vị nhỏ nhất, giá trị 0 hoặc 1',1],
    [6,'1 Kilobyte (KB) bằng bao nhiêu Byte?','100 Byte','512 Byte','1000 Byte','1024 Byte','D','1 KB = 1024 Byte (2¹⁰)',1],
    [6,'Phần mở rộng .docx thuộc loại file nào?','File ảnh','File âm thanh','File văn bản Word','File video','C','.docx = định dạng Microsoft Word',1],
    [6,'Internet là gì?','Một phần mềm','Mạng máy tính toàn cầu','Một hãng máy tính','Hệ điều hành','B','Internet = mạng kết nối toàn cầu',1],
    [6,'Phím tắt Ctrl + C dùng để:','Cắt','Dán','Sao chép','Lưu file','C','Ctrl+C = Copy (Sao chép)',1],
    [6,'Scratch là ngôn ngữ lập trình dành cho:','Chuyên gia','Trẻ em và người mới học','Chỉ người lớn','Kỹ sư phần mềm','B','Scratch do MIT phát triển cho trẻ em',1],
    // ── CÔNG NGHỆ (7) ─────────────────────────────────────────────────────
    [7,'Sản phẩm thủ công được làm chủ yếu bằng:','Máy móc tự động','Đôi tay con người','Robot','Dây chuyền','B','Thủ công = làm bằng tay',1],
    [7,'Quy trình làm gốm: bước đầu tiên là gì?','Nung gốm','Trang trí','Chuẩn bị đất sét','Tạo hình','C','Chuẩn bị đất → Tạo hình → Trang trí → Nung',1],
    [7,'Nhà ở của con người có chức năng chính là:','Nơi sản xuất','Nơi trú ẩn và sinh hoạt','Nơi buôn bán','Nơi học tập','B','Nhà ở = trú ẩn, nghỉ ngơi, sinh hoạt',1],
    [7,'Vải cotton được làm từ:','Lông cừu','Cây bông vải','Tơ tằm','Sợi nhân tạo','B','Cotton = sợi từ cây bông vải',1],
    [7,'Khi dùng bếp gas, hành động nào KHÔNG AN TOÀN?','Kiểm tra van trước khi dùng','Để bếp gần vật dễ cháy','Khóa van sau khi nấu','Lắp ở nơi thông gió','B','Không để bếp gas gần vật dễ cháy!',1],
  ];

  txRun(
    'INSERT INTO questions (subject_id,content,option_a,option_b,option_c,option_d,correct,explanation,difficulty) VALUES (?,?,?,?,?,?,?,?,?)',
    Q
  );
  console.log(`✅ Đã tạo ${Q.length} câu hỏi mẫu`);
}

seedDatabase();

// ─── Middleware ───────────────────────────────────────────────────────────────
function auth(req, res, next) {
  const token = (req.headers.authorization || '').split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Chưa đăng nhập' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(403).json({ error: 'Phiên đăng nhập hết hạn' }); }
}
function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Chỉ admin mới có quyền này' });
  next();
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Vui lòng nhập đầy đủ thông tin' });
  const user = q1('SELECT * FROM users WHERE username = ?', username.trim());
  if (!user || !bcrypt.compareSync(password, user.password))
    return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng' });
  const token = jwt.sign({ id: user.id, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
  const { password: _, ...safe } = user;
  res.json({ token, user: safe });
});

app.get('/api/auth/me', auth, (req, res) => {
  res.json(q1('SELECT id,username,role,name,class,total_points,quiz_count,streak FROM users WHERE id=?', req.user.id));
});

// ─── Subjects ────────────────────────────────────────────────────────────────
app.get('/api/subjects', auth, (req, res) => {
  res.json(qAll('SELECT s.*,(SELECT COUNT(*) FROM questions WHERE subject_id=s.id) as question_count FROM subjects s ORDER BY s.sort_order'));
});

// ─── Quiz ─────────────────────────────────────────────────────────────────────
app.get('/api/quiz/start', auth, (req, res) => {
  const { subject_id, count = 10 } = req.query;
  if (!subject_id) return res.status(400).json({ error: 'Vui lòng chọn môn học' });
  const rows = qAll('SELECT * FROM questions WHERE subject_id=? ORDER BY RANDOM() LIMIT ?', Number(subject_id), Number(count));
  if (!rows.length) return res.status(404).json({ error: 'Môn này chưa có câu hỏi. Admin vui lòng thêm câu hỏi.' });

  const questions = rows.map(q => {
    const opts = [
      { key: 'A', text: q.option_a }, { key: 'B', text: q.option_b }, { key: 'C', text: q.option_c },
      ...(q.option_d ? [{ key: 'D', text: q.option_d }] : []),
    ];
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    const correctText = q[`option_${q.correct.toLowerCase()}`];
    const newCorrect = opts.find(o => o.text === correctText).key;
    return { id: q.id, content: q.content, explanation: q.explanation, difficulty: q.difficulty, options: opts, correct: newCorrect };
  });
  res.json({ questions, subject_id: Number(subject_id) });
});

app.post('/api/quiz/submit', auth, (req, res) => {
  const { subject_id, score, total, time_taken } = req.body;
  const pct = Math.round((score / total) * 100);
  let pts = pct;
  if (pct === 100) pts = Math.min(150, pts + 50);
  if (time_taken > 0 && time_taken < total * 8) pts = Math.round(pts * 1.1);

  run('INSERT INTO quiz_sessions (student_id,subject_id,score,total,time_taken,points_earned) VALUES (?,?,?,?,?,?)',
    req.user.id, subject_id, score, total, time_taken || 0, pts);

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const u = q1('SELECT last_quiz_date,streak FROM users WHERE id=?', req.user.id);
  const newStreak = u.last_quiz_date === yesterday ? u.streak + 1 : (u.last_quiz_date === today ? u.streak : 1);
  run('UPDATE users SET total_points=total_points+?,quiz_count=quiz_count+1,streak=?,last_quiz_date=? WHERE id=?',
    pts, newStreak, today, req.user.id);
  res.json({ points_earned: pts, percentage: pct });
});

// ─── Student ──────────────────────────────────────────────────────────────────
app.get('/api/results/my', auth, (req, res) => {
  res.json(qAll(`SELECT qs.*,s.name as subject_name,s.icon as subject_icon,s.color as subject_color
    FROM quiz_sessions qs JOIN subjects s ON qs.subject_id=s.id
    WHERE qs.student_id=? ORDER BY qs.created_at DESC LIMIT 30`, req.user.id));
});

app.get('/api/leaderboard', auth, (req, res) => {
  res.json(qAll('SELECT id,name,class,total_points,quiz_count,streak FROM users WHERE role=? ORDER BY total_points DESC LIMIT 20', 'student'));
});

app.get('/api/stats/my', auth, (req, res) => {
  res.json(qAll(`SELECT s.name,s.icon,s.color,COUNT(*) as attempts,
    ROUND(AVG(qs.score*100.0/qs.total),1) as avg_pct,MAX(qs.score*100/qs.total) as best_pct
    FROM quiz_sessions qs JOIN subjects s ON qs.subject_id=s.id
    WHERE qs.student_id=? GROUP BY s.id`, req.user.id));
});

// ─── Admin: Questions ─────────────────────────────────────────────────────────
app.get('/api/questions', auth, adminOnly, (req, res) => {
  const { subject_id } = req.query;
  res.json(subject_id
    ? qAll('SELECT q.*,s.name as subject_name FROM questions q JOIN subjects s ON q.subject_id=s.id WHERE q.subject_id=? ORDER BY q.id DESC', Number(subject_id))
    : qAll('SELECT q.*,s.name as subject_name FROM questions q JOIN subjects s ON q.subject_id=s.id ORDER BY q.id DESC'));
});

app.post('/api/questions', auth, adminOnly, (req, res) => {
  const { subject_id, content, option_a, option_b, option_c, option_d, correct, explanation, difficulty } = req.body;
  if (!subject_id || !content || !option_a || !option_b || !option_c || !correct)
    return res.status(400).json({ error: 'Thiếu thông tin bắt buộc' });
  const r = run('INSERT INTO questions (subject_id,content,option_a,option_b,option_c,option_d,correct,explanation,difficulty) VALUES (?,?,?,?,?,?,?,?,?)',
    subject_id, content.trim(), option_a.trim(), option_b.trim(), option_c.trim(), option_d?.trim() || null, correct.toUpperCase(), explanation?.trim() || '', difficulty || 1);
  res.json({ success: true, id: r.lastInsertRowid });
});

app.put('/api/questions/:id', auth, adminOnly, (req, res) => {
  const { content, option_a, option_b, option_c, option_d, correct, explanation, difficulty } = req.body;
  run('UPDATE questions SET content=?,option_a=?,option_b=?,option_c=?,option_d=?,correct=?,explanation=?,difficulty=? WHERE id=?',
    content, option_a, option_b, option_c, option_d || null, correct.toUpperCase(), explanation || '', difficulty || 1, req.params.id);
  res.json({ success: true });
});

app.delete('/api/questions/:id', auth, adminOnly, (req, res) => {
  run('DELETE FROM questions WHERE id=?', req.params.id);
  res.json({ success: true });
});

app.post('/api/questions/import', auth, adminOnly, (req, res) => {
  const { questions } = req.body;
  if (!Array.isArray(questions) || !questions.length) return res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
  txRun('INSERT INTO questions (subject_id,content,option_a,option_b,option_c,option_d,correct,explanation,difficulty) VALUES (?,?,?,?,?,?,?,?,?)',
    questions.map(q => [q.subject_id, q.content, q.option_a, q.option_b, q.option_c, q.option_d || null, q.correct, q.explanation || '', q.difficulty || 1]));
  res.json({ success: true, imported: questions.length });
});

// ─── Admin: Students ──────────────────────────────────────────────────────────
app.get('/api/students', auth, adminOnly, (req, res) => {
  res.json(qAll('SELECT id,username,name,class,total_points,quiz_count,streak,created_at FROM users WHERE role=? ORDER BY total_points DESC', 'student'));
});

app.post('/api/students', auth, adminOnly, (req, res) => {
  const { username, password, name, class: cls } = req.body;
  if (!username || !password || !name) return res.status(400).json({ error: 'Thiếu thông tin' });
  try {
    const r = run('INSERT INTO users (username,password,role,name,class) VALUES (?,?,?,?,?)',
      username.trim(), bcrypt.hashSync(password, 10), 'student', name.trim(), cls || '');
    res.json({ success: true, id: r.lastInsertRowid });
  } catch(e) {
    res.status(400).json({ error: e.message.includes('UNIQUE') ? 'Tên đăng nhập đã tồn tại' : e.message });
  }
});

app.put('/api/students/:id', auth, adminOnly, (req, res) => {
  const { name, class: cls, password } = req.body;
  if (password) run('UPDATE users SET name=?,class=?,password=? WHERE id=?', name, cls || '', bcrypt.hashSync(password, 10), req.params.id);
  else run('UPDATE users SET name=?,class=? WHERE id=?', name, cls || '', req.params.id);
  res.json({ success: true });
});

app.delete('/api/students/:id', auth, adminOnly, (req, res) => {
  run('DELETE FROM users WHERE id=? AND role=?', req.params.id, 'student');
  res.json({ success: true });
});

app.get('/api/results/all', auth, adminOnly, (req, res) => {
  res.json(qAll(`SELECT qs.*,u.name as student_name,u.class,s.name as subject_name,s.icon
    FROM quiz_sessions qs JOIN users u ON qs.student_id=u.id JOIN subjects s ON qs.subject_id=s.id
    ORDER BY qs.created_at DESC LIMIT 200`));
});

// ─── Text Extraction ──────────────────────────────────────────────────────────
async function extractText(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.txt') return fs.readFileSync(filePath, 'utf8');
  if (ext === '.pdf') {
    const pdfParse = require('pdf-parse');
    const data = await pdfParse(fs.readFileSync(filePath));
    return data.text;
  }
  if (ext === '.docx' || ext === '.doc') {
    const mammoth = require('mammoth');
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  }
  throw new Error('Định dạng file không được hỗ trợ');
}

// ─── AI Question Generation ───────────────────────────────────────────────────
async function generateQuestionsFromText(text, subjectName, count, apiKey) {
  const Anthropic = require('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey });

  // Chunk text if too long (keep each chunk under 8000 chars)
  const chunkSize = 7500;
  const chunks = [];
  for (let i = 0; i < text.length; i += chunkSize) chunks.push(text.slice(i, i + chunkSize));

  const perChunk = Math.ceil(count / chunks.length);
  const allQuestions = [];

  for (const chunk of chunks) {
    const needed = Math.min(perChunk, count - allQuestions.length);
    if (needed <= 0) break;

    const prompt = `Bạn là giáo viên giỏi môn ${subjectName} tại trường THCS Trần Phú, Kiến An, Hải Phòng.
Dựa vào nội dung tài liệu dưới đây, hãy tạo ${needed} câu hỏi trắc nghiệm bằng tiếng Việt phù hợp với học sinh lớp 6.

Yêu cầu:
- Mỗi câu có đúng 4 đáp án (A, B, C, D), chỉ 1 đáp án đúng
- Câu hỏi rõ ràng, không mơ hồ, sát với nội dung tài liệu
- Giải thích ngắn gọn tại sao đó là đáp án đúng
- Phân bố: 50% dễ (difficulty:1), 30% trung bình (difficulty:2), 20% khó (difficulty:3)

Trả về CHỈ một mảng JSON, không có bất kỳ text nào khác:
[
  {
    "content": "Câu hỏi?",
    "option_a": "Đáp án A",
    "option_b": "Đáp án B",
    "option_c": "Đáp án C",
    "option_d": "Đáp án D",
    "correct": "A",
    "explanation": "Giải thích ngắn gọn",
    "difficulty": 1
  }
]

Nội dung tài liệu:
${chunk}`;

    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }]
    });

    const raw = message.content[0].text;
    const match = raw.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('AI không trả về đúng định dạng JSON');
    const parsed = JSON.parse(match[0]);
    allQuestions.push(...parsed);
  }

  return allQuestions.slice(0, count);
}

// ─── Settings Routes ──────────────────────────────────────────────────────────
app.get('/api/settings', auth, adminOnly, (req, res) => {
  const rows = qAll('SELECT key, value FROM settings');
  const obj = {};
  rows.forEach(r => { obj[r.key] = r.key === 'anthropic_api_key' ? '***' : r.value; });
  res.json(obj);
});

app.post('/api/settings', auth, adminOnly, (req, res) => {
  const { anthropic_api_key, questions_per_gen } = req.body;
  if (anthropic_api_key && anthropic_api_key !== '***') {
    db.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run('anthropic_api_key', anthropic_api_key.trim());
  }
  if (questions_per_gen) {
    db.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run('questions_per_gen', String(parseInt(questions_per_gen) || 15));
  }
  res.json({ success: true });
});

app.post('/api/settings/test', auth, adminOnly, async (req, res) => {
  const key = q1("SELECT value FROM settings WHERE key='anthropic_api_key'")?.value;
  if (!key) return res.status(400).json({ error: 'Chưa có API key' });
  try {
    const Anthropic = require('@anthropic-ai/sdk');
    const client = new Anthropic({ apiKey: key });
    await client.messages.create({ model: 'claude-haiku-4-5-20251001', max_tokens: 10, messages: [{ role: 'user', content: 'Hi' }] });
    res.json({ success: true, message: 'Kết nối Claude API thành công! ✅' });
  } catch(e) {
    res.status(400).json({ error: 'Lỗi: ' + e.message });
  }
});

// ─── Document Routes ──────────────────────────────────────────────────────────
app.get('/api/documents', auth, adminOnly, (req, res) => {
  res.json(qAll(`SELECT d.*, s.name as subject_name, s.icon as subject_icon, s.color as subject_color
    FROM documents d JOIN subjects s ON d.subject_id = s.id
    ORDER BY d.created_at DESC`));
});

app.post('/api/documents/upload', auth, adminOnly, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Không có file nào được tải lên' });
  const { subject_id } = req.body;
  if (!subject_id) return res.status(400).json({ error: 'Vui lòng chọn môn học' });

  const filePath = req.file.path;
  let content = '';
  try {
    content = await extractText(filePath);
  } catch(e) {
    fs.unlinkSync(filePath);
    return res.status(400).json({ error: 'Không thể đọc file: ' + e.message });
  }

  if (!content.trim()) {
    fs.unlinkSync(filePath);
    return res.status(400).json({ error: 'File không có nội dung văn bản' });
  }

  const r = run('INSERT INTO documents (subject_id,original_name,filename,file_type,content,status) VALUES (?,?,?,?,?,?)',
    subject_id, req.file.originalname, req.file.filename,
    path.extname(req.file.originalname).toLowerCase().slice(1),
    content, 'pending');

  res.json({ success: true, id: r.lastInsertRowid, chars: content.length });
});

app.delete('/api/documents/:id', auth, adminOnly, (req, res) => {
  const doc = q1('SELECT * FROM documents WHERE id=?', req.params.id);
  if (!doc) return res.status(404).json({ error: 'Không tìm thấy tài liệu' });
  // Delete physical file
  const fp = path.join(UPLOADS_DIR, doc.filename);
  if (fs.existsSync(fp)) fs.unlinkSync(fp);
  // Delete generated questions from this doc
  run('DELETE FROM questions WHERE source_document_id=?', req.params.id);
  run('DELETE FROM documents WHERE id=?', req.params.id);
  res.json({ success: true });
});

app.post('/api/documents/:id/generate', auth, adminOnly, async (req, res) => {
  const doc = q1('SELECT * FROM documents WHERE id=?', req.params.id);
  if (!doc) return res.status(404).json({ error: 'Không tìm thấy tài liệu' });
  if (!doc.content) return res.status(400).json({ error: 'Tài liệu không có nội dung' });

  const apiKey = q1("SELECT value FROM settings WHERE key='anthropic_api_key'")?.value;
  if (!apiKey) return res.status(400).json({ error: 'Chưa cài đặt Claude API Key. Vào ⚙️ Cài đặt để nhập key.' });

  const subject = q1('SELECT * FROM subjects WHERE id=?', doc.subject_id);
  const countSetting = q1("SELECT value FROM settings WHERE key='questions_per_gen'")?.value;
  const count = parseInt(req.body.count || countSetting || 15);

  run("UPDATE documents SET status='processing', error_msg='' WHERE id=?", req.params.id);

  // Run async – respond immediately so UI can poll
  res.json({ success: true, message: 'Đang tạo câu hỏi, vui lòng chờ...' });

  try {
    const questions = await generateQuestionsFromText(doc.content, subject.name, count, apiKey);
    txRun(
      'INSERT INTO questions (subject_id,content,option_a,option_b,option_c,option_d,correct,explanation,difficulty,source_document_id) VALUES (?,?,?,?,?,?,?,?,?,?)',
      questions.map(q => [doc.subject_id, q.content, q.option_a, q.option_b, q.option_c, q.option_d || null,
        q.correct.toUpperCase(), q.explanation || '', q.difficulty || 1, doc.id])
    );
    run("UPDATE documents SET status='done', question_count=question_count+? WHERE id=?", questions.length, doc.id);
    console.log(`✅ Tài liệu [${doc.original_name}]: tạo ${questions.length} câu hỏi`);
  } catch(e) {
    run("UPDATE documents SET status='error', error_msg=? WHERE id=?", e.message, doc.id);
    console.error(`❌ Lỗi tạo câu hỏi từ [${doc.original_name}]:`, e.message);
  }
});

app.get('/api/documents/:id/status', auth, adminOnly, (req, res) => {
  const doc = q1('SELECT id,status,error_msg,question_count FROM documents WHERE id=?', req.params.id);
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('\n╔══════════════════════════════════════════════════════╗');
  console.log('║  🎓 HỆ THỐNG THI TRẮC NGHIỆM LỚP 6                  ║');
  console.log('║  Trường THCS Trần Phú - Kiến An - Hải Phòng          ║');
  console.log('╠══════════════════════════════════════════════════════╣');
  console.log(`║  🌐 Mở trình duyệt: http://localhost:${PORT}             ║`);
  console.log('║  👤 Admin: admin / Admin@123456                       ║');
  console.log('╚══════════════════════════════════════════════════════╝\n');
});
