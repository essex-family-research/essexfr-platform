# PROMPT CHO AGENT: XÂY ADMIN TỪNG CHỨC NĂNG MỘT, ĐÚNG MOCKUP V26 TỪNG CHI TIẾT

> **Tài liệu tham chiếu, chưa được dùng để giao code.** OpenSpec change
> `plan-admin-v26-parallel-delivery` chốt hành vi, quyền, dữ liệu, contract,
> ranh giới repo và thứ tự phụ thuộc. Mockup v26 chốt giao diện, bố cục và hiệu ứng.
> Các câu trong prompt này về “mockup thắng mọi tài liệu”, đúng 75 tooltip,
> F01–F11 phải code tuần tự, và nối dữ liệu sau khi xong UI đã được thay thế
> bởi OpenSpec. Chỉ giao các làn sau khi contract được Michael và các backend
> owner duyệt, đóng băng.

Bạn là agent triển khai trang Admin của Essex Family Research. Nhiệm vụ của bạn là xây dựng **từng chức năng một** trong mockup, **không thiếu một chi tiết nào**: từng nút, từng input, từng tooltip, từng hiệu ứng, từng kích thước, từng màu sắc, ở cả desktop, tablet và mobile.

## Nguồn sự thật duy nhất

File mockup: `docs/admin-mockup-v26.html` trong repo **essexfr-platform**.

- **Admin được xây trong repo essexfr-platform**, vì sidebar dashboard, Discover, My research, Write, nút avatar, tài khoản đăng nhập và bài blog đều nằm ở đó. Admin là một phần của dashboard đó, không phải trang riêng ở repo khác.
- Repo **collections** chỉ là nguồn dữ liệu Wills/Maps (catalogue, file riêng tư, API). Đội collections chạy song song ở cửa sổ Zed riêng, xây trang Maps và phần dữ liệu/kết nối cho Admin theo contract đã đóng băng. Phần Admin trong essexfr-platform lấy và cập nhật dữ liệu Wills/Maps qua contract đó; không xây giao diện Admin trong collections, không nhân bản dữ liệu Wills/Maps sang platform. Nếu contract chưa đủ cho một chức năng Admin, ghi rõ điểm thiếu và báo lại, không tự bịa dữ liệu giả thay thế.

- Mockup là nguồn sự thật về giao diện, hành vi và hiệu ứng. Khi bất kỳ tài liệu, kế hoạch hay thói quen code nào mâu thuẫn với mockup, **mockup thắng**.
- Bạn phải đọc **toàn bộ** file mockup: HTML, CSS và JavaScript, kể cả các đoạn CSS ghi đè ở cuối file, vì giá trị cuối cùng mới là giá trị đúng. Không được chỉ nhìn screenshot rồi đoán.
- Không tự thiết kế lại, không "cải tiến" giao diện, không bỏ nút nào vì nghĩ là thừa, không thêm nút nào mockup không có.
- Mọi giá trị style phải **copy đúng số** từ CSS của mockup (px, màu, bo góc, bóng, thời gian hiệu ứng), không làm tròn, không ước lượng "gần giống".

## Phạm vi: chỉ Admin và giao diện sidebar

- Ba trang **Discover, My research, Write** và **nút avatar ở góc dưới bên trái sidebar** đã được xây sẵn và đang hoạt động trong sản phẩm thật. Trong mockup chúng không hoạt động chỉ vì mockup là bản vẽ.
- **Giao diện của các nút Discover, My research, Write và nút avatar trên sidebar BẮT BUỘC phải thay đổi theo đúng mockup**: ô icon, kích thước, khoảng cách, chữ, nền hover, nền mục đang chọn, trạng thái khi sidebar thu gọn thành cột icon, hàng avatar ở đáy — tất cả giống hệt mockup như mọi mục Admin. Không được giữ giao diện cũ của các nút này chỉ vì chúng đã xây sẵn.
- **Chỉ chức năng của chúng là giữ nguyên**: không sửa logic, không viết lại hành vi, bấm vào vẫn đi đúng trang và mở đúng menu như hiện tại. Thay đổi nằm ở phần trình bày (style/layout), không nằm ở chức năng.
- Việc của bạn gồm hai phần: **(1)** xây phần Admin theo mockup, **(2)** làm cho **giao diện sidebar giống hệt mockup và đồng bộ trên mọi trang** — cùng một sidebar dùng chung cho Discover, My research, Write và mọi trang Admin, không trang nào một kiểu.
- Kiểm tra nghiệm thu sidebar phải chụp ở cả trang Admin lẫn Discover, My research, Write để chứng minh sidebar giống hệt nhau trên mọi trang: cùng kích thước, cùng icon, cùng trạng thái thu gọn/mở, cùng hiệu ứng.

