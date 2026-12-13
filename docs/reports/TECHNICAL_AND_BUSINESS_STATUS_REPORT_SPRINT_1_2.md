# Báo cáo Hiện trạng Kỹ thuật & Nghiệp vụ Hệ thống (Sprint 1 – Sprint 2)

> **Dự án:** Hệ sinh thái Web CRM Hỗ trợ Kết nối Sinh viên và Doanh nghiệp — Trường Đại học An Giang (AGU Recruitment CRM)  
> **Mục đích tài liệu:** Tổng hợp hiện trạng kỹ thuật và nghiệp vụ chính xác 100% từ mã nguồn thực tế phục vụ viết **Chương 1 – Khóa luận tốt nghiệp**  
> **Phạm vi khảo sát:** `infrastructure/`, `backend/prisma/schema.prisma`, `backend/prisma/migrations/`, `backend/prisma/seed*.ts`, `backend/package.json`, `backend/src/`, `frontend/package.json`, `frontend/src/`  
> **Ngày lập báo cáo:** 12/12/2026  

---

## Tóm tắt Điều hành (Executive Summary)

Tại thời điểm kết thúc giai đoạn **Sprint 1 – Sprint 2**, hệ thống **AGU Recruitment CRM** đã hoàn thiện phần nền tảng hạ tầng, kiến trúc bảo mật, cơ sở dữ liệu lõi và các luồng nghiệp vụ nền tảng (Onboarding & Hồ sơ) gồm:
- **Hạ tầng & Kiến trúc lõi:** Đóng gói Docker cho **PostgreSQL 16** và **MinIO S3 Object Storage** (bucket private); Backend NestJS chuẩn hóa Global Prefix `/api/v1`, Swagger `/api/docs`, `ValidationPipe` chống Mass Assignment, `HttpExceptionFilter` chuẩn JSON Envelope, `AuditLogService` ghi nhật ký bất biến vào `activity_logs`.
- **Xác thực & Phân quyền (Module 01):** Hoàn thiện mô hình RBAC 5 bảng (**4 Roles**, **23 Permissions**), chuỗi **3 tầng Global Guards** (`JwtAuthGuard` -> `RolesGuard` -> `PermissionsGuard`), cơ chế JWT Access Token + HttpOnly Refresh Cookie Rotation (kèm Silent Refresh Queue trên Frontend), và luồng bắt buộc đổi mật khẩu lần đầu (`FocusLayout`).
- **Hồ sơ Sinh viên & Tra cứu Nhân tài (Module 02 & 03):** Sinh viên AGU đăng nhập qua **Google OAuth 2.0 SSO + JIT Provisioning** đối soát với danh mục gốc `student_masters`; quản lý thông tin cá nhân, ảnh đại diện, bật/tắt công khai hồ sơ nghề nghiệp, CRUD Kỹ năng / Kinh nghiệm / Dự án, và quản lý đa phiên bản CV PDF trên MinIO qua Presigned URL. Doanh nghiệp và Career Center có thể tìm kiếm, xem chi tiết hồ sơ công khai.
- **Đăng ký & Thẩm định Doanh nghiệp (Module 04) + Thông báo In-app:** Hoàn thiện quy trình tự đăng ký Doanh nghiệp nguyên tử 3 bước, quản lý hồ sơ tiền thẩm định + upload logo trên MinIO, gửi/gửi lại yêu cầu xét duyệt, hàng đợi thẩm định của Career Center (Phê duyệt / Từ chối kèm lý do bắt buộc), và phát thông báo In-app lũy đẳng (`NotificationModule`).
- **Phân hệ chưa triển khai nghiệp vụ (Sprint sau):** Các phân hệ **Tuyển dụng/Việc làm (`job`)**, **Ứng tuyển (`application`)**, **Phễu Kanban (`recruitment`/`pipeline`)**, **Phỏng vấn (`interview`)**, **CRM 360° (`crm`)**, **Sự kiện (`event`)**, **Báo cáo (`reports`)** và giao diện quản trị `admin` hiện mới dừng ở mức thư mục khung (`.gitkeep`) hoặc trang giao diện khung (UI placeholder).

---

## 1. Tech Stack & Hạ tầng (Technology Stack & Infrastructure)

> **Lưu ý về phiên bản:** Cột *Khai báo (`package.json`)* ghi nhận dải phiên bản trong manifest; cột *Phiên bản cài đặt thực tế* được đối chiếu trực tiếp từ tệp `package.json` của từng gói trong `node_modules/` tại thời điểm khảo sát.

### 1.1. Hạ tầng Container & Môi trường thực thi (Docker & Runtime)

| Thành phần | Công nghệ / Image | Phiên bản / Cấu hình thực tế | Cổng / Volume / Ghi chú kỹ thuật | Nguồn xác minh |
| :--- | :--- | :--- | :--- | :--- |
| **Runtime Node.js** | Node.js | `v24.16.0` | Chạy Backend NestJS & toolchain Frontend Vite | Môi trường máy chủ khảo sát |
| **Container Engine** | Docker | `29.5.3` | Điều phối dịch vụ PostgreSQL và MinIO | Môi trường máy chủ khảo sát |
| **Database Container** | `postgres:16-alpine` (`university-crm-postgres`) | PostgreSQL `16` (Alpine Linux) | Port `${POSTGRES_PORT:-5432}:5432`, DB mặc định `university_crm`, volume `postgres_data:/var/lib/postgresql/data` | `infrastructure/docker-compose.yml` |
| **Object Storage Container** | `pgsty/minio:latest` (`university-crm-minio`) | MinIO S3-compatible | Command `server /data --console-address ":9001"`; Port `9000:9000` (S3 API) & `9001:9001` (Console); volume `minio_data:/data`; Bucket mặc định `agu-crm-storage` | `infrastructure/docker-compose.yml`, `.env.example` |

### 1.2. Backend Stack (`backend/package.json`)

| Nhóm | Thư viện / Công nghệ | Khai báo (`package.json`) | Phiên bản cài đặt thực tế | Vai trò trong kiến trúc |
| :--- | :--- | :--- | :--- | :--- |
| **Framework lõi** | `@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express` | `^12.0.1` | `12.1.3` | Kiến trúc Modular Monolith, DI, Express HTTP Adapter |
| **Cấu hình & CLI** | `@nestjs/config`, `@nestjs/cli` | `^12.0.1` / `^12.0.0` | `12.0.1` | Quản lý biến môi trường và build CLI |
| **API Docs** | `@nestjs/swagger` | `^12.0.2` | `12.0.2` | Sinh tài liệu OpenAPI UI tại `/api/docs` (hỗ trợ `JWT-auth` Bearer) |
| **Reactive & Metadata** | `rxjs`, `reflect-metadata` | `^7.8.1`, `^0.2.2` | `7.8.2` | Xử lý luồng bất đồng bộ và Decorator reflection |
| **ORM & Database** | `@prisma/client`, `prisma` | `^6.19.3` | `6.19.3` | ORM type-safe, Migration CLI (`backend/prisma.config.ts`) |
| **Authentication** | `@nestjs/jwt`, `@nestjs/passport`, `passport` | `^12.0.3`, `^12.0.1`, `^0.7.0` | `12.0.3`, `12.0.1`, `0.7.0` | Ký/xác thực JWT và tích hợp chiến lược Passport |
| **OAuth 2.0 & JWT Strategy** | `passport-google-oauth20`, `passport-jwt` | `^2.0.0`, `^4.0.1` *(root)* | `2.0.0`, `4.0.1` *(root)* | Google SSO (`student.agu.edu.vn`) và Extract JWT Bearer *(Lưu ý: `passport-jwt` hiện được khai báo tại root `package.json` và resolve từ root `node_modules`)* |
| **Bảo mật & Cookie** | `bcrypt`, `cookie-parser` | `^6.0.0`, `^1.4.7` | `6.0.0`, `1.4.7` | Băm mật khẩu (`SALT_ROUNDS = 10`), đọc HttpOnly `refreshToken` cookie |
| **Validation & Transform** | `class-validator`, `class-transformer` | `^0.15.1`, `^0.5.1` | `0.15.1`, `0.5.1` | DTO validation kết hợp Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) |
| **Object Storage SDK** | `minio` | `^8.0.7` | `8.0.7` | Kết nối MinIO S3 (`putObject`, `presignedGetObject`, `removeObject`, `setBucketPolicy`) |
| **Ngôn ngữ & Kiểm thử** | `typescript`, `jest`, `ts-jest`, `supertest`, `oxlint`, `prettier` | `^6.0.2`, `^30.0.0`, `^29.4.0`, `^7.0.0`, `^1.58.0`, `^3.4.2` | `6.0.3`, `30.5.2`, `oxlint 1.88.0`, `prettier 3.9.10` | Biên dịch ES2023 (`nodenext`), Unit/E2E Test, Linting & Formatting |

