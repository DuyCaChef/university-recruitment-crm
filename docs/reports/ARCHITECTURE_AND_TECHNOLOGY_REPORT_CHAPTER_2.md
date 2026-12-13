# Báo cáo Kỹ thuật Chuyên sâu: Kiến trúc & Công nghệ Nền tảng (Phục vụ Chương 2)

> **Dự án:** Hệ sinh thái Web CRM Hỗ trợ Kết nối Sinh viên và Doanh nghiệp — Trường Đại học An Giang (AGU Recruitment CRM)  
> **Mục đích tài liệu:** Tổng hợp cơ sở lý thuyết, kiến trúc kỹ thuật và công nghệ áp dụng trích xuất 100% từ mã nguồn thực tế và tài liệu đặc tả dự án để phục vụ viết **Chương 2: Cơ sở Lý thuyết và Công nghệ Áp dụng** của Khóa luận tốt nghiệp  
> **Phạm vi khảo sát:** `infrastructure/`, `backend/src/main.ts`, `backend/src/app.module.ts`, `backend/src/common/`, `backend/src/config/`, `backend/src/infrastructure/`, `backend/prisma/`, `frontend/src/app/`, `frontend/src/shared/`, `frontend/src/layouts/`, `frontend/src/styles/`, `README.md`, `docs/`  
> **Ngày lập báo cáo:** 12/12/2026  

---

## 1. Vòng đời Xử lý Request & Cơ chế Bảo mật Tầng Backend

### 1.1. Thứ tự Cấu hình Toàn cục & Vòng đời Request

Tại điểm khởi chạy `backend/src/main.ts` và root module `backend/src/app.module.ts`, NestJS (`@nestjs/platform-express`) thiết lập pipeline xử lý HTTP Request theo trình tự sau:

1. **Middleware HTTP đầu vào (`main.ts`):**
   - **Cookie Parser (`app.use(cookieParser())`):** Phân tích header `Cookie` thành `req.cookies`, phục vụ đọc HttpOnly `refreshToken` cookie tại `POST /api/v1/auth/refresh`.
   - **CORS (`app.enableCors`):** Cấu hình `origin: process.env.CLIENT_URL || 'http://localhost:5173'` và `credentials: true` để trình duyệt gửi kèm cookie cross-origin an toàn từ Frontend React Vite.
   - **Global Prefix & OpenAPI (`app.setGlobalPrefix`, `SwaggerModule`):** Áp tiền tố toàn cục `process.env.API_PREFIX || 'api/v1'` cho mọi controller; mount Swagger UI riêng tại `/api/docs` với Bearer scheme `'JWT-auth'` và tùy chọn `persistAuthorization: true`.
2. **Chuỗi 3 Global Guards (`APP_GUARD` trong `AppModule` — chạy tuần tự theo đúng thứ tự đăng ký trong `providers`):**
   - **Tầng 1:** `JwtAuthGuard` (`backend/src/common/guards/jwt-auth.guard.ts`)
   - **Tầng 2a:** `RolesGuard` (`backend/src/common/guards/roles.guard.ts`)
   - **Tầng 2b:** `PermissionsGuard` (`backend/src/common/guards/permissions.guard.ts`)
3. **Route-level Interceptors:** Điển hình là `FileInterceptor` (Multer memory buffer) chặn sớm dung lượng luồng upload trước khi chuyển qua Validation Pipe.
4. **Global `ValidationPipe` (`app.useGlobalPipes`) & Route Pipes:**
   - `whitelist: true`: Tự động loại bỏ mọi thuộc tính không được khai báo decorator trong DTO (chống Mass Assignment).
   - `forbidNonWhitelisted: true`: Ném `400 Bad Request` ngay khi client cố tình gửi kèm trường lạ ngoài DTO.
   - `transform: true` kèm `transformOptions: { enableImplicitConversion: true }`: Tự động chuyển đổi kiểu dữ liệu sang DTO class/kiểu nguyên thủy (kết hợp `ParseUUIDPipe`, `PdfFileValidationPipe`, `ImageFileValidationPipe`, `CompanyLogoValidationPipe` ở mức tham số route).
