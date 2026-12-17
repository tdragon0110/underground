# UG Optimizer — app trên máy tính (offline)

## UGOptimizer.exe — giao diện giống web (khuyên dùng)
1. Giải nén `UGOptimizer.exe` ra một thư mục bất kỳ.
2. Lưu file game `app.xxxxxxxxxx.js` vào **Downloads** (như mọi lần) hoặc để cạnh `UGOptimizer.exe`.
3. **Bấm đúp `UGOptimizer.exe`.** Nếu Windows hiện “Windows protected your PC” → *More info* → *Run anyway* (file chưa ký số).
4. Một cửa sổ mở ra, giao diện y như trang web (3 tab). App **tự nạp file game mới nhất**; không cần chọn file.
5. Đóng cửa sổ là app tự tắt.

- Không có màn hình đen. Cửa sổ dùng Edge (có sẵn trên Windows) ở chế độ ứng dụng; không có Edge thì dùng Chrome.
- App chỉ chạy trên máy bạn (địa chỉ `127.0.0.1`), không kết nối Internet, không đụng tới tài khoản hay save game.
- Dữ liệu của app (danh sách Pokémon, kết quả, bộ nhớ đệm) nằm ở `%LOCALAPPDATA%\UGOptimizer`. Xóa thư mục này là xóa sạch app.
- Danh sách Pokémon của app tách riêng với trang web: muốn chuyển qua, trên web bấm **Xuất** ở tab 1, rồi trong app bấm **Nhập** và dán.

---

# ugopt — bản dòng lệnh (cho ai cần chạy tự động)

Dùng **đúng thuật toán của web** (file `core/ugcore.js`), nhưng chạy trực tiếp trên máy: không cần mở trình duyệt, dùng được tất cả các nhân CPU, và lưu kết quả vào file để lần sau chạy rất nhanh.

- Không kết nối mạng, không đăng nhập, không đụng tới tài khoản game.
- File game (`app.*.js`) bạn tự lưu từ trình duyệt; app chỉ đọc nó trên máy bạn.

## Cách 1 — file `ugopt.exe` (Windows, không cần cài gì)
1. Giải nén `ugopt.exe` vào thư mục **Downloads** (cùng chỗ với file game `app.xxxx.js`), hoặc để file game cạnh `ugopt.exe`.
2. Trên web: tab 1 → bỏ tick các con đã đi hôm nay → bấm **Xuất danh sách** (danh sách được copy vào clipboard).
3. **Bấm đúp `ugopt.exe`.** Nếu Windows hiện “Windows protected your PC” → bấm *More info* → *Run anyway* (file chưa ký số).
4. Làm theo màn hình: nhấn Enter để lấy danh sách vừa copy → gõ biome, ví dụ `flooded:1,tunnels:1,crystal:1` (để trống = tự xếp 10 đội) → chờ kết quả → nhấn Enter để đóng.

Lần sau app nhớ danh sách (`pc.json`) và kết quả đã chạy (`ugcache.json`) nên nhanh hơn nhiều. Muốn dùng danh sách mới thì gõ `c` khi được hỏi.

Dùng dòng lệnh (tùy chọn): `ugopt.exe --bundle app.4a1547283b.js --roster pc.json --plan flooded:1,tunnels:1,crystal:1`

## Cách 2 — chạy bằng Node.js (18 trở lên)
```
node cli/ugopt.js --bundle app.4a1547283b.js --roster pc.json --plan flooded:1,tunnels:1,crystal:1
```

## Tùy chọn
| Tùy chọn | Ý nghĩa | Mặc định |
|---|---|---|
| `--plan flooded:1,tunnels:1,crystal:1` | số đội cho từng biome (tunnels = galleries) | tự chọn biome |
| `--teams 10 --cap 3` | số đội, tối đa mỗi biome (khi không có `--plan`) | 10, 3 |
| `--from 150` | tầng bắt đầu (từ 150 mới có Géode suprême) | 150 |
| `--runs 30` | số chuyến mỗi đội khi xếp | 30 |
| `--validate 200` | kiểm lại các đội cuối bằng chuyến mới | 200 |
| `--threads N` | số luồng | số nhân − 1 |
| `--minrank 5` | chỉ dùng con từ rank này | 0 |
| `--cache ugcache.json` | file lưu kết quả (lần sau nhanh hơn) | `ugcache.json` |
| `--shiny 16` | bản shiny mạnh hơn bản thường 16% (giống ô cài đặt trên web) | không cộng |
| `--seeds teams.json` | đội gợi ý sẵn `[{th, mons:[[id,shiny],…]}]`, được chạy kỹ ngay | — |
| `--out ketqua.json` | lưu kết quả ra file | — |

Biome: `flooded`, `volcanic`, `crystal`, `dark`, `ancient`, `galleries` (= Tunnels).

Luật xếp đội: mỗi con chỉ đi 1 đội; mỗi đội 3 loài khác nhau, **chỉ 1 Mega**; Kyurem đen không chung đội với Zekrom hay Kyurem trắng; Kyurem trắng không chung đội với Reshiram (shiny hay thường đều vậy).

Mục tiêu: tổng **Géode suprême kỳ vọng** cao nhất (bắt đầu dưới tầng 150 thì theo tổng số tầng). Ứng viên gồm đội mạnh khi chạy thử và đội khắc được cả biome (Pokémon hoang dã + Gardien); mọi đội được so trên cùng chuỗi ngẫu nhiên; khi chỉ cần ít đội, các đội dẫn đầu được chạy 100 lần trước khi chọn.