### 1.3. Frontend Stack (`frontend/package.json`)

| Nhóm | Thư viện / Công nghệ | Khai báo (`package.json`) | Phiên bản cài đặt thực tế | Vai trò trong kiến trúc |
| :--- | :--- | :--- | :--- | :--- |
| **UI Library** | `react`, `react-dom` | `^19.3.1` | `19.3.1` | Giao diện người dùng SPA theo hướng Component |
| **Routing** | `react-router-dom` | `^7.18.4` | `7.18.4` | Định tuyến phân tách Layout, Lazy Loading & Route Guards |
| **Build Tool & Ngôn ngữ** | `vite`, `@vitejs/plugin-react`, `typescript` | `^8.3.4`, `^6.1.2`, `^5.6.3` | `vite 8.3.4`, `ts 5.9.3` | Bundler phát triển (`port 5173`) & alias `@/*` -> `src/*` |
| **Server State & HTTP** | `@tanstack/react-query`, `axios` | `^5.104.5`, `^1.20.0` | `5.104.5`, `1.20.0` | Cache truy vấn (`staleTime: 60s`), Mutation, Silent Refresh Token Queue |
| **Form & Validation** | `react-hook-form`, `@hookform/resolvers`, `zod` | `^7.92.0`, `^7.0.7`, `^4.6.7` | `7.92.0`, `7.0.7`, `4.6.7` | Quản lý form & xác thực schema phía client đồng bộ DTO |
| **Styling & Design System** | `tailwindcss`, `postcss`, `autoprefixer`, `class-variance-authority`, `tailwind-merge` | `^3.4.19`, `^8.5.31`, `^10.6.1`, `^0.7.1`, `^3.7.0` | `3.4.19`, `8.5.31`, `10.6.1`, `0.7.1`, `3.7.0` | CSS Tokens (`tokens.css` Light/Dark mode), Breakpoints tùy biến (`md: 768px`, `desktop: 1025px`) |
| **Biểu tượng & Linting** | `lucide-react`, `eslint` | `^1.59.0`, `^10.13.0` | `1.59.0`, `10.13.0` | Bộ icon nhất quán & kiểm tra tĩnh mã nguồn |

---

## 2. Cấu trúc Module (Backend & Frontend)

### 2.1. Backend (`backend/src/modules/` và `backend/src/infrastructure/`)

Thư mục `backend/src/modules/` hiện có **11 thư mục module** (trong đó **4 module đã triển khai đầy đủ** và được nạp trong `AppModule`, **7 module khung** đang chứa `.gitkeep` cho các Sprint tiếp theo). Bên cạnh đó, tầng `backend/src/infrastructure/` có **3 module hạ tầng** đang hoạt động.

| STT | Đường dẫn | Tên Module / Lớp | Trạng thái | Mô tả chức năng thực tế từ mã nguồn |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `modules/auth` | `AuthModule` | **Đã hoàn thiện** | Đăng nhập Email/Password (chặn Student), Google OAuth 2.0 SSO + JIT Provisioning (`GoogleStrategy`), làm mới token xoay vòng qua HttpOnly Cookie, đăng xuất, xem tài khoản hiện tại, đổi mật khẩu, đăng ký SV (`register-student` API), điều phối đăng ký DN nguyên tử (`ApplicationOrchestratorService`), và các endpoint test RBAC. |
| 2 | `modules/student` | `StudentModule` | **Đã hoàn thiện** | Quản lý hồ sơ cá nhân SV (`GET/PATCH /students/me`), ảnh đại diện trên MinIO (`POST/DELETE /students/me/avatar`), bật/tắt công khai hồ sơ (`PATCH /students/me/visibility`), CRUD Kỹ năng, Kinh nghiệm, Dự án, quản lý đa bản CV PDF trên MinIO (Presigned URL, đặt mặc định, đổi tên, xóa), và tìm kiếm/xem hồ sơ công khai (`CareerProfileController`). |
| 3 | `modules/company` | `CompanyModule` | **Đã hoàn thiện** | Vòng đời tiền thẩm định cho Employer (`EmployerCompanyController`: xem hồ sơ & trạng thái dẫn xuất, cập nhật thông tin, upload logo lên MinIO, gửi/nộp lại yêu cầu xét duyệt) và luồng xét duyệt cho Career Center (`CareerCenterCompanyController`: hàng đợi phân trang/lọc/tìm kiếm, xem chi tiết, phê duyệt/từ chối), cung cấp hàm `canCompanyRecruit()`. |
| 4 | `modules/notification` | `NotificationModule` | **Đã hoàn thiện** | Cung cấp API thông báo In-app (`GET /notifications`, `unread-count`, `read-all`, `:id/read`) và public contract `createNotification()` hỗ trợ idempotency qua `eventKey` cùng cơ chế cô lập lỗi (Fault Isolation) để không làm gián đoạn transaction nghiệp vụ chính. |
| 5 | `infrastructure/database` | `PrismaModule` | **Đã hoàn thiện** | Module toàn cục quản lý vòng đời kết nối PostgreSQL qua `PrismaService`. |
| 6 | `infrastructure/storage` | `StorageModule` | **Đã hoàn thiện** | Đóng gói `Minio.Client` (`StorageService`), tự động khởi tạo bucket `agu-crm-storage` ở chế độ **private** khi boot, hỗ trợ upload, xóa object và sinh Presigned URL. |
| 7 | `infrastructure/audit` | `AuditLogModule` | **Đã hoàn thiện** | Cung cấp `AuditLogService.record()` ghi nhận hành động vào bảng `activity_logs`, tự động ẩn thông tin nhạy cảm (`password`, `token`, `secret`, `hash`, `authorization` -> `[REDACTED]`). |
| 8 | `modules/application` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Dự kiến quản lý nộp đơn & rút đơn ứng tuyển của sinh viên (Sprint sau). |
| 9 | `modules/audit-log` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Ghi log đã chạy qua `infrastructure/audit`; thư mục này dự kiến bổ sung Controller tra cứu Audit Log cho Admin. |
| 10 | `modules/crm` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Dự kiến quản lý quan hệ đối tác Doanh nghiệp CRM 360° cho Career Center. |
| 11 | `modules/event` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Dự kiến quản lý sự kiện hướng nghiệp và ngày hội việc làm. |
| 12 | `modules/interview` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Dự kiến quản lý đặt lịch và phản hồi phỏng vấn. |
| 13 | `modules/job` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Dự kiến quản lý đăng tin tuyển dụng, phê duyệt tin và tìm kiếm việc làm. |
| 14 | `modules/recruitment` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Dự kiến quản lý phễu tuyển dụng ứng viên (Kanban pipeline). |

### 2.2. Frontend (`frontend/src/features/`)

Thư mục `frontend/src/features/` hiện có **11 thư mục tính năng** (gồm **4 feature hoàn chỉnh kết nối API**, **2 feature khung giao diện UI placeholder**, và **5 feature khung `.gitkeep`**), phối hợp cùng các lớp kiến trúc dùng chung tại `src/app/`, `src/layouts/`, `src/components/ui/`, `src/shared/` và `src/styles/`.

