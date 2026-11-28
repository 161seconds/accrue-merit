# Kiểm kê chức năng backend AccrueMerit

Kiểm kê từ Express tại commit `bc7b625`. Các đường dẫn dưới đây là route thực tế từ `server.ts` và `routes/`, kể cả những đường dẫn Swagger cũ ghi thiếu tiền tố `/users`.

## Tài khoản và phiên đăng nhập

| API | Chức năng | Xác thực |
| --- | --- | --- |
| `POST /api/users/register` | Tạo tài khoản, kiểm tra dữ liệu và trùng username/email. Trả `201` kèm user, `access_token`, `refresh_token`. | Công khai |
| `POST /api/users/login` | Kiểm tra username/mật khẩu, cấp token, ghi ngày hoạt động và cập nhật số ngày đăng nhập liên tiếp. | Công khai |
| `POST /api/users/refresh-token` | Đổi refresh token lấy cặp token mới. | Refresh token |
| `POST /api/users/logout` | Thu hồi refresh token của phiên. | Bearer và refresh token |
| `GET /api/users/me` | Lấy hồ sơ, cài đặt và thống kê của người dùng. | Bearer |
| `PATCH /api/users/me` | Sửa `name`, `avatar`, `date_of_birth`. | Bearer |
| `PUT /api/users/change-password` | Kiểm tra mật khẩu cũ rồi đổi mật khẩu. | Bearer |
| `PUT /api/users/settings` | Cập nhật `font`, `theme`, `language`. Trả object cài đặt. | Bearer |
| `GET /api/users/stats` | Lấy `ducTotal`, `toiTotal`, `moCount`, `streak`, `lastActiveDate`. | Bearer |
| `DELETE /api/users/account` | Xác nhận mật khẩu rồi xóa tài khoản, bản ghi đức/tội, lời nguyện và refresh token. | Bearer |

## Nhật ký đức/tội, lời nguyện và gõ mõ

Các API trong nhóm này dùng Bearer. Truy vấn bản ghi theo tài khoản hiện tại.

| API | Chức năng |
| --- | --- |
| `POST /api/karma` | Thêm bản ghi `duc` hoặc `toi` và cập nhật tổng điểm tương ứng. Trả `201`. |
| `GET /api/karma` | Liệt kê mới nhất trước. Lọc theo `type`, `category`, `startDate`, `endDate`, phân trang bằng `page` và `limit`. |
| `GET /api/karma/summary` | Tổng hợp điểm và số bản ghi theo nhóm đức/tội, trả thêm 5 bản ghi mới nhất. |
| `GET /api/karma/{id}` | Lấy chi tiết bản ghi. |
| `PUT /api/karma/{id}` | Sửa tiêu đề, mô tả, điểm, danh mục. Điều chỉnh tổng điểm theo chênh lệch. |
| `DELETE /api/karma/{id}` | Xóa bản ghi và trừ điểm tương ứng. |
| `POST /api/wishes` | Lưu lời nguyện khi thắp nhang, gồm danh mục, nội dung và loại nhang. Trả `201`. |
| `GET /api/wishes` | Liệt kê lời nguyện mới nhất trước. Lọc `category`, phân trang bằng `page` và `limit`. |
| `DELETE /api/wishes/{id}` | Xóa lời nguyện. |
| `POST /api/wooden-fish/tap` | Tăng `moCount` và `ducTotal` theo `count`, mặc định 1. Trả cả hai tổng và `added`. |
| `GET /api/wooden-fish/count` | Lấy tổng số lần gõ mõ. |

Giới hạn từ schema cũ gồm điểm đức/tội 1–100, tiêu đề 100 ký tự, mô tả 500 ký tự, danh mục nhật ký 30 ký tự và lời nguyện 300 ký tự. Mặc định phân trang là `page=1`, `limit=20`. Lời nguyện mặc định `binh-an` và `tram-huong`.