5. **Global Exception Filter (`app.useGlobalFilters(new HttpExceptionFilter())`):**
   - `backend/src/common/filters/http-exception.filter.ts` dùng `@Catch()` bắt toàn bộ ngoại lệ (cả `HttpException` lẫn `Error` chưa xử lý) và chuẩn hóa thành **JSON Envelope**:
     ```json
     {
       "statusCode": 403,
       "message": "...",
       "error": "ForbiddenException",
       "errorCode": "PASSWORD_CHANGE_REQUIRED",
       "timestamp": "2026-12-12T13:20:00.000Z",
       "path": "/api/v1/..."
     }
     ```
     *(Trường `errorCode` chỉ được đưa vào payload khi ngoại lệ có khai báo `errorCode` dạng chuỗi; ngoại lệ không phải `HttpException` trả về mã `500` và ghi stack trace qua NestJS `Logger`).*

```mermaid
flowchart LR
    R["HTTP Request"] --> M["Middleware: cookieParser + CORS"]
    M --> G1["Guard 1: JwtAuthGuard (@Public / JWT / mustChangePassword)"]
    G1 --> G2["Guard 2a: RolesGuard (@Roles - logic OR)"]
    G2 --> G3["Guard 2b: PermissionsGuard (@RequirePermissions - logic AND)"]
    G3 --> I["Route Interceptor (FileInterceptor)"]
    I --> P["Global ValidationPipe (whitelist, forbidNonWhitelisted, transform) + Custom Pipes"]
    P --> H["Controller & Service"]
    H --> F["Global HttpExceptionFilter (JSON Envelope)"]
```

*(Ghi chú khảo sát: thư mục `backend/src/config/` hiện chỉ chứa `.gitkeep`; cấu hình biến môi trường được đọc trực tiếp qua `process.env` kết hợp `import 'dotenv/config'` tại `backend/src/main.ts` và `backend/prisma.config.ts`).*

### 1.2. Cơ chế Bên trong các Thành phần Bảo mật & Kiểm toán

- **`JwtAuthGuard` & `JwtStrategy` (`common/guards/jwt-auth.guard.ts`, `modules/auth/strategies/jwt.strategy.ts`):**
  - `JwtAuthGuard` kế thừa `AuthGuard('jwt')`, dùng `Reflector.getAllAndOverride(IS_PUBLIC_KEY, [handler, class])` để bỏ qua xác thực trên các endpoint/controller gắn `@Public()`.
  - Khi cần xác thực, `JwtStrategy` trích Bearer Token từ `Authorization` header (`ExtractJwt.fromAuthHeaderAsBearerToken()`, `ignoreExpiration: false`; Access Token TTL mặc định `15m` cấu hình ở `TokenService` trong `modules/auth/services/token.service.ts`).
  - Sau khi xác thực chữ ký JWT, `JwtStrategy.validate(payload)` **truy vấn trực tiếp bảng `users` trong PostgreSQL** theo `payload.sub` (không tin hoàn toàn vào trạng thái token stateless) để chặn ngay tài khoản đã bị xóa (`401`) hoặc không ở trạng thái `ACTIVE` (`403 Forbidden` khi `LOCKED`/`INACTIVE`), rồi gắn `{ id, email, status, mustChangePassword, roles, permissions }` vào `req.user`.
  - Tại `JwtAuthGuard.handleRequest()`, nếu `info?.name === 'TokenExpiredError'` ném `401 Unauthorized`; nếu `user.mustChangePassword === true`, Guard chỉ mở 3 đường dẫn `/auth/change-password`, `/auth/password`, `/auth/logout` và chặn mọi endpoint còn lại bằng `403 Forbidden` với `errorCode: 'PASSWORD_CHANGE_REQUIRED'`.