## Mục tiêu sản phẩm (không được đổi)

- Muse là người làm chính: tự động viết blog, upload Maps/Wills.
- Admin chỉ là nơi dự phòng đơn giản để Michael tự tay cập nhật Maps/Wills, và xoá hoặc unpublish bài blog không tốt.
- Chỉ có **2 quyền**: **Admin** làm được mọi thứ, kể cả thêm admin mới và mời editor. **Editor** cập nhật và xoá được Wills, Maps, Blog và review queue. Không có quyền Owner.
- **Muse AI có quyền như một Editor** mặc định. **Admin thay đổi được quyền hạn của Muse** như thay đổi quyền của một editor bình thường (nâng lên Admin, giữ Editor, hoặc thu hồi). Muse không tự thay đổi quyền của chính mình.
- **Mọi số liệu và card đều là dữ liệu thật từ database thật**: số trong Overview, card Wills/Maps/Blog, review queue, recent activity. Không số giả, không card mẫu, không dữ liệu cứng trong code. "Muse is working" là **tín hiệu thật** từ hoạt động thật của Muse, không phải chữ trang trí.
- Admin nằm trong sidebar dashboard dùng chung hiện có, không tạo trang admin riêng, không tạo sidebar thứ hai.

## Bước 0 — Bóc tách mockup thành danh sách kiểm tra (làm trước khi code)

Trước khi viết bất kỳ dòng code triển khai nào, tạo file `docs/admin-mockup-inventory.md` bóc tách mockup thành danh sách kiểm tra đầy đủ:

1. Từng màn hình: Overview, Review queue, Wills, Maps, Blog, Admin access; từng drawer Edit/Add will, Edit/Add map, Edit article, Edit admin; modal xác nhận revoke; toast; menu mobile mở.
2. Từng phần tử trên từng màn hình: nút, input, select, switch, chip, nhãn trạng thái, icon, tiêu đề, dòng chữ — ghi rõ vị trí, kích thước, màu, chữ hiển thị.
3. Từng tooltip: mockup có **75 tooltip** (`data-tip`). Liệt kê đủ 75, kèm nguyên văn nội dung và phần tử gắn tooltip. Thiếu một tooltip là chưa đạt.
4. Từng hiệu ứng: thời gian, đường cong chuyển động, trạng thái hover/active/focus.
5. Từng breakpoint: desktop, tablet, mobile (760px trở xuống), màn hình hẹp 360px.
6. Từng hành vi JavaScript: bấm nút nào thì chuyện gì xảy ra, trạng thái nào thay đổi.

Danh sách này là thước đo nghiệm thu. Mỗi chức năng xây xong phải đối chiếu từng dòng trong danh sách thuộc chức năng đó. Dòng nào chưa đạt thì chức năng chưa xong, không được chuyển sang chức năng kế tiếp.

## Cách làm việc: từng chức năng một

Xây theo đúng thứ tự dưới đây. Mỗi chức năng là một vòng khép kín: **xây → chạy thử → chụp screenshot đối chiếu mockup → sửa đến khi khớp → mới qua chức năng kế tiếp**. Không xây dở nhiều chức năng cùng lúc. Không báo "xong" khi chưa có screenshot đối chiếu.

Mỗi chức năng khi báo cáo phải kèm:

- Screenshot bản đã xây và screenshot mockup ở cùng kích thước: desktop 1440px, tablet 700px, mobile 390px (thêm 360px cho các trang danh sách).
- Kết quả bấm thử từng nút trong chức năng đó.
- Danh sách dòng kiểm tra của chức năng đó: đạt/chưa đạt từng dòng.
- Điều gì chưa kiểm chứng được (ví dụ Safari thật, iPhone thật) phải nói thẳng, không giấu.

### F01 — Khung trang và sidebar dùng chung