| STT | Thư mục | Tên Feature | Trạng thái | Mô tả chức năng thực tế từ mã nguồn |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `features/auth` | Xác thực & Onboarding | **Đã hoàn thiện** | Trang đăng nhập (`LoginPage`: nút Google SSO AGU + form Email/Password + modal Quên mật khẩu), xử lý callback SSO (`AuthCallbackPage`), đăng ký doanh nghiệp 3 bước (`CompanyRegisterPage` + Stepper + Success State), đổi mật khẩu bắt buộc lần đầu (`ChangePasswordPage`), trang lỗi `UnauthorizedPage` & `ForbiddenPage`, và `AuthGuards`. |
| 2 | `features/students` | Hồ sơ & Việc làm Sinh viên | **Hoàn thiện Hồ sơ / Placeholder Việc làm** | `StudentProfilePage`: Tích hợp đầy đủ `useStudentProfileQueries` cho thông tin học thuật gốc (read-only), avatar, visibility toggle, form thông tin cá nhân, tab Kỹ năng / Kinh nghiệm / Dự án, và kho đa CV PDF (`CvsSection` có kéo-thả, xem trước/tải xuống qua Presigned URL). `StudentJobsPage`: hiện là trang khung UI tĩnh. |
| 3 | `features/companies` | Doanh nghiệp & Thẩm định | **Đã hoàn thiện** | Dành cho Employer: `EmployerProfilePage` (chỉnh sửa hồ sơ khi được phép, upload logo, gửi/nộp lại xét duyệt, xem lịch sử), `CompanyVerificationStatusPage`. Dành cho Career Center: `CompanyApprovalsPage` (hàng đợi theo tab trạng thái, tìm kiếm debounce, sắp xếp, `CompanyVerificationDetailDrawer`, `VerifyCompanyModals` duyệt/từ chối). |
| 4 | `features/career-profiles` | Tra cứu Hồ sơ Công khai | **Đã hoàn thiện** | `CareerProfilesPage` (tìm kiếm theo `major` & `skill` đồng bộ URL query params + debounce 380ms) và `CareerProfileDetailPage` (hiển thị 5 khối thông tin công khai) dùng chung cho cả `EMPLOYER` và `CAREER_CENTER`. |
| 5 | `features/pipeline` | Phễu Ứng viên Kanban | **Khung UI Placeholder (Có check trạng thái DN)** | `EmployerPipelinePage`: Hiển thị khung Kanban 6 cột tĩnh, nhưng đã tích hợp `useMyCompany()` để khóa nút *"Tạo tin tuyển dụng mới"* nếu doanh nghiệp chưa đạt `APPROVED`. |
| 6 | `features/crm` | Quản lý Đối tác CRM | **Khung UI Placeholder** | `CareerCenterCrmPage`: Khung giao diện chờ cho CRM 360° và các route điều hướng tạm của Career Center, chưa kết nối API. |
| 7 | `features/applications` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Dự kiến quản lý đơn ứng tuyển của sinh viên. |
| 8 | `features/interviews` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Dự kiến quản lý lịch phỏng vấn. |
| 9 | `features/jobs` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Dự kiến quản lý và tìm kiếm tin tuyển dụng. |
| 10 | `features/notifications` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Thư mục feature còn rỗng; thành phần `NotificationPopover` ở `layouts/app-navigation/` hiện đang hiển thị empty state tĩnh ở Bước 1, chưa gọi API `/notifications`. |
| 11 | `features/reports` | *(Khung `.gitkeep`)* | **Chưa triển khai** | Dự kiến tổng hợp báo cáo thống kê tuyển dụng. |

---

## 3. Kiến trúc Cơ sở dữ liệu (`backend/prisma/schema.prisma`)

Tổng cộng trong `backend/prisma/schema.prisma` hiện có chính xác **17 models (bảng)** và **5 Enums**. Cơ sở dữ liệu sử dụng khóa chính kiểu `UUID` sinh tự động bằng `gen_random_uuid()`, mốc thời gian `TIMESTAMPTZ(6)`, và đã trải qua **10 bản SQL migrations** trong `backend/prisma/migrations/`.

### 3.1. Danh sách 17 Bảng theo 4 Nhóm Nghiệp vụ

#### Nhóm 1: Xác thực & Phân quyền RBAC (5 bảng)
1. **`User` (`users`)**: Tài khoản xác thực trung tâm (`id`, `email` unique, `password_hash`, `status` [`UserStatus`], `must_change_password`, `last_login_at`, `created_at`, `updated_at`).
2. **`Role` (`roles`)**: Danh mục vai trò hệ thống (`id`, `code` unique, `name`, `description`).
3. **`Permission` (`permissions`)**: Danh mục quyền hạn hạt nhân (`id`, `code` unique, `name`, `module`, `description`).
4. **`UserRole` (`user_roles`)**: Bảng trung gian gán vai trò cho người dùng, **Composite Primary Key** `[user_id, role_id]`, lưu `assigned_at` và `assigned_by` (tham chiếu Admin).
5. **`RolePermission` (`role_permissions`)**: Bảng trung gian ma trận Role – Permission, **Composite Primary Key** `[role_id, permission_id]`, lưu `granted_at`.

#### Nhóm 2: Dữ liệu gốc & Hồ sơ năng lực Sinh viên (6 bảng)
6. **`StudentMaster` (`student_masters`)**: Dữ liệu học thuật gốc do Nhà trường nạp (bất biến bởi sinh viên): `student_code` (unique), `full_name`, `institutional_email` (unique), `major`, `faculty`, `academic_year`, `citizen_id` (unique), `date_of_birth`, `status` [`StudentStatus`], và khóa ngoại 1-1 `user_id` (unique, nullable, gán khi kích hoạt/JIT).
7. **`Student` (`students`)**: Hồ sơ năng lực cá nhân sinh viên được phép cập nhật: liên kết 1-1 `student_master_id` (unique, `ON DELETE RESTRICT`), `user_id` (unique, `ON DELETE RESTRICT`), `display_name`, `avatar_file_id` (unique -> `files`), `phone`, `bio`, `address`, `date_of_birth`, `gender`, `gpa` (`Decimal(3,2)`), `career_profile_visibility` (mặc định `false`).
8. **`StudentSkill` (`student_skills`)**: Kỹ năng chuyên môn gắn `student_id` (`ON DELETE CASCADE`), gồm `skill_name`, `proficiency`.
9. **`StudentExperience` (`student_experiences`)**: Kinh nghiệm làm việc/thực tập gắn `student_id` (`ON DELETE CASCADE`), gồm `company_name`, `position`, `start_date`, `end_date`, `description` (đánh index `[student_id, start_date DESC]`).
10. **`StudentProject` (`student_projects`)**: Dự án học tập/thực tế gắn `student_id` (`ON DELETE CASCADE`), gồm `name`, `description`, `role`, `technologies`, `project_url`, `start_date`, `end_date`.
11. **`StudentCv` (`student_cvs`)**: Kho đa phiên bản CV của sinh viên gắn `student_id` (`ON DELETE CASCADE`) và `file_id` -> `files` (`ON DELETE RESTRICT`), gồm `title`, `is_default`.

#### Nhóm 3: Doanh nghiệp, Danh bạ liên hệ & Thẩm định pháp nhân (3 bảng)
12. **`Company` (`companies`)**: Hồ sơ pháp nhân doanh nghiệp: `name`, `tax_code` (unique, nullable), `email`, `phone`, `website`, `address`, `industry`, `company_size`, `description`, `logo_file_id` (-> `files`, `ON DELETE SET NULL`), `verification_status` [`CompanyVerificationStatus`], `relationship_status` [`CompanyRelationshipStatus`].
13. **`CompanyContact` (`company_contacts`)**: Danh bạ nhân sự đại diện doanh nghiệp gắn `company_id` (`ON DELETE RESTRICT`) và `user_id` (unique, nullable -> `users`, `ON DELETE SET NULL`), gồm `full_name`, `email`, `phone`, `position`, `is_primary`, `is_active`.
14. **`CompanyVerificationRequest` (`company_verification_requests`)**: Lịch sử các lần gửi hồ sơ xét duyệt lên Career Center: `company_id` (`ON DELETE RESTRICT`), `submitted_by` (`ON DELETE RESTRICT`), `status` [`VerificationRequestStatus`], `reason`, `reviewed_by` (`ON DELETE SET NULL`), `reviewed_at`, `created_at`.

#### Nhóm 4: Lưu trữ tệp, Kiểm toán & Thông báo hệ thống (3 bảng)
15. **`File` (`files`)**: Quản lý metadata tệp lưu trên MinIO: `owner_user_id` (-> `users`), `original_name`, `storage_key` (unique), `mime_type`, `size_bytes` (`BigInt`), liên kết tới `student_cvs`, `students.avatar_file_id` và `companies.logo_file_id`.
16. **`ActivityLog` (`activity_logs`)**: Nhật ký kiểm toán hệ thống bất biến: `actor_user_id`, `action`, `resource_type`, `resource_id`, `old_values` (`JSONB`), `new_values` (`JSONB`), `ip_address` (đánh index theo `[resource_type, resource_id, created_at DESC]`, `[actor_user_id, created_at DESC]`, `[created_at DESC]`).
17. **`Notification` (`notifications`)**: Thông báo In-app cho người dùng: `user_id` (`ON DELETE CASCADE`), `type`, `title`, `message`, `resource_type`, `resource_id`, `event_key`, `is_read`, `read_at`, `created_at`.

### 3.2. Danh sách 5 Enum Trạng thái trong `schema.prisma`