- **`GoogleStrategy` (`modules/auth/strategies/google.strategy.ts`):**
  - Kế thừa `PassportStrategy(Strategy, 'google')` (`passport-google-oauth20`, scope `['email', 'profile']`, callback mặc định `http://localhost:3000/api/v1/auth/google/callback`).
  - Tại `validate()`, thực hiện kiểm tra kép domain học thuật: bắt buộc **cả** Google Hosted Domain (`profile._json?.hd?.toLowerCase() === 'student.agu.edu.vn'`) **và** địa chỉ email kết thúc bằng `@student.agu.edu.vn`; nếu sai trả `401 Unauthorized`.
  - Đồng thời truy vấn sớm `studentMaster` theo `institutionalEmail`; nếu `status === 'SUSPENDED'` trả `403 Forbidden` trước khi chuyển tiếp sang `AuthService.handleGoogleAuth()` thực hiện đối soát tồn tại và JIT Provisioning trong `$transaction`.
- **`RolesGuard` & `PermissionsGuard` (`common/guards/roles.guard.ts`, `common/guards/permissions.guard.ts`):**
  - Cả hai bỏ qua khi gặp `@Public()` hoặc khi endpoint không khai báo decorator tương ứng.
  - `RolesGuard` kiểm tra theo ngữ nghĩa **OR** (`requiredRoles.some(...)`): người dùng chỉ cần có ít nhất 1 Role được liệt kê.
  - `PermissionsGuard` kiểm tra theo ngữ nghĩa **AND** (`requiredPermissions.every(...)`): người dùng bắt buộc sở hữu **đủ toàn bộ** quyền hạt nhân được yêu cầu; Role không thể dùng để bỏ qua kiểm tra Permission.
- **`AuditLogService` (`infrastructure/audit/audit-log.service.ts`):**
  - Ghi nhận sự kiện vào bảng `activity_logs` (`actorUserId`, `action`, `resourceType`, `resourceId`, `oldValues`, `newValues`, `ipAddress`).
  - Trước khi lưu vào cột `JSONB`, hàm `scrub()` -> `scrubValue()` duyệt đệ quy sâu qua mọi Object/Array lồng nhau:
    - Bất kỳ thuộc tính nào có tên khớp biểu thức chính quy `/(password|token|secret|hash|authorization)/i` đều bị thay thế giá trị thành chuỗi **`'[REDACTED]'`**.
    - Tự động chuyển `Date` sang ISO-8601 (`toISOString()`) và `BigInt` sang chuỗi (`toString()`) để tương thích JSONB serialization.

---

## 2. Kiến trúc Lưu trữ Đối tượng & Toàn vẹn Tệp tin

### 2.1. Quản trị MinIO Object Storage (`infrastructure/storage/storage.service.ts`)

