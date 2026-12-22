# UG Optimizer — app trên máy tính (offline)

1. Giải nén `UGOptimizer.exe` ra một thư mục bất kỳ.
2. Lưu file game `app.xxxxxxxxxx.js` vào **Downloads** hoặc để cạnh `UGOptimizer.exe`.
3. **Bấm đúp `UGOptimizer.exe`.** Nếu Windows hiện “Windows protected your PC” → *More info* → *Run anyway* (file chưa ký số).
4. Cửa sổ giống hệt trang web mở ra và tự nạp file game mới nhất. Đóng cửa sổ là app tự tắt.

- Chỉ chạy trên máy bạn (`127.0.0.1`), không kết nối Internet, không đụng tới tài khoản hay save game.
- Dữ liệu nằm ở `%LOCALAPPDATA%\UGOptimizer`; xóa thư mục này là xóa sạch.
- Danh sách Pokémon tách riêng với trang web: muốn chuyển qua, bấm **Xuất** ở tab 1 trên web rồi **Nhập** trong app.

## Bản dòng lệnh (Node.js 18 trở lên)
```
node cli/ugopt.js --bundle app.xxxx.js --roster pc.json --plan flooded:1,tunnels:1,crystal:1
```
`--teams 10 --cap 3` · `--from 150` · `--runs 200` · `--shiny 16` · `--night` · `--region kalos` · `--minrank 0` · `--threads N` · `--seeds teams.json` · `--out ketqua.json`. Gõ `--help` để xem giải thích.