| Enum Prisma | Tên Type PostgreSQL | Các giá trị hợp lệ | Ý nghĩa & Vai trò nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `UserStatus` | `user_status` | `ACTIVE` *(mặc định)*, `LOCKED`, `INACTIVE` | Kiểm soát trạng thái hoạt động của tài khoản tại `JwtAuthGuard` và `AuthService` (Tầng 1). |
| `StudentStatus` | `student_status` | `ACTIVE` *(mặc định)*, `GRADUATED`, `SUSPENDED` | Trạng thái học vụ gốc từ Nhà trường; `SUSPENDED` chặn đăng nhập SSO và khóa toàn bộ thao tác hồ sơ/CV. |
| `CompanyVerificationStatus` | `company_verification_status` | `PENDING` *(mặc định)*, `APPROVED`, `REJECTED`, `SUSPENDED` | Trạng thái thẩm định pháp nhân doanh nghiệp; chỉ `APPROVED` mới mở khóa chức năng tuyển dụng (`canCompanyRecruit`). |
| `CompanyRelationshipStatus` | `company_relationship_status` | `NEW` *(mặc định)*, `POTENTIAL`, `ACTIVE_PARTNER`, `STRATEGIC`, `INACTIVE` | Phân cấp mức độ quan hệ đối tác phục vụ phân hệ CRM của Career Center. |
| `VerificationRequestStatus` | `verification_request_status` | `PENDING` *(mặc định)*, `APPROVED`, `REJECTED` | Trạng thái từng phiên yêu cầu xét duyệt trong lịch sử `company_verification_requests`. |

### 3.3. Ràng buộc & Chỉ mục Đặc biệt mức PostgreSQL (SQL Migrations)

Ngoài các ràng buộc chuẩn của Prisma, hệ thống đã áp đặt trực tiếp **7 ràng buộc toàn vẹn (Partial Unique Index & CHECK Constraint)** ở tầng PostgreSQL thông qua thư mục `backend/prisma/migrations/`:

| Tên Index / Constraint | Bảng áp dụng | Định nghĩa SQL thực tế | Mục đích đảm bảo toàn vẹn dữ liệu |
| :--- | :--- | :--- | :--- |
| `uq_student_cvs_single_default` | `student_cvs` | `UNIQUE (student_id) WHERE is_default = TRUE` | Bảo đảm mỗi sinh viên chỉ có tối đa 01 bản CV mặc định tại mọi thời điểm. |
| `uq_student_skills_name` | `student_skills` | `UNIQUE (student_id, LOWER(skill_name))` | Chống trùng lặp tên kỹ năng không phân biệt chữ hoa/thường trong cùng hồ sơ. |
| `uq_company_contacts_primary_active` | `company_contacts` | `UNIQUE (company_id) WHERE is_primary = TRUE AND is_active = TRUE` | Bảo đảm mỗi doanh nghiệp chỉ có tối đa 01 Primary Contact đang hoạt động (`DB-CHK-05`). |
| `uq_company_pending_verification` | `company_verification_requests` | `UNIQUE (company_id) WHERE status = 'PENDING'` | Ngăn chặn tạo trùng lặp yêu cầu xét duyệt khi doanh nghiệp đã có request đang chờ (`DB-CHK-06`). |
| `chk_cvr_rejected_reason` | `company_verification_requests` | `CHECK (status <> 'REJECTED' OR (reason IS NOT NULL AND length(trim(reason)) > 0))` | Ép buộc ở mức CSDL phải có lý do từ chối khác rỗng khi quyết định `REJECTED`. |
| `uq_notifications_user_event_key` | `notifications` | `UNIQUE (user_id, event_key) WHERE event_key IS NOT NULL` | Đảm bảo tính lũy đẳng (Idempotency), chống gửi trùng thông báo cho cùng sự kiện nghiệp vụ. |
| `chk_notifications_read_consistency` | `notifications` | `CHECK ((is_read = FALSE AND read_at IS NULL) OR (is_read = TRUE AND read_at IS NOT NULL))` | Bảo đảm nhất quán giữa cờ đã đọc `is_read` và dấu thời gian `read_at`. |

---

## 4. Luồng Nghiệp vụ Onboarding & Bảo mật đã hoàn thiện (Sprint 1 – 2)

### 4.1. Luồng Kích hoạt & Đăng nhập Sinh viên (Đối soát `student_masters`)

Qua kiểm tra mã nguồn Backend và Frontend, hệ thống **sử dụng Google OAuth 2.0 SSO + Just-In-Time (JIT) Provisioning làm luồng chính thức duy nhất trên giao diện người dùng**, đồng thời vẫn duy trì một endpoint đăng ký MSSV + mật khẩu ở tầng API Backend:

1. **Luồng chính thức (Google OAuth 2.0 SSO + JIT Provisioning — Xuyên suốt FE & BE):**
   - Trên màn hình `LoginPage`, sinh viên bấm nút *"Đăng Nhập bằng GMail AGU"* (`AguSsoButton`) chuyển hướng tới `GET /api/v1/auth/google`. Nếu sinh viên cố đăng nhập bằng email `@student.agu.edu.vn` ở form Email/Mật khẩu (`CredentialsLoginForm`), cả Frontend (chặn tại `onSubmit`) và Backend (`AuthService.login` kiểm tra role `STUDENT`) đều từ chối với mã lỗi `SSO_REQUIRED` (`403 Forbidden`).
   - Tại **`GoogleStrategy.validate()`**: Xác thực nghiêm ngặt Google Workspace domain `hd === 'student.agu.edu.vn'` và đuôi email `@student.agu.edu.vn`; nếu sai domain -> từ chối `401 Unauthorized` (redirect về `/login?error=SSO_DOMAIN_FORBIDDEN`). Đồng thời kiểm tra sớm `studentMaster.status === 'SUSPENDED'` -> từ chối `403 Forbidden`.
   - Tại **`AuthService.handleGoogleAuth()`**:
     1. **Đối soát `student_masters`:** Tìm bản ghi theo `institutionalEmail = googleUser.email`. Nếu không có trong danh sách gốc Nhà trường -> ném `401 Unauthorized` (redirect về `/login?error=STUDENT_MASTER_NOT_FOUND`; FE `AuthCallbackPage` hỗ trợ rẽ sang `/unauthorized`). Nếu `masterData.status === 'SUSPENDED'` -> ném `403 Forbidden` (redirect `/login?error=STUDENT_SUSPENDED` hoặc `/forbidden`).
     2. **Cấp phát tức thời (JIT Provisioning) ở lần đăng nhập đầu tiên (`!user`):** Mở `prisma.$transaction` kiểm tra lại trạng thái `SUSPENDED`, sinh mật khẩu ngẫu nhiên `randomUUID()` rồi băm bcrypt (đáp ứng `NOT NULL` của `users.password_hash`), tạo bản ghi `users` (`status: ACTIVE`, `mustChangePassword: false`), gán role `STUDENT` vào `user_roles`, tạo hồ sơ rỗng tại `students`, và cập nhật `student_masters.user_id = newUser.id`. Sau khi commit, ghi Audit Log `STUDENT_JIT_PROVISIONED`.
     3. Kiểm tra `user.status` (`LOCKED` / `INACTIVE` -> `403 Forbidden`), tổng hợp mảng `roles` và `permissions`, cấp Access Token (`15m`) + Refresh Token (`7d` lưu vào HttpOnly cookie `refreshToken`), cập nhật `lastLoginAt`, rồi redirect về `${CLIENT_URL}/auth/callback?token=<accessToken>`.
     4. Frontend `AuthCallbackPage` lưu `access_token` vào `localStorage`, gọi `GET /api/v1/auth/current-user` lưu `user_info` và chuyển hướng vào `/student/jobs`.

2. **Endpoint bổ sung còn tồn tại ở Backend (`POST /api/v1/auth/register-student`):**
   - `AuthService.registerStudent(dto: RegisterStudentDto)` tiếp nhận `{ studentCode, email, password }`: kiểm tra trùng `users.email` (`409 Conflict`), đối soát `student_masters` theo `studentCode` (kiểm tra tồn tại và `userId === null` -> `400 Bad Request` nếu sai), sau đó mở `$transaction` tạo `users` (`ACTIVE`), gán role `STUDENT`, tạo `students`, và cập nhật `student_masters.user_id` bằng `updateMany` kèm điều kiện `userId: null` để chống race condition (`409 Conflict` nếu `count === 0`).
   - **Thực tế vận hành:** Hiện tại Frontend **không có UI/API caller** gọi `/auth/register-student`, và tài khoản `STUDENT` tạo ra cũng bị `AuthService.login()` chặn đăng nhập bằng mật khẩu (`SSO_REQUIRED`), nên mọi sinh viên trên thực tế đều kích hoạt và đăng nhập thông qua Google SSO JIT.