- **Khởi tạo & Ép chính sách Private Bucket (`onModuleInit`):**
  - `StorageService` kết nối tới MinIO bằng SDK `minio` (`8.0.7`) theo cấu hình `MINIO_ENDPOINT` (`localhost`), `MINIO_PORT` (`9000`), `MINIO_USE_SSL` (`false`), `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, bucket mặc định `agu-crm-storage`.
  - Khi ứng dụng boot, nếu bucket chưa tồn tại sẽ tự động tạo (`makeBucket(defaultBucket, 'us-east-1')`), sau đó gọi `enforcePrivatePolicy()` thiết lập policy JSON `{"Version":"2012-10-17","Statement":[]}` qua `setBucketPolicy` nhằm thu hồi toàn bộ quyền truy cập công khai.
- **Quy chuẩn Object Key & Phân tách tên gốc:**
  - Không bao giờ dùng trực tiếp tên tệp người dùng làm object key; luôn tạo UUID ngẫu nhiên qua `crypto.randomUUID()` theo tiền tố từng loại nghiệp vụ:
    - CV Sinh viên (`student.service.ts`): `resumes/${student.id}/${randomUUID()}.pdf`
    - Ảnh đại diện Sinh viên (`student.service.ts`): `avatars/${student.id}/${randomUUID()}.${ext}`
    - Logo Doanh nghiệp (`company.service.ts`): `logos/${company.id}/${randomUUID()}.${ext}`
  - Tên gốc chỉ được chuẩn hóa bằng `path.basename(file.originalname).slice(0, 255)` để lưu trong bảng `files.original_name`.
- **Thời hạn Presigned URL (`presignedGetObject`):**
  - **CV Sinh viên (`GET /api/v1/students/me/cvs/:cvId/download-url`)** và endpoint `/api/v1/health/storage-test`: **`900` giây (15 phút)**.
  - **Avatar Sinh viên** (`resolveAvatarUrl`) và **Logo Doanh nghiệp** (`resolveLogoUrl`): **`3600` giây (1 giờ)**.
  - Trường `storageKey` tuyệt đối không được trả ra ngoài trong API response.
- **Cơ chế Compensating Cleanup (Bù trừ giao dịch 2 pha):**
  - Do MinIO và PostgreSQL là hai hệ thống lưu trữ độc lập không dùng giao dịch phân tán 2PC:
    1. **Pha 1:** Upload nhị phân lên MinIO trước (`storageService.uploadFile`).
    2. **Pha 2:** Mở `prisma.$transaction` tạo bản ghi `files` và cập nhật tham chiếu (`student_cvs`, `students.avatar_file_id`, hoặc `companies.logo_file_id` kèm `FOR UPDATE`).
    3. **Bù trừ khi lỗi:** Nếu Pha 2 thất bại, khối `catch` gọi ngay `storageService.deleteFile(bucket, storageKey)` để xóa tệp mồ côi trên MinIO trước khi ném ngoại lệ HTTP. Khi thay thế/xóa tệp thành công, tệp cũ trên MinIO chỉ bị xóa **sau khi** DB transaction commit và xác nhận không còn bản ghi nào khác tham chiếu `fileId`.

### 2.2. Kiểm tra Tính toàn vẹn Tệp tải lên (Validation Pipes)

| Pipe kiểm tra | Tệp nguồn | Ngưỡng dung lượng | Định dạng & Phần mở rộng | Kiểm tra Chữ ký nhị phân (Magic Bytes) |
| :--- | :--- | :--- | :--- | :--- |
| **`PdfFileValidationPipe`** | `backend/src/common/pipes/pdf-file-validation.pipe.ts` | `0 < size <= 5MB` (`FileInterceptor` chặn sớm ở 5MB) | Ext `.pdf`, MIME `application/pdf` | 5 bytes đầu buffer phải khớp chính xác ASCII **`%PDF-`** |
| **`ImageFileValidationPipe`** | `backend/src/common/pipes/image-file-validation.pipe.ts` | `0 < size <= 2MB` (`FileInterceptor` chặn sớm ở 2MB) | MIME `image/jpeg`, `image/png`, `image/webp` | Buffer `>= 12` bytes: JPEG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`), WebP (`RIFF` ở `0..3` + `WEBP` ở `8..11`) |
| **`CompanyLogoValidationPipe`** | `backend/src/modules/company/pipes/company-logo-validation.pipe.ts` | `0 < size <= 5MB` *(Multer chặn stream ở `10MB` = `MAX * 2` để file 5–10MB vẫn nhận thông báo 400 nhất quán)* | Ext `.png`, `.jpg`, `.jpeg`, `.webp`; MIME tương ứng | Kiểm tra Magic Bytes tương ứng cho PNG, JPEG, WebP như trên |

---

## 3. Kiến trúc Cơ sở dữ liệu & Ràng buộc Mức PostgreSQL

Dựa trên `backend/prisma/schema.prisma` (17 models, 5 enums) và 10 tệp SQL trong `backend/prisma/migrations/`, hệ thống khai thác sâu các tính năng đặc thù của **PostgreSQL 16** kết hợp **Prisma ORM**:

### 3.1. Kiểu dữ liệu Chuyên biệt & Chiến lược Định danh

