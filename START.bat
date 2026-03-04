@echo off
chcp 65001 >nul
title Thi Trac Nghiem Lop 6 - THCS Tran Phu

echo.
echo  ╔══════════════════════════════════════════════════════╗
echo  ║   🎓 HỆ THỐNG THI TRẮC NGHIỆM LỚP 6                 ║
echo  ║   Trường THCS Trần Phú - Kiến An - Hải Phòng         ║
echo  ╚══════════════════════════════════════════════════════╝
echo.

cd /d "%~dp0"

:: Check Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo  ❌ Chưa cài Node.js! Tải tại: https://nodejs.org
    pause
    exit /b 1
)

:: Install dependencies if needed
if not exist "node_modules\express" (
    echo  📦 Đang cài đặt các gói phần mềm cần thiết...
    echo     (Chỉ cần làm lần đầu, mất khoảng 1-2 phút)
    echo.
    npm install
    if errorlevel 1 (
        echo  ❌ Lỗi cài đặt! Kiểm tra kết nối internet.
        pause
        exit /b 1
    )
    echo.
)

echo  ✅ Đang khởi động hệ thống...
echo  🌐 Mở trình duyệt tại: http://localhost:3030
echo  👤 Admin: admin / Admin@123456
echo.
echo  (Nhấn Ctrl+C để tắt)
echo.

:: Open browser after 2 seconds
start /b cmd /c "timeout /t 2 >nul && start http://localhost:3030"

node server.js

pause