```mermaid
flowchart TD
    A["Sinh viên bấm Đăng nhập Gmail AGU"] --> B["GET /api/v1/auth/google"]
    B --> C{"GoogleStrategy: hd và email là @student.agu.edu.vn?"}
    C -- "Không" --> D["Redirect /login?error=SSO_DOMAIN_FORBIDDEN"]
    C -- "Đúng" --> E{"Tra cứu student_masters theo institutional_email"}
    E -- "Không tồn tại" --> F["401 -> /login?error=STUDENT_MASTER_NOT_FOUND"]
    E -- "status == SUSPENDED" --> G["403 -> /login?error=STUDENT_SUSPENDED"]
    E -- "Hợp lệ (ACTIVE/GRADUATED)" --> H{"Đã có User trong bảng users?"}
    H -- "Chưa (Lần đầu)" --> I["$transaction JIT: tạo users + user_roles(STUDENT) + students + gán student_masters.user_id"]
    I --> J["Ghi AuditLog: STUDENT_JIT_PROVISIONED"]
    H -- "Đã có" --> K{"Kiểm tra users.status == ACTIVE?"}
    J --> K
    K -- "LOCKED / INACTIVE" --> L["403 Forbidden"]
    K -- "ACTIVE" --> M["Cấp JWT Access Token + HttpOnly Refresh Cookie"]
    M --> N["Redirect /auth/callback?token=... -> FE gọi GET /auth/current-user -> /student/jobs"]
```

---

### 4.2. Luồng Đăng ký Doanh nghiệp & Xét duyệt của Career Center

Quy trình Onboarding Doanh nghiệp được thiết kế theo mô hình **Modular Orchestration** và **State Machine có kiểm soát khóa hàng**:

1. **Tự đăng ký Doanh nghiệp (`POST /api/v1/auth/register-company` hoặc alias `POST /api/v1/auth/company/register`, `@Public`):**
   - Frontend `CompanyRegisterPage` thu thập dữ liệu theo 3 bước (Tài khoản -> Pháp nhân -> Người đại diện) và gửi lên API.
   - `ApplicationOrchestratorService.registerCompany()` kiểm tra `password === confirmPassword` (`E03`) rồi mở **01 Database Transaction nguyên tử**:
     - Gọi `AuthService.createUserWithRoleInTransaction`: kiểm tra trùng `users.email` (`409`, `errorCode: 'E01'`), băm mật khẩu bcrypt, tạo `User` (`ACTIVE`, `mustChangePassword: false`) và gán role `EMPLOYER`.
     - Gọi `CompanyService.createCompanyWithInitialContactInTransaction`: kiểm tra trùng `tax_code` nếu có (`409`, `errorCode: 'E02'`), tạo `Company` (`verificationStatus: PENDING`, `relationshipStatus: NEW`), tạo `CompanyContact` (`isPrimary: true`, `isActive: true`, gắn `userId`), và **khởi tạo sẵn bản ghi `CompanyVerificationRequest` đầu tiên ở trạng thái `PENDING`**.
   - Sau commit, ghi Audit Log `REGISTER_COMPANY`.

2. **Theo dõi, chỉnh sửa hồ sơ & Nộp/Nộp lại xét duyệt (Employer — `EmployerCompanyController`):**
   - Employer đăng nhập bằng `POST /api/v1/auth/login`.
   - `GET /api/v1/companies/me` tính toán **5 trạng thái hiển thị dẫn xuất (`DerivedVerificationDisplayState`)** dựa trên `Company.verificationStatus` và việc có tồn tại `CompanyVerificationRequest` đang `PENDING` hay không:
     - `NOT_SUBMITTED`: `Company.PENDING` và không có request `PENDING` (`canEditProfile = true`, `canSubmit = true`).
     - `PENDING_REVIEW`: `Company.PENDING` và có request `PENDING` (trạng thái mặc định ngay sau khi đăng ký; khóa sửa `canEditProfile = false`, `canSubmit = false`).
     - `REJECTED`: `Company.REJECTED` (mở lại quyền sửa `canEditProfile = true` và nộp lại `canSubmit = true`, hiển thị `latestRejectionReason`).
     - `APPROVED`: `Company.APPROVED` (`canEditProfile = false`, `canSubmit = false`, mở khóa quyền tuyển dụng).
     - `SUSPENDED`: `Company.SUSPENDED` (khóa sửa và khóa tuyển dụng).
   - Khi ở trạng thái cho phép sửa (`NOT_SUBMITTED` hoặc `REJECTED`), Employer có thể gọi `PATCH /api/v1/companies/me` hoặc `POST /api/v1/companies/me/logo` (cả hai đều khóa dòng `SELECT ... FROM public.companies ... FOR UPDATE` trong transaction và kiểm tra `ensureCompanyProfileEditable` để chống race condition với hành động nộp/duyệt).
   - Khi nhấn gửi/nộp lại (`POST /api/v1/companies/me/verification-requests`), hệ thống khóa dòng `FOR UPDATE`, xác thực chưa có request `PENDING` trùng lặp, tạo mới `CompanyVerificationRequest` (`PENDING`), nếu trước đó là `REJECTED` thì chuyển `companies.verification_status` -> `PENDING`, và ghi `activity_logs` (`SUBMIT_COMPANY_VERIFICATION` / `RESUBMIT_COMPANY_VERIFICATION`).

3. **Thẩm định & Quyết định của Career Center (`CareerCenterCompanyController` — `@Roles('CAREER_CENTER')`, `@RequirePermissions('COMPANY_VERIFY_REVIEW')`):**
   - Xem hàng đợi: `GET /api/v1/career-center/company-verifications` (lọc `status`: `PENDING` mặc định / `APPROVED` / `REJECTED` / `ALL`, tìm kiếm `search` theo tên/MST/email, sắp xếp `createdAt`/`reviewedAt`, phân trang `page`/`limit`).
   - Xem chi tiết: `GET /api/v1/career-center/company-verifications/:requestId` hoặc `GET /api/v1/career-center/companies/:id/verification-detail`.
   - Ra quyết định: `PATCH /api/v1/career-center/companies/:id/verify` với `VerifyCompanyDto` (`status: 'APPROVED' | 'REJECTED'`, bắt buộc `rejection_reason` không rỗng khi `REJECTED`).
   - Trong `$transaction`, hệ thống sử dụng **Optimistic Locking** (`updateMany` kèm điều kiện `verificationStatus: PENDING` trên `companies` và `status: PENDING` trên `company_verification_requests`; nếu `count === 0` ném `409 Conflict` tránh 2 cán bộ duyệt đè nhau), lưu `reviewedBy`, `reviewedAt`, `reason`, và ghi `activity_logs` (`APPROVE_COMPANY` / `REJECT_COMPANY`).
   - Sau khi commit thành công, hệ thống gọi `NotificationService.createNotification()` phát thông báo `COMPANY_APPROVED` hoặc `COMPANY_REJECTED` tới toàn bộ `CompanyContact` active có `userId`, sử dụng `eventKey` dạng `COMPANY_VERIFY:<requestId>:<status>:<userId>` để chống trùng và cô lập lỗi.
   - Policy kiểm tra điều kiện tuyển dụng cho các Sprint sau được đóng gói sẵn tại `CompanyService.canCompanyRecruit(companyId)`.

```mermaid
flowchart LR
    A["POST /auth/company/register (Atomic Tx)"] -->|"Tạo User(EMPLOYER) + Company(PENDING) + Contact(Primary) + Request(PENDING)"| B["PENDING_REVIEW (Khóa sửa & Chờ duyệt)"]
    B -->|"Career Center PATCH /career-center/companies/:id/verify = APPROVED"| C["APPROVED (Mở khóa tuyển dụng + Notification)"]
    B -->|"Career Center PATCH /career-center/companies/:id/verify = REJECTED + reason"| D["REJECTED (Mở khóa sửa hồ sơ + Notification)"]
    D -->|"Employer PATCH /companies/me & POST /companies/me/logo"| D
    D -->|"Employer POST /companies/me/verification-requests (Resubmit)"| B
```

---

### 4.3. Hệ thống RBAC, Guards và Cơ chế Lưu trữ File CV trên MinIO

#### A. Hệ thống Phân quyền RBAC & 3 Tầng Bảo vệ