- **`UUID` (`@db.Uuid`, `@default(dbgenerated("gen_random_uuid()"))`):** Áp dụng cho khóa chính ở toàn bộ 15 bảng độc lập (2 bảng nối `user_roles`, `role_permissions` sử dụng Composite Primary Key `@@id([userId, roleId])` và `@@id([roleId, permissionId])`), triệt tiêu nguy cơ dò quét ID tuần tự (Enumeration/IDOR).
- **`TIMESTAMPTZ(6)` (`@db.Timestamptz(6)`):** Lưu thời điểm kèm múi giờ ở độ phân giải microsecond cho mọi cột `created_at`, `updated_at`, `last_login_at`, `reviewed_at`, `read_at`.
- **`DATE` (`@db.Date`):** Tách biệt kiểu ngày thuần túy không mang giờ/múi giờ cho `date_of_birth`, `start_date`, `end_date`.
- **`DECIMAL(3, 2)` (`@db.Decimal(3, 2)`):** Lưu điểm `students.gpa` chính xác thập phân, tránh sai số kiểu số thực dấu phẩy động.
- **`BIGINT` (`BigInt`):** Lưu kích thước tệp `files.size_bytes`.
- **`JSONB` (`@db.JsonB`):** Lưu ảnh chụp trạng thái dữ liệu `old_values` và `new_values` trong `activity_logs` ở dạng nhị phân đã phân tích cú pháp của PostgreSQL.
- **Native PostgreSQL `ENUM`:** 5 kiểu `user_status`, `student_status`, `company_verification_status`, `company_relationship_status`, `verification_request_status`.

### 3.2. Chỉ mục Nâng cao & Ràng buộc Toàn vẹn trong `prisma/migrations/`

Đối với các bất biến nghiệp vụ mà Prisma schema DSL chưa hỗ trợ khai báo trực tiếp, dự án bổ sung các lệnh DDL thuần trong các file migration SQL:

| Loại ràng buộc | Tên đối tượng SQL | Bảng & Biểu thức SQL thực tế | Ý nghĩa bảo vệ toàn vẹn |
| :--- | :--- | :--- | :--- |
| **Partial Unique Index** | `uq_student_cvs_single_default` | `ON student_cvs (student_id) WHERE is_default = TRUE` | Bảo đảm tối đa 01 CV mặc định/sinh viên kể cả khi có tranh chấp đồng thời. |
| **Expression Unique Index** | `uq_student_skills_name` | `ON "student_skills" ("student_id", LOWER("skill_name"))` | Chống trùng lặp tên kỹ năng không phân biệt chữ hoa/thường (`React` ≡ `react`). |
| **Partial Unique Index** | `uq_company_contacts_primary_active` | `ON "company_contacts" ("company_id") WHERE "is_primary" = TRUE AND "is_active" = TRUE` | Bảo đảm mỗi công ty chỉ có tối đa 01 Primary Contact đang hoạt động. |
| **Partial Unique Index** | `uq_company_pending_verification` | `ON "company_verification_requests" ("company_id") WHERE "status" = 'PENDING'` | Ngăn gửi trùng lặp yêu cầu xét duyệt đang chờ xử lý. |
| **Partial Unique Index** | `uq_notifications_user_event_key` | `ON "public"."notifications" ("user_id", "event_key") WHERE "event_key" IS NOT NULL` | Bảo đảm tính lũy đẳng (Idempotency), chống tạo trùng thông báo cùng sự kiện. |
| **CHECK Constraint** | `chk_cvr_rejected_reason` | `CHECK ("status" <> 'REJECTED' OR ("reason" IS NOT NULL AND length(trim("reason")) > 0))` | Ép buộc ở mức engine CSDL phải có lý do từ chối khác rỗng khi `REJECTED`. |
| **CHECK Constraint** | `chk_notifications_read_consistency` | `CHECK (("is_read" = FALSE AND "read_at" IS NULL) OR ("is_read" = TRUE AND "read_at" IS NOT NULL))` | Đảm bảo nhất quán tuyệt đối giữa cờ `is_read` và dấu thời gian `read_at`. |

### 3.3. Chính sách Toàn vẹn Tham chiếu (`ON DELETE`) & Concurrency Control

