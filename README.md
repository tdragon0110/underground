# Underground Simulator (offline)

Mô phỏng và xếp đội Underground, chạy hoàn toàn trên máy bạn.

- Trang không gửi dữ liệu ra ngoài: chính sách CSP `connect-src 'none'` chặn mọi kết nối mạng. Không đăng nhập, không đụng tới tài khoản game.
- File game (`app.*.js`) do bạn tự nạp ở tab 1, chỉ lưu trong trình duyệt của bạn, không được tải lên đây.

## Cấu trúc
| File | Việc |
|---|---|
| `core/ugshim.js` | môi trường giả để chạy file game trong luồng phụ (không trang web, không mạng, xúc xắc có hạt giống) |
| `core/ugengine.js` | gọi bộ máy thật của game; đối chiếu bộ máy nhanh; chỉ số, Gardien, đồ rơi kỳ vọng |
| `core/ugfast.js` | bộ máy nhanh: cùng công thức, cùng thứ tự tung xúc xắc với game, nhanh hơn ~200 lần |
| `core/ugpool.js` | chia việc cho nhiều luồng |
| `core/ugcore.js` | luật xếp đội và thuật toán: xếp T đội, tìm đội cho 1 biome, chạy thử |
| `src/` | giao diện; `node src/build.js` ghép tất cả thành `index.html` |
| `cli/` | app trên máy (`ugapp.js`) và bản dòng lệnh (`ugopt.js`) |

## Độ chính xác
- Bộ máy nhanh chỉ được dùng khi các chuyến mẫu **khớp từng chuyến** (tầng, Gardien, lý do thua, số lượt) với bộ máy thật trong file game bạn nạp. Lệch là tự chuyển về bộ máy thật.
- Con số báo ra lấy từ chuyến mới, không dùng lại các chuyến đã dùng để chọn đội; mỗi đội cuối được đối chiếu lại với bộ máy thật.
- Giờ gửi đội: từ 20h đến 8h chiêu Ma/Bóng Tối mạnh hơn 10%, nên có ô chọn ngày/đêm.
- Shiny: game cộng chỉ số theo Pokédex shiny của vùng (0–20%); ô **Shiny mạnh hơn bản thường** (mặc định +16%) cộng cho mọi Pokémon shiny.

## Luật xếp đội
Mỗi đội 3 loài khác nhau, **1 Mega**; Kyurem đen không chung đội với Zekrom hay Kyurem trắng; Kyurem trắng không chung đội với Reshiram. Xếp nhiều đội: mỗi con đi 1 đội.