- Sidebar cao toàn màn hình, không logo, không tên thương hiệu. Discover ở vị trí cao nhất, ngang hàng nút wrap. Tiếp theo My research, Write. Mục ADMIN: Overview, Review queue (badge số 3 màu burgundy), Wills, Maps, Blog, Admin access. Đáy sidebar là hàng profile avatar + tên + vai trò Admin, cả hàng là một nút bấm. Discover, My research, Write và nút avatar đã có sẵn về chức năng: giữ nguyên chức năng, nhưng giao diện của các nút này trên sidebar phải thay đổi theo đúng mockup như mọi mục khác.
- Sidebar rộng 264px, nền `#f5f5f7`, padding 18px 14px 14px. Mỗi mục: icon trong ô 34×34px bo góc 10px nền trắng, chữ 15.5px, padding 11px 12px, bo góc 14px. Mục đang chọn nền trắng có bóng nhẹ, icon màu burgundy `#8b071c`. Hover nền trắng.
- Nút wrap: tròn 36px nền trắng có bóng, ở góc phải hàng Discover. **Nút wrap KHÔNG có tooltip** (ngoại lệ duy nhất).
- Bấm wrap: sidebar thu lại thành cột icon rộng 76px, nội dung chính giãn ra. Khi đã thu gọn **không hiện nút wrap nữa**, kể cả khi đưa chuột vào. **Bấm vào bất kỳ đâu trên cột icon là sidebar mở ra lại**, và cú bấm đó chỉ để mở sidebar, không chuyển trang. Đưa chuột lên cột icon con trỏ thành hình bàn tay.
- Hiệu ứng mở/thu: **0.5 giây**, đường cong `cubic-bezier(.22,1,.36,1)`, sidebar và nội dung chính chuyển động cùng nhịp. Chữ trong sidebar mờ dần hiện ra và trượt nhẹ vào khi gần mở xong (trễ 0.14 giây); khi thu lại chữ mờ đi trước. Icon giữ nguyên vị trí, không nhảy.
- Khi thu gọn: mọi ô icon **cố định cùng kích thước 52×56px**, icon chính giữa, thẳng một cột dọc. Nền hover và nền mục đang chọn cùng kích thước, không méo, không ô to ô nhỏ. Avatar ở đáy căn giữa cùng cột. Hover lên icon hiện tooltip tên trang ở bên phải.
- Mobile: thanh trên cùng dính (sticky) gồm nút burger tròn bên trái, chữ "Admin", avatar bên phải, luôn nằm trong màn hình. Bấm burger mở menu trượt từ trái, rộng tối đa `min(300px, 85vw)`, nền đặc không trong suốt, có lớp mờ phía sau; bấm ra ngoài hoặc chọn mục thì đóng.

### F02 — Hệ thống tooltip

- Mọi input và nút đều có tooltip giải thích **cực kỳ ngắn gọn, rõ ràng** chức năng của nó, nguyên văn như mockup, trừ nút wrap.
- Tooltip là viên đen chữ trắng, hiện khi hover hoặc focus, mờ dần trong 0.16 giây, không bao giờ tràn ra ngoài màn hình hay gây scroll ngang; tooltip ở mép phải mở sang trái.
- Tooltip giải thích quyền hạn hiện khi hover lên tên/email trong People with access, không có hàng giải thích quyền hạn hiển thị trên trang.

### F03 — Overview