- **`ON DELETE RESTRICT`:** Bảo vệ dữ liệu gốc và chứng cứ pháp lý/thẩm định (`roles` -> `user_roles`, `student_masters` -> `students`, `users` -> `students`, `files` -> `student_cvs`, `companies` -> `company_contacts`, `companies` & `users (submitter)` -> `company_verification_requests`).
- **`ON DELETE CASCADE`:** Tự động dọn dữ liệu phụ thuộc hoàn toàn vào thực thể cha (`users` -> `user_roles`, `roles` & `permissions` -> `role_permissions`, `students` -> `student_skills` / `student_experiences` / `student_projects` / `student_cvs`, `users` -> `notifications`).
- **`ON DELETE SET NULL`:** Bảo toàn bản ghi lịch sử/tài nguyên khi actor hoặc file tùy chọn bị gỡ (`users (assigner)` -> `user_roles`, `users` -> `student_masters.user_id`, `files` -> `students.avatar_file_id` & `companies.logo_file_id`, `users` -> `company_contacts.user_id`, `users (reviewer)` -> `company_verification_requests`, `users` -> `files.owner_user_id` & `activity_logs.actor_user_id`).
- **Kiểm soát đồng thời tại tầng ứng dụng:** Kết hợp **Pessimistic Locking** (`SELECT id FROM public.companies WHERE id = ... FOR UPDATE` trong `CompanyService`) và **Conditional Atomic Update / Optimistic Locking** (`updateMany` kèm điều kiện `userId: null` hoặc `verificationStatus: PENDING`).

---

## 4. Kiến trúc Frontend SPA/CSR & Quản lý Trạng thái

### 4.1. HTTP Client & Cơ chế Silent Refresh Queue (`frontend/src/shared/api/axiosClient.ts`)

- **Khởi tạo:** `baseURL` lấy từ `import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1"`, `Content-Type: "application/json"`, `withCredentials: true` (truyền HttpOnly Cookie), `timeout: 15000` (15 giây).
- **Request Interceptor:** Tự động đọc `localStorage.getItem("access_token")` và đính `Authorization: Bearer <token>`.
- **Response Interceptor:**
  1. **Xử lý Phiên hạn chế (`403 PASSWORD_CHANGE_REQUIRED`):** Cập nhật cờ `mustChangePassword = true` vào `user_info` trong `localStorage` và chuyển hướng cưỡng bức về `/change-password`.
  2. **Xử lý Hết hạn Token (`401 Unauthorized`) với Concurrent Request Queue:**
     - Bỏ qua tự động refresh đối với `/auth/login` và `/auth/refresh` (nếu `/auth/refresh` thất bại hoặc request đã từng `_retry = true` -> gọi `clearSessionAndRedirect()` xóa `access_token`, `user_info` và chuyển về `/login`).
     - Dùng biến trạng thái `isRefreshing` và hàng đợi `failedQueue` (`Array<{ resolve, reject }>`): nếu nhiều API cùng gặp `401` đồng thời, chỉ request đầu tiên gọi `axios.post("${BASE_URL}/auth/refresh", {}, { withCredentials: true })` (dùng instance `axios` gốc để tránh lặp interceptor), các request còn lại chờ trong Promise queue. Khi nhận được `accessToken` mới, gọi `processQueue(null, newAccessToken)` và phát lại toàn bộ hàng đợi.

### 4.2. Quản lý Server State, Định tuyến Phân tách Layout & Guards

- **TanStack Query v5 (`frontend/src/app/providers.tsx`):**
  - Cấu hình `QueryClient` toàn cục: `staleTime: 60 * 1000` (1 phút), `gcTime: 5 * 60 * 1000` (5 phút), `retry: 1`, `refetchOnWindowFocus: false`.
  - Khi người dùng đăng xuất trong `frontend/src/layouts/AppLayout.tsx`, gọi `queryClient.clear()` để xóa triệt để cache dữ liệu phiên cũ.
- **Code Splitting & Layout Separation (`frontend/src/app/router.tsx`):**
  - Toàn bộ page component được nạp bất đồng bộ qua `React.lazy()` bọc trong `<Suspense fallback={<PageLoader />}>`.
  - Phân tách 4 layout tại `frontend/src/layouts/`: `AuthLayout` (`/login`, `/register`), `FocusLayout` (`/change-password`), `AppLayout` (không gian làm việc theo vai trò kèm `AppSidebar`, `AppHeader`, `MobileNavigation` và banner trạng thái xác thực cho `EMPLOYER`), và `PublicLayout` *(đã xây dựng component nhưng chưa gắn vào route nào)*.
