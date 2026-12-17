# Underground Simulator (offline)

Công cụ mô phỏng Underground chạy hoàn toàn trong trình duyệt.

- Trang không gửi bất kỳ dữ liệu nào ra ngoài: chính sách CSP `connect-src 'none'` chặn mọi kết nối mạng.
- File game phải tự nạp từ máy (tab 1). File chỉ được lưu trong trình duyệt của bạn (IndexedDB) và không được tải lên đây.
- Không đăng nhập, không dùng tài khoản game.

Mở trang: xem mục **Pages** của repo này.


## App chạy trên máy (cùng giao diện với web)

`UGOptimizer.exe` mở một cửa sổ riêng giống hệt trang web, tự nạp file game mới nhất trong **Downloads**, chạy offline trên máy bạn. Hướng dẫn trong `cli/README.md`. Thuật toán dùng chung nằm ở `core/ugcore.js`; web nhúng đúng file này khi build.

## Luật xếp đội
- Mỗi đội 3 loài khác nhau, **chỉ 1 Mega** (luật của game).
- Kyurem đen không chung đội với Zekrom hay Kyurem trắng; Kyurem trắng không chung đội với Reshiram (shiny hay thường đều vậy).
- Xếp nhiều đội: mỗi con chỉ đi 1 đội.

## Shiny mạnh hơn bản thường
Trong game, Pokémon shiny được cộng chỉ số theo Pokédex shiny của vùng nó thuộc về (0–20%). Khi mô phỏng, mức này luôn bằng 0, nên web/app có ô **Shiny mạnh hơn bản thường** (tab 2, mặc định +16%) để cộng cho mọi Pokémon shiny. Kết quả lưu sẵn được tách theo mức này.