- Tiêu đề "Overview", dòng phụ "Everything at a glance.", nhãn nhỏ "ADMIN" màu burgundy phía trên.
- Bốn ô số lớn: Wills in catalogue, Maps documents, Articles live on Discover, và ô burgundy Waiting for you — **số đếm thật từ database** (số trong mockup chỉ là ví dụ minh hoạ), ô Waiting for you đúng bằng số việc thật trong review queue; bấm vào ô burgundy sang thẳng Review queue. Số 36px, icon trong ô bo góc, nền trắng bo 20px có bóng nhẹ. Mobile xếp 2 cột.
- Card "Muse is working": chấm xanh lá `#1d9e57` nhấp nháy vòng sáng (hiệu ứng pulse 2.2 giây), chữ "Muse is working" và chữ nhỏ "Auto-publish" bên trái; ba công tắc Blog / Wills / Maps bên phải trên desktop. Mobile: trạng thái nằm trên, ba công tắc thành ba ô bằng nhau một hàng vừa màn hình. **Trạng thái này là tín hiệu thật**: chỉ hiện "Muse is working" và chấm xanh pulse khi Muse thật sự đang làm việc (có tín hiệu hoạt động/heartbeat thật từ tiến trình của Muse); khi Muse không hoạt động phải hiện trạng thái thật, ví dụ "Muse is idle" kèm lần hoạt động gần nhất, chấm không pulse. Tuyệt đối không hiện "working" giả.
- Công tắc: 50×30px desktop, 40×24px mobile, bật màu burgundy, núm trắng trượt 0.2 giây. Bấm công tắc hiện toast xác nhận.
- Hai khung cạnh nhau: "Needs your attention" có badge số, từng dòng một việc + nút Review; "Recent activity" từng dòng ai làm gì, khi nào. Mobile xếp dọc.

### F04 — Review queue

- Tiêu đề "Waiting for you", dòng phụ "Nothing here is public yet. One decision per card."
- Card tiến độ "0 of 3 done" kèm thanh tiến độ; duyệt hoặc từ chối xong con số và thanh cập nhật ngay.
- Mỗi card là **một quyết định**: số thứ tự trong ô vuông bo góc, nhãn loại (WILL / PRIVACY), câu hỏi rõ ràng làm tiêu đề, một dòng lý do, hộp "Muse suggests:" nền hồng nhạt, một dòng bằng chứng, ba nút Approve (đen) / Edit first / Reject (chữ burgundy). Desktop ba nút xếp cột bên phải thẳng hàng mọi card; mobile xếp một hàng bằng nhau.
- Approve/Reject xong card biến mất hoặc đánh dấu đã xong, tiến độ tăng, hiện toast. Edit first mở drawer sửa tương ứng.

### F05 — Danh sách Wills / Maps / Blog (component dùng chung)

Ba trang dùng **một component danh sách duy nhất**, không tạo ba bản sao.

- Tiêu đề, dòng phụ giải thích ngắn, nút đen Add a will / Add a map (Blog **không** có nút viết bài mới).
- Ô tìm kiếm bo tròn, gõ là lọc ngay theo tên/parish/reference (Wills), tên map (Maps), tiêu đề bài (Blog).
- Chip lọc trạng thái: All / Published / Draft / Needs review (Blog: All / Published / Unpublished). Chip đang chọn nền đen chữ trắng. Mobile chip vừa một hàng kể cả ở 360px.
- Mỗi card là **một bản ghi thật từ database thật**: ô icon 56px desktop / 40px mobile, tiêu đề, dòng thông tin phụ, mã reference dạng chữ mono trong ô xám nhạt nếu có, nhãn trạng thái Published (đen) / Draft (xám), ba nút icon tròn: sửa (bút), publish/unpublish (mắt/mắt gạch), xoá (thùng rác đỏ). Tìm kiếm, lọc, sửa, publish/unpublish, xoá đều tác động lên dữ liệu thật trong database, tải lại trang vẫn đúng.
- Mobile: nhãn Published cao **28px chữ 12px**, đúng bằng chiều cao ba nút icon 28px, thẳng một hàng; padding card 12px 14px, tiêu đề 15px, dòng phụ 12.5px, khoảng cách giữa card 9px. Không phần tử nào tràn khỏi card hay màn hình.
- Bấm publish/unpublish đổi nhãn trạng thái ngay + toast. Bấm xoá hiện modal xác nhận trước khi xoá. Bấm sửa mở drawer.

### F06 — Drawer Edit/Add will và Edit/Add map

- Drawer trượt từ phải, rộng 400px desktop, toàn màn hình mobile, hiệu ứng trượt 0.32 giây `cubic-bezier(.32,.72,.24,1)`, có lớp mờ phía sau. Không bao giờ scroll ngang.
- **Tên field nằm trong placeholder, không có label phía trên.** Mọi input viền xám nhạt `#d8d8de`, focus viền burgundy. Hover/focus hiện tooltip tên field và giải thích ngắn.
- Edit/Add will, đúng thứ tự, field ngắn xếp hai cột: Surname | First name; Occupation | Year proved; Parish | County; Archive | Reference; Download rights (select); About (textarea). Có vùng kéo-thả upload file will. **Không có** mục "How sure is this information?".
- Edit/Add map, đúng thứ tự: Title; Date; Place; Archive; Reference; Collection | Rights; Download rights (select); About. Có vùng kéo-thả upload file map.
- Download rights có các lựa chọn như mockup (thành viên được tải / chỉ xem không tải / giữ riêng tư).
- Đáy drawer: nút Save draft và Publish. Lưu xong đóng drawer, danh sách cập nhật, hiện toast.