- **Route Guards (`frontend/src/features/auth/components/AuthGuards.tsx`):**
  - `ProtectedWorkspaceGuard`: (1) Chưa có `access_token` -> `/login`; (2) Nếu `mustChangePassword === true` và không phải `STUDENT` -> ép về `/change-password`; (3) Nếu khai báo `allowedRoles`, đối soát qua `hasAllowedRole()` (ánh xạ `ADMIN` ↔ `SYSTEM_ADMIN`), sai vai trò -> chuyển về trang mặc định của vai trò (`getDefaultRouteByRole`). *(Ghi nhận thực tế: nhánh `/admin/*` trong `router.tsx` hiện mới dùng `ProtectedWorkspaceGuard` mặc định, chưa truyền `allowedRoles={["SYSTEM_ADMIN"]}`).*
  - `FocusLayoutGuard`: Chặn chưa đăng nhập -> `/login`; chặn `STUDENT` -> `/student/jobs`; nếu `mustChangePassword === false` -> đẩy vào workspace tương ứng.

### 4.3. Hệ thống Design Tokens & Responsive (`frontend/src/styles/`, `frontend/tailwind.config.js`)

- **Kiến trúc CSS Variables 2 tầng (`tokens.css`, `globals.css`, `tailwind.config.js`):**
  - Định nghĩa toàn bộ biến màu, bán kính bo góc (`--radius-xs` `6px` đến `--radius-panel` `24px`, `--radius-pill` `999px`) và bóng đổ (`--shadow-sm/md/lg`) trên `:root` (Light mode) và `[data-theme="dark"]` (Dark mode, tắt `box-shadow` về `none` và phân lớp bằng viền `--c-line`), sau đó ánh xạ vào Tailwind CSS v3.
  - Màu thương hiệu chủ đạo là họ Teal (`--c-brand-600: #1D4E5F`), kết hợp bảng màu phụ (`clay`, `sand`, `sage`, `mist`, `mauve`), trung tính (`canvas`, `surface`, `subtle`, `line`, `ink`), và ngữ nghĩa (`success`, `warning`, `danger`, `info`, `neutral`).
  - Typography nạp qua Google Fonts (`frontend/index.html`): `Be Vietnam Pro` (`html` `16px`, `body` `0.875rem` / `14px` tối ưu mật độ CRM) và `JetBrains Mono` (`font-mono` cho MSSV, MST, mã định danh), đi kèm hỗ trợ `prefers-reduced-motion: reduce`.
- **Breakpoints & React 19 `useSyncExternalStore`:**
  - `tailwind.config.js` ghi đè hoàn toàn `theme.screens` chỉ còn 2 mốc: `md: "768px"` (Tablet) và `desktop: "1025px"` (Desktop); dưới `768px` theo Mobile-first.
  - `frontend/src/shared/hooks/useMediaQuery.ts` và `frontend/src/shared/hooks/useTheme.ts` cùng sử dụng `useSyncExternalStore` chuẩn React 19 (kết hợp `MutationObserver` theo dõi `[data-theme]` và `storage` event giữa các tab) để tránh cascading render.

---

## 5. Đối chiếu Các Quyết định Kiến trúc (Architecture Decisions) từ `docs/`