1. **Ma trận Role – Permission trong CSDL (`backend/prisma/seed.ts`):**
   - Hệ thống nạp idempotent **4 Roles** (`STUDENT`, `EMPLOYER`, `CAREER_CENTER`, `ADMIN`) và **23 Permissions hạt nhân** thuộc 8 nhóm phân hệ (`AUTH`, `STUDENT`, `JOB`, `COMPANY`, `CRM`, `APPLICATION`, `INTERVIEW`, `AUDIT`):
     - `STUDENT` (9 quyền): `AUTH_PROFILE_READ`, `AUTH_PASSWORD_CHANGE`, `STUDENT_PROFILE_READ`, `STUDENT_PROFILE_UPDATE`, `STUDENT_CV_MANAGE`, `JOB_SEARCH`, `JOB_BOOKMARK`, `APPLICATION_APPLY`, `APPLICATION_WITHDRAW`.
     - `EMPLOYER` (9 quyền): `AUTH_PROFILE_READ`, `AUTH_PASSWORD_CHANGE`, `COMPANY_PROFILE_UPDATE`, `COMPANY_VERIFY_REQUEST`, `JOB_CREATE`, `JOB_UPDATE`, `STUDENT_PROFILE_READ`, `APPLICATION_REVIEW`, `INTERVIEW_MANAGE`.
     - `CAREER_CENTER` (9 quyền): `AUTH_PROFILE_READ`, `AUTH_PASSWORD_CHANGE`, `STUDENT_MASTER_IMPORT`, `STUDENT_PROFILE_READ`, `JOB_SEARCH`, `JOB_APPROVE`, `COMPANY_VERIFY_REVIEW`, `COMPANY_CRM_MANAGE`, `APPLICATION_REVIEW`.
     - `ADMIN` (7 quyền): `AUTH_PROFILE_READ`, `AUTH_PASSWORD_CHANGE`, `USER_READ`, `USER_STATUS_UPDATE`, `RBAC_MANAGE`, `STUDENT_MASTER_IMPORT`, `AUDIT_LOG_READ`. *(Lưu ý: `ADMIN` không được cấp `COMPANY_CRM_MANAGE` theo quy tắc nghiệp vụ tách quyền).*

2. **Chuỗi 3 Global Guards trong `AppModule` (`APP_GUARD`):**
   - **Tầng 1 — `JwtAuthGuard` + `JwtStrategy`:** Bỏ qua nếu gắn `@Public()`. Với các route bảo vệ, trích Bearer Token -> xác thực chữ ký JWT (`JWT_SECRET`, mặc định hết hạn `15m`) -> truy vấn trực tiếp bảng `users` kiểm tra tài khoản tồn tại và `status === 'ACTIVE'` -> gắn `req.user`. Sau đó kiểm tra `user.mustChangePassword`: nếu `true`, chỉ cho phép đi qua `/auth/change-password`, `/auth/password`, `/auth/logout`; mọi endpoint khác trả `403` (`errorCode: 'PASSWORD_CHANGE_REQUIRED'`).
   - **Tầng 2a — `RolesGuard`:** Đọc metadata `@Roles(...)`; người dùng cần sở hữu ít nhất 01 role trong danh sách (`some`), ngược lại trả `403 Forbidden`.
   - **Tầng 2b — `PermissionsGuard`:** Đọc metadata `@RequirePermissions(...)`; người dùng phải sở hữu **đủ tất cả** quyền yêu cầu (`every`), không cho phép dùng Role để bỏ qua kiểm tra Permission.

3. **Thực thi Data Ownership & Bảo vệ Phía Client:**
   - **Chống IDOR tại Service:** `StudentService.resolveStudentByActorId(actorId)` luôn ánh xạ `userId` từ JWT -> `students` -> kiểm tra `studentMaster.status !== 'SUSPENDED'`, mọi thao tác sửa/xóa tài nguyên con (`skills`, `experiences`, `projects`, `cvs`) đều lọc theo cặp `{ id, studentId }`. Tương tự, `CompanyService.resolveOwnedCompanyOrThrow(userId)` ánh xạ qua `company_contacts` (`userId`, `isActive: true`).
   - **Frontend Session & Guards:** `axiosClient` tự động đính `Authorization: Bearer`, bắt `403 PASSWORD_CHANGE_REQUIRED` đẩy sang `/change-password`, và xử lý `401` bằng cơ chế **Silent Refresh + Concurrent Request Queue** gọi `POST /auth/refresh` (kèm HttpOnly cookie & Refresh Token Rotation). `ProtectedWorkspaceGuard` và `FocusLayoutGuard` kiểm soát điều hướng ở tầng React Router.

#### B. Cơ chế Lưu trữ File CV (và Avatar / Logo) trên MinIO

1. **Cấu hình Bucket Private (`StorageService`):**
   - Khi NestJS khởi động (`onModuleInit`), `StorageService` kết nối MinIO, tự động tạo bucket `agu-crm-storage` nếu chưa có và gọi `setBucketPolicy` với `Statement: []` nhằm khóa public access ở mức bucket — mọi tệp tin đều ở chế độ **private**, chỉ truy cập được qua Presigned URL.

2. **Quy trình Upload CV PDF (`POST /api/v1/students/me/cvs`):**
   - **Kiểm tra 4 lớp (`FileInterceptor` + `PdfFileValidationPipe`):** Chặn luồng vượt quá `5MB` (`MAX_CV_FILE_SIZE = 5 * 1024 * 1024`); kiểm tra file không rỗng; kiểm tra phần mở rộng `.pdf`; kiểm tra MIME `application/pdf`; và đọc **5 bytes đầu tiên (Magic Bytes)** phải khớp chính xác chữ ký `%PDF-` để chống giả mạo đuôi tệp.
   - **Sinh khóa đối tượng & Giao dịch 2 pha + Compensating Cleanup:**
     - Object key được sinh chuẩn hóa: `resumes/${student.id}/${randomUUID()}.pdf` (loại bỏ tên gốc khỏi key lưu trữ, chỉ lưu `path.basename(originalname)` vào `files.original_name`).
     - Pha 1: Đẩy buffer lên MinIO qua `storageService.uploadFile()`.
     - Pha 2: Trong `prisma.$transaction`, nếu đây là CV đầu tiên hoặc `dto.isDefault = true` thì tự động hạ cờ `isDefault = false` ở CV mặc định cũ (bảo đảm tuân thủ partial unique index `uq_student_cvs_single_default`), tạo bản ghi trong `files` và `student_cvs`.
     - **Compensating Cleanup:** Nếu bước ghi DB thất bại, khối `catch` lập tức gọi `storageService.deleteFile()` xóa tệp mồ côi trên MinIO trước khi ném `500`.

3. **Truy cập An toàn & Xóa CV:**
   - **Xem/Tải CV (`GET /api/v1/students/me/cvs/:cvId/download-url`):** Kiểm tra quyền sở hữu `studentId` -> gọi `storageService.getFileUrl(bucket, storageKey, 900)` để trả về **Presigned URL có hiệu lực 15 phút (`900` giây)**; tuyệt đối không lộ `storageKey` ra API response.
   - **Xóa CV (`DELETE /api/v1/students/me/cvs/:cvId`):** Xóa `student_cvs` trong transaction; nếu xóa đúng CV mặc định thì tự động đôn bản CV mới nhất còn lại lên làm mặc định; kiểm tra số tham chiếu còn lại ở `student_cvs` và `students.avatar_file_id`, nếu bằng 0 mới xóa bản ghi `files` và xóa object thật trên MinIO, đồng thời ghi `activity_logs` (`STUDENT_CV_DELETED`).
   - *(Cơ chế tương tự được áp dụng cho Avatar sinh viên tại `avatars/${student.id}/${randomUUID()}.{ext}` giới hạn `2MB`, và Logo doanh nghiệp tại `logos/${company.id}/${randomUUID()}.{ext}` giới hạn `5MB`, cả hai sinh Presigned URL 1 giờ / `3600` giây).*

---

## 5. Danh sách API Endpoints và Giao diện (Pages/Layouts) Hiện đã Hoạt động

### 5.1. Danh sách API Endpoints Backend (Prefix toàn cục: `/api/v1`)

Tổng cộng Backend hiện đang phục vụ **53 endpoints** (60 đường dẫn tính cả 7 route alias).

#### A. Hệ thống & Kiểm thử (`AppController` — `@Public()`)

| Method | Endpoint | Bảo mật / Guard | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | `@Public` | Kiểm tra trạng thái máy chủ NestJS và ping PostgreSQL (`SELECT 1`). |
| `GET` | `/api/v1/health/storage-test` | `@Public` | Kiểm thử upload tệp mẫu lên MinIO và sinh Presigned URL (15 phút). |
| `POST` | `/api/v1/health/validation-test` | `@Public` | Kiểm thử Global `ValidationPipe` và `HttpExceptionFilter`. |

#### B. Xác thực & Onboarding (`AuthController`)