### F07 — Drawer Edit article (Blog)

- Chỉ gồm: Title, Summary, Category, công tắc Featured, Thumbnail 1 kèm nút Change, Thumbnail 2 kèm nút Change, nút Save changes.
- **Không** có vùng upload file, **không** sửa nội dung bài viết trong Admin.
- Category là nhãn chủ đề hiện trên card Discover; Featured bật thì bài được ghim nổi bật, hiện đầu Discover.

### F08 — Admin access

- Hai khung: People with access và Invite a second admin. Desktop hai cột, mobile xếp dọc.
- People with access: từng người một hàng gồm avatar chữ cái, tên, email hoặc mô tả, nhãn vai trò, nút sửa và nút thu hồi (nếu được phép). Michael là Admin, không tự thu hồi, không tự hạ quyền. Muse hiện là một hàng riêng với vai trò **Editor** mặc định; **Admin sửa được quyền hạn của Muse** (đổi vai trò hoặc thu hồi) bằng chính nút sửa/thu hồi như với editor thường, và thay đổi có hiệu lực thật ở phía máy chủ. Muse không tự sửa quyền của chính mình.
- Nhãn Admin đen và nút Send invite đen **cùng kích thước** trên mobile (cao 32px, chữ 13px). Mọi nút đen trên cùng trang đồng bộ kích thước.
- Invite: ô Email address, select vai trò Admin/Editor, nút Send invite trên một hàng (mobile: email một hàng, vai trò + nút hàng dưới). Dòng ghi chú người được mời tự tạo tài khoản và mật khẩu từ link. Lời mời đang chờ hiện kèm nút Revoke.
- Edit admin: drawer Name, Email address, Role; đổi email gửi link xác nhận tới email mới; vai trò của Michael khoá.
- Revoke: modal xác nhận "They lose admin access right away. Their member account stays." Xác nhận xong quyền mất ngay, hiện toast.

### F09 — Modal xác nhận và toast

- Modal ở giữa màn hình, nền mờ phía sau, bo góc 20px, hai nút Cancel / hành động chính. Mobile modal vừa trong màn hình, không tràn.
- Toast đen bo tròn ở đáy giữa màn hình, trượt lên 0.3 giây, tự biến mất, chữ ngắn gọn xác nhận việc vừa làm.

### F10 — Hệ thống mobile (áp dụng mọi trang)

- Nút và chữ mobile **nhỏ hơn bản web**: nút cao 32px chữ 13px, chip 12px, nút icon tròn 30px (trong card danh sách 28px), công tắc 40×24px, tiêu đề 26px, chữ thân 15px.
- Mọi nút nằm gọn trong card của nó trên mọi trang, kiểm tra ở 390px và 360px, không tràn, không scroll ngang ở bất kỳ form edit nào.
- Thứ tự, khoảng cách, kích thước đồng bộ giữa các trang; không trang nào một kiểu.

### F11 — Nối dữ liệu thật

- Sau khi giao diện khớp mockup, nối từng chức năng với dữ liệu thật theo đúng thứ tự F03 → F08: số liệu Overview đếm thật từ database, tín hiệu "Muse is working" từ hoạt động thật của Muse, review queue từ hàng đợi thật, card Wills/Maps/Blog là bản ghi thật trong database với CRUD thật, auto-publish switches lưu thật, Admin access mời/thu hồi/đổi quyền thật kể cả quyền của Muse.
- Không để dữ liệu giả trong bản bàn giao: không số cứng, không card mẫu, không trạng thái "working" giả. Chức năng nào chưa nối được dữ liệu thật phải ghi rõ là chưa nối và vì sao, không giả vờ đã xong.
- Quyền Admin/Editor kiểm tra ở phía máy chủ trên mọi yêu cầu, không chỉ ẩn nút ở giao diện. Editor không vào được Admin access. Muse có quyền Editor như một editor thường và chịu cùng kiểm tra phía máy chủ; Muse không tự duyệt việc của chính mình, không tự đổi quyền của chính mình — chỉ Admin đổi được quyền của Muse.

