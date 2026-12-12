# Kiến trúc Hệ thống — RISE OF NATIONS

## Nguyên tắc thiết kế
1. **Đồng nhất dữ liệu 2D ↔ 3D**: Cả bản đồ vệ tinh 2D và khung cảnh thành phố 3D Low-Poly đều đọc từ một thực thể `Province` duy nhất (số nhà máy, diện tích nông trại, mỏ khoáng sản, nhà máy điện, địa hình).
2. **Mô phỏng phân tầng theo lịch thời gian**:
   - **Giờ**: Cập nhật chuyển động giao thông, đồng hồ.
   - **Ngày**: Khai thác mỏ hữu hạn, tăng trưởng/thu hoạch nông sản, cân bằng điện/nước, vận hành chuỗi nhà máy, tiến độ nghiên cứu.
   - **Tháng**: Tiêu dùng dân cư, định giá cung–cầu thị trường toàn cầu, thu 4 sắc thuế, chi 10 bộ ngành, lãi vay, lạm phát, quyết định AI và kiểm tra sự kiện.
   - **Quý**: Biến động dân số 3 độ tuổi, nâng cấp 3 bậc tay nghề lao động, chất lượng sống và ô nhiễm.
   - **Năm**: Tính tăng trưởng GDP thực, lưu lịch sử năm, đánh giá cột mốc và tự động lưu.
3. **Tính toàn vẹn lưu trữ offline**: Mọi ô lưu (5 ô thủ công + 1 ô tự động lưu) đều đóng gói trong `SaveEnvelope` có `schemaVersion` và mã kiểm tra `checksum` (FNV-1a) giúp phát hiện dữ liệu hỏng và hỗ trợ di trú phiên bản.
4. **Kiểm thử đơn vị**: Toàn bộ công thức cốt lõi (thuế, chuỗi sản xuất nghiêm ngặt, cạn kiệt tài nguyên, định giá thị trường, giới hạn ngân sách AI, kiểm tra lỗi bản lưu) đều có unit test tự động ở cả TypeScript (`node:test`) và C# (`NUnit EditMode`).
