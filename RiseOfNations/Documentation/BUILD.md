# Hướng dẫn Build Android APK tự động qua GitHub Actions

Dự án sử dụng **Unity 6 LTS (`6000.0.32f1`)**, **URP**, kiến trúc **Android ARM64 (IL2CPP)** và workflow `.github/workflows/android-build.yml`.

> **Lưu ý trung thực về môi trường:** Nếu bạn mở kho mã nguồn này từ môi trường web không cài sẵn Unity Editor, file APK chưa được biên dịch cục bộ mà sẽ được tự động biên dịch khi bạn đẩy mã lên GitHub và cấu hình Unity License Secrets theo các bước dưới đây.

## Bước 1: Đẩy mã nguồn lên GitHub
```bash
git init
git add .
git commit -m "Initial commit: RISE OF NATIONS Vietnam 1990"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

## Bước 2: Cấu hình GitHub Secrets (Bắt buộc)
Vào **Repository → Settings → Secrets and variables → Actions → New repository secret** và thêm 3 biến sau (tuyệt đối không commit vào mã nguồn):

| Tên Secret | Nội dung |
| :--- | :--- |
| `UNITY_LICENSE` | Toàn bộ nội dung XML của file license `Unity_lic.ulf` |
| `UNITY_EMAIL` | Email tài khoản Unity ID của bạn |
| `UNITY_PASSWORD` | Mật khẩu tài khoản Unity ID của bạn |

*(Nếu dùng Unity Personal miễn phí, bạn có thể tạo file `.ulf` theo hướng dẫn chính thức của GameCI Activation workflow rồi dán nội dung vào `UNITY_LICENSE`.)*

## Bước 3: Chạy Build tự động & Tải file APK
1. Mỗi khi bạn `push` lên nhánh `main`, tạo Pull Request, hoặc bấm **Run workflow** tại tab **Actions → Build Android ARM64 APK (RISE OF NATIONS)**, GitHub Actions sẽ:
   - Kiểm tra đủ 3 Secrets (báo lỗi rõ ràng nếu thiếu).
   - Cài đặt JDK 17 và khôi phục cache `Library` của Unity.
   - Chạy toàn bộ bộ kiểm thử đơn vị EditMode (`EconomicSimulationTests`).
   - Biên dịch Android ARM64 IL2CPP APK bằng `game-ci/unity-builder@v4`.
   - Kiểm tra tồn tại và dung lượng hợp lệ của file `Build/Android/RiseOfNations-Android.apk`.
   - Đóng gói và tải lên mục **Artifacts** với tên `RiseOfNations-Android-APK`.
2. Mở lần chạy vừa hoàn thành trong tab **Actions**, kéo xuống phần **Artifacts** và tải về **`RiseOfNations-Android-APK`**.

## Bước 4: Cài đặt lên điện thoại Android
1. Giải nén file tải về để lấy `RiseOfNations-Android.apk`.
2. Chép sang điện thoại Android (ARM64, Android 8.0 / API 26 trở lên).
3. Cho phép **Cài đặt ứng dụng không rõ nguồn gốc** và tiến hành cài đặt.

## Build trực tiếp bằng Unity Editor trên máy tính
1. Mở **Unity Hub**, cài đặt **Unity `6000.0.32f1`** kèm module **Android Build Support (SDK, NDK, OpenJDK, IL2CPP)**.
2. Mở thư mục `RiseOfNations/`.
3. Trên thanh menu chọn **`RISE OF NATIONS → Build Android ARM64 APK`**.
4. File đầu ra sẽ nằm tại `RiseOfNations/Build/Android/RiseOfNations-Android.apk`.