## Nhiệm vụ, tệp tĩnh và vận hành

| API | Chức năng | Xác thực |
| --- | --- | --- |
| `GET /api/missions` | Danh mục nhiệm vụ từ MongoDB. Trả mảng trực tiếp với `id`, `_id`, `icon`, `name`, `desc`, `pts`, `streakBonus`, `isChain`, `chainDays`. | Công khai |
| `POST /api/missions/complete` | Tìm theo `_id` hoặc mã `id` rồi cộng `pts` vào `ducTotal`. Trả `message`, `missionId`, `ptsAdded`. | Bearer |
| `POST /api/medias/upload-image` | Endpoint cũ trả `200` và `Upload thành công`. Handler chưa đọc hoặc lưu tệp tải lên. | Bearer |
| `GET`/`HEAD /static/{file}`, `/api/static/{file}` | Phục vụ tệp đã có trong thư mục `backend/uploads`. | Công khai |
| `GET /health` | Trả `status`, trạng thái `database` và `timestamp`. | Công khai |
| `GET /api-docs` | Giao diện Swagger. | Công khai |

Mỗi lần gọi hoàn thành nhiệm vụ cộng điểm một lần. Backend cũ chỉ lưu tổng điểm, nên không có lịch sử hoàn thành, thao tác hoàn tác, tiến độ chuỗi nhiệm vụ hay `completedIds` để tải lại. Cây 3D, hiển thị nhang, âm thanh gõ mõ, chatbot và trang quyên góp thuộc frontend.

## Hợp đồng dữ liệu

- MongoDB dùng `users`, `refreshtokens`, `karmalogs`, `wishes`, `missions`. `_id` và trường tham chiếu `user_id` là BSON ObjectId, trả về dưới dạng chuỗi JSON. API và schema dùng `created_at`, `updated_at`, `date_of_birth`, `incense_type`. Các trường con của `stats`, `settings` và dữ liệu nhiệm vụ giữ nguyên tên.
- Phản hồi thông thường có `message` và `result` khi có dữ liệu. Phân trang nằm trong `result.pagination` với `page`, `limit`, `total`, `totalPages`. Danh mục và phản hồi hoàn thành nhiệm vụ dùng cấu trúc riêng đã nêu ở trên.
- Token Express ký HS256, mang `user_id`, `token_type`, `iat`, `exp`. Bí mật và thời hạn đọc từ `.env`. Mật khẩu cũ lưu SHA-256 của mật khẩu ghép `PASSWORD_SECRET`.

## Điều chỉnh khi chuyển sang ASP.NET Core

- Giữ các đường dẫn và kiểu phản hồi. Sửa frontend gọi đúng `/api/users/refresh-token` và bật CORS cho `PATCH /api/users/me`.
- Phát hành refresh token mới sau mỗi lần xoay. Token đã đăng xuất hoặc đã dùng để xoay trả `401` khi dùng lại.
- Đọc mật khẩu và JWT cũ với các bí mật đang dùng. Nâng hash mật khẩu ở lần đăng nhập thành công. Login trả lại thống kê đã cập nhật.
- Dùng transaction cho các thay đổi đi qua nhiều collections. MongoDB cần replica set hoặc sharded cluster. Giữ nguyên điểm hiện có trong `users.stats`.
- Kiểm tra đầu vào trước khi sửa dữ liệu. Chỉ cập nhật những trường hồ sơ, cài đặt và nhật ký ghi trong API. Hoàn thành nhiệm vụ nhận cả ObjectId và mã nghiệp vụ.
- Sửa tổng hợp đức/tội lọc theo BSON ObjectId. Bản Express dùng chuỗi trong aggregation nên có thể trả nhóm rỗng dù tài khoản có nhật ký.
- Giữ phản hồi của endpoint upload theo hành vi cũ. Các đường dẫn tệp tĩnh phục vụ tệp hiện có.