| Quyết định Kiến trúc | Lựa chọn Áp dụng | Tài liệu Căn cứ | Lý do Kỹ thuật & Đánh đổi (Trade-offs) được Ghi nhận |
| :--- | :--- | :--- | :--- |
| **Phong cách Kiến trúc Tổng thể** | **Modular Monolith** + Monorepo *(thay vì Microservices)* | `README.md` (Mục 3.1), `docs/Scope_Project_WebCRM.md` (Mục 15, 25 Q5) | Tách rõ ranh giới nghiệp vụ (Bounded Contexts), giao tiếp liên module qua Public Service Interface / `ApplicationOrchestratorService`, cấm truy vấn bảng chéo module; loại bỏ độ trễ mạng, giao dịch phân tán (2PC), Distributed Tracing và chi phí DevOps phức tạp trong khung 4 tháng khóa luận, vẫn giữ khả năng tách module thành Microservice sau này. |
| **Nền tảng Backend** | **NestJS + TypeScript** *(loại bỏ Go; dùng Express adapter)* | `README.md` (Mục 3.2), `docs/Scope_Project_WebCRM.md` (`v1.2` dòng 651), `docs/Functional_Requirements_Web_CRM.md` (dòng 651) | Tài liệu `v1.2` thống nhất 100% Backend dùng NestJS + TypeScript (loại bỏ đề cập cũ về Go) để đồng bộ Static Typing toàn Monorepo từ Backend Contract đến Frontend Client, tận dụng kiến trúc Modular, DI, Guards, Pipes và Swagger OpenAPI 3.0. *(Lưu ý: `docs/` không lưu văn bản so sánh định lượng riêng giữa NestJS và Express thuần).* |
| **Nền tảng Frontend** | **React 19 + Vite (SPA/CSR)** *(thay cho đề xuất mở Next.js)* | `README.md` (dòng 195, 396, 660), `docs/DESIGN_SYSTEM.md` (Mục 1), `docs/Scope_Project_WebCRM.md` (dòng 549) | Tài liệu Scope ban đầu ghi mở *"React / Next.js"*; bản thiết kế chính thức và mã nguồn chốt **React 19 + Vite (SPA)** kết hợp React Router v7 (`React.lazy`) và TanStack Query v5 để tối ưu tốc độ HMR/build, tách bạch lớp SPA thuần giao tiếp REST API với NestJS qua JWT + HttpOnly Cookie. *(Lưu ý: `docs/` không có mục phân tích riêng lý do không chọn SSR của Next.js).* |
| **Cơ sở dữ liệu & ORM** | **PostgreSQL 16 + Prisma ORM** *(kết hợp Raw SQL Migrations)* | `docs/DATABASE_ARCHITECTURE_SPECIFICATION.md` (Mục 1 & 4), `docs/reports/MODULE_02_COMPLETION_REPORT.md` (Mục 11.4) | PostgreSQL 16 giữ vai trò "Single Source of Truth" đảm bảo chuẩn 3NF, ACID transaction, `FOR UPDATE`, `UUID`, `TIMESTAMPTZ`, `DECIMAL`, `JSONB`, Partial Unique Index và CHECK constraint; Prisma đảm bảo Type-safe và chống SQL Injection, kết hợp file migration SQL thuần cho các ràng buộc mà Prisma DSL chưa hỗ trợ trực tiếp. |
| **Lưu trữ Tệp Nhị phân** | **MinIO (S3-Compatible)** | `docs/DATABASE_ARCHITECTURE_SPECIFICATION.md` (Mục 1.4), `docs/Scope_Project_WebCRM.md` (Mục 15) | Tách biệt Object Storage Boundary: PostgreSQL chỉ giữ metadata (`files`), tuyệt đối không lưu `BYTEA`/BLOB; toàn bộ file CV/Avatar/Logo đặt trong bucket MinIO chế độ Private và truy cập tạm thời qua Presigned URL chuẩn S3. |
| **Xác thực Sinh viên** | **Google SSO (OIDC) + JIT Provisioning** *(thay Self-Registration & Pre-provisioning)* | `docs/modules/SRS_Module_02_StudentRegistration_Profile.md` (Mục 2), `docs/DESIGN_SYSTEM.md` (Mục 10.3 & 14) | Thay thế mô hình tự đăng ký theo MSSV (rủi ro mạo danh cao do MSSV công khai) và mô hình cấp sẵn mật khẩu tạm từ CCCD/Ngày sinh (rủi ro lộ danh sách lớp, tạo tài khoản rác, UX gián đoạn). Google SSO `@student.agu.edu.vn` + Atomic JIT Provisioning đạt **Zero Password Storage**, **Zero Trust Identity**, **Zero Admin Overhead** (khôi phục MK qua Google Workspace) và **1-Click UX**, đồng thời kế thừa dữ liệu chính quy từ whitelist `student_masters`. |
