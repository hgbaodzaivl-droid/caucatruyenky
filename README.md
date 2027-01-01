# Thủy Quái Ký Online

Bản này có đăng ký/đăng nhập bằng tên tài khoản + mật khẩu và lưu tiến trình trên MongoDB. Bạn chơi ở điện thoại nào cũng tải lại tiến trình tài khoản đó.

## Chạy thử trên máy tính
1. Cài Node.js 20+.
2. Tạo database MongoDB Atlas (M0 miễn phí), lấy connection string.
3. Tạo biến môi trường `MONGODB_URI` và `JWT_SECRET` (chuỗi bí mật dài, ngẫu nhiên).
4. Chạy `npm install` rồi `npm start`.
5. Mở `http://localhost:3000`.

## Đưa lên mạng để gửi Messenger
1. Tạo database MongoDB Atlas, tạo database user và cho phép kết nối từ host triển khai. Không gửi connection string cho người khác.
2. Tạo Web Service trên Render, kết nối repo chứa thư mục này.
3. Build command: `npm install`; Start command: `npm start`.
4. Trong Environment Variables của Render, thêm `MONGODB_URI` và `JWT_SECRET`.
5. Sau khi deploy thành công, gửi URL Render cho bạn bè.

## Chơi chung qua Internet
- Ở màn hình chính chọn **Chơi chung** → **Tạo phòng**. Gửi mã 5 ký tự cho bạn bè.
- Bạn bè đăng nhập tài khoản riêng, chọn **Chơi chung** → nhập mã → **Vào phòng**.
- Cả hai chọn **Vào bản đồ chung**. Di chuyển bằng các nút điều hướng; đội 3 cần thủ của mỗi người sẽ xuất hiện cùng bản đồ và được xếp lớp theo chiều sâu.
- Phòng tối đa 4 người; mã phòng tồn tại trong lúc máy chủ đang chạy. Nếu máy chủ khởi động lại, tạo phòng mới.
- Chơi chung hiện đồng bộ người chơi/vị trí trên bản đồ; chiến đấu câu cá vẫn là chế độ cá nhân, chưa phải co-op chung một con cá.

## Tài khoản
- Tên: 3–20 ký tự, chữ/số/gạch dưới.
- Mật khẩu: 8–72 ký tự.
- Tạo tài khoản mới bắt đầu LV1, 1.000 vàng.
- Mỗi tài khoản có tiến trình riêng; đăng nhập trên thiết bị khác sẽ tải tiến trình đã lưu.
- Dữ liệu được lưu sau các thay đổi trong game (đợi khoảng 1 giây để đồng bộ). Cần có mạng khi chơi để đồng bộ.

**Quan trọng:** Đây là bộ mã nguồn đã chuẩn bị, chưa được deploy thành website công khai. Cần cấu hình MongoDB + host một lần trước khi link hoạt động. Hãy dùng mật khẩu riêng cho game, không dùng lại mật khẩu email/ngân hàng.