| Method | Endpoint | Bảo mật / Guard | Chức năng |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | `@Public` | Đăng nhập bằng Email/Mật khẩu (chặn `STUDENT`), trả Access Token & HttpOnly Refresh Cookie. |
| `POST` | `/api/v1/auth/refresh` | `@Public` | Đọc HttpOnly `refreshToken` cookie, xoay vòng Refresh Token và cấp Access Token mới. |
| `POST` | `/api/v1/auth/logout` | JWT *(được miễn khi `mustChangePassword`)* | Xóa HttpOnly `refreshToken` cookie và thu hồi phiên. |
| `GET` | `/api/v1/auth/current-user` | JWT | Trả thông tin người dùng hiện tại, trạng thái, `roles` và `permissions`. |
| `POST` | `/api/v1/auth/change-password` | JWT *(được miễn khi `mustChangePassword`)* | Đổi mật khẩu cá nhân, băm bcrypt và hạ cờ `mustChangePassword = false`. |
| `GET` | `/api/v1/auth/google` | `@Public` + `AuthGuard('google')` | Chuyển hướng sang màn hình Google OAuth 2.0 cho sinh viên AGU. |
| `GET` | `/api/v1/auth/google/callback` | `@Public` + `AuthGuard('google')` | Xử lý callback SSO, đối soát `student_masters`, JIT Provisioning và redirect kèm token về FE. |
| `POST` | `/api/v1/auth/register-student` | `@Public` | Endpoint API đăng ký sinh viên theo MSSV + email + mật khẩu (FE hiện không sử dụng). |
| `POST` | `/api/v1/auth/register-company` *(alias: `/api/v1/auth/company/register`)* | `@Public` | Tự đăng ký Doanh nghiệp nguyên tử (User `EMPLOYER` + `Company` `PENDING` + Primary Contact + Request `PENDING`). |
| `GET` | `/api/v1/auth/test-current-user` | JWT | Endpoint kiểm thử Tầng 1 (`JwtAuthGuard`) & `@CurrentUser()`. |
| `GET` | `/api/v1/auth/test-role-admin` | JWT + `@Roles('ADMIN')` | Endpoint kiểm thử Tầng 2a (`RolesGuard`). |
| `GET` | `/api/v1/auth/test-permission-rbac` | JWT + `@RequirePermissions('USER_STATUS_UPDATE')` | Endpoint kiểm thử Tầng 2b (`PermissionsGuard`). |

#### C. Hồ sơ Sinh viên & Kho CV (`StudentController` — `@Roles('STUDENT')`)

| Method | Endpoint | Bảo mật / Guard | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/students/me` | JWT + `STUDENT` | Lấy hồ sơ học thuật gốc (read-only), thông tin cá nhân, số lượng thành phần & Presigned `avatarUrl`. |
| `PATCH` | `/api/v1/students/me` | JWT + `STUDENT` | Cập nhật thông tin được phép (`displayName`, `phone`, `bio`, `address`, `dateOfBirth`, `gender`, `gpa`); ghi log nếu đổi `displayName`. |
| `PATCH` | `/api/v1/students/me/visibility` | JWT + `STUDENT` | Bật/tắt `careerProfileVisibility` và ghi `activity_logs`. |
| `POST` | `/api/v1/students/me/avatar` | JWT + `STUDENT` | Upload ảnh đại diện (`JPG/PNG/WebP <= 2MB`) lên MinIO, xóa ảnh cũ & trả Presigned URL. |
| `DELETE` | `/api/v1/students/me/avatar` | JWT + `STUDENT` | Gỡ ảnh đại diện, dọn file trên MinIO nếu không còn tham chiếu & ghi Audit Log. |
| `GET` / `POST` | `/api/v1/students/me/skills` | JWT + `STUDENT` | Lấy danh sách / Thêm kỹ năng mới (chống trùng không phân biệt hoa thường). |
| `PATCH` / `DELETE` | `/api/v1/students/me/skills/:id` | JWT + `STUDENT` | Cập nhật / Xóa kỹ năng thuộc quyền sở hữu (`id` + `studentId`). |
| `GET` / `POST` | `/api/v1/students/me/experiences` | JWT + `STUDENT` | Lấy danh sách / Thêm mới kinh nghiệm làm việc (validate ngày bắt đầu/kết thúc). |
| `PATCH` / `DELETE` | `/api/v1/students/me/experiences/:id` | JWT + `STUDENT` | Cập nhật / Xóa kinh nghiệm thuộc quyền sở hữu. |
| `GET` / `POST` | `/api/v1/students/me/projects` | JWT + `STUDENT` | Lấy danh sách / Thêm mới dự án cá nhân. |
| `PATCH` / `DELETE` | `/api/v1/students/me/projects/:id` | JWT + `STUDENT` | Cập nhật / Xóa dự án thuộc quyền sở hữu. |
| `POST` | `/api/v1/students/me/cvs` *(alias: `/api/v1/students/cvs`)* | JWT + `STUDENT` | Upload CV PDF (`<= 5MB`, Magic Bytes `%PDF-`) lên MinIO, lưu metadata & đặt mặc định. |
| `GET` | `/api/v1/students/me/cvs` *(alias: `/api/v1/students/cvs`)* | JWT + `STUDENT` | Lấy danh sách toàn bộ CV cá nhân (sắp xếp CV mặc định lên đầu). |
| `GET` | `/api/v1/students/me/cvs/:cvId/download-url` *(alias: `/students/cvs/...`)* | JWT + `STUDENT` | Sinh Presigned URL tạm thời (`900s`) để xem/tải CV PDF từ MinIO. |
| `PATCH` | `/api/v1/students/me/cvs/:cvId/default` *(alias: `/students/cvs/...`)* | JWT + `STUDENT` | Đặt bản CV được chọn làm CV mặc định duy nhất. |
| `PATCH` | `/api/v1/students/me/cvs/:cvId` *(alias: `/students/cvs/...`)* | JWT + `STUDENT` | Đổi tên gợi nhớ của bản CV. |
| `DELETE` | `/api/v1/students/me/cvs/:cvId` *(alias: `/students/cvs/...`)* | JWT + `STUDENT` | Xóa CV khỏi DB & MinIO, tự động chuyển mặc định nếu cần & ghi Audit Log. |

#### D. Tra cứu Hồ sơ Nghề nghiệp Công khai (`CareerProfileController`)

| Method | Endpoint | Bảo mật / Guard | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/career-profiles` | JWT + `@Roles('EMPLOYER', 'CAREER_CENTER')` | Tìm kiếm hồ sơ công khai (`careerProfileVisibility=true`, SV & User `ACTIVE`) theo query `major` và `skill`. |
| `GET` | `/api/v1/career-profiles/:studentId` | JWT + `@Roles('EMPLOYER', 'CAREER_CENTER')` | Xem chi tiết hồ sơ nghề nghiệp công khai (loại bỏ dữ liệu nhạy cảm như `studentCode`, `gpa`, `phone`). |

#### E. Doanh nghiệp & Thẩm định (`EmployerCompanyController` & `CareerCenterCompanyController`)

| Method | Endpoint | Bảo mật / Guard | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/companies/me` | JWT + `@Roles('EMPLOYER')` | Xem hồ sơ doanh nghiệp, trạng thái dẫn xuất (`displayVerificationState`), `canSubmit`, `canEditProfile` và lịch sử xét duyệt. |
| `PATCH` | `/api/v1/companies/me` | JWT + `EMPLOYER` + `COMPANY_PROFILE_UPDATE` | Cập nhật thông tin doanh nghiệp (chỉ cho phép khi `NOT_SUBMITTED` hoặc `REJECTED`, khóa dòng `FOR UPDATE`). |
| `POST` | `/api/v1/companies/me/logo` | JWT + `EMPLOYER` + `COMPANY_PROFILE_UPDATE` | Upload logo (`PNG/JPG/WEBP <= 5MB`, Magic Bytes) lên MinIO, dọn logo cũ, ghi `activity_logs` & trả Presigned URL. |
| `POST` | `/api/v1/companies/me/verification-requests` | JWT + `EMPLOYER` + `COMPANY_VERIFY_REQUEST` | Gửi (Submit) hoặc gửi lại (Resubmit khi `REJECTED`) yêu cầu xét duyệt tới Career Center. |
| `GET` | `/api/v1/companies/me/verification-requests` | JWT + `@Roles('EMPLOYER')` | Xem lịch sử các lần gửi yêu cầu xét duyệt của doanh nghiệp. |
| `GET` | `/api/v1/career-center/company-verifications` | JWT + `CAREER_CENTER` + `COMPANY_VERIFY_REVIEW` | Lấy hàng đợi xét duyệt doanh nghiệp (phân trang, lọc `status`, tìm kiếm `search`, sắp xếp `sortBy`/`sortOrder`). |
| `GET` | `/api/v1/career-center/company-verifications/:requestId` | JWT + `CAREER_CENTER` + `COMPANY_VERIFY_REVIEW` | Xem chi tiết yêu cầu xét duyệt theo `requestId` kèm hồ sơ doanh nghiệp & lịch sử. |
| `GET` | `/api/v1/career-center/companies/:id/verification-detail` | JWT + `CAREER_CENTER` + `COMPANY_VERIFY_REVIEW` | Xem chi tiết hồ sơ thẩm định và thống kê số lần gửi/từ chối theo `companyId`. |
| `PATCH` | `/api/v1/career-center/companies/:id/verify` | JWT + `CAREER_CENTER` + `COMPANY_VERIFY_REVIEW` | Phê duyệt (`APPROVED`) hoặc Từ chối (`REJECTED` kèm `rejection_reason`), ghi `activity_logs` và gửi `Notification`. |

#### F. Thông báo Hệ thống (`NotificationController`)

| Method | Endpoint | Bảo mật / Guard | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/notifications` | JWT | Lấy danh sách thông báo phân trang của user hiện tại (lọc theo `isRead`, kèm `unreadCount`). |
| `GET` | `/api/v1/notifications/unread-count` | JWT | Lấy số lượng thông báo chưa đọc. |
| `PATCH` | `/api/v1/notifications/read-all` | JWT | Đánh dấu tất cả thông báo của user hiện tại là đã đọc. |
| `PATCH` | `/api/v1/notifications/:id/read` | JWT | Đánh dấu 01 thông báo thuộc sở hữu `userId` là đã đọc. |