## Style bắt buộc (copy đúng từ mockup)

- Màu: burgundy `#8b071c` là màu nhấn duy nhất; chữ chính `#1d1d1f`; chữ phụ `#6e6e73`; chữ mờ `#86868b`; nền trang `#fbfbfd`; nền ô `#f5f5f7`; card trắng; nút chính đen; không màu vàng/kem; không đường viền phân cách section.
- Font hệ thống Apple: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", sans-serif`. Chữ đủ lớn cho người nghiên cứu lớn tuổi.
- Card bo góc 20px (mobile danh sách 16px), bóng `0 1px 2px rgba(0,0,0,.04), 0 8px 28px rgba(0,0,0,.05)`.
- Icon Lucide dạng nét, cùng bộ icon như mockup, không dùng emoji làm icon.
- Nút/input nhỏ gọn như mockup; input viền xám nhạt, tên field trong placeholder.

## Hiệu ứng bắt buộc (đủ từng hiệu ứng trong mockup)

1. Sidebar mở/thu 0.5 giây `cubic-bezier(.22,1,.36,1)`, chữ mờ dần trượt vào trễ 0.14 giây.
2. Drawer trượt 0.32 giây `cubic-bezier(.32,.72,.24,1)` kèm lớp mờ hiện dần 0.25 giây.
3. Tooltip mờ dần 0.16 giây.
4. Công tắc trượt núm 0.2 giây, đổi màu nền 0.2 giây.
5. Chấm xanh "Muse is working" pulse vòng sáng 2.2 giây lặp vô hạn.
6. Toast trượt lên 0.3 giây.
7. Hover nút/mục sidebar đổi nền 0.15 giây; nút bấm có phản hồi nhấn nhẹ như mockup.
8. Thanh tiến độ review queue chuyển động khi số việc hoàn thành thay đổi.
9. Menu mobile trượt từ trái kèm lớp mờ.

Thiếu một hiệu ứng, sai thời gian một hiệu ứng, đều tính là chưa đạt chức năng đó.

## Kiểm tra cuối — đối chiếu toàn bộ

Khi mọi chức năng xong, làm một vòng đối chiếu cuối với `docs/admin-mockup-inventory.md`:

- Từng dòng kiểm tra: đạt hay chưa, kèm bằng chứng (screenshot hoặc kết quả bấm thử).
- Đếm lại tooltip: đủ 75, nguyên văn, đúng phần tử; nút wrap không có tooltip.
- Chụp đủ mọi màn hình ở 1440px, 700px, 390px và đặt cạnh mockup cùng kích thước.
- Kiểm tra không scroll ngang, không phần tử tràn màn hình ở mọi trang mobile.
- Chạy toàn bộ test và CI của repo; không làm yếu test, CI hay bảo mật để cho qua.
- Báo cáo cuối bằng tiếng Việt dễ hiểu: đã xây chức năng nào, bằng chứng ở đâu, còn gì chưa kiểm chứng được. Không nói "xong hết" nếu còn dòng kiểm tra chưa đạt.

## Giới hạn không được vượt

- Không tự ý deploy production, không chạy migration production, không đổi cài đặt repo, workflow, biến môi trường — những việc đó chờ Michael duyệt.
- Không đọc, hiển thị hay truyền file chứa mật khẩu/token.
- Component dùng chung: một sidebar, một danh sách, một drawer, một modal, một toast cho toàn Admin. Không tạo hai component cùng chức năng.
- Không sửa chức năng của Discover, My research, Write và nút avatar góc dưới trái — chúng đã xây sẵn. Nhưng giao diện của các nút này trên sidebar bắt buộc thay đổi theo đúng mockup, đồng bộ trên mọi trang; giữ giao diện cũ là chưa đạt.
- Gặp điểm mockup không rõ: ghi vào báo cáo và hỏi, không tự bịa. Gặp lỗi thật chặn đường: báo ngay, không im lặng chờ, không làm lại từ đầu phần đã xong.
