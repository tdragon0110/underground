# Underground Simulator (offline)

Công cụ mô phỏng Underground chạy hoàn toàn trong trình duyệt.

- Trang không gửi bất kỳ dữ liệu nào ra ngoài: chính sách CSP `connect-src 'none'` chặn mọi kết nối mạng.
- File game phải tự nạp từ máy (tab 1). File chỉ được lưu trong trình duyệt của bạn (IndexedDB) và không được tải lên đây.
- Không đăng nhập, không dùng tài khoản game.

Mở trang: xem mục **Pages** của repo này.


## App chạy trên máy (cùng thuật toán)

Xem thư mục `cli/` (hướng dẫn trong `cli/README.md`). Thuật toán dùng chung nằm ở `core/ugcore.js`; web nhúng đúng file này khi build.