---

### 5.2. Danh sách Layouts và Pages Giao diện Frontend (`frontend/src/app/router.tsx`)

#### A. Hệ thống Layouts (`frontend/src/layouts/`)

| Layout | Tệp nguồn | Mô tả chức năng & Phạm vi sử dụng |
| :--- | :--- | :--- |
| **`AuthLayout`** | `layouts/AuthLayout.tsx` | Giao diện căn giữa có nền đồ họa AGU (`AuthBackgroundDecor`), `BrandSignatureBar`, logo trường và footer; dùng cho `/login` và `/register`. |
| **`FocusLayout`** | `layouts/FocusLayout.tsx` | Giao diện tối giản, bảo mật cao (Header chỉ có logo, `ThemeToggle` và nút Đăng xuất); dùng riêng cho `/change-password` qua `FocusLayoutGuard` (cấm `STUDENT`). |
| **`AppLayout`** | `layouts/AppLayout.tsx` | Khung làm việc chính theo từng vai trò (`STUDENT`, `EMPLOYER`, `CAREER_CENTER`, `SYSTEM_ADMIN`), tích hợp `AppSidebar` (thu gọn/mở rộng, phím tắt `Ctrl+B`), `AppHeader` (Breadcrumb động, `NotificationPopover`, `UserAccountMenu`), `MobileNavigation` (drawer + bottom nav) và banner cảnh báo trạng thái xác thực doanh nghiệp cho `EMPLOYER`. |
| **`PublicLayout`** | `layouts/PublicLayout.tsx` | Đã xây dựng component header/footer cổng công khai, nhưng **hiện chưa gắn vào route nào** trong `src/app/router.tsx`. |

#### B. Bảng Ánh xạ Routes & Trạng thái Thực tế của Các Trang (Pages)

| Nhóm / Vai trò | Đường dẫn Route | Component Page | Trạng thái hiện tại | Ghi chú triển khai thực tế |
| :--- | :--- | :--- | :--- | :--- |
| **Public / Auth** | `/` | `Navigate` -> `/login` | **Hoạt động** | Điều hướng mặc định về trang đăng nhập. |
| **Public / Auth** | `/login` | `LoginPage` | **Hoạt động (Full API)** | Nút Google SSO AGU + form đăng nhập Employer/Staff/Admin + modal quên mật khẩu. |
| **Public / Auth** | `/register` | `CompanyRegisterPage` | **Hoạt động (Full API)** | Form đăng ký doanh nghiệp 3 bước gọi `POST /auth/company/register`. |
| **Public / Auth** | `/auth/callback` | `AuthCallbackPage` | **Hoạt động (Full API)** | Nhận token SSO, gọi `GET /auth/current-user`, rẽ nhánh lỗi `/unauthorized` hoặc `/forbidden`. |
| **Public / Auth** | `/unauthorized`, `/forbidden`, `*` | `UnauthorizedPage`, `ForbiddenPage`, `NotFoundPage` | **Hoạt động** | Các trang thông báo lỗi 401 (chưa có trong `student_masters`), 403 (`SUSPENDED`) và 404. |
| **Focus Security** | `/change-password` | `ChangePasswordPage` | **Hoạt động (Full API)** | Bảo vệ bởi `FocusLayoutGuard`; kiểm tra 5 tiêu chí mật khẩu, gọi `POST /auth/change-password`. |
| **Student** | `/student` | `Navigate` -> `/student/jobs` | **Hoạt động** | Route gốc workspace sinh viên. |
| **Student** | `/student/profile` | `StudentProfilePage` | **Hoạt động (Full API)** | Hoàn thiện toàn bộ CRUD hồ sơ, avatar MinIO, visibility, kỹ năng, kinh nghiệm, dự án, kho đa CV PDF. |
| **Student** | `/student/jobs`, `/student/saved-jobs`, `/student/applications`, `/student/interviews`, `/student/notifications` | `StudentJobsPage` | **UI Placeholder** | Dùng chung khung giao diện `StudentJobsPage` (chưa kết nối API). |
| **Employer** | `/employer` | `Navigate` -> `/employer/jobs` | **Hoạt động** | Bảo vệ bởi `ProtectedWorkspaceGuard allowedRoles={["EMPLOYER"]}`. |
| **Employer** | `/pending-approval`, `/employer/verification-status` | `CompanyVerificationStatusPage` | **Hoạt động (Full API)** | Hiển thị trạng thái dẫn xuất, lý do từ chối, lịch sử gửi duyệt và nút gửi nhanh. |
| **Employer** | `/employer/profile` | `EmployerProfilePage` | **Hoạt động (Full API)** | Cập nhật pháp nhân, upload logo lên MinIO, gửi/nộp lại xét duyệt, bảng lịch sử thẩm định. |
| **Employer** | `/employer/candidates` | `CareerProfilesPage` | **Hoạt động (Full API)** | Tìm kiếm hồ sơ công khai sinh viên theo ngành & kỹ năng. |
| **Employer** | `/employer/candidates/:studentId` | `CareerProfileDetailPage` | **Hoạt động (Full API)** | Xem chi tiết 5 khối hồ sơ nghề nghiệp công khai của sinh viên. |
| **Employer** | `/employer/dashboard`, `/employer/jobs`, `/employer/pipeline`, `/employer/interviews`, `/employer/notifications` | `EmployerPipelinePage` | **UI Placeholder (+ Check APPROVED)** | Khung Kanban 6 cột tĩnh; đã nối `useMyCompany()` để khóa nút tạo tin khi chưa `APPROVED`. |
| **Career Center** | `/career-center` | `Navigate` -> `/career-center/approvals/companies` | **Hoạt động** | Bảo vệ bởi `ProtectedWorkspaceGuard allowedRoles={["CAREER_CENTER"]}`. |
| **Career Center** | `/career-center/approvals/companies` | `CompanyApprovalsPage` | **Hoạt động (Full API)** | Hàng đợi xét duyệt, tab trạng thái, tìm kiếm, sắp xếp, drawer chi tiết & modal duyệt/từ chối. |
| **Career Center** | `/career-center/students` | `CareerProfilesPage` | **Hoạt động (Full API)** | Dùng chung tính năng tra cứu hồ sơ công khai sinh viên toàn trường. |
| **Career Center** | `/career-center/students/:studentId` | `CareerProfileDetailPage` | **Hoạt động (Full API)** | Dùng chung trang chi tiết hồ sơ nghề nghiệp công khai. |
| **Career Center** | `/career-center/dashboard`, `/career-center/approvals/jobs`, `/career-center/crm/*`, `/career-center/events`, `/career-center/reports` | `CareerCenterCrmPage` | **UI Placeholder** | Khung giao diện chờ cho CRM 360°, duyệt tin, sự kiện và báo cáo. |
| **System Admin** | `/admin`, `/admin/users`, `/admin/roles`, `/admin/audit` | Inline JSX Placeholder | **UI Placeholder** | Chưa tạo page component riêng và chưa nối API; *(ghi nhận thực tế: nhánh `/admin/*` trong `router.tsx` hiện mới bọc `AppLayout` bên trong `ProtectedWorkspaceGuard` chung mà chưa truyền `allowedRoles={["SYSTEM_ADMIN"]}` như nhánh Employer và Career Center)*. |
