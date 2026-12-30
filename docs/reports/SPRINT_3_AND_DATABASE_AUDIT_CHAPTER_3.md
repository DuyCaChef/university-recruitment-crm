# BÁO CÁO KIỂM TOÁN KỸ THUẬT SPRINT 3 & KIẾN TRÚC CƠ SỞ DỮ LIỆU TOÀN HỆ THỐNG (BASELINE CHƯƠNG 3 — `TASK-S3-15`)

| Thông tin tài liệu | Nội dung chuẩn hóa |
| :--- | :--- |
| **Mã tài liệu** | `CRM-AUD-S3-CH3` |
| **Vai trò thực hiện** | Principal Database Architect & Backend Technical Lead |
| **Phạm vi kiểm toán** | Toàn bộ tầng CSDL PostgreSQL 16 / Prisma ORM (15 migrations, 3 seeders), Backend & Frontend sau Sprint 3 (trọng tâm Modules 03, 05, 06, 07 + giao thoa Modules 01, 02, 04, 12, 15) và đối chiếu đặc tả `.md` (Modules 02–08 & `DATABASE_ARCHITECTURE_SPECIFICATION.md` v1.1.0) |
| **Mục đích sử dụng** | Nguồn dữ liệu kỹ thuật chuẩn xác tuyệt đối phục vụ viết **Chương 3 (Phần 1 — Thiết kế Cơ sở dữ liệu, `TASK-S3-15`)** của Khóa luận tốt nghiệp (ERD chuẩn UML 29 bảng 3NF, Data Dictionary chi tiết, ràng buộc toàn vẹn) và chốt biên bản nghiệm thu kỹ thuật Sprint 3 |
| **Quy ước nhãn trạng thái** | `[IMPLEMENTED]` — Đã có trong mã nguồn / SQL migrations thực tế.<br>`[PLANNED]` — Thuộc lộ trình Sprint 4–6 theo `DATABASE_ARCHITECTURE_SPECIFICATION.md` / SRS.<br>`[DRIFT]` — Có sai lệch giữa code/migration thực tế và tài liệu đặc tả `.md`. |

---

## PHẦN 1: TỔNG QUAN & TRẠNG THÁI HOÀN THÀNH SPRINT 3 (MODULES 03, 05, 06, 07)

### 1.1. Bảng đối chiếu chi tiết các gói công việc Sprint 3 (`TASK-S3-01` đến `TASK-S3-15`)

> **Ghi chú phương pháp đối soát:** Các task Backend (`TASK-S3-01` đến `TASK-S3-10a`) được gắn mã trực tiếp trong lịch sử Git commits và tài liệu SRS/Test Plan. Các gói công việc Frontend và Kiểm thử cuối Sprint (`TASK-S3-11` đến `TASK-S3-14`) được commit theo quy ước Conventional Commits (`feat(crm):...`, `feat(jobs):...`, `feat(career-profiles):...`, `docs: add postman test scenarios...`) nên được đối chiếu trực tiếp từ cây mã nguồn `frontend/src/`, `backend/test/` và `docs/testing/`.

| Mã Task | Phân hệ | Mô tả gói công việc kỹ thuật | Trạng thái | Tệp nguồn / Thư mục Migration thực tế |
| :--- | :---: | :--- | :---: | :--- |
| **`TASK-S3-01`** | Module 05 | Chuẩn hóa enum `company_relationship_status` sang 5 giá trị CRM (`NEW, POTENTIAL, ACTIVE, PARTNER, INACTIVE`) và xây dựng API Career Center cập nhật `relationship_status` kèm Audit Log | `[IMPLEMENTED]` | `backend/prisma/migrations/20261213080928_update_company_relationship_status_crm_base/migration.sql`, `backend/prisma/schema.prisma`, `backend/src/modules/company/services/company.service.ts` |
| **`TASK-S3-02`** | Module 05 | API CRUD danh bạ người liên hệ (`company_contacts`) cho Employer (`GET/POST/PATCH/DELETE`, `set-primary`), khóa `FOR UPDATE` bảo vệ duy nhất 1 Primary Contact hoạt động, soft-deactivate (`is_active = false`) và API read-only contacts cho Career Center | `[IMPLEMENTED]` | `backend/src/modules/company/controllers/employer-company.controller.ts`, `career-center-company.controller.ts`, `company.service.ts` |
| **`TASK-S3-03a`** | Module 05 | Mở khóa cập nhật hồ sơ CRM (`PATCH /api/v1/companies/me`) và tải logo (`POST /api/v1/companies/me/logo`) sau khi `APPROVED` mà không đẩy về `PENDING`; khóa cứng `tax_code` sau `APPROVED` (`403`); hậu kiểm đổi tên pháp nhân (`COMPANY_PROFILE_ALERT`) | `[IMPLEMENTED]` | `backend/src/modules/company/services/company.service.ts`, `dto/update-company-profile.dto.ts` |
| **`TASK-S3-03b`** | Module 05 | API tra cứu danh sách (`GET /api/v1/career-center/companies`) và chi tiết hồ sơ CRM doanh nghiệp (`GET /api/v1/career-center/companies/:id`) cho Career Center | `[IMPLEMENTED]` | `backend/src/modules/company/controllers/career-center-company.controller.ts`, `dto/query-crm-companies.dto.ts`, `company.service.ts` |
| **`TASK-S3-03c`** | Module 05 | API tổng hợp hồ sơ đối tác **Company 360° Phần 1** (`GET /api/v1/career-center/companies/:id/360`): 4 khối `READY` (`companySummary`, `verification`, `contacts`, `relationship`) và 3 khối khung `NOT_IMPLEMENTED` (`jobs`, `recruitment`, `crmEngagement`) | `[IMPLEMENTED]` *(xem ghi chú nối M06)* | `backend/src/modules/company/services/company.service.ts` (`getCompany360ForCareerCenter`) |
| **`TASK-S3-03d`** | Module 05 | Chặn trùng Mã số thuế kèm gợi ý email Primary Contact che mờ; định tuyến thông báo doanh nghiệp qua `resolveCompanyNotificationRecipientUserIds`; API Admin chuyển giao quyền sở hữu tài khoản doanh nghiệp (`POST /api/v1/admin/companies/:id/transfer-ownership`) | `[IMPLEMENTED]` | `backend/src/modules/company/controllers/admin-company.controller.ts`, `dto/transfer-company-ownership.dto.ts`, `company.service.ts`, `backend/prisma/seed.ts` |
| **`TASK-S3-04`** | Module 06 | Thiết kế Prisma schema & SQL migration cho `jobs`, `job_skills`, 3 enums (`job_status`, `employment_type`, `work_mode`), 4 `CHECK` constraints, Partial Index `idx_jobs_published_recent` và 2 Expression Indexes trên `job_skills` | `[IMPLEMENTED]` | `backend/prisma/migrations/20261217113301_add_jobs_module_06/migration.sql`, `backend/prisma/schema.prisma` |
| **`TASK-S3-05`** | Module 06 | API CRUD tin tuyển dụng phía Employer (`POST/GET /api/v1/employer/jobs`, `GET/PATCH /api/v1/employer/jobs/:id`), kiểm soát quyền theo `canCompanyRecruit`, chống IDOR và ma trận sửa theo trạng thái (`PUBLISHED` chỉ cho sửa `description` khi còn hạn UTC+7) | `[IMPLEMENTED]` | `backend/src/modules/job/controllers/employer-job.controller.ts`, `services/job.service.ts`, `dto/create-job.dto.ts`, `dto/update-job.dto.ts` |
| **`TASK-S3-06`** | Module 06 | API gửi duyệt / gửi duyệt lại (`POST /api/v1/employer/jobs/:id/submit`) và hàng đợi xét duyệt phía Career Center (`GET /api/v1/career-center/jobs`, `GET .../:id`, `POST .../:id/approve` chuyển thẳng `PUBLISHED`, `POST .../:id/reject` kèm `rejectionReason`) + In-app Notifications | `[IMPLEMENTED]` | `backend/src/modules/job/controllers/career-center-job.controller.ts`, `services/job.service.ts`, `dto/reject-job.dto.ts` |
| **`TASK-S3-07`** | Module 06 | Cron scheduler tự động đóng tin quá hạn (`@Cron('0 * * * *', { timeZone: 'Asia/Ho_Chi_Minh' })` + hàm batch `runAutoCloseExpiredJobs`) và API Employer chủ động đóng tin (`POST /api/v1/employer/jobs/:id/close`) | `[IMPLEMENTED]` | `backend/src/modules/job/services/job-auto-close.service.ts`, `backend/src/common/utils/job-date.util.ts`, `backend/src/app.module.ts` |
| **`TASK-S3-07a`** | Module 06 | Vá lỗi biên DTO (`getRawValue` chống `enableImplicitConversion` ép kiểu ngầm, hỗ trợ xóa `salaryMin`/`salaryMax`/`deadline` về `NULL`, cho phép `salaryMin = 0`), cờ dẫn xuất động `isExpired` và contract `evaluateJobApplicationEligibility` cho Module 08 | `[IMPLEMENTED]` | `backend/src/modules/job/dto/create-job.dto.ts`, `dto/update-job.dto.ts`, `services/job.service.ts` |
| **`TASK-S3-07b`** | Module 06 | API Career Center đóng tin thủ công (`POST /api/v1/career-center/jobs/:id/close`) kèm lý do tùy chọn (`CloseJobDto`, tối đa 500 ký tự), trích xuất `closureInfo` & `activityHistory` từ `activity_logs` và thông báo `JOB_CLOSED_BY_CAREER_CENTER` | `[IMPLEMENTED]` | `backend/src/modules/job/controllers/career-center-job.controller.ts`, `dto/close-job.dto.ts`, `services/job.service.ts` |
| **`TASK-S3-07c`** | Module 06 | Public read contract `JobService.getCompanyJobSummary(companyId, now, tx)` tổng hợp số lượng tin theo 5 trạng thái, tách `PUBLISHED` (`active`/`expired` theo UTC+7) và top 5 `recentJobs` ẩn 3 cột kiểm duyệt nội bộ trong giao dịch `RepeatableRead` | `[IMPLEMENTED]` *(chưa nối vào `Company 360°`)* | `backend/src/modules/job/services/job.service.ts`, `backend/src/modules/job/job.module.ts` |
| **`TASK-S3-07d`** | Module 06 | Bộ Unit Tests (`job.service.spec.ts`, `job-auto-close.service.spec.ts`) và PostgreSQL E2E Concurrency Tests (`job-module06.e2e-spec.ts`) kiểm chứng khóa đồng thời và máy trạng thái Module 06 | `[IMPLEMENTED]` | `backend/src/modules/job/services/job.service.spec.ts`, `job-auto-close.service.spec.ts`, `backend/test/job-module06.e2e-spec.ts` |
| **`TASK-S3-08`** | Module 07 | Bật extension `unaccent`; xây dựng API khám phá việc làm công khai (`GET /api/v1/jobs` — tìm không dấu, lọc kỹ năng OR, overlap lương `COALESCE`), chi tiết tin (`GET /api/v1/jobs/:id`) và danh bạ doanh nghiệp `APPROVED` (`GET /api/v1/jobs/companies` kèm `activeJobCount`) | `[IMPLEMENTED]` | `backend/prisma/migrations/20261222075935_enable_unaccent_extension/migration.sql`, `backend/src/modules/job/controllers/job-discovery.controller.ts`, `services/job-discovery.service.ts` |
| **`TASK-S3-09`** | Module 07 | Migration bảng `saved_jobs` và bộ 3 API Bookmark việc làm P1 cho Sinh viên (`GET /api/v1/jobs/bookmarks`, `POST /api/v1/jobs/:jobId/bookmark`, `DELETE /api/v1/jobs/:jobId/bookmark`) với 4 trạng thái `availabilityStatus` + Unit Test 26 kịch bản | `[IMPLEMENTED]` | `backend/prisma/migrations/20261222163857_add_saved_jobs/migration.sql`, `job-discovery.controller.ts`, `job-discovery.service.ts`, `job-discovery.service.spec.ts` |
| **`TASK-S3-10`** | Module 03 | Tiện ích che mờ PII hai lớp (`data-masking.util.ts`), API `GET /api/v1/employer/student-profiles` và chuẩn hóa `GET /api/v1/career-profiles` (3 điều kiện hiển thị + Quyết định 2C `DISCOVERABLE_STUDENT_STATUSES = ['ACTIVE']`, chống Search Oracle Attack) | `[IMPLEMENTED]` | `backend/src/common/utils/data-masking.util.ts`, `backend/src/modules/student/controllers/employer-student-profile.controller.ts`, `career-profile.controller.ts`, `services/student.service.ts` |
| **`TASK-S3-10a`** | Module 03 | Bổ sung `GET /api/v1/employer/student-profiles/:studentId`, ghi Audit Log `VIEW_PUBLIC_STUDENT_PROFILE` (fail-open, không chứa PII), siết masking trên trường văn bản ngắn (trừ `projectUrl`), migration 3 indexes tối ưu Module 03 và unit test `public-student-profile.spec.ts` | `[IMPLEMENTED]` | `backend/prisma/migrations/20261223161814_add_module_03_discovery_indexes/migration.sql`, `employer-student-profile.controller.ts`, `student.service.ts`, `public-student-profile.spec.ts` |
| **`TASK-S3-11`** | FE M05 | Giao diện Frontend Module 05: Quản lý danh bạ `CompanyContactsPanel` trong `/employer/profile`; danh sách đối tác CRM `/career-center/companies` (`CrmCompaniesPage`), màn hình `CrmCompany360Page` (`/career-center/companies/:companyId`), cập nhật `relationship_status` và redirect tương thích ngược từ `/career-center/crm/*` *(riêng màn hình Admin Transfer Ownership chưa có UI, `/admin/*` đang là placeholder)* | `[PARTIAL]` | `frontend/src/features/companies/components/CompanyContactsPanel.tsx`, `frontend/src/features/crm/pages/CrmCompaniesPage.tsx`, `CrmCompany360Page.tsx`, `frontend/src/app/router.tsx` |
| **`TASK-S3-12`** | FE M06 | Giao diện Frontend Module 06: Quản lý vòng đời tin phía Employer (`/employer/jobs`, `/new`, `/:jobId`, `/:jobId/edit`) và Hàng đợi xét duyệt / đóng tin phía Career Center (`/career-center/approvals/jobs`, `/:jobId`) nối đầy đủ API thật | `[IMPLEMENTED]` | `frontend/src/features/jobs/pages/EmployerJobsPage.tsx`, `EmployerJobCreatePage.tsx`, `EmployerJobDetailPage.tsx`, `EmployerJobEditPage.tsx`, `CareerCenterJobApprovalsPage.tsx`, `CareerCenterJobReviewDetailPage.tsx` |
| **`TASK-S3-13`** | FE M07 & M03 | Giao diện Frontend Module 07 (`/student/jobs`, `/student/jobs/:jobId` — nút Ứng tuyển khóa chờ M08, `/student/saved-jobs` có Undo toast) và Module 03 (`/employer/candidates`, `/employer/candidates/:studentId`, `/career-center/students`, `/career-center/students/:studentId`) | `[IMPLEMENTED]` | `frontend/src/features/jobs/pages/JobDiscoveryPage.tsx`, `StudentJobDetailPage.tsx`, `StudentSavedJobsPage.tsx`, `frontend/src/features/career-profiles/pages/CareerProfilesPage.tsx`, `CareerProfileDetailPage.tsx` |
| **`TASK-S3-14`** | QA / Test | Kiểm thử tích hợp cuối Sprint 3: Đã ban hành tài liệu Postman Test Plan chi tiết cho Modules 03, 06, 07 và E2E `job-module06.e2e-spec.ts`; tuy nhiên **chưa có file `*.e2e-spec.ts` tự động cho Modules 03, 05, 07** và còn **2/12 unit test suites lỗi** (`company.service.spec.ts` thiếu mock `AuthService`; `public-student-profile.spec.ts` lệch 1 assertion masking email 2 ký tự) | `[PARTIAL]` | `docs/testing/POSTMAN_API_TEST_PLAN_MODULES_03_06_07.md`, `backend/test/job-module06.e2e-spec.ts`, `backend/src/modules/company/services/company.service.spec.ts`, `backend/src/modules/student/services/public-student-profile.spec.ts` |
| **`TASK-S3-15`** | Kiến trúc & Khóa luận | Kiểm toán toàn diện mã nguồn & lược đồ CSDL sau Sprint 3, chuẩn hóa dữ liệu ERD chuẩn UML 29 bảng & Data Dictionary phục vụ Chương 3 Khóa luận tốt nghiệp | `[IMPLEMENTED]` | `docs/reports/SPRINT_3_AND_DATABASE_AUDIT_CHAPTER_3.md` *(tài liệu này)* |

---

### 1.2. Thống kê tổng hợp Models (Bảng) & Enums: Thực tế (`schema.prisma`) vs Mục tiêu (`DATABASE_ARCHITECTURE_SPECIFICATION.md`)

| Chỉ tiêu kiến trúc CSDL | Đã triển khai thực tế (`[IMPLEMENTED]`) | Chưa triển khai — Lộ trình Sprint 4–6 (`[PLANNED]`) | Tổng mục tiêu theo `DATABASE_ARCHITECTURE_SPECIFICATION.md` v1.1.0 | Tỷ lệ hoàn thành tầng CSDL |
| :--- | :---: | :---: | :---: | :---: |
| **Số lượng Bảng quan hệ 3NF (Models)** | **20 bảng** | **9 bảng** | **29 bảng** *(Ghi chú `[DRIFT]`: `README.md` vẫn ghi con số cũ "28 thực thể")* | **68.97%** (20 / 29) |
| **Số lượng Kiểu liệt kê PostgreSQL (Enums)** | **8 enums** | **10 enums** | **18 enums** | **44.44%** (8 / 18) |
| **Số lượng Thư mục Prisma Migrations** | **15 migrations** *(14 DDL + 1 DML backfill)* | Dự kiến 3–4 migrations ở Sprint 4–6 | — | 100% đồng bộ với `schema.prisma` |
| **Số lượng Roles / Permissions (`seed.ts`)** | **4 roles / 24 permissions** *(37 liên kết `role_permissions`)* | Có thể bổ sung quyền sự kiện M13 / báo cáo M14 / `JOB_CLOSE` | — | Đáp ứng trọn vẹn Sprint 1–3 & khung quyền M08–M10 |

- **20 bảng `[IMPLEMENTED]` trong `backend/prisma/schema.prisma`:**
  1. Phân hệ 01 (Auth & RBAC — 5/5 bảng): `users`, `roles`, `permissions`, `user_roles`, `role_permissions`.
  2. Phân hệ 02 (Student Master & Profile — 5/5 bảng): `student_masters`, `students`, `student_skills`, `student_experiences`, `student_projects`.
  3. Phân hệ 03 (File Storage & Student CVs — 2/2 bảng): `files`, `student_cvs`.
  4. Phân hệ 04 (Company & CRM Core — 3/3 bảng): `companies`, `company_contacts`, `company_verification_requests`.
  5. Phân hệ 05 (Jobs & Discovery — 3/3 bảng): `jobs`, `job_skills`, `saved_jobs`.
  6. Phân hệ 09 (Notifications — 1/3 bảng): `notifications`.
  7. Phân hệ 10 (System Audit Log — 1/1 bảng): `activity_logs`.
- **9 bảng `[PLANNED]` cho Sprint 4–6:**
  1. Phân hệ 06 (Application & Pipeline — 4 bảng, Sprint 4, Modules 08–09): `applications`, `application_cv_snapshots`, `application_status_histories`, `recruitment_results`.
  2. Phân hệ 07 (Interview Management — 1 bảng, Sprint 4, Module 10): `interviews`.
  3. Phân hệ 08 (CRM Interactions & Follow-ups — 2 bảng, Sprint 5, Module 11): `crm_interactions`, `follow_up_tasks`.
  4. Phân hệ 09 (Career Events — 2 bảng, Sprint 5, Module 13): `events`, `event_registrations`.

---

## PHẦN 2: KIỂM KÊ TOÀN DIỆN LƯỢC ĐỒ POSTGRESQL & SQL MIGRATIONS THỰC TẾ

### 2.1. Danh mục 15 bản SQL Migrations theo đúng thứ tự thời gian

| STT | Thư mục Migration (`backend/prisma/migrations/`) | Giai đoạn | Tóm tắt DDL / DML chính thực thi trên PostgreSQL 16 | Trạng thái |
| :-: | :--- | :---: | :--- | :---: |
| 01 | `20261014132303_init_database_health` | Sprint 1 | Tạo bảng kiểm tra kết nối tạm thời `health_check_logs` (`id SERIAL`, `status`, `checked_at`). | `[IMPLEMENTED]` *(đã drop ở #02)* |
| 02 | `20261024095410_init_auth_rbac_schema` | Sprint 1 | `DROP TABLE "health_check_logs"`; tạo enum `user_status`; tạo 5 bảng RBAC (`users`, `roles`, `permissions`, `user_roles` có cột `assigned_by`, `role_permissions`), 3 unique indexes (`uq_users_email`, `uq_roles_code`, `uq_permissions_code`) và 5 khóa ngoại. | `[IMPLEMENTED]` |
| 03 | `20261108132847_init_student_profile_schema` | Sprint 2 | Tạo enum `student_status`; tạo 7 bảng (`student_masters` có `citizen_id` & `date_of_birth`, `students` có `gpa DECIMAL(3,2)`, `student_skills`, `student_experiences`, `student_projects`, `student_cvs`, `files`), 8 unique indexes, 3 B-Tree indexes và 9 khóa ngoại. | `[IMPLEMENTED]` |
| 04 | `20261114023208_add_unique_default_cv_index` | Sprint 2 | Tạo Partial Unique Index `uq_student_cvs_single_default` trên `student_cvs (student_id) WHERE is_default = TRUE`. | `[IMPLEMENTED]` |
| 05 | `20261114152000_add_activity_logs` | Sprint 2 | Tạo bảng `activity_logs` (`resource_type VARCHAR(100)`, `resource_id VARCHAR(100) NULL`, `ip_address VARCHAR(45) NULL`, không có `user_agent`), 3 indexes thời gian và FK `activity_logs_actor_user_id_fkey` (`ON DELETE SET NULL`). | `[IMPLEMENTED]` |
| 06 | `20261114160000_case_insensitive_skill_name` | Sprint 2 | Xóa unique index phân biệt hoa/thường cũ và tạo Expression Unique Index `uq_student_skills_name` trên `"student_skills" ("student_id", LOWER("skill_name"))`. | `[IMPLEMENTED]` |
| 07 | `20261124091355_add_student_avatar_and_display_name` | Sprint 2 | `ALTER TABLE "students"` thêm 2 cột `avatar_file_id UUID` và `display_name VARCHAR(150)`, tạo `uq_students_avatar_file` và FK `students_avatar_file_id_fkey` (`ON DELETE SET NULL`). | `[IMPLEMENTED]` |
| 08 | `20261129121538_add_company_and_verification_schema` | Sprint 2 | Tạo 3 enums (`company_verification_status`, `company_relationship_status` bản đầu, `verification_request_status`); tạo 3 bảng (`companies`, `company_contacts`, `company_verification_requests`), 2 Partial Unique Indexes (`uq_company_contacts_primary_active`, `uq_company_pending_verification`) và `CHECK` `chk_cvr_rejected_reason`. | `[IMPLEMENTED]` |
| 09 | `20261201132140_add_notifications_table` | Sprint 2 | Tạo bảng `notifications` (`type VARCHAR(60)`, `title VARCHAR(255)`, `event_key VARCHAR(150)`), 2 B-Tree indexes, Partial Unique Index `uq_notifications_user_event_key` và `CHECK` `chk_notifications_read_consistency`. | `[IMPLEMENTED]` |
| 10 | `20261212153000_backfill_pending_company_verification_requests` | Sprint 2 | Bản DML backfill tự động chèn yêu cầu `PENDING` vào `company_verification_requests` cho các công ty `PENDING` có Primary Contact liên kết `user_id` nhưng chưa có lịch sử request. | `[IMPLEMENTED]` |
| 11 | `20261213080928_update_company_relationship_status_crm_base` | **Sprint 3** (`TASK-S3-01`) | Đổi kiểu enum `company_relationship_status` không mất dữ liệu sang 5 giá trị `('NEW', 'POTENTIAL', 'ACTIVE', 'PARTNER', 'INACTIVE')`; ánh xạ tự động `ACTIVE_PARTNER -> ACTIVE`, `STRATEGIC -> PARTNER`, giữ default `'NEW'`. | `[IMPLEMENTED]` |
| 12 | `20261217113301_add_jobs_module_06` | **Sprint 3** (`TASK-S3-04`) | Tạo 3 enums (`job_status`, `employment_type`, `work_mode`); tạo 2 bảng `jobs` và `job_skills`; tạo 4 indexes trên `jobs` (gồm Partial Index `idx_jobs_published_recent`), 3 `CHECK` trên `jobs`, 1 `CHECK` + 2 Expression Indexes trên `job_skills`. | `[IMPLEMENTED]` |
| 13 | `20261222075935_enable_unaccent_extension` | **Sprint 3** (`TASK-S3-08`) | Bật PostgreSQL extension `CREATE EXTENSION IF NOT EXISTS unaccent;` phục vụ tìm kiếm tiếng Việt không dấu ở Modules 07 và 03. | `[IMPLEMENTED]` |
| 14 | `20261222163857_add_saved_jobs` | **Sprint 3** (`TASK-S3-09`) | Tạo bảng `saved_jobs`, Unique Index `uq_saved_jobs_pair` (`student_id, job_id`), 2 B-Tree indexes (`idx_saved_jobs_student_created_id_desc`, `idx_saved_jobs_job_id`) và 2 FKs `ON DELETE CASCADE`. | `[IMPLEMENTED]` |
| 15 | `20261223161814_add_module_03_discovery_indexes` | **Sprint 3** (`TASK-S3-10a`) | Tạo 3 chỉ mục tối ưu truy vấn khám phá hồ sơ sinh viên Module 03: `idx_student_masters_status_academic_year`, `idx_students_visibility_updated_id_desc` và Expression Index `idx_student_skills_lower_btrim_skill_name`. | `[IMPLEMENTED]` |

---

### 2.2. Kiểm kê PostgreSQL Extensions & Cấu hình Múi giờ (Timezone) Thực tế

#### A. PostgreSQL Extensions
1. **`unaccent`** — `[IMPLEMENTED]` (Migration `20261222075935_enable_unaccent_extension/migration.sql`):
   ```sql
   CREATE EXTENSION IF NOT EXISTS unaccent;
   ```
   Được sử dụng trực tiếp trong các truy vấn `Prisma.sql` của `JobDiscoveryService` (Module 07: `unaccent(LOWER(...)) LIKE unaccent(LOWER(...))`) và `StudentService` (Module 03: tìm kiếm không dấu trên `full_name`, `display_name`, `major`, `faculty`, `skill_name`).
2. **`pgcrypto`** — `[DRIFT]` (Khai báo trong `DATABASE_ARCHITECTURE_SPECIFICATION.md` §6.2 nhưng **không bật trong bất kỳ migration nào**):
   - Nguyên nhân kỹ thuật: Toàn bộ khóa chính UUID trong migrations sử dụng hàm chuẩn `gen_random_uuid()` tích hợp sẵn (built-in core function) từ PostgreSQL 13+ (dự án chạy `postgres:16-alpine`), do đó không cần nạp `pgcrypto` mà toàn bộ 15 migrations vẫn thực thi sạch 100%.

#### B. Cấu hình Múi giờ (UTC vs `Asia/Ho_Chi_Minh` UTC+7)
1. **Hạ tầng Docker & Kết nối Prisma:**
   - Trong `infrastructure/docker-compose.yml`, container `postgres:16-alpine` **không khai báo tường minh biến môi trường `TZ: UTC`** (khác nhẹ với mẫu YAML trong `DATABASE_ARCHITECTURE_SPECIFICATION.md` §6.3 — `[DRIFT]` cấu hình mẫu, dù image Alpine mặc định chạy UTC), và `PrismaService` (`backend/src/infrastructure/database/prisma.service.ts`) không chạy câu lệnh `SET timezone TO 'UTC';` khi mở kết nối.
   - Toàn bộ cột mốc thời gian sự kiện trong 20 bảng đều dùng kiểu `TIMESTAMPTZ(6)` (`DEFAULT CURRENT_TIMESTAMP`), đảm bảo PostgreSQL lưu trữ tuyệt đối theo chuẩn **UTC**.
2. **Quy chuẩn xử lý cột `jobs.deadline` (`DATE`) theo Múi giờ Việt Nam (`Asia/Ho_Chi_Minh`, UTC+7) — `[IMPLEMENTED]`:**
   - Để loại bỏ hoàn toàn sự phụ thuộc vào múi giờ hệ điều hành của máy chủ Node.js hoặc container PostgreSQL, tiện ích `backend/src/common/utils/job-date.util.ts` cố định hằng số `VIETNAM_TIMEZONE = 'Asia/Ho_Chi_Minh'` và sử dụng `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' })`:
     - `getCurrentVietnamDateString(now)` trích xuất chuỗi ngày hiện tại tại Việt Nam `todayVn` (`YYYY-MM-DD`).
     - `parseDateOnlyToUtc(todayVn)` chuyển chuỗi `YYYY-MM-DD` thành mốc `Date` tại `00:00:00.000Z` để so sánh chính xác với cột `@db.Date` của Prisma/PostgreSQL.
     - **Quy tắc hết hạn đồng nhất trên cả M06, Auto-close Cron và M07:** Tin có `deadline = D` còn hiệu lực đến hết **`23:59:59` giờ Việt Nam (UTC+7)** của ngày `D`. Tin bị coi là hết hạn khi và chỉ khi `deadline IS NOT NULL AND deadline < todayVn` (tức bước sang `00:00:00` UTC+7 của ngày `D + 1`).
     - Trình lập lịch đóng tin tự động (`JobAutoCloseService`) chạy với cấu hình `@Cron('0 * * * *', { name: 'job-auto-close-expired', timeZone: 'Asia/Ho_Chi_Minh' })`.

---

### 2.3. Nguyên văn SQL toàn bộ Partial Indexes, Expression Indexes, Composite/Single Indexes & `CHECK` Constraints thực tế

#### A. Partial Unique Indexes & Partial Indexes (`[IMPLEMENTED]`)

```sql
-- [1] Migration: 20261114023208_add_unique_default_cv_index
CREATE UNIQUE INDEX IF NOT EXISTS uq_student_cvs_single_default
ON student_cvs (student_id)
WHERE is_default = TRUE;

-- [2] Migration: 20261129121538_add_company_and_verification_schema
CREATE UNIQUE INDEX "uq_company_contacts_primary_active"
ON "company_contacts" ("company_id")
WHERE "is_primary" = TRUE AND "is_active" = TRUE;

-- [3] Migration: 20261129121538_add_company_and_verification_schema
CREATE UNIQUE INDEX "uq_company_pending_verification"
ON "company_verification_requests" ("company_id")
WHERE "status" = 'PENDING';

-- [4] Migration: 20261201132140_add_notifications_table
CREATE UNIQUE INDEX "uq_notifications_user_event_key"
  ON "public"."notifications" ("user_id", "event_key")
  WHERE "event_key" IS NOT NULL;

-- [5] Migration: 20261217113301_add_jobs_module_06 (Partial Non-Unique Index tối ưu Hot Path M07)
CREATE INDEX "idx_jobs_published_recent"
ON "jobs" ("created_at" DESC, "id" DESC)
WHERE "status" = 'PUBLISHED';
```

#### B. Expression Indexes (`[IMPLEMENTED]`)

```sql
-- [1] Migration: 20261114160000_case_insensitive_skill_name
CREATE UNIQUE INDEX "uq_student_skills_name"
ON "student_skills" ("student_id", LOWER("skill_name"));

-- [2] Migration: 20261217113301_add_jobs_module_06
CREATE UNIQUE INDEX "uq_job_skills_name"
ON "job_skills" ("job_id", LOWER(btrim("skill_name")));

-- [3] Migration: 20261217113301_add_jobs_module_06
CREATE INDEX "idx_job_skills_lower_skill_name"
ON "job_skills" (LOWER(btrim("skill_name")));

-- [4] Migration: 20261223161814_add_module_03_discovery_indexes
CREATE INDEX IF NOT EXISTS "idx_student_skills_lower_btrim_skill_name"
ON "student_skills" (LOWER(btrim("skill_name")), "student_id");
```

#### C. Unique Indexes, Composite Indexes & Single-Column Indexes chuẩn (`[IMPLEMENTED]`)

```sql
-- Migration: 20261024095410_init_auth_rbac_schema
CREATE UNIQUE INDEX "uq_users_email" ON "users"("email");
CREATE UNIQUE INDEX "uq_roles_code" ON "roles"("code");
CREATE UNIQUE INDEX "uq_permissions_code" ON "permissions"("code");

-- Migration: 20261108132847_init_student_profile_schema
CREATE UNIQUE INDEX "uq_student_masters_code" ON "student_masters"("student_code");
CREATE UNIQUE INDEX "uq_student_masters_inst_email" ON "student_masters"("institutional_email");
CREATE UNIQUE INDEX "uq_student_masters_citizen_id" ON "student_masters"("citizen_id");
CREATE UNIQUE INDEX "uq_student_masters_user" ON "student_masters"("user_id");
CREATE UNIQUE INDEX "uq_students_master" ON "students"("student_master_id");
CREATE UNIQUE INDEX "uq_students_user" ON "students"("user_id");
CREATE INDEX "student_experiences_student_id_start_date_idx" ON "student_experiences"("student_id", "start_date" DESC);
CREATE INDEX "student_projects_student_id_idx" ON "student_projects"("student_id");
CREATE INDEX "student_cvs_student_id_idx" ON "student_cvs"("student_id");
CREATE UNIQUE INDEX "uq_files_storage_key" ON "files"("storage_key");

-- Migration: 20261114152000_add_activity_logs
CREATE INDEX "activity_logs_resource_type_resource_id_created_at_idx" ON "activity_logs"("resource_type", "resource_id", "created_at" DESC);
CREATE INDEX "activity_logs_actor_user_id_created_at_idx" ON "activity_logs"("actor_user_id", "created_at" DESC);
CREATE INDEX "activity_logs_created_at_idx" ON "activity_logs"("created_at" DESC);

-- Migration: 20261124091355_add_student_avatar_and_display_name
CREATE UNIQUE INDEX "uq_students_avatar_file" ON "students"("avatar_file_id");

-- Migration: 20261129121538_add_company_and_verification_schema
CREATE UNIQUE INDEX "uq_companies_tax_code" ON "companies"("tax_code");
CREATE INDEX "companies_verification_status_idx" ON "companies"("verification_status");
CREATE INDEX "companies_relationship_status_idx" ON "companies"("relationship_status");
CREATE UNIQUE INDEX "uq_company_contacts_user" ON "company_contacts"("user_id");
CREATE INDEX "company_contacts_company_id_idx" ON "company_contacts"("company_id");
CREATE INDEX "company_verification_requests_company_id_idx" ON "company_verification_requests"("company_id");
CREATE INDEX "company_verification_requests_status_created_at_idx" ON "company_verification_requests"("status", "created_at" DESC);

-- Migration: 20261201132140_add_notifications_table
CREATE INDEX "idx_notifications_user_read_created" ON "notifications"("user_id", "is_read", "created_at" DESC);
CREATE INDEX "idx_notifications_user_created" ON "notifications"("user_id", "created_at" DESC);

-- Migration: 20261217113301_add_jobs_module_06
CREATE INDEX "idx_jobs_company_id" ON "jobs"("company_id");
CREATE INDEX "idx_jobs_status_deadline" ON "jobs"("status", "deadline");
CREATE INDEX "idx_jobs_created_id_desc" ON "jobs"("created_at" DESC, "id" DESC);

-- Migration: 20261222163857_add_saved_jobs
CREATE INDEX "idx_saved_jobs_student_created_id_desc" ON "saved_jobs"("student_id", "created_at" DESC, "id" DESC);
CREATE INDEX "idx_saved_jobs_job_id" ON "saved_jobs"("job_id");
CREATE UNIQUE INDEX "uq_saved_jobs_pair" ON "saved_jobs"("student_id", "job_id");

-- Migration: 20261223161814_add_module_03_discovery_indexes
CREATE INDEX "idx_student_masters_status_academic_year" ON "student_masters"("status", "academic_year");
CREATE INDEX "idx_students_visibility_updated_id_desc" ON "students"("career_profile_visibility", "updated_at" DESC, "id" DESC);
```

#### D. Toàn bộ `CHECK` Constraints vật lý hiện có trong SQL Migrations (`[IMPLEMENTED]` — Tổng cộng 6 `CHECK` constraints)

```sql
-- [1] Migration: 20261129121538_add_company_and_verification_schema
ALTER TABLE "company_verification_requests"
ADD CONSTRAINT "chk_cvr_rejected_reason"
CHECK ("status" <> 'REJECTED' OR ("reason" IS NOT NULL AND length(trim("reason")) > 0));

-- [2] Migration: 20261201132140_add_notifications_table
ALTER TABLE "public"."notifications"
  ADD CONSTRAINT "chk_notifications_read_consistency"
  CHECK (
    ("is_read" = FALSE AND "read_at" IS NULL)
    OR ("is_read" = TRUE AND "read_at" IS NOT NULL)
  );

-- [3] & [4] Migration: 20261217113301_add_jobs_module_06
ALTER TABLE "jobs"
ADD CONSTRAINT "chk_jobs_salary_non_negative" CHECK (
  ("salary_min" IS NULL OR "salary_min" >= 0) AND
  ("salary_max" IS NULL OR "salary_max" >= 0)
),
ADD CONSTRAINT "chk_jobs_salary_range" CHECK (
  "salary_min" IS NULL OR "salary_max" IS NULL OR "salary_max" >= "salary_min"
);

-- [5] Migration: 20261217113301_add_jobs_module_06
ALTER TABLE "jobs"
ADD CONSTRAINT "chk_jobs_rejection_reason_required" CHECK (
  "status" <> 'REJECTED' OR ("rejection_reason" IS NOT NULL AND btrim("rejection_reason") <> '')
);

-- [6] Migration: 20261217113301_add_jobs_module_06
ALTER TABLE "job_skills"
ADD CONSTRAINT "chk_job_skills_name_not_blank" CHECK (btrim("skill_name") <> '');
```

---

## PHẦN 3: BÁO CÁO ĐỐI CHIẾU SAI LỆCH (SCHEMA & SPEC DRIFT AUDIT)

Bảng dưới đây kiểm toán chi tiết **12 điểm nghi vấn bắt buộc** cùng **8 điểm lệch bổ sung** phát hiện được khi đối chiếu chéo 3 nguồn: **(1) Code & SQL Migrations thực tế**, **(2) `DATABASE_ARCHITECTURE_SPECIFICATION.md` v1.1.0**, và **(3) Bộ tài liệu SRS Modules 02–08**.

| # | Hạng mục kiểm toán | Hiện trạng Code & SQL Migrations thực tế | Tài liệu `DATABASE_ARCHITECTURE_SPECIFICATION.md` / SRS | Kết luận & Nhãn |
| :-: | :--- | :--- | :--- | :---: |
| **01** | **`student_masters`**: cột `citizen_id`, `date_of_birth`, unique index & composite index | - **CÓ** cột `citizen_id VARCHAR(20) NULL` + `UNIQUE INDEX "uq_student_masters_citizen_id"` và `date_of_birth DATE NULL` (`20261108132847`, `schema.prisma`).<br>- **CÓ** composite index `idx_student_masters_status_academic_year` trên `("status", "academic_year")` (`20261223161814`).<br>- **KHÔNG CÓ** `CHECK` SQL `chk_student_masters_academic_year` (chỉ validate ở DTO). | - `SRS_Module_02` §7.2.1 **có** mô tả `citizen_id` và `date_of_birth`, nhưng **`DATABASE_ARCHITECTURE_SPECIFICATION.md` §3.6 & §4.1 bỏ sót hoàn toàn 2 cột này và `uq_student_masters_citizen_id`**.<br>- DB Spec §3.6 có `idx_student_masters_status_academic_year` (khớp), nhưng ghi thêm `chk_student_masters_academic_year CHECK (academic_year IS NULL OR academic_year > 0)` chưa có trong SQL. | `[DRIFT]` *(giữa Migration/SRS M02 và DB Spec §3.6)* |
| **02** | **`user_roles`**: cột `assigned_by`, `ON DELETE` & index phụ | - **CÓ** cột `assigned_by UUID NULL` kèm FK `user_roles_assigned_by_fkey` tham chiếu `users(id) ON DELETE SET NULL ON UPDATE CASCADE` (`20261024095410`, `schema.prisma`).<br>- `user_id`: `ON DELETE CASCADE ON UPDATE CASCADE`; `role_id`: `ON DELETE RESTRICT ON UPDATE CASCADE`.<br>- Không có `INDEX(role_id)` rời ngoài Composite PK `(user_id, role_id)`. | - **`DATABASE_ARCHITECTURE_SPECIFICATION.md` §3.4 bỏ sót hoàn toàn cột `assigned_by` và FK `user_roles_assigned_by_fkey`**.<br>- DB Spec §4.1 liệt kê thêm `INDEX(role_id)` chưa tạo trong migration. | `[DRIFT]` *(DB Spec §3.4 thiếu cột `assigned_by`)* |
| **03** | **`students`**: cột `gpa`, kiểu dữ liệu & `CHECK` | - **CÓ** cột `gpa DECIMAL(3,2) NULL` (`20261108132847`, `schema.prisma`).<br>- **KHÔNG CÓ** `CHECK` constraint vật lý trong PostgreSQL cho `gpa`; miền giá trị `0.00 <= gpa <= 4.00` chỉ kiểm tra tại tầng DTO (`UpdateStudentProfileDto`). | - `SRS_Module_02` §7.2.2 có đặc tả `gpa DECIMAL(3,2)` (`0.00–4.00`), nhưng **`DATABASE_ARCHITECTURE_SPECIFICATION.md` §3.7 bỏ sót hoàn toàn cột `gpa`**.<br>- Phụ chú thêm: `SRS_Module_02` §7.2.2 ghi `address VARCHAR(255)` trong khi DB thực tế & DB Spec §3.7 là `TEXT`. | `[DRIFT]` *(DB Spec §3.7 thiếu cột `gpa`)* |
| **04** | **`notifications`**: kích thước `event_key`, `type`, `title`, tên `CHECK` & indexes | - `type VARCHAR(60) NOT NULL`<br>- `title VARCHAR(255) NOT NULL`<br>- **`event_key VARCHAR(150) NULL`**<br>- Tên `CHECK` thực tế: **`chk_notifications_read_consistency`**.<br>- Có **2** B-Tree indexes (`idx_notifications_user_read_created`, `idx_notifications_user_created`) + 1 Partial Unique Index `uq_notifications_user_event_key` (`20261201132140`). | - **DB Spec §3.26** ghi lệch cả 4 chi tiết: `type VARCHAR(50)`, `title VARCHAR(200)`, **`event_key VARCHAR(255)`**, tên constraint là **`chk_notifications_read_timestamp`**, và mục §4.1 thiếu `idx_notifications_user_created`. | `[DRIFT]` *(lệch độ dài 3 cột & tên `CHECK` trên `notifications`)* |
| **05** | **`activity_logs`**: cột `user_agent`, kiểu `ip_address`, `resource_type`, `resource_id` | - **KHÔNG CÓ** cột `user_agent`.<br>- `ip_address`: **`VARCHAR(45) NULL`**.<br>- `resource_type`: **`VARCHAR(100) NOT NULL`**.<br>- `resource_id`: **`VARCHAR(100) NULL`** (cho phép `NULL` hoặc chuỗi phi-UUID) (`20261114152000`, `schema.prisma`). | - **DB Spec §3.29** đặc tả: **có** `user_agent TEXT NULL`, `ip_address INET NULL`, `resource_type VARCHAR(50) NOT NULL`, và `resource_id UUID NOT NULL`. | `[DRIFT]` *(lệch 4 thuộc tính trên bảng `activity_logs`)* |
| **06** | **`companies.relationship_status`**: đồng bộ 5 giá trị trên toàn stack | Đã đồng bộ **100%** 5 giá trị `NEW, POTENTIAL, ACTIVE, PARTNER, INACTIVE` ở cả 4 tầng:<br>1. PostgreSQL enum `company_relationship_status` (`20261213080928`)<br>2. Prisma `CompanyRelationshipStatus` (`schema.prisma`)<br>3. Backend DTO (`UpdateCompanyRelationshipDto`, `QueryCrmCompaniesDto`)<br>4. Frontend TypeScript (`features/auth/types.ts`, `features/crm/types.ts`, `features/jobs/types.ts`). | Khớp hoàn toàn với `DATABASE_ARCHITECTURE_SPECIFICATION.md` §1.5, §3.13 và `SRS_Module_05_Company_CRM.md` v1.1. | `[IMPLEMENTED]` *(Đồng bộ tuyệt đối — không còn drift)* |
| **07** | **`student_skills` vs `job_skills`**: biểu thức index & `CHECK` chống chuỗi rỗng | - **`student_skills`**: Unique index `uq_student_skills_name` dùng **`("student_id", LOWER("skill_name"))`** (KHÔNG có `btrim`); index lọc M03 `idx_student_skills_lower_btrim_skill_name` dùng **`(LOWER(btrim("skill_name")), "student_id")`** (CÓ `btrim` + cột thứ 2 `student_id`); **KHÔNG CÓ** `CHECK` SQL chống chuỗi rỗng.<br>- **`job_skills`**: Unique index `uq_job_skills_name` dùng **`("job_id", LOWER(btrim("skill_name")))`** (CÓ `btrim`); index lọc M07 `idx_job_skills_lower_skill_name` dùng **`(LOWER(btrim("skill_name")))`** (1 cột); **CÓ** `CHECK` SQL `chk_job_skills_name_not_blank CHECK (btrim("skill_name") <> '')`. | - DB Spec §3.8, §3.17 & §4.1 đã cập nhật đúng theo SQL thực tế của từng bảng.<br>- Tuy nhiên **giữa 2 bảng kỹ năng tồn tại sự bất đối xứng** (`student_skills` thiếu `btrim()` trong `uq_student_skills_name` và thiếu `CHECK` chống chuỗi rỗng ở tầng SQL; comment dòng 213 trong `schema.prisma` ghi vắn tắt dễ gây hiểu nhầm rằng unique index cũng dùng `btrim`). | `[DRIFT]` *(Bất đối xứng thiết kế giữa `student_skills` và `job_skills`)* |
| **08** | **`jobs`**: kiểu lương, `work_mode`, 3 cột kiểm duyệt, `deadline` UTC+7, tên 3 `CHECK` & 4 indexes | - `salary_min DECIMAL(15,2) NULL`, `salary_max DECIMAL(15,2) NULL`.<br>- `work_mode "work_mode" NULL` (nullable, không có default).<br>- `rejection_reason TEXT NULL`, `reviewed_by UUID NULL` (`ON DELETE SET NULL`), `reviewed_at TIMESTAMPTZ(6) NULL`.<br>- `deadline DATE NULL` xử lý theo `Asia/Ho_Chi_Minh` (UTC+7).<br>- 3 `CHECK`: `chk_jobs_salary_non_negative`, `chk_jobs_salary_range`, `chk_jobs_rejection_reason_required`.<br>- 4 Indexes: `idx_jobs_company_id`, `idx_jobs_status_deadline`, `idx_jobs_created_id_desc`, `idx_jobs_published_recent`. | Khớp **100% từng ký tự** với `DATABASE_ARCHITECTURE_SPECIFICATION.md` §3.16, §4.1 và `SRS_Module_06_Job_Management.md` v1.1.0 §8. | `[IMPLEMENTED]` *(Khớp tuyệt đối)* |
| **09** | **`saved_jobs`**: tên unique index, `ON DELETE` & indexes phụ | - Unique Index `uq_saved_jobs_pair` trên `("student_id", "job_id")`.<br>- 2 FKs (`saved_jobs_student_id_fkey`, `saved_jobs_job_id_fkey`) đều `ON DELETE CASCADE ON UPDATE CASCADE`.<br>- 2 Indexes phụ: `idx_saved_jobs_student_created_id_desc` (`student_id, created_at DESC, id DESC`) và `idx_saved_jobs_job_id` (`job_id`). | Khớp **100%** với `DATABASE_ARCHITECTURE_SPECIFICATION.md` §3.18, §4.1 và `SRS_Module_07_Job_Discovery.md` v1.1.0 §7.2. | `[IMPLEMENTED]` *(Khớp tuyệt đối)* |
| **10** | **Permissions & Roles trong `seed.ts`**: `ADMIN` + `JOB_SEARCH`, `JOB_CLOSE`, `COMPANY_OWNERSHIP_TRANSFER` | - Tổng cộng **4 Roles** (`STUDENT`: 9, `EMPLOYER`: 10, `CAREER_CENTER`: 9, `ADMIN`: 9) và **24 Permissions** (37 liên kết `role_permissions`).<br>- `ADMIN` **vẫn đang được gán `JOB_SEARCH`** (`seed.ts` dòng 213).<br>- **Chưa tách mã quyền `JOB_CLOSE` riêng**: Employer đóng tin dùng `JOB_UPDATE`; Career Center đóng tin dùng `JOB_APPROVE`.<br>- `COMPANY_OWNERSHIP_TRANSFER` chỉ gán duy nhất cho `ADMIN`.<br>- Frontend dùng mã role `SYSTEM_ADMIN` trong `router.tsx`, ánh xạ `ADMIN <-> SYSTEM_ADMIN` qua `normalizeAdminRole()` (`authSession.ts`). | - SRS M03 §2 & SRS M07 §3 đã ghi nhận thực tế `ADMIN` có `JOB_SEARCH` (nhưng báo cáo Sprint 1–2 cũ ghi 23 quyền / `ADMIN` 7 quyền).<br>- SRS M06 `OQ-JOB-05` xác nhận P0 dùng tạm `JOB_UPDATE`/`JOB_APPROVE` thay vì `JOB_CLOSE`.<br>- Mã role `ADMIN` (DB/BE) vs `SYSTEM_ADMIN` (FE) là điểm lệch quy ước tên cần lưu ý. | `[DRIFT]` *(nhẹ giữa mã role BE `ADMIN` vs FE `SYSTEM_ADMIN` và `JOB_SEARCH` trên `ADMIN`)* |
| **11** | **Endpoint Routes thực tế của Module 06** | Đã tách bạch hoàn toàn theo không gian vai trò:<br>- Employer: `/api/v1/employer/jobs` (`POST`, `GET`, `GET /:id`, `PATCH /:id`, `POST /:id/submit`, `POST /:id/close`)<br>- Career Center: `/api/v1/career-center/jobs` (`GET`, `GET /:id`, `POST /:id/approve`, `POST /:id/reject`, `POST /:id/close`)<br>- Public Discovery (M07): `/api/v1/jobs` (`GET`, `GET /companies`, `GET /bookmarks`, `POST /:jobId/bookmark`, `DELETE /:jobId/bookmark`, `GET /:id`). | **`SRS_Module_06_Job_Management.md` §9 ("Proposed Baseline") vẫn ghi bộ đường dẫn nháp cũ** dùng chung tiền tố `/jobs` (`POST /jobs`, `GET /jobs/mine`, `GET /jobs/pending-approval`, `POST /jobs/:id/approve`, `POST /jobs/:id/reject`, `POST /jobs/:id/close`) — dù bảng lịch sử hiệu chỉnh đầu file SRS M06 và `POSTMAN_API_TEST_PLAN` đã nhắc tới route mới. | `[DRIFT]` *(SRS M06 §9 chưa cập nhật bảng endpoint sang `/employer/jobs` & `/career-center/jobs`)* |
| **12** | **`TASK-S3-07` Auto-close**: thủ công, `@Cron` tự động hay cả hai? Xử lý timezone? | **Triển khai CẢ HAI (`[IMPLEMENTED]`):**<br>1. Tự động: `ScheduleModule.forRoot()` trong `AppModule` kích hoạt `@Cron('0 * * * *', { name: 'job-auto-close-expired', timeZone: 'Asia/Ho_Chi_Minh' })` mỗi đầu giờ kèm cờ chống chồng chéo `isRunning`.<br>2. Gọi chủ động/kiểm thử: phương thức public `runAutoCloseExpiredJobs(now = new Date())` quét theo lô 100 bản ghi (`cutoffDate = parseDateOnlyToUtc(getCurrentVietnamDateString(now))`), khóa có điều kiện `updateMany` + ghi `AUTO_CLOSE_EXPIRED_JOB` (`actorUserId: null`) + gửi thông báo `JOB_AUTO_CLOSED`. | Khớp và vượt mức tối thiểu của `SRS_Module_06_Job_Management.md` (`UC-JOB-08` / `BR-JOB-11`). | `[IMPLEMENTED]` *(Đầy đủ cả `@Cron` tự động & hàm batch chủ động theo UTC+7)* |
| **13** | **Tên Partial Unique Index trên `student_cvs`** | Tên thật trong migration `20261114023208`: **`uq_student_cvs_single_default`**. | **DB Spec §4.2** ghi tên là **`uq_student_default_cv`**. | `[DRIFT]` *(Lệch tên định danh Partial Unique Index)* |
| **14** | **3 `CHECK` constraints của M02/Files trong DB Spec chưa có ở SQL** | Các bảng `student_experiences`, `student_projects`, `files` **không có** `CHECK` constraint vật lý trong migrations; logic kiểm tra ngày (`end_date >= start_date`) và dung lượng tệp (`size_bytes > 0`) đang thực thi ở tầng NestJS Service / Validation Pipes. | **DB Spec §3.9, §3.10, §3.11** kê khai 3 constraint SQL: `chk_student_exp_dates`, `chk_student_proj_dates`, `chk_files_size_positive`. | `[DRIFT]` *(3 `CHECK` có trong DB Spec nhưng chưa migrate xuống SQL)* |
| **15** | **4 B-Tree Indexes phụ trong DB Spec §4.1 chưa tạo ở SQL** | Các bảng `users`, `user_roles`, `role_permissions`, `files` hiện chỉ có PK và Unique Indexes trong migrations. | **DB Spec §4.1** liệt kê thêm `users(status)`, `user_roles(role_id)`, `role_permissions(permission_id)`, `files(owner_user_id)`. | `[DRIFT]` *(4 index phụ trong DB Spec §4.1 chưa có trong SQL)* |
| **16** | **Chính sách `ON UPDATE` trên toàn bộ Foreign Keys** | Prisma tự động sinh **`ON UPDATE CASCADE`** trên 100% các câu lệnh `ADD CONSTRAINT ... FOREIGN KEY` trong các bản migration thực tế. | **DB Spec §1.2** ghi mặc định `ON UPDATE` là `NO ACTION / RESTRICT` (do PK UUID bất biến nên hiệu ứng thực tế tương đương, nhưng DDL văn bản khác nhau). | `[DRIFT]` *(DDL Prisma dùng `ON UPDATE CASCADE` thay vì `NO ACTION`)* |
| **17** | **Ranh giới ghi `activity_logs`: trực tiếp trong `$transaction` vs qua `AuditLogService`** | - `StudentService` (M02/M03) gọi `AuditLogService.record()` (fail-open).<br>- `CompanyService` (M04/M05), `JobService` & `JobAutoCloseService` (M06) ghi **trực tiếp `tx.activityLog.create(...)` bên trong `prisma.$transaction`** để bảo đảm tính nguyên tử tuyệt đối giữa biến đổi trạng thái và dấu vết kiểm toán. | SRS M05 §9 & SRS M06 `BR-JOB-17` viết theo hướng phát sự kiện sang Module 15 thay vì ghi trực tiếp bảng `activity_logs`. | `[DRIFT]` *(Code ưu tiên Atomic Transaction trực tiếp với `tx.activityLog.create`)* |
| **18** | **Khối `jobs` trong API `GET /career-center/companies/:id/360` & link điều hướng** | `CompanyService.getCompany360ForCareerCenter` vẫn trả `jobs: { status: 'NOT_IMPLEMENTED', navigationLink: '/career-center/jobs?companyId=...' }`, dù `JobService.getCompanyJobSummary()` (`TASK-S3-07c`) đã hoàn tất. Đồng thời route FE thật của Career Center Jobs là `/career-center/approvals/jobs` (không phải `/career-center/jobs`). | SRS M05 §4.10 dự kiến nối tóm tắt `jobs` khi Module 06 hoàn thành. | `[DRIFT]` *(Chưa nối `getCompanyJobSummary` vào `Company 360°` & lệch `navigationLink`)* |
| **19** | **Tên cột bảng `application_cv_snapshots` `[PLANNED]` giữa DB Spec và SRS M08** | Bảng chưa migrate (`[PLANNED]` cho Sprint 4). | - **DB Spec §3.20**: `file_id`, `file_name`, `file_size`, `sha256_hash CHAR(64)`, `snapshot_at`.<br>- **`SRS_Module_08_Application_v1.2.0.md` §10.2**: `original_cv_id`, `original_filename`, `file_size`, `checksum_sha256 VARCHAR(64)`, `created_at`. | `[DRIFT]` *(Cần chốt thống nhất tên cột trước khi chạy migration Sprint 4)* |
| **20** | **Ghi chú tiến độ cũ trong `Scope_Project_WebCRM.md` & đầu file `SRS_Module_07`** | Frontend của cả Module 03 (`CareerProfilesPage`, `CareerProfileDetailPage`) và Module 07 (`JobDiscoveryPage`, `StudentJobDetailPage`, `StudentSavedJobsPage`) **đã triển khai hoàn chỉnh và nối API thật**. | `Scope_Project_WebCRM.md` §9 (MOD-03, MOD-07) và dòng 18 bảng lịch sử đầu `SRS_Module_07` vẫn còn câu ghi chú cũ "Frontend chưa hoàn thiện". | `[DRIFT]` *(Tài liệu tổng quan chưa cập nhật kịp tiến độ FE cuối Sprint 3)* |

---

## PHẦN 4: DỮ LIỆU TỔNG HỢP ĐẦY ĐỦ CHO ERD (CHUẨN UML) & DATA DICTIONARY 29 BẢNG

### 4.1. Danh mục Đầy đủ 18 Kiểu Dữ liệu Liệt kê (PostgreSQL Enums)

| STT | Tên Enum PostgreSQL | Tên Enum Prisma (`schema.prisma`) | Danh sách giá trị chính xác (theo đúng thứ tự DDL) | Giá trị mặc định trên cột | Bảng & Cột sử dụng | Trạng thái & Nguồn xác thực |
| :-: | :--- | :--- | :--- | :---: | :--- | :---: |
| 01 | `user_status` | `UserStatus` | `ACTIVE`, `LOCKED`, `INACTIVE` | `'ACTIVE'` | `users.status` | `[IMPLEMENTED]` (`20261024095410`) |
| 02 | `student_status` | `StudentStatus` | `ACTIVE`, `GRADUATED`, `SUSPENDED` | `'ACTIVE'` | `student_masters.status` | `[IMPLEMENTED]` (`20261108132847`) |
| 03 | `company_verification_status` | `CompanyVerificationStatus` | `PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED` | `'PENDING'` | `companies.verification_status` | `[IMPLEMENTED]` (`20261129121538`) |
| 04 | `company_relationship_status` | `CompanyRelationshipStatus` | `NEW`, `POTENTIAL`, `ACTIVE`, `PARTNER`, `INACTIVE` | `'NEW'` | `companies.relationship_status` | `[IMPLEMENTED]` (`20261213080928`) |
| 05 | `verification_request_status` | `VerificationRequestStatus` | `PENDING`, `APPROVED`, `REJECTED` | `'PENDING'` | `company_verification_requests.status` | `[IMPLEMENTED]` (`20261129121538`) |
| 06 | `job_status` | `JobStatus` | `DRAFT`, `PENDING_APPROVAL`, `PUBLISHED`, `REJECTED`, `CLOSED` | `'DRAFT'` | `jobs.status` | `[IMPLEMENTED]` (`20261217113301`) |
| 07 | `employment_type` | `EmploymentType` | `FULL_TIME`, `PART_TIME`, `INTERNSHIP`, `CONTRACT` | Không đặt | `jobs.employment_type` (`[IMPLEMENTED]`), `recruitment_results.employment_type` (`[PLANNED]`) | `[IMPLEMENTED]` (`20261217113301`) |
| 08 | `work_mode` | `WorkMode` | `ONSITE`, `REMOTE`, `HYBRID` | `NULL` (nullable) | `jobs.work_mode` | `[IMPLEMENTED]` (`20261217113301`) |
| 09 | `application_status` | *(Sprint 4)* | `APPLIED`, `REVIEWING`, `SHORTLISTED`, `INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`, `WITHDRAWN` | `'APPLIED'` | `applications.status`, `application_status_histories.old_status`, `application_status_histories.new_status` | `[PLANNED]` (DB Spec §1.5, SRS M08) |
| 10 | `recruitment_result_type` | *(Sprint 4)* | `HIRED`, `REJECTED` | Không đặt | `recruitment_results.result` | `[PLANNED]` (DB Spec §1.5, §3.22) |
| 11 | `interview_type` | *(Sprint 4)* | `ONSITE`, `ONLINE`, `PHONE` | Không đặt | `interviews.type` | `[PLANNED]` (DB Spec §1.5, §3.23) |
| 12 | `interview_status` | *(Sprint 4)* | `SCHEDULED`, `COMPLETED`, `CANCELLED`, `RESCHEDULED` | `'SCHEDULED'` | `interviews.status` | `[PLANNED]` (DB Spec §1.5, §3.23) |
| 13 | `interaction_type` | *(Sprint 5)* | `CALL`, `EMAIL`, `MEETING`, `EVENT`, `JOB_FAIR`, `OTHER` | Không đặt | `crm_interactions.type` | `[PLANNED]` (DB Spec §1.5, §3.24) |
| 14 | `interaction_visibility` | *(Sprint 5)* | `INTERNAL`, `COMPANY_SHARED` | `'INTERNAL'` | `crm_interactions.visibility` | `[PLANNED]` (DB Spec §1.5, §3.24) |
| 15 | `follow_up_status` | *(Sprint 5)* | `TODO`, `IN_PROGRESS`, `DONE`, `CANCELLED` | `'TODO'` | `follow_up_tasks.status` | `[PLANNED]` (DB Spec §1.5, §3.25) |
| 16 | `event_type` | *(Sprint 5)* | `JOB_FAIR`, `CAREER_TALK`, `WORKSHOP` | Không đặt | `events.type` | `[PLANNED]` (DB Spec §1.5, §3.27) |
| 17 | `event_status` | *(Sprint 5)* | `DRAFT`, `PUBLISHED`, `CLOSED` | `'DRAFT'` | `events.status` | `[PLANNED]` (DB Spec §1.5, §3.27) |
| 18 | `registration_status` | *(Sprint 5)* | `REGISTERED`, `CANCELLED` | `'REGISTERED'` | `event_registrations.status` | `[PLANNED]` (DB Spec §1.5, §3.28) |

---

### 4.2. Ma trận Quan hệ Thực thể Chuẩn UML (Multiplicity Matrix — Toàn bộ 47 Khóa ngoại của 29 Bảng) & Sơ đồ ERD

> **Quy ước đọc Multiplicity chuẩn UML (`Đích — Nguồn chứa FK`):**
> - Ký hiệu viết theo chiều **`Bảng đích (PK) [Bội số đích] — [Bội số nguồn] Bảng nguồn (chứa cột FK)`**:
>   - `1 — 0..*`: Mỗi bản ghi bảng nguồn bắt buộc thuộc về đúng `1` bản ghi bảng đích (`FK NOT NULL`); một bản ghi bảng đích có từ `0` đến nhiều bản ghi bảng nguồn.
>   - `0..1 — 0..*`: Cột `FK NULLABLE`; mỗi bản ghi bảng nguồn tham chiếu tối đa `1` bản ghi bảng đích; một bản ghi bảng đích có thể được tham chiếu bởi nhiều bản ghi bảng nguồn.
>   - `1 — 0..1`: Cột `FK NOT NULL` + `UNIQUE`; mỗi bản ghi bảng nguồn gắn đúng `1` bản ghi bảng đích và mỗi bản ghi bảng đích có tối đa `1` bản ghi bảng nguồn.
>   - `0..1 — 0..1`: Cột `FK NULLABLE` + `UNIQUE`; liên kết 1-1 tùy chọn ở cả hai đầu.
>   - `1 — 1` *(bất biến giao dịch ở tầng nghiệp vụ)*: Cột `FK NOT NULL` + `UNIQUE` được khởi tạo đồng thời trong cùng Atomic Transaction với thực thể cha (ví dụ `applications` — `application_cv_snapshots`).

| STT | Bảng nguồn (chứa FK) | Cột FK | Bảng đích (PK `id`) | Multiplicity UML (`Đích — Nguồn`) | `ON DELETE` | `ON UPDATE` | Ghi chú nghiệp vụ & Trạng thái |
| :-: | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| 01 | `user_roles` | `user_id` | `users` | `1 — 0..*` *(1..* khi hoạt động)* | `CASCADE` | `CASCADE` | Thành phần Composite PK `pk_user_roles` — `[IMPLEMENTED]` |
| 02 | `user_roles` | `role_id` | `roles` | `1 — 0..*` | `RESTRICT` | `CASCADE` | Cấm xóa Role đang có người dùng nắm giữ — `[IMPLEMENTED]` |
| 03 | `user_roles` | `assigned_by` | `users` | `0..1 — 0..*` | `SET NULL` | `CASCADE` | Lưu vết quản trị viên cấp quyền (`[DRIFT]`: thiếu trong DB Spec §3.4) — `[IMPLEMENTED]` |
| 04 | `role_permissions` | `role_id` | `roles` | `1 — 0..*` | `CASCADE` | `CASCADE` | Thành phần Composite PK `pk_role_permissions` — `[IMPLEMENTED]` |
| 05 | `role_permissions` | `permission_id` | `permissions` | `1 — 0..*` | `CASCADE` | `CASCADE` | Thành phần Composite PK `pk_role_permissions` — `[IMPLEMENTED]` |
| 06 | `student_masters` | `user_id` | `users` | `0..1 — 0..1` | `SET NULL` | `CASCADE` | `UNIQUE` (`uq_student_masters_user`); `NULL` khi sinh viên chưa kích hoạt SSO/đăng ký — `[IMPLEMENTED]` |
| 07 | `students` | `student_master_id` | `student_masters` | `1 — 0..1` | `RESTRICT` | `CASCADE` | `UNIQUE` (`uq_students_master`); bảo vệ hồ sơ đào tạo gốc AGU — `[IMPLEMENTED]` |
| 08 | `students` | `user_id` | `users` | `1 — 0..1` | `RESTRICT` | `CASCADE` | `UNIQUE` (`uq_students_user`); liên kết 1-1 tài khoản sinh viên — `[IMPLEMENTED]` |
| 09 | `students` | `avatar_file_id` | `files` | `0..1 — 0..1` | `SET NULL` | `CASCADE` | `UNIQUE` (`uq_students_avatar_file`); ảnh đại diện sinh viên — `[IMPLEMENTED]` |
| 10 | `student_skills` | `student_id` | `students` | `1 — 0..*` | `CASCADE` | `CASCADE` | Kỹ năng chuyên môn gắn với hồ sơ sinh viên — `[IMPLEMENTED]` |
| 11 | `student_experiences` | `student_id` | `students` | `1 — 0..*` | `CASCADE` | `CASCADE` | Kinh nghiệm thực tập / làm việc của sinh viên — `[IMPLEMENTED]` |
| 12 | `student_projects` | `student_id` | `students` | `1 — 0..*` | `CASCADE` | `CASCADE` | Dự án học thuật / thực tế của sinh viên — `[IMPLEMENTED]` |
| 13 | `files` | `owner_user_id` | `users` | `0..1 — 0..*` | `SET NULL` | `CASCADE` | Chủ sở hữu tải tệp lên MinIO — `[IMPLEMENTED]` |
| 14 | `student_cvs` | `student_id` | `students` | `1 — 0..*` | `CASCADE` | `CASCADE` | Kho CV PDF cá nhân (tối đa 1 CV `is_default = TRUE`) — `[IMPLEMENTED]` |
| 15 | `student_cvs` | `file_id` | `files` | `1 — 0..*` | `RESTRICT` | `CASCADE` | Chống xóa metadata tệp khi bản ghi CV còn tồn tại — `[IMPLEMENTED]` |
| 16 | `companies` | `logo_file_id` | `files` | `0..1 — 0..*` | `SET NULL` | `CASCADE` | Tệp ảnh logo thương hiệu doanh nghiệp — `[IMPLEMENTED]` |
| 17 | `company_contacts` | `company_id` | `companies` | `1 — 0..*` | `RESTRICT` | `CASCADE` | Danh bạ đại diện doanh nghiệp (tối đa 1 Primary active) — `[IMPLEMENTED]` |
| 18 | `company_contacts` | `user_id` | `users` | `0..1 — 0..1` | `SET NULL` | `CASCADE` | `UNIQUE` (`uq_company_contacts_user`); `NULL` cho liên hệ CRM thuần không có tài khoản — `[IMPLEMENTED]` |
| 19 | `company_verification_requests` | `company_id` | `companies` | `1 — 0..*` | `RESTRICT` | `CASCADE` | Lịch sử gửi yêu cầu thẩm định pháp nhân (tối đa 1 `PENDING`) — `[IMPLEMENTED]` |
| 20 | `company_verification_requests` | `submitted_by` | `users` | `1 — 0..*` | `RESTRICT` | `CASCADE` | Tài khoản Employer gửi yêu cầu xét duyệt — `[IMPLEMENTED]` |
| 21 | `company_verification_requests` | `reviewed_by` | `users` | `0..1 — 0..*` | `SET NULL` | `CASCADE` | Cán bộ Career Center phê duyệt / từ chối — `[IMPLEMENTED]` |
| 22 | `jobs` | `company_id` | `companies` | `1 — 0..*` | `RESTRICT` | `CASCADE` | Doanh nghiệp sở hữu tin tuyển dụng — `[IMPLEMENTED]` |
| 23 | `jobs` | `created_by` | `users` | `1 — 0..*` | `RESTRICT` | `CASCADE` | Tài khoản HR khởi tạo tin tuyển dụng — `[IMPLEMENTED]` |
| 24 | `jobs` | `reviewed_by` | `users` | `0..1 — 0..*` | `SET NULL` | `CASCADE` | Cán bộ Career Center kiểm duyệt gần nhất — `[IMPLEMENTED]` |
| 25 | `job_skills` | `job_id` | `jobs` | `1 — 0..*` | `CASCADE` | `CASCADE` | Danh sách kỹ năng yêu cầu của tin tuyển dụng — `[IMPLEMENTED]` |
| 26 | `saved_jobs` | `student_id` | `students` | `1 — 0..*` | `CASCADE` | `CASCADE` | Sinh viên đánh dấu lưu tin (`uq_saved_jobs_pair`) — `[IMPLEMENTED]` |
| 27 | `saved_jobs` | `job_id` | `jobs` | `1 — 0..*` | `CASCADE` | `CASCADE` | Tin tuyển dụng được lưu (giữ nguyên khi tin `CLOSED`/hết hạn) — `[IMPLEMENTED]` |
| 28 | `notifications` | `user_id` | `users` | `1 — 0..*` | `CASCADE` | `CASCADE` | Hộp thư thông báo nội bộ theo người nhận — `[IMPLEMENTED]` |
| 29 | `activity_logs` | `actor_user_id` | `users` | `0..1 — 0..*` | `SET NULL` | `CASCADE` | Người thực hiện hành động (`NULL` nếu cron hệ thống / ẩn danh) — `[IMPLEMENTED]` |
| 30 | `applications` | `job_id` | `jobs` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Đơn ứng tuyển vào tin (`UNIQUE(job_id, student_id)`) — `[PLANNED]` |
| 31 | `applications` | `student_id` | `students` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Hồ sơ sinh viên nộp đơn ứng tuyển — `[PLANNED]` |
| 32 | `applications` | `cv_id` | `student_cvs` | `0..1 — 0..*` | `SET NULL` | `NO ACTION` | Tham chiếu CV gốc ban đầu (nếu sinh viên xóa CV gốc thì về `NULL`, vẫn còn snapshot) — `[PLANNED]` |
| 33 | `application_cv_snapshots` | `application_id` | `applications` | `1 — 1` *(DDL `1 — 0..1`)* | `RESTRICT` | `NO ACTION` | `UNIQUE` (`uq_cv_snapshots_application`); bản đóng băng CV bất biến 1-1 — `[PLANNED]` |
| 34 | `application_cv_snapshots` | `file_id` | `files` | `0..1 — 0..*` | `SET NULL` | `NO ACTION` | Tham chiếu metadata `files` gốc ban đầu *(lưu ý `[DRIFT]` với SRS M08 §10.2)* — `[PLANNED]` |
| 35 | `application_status_histories` | `application_id` | `applications` | `1 — 0..*` *(1..* nghiệp vụ)* | `RESTRICT` | `NO ACTION` | Dòng thời gian chuyển trạng thái phễu Kanban — `[PLANNED]` |
| 36 | `application_status_histories` | `changed_by` | `users` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Tác nhân thực hiện chuyển bước trạng thái — `[PLANNED]` |
| 37 | `recruitment_results` | `application_id` | `applications` | `1 — 0..1` | `RESTRICT` | `NO ACTION` | `UNIQUE` (`uq_recruitment_results_app`); kết quả tuyển dụng chính thức — `[PLANNED]` |
| 38 | `recruitment_results` | `created_by` | `users` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Nhà tuyển dụng ghi nhận quyết định cuối cùng — `[PLANNED]` |
| 39 | `interviews` | `application_id` | `applications` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Các vòng lịch hẹn phỏng vấn của đơn ứng tuyển — `[PLANNED]` |
| 40 | `interviews` | `created_by` | `users` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Người tạo lịch hẹn phỏng vấn — `[PLANNED]` |
| 41 | `crm_interactions` | `company_id` | `companies` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Nhật ký tiếp xúc đối tác phục vụ Company 360° — `[PLANNED]` |
| 42 | `crm_interactions` | `contact_id` | `company_contacts` | `0..1 — 0..*` | `SET NULL` | `NO ACTION` | Đầu mối nhân sự doanh nghiệp tham gia trao đổi — `[PLANNED]` |
| 43 | `crm_interactions` | `staff_user_id` | `users` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Cán bộ Career Center thực hiện tương tác — `[PLANNED]` |
| 44 | `crm_interactions` | `job_id` | `jobs` | `0..1 — 0..*` | `SET NULL` | `NO ACTION` | Liên kết tùy chọn tới tin tuyển dụng liên quan — `[PLANNED]` |
| 45 | `crm_interactions` | `event_id` | `events` | `0..1 — 0..*` | `SET NULL` *(khuyến nghị bổ sung DDL)* | `NO ACTION` | Liên kết tùy chọn tới sự kiện hướng nghiệp *(xem ghi chú DDL §3.24 thiếu `ADD CONSTRAINT fk_crm_interactions_event`)* — `[PLANNED]` |
| 46 | `follow_up_tasks` | `company_id` | `companies` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Công việc nhắc hẹn chăm sóc đối tác doanh nghiệp — `[PLANNED]` |
| 47 | `follow_up_tasks` | `owner_user_id` | `users` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Cán bộ Career Center chịu trách nhiệm xử lý — `[PLANNED]` |
| 48 | `follow_up_tasks` | `interaction_id` | `crm_interactions` | `0..1 — 0..*` | `SET NULL` | `NO ACTION` | Cuộc tiếp xúc phát sinh nhiệm vụ follow-up — `[PLANNED]` |
| 49 | `events` | `created_by` | `users` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Cán bộ Career Center khởi tạo sự kiện — `[PLANNED]` |
| 50 | `event_registrations` | `event_id` | `events` | `1 — 0..*` | `RESTRICT` | `NO ACTION` | Sự kiện tiếp nhận đăng ký (kiểm soát `capacity` bằng `FOR UPDATE`) — `[PLANNED]` |
| 51 | `event_registrations` | `user_id` | `users` | `0..1 — 0..*` | `CASCADE` | `NO ACTION` | Sinh viên đăng ký sự kiện (XOR với `company_id`) — `[PLANNED]` |
| 52 | `event_registrations` | `company_id` | `companies` | `0..1 — 0..*` | `CASCADE` | `NO ACTION` | Doanh nghiệp đăng ký gian hàng sự kiện (XOR với `user_id`) — `[PLANNED]` |

*(Tổng cộng: **29 khóa ngoại `[IMPLEMENTED]`** trong `schema.prisma` + **23 khóa ngoại `[PLANNED]`** trong Sprint 4–6 = **52 liên kết khóa ngoại** trên toàn bộ 29 bảng 3NF; riêng `notifications.resource_id` và `activity_logs.resource_id` là liên kết đa hình logic nên chủ đích không đặt FK vật lý).*

---

#### Sơ đồ Mermaid `erDiagram` Tổng thể 29 Bảng Chuẩn 3NF (Tách rõ `[IMPLEMENTED]` vs `[PLANNED]`)

##### Cụm ERD A — Định danh RBAC, Hồ sơ Sinh viên, Kho Tệp & Hệ thống Nền tảng (14 bảng `[IMPLEMENTED]`)

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : "user_id (1 to 0..*)"
    USERS |o--o{ USER_ROLES : "assigned_by (0..1 to 0..*)"
    ROLES ||--o{ USER_ROLES : "role_id (1 to 0..*)"
    ROLES ||--o{ ROLE_PERMISSIONS : "role_id (1 to 0..*)"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "permission_id (1 to 0..*)"

    USERS |o--o| STUDENT_MASTERS : "user_id (0..1 to 0..1)"
    STUDENT_MASTERS ||--o| STUDENTS : "student_master_id (1 to 0..1)"
    USERS ||--o| STUDENTS : "user_id (1 to 0..1)"
    FILES |o--o| STUDENTS : "avatar_file_id (0..1 to 0..1)"

    STUDENTS ||--o{ STUDENT_SKILLS : "student_id (1 to 0..*)"
    STUDENTS ||--o{ STUDENT_EXPERIENCES : "student_id (1 to 0..*)"
    STUDENTS ||--o{ STUDENT_PROJECTS : "student_id (1 to 0..*)"
    STUDENTS ||--o{ STUDENT_CVS : "student_id (1 to 0..*)"

    USERS |o--o{ FILES : "owner_user_id (0..1 to 0..*)"
    FILES ||--o{ STUDENT_CVS : "file_id (1 to 0..*)"
    USERS ||--o{ NOTIFICATIONS : "user_id (1 to 0..*)"
    USERS |o--o{ ACTIVITY_LOGS : "actor_user_id (0..1 to 0..*)"

    USERS {
        uuid id PK
        varchar email UK
        varchar password_hash
        user_status status
        boolean must_change_password
        timestamptz last_login_at
    }
    ROLES {
        uuid id PK
        varchar code UK
        varchar name
    }
    PERMISSIONS {
        uuid id PK
        varchar code UK
        varchar module
    }
    USER_ROLES {
        uuid user_id PK,FK
        uuid role_id PK,FK
        uuid assigned_by FK
        timestamptz assigned_at
    }
    ROLE_PERMISSIONS {
        uuid role_id PK,FK
        uuid permission_id PK,FK
        timestamptz granted_at
    }
    STUDENT_MASTERS {
        uuid id PK
        varchar student_code UK
        varchar institutional_email UK
        varchar citizen_id UK
        uuid user_id UK,FK
        student_status status
    }
    STUDENTS {
        uuid id PK
        uuid student_master_id UK,FK
        uuid user_id UK,FK
        uuid avatar_file_id UK,FK
        decimal gpa
        boolean career_profile_visibility
    }
    STUDENT_SKILLS {
        uuid id PK
        uuid student_id FK
        varchar skill_name
    }
    STUDENT_EXPERIENCES {
        uuid id PK
        uuid student_id FK
        date start_date
        date end_date
    }
    STUDENT_PROJECTS {
        uuid id PK
        uuid student_id FK
        varchar project_url
    }
    FILES {
        uuid id PK
        uuid owner_user_id FK
        varchar storage_key UK
        bigint size_bytes
    }
    STUDENT_CVS {
        uuid id PK
        uuid student_id FK
        uuid file_id FK
        boolean is_default
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        varchar event_key
        boolean is_read
    }
    ACTIVITY_LOGS {
        uuid id PK
        uuid actor_user_id FK
        varchar action
        varchar resource_type
        varchar resource_id
    }
```

##### Cụm ERD B — Doanh nghiệp CRM, Tin Tuyển dụng, Phễu Ứng tuyển Kanban & Sự kiện (6 bảng `[IMPLEMENTED]` + 9 bảng `[PLANNED]`)

```mermaid
erDiagram
    FILES |o--o{ COMPANIES : "logo_file_id (0..1 to 0..*)"
    COMPANIES ||--o{ COMPANY_CONTACTS : "company_id (1 to 0..*)"
    USERS |o--o| COMPANY_CONTACTS : "user_id (0..1 to 0..1)"
    COMPANIES ||--o{ COMPANY_VERIFICATION_REQUESTS : "company_id (1 to 0..*)"
    USERS ||--o{ COMPANY_VERIFICATION_REQUESTS : "submitted_by (1 to 0..*)"
    USERS |o--o{ COMPANY_VERIFICATION_REQUESTS : "reviewed_by (0..1 to 0..*)"

    COMPANIES ||--o{ JOBS : "company_id (1 to 0..*)"
    USERS ||--o{ JOBS : "created_by (1 to 0..*)"
    USERS |o--o{ JOBS : "reviewed_by (0..1 to 0..*)"
    JOBS ||--o{ JOB_SKILLS : "job_id (1 to 0..*)"
    STUDENTS ||--o{ SAVED_JOBS : "student_id (1 to 0..*)"
    JOBS ||--o{ SAVED_JOBS : "job_id (1 to 0..*)"

    JOBS ||--o{ APPLICATIONS : "job_id [PLANNED]"
    STUDENTS ||--o{ APPLICATIONS : "student_id [PLANNED]"
    STUDENT_CVS |o--o{ APPLICATIONS : "cv_id [PLANNED]"
    APPLICATIONS ||--|| APPLICATION_CV_SNAPSHOTS : "application_id [PLANNED]"
    FILES |o--o{ APPLICATION_CV_SNAPSHOTS : "file_id [PLANNED]"
    APPLICATIONS ||--o{ APPLICATION_STATUS_HISTORIES : "application_id [PLANNED]"
    APPLICATIONS ||--o| RECRUITMENT_RESULTS : "application_id [PLANNED]"
    APPLICATIONS ||--o{ INTERVIEWS : "application_id [PLANNED]"

    COMPANIES ||--o{ CRM_INTERACTIONS : "company_id [PLANNED]"
    COMPANY_CONTACTS |o--o{ CRM_INTERACTIONS : "contact_id [PLANNED]"
    JOBS |o--o{ CRM_INTERACTIONS : "job_id [PLANNED]"
    EVENTS |o--o{ CRM_INTERACTIONS : "event_id [PLANNED]"
    COMPANIES ||--o{ FOLLOW_UP_TASKS : "company_id [PLANNED]"
    CRM_INTERACTIONS |o--o{ FOLLOW_UP_TASKS : "interaction_id [PLANNED]"
    EVENTS ||--o{ EVENT_REGISTRATIONS : "event_id [PLANNED]"
    COMPANIES |o--o{ EVENT_REGISTRATIONS : "company_id [PLANNED]"
    USERS |o--o{ EVENT_REGISTRATIONS : "user_id [PLANNED]"

    COMPANIES {
        uuid id PK
        varchar tax_code UK
        company_verification_status verification_status
        company_relationship_status relationship_status
    }
    COMPANY_CONTACTS {
        uuid id PK
        uuid company_id FK
        uuid user_id UK,FK
        boolean is_primary
        boolean is_active
    }
    COMPANY_VERIFICATION_REQUESTS {
        uuid id PK
        uuid company_id FK
        verification_request_status status
    }
    JOBS {
        uuid id PK
        uuid company_id FK
        employment_type employment_type
        work_mode work_mode
        date deadline
        job_status status
    }
    JOB_SKILLS {
        uuid id PK
        uuid job_id FK
        varchar skill_name
    }
    SAVED_JOBS {
        uuid id PK
        uuid student_id FK
        uuid job_id FK
    }
    APPLICATIONS {
        uuid id PK
        uuid job_id FK
        uuid student_id FK
        application_status status
        int version
    }
    APPLICATION_CV_SNAPSHOTS {
        uuid id PK
        uuid application_id UK,FK
        varchar storage_key UK
        char sha256_hash
    }
    APPLICATION_STATUS_HISTORIES {
        uuid id PK
        uuid application_id FK
        application_status new_status
    }
    RECRUITMENT_RESULTS {
        uuid id PK
        uuid application_id UK,FK
        recruitment_result_type result
    }
    INTERVIEWS {
        uuid id PK
        uuid application_id FK
        interview_status status
    }
    CRM_INTERACTIONS {
        uuid id PK
        uuid company_id FK
        interaction_type type
    }
    FOLLOW_UP_TASKS {
        uuid id PK
        uuid company_id FK
        follow_up_status status
    }
    EVENTS {
        uuid id PK
        event_type type
        int capacity
        event_status status
    }
    EVENT_REGISTRATIONS {
        uuid id PK
        uuid event_id FK
        registration_status status
    }
```

---

### 4.3. Data Dictionary Hoàn Chỉnh Toàn Bộ 29 Bảng (Gom Theo 10 Phân Hệ Chuẩn)

> **Nguyên tắc trích xuất:**
> - Với **20 bảng `[IMPLEMENTED]`**: 100% kiểu dữ liệu SQL, `NOT NULL`, `DEFAULT`, tên constraint `PK/FK/UQ`, chính sách `ON DELETE / ON UPDATE`, `CHECK` và `INDEX` được trích xuất **trực tiếp từ `backend/prisma/schema.prisma` và 15 tệp `migration.sql` thực tế** (không chép mù từ DB Spec ở những cột đã lệch; mọi điểm lệch đều gắn nhãn `[DRIFT]`).
> - Với **9 bảng `[PLANNED]`**: trích xuất từ `docs/DATABASE_ARCHITECTURE_SPECIFICATION.md` v1.1.0 và đối chiếu chéo với `docs/modules/SRS_Module_08_Application_v1.2.0.md` & `docs/Scope_Project_WebCRM.md` *(lưu ý: thư mục `docs/modules/` hiện có SRS chi tiết từ Module 01 đến Module 08; đặc tả dữ liệu của Modules 09, 10, 11, 13 nằm tập trung trong `DATABASE_ARCHITECTURE_SPECIFICATION.md` và `Scope_Project_WebCRM.md`)*.

---

#### PHÂN HỆ 01: XÁC THỰC VÀ PHÂN QUYỀN (AUTHENTICATION & RBAC — 5/5 BẢNG `[IMPLEMENTED]`)

##### Bảng 01/29: `users` — `[IMPLEMENTED]` (`20261024095410_init_auth_rbac_schema`)
Tài khoản xác thực trung tâm dùng chung cho cả 4 nhóm vai trò (`STUDENT`, `EMPLOYER`, `CAREER_CENTER`, `ADMIN`).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`users_pkey`) | PK B-Tree | Định danh duy nhất tài khoản người dùng. | `[IMPLEMENTED]` |
| `email` | `VARCHAR(255)` | NO | — | `UQ` (`uq_users_email`) | `uq_users_email` | Email đăng nhập hệ thống (chuẩn hóa lowercase). | `[IMPLEMENTED]` |
| `password_hash` | `VARCHAR(255)` | NO | — | — | — | Chuỗi mật khẩu băm BCrypt (hoặc placeholder SSO cho tài khoản Google OAuth2). | `[IMPLEMENTED]` |
| `status` | `user_status` | NO | `'ACTIVE'` | — | *(DB Spec §4.1 nêu `INDEX(status)` chưa tạo — `[DRIFT]`)* | Trạng thái tài khoản (`ACTIVE`, `LOCKED`, `INACTIVE`). | `[IMPLEMENTED]` |
| `must_change_password` | `BOOLEAN` | NO | `false` | — | — | Cờ bắt buộc đổi mật khẩu ở lần đăng nhập đầu (Admin cấp / Transfer Ownership). | `[IMPLEMENTED]` |
| `last_login_at` | `TIMESTAMPTZ(6)` | YES | `NULL` | — | — | Thời điểm đăng nhập thành công gần nhất (UTC). | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm khởi tạo tài khoản. | `[IMPLEMENTED]` |
| `updated_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | Prisma `@updatedAt` | Thời điểm cập nhật bản ghi gần nhất. | `[IMPLEMENTED]` |

##### Bảng 02/29: `roles` — `[IMPLEMENTED]` (`20261024095410_init_auth_rbac_schema`)
Danh mục 4 vai trò chuẩn của hệ thống RBAC (`STUDENT`, `EMPLOYER`, `CAREER_CENTER`, `ADMIN`).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`roles_pkey`) | PK B-Tree | Định danh duy nhất vai trò. | `[IMPLEMENTED]` |
| `code` | `VARCHAR(50)` | NO | — | `UQ` (`uq_roles_code`) | `uq_roles_code` | Mã định danh vai trò dùng trong `@Roles(...)`. | `[IMPLEMENTED]` |
| `name` | `VARCHAR(100)` | NO | — | — | — | Tên hiển thị tiếng Việt của vai trò. | `[IMPLEMENTED]` |
| `description` | `TEXT` | YES | `NULL` | — | — | Mô tả phạm vi trách nhiệm của vai trò. | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm tạo vai trò. | `[IMPLEMENTED]` |
| `updated_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | Prisma `@updatedAt` | Thời điểm cập nhật vai trò. | `[IMPLEMENTED]` |

##### Bảng 03/29: `permissions` — `[IMPLEMENTED]` (`20261024095410_init_auth_rbac_schema`)
Danh mục 24 quyền hạn nguyên tử bảo vệ các API endpoints qua `@RequirePermissions(...)`.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`permissions_pkey`) | PK B-Tree | Định danh duy nhất quyền hạn nguyên tử. | `[IMPLEMENTED]` |
| `code` | `VARCHAR(100)` | NO | — | `UQ` (`uq_permissions_code`) | `uq_permissions_code` | Mã quyền nguyên tử (`JOB_CREATE`, `JOB_APPROVE`, `COMPANY_CRM_MANAGE`...). | `[IMPLEMENTED]` |
| `name` | `VARCHAR(150)` | NO | — | — | — | Tên diễn giải quyền hạn. | `[IMPLEMENTED]` |
| `module` | `VARCHAR(50)` | NO | — | — | — | Mã nhóm phân hệ sở hữu quyền (`AUTH`, `STUDENT`, `JOB`, `COMPANY`, `CRM`, `APPLICATION`, `INTERVIEW`, `AUDIT`). | `[IMPLEMENTED]` |
| `description` | `TEXT` | YES | `NULL` | — | — | Mô tả chi tiết hành vi được cấp phép. | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm nạp quyền vào danh mục. | `[IMPLEMENTED]` |

##### Bảng 04/29: `user_roles` — `[IMPLEMENTED]` (`20261024095410_init_auth_rbac_schema`)
Bảng liên kết nhiều-nhiều ($N:N$) giữa `users` và `roles` sử dụng Khóa chính phức hợp.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `user_id` | `UUID` | NO | — | `PK` (`pk_user_roles`), `FK -> users(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`user_roles_user_id_fkey`) | Prefix Composite PK `(user_id, role_id)` | Tài khoản người dùng được cấp vai trò. | `[IMPLEMENTED]` |
| `role_id` | `UUID` | NO | — | `PK` (`pk_user_roles`), `FK -> roles(id)` `ON DELETE RESTRICT ON UPDATE CASCADE` (`user_roles_role_id_fkey`) | Composite PK *(chưa có `INDEX(role_id)` rời — `[DRIFT]`)* | Vai trò được gán cho tài khoản. | `[IMPLEMENTED]` |
| `assigned_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm cấp vai trò. | `[IMPLEMENTED]` |
| `assigned_by` | `UUID` | YES | `NULL` | `FK -> users(id)` `ON DELETE SET NULL ON UPDATE CASCADE` (`user_roles_assigned_by_fkey`) | — | Quản trị viên thực hiện gán vai trò (`NULL` nếu hệ thống tự gán khi đăng ký / seed). | `[IMPLEMENTED]` + `[DRIFT]` *(thiếu trong DB Spec §3.4)* |

##### Bảng 05/29: `role_permissions` — `[IMPLEMENTED]` (`20261024095410_init_auth_rbac_schema`)
Bảng ma trận phân bổ quyền nguyên tử cho từng vai trò ($N:N$).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `role_id` | `UUID` | NO | — | `PK` (`pk_role_permissions`), `FK -> roles(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`role_permissions_role_id_fkey`) | Prefix Composite PK `(role_id, permission_id)` | Vai trò nhận quyền hạn. | `[IMPLEMENTED]` |
| `permission_id` | `UUID` | NO | — | `PK` (`pk_role_permissions`), `FK -> permissions(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`role_permissions_permission_id_fkey`) | Composite PK *(chưa có `INDEX(permission_id)` rời — `[DRIFT]`)* | Quyền hạn nguyên tử cấp cho vai trò. | `[IMPLEMENTED]` |
| `granted_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm thiết lập liên kết quyền. | `[IMPLEMENTED]` |

---

#### PHÂN HỆ 02: DỮ LIỆU GỐC VÀ HỒ SƠ SINH VIÊN (STUDENT MASTER & PROFILE — 5/5 BẢNG `[IMPLEMENTED]`)

##### Bảng 06/29: `student_masters` — `[IMPLEMENTED]` (`20261108132847`, `20261223161814`)
Dữ liệu hồ sơ học vụ gốc do Trường Đại học An Giang quản lý (sinh viên không được phép chỉnh sửa).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`student_masters_pkey`) | PK B-Tree | Định danh bản ghi dữ liệu gốc sinh viên. | `[IMPLEMENTED]` |
| `student_code` | `VARCHAR(30)` | NO | — | `UQ` (`uq_student_masters_code`) | `uq_student_masters_code` | Mã số sinh viên AGU (ví dụ `DTH225678`); **ẩn tuyệt đối ở Module 03**. | `[IMPLEMENTED]` |
| `full_name` | `VARCHAR(150)` | NO | — | — | — | Họ và tên khai sinh theo sổ bộ đào tạo. | `[IMPLEMENTED]` |
| `institutional_email` | `VARCHAR(255)` | NO | — | `UQ` (`uq_student_masters_inst_email`) | `uq_student_masters_inst_email` | Email sinh viên trường cấp (`@student.agu.edu.vn`); đối soát Google SSO; **ẩn ở Module 03**. | `[IMPLEMENTED]` |
| `major` | `VARCHAR(150)` | NO | — | — | — | Ngành đào tạo chính quy. | `[IMPLEMENTED]` |
| `faculty` | `VARCHAR(150)` | YES | `NULL` | — | — | Khoa quản lý sinh viên. | `[IMPLEMENTED]` |
| `academic_year` | `INTEGER` | YES | `NULL` | — | `idx_student_masters_status_academic_year` *(thiếu SQL `chk_student_masters_academic_year` — `[DRIFT]`)* | Niên khóa / khóa tuyển sinh (ví dụ `23`, `24` hoặc `2022`). | `[IMPLEMENTED]` |
| `citizen_id` | `VARCHAR(20)` | YES | `NULL` | `UQ` (`uq_student_masters_citizen_id`) | `uq_student_masters_citizen_id` | Số CCCD/CMND đối soát định danh gốc (**PII nhạy cảm — ẩn tuyệt đối ở Module 03**). | `[IMPLEMENTED]` + `[DRIFT]` *(thiếu trong DB Spec §3.6)* |
| `date_of_birth` | `DATE` | YES | `NULL` | — | — | Ngày sinh theo hồ sơ học vụ gốc (**ẩn ở Module 03**). | `[IMPLEMENTED]` + `[DRIFT]` *(thiếu trong DB Spec §3.6)* |
| `status` | `student_status` | NO | `'ACTIVE'` | — | `idx_student_masters_status_academic_year` | Trạng thái học vụ (`ACTIVE`, `GRADUATED`, `SUSPENDED`); M03 chỉ mở cho `ACTIVE` (Quyết định 2C). | `[IMPLEMENTED]` |
| `user_id` | `UUID` | YES | `NULL` | `UQ` (`uq_student_masters_user`), `FK -> users(id)` `ON DELETE SET NULL ON UPDATE CASCADE` (`student_masters_user_id_fkey`) | `uq_student_masters_user` | Tài khoản `users` đã kích hoạt liên kết 1-1 (`NULL` nếu chưa đăng nhập lần đầu). | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm import dữ liệu gốc. | `[IMPLEMENTED]` |
| `updated_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | Prisma `@updatedAt` | Thời điểm cập nhật dữ liệu gốc. | `[IMPLEMENTED]` |

##### Bảng 07/29: `students` — `[IMPLEMENTED]` (`20261108132847`, `20261124091355`, `20261223161814`)
Hồ sơ năng lực cá nhân và cài đặt hiển thị nghề nghiệp do sinh viên tự cập nhật.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`students_pkey`) | `idx_students_visibility_updated_id_desc` | Định danh hồ sơ năng lực sinh viên (`studentId` công khai ở Module 03). | `[IMPLEMENTED]` |
| `student_master_id` | `UUID` | NO | — | `UQ` (`uq_students_master`), `FK -> student_masters(id)` `ON DELETE RESTRICT ON UPDATE CASCADE` (`students_student_master_id_fkey`) | `uq_students_master` | Liên kết cứng 1-1 tới dữ liệu học vụ gốc AGU. | `[IMPLEMENTED]` |
| `user_id` | `UUID` | NO | — | `UQ` (`uq_students_user`), `FK -> users(id)` `ON DELETE RESTRICT ON UPDATE CASCADE` (`students_user_id_fkey`) | `uq_students_user` | Liên kết cứng 1-1 tới tài khoản đăng nhập của sinh viên. | `[IMPLEMENTED]` |
| `display_name` | `VARCHAR(150)` | YES | `NULL` | — | — | Tên hiển thị tùy chọn trên hồ sơ (ưu tiên hơn `student_masters.full_name`; được quét PII masking ở M03). | `[IMPLEMENTED]` |
| `avatar_file_id` | `UUID` | YES | `NULL` | `UQ` (`uq_students_avatar_file`), `FK -> files(id)` `ON DELETE SET NULL ON UPDATE CASCADE` (`students_avatar_file_id_fkey`) | `uq_students_avatar_file` | Tham chiếu tệp ảnh đại diện trên MinIO (sinh Presigned URL TTL 3600s). | `[IMPLEMENTED]` |
| `phone` | `VARCHAR(30)` | YES | `NULL` | — | — | Số điện thoại cá nhân (**PII riêng tư — ẩn ở Module 03**). | `[IMPLEMENTED]` |
| `bio` | `TEXT` | YES | `NULL` | — | — | Giới thiệu bản thân & mục tiêu nghề nghiệp (được lọc `maskPiiInFreeText` khi xuất ở M03). | `[IMPLEMENTED]` |
| `address` | `TEXT` | YES | `NULL` | — | — | Địa chỉ liên hệ cá nhân (**PII riêng tư — ẩn ở Module 03**). | `[IMPLEMENTED]` |
| `date_of_birth` | `DATE` | YES | `NULL` | — | — | Ngày sinh cá nhân (**PII riêng tư — ẩn ở Module 03**). | `[IMPLEMENTED]` |
| `gender` | `VARCHAR(30)` | YES | `NULL` | — | — | Giới tính (**ẩn ở Module 03**). | `[IMPLEMENTED]` |
| `gpa` | `DECIMAL(3,2)` | YES | `NULL` | — | Validate DTO `0.00–4.00` *(không có SQL `CHECK`)* | Điểm trung bình tích lũy hệ 4 (**dữ liệu học tập nhạy cảm — ẩn ở Module 03**). | `[IMPLEMENTED]` + `[DRIFT]` *(thiếu trong DB Spec §3.7)* |
| `career_profile_visibility` | `BOOLEAN` | NO | `false` | — | `idx_students_visibility_updated_id_desc` | Công tắc Opt-in cho phép hiển thị hồ sơ nghề nghiệp công khai ở Module 03 (mặc định tắt `false`). | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm khởi tạo hồ sơ sinh viên. | `[IMPLEMENTED]` |
| `updated_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | `idx_students_visibility_updated_id_desc` | Thời điểm cập nhật hồ sơ gần nhất. | `[IMPLEMENTED]` |

##### Bảng 08/29: `student_skills` — `[IMPLEMENTED]` (`20261108132847`, `20261114160000`, `20261223161814`)
Danh sách kỹ năng chuyên môn gắn với hồ sơ sinh viên.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`student_skills_pkey`) | PK B-Tree | Định danh bản ghi kỹ năng sinh viên. | `[IMPLEMENTED]` |
| `student_id` | `UUID` | NO | — | `FK -> students(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`student_skills_student_id_fkey`) | `uq_student_skills_name`, `idx_student_skills_lower_btrim_skill_name` | Hồ sơ sinh viên sở hữu kỹ năng. | `[IMPLEMENTED]` |
| `skill_name` | `VARCHAR(100)` | NO | — | Expression `UQ` `(student_id, LOWER(skill_name))` (`uq_student_skills_name`) | `idx_student_skills_lower_btrim_skill_name` `(LOWER(btrim(skill_name)), student_id)` *(chưa có SQL `CHECK` chống chuỗi rỗng — `[DRIFT]` so với `job_skills`)* | Tên kỹ năng chuyên môn (quét `maskPiiInFreeText` khi trả ra M03). | `[IMPLEMENTED]` |
| `proficiency` | `VARCHAR(30)` | YES | `NULL` | — | — | Mức độ thành thạo (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`...). | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm thêm kỹ năng. | `[IMPLEMENTED]` |

##### Bảng 09/29: `student_experiences` — `[IMPLEMENTED]` (`20261108132847_init_student_profile_schema`)
Quá trình thực tập và kinh nghiệm làm việc của sinh viên.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`student_experiences_pkey`) | PK B-Tree | Định danh bản ghi kinh nghiệm. | `[IMPLEMENTED]` |
| `student_id` | `UUID` | NO | — | `FK -> students(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`student_experiences_student_id_fkey`) | `student_experiences_student_id_start_date_idx` | Hồ sơ sinh viên sở hữu kinh nghiệm. | `[IMPLEMENTED]` |
| `company_name` | `VARCHAR(150)` | NO | — | — | — | Tên đơn vị / doanh nghiệp đã làm việc (quét masking ở M03). | `[IMPLEMENTED]` |
| `position` | `VARCHAR(150)` | NO | — | — | — | Vị trí / chức danh đảm nhận (quét masking ở M03). | `[IMPLEMENTED]` |
| `start_date` | `DATE` | NO | — | — | `student_experiences_student_id_start_date_idx` (`DESC`) | Ngày bắt đầu làm việc. | `[IMPLEMENTED]` |
| `end_date` | `DATE` | YES | `NULL` | — | Validate Service `end_date >= start_date` *(thiếu SQL `chk_student_exp_dates` — `[DRIFT]`)* | Ngày kết thúc (`NULL` nếu đang làm việc). | `[IMPLEMENTED]` |
| `description` | `TEXT` | YES | `NULL` | — | — | Mô tả công việc & thành tựu (quét `maskPiiInFreeText` ở M03). | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm tạo bản ghi. | `[IMPLEMENTED]` |

##### Bảng 10/29: `student_projects` — `[IMPLEMENTED]` (`20261108132847_init_student_profile_schema`)
Danh mục đồ án, dự án học thuật và sản phẩm thực tế của sinh viên.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`student_projects_pkey`) | PK B-Tree | Định danh dự án sinh viên. | `[IMPLEMENTED]` |
| `student_id` | `UUID` | NO | — | `FK -> students(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`student_projects_student_id_fkey`) | `student_projects_student_id_idx` | Hồ sơ sinh viên sở hữu dự án. | `[IMPLEMENTED]` |
| `name` | `VARCHAR(200)` | NO | — | — | — | Tên dự án / sản phẩm (quét masking ở M03). | `[IMPLEMENTED]` |
| `description` | `TEXT` | YES | `NULL` | — | — | Mô tả bài toán và giải pháp (quét `maskPiiInFreeText` ở M03). | `[IMPLEMENTED]` |
| `role` | `VARCHAR(100)` | YES | `NULL` | — | — | Vai trò đảm nhận trong dự án (quét masking ở M03). | `[IMPLEMENTED]` |
| `technologies` | `TEXT` | YES | `NULL` | — | — | Danh sách công nghệ sử dụng (quét masking ở M03). | `[IMPLEMENTED]` |
| `project_url` | `VARCHAR(500)` | YES | `NULL` | — | — | Đường dẫn GitHub / Demo dự án *(ngoại lệ duy nhất không chạy `maskPiiInFreeText` để không làm hỏng URL có chuỗi số dài)*. | `[IMPLEMENTED]` |
| `start_date` | `DATE` | YES | `NULL` | — | — | Ngày bắt đầu dự án. | `[IMPLEMENTED]` |
| `end_date` | `DATE` | YES | `NULL` | — | Validate Service *(thiếu SQL `chk_student_proj_dates` — `[DRIFT]`)* | Ngày hoàn thành dự án. | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm tạo bản ghi. | `[IMPLEMENTED]` |

---

#### PHÂN HỆ 03: QUẢN LÝ TỆP TIN VÀ CV (FILE STORAGE & STUDENT CVS — 2/2 BẢNG `[IMPLEMENTED]`)

##### Bảng 11/29: `files` — `[IMPLEMENTED]` (`20261108132847_init_student_profile_schema`)
Bảng siêu dữ liệu (Metadata) cho mọi tệp nhị phân lưu trên MinIO Object Storage (CV PDF, Avatar, Company Logo).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`files_pkey`) | PK B-Tree | Định danh metadata tệp tin. | `[IMPLEMENTED]` |
| `owner_user_id` | `UUID` | YES | `NULL` | `FK -> users(id)` `ON DELETE SET NULL ON UPDATE CASCADE` (`files_owner_user_id_fkey`) | *(DB Spec §4.1 nêu `INDEX(owner_user_id)` chưa tạo — `[DRIFT]`)* | Tài khoản tải tệp lên hệ thống. | `[IMPLEMENTED]` |
| `original_name` | `VARCHAR(255)` | NO | — | — | — | Tên tệp gốc từ máy khách (đã sanitize). | `[IMPLEMENTED]` |
| `storage_key` | `VARCHAR(500)` | NO | — | `UQ` (`uq_files_storage_key`) | `uq_files_storage_key` | Khóa đối tượng vật lý trong bucket MinIO (`cvs/...`, `avatars/...`, `logos/...`). | `[IMPLEMENTED]` |
| `mime_type` | `VARCHAR(100)` | NO | — | — | Kiểm duyệt Magic Bytes ở Pipe | Định dạng MIME thực tế (`application/pdf`, `image/png`, `image/jpeg`, `image/webp`). | `[IMPLEMENTED]` |
| `size_bytes` | `BIGINT` | NO | — | — | Validate Pipe *(thiếu SQL `chk_files_size_positive` — `[DRIFT]`)* | Kích thước tệp tính bằng byte. | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm ghi nhận tệp trên hệ thống. | `[IMPLEMENTED]` |

##### Bảng 12/29: `student_cvs` — `[IMPLEMENTED]` (`20261108132847`, `20261114023208`)
Danh mục các bản CV PDF cá nhân của sinh viên (**ẩn hoàn toàn ở Module 03**, chỉ chia sẻ qua luồng nộp đơn Module 08).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`student_cvs_pkey`) | PK B-Tree | Định danh bản ghi CV sinh viên. | `[IMPLEMENTED]` |
| `student_id` | `UUID` | NO | — | `FK -> students(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`student_cvs_student_id_fkey`) | `student_cvs_student_id_idx`, Partial UQ `uq_student_cvs_single_default` | Hồ sơ sinh viên sở hữu CV. | `[IMPLEMENTED]` |
| `file_id` | `UUID` | NO | — | `FK -> files(id)` `ON DELETE RESTRICT ON UPDATE CASCADE` (`student_cvs_file_id_fkey`) | — | Tham chiếu metadata tệp PDF trên MinIO. | `[IMPLEMENTED]` |
| `title` | `VARCHAR(150)` | NO | — | — | — | Tiêu đề gợi nhớ cho bản CV. | `[IMPLEMENTED]` |
| `is_default` | `BOOLEAN` | NO | `false` | — | Partial UQ `uq_student_cvs_single_default` (`WHERE is_default = TRUE`) *(`[DRIFT]` tên so với `uq_student_default_cv` ở DB Spec §4.2)* | Đánh dấu tối đa 01 CV mặc định cho mỗi sinh viên. | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm tải CV lên. | `[IMPLEMENTED]` |
| `updated_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | Prisma `@updatedAt` | Thời điểm cập nhật tiêu đề / trạng thái mặc định. | `[IMPLEMENTED]` |

---

#### PHÂN HỆ 04: QUẢN TRỊ ĐỐI TÁC DOANH NGHIỆP VÀ CRM (COMPANY & CRM CORE — 3/3 BẢNG `[IMPLEMENTED]`)

##### Bảng 13/29: `companies` — `[IMPLEMENTED]` (`20261129121538`, `20261213080928`)
Hồ sơ pháp nhân doanh nghiệp, tách biệt rõ trạng thái thẩm định (`verification_status` — M04) và trạng thái quan hệ đối tác (`relationship_status` — M05).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`companies_pkey`) | PK B-Tree | Định danh duy nhất doanh nghiệp. | `[IMPLEMENTED]` |
| `name` | `VARCHAR(200)` | NO | — | — | — | Tên pháp nhân doanh nghiệp (đổi tên sau `APPROVED` kích hoạt hậu kiểm `COMPANY_PROFILE_ALERT`). | `[IMPLEMENTED]` |
| `tax_code` | `VARCHAR(50)` | YES | `NULL` | `UQ` (`uq_companies_tax_code`) | `uq_companies_tax_code` | Mã số thuế doanh nghiệp (bắt buộc khi submit xét duyệt; **khóa cứng 403 sau khi `APPROVED`**). | `[IMPLEMENTED]` |
| `email` | `VARCHAR(255)` | NO | — | — | — | Email liên hệ chính thức của doanh nghiệp. | `[IMPLEMENTED]` |
| `phone` | `VARCHAR(30)` | YES | `NULL` | — | — | Số điện thoại liên hệ của doanh nghiệp. | `[IMPLEMENTED]` |
| `website` | `VARCHAR(500)` | YES | `NULL` | — | — | Địa chỉ trang chủ doanh nghiệp. | `[IMPLEMENTED]` |
| `address` | `TEXT` | YES | `NULL` | — | — | Địa chỉ trụ sở / văn phòng giao dịch. | `[IMPLEMENTED]` |
| `industry` | `VARCHAR(100)` | YES | `NULL` | — | — | Lĩnh vực hoạt động kinh doanh. | `[IMPLEMENTED]` |
| `company_size` | `VARCHAR(50)` | YES | `NULL` | — | — | Quy mô nhân sự (ví dụ `1-50`, `51-200`, `500+`). | `[IMPLEMENTED]` |
| `description` | `TEXT` | YES | `NULL` | — | — | Mô tả giới thiệu doanh nghiệp & văn hóa. | `[IMPLEMENTED]` |
| `logo_file_id` | `UUID` | YES | `NULL` | `FK -> files(id)` `ON DELETE SET NULL ON UPDATE CASCADE` (`companies_logo_file_id_fkey`) | — | Tệp ảnh logo trên MinIO (trả Presigned URL qua `resolveLogoUrl`, fail-open về `null`). | `[IMPLEMENTED]` |
| `verification_status` | `company_verification_status` | NO | `'PENDING'` | — | `companies_verification_status_idx` | Trạng thái thẩm định pháp nhân (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`). | `[IMPLEMENTED]` |
| `relationship_status` | `company_relationship_status` | NO | `'NEW'` | — | `companies_relationship_status_idx` | Phân hạng đối tác CRM nội bộ của Career Center (`NEW`, `POTENTIAL`, `ACTIVE`, `PARTNER`, `INACTIVE`); **ẩn khỏi API công khai M07**. | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm đăng ký hồ sơ doanh nghiệp. | `[IMPLEMENTED]` |
| `updated_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | Prisma `@updatedAt` | Thời điểm cập nhật hồ sơ gần nhất. | `[IMPLEMENTED]` |

##### Bảng 14/29: `company_contacts` — `[IMPLEMENTED]` (`20261129121538_add_company_and_verification_schema`)
Danh bạ người đại diện và đầu mối nhân sự CRM của doanh nghiệp (kiểm soát quyền sở hữu tài khoản Employer qua `user_id` & `is_active`).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`company_contacts_pkey`) | PK B-Tree | Định danh người liên hệ doanh nghiệp. | `[IMPLEMENTED]` |
| `company_id` | `UUID` | NO | — | `FK -> companies(id)` `ON DELETE RESTRICT ON UPDATE CASCADE` (`company_contacts_company_id_fkey`) | `company_contacts_company_id_idx`, Partial UQ `uq_company_contacts_primary_active` | Doanh nghiệp chủ quản. | `[IMPLEMENTED]` |
| `user_id` | `UUID` | YES | `NULL` | `UQ` (`uq_company_contacts_user`), `FK -> users(id)` `ON DELETE SET NULL ON UPDATE CASCADE` (`company_contacts_user_id_fkey`) | `uq_company_contacts_user` | Tài khoản đăng nhập Employer liên kết 1-1 (`NULL` nếu là liên hệ danh bạ CRM thuần túy). | `[IMPLEMENTED]` |
| `full_name` | `VARCHAR(150)` | NO | — | — | — | Họ và tên người liên hệ. | `[IMPLEMENTED]` |
| `email` | `VARCHAR(255)` | NO | — | — | — | Email công việc của người liên hệ. | `[IMPLEMENTED]` |
| `phone` | `VARCHAR(30)` | YES | `NULL` | — | — | Số điện thoại làm việc. | `[IMPLEMENTED]` |
| `position` | `VARCHAR(100)` | YES | `NULL` | — | — | Chức danh / vị trí công tác (HR Manager, Recruiter...). | `[IMPLEMENTED]` |
| `is_primary` | `BOOLEAN` | NO | `false` | — | Partial UQ `uq_company_contacts_primary_active` (`WHERE is_primary = TRUE AND is_active = TRUE`) | Đánh dấu đầu mối đại diện chính (tối đa 01 Primary đang hoạt động mỗi công ty). | `[IMPLEMENTED]` |
| `is_active` | `BOOLEAN` | NO | `true` | — | Partial UQ `uq_company_contacts_primary_active` | Cờ hoạt động; dùng soft-deactivate (`false`) để bảo toàn lịch sử CRM khi nhân sự nghỉ việc / chuyển quyền sở hữu. | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | — | Thời điểm thêm liên hệ. | `[IMPLEMENTED]` |
| `updated_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | Prisma `@updatedAt` | Thời điểm cập nhật liên hệ. | `[IMPLEMENTED]` |

##### Bảng 15/29: `company_verification_requests` — `[IMPLEMENTED]` (`20261129121538`, `20261212153000`)
Lịch sử các đợt gửi/gửi lại yêu cầu xét duyệt hồ sơ pháp nhân doanh nghiệp tới Career Center.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`company_verification_requests_pkey`) | PK B-Tree | Định danh lượt yêu cầu thẩm định. | `[IMPLEMENTED]` |
| `company_id` | `UUID` | NO | — | `FK -> companies(id)` `ON DELETE RESTRICT ON UPDATE CASCADE` (`company_verification_requests_company_id_fkey`) | `company_verification_requests_company_id_idx`, Partial UQ `uq_company_pending_verification` | Doanh nghiệp gửi yêu cầu xét duyệt. | `[IMPLEMENTED]` |
| `submitted_by` | `UUID` | NO | — | `FK -> users(id)` `ON DELETE RESTRICT ON UPDATE CASCADE` (`company_verification_requests_submitted_by_fkey`) | — | Tài khoản Employer gửi hồ sơ. | `[IMPLEMENTED]` |
| `status` | `verification_request_status` | NO | `'PENDING'` | — | `company_verification_requests_status_created_at_idx`, Partial UQ `uq_company_pending_verification` (`WHERE status = 'PENDING'`), `chk_cvr_rejected_reason` | Trạng thái xử lý yêu cầu (`PENDING`, `APPROVED`, `REJECTED`). | `[IMPLEMENTED]` |
| `reason` | `TEXT` | YES | `NULL` | — | `CHECK chk_cvr_rejected_reason` (`status <> 'REJECTED' OR (reason IS NOT NULL AND length(trim(reason)) > 0)`) | Lý do từ chối thẩm định (bắt buộc không rỗng khi `REJECTED`). | `[IMPLEMENTED]` |
| `reviewed_by` | `UUID` | YES | `NULL` | `FK -> users(id)` `ON DELETE SET NULL ON UPDATE CASCADE` (`company_verification_requests_reviewed_by_fkey`) | — | Cán bộ Career Center thực hiện phê duyệt / từ chối. | `[IMPLEMENTED]` |
| `reviewed_at` | `TIMESTAMPTZ(6)` | YES | `NULL` | — | — | Thời điểm ra quyết định xét duyệt. | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | `company_verification_requests_status_created_at_idx` (`DESC`) | Thời điểm gửi yêu cầu xét duyệt. | `[IMPLEMENTED]` |

---

#### PHÂN HỆ 05: TIN TUYỂN DỤNG VÀ KHÁM PHÁ VIỆC LÀM (JOBS & DISCOVERY — 3/3 BẢNG `[IMPLEMENTED]`)

##### Bảng 16/29: `jobs` — `[IMPLEMENTED]` (`20261217113301_add_jobs_module_06`)
Thực thể tin tuyển dụng trung tâm quản lý vòng đời 5 trạng thái (`DRAFT`, `PENDING_APPROVAL`, `PUBLISHED`, `REJECTED`, `CLOSED`).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`jobs_pkey`) | `idx_jobs_created_id_desc`, `idx_jobs_published_recent` | Định danh duy nhất tin tuyển dụng. | `[IMPLEMENTED]` |
| `company_id` | `UUID` | NO | — | `FK -> companies(id)` `ON DELETE RESTRICT ON UPDATE CASCADE` (`jobs_company_id_fkey`) | `idx_jobs_company_id` | Doanh nghiệp đăng tuyển (tự suy từ `company_contacts` của người tạo). | `[IMPLEMENTED]` |
| `created_by` | `UUID` | NO | — | `FK -> users(id)` `ON DELETE RESTRICT ON UPDATE CASCADE` (`jobs_created_by_fkey`) | — | Tài khoản Employer khởi tạo tin (**ẩn ở API công khai M07**). | `[IMPLEMENTED]` |
| `title` | `VARCHAR(200)` | NO | — | — | Tìm kiếm `unaccent` ở M07 | Tiêu đề vị trí tuyển dụng (bắt buộc ngay từ `DRAFT`). | `[IMPLEMENTED]` |
| `description` | `TEXT` | NO | — | — | Tìm kiếm `unaccent` ở M07 | Mô tả công việc, yêu cầu & quyền lợi (trường duy nhất được sửa khi `PUBLISHED` còn hạn). | `[IMPLEMENTED]` |
| `location` | `VARCHAR(255)` | YES | `NULL` | — | Lọc `unaccent` ở M07 | Địa điểm làm việc. | `[IMPLEMENTED]` |
| `employment_type` | `employment_type` | NO | — | — | — | Loại hình lao động (`FULL_TIME`, `PART_TIME`, `INTERNSHIP`, `CONTRACT`). | `[IMPLEMENTED]` |
| `work_mode` | `work_mode` | YES | `NULL` | — | — | Hình thức làm việc (`ONSITE`, `REMOTE`, `HYBRID`; chủ đích không đặt default). | `[IMPLEMENTED]` |
| `salary_min` | `DECIMAL(15,2)` | YES | `NULL` | — | `CHECK chk_jobs_salary_non_negative`, `CHECK chk_jobs_salary_range` | Mức lương tối thiểu VNĐ (`>= 0`; `NULL` cả min/max biểu diễn lương "Thỏa thuận"). | `[IMPLEMENTED]` |
| `salary_max` | `DECIMAL(15,2)` | YES | `NULL` | — | `CHECK chk_jobs_salary_non_negative`, `CHECK chk_jobs_salary_range` (`salary_max >= salary_min`) | Mức lương tối đa VNĐ. | `[IMPLEMENTED]` |
| `deadline` | `DATE` | YES | `NULL` | — | `idx_jobs_status_deadline` | Hạn nộp hồ sơ; hiệu lực tới hết `23:59:59` UTC+7 (`Asia/Ho_Chi_Minh`) của ngày `deadline`. | `[IMPLEMENTED]` |
| `status` | `job_status` | NO | `'DRAFT'` | — | `idx_jobs_status_deadline`, Partial Index `idx_jobs_published_recent` (`WHERE status = 'PUBLISHED'`), `chk_jobs_rejection_reason_required` | Trạng thái vòng đời 5 bước (tuyệt đối không có trạng thái `APPROVED` trung gian). | `[IMPLEMENTED]` |
| `rejection_reason` | `TEXT` | YES | `NULL` | — | `CHECK chk_jobs_rejection_reason_required` (`status <> 'REJECTED' OR (rejection_reason IS NOT NULL AND btrim(rejection_reason) <> '')`) | Lý do từ chối duyệt tin; xóa về `NULL` khi `approve` (**ẩn ở M07 & `getCompanyJobSummary`**). | `[IMPLEMENTED]` |
| `reviewed_by` | `UUID` | YES | `NULL` | `FK -> users(id)` `ON DELETE SET NULL ON UPDATE CASCADE` (`jobs_reviewed_by_fkey`) | — | Cán bộ Career Center duyệt/từ chối gần nhất (**ẩn ở M07 & `getCompanyJobSummary`**). | `[IMPLEMENTED]` |
| `reviewed_at` | `TIMESTAMPTZ(6)` | YES | `NULL` | — | — | Thời điểm duyệt/từ chối gần nhất (**ẩn ở M07 & `getCompanyJobSummary`**). | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | `idx_jobs_created_id_desc`, `idx_jobs_published_recent` | Thời điểm tạo tin tuyển dụng. | `[IMPLEMENTED]` |
| `updated_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | Prisma `@updatedAt` | Thời điểm cập nhật tin gần nhất (dùng sắp xếp mặc định hàng đợi Career Center). | `[IMPLEMENTED]` |

##### Bảng 17/29: `job_skills` — `[IMPLEMENTED]` (`20261217113301_add_jobs_module_06`)
Danh mục kỹ năng yêu cầu của từng tin tuyển dụng.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`job_skills_pkey`) | PK B-Tree | Định danh bản ghi kỹ năng yêu cầu. | `[IMPLEMENTED]` |
| `job_id` | `UUID` | NO | — | `FK -> jobs(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`job_skills_job_id_fkey`) | Expression UQ `uq_job_skills_name` | Tin tuyển dụng sở hữu kỹ năng. | `[IMPLEMENTED]` |
| `skill_name` | `VARCHAR(100)` | NO | — | Expression `UQ` `(job_id, LOWER(btrim(skill_name)))` (`uq_job_skills_name`) | `CHECK chk_job_skills_name_not_blank` (`btrim(skill_name) <> ''`), Expression Index `idx_job_skills_lower_skill_name` `(LOWER(btrim(skill_name)))` | Tên kỹ năng chuyên môn yêu cầu (phục vụ lọc OR ở Module 07). | `[IMPLEMENTED]` |
| `required_level` | `VARCHAR(30)` | YES | `NULL` | — | — | Cấp độ yêu cầu tùy chọn (`Basic`, `Intermediate`, `Advanced`...). | `[IMPLEMENTED]` |

##### Bảng 18/29: `saved_jobs` — `[IMPLEMENTED]` (`20261222163857_add_saved_jobs`)
Danh sách việc làm đã lưu (Bookmark — tính năng P1 của Module 07) thuộc từng sinh viên.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`saved_jobs_pkey`) | `idx_saved_jobs_student_created_id_desc` | Định danh bản ghi bookmark. | `[IMPLEMENTED]` |
| `student_id` | `UUID` | NO | — | `FK -> students(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`saved_jobs_student_id_fkey`), `UQ(student_id, job_id)` (`uq_saved_jobs_pair`) | `uq_saved_jobs_pair`, `idx_saved_jobs_student_created_id_desc` | Hồ sơ sinh viên đánh dấu lưu tin. | `[IMPLEMENTED]` |
| `job_id` | `UUID` | NO | — | `FK -> jobs(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`saved_jobs_job_id_fkey`), `UQ(student_id, job_id)` (`uq_saved_jobs_pair`) | `uq_saved_jobs_pair`, `idx_saved_jobs_job_id` | Tin tuyển dụng được lưu (vẫn bảo lưu trong danh sách khi tin `CLOSED`/hết hạn kèm `availabilityStatus`). | `[IMPLEMENTED]` |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | `idx_saved_jobs_student_created_id_desc` (`DESC`) | Thời điểm sinh viên lưu tin. | `[IMPLEMENTED]` |

---

#### PHÂN HỆ 06: QUẢN LÝ ỨNG TUYỂN VÀ PHỄU KANBAN (APPLICATION & PIPELINE — 4/4 BẢNG `[PLANNED]` CHO SPRINT 4)

##### Bảng 19/29: `applications` — `[PLANNED]` (DB Spec §3.19 & `SRS_Module_08_Application_v1.2.0.md` §10.1)
Đơn ứng tuyển của sinh viên vào tin tuyển dụng — Single Source of Truth cho phễu Kanban (Module 08 & Module 09).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` | PK B-Tree | Định danh duy nhất đơn ứng tuyển. | `[PLANNED]` |
| `job_id` | `UUID` | NO | — | `FK -> jobs(id)` `ON DELETE RESTRICT` (`fk_applications_job`), `UQ(job_id, student_id)` (`uq_applications_job_student`) | `uq_applications_job_student`, `INDEX(job_id, status)` | Tin tuyển dụng nhận hồ sơ (chặn nộp trùng kể cả sau khi rút đơn `WITHDRAWN` theo `BR-APP-06`). | `[PLANNED]` |
| `student_id` | `UUID` | NO | — | `FK -> students(id)` `ON DELETE RESTRICT` (`fk_applications_student`), `UQ(job_id, student_id)` (`uq_applications_job_student`) | `uq_applications_job_student`, `INDEX(student_id, status)` | Hồ sơ sinh viên ứng tuyển. | `[PLANNED]` |
| `cv_id` | `UUID` | YES | `NULL` | `FK -> student_cvs(id)` `ON DELETE SET NULL` (`fk_applications_cv`) | — | Tham chiếu CV nguồn ban đầu (chuyển về `NULL` nếu sinh viên xóa CV gốc trong kho cá nhân). | `[PLANNED]` |
| `status` | `application_status` | NO | `'APPLIED'` | — | `INDEX(job_id, status)`, `INDEX(student_id, status)`, `chk_applications_withdrawn_timestamp` | Trạng thái hiện tại trong phễu 8 bước (`APPLIED`, `REVIEWING`, `SHORTLISTED`, `INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`, `WITHDRAWN`). | `[PLANNED]` |
| `version` | `INTEGER` | NO | `1` | — | `CHECK chk_applications_version_positive` (`version >= 1`) | Bộ đếm Khóa lạc quan (Optimistic Concurrency Control) chống ghi đè khi nhiều HR kéo thả Kanban đồng thời. | `[PLANNED]` |
| `applied_at` | `TIMESTAMPTZ` | NO | `now()` | — | `INDEX(applied_at DESC)` | Thời điểm nộp hồ sơ chính thức. | `[PLANNED]` |
| `withdrawn_at` | `TIMESTAMPTZ` | YES | `NULL` | — | `CHECK chk_applications_withdrawn_timestamp` (`(status = 'WITHDRAWN' AND withdrawn_at IS NOT NULL) OR (status <> 'WITHDRAWN' AND withdrawn_at IS NULL)`) | Thời điểm sinh viên chủ động rút đơn (chỉ cho phép ở `APPLIED`/`REVIEWING` theo SRS M08). | `[PLANNED]` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm tạo bản ghi. | `[PLANNED]` |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm cập nhật trạng thái gần nhất. | `[PLANNED]` |

##### Bảng 20/29: `application_cv_snapshots` — `[PLANNED]` (DB Spec §3.20; lưu ý đối chiếu `SRS_Module_08` §10.2)
Bản sao lưu đóng băng bất biến (Immutable CV Snapshot + SHA-256) của tệp PDF CV tại đúng thời điểm nộp đơn.

> **Cảnh báo tinh chỉnh trước Sprint 4 (`[DRIFT]` giữa 2 tài liệu đặc tả):** Tên cột chuẩn dưới đây trích theo `DATABASE_ARCHITECTURE_SPECIFICATION.md` §3.20 (`file_id -> files.id`, `file_name`, `sha256_hash CHAR(64)`, `snapshot_at`); trong khi `SRS_Module_08_Application_v1.2.0.md` §10.2 đang viết là `original_cv_id -> student_cvs.id`, `original_filename`, `checksum_sha256 VARCHAR(64)`, `created_at`. Cần chốt theo DB Spec §3.20 (vì `applications.cv_id` đã giữ liên kết tới `student_cvs.id`, còn `file_id` giữ liên kết tới `files.id`).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` | PK B-Tree | Định danh bản ghi CV Snapshot. | `[PLANNED]` |
| `application_id` | `UUID` | NO | — | `UQ` (`uq_cv_snapshots_application`), `FK -> applications(id)` `ON DELETE RESTRICT` (`fk_cv_snapshots_app`) | `uq_cv_snapshots_application` | Liên kết 1-1 bất biến với đơn ứng tuyển. | `[PLANNED]` |
| `file_id` | `UUID` | YES | `NULL` | `FK -> files(id)` `ON DELETE SET NULL` (`fk_cv_snapshots_file`) | — | Tham chiếu metadata tệp gốc ban đầu *(SRS M08 §10.2 ghi `original_cv_id` — cần đồng bộ)*. | `[PLANNED]` + `[DRIFT]` |
| `file_name` | `VARCHAR(255)` | NO | — | — | — | Tên tệp hiển thị tại thời điểm nộp *(SRS M08 §10.2 ghi `original_filename`)*. | `[PLANNED]` + `[DRIFT]` |
| `file_size` | `BIGINT` | NO | — | — | `CHECK chk_cv_snapshots_size` (`file_size > 0`) | Kích thước tệp PDF đóng băng (bytes). | `[PLANNED]` |
| `mime_type` | `VARCHAR(100)` | NO | — | — | — | Định dạng MIME (`application/pdf`). | `[PLANNED]` |
| `storage_key` | `VARCHAR(500)` | NO | — | `UQ` (`uq_cv_snapshots_storage_key`) | `uq_cv_snapshots_storage_key` | Khóa đối tượng vật lý độc lập trên MinIO (`snapshots/apps/{appId}.pdf`), tách rời hoàn toàn khỏi file CV cá nhân. | `[PLANNED]` |
| `sha256_hash` | `CHAR(64)` | NO | — | — | — | Mã băm SHA-256 kiểm chứng toàn vẹn tệp PDF đã nộp *(SRS M08 §10.2 ghi `checksum_sha256`)*. | `[PLANNED]` + `[DRIFT]` |
| `snapshot_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm đóng băng CV Snapshot *(SRS M08 §10.2 ghi `created_at`)*. | `[PLANNED]` + `[DRIFT]` |

##### Bảng 21/29: `application_status_histories` — `[PLANNED]` (DB Spec §3.21 & `SRS_Module_08` §10.3)
Nhật ký dòng thời gian (Append-only Timeline) ghi lại mọi bước chuyển trạng thái của đơn ứng tuyển (Modules 08 & 09).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` | PK B-Tree | Định danh bản ghi lịch sử chuyển trạng thái. | `[PLANNED]` |
| `application_id` | `UUID` | NO | — | `FK -> applications(id)` `ON DELETE RESTRICT` (`fk_app_histories_app`) | `INDEX(application_id, changed_at DESC)` | Đơn ứng tuyển phát sinh biến động trạng thái. | `[PLANNED]` |
| `old_status` | `application_status` | YES | `NULL` | — | — | Trạng thái trước khi chuyển (`NULL` ở dòng khởi tạo đầu tiên khi nộp đơn `APPLIED`). | `[PLANNED]` |
| `new_status` | `application_status` | NO | — | — | — | Trạng thái đích sau khi chuyển. | `[PLANNED]` |
| `changed_by` | `UUID` | NO | — | `FK -> users(id)` `ON DELETE RESTRICT` (`fk_app_histories_actor`) | — | Người dùng thực hiện thao tác (Sinh viên nộp/rút đơn hoặc Employer kéo Kanban). | `[PLANNED]` |
| `note` | `TEXT` | YES | `NULL` | — | — | Ghi chú nghiệp vụ kèm theo lần chuyển trạng thái. | `[PLANNED]` |
| `changed_at` | `TIMESTAMPTZ` | NO | `now()` | — | `INDEX(application_id, changed_at DESC)` | Thời điểm chuyển trạng thái. | `[PLANNED]` |

##### Bảng 22/29: `recruitment_results` — `[PLANNED]` (DB Spec §3.22 — Module 09)
Bản ghi chốt kết quả tuyển dụng chính thức cuối cùng (`HIRED` / `REJECTED`) phục vụ thống kê tỷ lệ có việc làm và Company 360°.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` | PK B-Tree | Định danh bản ghi kết quả tuyển dụng. | `[PLANNED]` |
| `application_id` | `UUID` | NO | — | `UQ` (`uq_recruitment_results_app`), `FK -> applications(id)` `ON DELETE RESTRICT` (`fk_recruitment_results_app`) | `uq_recruitment_results_app` | Liên kết tối đa 1-1 với đơn ứng tuyển. | `[PLANNED]` |
| `result` | `recruitment_result_type` | NO | — | — | — | Kết quả chốt cuối cùng (`HIRED`, `REJECTED`). | `[PLANNED]` |
| `position` | `VARCHAR(150)` | YES | `NULL` | — | — | Chức danh tiếp nhận chính thức (khi `HIRED`). | `[PLANNED]` |
| `employment_type` | `employment_type` | YES | `NULL` | — | — | Loại hình hợp đồng tiếp nhận chính thức. | `[PLANNED]` |
| `start_date` | `DATE` | YES | `NULL` | — | — | Ngày dự kiến nhận việc (Onboarding date). | `[PLANNED]` |
| `note` | `TEXT` | YES | `NULL` | — | — | Nhận xét tổng kết của nhà tuyển dụng. | `[PLANNED]` |
| `created_by` | `UUID` | NO | — | `FK -> users(id)` `ON DELETE RESTRICT` (`fk_recruitment_results_actor`) | — | Tài khoản Employer ghi nhận kết quả. | `[PLANNED]` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm chốt kết quả tuyển dụng. | `[PLANNED]` |

---

#### PHÂN HỆ 07: QUẢN LÝ PHỎNG VẤN (INTERVIEW MANAGEMENT — 1/1 BẢNG `[PLANNED]` CHO SPRINT 4)

##### Bảng 23/29: `interviews` — `[PLANNED]` (DB Spec §3.23 — Module 10)
Lịch phỏng vấn cơ bản gắn trực tiếp với từng đơn ứng tuyển.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` | PK B-Tree | Định danh buổi phỏng vấn. | `[PLANNED]` |
| `application_id` | `UUID` | NO | — | `FK -> applications(id)` `ON DELETE RESTRICT` (`fk_interviews_app`) | `INDEX(application_id)` | Đơn ứng tuyển được mời phỏng vấn. | `[PLANNED]` |
| `scheduled_date` | `DATE` | NO | — | — | `INDEX(scheduled_date, status)` | Ngày hẹn phỏng vấn. | `[PLANNED]` |
| `start_time` | `TIME` | NO | — | — | `CHECK chk_interviews_time` | Giờ bắt đầu phỏng vấn. | `[PLANNED]` |
| `end_time` | `TIME` | NO | — | — | `CHECK chk_interviews_time` (`end_time > start_time`) | Giờ kết thúc phỏng vấn. | `[PLANNED]` |
| `type` | `interview_type` | NO | — | — | — | Hình thức phỏng vấn (`ONSITE`, `ONLINE`, `PHONE`). | `[PLANNED]` |
| `location` | `VARCHAR(255)` | YES | `NULL` | — | — | Địa điểm phỏng vấn trực tiếp. | `[PLANNED]` |
| `meeting_url` | `VARCHAR(500)` | YES | `NULL` | — | — | Đường dẫn phòng họp trực tuyến (Google Meet / MS Teams / Zoom). | `[PLANNED]` |
| `interviewer` | `VARCHAR(150)` | YES | `NULL` | — | — | Người / hội đồng phỏng vấn. | `[PLANNED]` |
| `note` | `TEXT` | YES | `NULL` | — | — | Dặn dò ứng viên hoặc ghi chú phỏng vấn. | `[PLANNED]` |
| `result` | `VARCHAR(100)` | YES | `NULL` | — | — | Đánh giá sơ bộ sau buổi phỏng vấn. | `[PLANNED]` |
| `status` | `interview_status` | NO | `'SCHEDULED'` | — | `INDEX(scheduled_date, status)` | Trạng thái lịch hẹn (`SCHEDULED`, `COMPLETED`, `CANCELLED`, `RESCHEDULED`). | `[PLANNED]` |
| `created_by` | `UUID` | NO | — | `FK -> users(id)` `ON DELETE RESTRICT` (`fk_interviews_creator`) | — | Tài khoản Employer tạo lịch phỏng vấn. | `[PLANNED]` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm tạo lịch hẹn. | `[PLANNED]` |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm cập nhật lịch hẹn gần nhất. | `[PLANNED]` |

---

#### PHÂN HỆ 08: QUẢN TRỊ TƯƠNG TÁC VÀ NHẮC VIỆC CRM (INTERACTIONS & FOLLOW-UPS — 2/2 BẢNG `[PLANNED]` CHO SPRINT 5)

##### Bảng 24/29: `crm_interactions` — `[PLANNED]` (DB Spec §3.24 — Module 11)
Nhật ký tương tác đa kênh giữa Career Center AGU và đối tác doanh nghiệp (cung cấp dữ liệu thật cho khối `crmEngagement` của màn hình Company 360°).

> **Lưu ý tinh chỉnh cho Sprint 5:** Bảng mô tả cột trong DB Spec §3.24 có nêu `event_id` là FK tham chiếu `events(id)`, nhưng khối lệnh SQL mẫu ngay phía trên mới khai báo 4 `CONSTRAINT fk_crm_interactions_*` (chưa viết dòng `CONSTRAINT fk_crm_interactions_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL`). Khi tạo Prisma model ở Sprint 5 cần khai báo đầy đủ cả 5 relation FKs.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` | PK B-Tree | Định danh nhật ký tương tác CRM. | `[PLANNED]` |
| `company_id` | `UUID` | NO | — | `FK -> companies(id)` `ON DELETE RESTRICT` (`fk_crm_interactions_company`) | `INDEX(company_id, interaction_date DESC)` | Doanh nghiệp đối tác được tiếp xúc. | `[PLANNED]` |
| `contact_id` | `UUID` | YES | `NULL` | `FK -> company_contacts(id)` `ON DELETE SET NULL` (`fk_crm_interactions_contact`) | — | Đầu mối nhân sự phía doanh nghiệp tham gia trao đổi. | `[PLANNED]` |
| `staff_user_id` | `UUID` | NO | — | `FK -> users(id)` `ON DELETE RESTRICT` (`fk_crm_interactions_staff`) | `INDEX(staff_user_id)` | Cán bộ Career Center thực hiện tương tác. | `[PLANNED]` |
| `job_id` | `UUID` | YES | `NULL` | `FK -> jobs(id)` `ON DELETE SET NULL` (`fk_crm_interactions_job`) | — | Tin tuyển dụng liên quan (nếu có). | `[PLANNED]` |
| `event_id` | `UUID` | YES | `NULL` | `FK -> events(id)` `ON DELETE SET NULL` *(bổ sung constraint khi migrate Sprint 5)* | — | Sự kiện hướng nghiệp / Job Fair liên quan (nếu có). | `[PLANNED]` |
| `type` | `interaction_type` | NO | — | — | — | Kênh tương tác (`CALL`, `EMAIL`, `MEETING`, `EVENT`, `JOB_FAIR`, `OTHER`). | `[PLANNED]` |
| `subject` | `VARCHAR(200)` | NO | — | — | — | Chủ đề tóm tắt buổi làm việc / liên hệ. | `[PLANNED]` |
| `interaction_date` | `TIMESTAMPTZ` | NO | `now()` | — | `INDEX(company_id, interaction_date DESC)` | Thời điểm diễn ra tương tác thực tế. | `[PLANNED]` |
| `note` | `TEXT` | YES | `NULL` | — | — | Biên bản / ghi chú chi tiết nội dung trao đổi. | `[PLANNED]` |
| `visibility` | `interaction_visibility` | NO | `'INTERNAL'` | — | — | Phạm vi hiển thị (`INTERNAL` nội bộ trường hoặc `COMPANY_SHARED`). | `[PLANNED]` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm tạo nhật ký. | `[PLANNED]` |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm chỉnh sửa nhật ký gần nhất. | `[PLANNED]` |

##### Bảng 25/29: `follow_up_tasks` — `[PLANNED]` (DB Spec §3.25 — Module 11)
Nhiệm vụ nhắc việc và kế hoạch chăm sóc lại đối tác doanh nghiệp của cán bộ Career Center.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` | PK B-Tree | Định danh công việc follow-up. | `[PLANNED]` |
| `company_id` | `UUID` | NO | — | `FK -> companies(id)` `ON DELETE RESTRICT` (`fk_follow_up_company`) | `INDEX(company_id, due_date)` | Doanh nghiệp cần chăm sóc / tái liên hệ. | `[PLANNED]` |
| `owner_user_id` | `UUID` | NO | — | `FK -> users(id)` `ON DELETE RESTRICT` (`fk_follow_up_owner`) | `INDEX(owner_user_id, status, due_date)` | Cán bộ Career Center phụ trách thực hiện. | `[PLANNED]` |
| `interaction_id` | `UUID` | YES | `NULL` | `FK -> crm_interactions(id)` `ON DELETE SET NULL` (`fk_follow_up_interaction`) | — | Nhật ký tương tác gốc làm phát sinh đầu việc. | `[PLANNED]` |
| `title` | `VARCHAR(200)` | NO | — | — | — | Tiêu đề nhiệm vụ chăm sóc đối tác. | `[PLANNED]` |
| `description` | `TEXT` | YES | `NULL` | — | — | Nội dung hướng dẫn chi tiết công việc cần làm. | `[PLANNED]` |
| `due_date` | `DATE` | NO | — | — | `INDEX(company_id, due_date)`, `INDEX(owner_user_id, status, due_date)` | Hạn hoàn thành công việc (dùng dẫn xuất cờ quá hạn `OVERDUE`). | `[PLANNED]` |
| `status` | `follow_up_status` | NO | `'TODO'` | — | `INDEX(owner_user_id, status, due_date)`, `chk_follow_up_completed_timestamp` | Tiến độ nhiệm vụ (`TODO`, `IN_PROGRESS`, `DONE`, `CANCELLED`). | `[PLANNED]` |
| `completed_at` | `TIMESTAMPTZ` | YES | `NULL` | — | `CHECK chk_follow_up_completed_timestamp` (`(status = 'DONE' AND completed_at IS NOT NULL) OR (status <> 'DONE' AND completed_at IS NULL)`) | Thời điểm hoàn tất nhiệm vụ. | `[PLANNED]` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm tạo đầu việc. | `[PLANNED]` |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm cập nhật đầu việc gần nhất. | `[PLANNED]` |

---

#### PHÂN HỆ 09: THÔNG BÁO VÀ SỰ KIỆN NGHỀ NGHIỆP (NOTIFICATIONS & EVENTS — 1 BẢNG `[IMPLEMENTED]` + 2 BẢNG `[PLANNED]`)

##### Bảng 26/29: `notifications` — `[IMPLEMENTED]` (`20261201132140_add_notifications_table`)
Hộp thư thông báo nội bộ (In-app Notifications — Module 12) có cơ chế chống gửi trùng bằng khóa lũy đẳng `event_key`.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`notifications_pkey`) | PK B-Tree | Định danh thông báo nội bộ. | `[IMPLEMENTED]` |
| `user_id` | `UUID` | NO | — | `FK -> users(id)` `ON DELETE CASCADE ON UPDATE CASCADE` (`notifications_user_id_fkey`) | `idx_notifications_user_read_created`, `idx_notifications_user_created`, Partial UQ `uq_notifications_user_event_key` | Tài khoản người nhận thông báo. | `[IMPLEMENTED]` |
| `type` | `VARCHAR(60)` | NO | — | — | — | Mã loại thông báo (`JOB_SUBMITTED`, `JOB_APPROVED`, `JOB_REJECTED`, `JOB_AUTO_CLOSED`, `JOB_CLOSED_BY_CAREER_CENTER`, `COMPANY_PROFILE_ALERT`, `COMPANY_VERIFICATION_*`...). | `[IMPLEMENTED]` + `[DRIFT]` *(DB Spec ghi `VARCHAR(50)`)* |
| `title` | `VARCHAR(255)` | NO | — | — | — | Tiêu đề hiển thị của thông báo. | `[IMPLEMENTED]` + `[DRIFT]` *(DB Spec ghi `VARCHAR(200)`)* |
| `message` | `TEXT` | NO | — | — | — | Nội dung chi tiết thông báo. | `[IMPLEMENTED]` |
| `resource_type` | `VARCHAR(50)` | YES | `NULL` | — | — | Loại tài nguyên đích phục vụ điều hướng trên UI (`COMPANY`, `COMPANY_VERIFICATION_REQUEST`, `JOB`...). | `[IMPLEMENTED]` |
| `resource_id` | `UUID` | YES | `NULL` | Liên kết đa hình (không đặt FK vật lý) | — | UUID của tài nguyên đích để Frontend điều hướng. | `[IMPLEMENTED]` |
| `event_key` | `VARCHAR(150)` | YES | `NULL` | — | Partial UQ `uq_notifications_user_event_key` (`ON (user_id, event_key) WHERE event_key IS NOT NULL`) | Khóa chống tạo trùng thông báo (Idempotency Key) khi retry / cron quét lại. | `[IMPLEMENTED]` + `[DRIFT]` *(DB Spec ghi `VARCHAR(255)`)* |
| `is_read` | `BOOLEAN` | NO | `false` | — | `idx_notifications_user_read_created`, `CHECK chk_notifications_read_consistency` | Trạng thái đã đọc (`true`) / chưa đọc (`false`). | `[IMPLEMENTED]` |
| `read_at` | `TIMESTAMPTZ(6)` | YES | `NULL` | — | `CHECK chk_notifications_read_consistency` (`(is_read = FALSE AND read_at IS NULL) OR (is_read = TRUE AND read_at IS NOT NULL)`) | Thời điểm người dùng đánh dấu đã đọc. | `[IMPLEMENTED]` + `[DRIFT]` *(DB Spec đặt tên `chk_notifications_read_timestamp`)* |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | `idx_notifications_user_read_created` (`DESC`), `idx_notifications_user_created` (`DESC`) | Thời điểm phát sinh thông báo. | `[IMPLEMENTED]` |

##### Bảng 27/29: `events` — `[PLANNED]` (DB Spec §3.27 — Module 13, Sprint 5 P1)
Sự kiện hướng nghiệp, hội thảo kỹ năng và Ngày hội việc làm (Job Fair) do nhà trường tổ chức.

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` | PK B-Tree | Định danh sự kiện hướng nghiệp. | `[PLANNED]` |
| `created_by` | `UUID` | NO | — | `FK -> users(id)` `ON DELETE RESTRICT` (`fk_events_creator`) | — | Cán bộ Career Center tạo sự kiện. | `[PLANNED]` |
| `name` | `VARCHAR(200)` | NO | — | — | — | Tên sự kiện (ví dụ "Ngày hội Việc làm AGU 2026"). | `[PLANNED]` |
| `type` | `event_type` | NO | — | — | — | Phân loại sự kiện (`JOB_FAIR`, `CAREER_TALK`, `WORKSHOP`). | `[PLANNED]` |
| `description` | `TEXT` | YES | `NULL` | — | — | Nội dung chương trình chi tiết. | `[PLANNED]` |
| `location` | `VARCHAR(255)` | YES | `NULL` | — | — | Địa điểm tổ chức sự kiện. | `[PLANNED]` |
| `capacity` | `INTEGER` | YES | `NULL` | — | `CHECK chk_events_capacity_positive` (`capacity IS NULL OR capacity > 0`) | Giới hạn sức chứa tối đa (`NULL` = không giới hạn; kiểm soát overbooking bằng `SELECT ... FOR UPDATE`). | `[PLANNED]` |
| `start_at` | `TIMESTAMPTZ` | NO | — | — | `INDEX(status, start_at)`, `chk_events_time` | Thời điểm bắt đầu sự kiện. | `[PLANNED]` |
| `end_at` | `TIMESTAMPTZ` | NO | — | — | `CHECK chk_events_time` (`end_at > start_at`) | Thời điểm kết thúc sự kiện. | `[PLANNED]` |
| `status` | `event_status` | NO | `'DRAFT'` | — | `INDEX(status, start_at)` | Vòng đời sự kiện (`DRAFT`, `PUBLISHED`, `CLOSED`). | `[PLANNED]` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm khởi tạo sự kiện. | `[PLANNED]` |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | — | Thời điểm cập nhật thông tin sự kiện. | `[PLANNED]` |

##### Bảng 28/29: `event_registrations` — `[PLANNED]` (DB Spec §3.28 — Module 13, Sprint 5 P1)
Danh sách đăng ký tham dự sự kiện của Sinh viên (`user_id`) hoặc Doanh nghiệp (`company_id`) theo cơ chế loại trừ lẫn nhau (XOR).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` | PK B-Tree | Định danh lượt đăng ký sự kiện. | `[PLANNED]` |
| `event_id` | `UUID` | NO | — | `FK -> events(id)` `ON DELETE RESTRICT` (`fk_event_reg_event`) | `INDEX(event_id, status)`, Partial UQ `uq_event_reg_active_user`, Partial UQ `uq_event_reg_active_company` | Sự kiện được đăng ký tham dự. | `[PLANNED]` |
| `user_id` | `UUID` | YES | `NULL` | `FK -> users(id)` `ON DELETE CASCADE` (`fk_event_reg_user`) | `CHECK chk_event_reg_single_participant`, Partial UQ `uq_event_reg_active_user` | Tài khoản sinh viên đăng ký tham gia (`NULL` nếu là lượt đăng ký của doanh nghiệp). | `[PLANNED]` |
| `company_id` | `UUID` | YES | `NULL` | `FK -> companies(id)` `ON DELETE CASCADE` (`fk_event_reg_company`) | `CHECK chk_event_reg_single_participant` (`(user_id IS NOT NULL AND company_id IS NULL) OR (user_id IS NULL AND company_id IS NOT NULL)`), Partial UQ `uq_event_reg_active_company` | Doanh nghiệp đăng ký gian hàng / tham dự (`NULL` nếu là sinh viên). | `[PLANNED]` |
| `status` | `registration_status` | NO | `'REGISTERED'` | — | `INDEX(event_id, status)`, `chk_event_reg_status_timestamps` | Trạng thái đăng ký rút gọn cho MVP (`REGISTERED`, `CANCELLED`). | `[PLANNED]` |
| `registered_at` | `TIMESTAMPTZ` | NO | `now()` | — | `chk_event_reg_status_timestamps` | Thời điểm đăng ký gần nhất (mốc tính cửa sổ cho phép hủy trong 15 phút). | `[PLANNED]` |
| `cancelled_at` | `TIMESTAMPTZ` | YES | `NULL` | — | `CHECK chk_event_reg_status_timestamps` (`(status = 'CANCELLED' AND cancelled_at IS NOT NULL) OR (status = 'REGISTERED' AND cancelled_at IS NULL AND registered_at IS NOT NULL)`) | Thời điểm hủy đăng ký (reset về `NULL` nếu đăng ký lại). | `[PLANNED]` |

---

#### PHÂN HỆ 10: NHẬT KÝ KIỂM TOÁN HỆ THỐNG (SYSTEM AUDIT LOG — 1/1 BẢNG `[IMPLEMENTED]`)

##### Bảng 29/29: `activity_logs` — `[IMPLEMENTED]` (`20261114152000_add_activity_logs`)
Nhật ký kiểm toán bất biến ghi tăng dần (Append-only Audit Trail — Module 15) đã qua khử dữ liệu nhạy cảm (`scrubSensitiveData`).

| Tên cột | Kiểu dữ liệu SQL | Null | Default | Khóa (PK/FK/UQ) & `ON DELETE` | Check / Index liên quan | Ý nghĩa nghiệp vụ | Trạng thái |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- | :---: |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (`activity_logs_pkey`) | PK B-Tree | Định danh sự kiện kiểm toán. | `[IMPLEMENTED]` |
| `actor_user_id` | `UUID` | YES | `NULL` | `FK -> users(id)` `ON DELETE SET NULL ON UPDATE CASCADE` (`activity_logs_actor_user_id_fkey`) | `activity_logs_actor_user_id_created_at_idx` | Tài khoản thực hiện hành vi (`NULL` khi là tiến trình nền như `AUTO_CLOSE_EXPIRED_JOB` hoặc khách chưa xác thực). | `[IMPLEMENTED]` |
| `action` | `VARCHAR(100)` | NO | — | — | — | Mã hành động kiểm toán (`CREATE_JOB`, `APPROVE_JOB`, `CLOSE_JOB_BY_CAREER_CENTER`, `VIEW_PUBLIC_STUDENT_PROFILE`, `COMPANY_OWNERSHIP_TRANSFERRED`...). | `[IMPLEMENTED]` |
| `resource_type` | `VARCHAR(100)` | NO | — | — | `activity_logs_resource_type_resource_id_created_at_idx` | Tên loại thực thể bị tác động (`jobs`, `companies`, `company_contacts`, `students`...). | `[IMPLEMENTED]` + `[DRIFT]` *(DB Spec ghi `VARCHAR(50)`)* |
| `resource_id` | `VARCHAR(100)` | YES | `NULL` | Liên kết đa hình (không đặt FK vật lý) | `activity_logs_resource_type_resource_id_created_at_idx` | Định danh bản ghi bị tác động (hỗ trợ cả UUID và mã phi-UUID hoặc `NULL`). | `[IMPLEMENTED]` + `[DRIFT]` *(DB Spec ghi `UUID NOT NULL`)* |
| `old_values` | `JSONB` | YES | `NULL` | — | — | Trạng thái trước thay đổi (đã lọc bỏ `password`, `token`, `secret`... và không chứa PII ở M03). | `[IMPLEMENTED]` |
| `new_values` | `JSONB` | YES | `NULL` | — | — | Trạng thái sau thay đổi / metadata ngữ cảnh (ví dụ `reason`, `closedByRole`). | `[IMPLEMENTED]` |
| `ip_address` | `VARCHAR(45)` | YES | `NULL` | — | — | Địa chỉ IPv4 / IPv6 của máy khách thực hiện yêu cầu. | `[IMPLEMENTED]` + `[DRIFT]` *(DB Spec ghi `INET` và có thêm cột `user_agent TEXT` không tồn tại ở SQL)* |
| `created_at` | `TIMESTAMPTZ(6)` | NO | `CURRENT_TIMESTAMP` | — | `activity_logs_resource_type_resource_id_created_at_idx` (`DESC`), `activity_logs_actor_user_id_created_at_idx` (`DESC`), `activity_logs_created_at_idx` (`DESC`) | Thời điểm ghi nhận sự kiện kiểm toán (UTC). | `[IMPLEMENTED]` |

---

### 4.4. Tổng Hợp Toàn Bộ Constraints & Indexes Toàn Hệ Thống (Tách Rõ `[IMPLEMENTED]` vs `[PLANNED]` vs `[DRIFT]`)

#### A. Bảng Tổng Hợp Theo Nhóm Ràng Buộc & Chỉ Mục

| Loại Ràng buộc / Chỉ mục | Số lượng `[IMPLEMENTED]` (trong SQL thực tế) | Số lượng `[PLANNED]` (Sprint 4–6) | Số lượng `[DRIFT]` (có ở DB Spec cho bảng đã tạo nhưng chưa có ở SQL) | Chi tiết định danh chính |
| :--- | :-: | :-: | :-: | :--- |
| **Primary Keys (`PK`)** | **20** | **9** | **0** | 18 UUID PK đơn (`*_pkey`) + 2 Composite PK (`pk_user_roles`, `pk_role_permissions`) `[IMPLEMENTED]`; 9 UUID PK đơn `[PLANNED]`. |
| **Foreign Keys (`FK`)** | **29** | **23** | **1** *(DB Spec thiếu `user_roles.assigned_by`)* | 14 FK `ON DELETE RESTRICT`, 8 FK `ON DELETE CASCADE`, 7 FK `ON DELETE SET NULL` `[IMPLEMENTED]`. |
| **Standard Unique Indexes (`UQ`)** | **13** | **4** | **1** *(DB Spec thiếu `uq_student_masters_citizen_id`)* | `[IMPLEMENTED]`: `uq_users_email`, `uq_roles_code`, `uq_permissions_code`, `uq_student_masters_code`, `uq_student_masters_inst_email`, `uq_student_masters_citizen_id`, `uq_student_masters_user`, `uq_students_master`, `uq_students_user`, `uq_students_avatar_file`, `uq_files_storage_key`, `uq_companies_tax_code`, `uq_company_contacts_user`, `uq_saved_jobs_pair` *(14 tổng tính cả `uq_saved_jobs_pair`)*.<br>`[PLANNED]`: `uq_applications_job_student`, `uq_cv_snapshots_application`, `uq_cv_snapshots_storage_key`, `uq_recruitment_results_app`. |
| **Partial Unique Indexes** | **4** | **2** | **1** *(lệch tên `uq_student_cvs_single_default`)* | `[IMPLEMENTED]`: `uq_student_cvs_single_default`, `uq_company_contacts_primary_active`, `uq_company_pending_verification`, `uq_notifications_user_event_key`.<br>`[PLANNED]`: `uq_event_reg_active_user`, `uq_event_reg_active_company`. |
| **Partial Non-Unique Indexes** | **1** | **0** | **0** | `[IMPLEMENTED]`: `idx_jobs_published_recent` (`ON jobs (created_at DESC, id DESC) WHERE status = 'PUBLISHED'`). |
| **Expression Indexes (Unique & Search)** | **4** | **0** | **1** *(bất đối xứng `btrim` ở `uq_student_skills_name`)* | `[IMPLEMENTED]`: `uq_student_skills_name` (UQ), `uq_job_skills_name` (UQ), `idx_job_skills_lower_skill_name`, `idx_student_skills_lower_btrim_skill_name`. |
| **Composite & Single B-Tree Indexes** | **19** | **12** | **4** *(chưa tạo ở SQL)* | `[IMPLEMENTED]` (19): `student_experiences_student_id_start_date_idx`, `student_projects_student_id_idx`, `student_cvs_student_id_idx`, `activity_logs_resource_type_resource_id_created_at_idx`, `activity_logs_actor_user_id_created_at_idx`, `activity_logs_created_at_idx`, `companies_verification_status_idx`, `companies_relationship_status_idx`, `company_contacts_company_id_idx`, `company_verification_requests_company_id_idx`, `company_verification_requests_status_created_at_idx`, `idx_notifications_user_read_created`, `idx_notifications_user_created`, `idx_jobs_company_id`, `idx_jobs_status_deadline`, `idx_jobs_created_id_desc`, `idx_saved_jobs_student_created_id_desc`, `idx_saved_jobs_job_id`, `idx_student_masters_status_academic_year`, `idx_students_visibility_updated_id_desc` *(20 tổng)*.<br>`[PLANNED]` (12): `applications(job_id, status)`, `applications(student_id, status)`, `applications(applied_at DESC)`, `application_status_histories(application_id, changed_at DESC)`, `interviews(application_id)`, `interviews(scheduled_date, status)`, `crm_interactions(company_id, interaction_date DESC)`, `crm_interactions(staff_user_id)`, `follow_up_tasks(company_id, due_date)`, `follow_up_tasks(owner_user_id, status, due_date)`, `events(status, start_at)`, `event_registrations(event_id, status)`.<br>`[DRIFT]` chưa migrate (4): `users(status)`, `user_roles(role_id)`, `role_permissions(permission_id)`, `files(owner_user_id)`. |
| **`CHECK` Constraints vật lý** | **6** | **9** | **4** *(có ở DB Spec cho bảng M02/Files nhưng chỉ validate ở App)* | `[IMPLEMENTED]` (6): `chk_cvr_rejected_reason`, `chk_notifications_read_consistency`, `chk_jobs_salary_non_negative`, `chk_jobs_salary_range`, `chk_jobs_rejection_reason_required`, `chk_job_skills_name_not_blank`.<br>`[PLANNED]` (9): `chk_applications_version_positive`, `chk_applications_withdrawn_timestamp`, `chk_cv_snapshots_size`, `chk_interviews_time`, `chk_follow_up_completed_timestamp`, `chk_events_time`, `chk_events_capacity_positive`, `chk_event_reg_single_participant`, `chk_event_reg_status_timestamps`.<br>`[DRIFT]` chỉ ở App layer (4): `chk_student_masters_academic_year`, `chk_student_exp_dates`, `chk_student_proj_dates`, `chk_files_size_positive`. |

---

## PHẦN 5: ĐẶC TẢ NGHIỆP VỤ, API, BẢO MẬT & CONCURRENCY THỰC TẾ (MODULES 03, 05, 06, 07)

### 5.1. Danh mục Toàn bộ API Endpoints Thực tế của Modules 03, 05, 06, 07

> **Cấu trúc Guard toàn cục (`backend/src/app.module.ts`):** Toàn bộ hệ thống kích hoạt chuỗi Global Guards theo đúng thứ tự `JwtAuthGuard -> MustChangePasswordGuard -> RolesGuard -> PermissionsGuard`. Tiền tố định tuyến toàn cục là `/api/v1`.

#### A. Module 03 — Khám phá Hồ sơ Nghề nghiệp Sinh viên Công khai (5 Endpoints `[IMPLEMENTED]`)

| Method | Full Path (`/api/v1/...`) | Guards (`@Roles` / `@RequirePermissions`) | Controller / Method | HTTP Codes | Logic đặc biệt & Bảo mật PII |
| :---: | :--- | :--- | :--- | :---: | :--- |
| `PATCH` | `/api/v1/students/me/visibility` | `@Roles('STUDENT')` *(lưu ý: `StudentController` chưa gắn `@RequirePermissions('STUDENT_PROFILE_UPDATE')`)* | `StudentController.updateVisibility` | `200`, `400`, `401`, `403` | Sinh viên chủ động bật/tắt `career_profile_visibility` (mặc định `false`); ghi Audit Log `STUDENT_VISIBILITY_CHANGE`. |
| `GET` | `/api/v1/career-profiles` | `@Roles('EMPLOYER', 'CAREER_CENTER')` + `@RequirePermissions('STUDENT_PROFILE_READ')` | `CareerProfileController.search` | `200`, `400`, `401`, `403` | Nếu actor là `EMPLOYER`, bắt buộc kiểm tra công ty đang `APPROVED` (`assertApprovedEmployerActor`); tìm kiếm `unaccent`, lọc `major`, `faculty`, `academicYear`, `skills` (OR qua `EXISTS`); **không** truy vấn/lọc trên bất kỳ cột PII nào. |
| `GET` | `/api/v1/career-profiles/:studentId` | `@Roles('EMPLOYER', 'CAREER_CENTER')` + `@RequirePermissions('STUDENT_PROFILE_READ')` | `CareerProfileController.getDetail` | `200`, `400`, `401`, `403`, `404` | Trả `404` đồng nhất cho mọi hồ sơ không tồn tại / tắt visibility / tài khoản bị khóa / học vụ ngoài `['ACTIVE']`; ghi Audit Log `VIEW_PUBLIC_STUDENT_PROFILE` (`endpoint: 'CAREER_PROFILES'`). |
| `GET` | `/api/v1/employer/student-profiles` | `@Roles('EMPLOYER')` + `@RequirePermissions('STUDENT_PROFILE_READ')` | `EmployerStudentProfileController.search` | `200`, `400`, `401`, `403` | Nhánh chuyên biệt cho Employer (`TASK-S3-10`); dùng chung nhân truy vấn an toàn 2 lớp PII (`PUBLIC_STUDENT_PROFILE_SELECT` + `maskPiiInFreeText`). |
| `GET` | `/api/v1/employer/student-profiles/:studentId` | `@Roles('EMPLOYER')` + `@RequirePermissions('STUDENT_PROFILE_READ')` | `EmployerStudentProfileController.getDetail` | `200`, `400`, `401`, `403`, `404` | Nhánh chi tiết riêng cho Employer (`TASK-S3-10a`); ghi Audit Log `VIEW_PUBLIC_STUDENT_PROFILE` (`endpoint: 'EMPLOYER_STUDENT_PROFILES'`, kèm `viewerCompanyId`). |

#### B. Module 05 — Quản trị Đối tác Doanh nghiệp CRM, Danh bạ & Bàn giao Quyền sở hữu (16 Endpoints `[IMPLEMENTED]`)

*(Ghi chú: `EmployerCompanyController` còn chứa 2 route xét duyệt M04 `POST/GET /companies/me/verification-requests` và `CareerCenterCompanyController` còn chứa 4 route xét duyệt M04 `/career-center/company-verifications*` & `PATCH /career-center/companies/:id/verify` đã triển khai từ Sprint 2; bảng dưới thống kê đầy đủ 16 endpoints thuộc phạm vi hồ sơ CRM, danh bạ, Company 360° và Ownership Transfer của Module 05).*

| Method | Full Path (`/api/v1/...`) | Guards (`@Roles` / `@RequirePermissions`) | Controller / Method | HTTP Codes | Logic đặc biệt |
| :---: | :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/companies/me` | `@Roles('EMPLOYER')` | `EmployerCompanyController.getMyCompany` | `200`, `401`, `403`, `404` | Trả hồ sơ công ty, Presigned `logoUrl`, cờ `canRecruit` và trạng thái dẫn xuất 5 mức `displayVerificationState`. |
| `PATCH` | `/api/v1/companies/me` | `@Roles('EMPLOYER')` + `@RequirePermissions('COMPANY_PROFILE_UPDATE')` | `EmployerCompanyController.updateMyCompanyProfile` | `200`, `400`, `403`, `409` | Mở sửa sau `APPROVED` mà vẫn giữ nguyên `APPROVED`; **khóa cứng `taxCode` (`403`)** sau `APPROVED`; đổi `name` sau `APPROVED` bắn cảnh báo `COMPANY_PROFILE_ALERT` (`requiresPostApprovalReview: true`); chặn sửa `409` khi đang có request `PENDING` hoặc `SUSPENDED`. |
| `POST` | `/api/v1/companies/me/logo` | `@Roles('EMPLOYER')` + `@RequirePermissions('COMPANY_PROFILE_UPDATE')` | `EmployerCompanyController.uploadCompanyLogo` | `200`, `400`, `409`, `413` | Kiểm tra Magic Bytes (`PNG`, `JPG`, `WEBP` $\le 5\text{ MB}$), lưu MinIO `logos/`, compensating cleanup nếu transaction lỗi và dọn tệp logo cũ best-effort sau commit. |
| `GET` | `/api/v1/companies/me/contacts` | `@Roles('EMPLOYER')` | `EmployerCompanyController.getMyCompanyContacts` | `200`, `400`, `403` | Phân trang, tìm kiếm và lọc `status=ACTIVE\|INACTIVE\|ALL` (mặc định `ACTIVE`, xếp `isPrimary DESC`). |
| `GET` | `/api/v1/companies/me/contacts/:contactId` | `@Roles('EMPLOYER')` | `EmployerCompanyController.getMyCompanyContactDetail` | `200`, `404` | Chống IDOR theo `companyId` của người gọi (trả `404` nếu khác công ty). |
| `POST` | `/api/v1/companies/me/contacts` | `@Roles('EMPLOYER')` + `@RequirePermissions('COMPANY_PROFILE_UPDATE')` | `EmployerCompanyController.createMyCompanyContact` | `201`, `400`, `409` | Tạo liên hệ CRM (`userId = null`); nếu `isPrimary = true`, khóa dòng công ty `FOR UPDATE` và hạ Primary cũ về `false` trong cùng transaction. |
| `PATCH` | `/api/v1/companies/me/contacts/:contactId` | `@Roles('EMPLOYER')` + `@RequirePermissions('COMPANY_PROFILE_UPDATE')` | `EmployerCompanyController.updateMyCompanyContact` | `200`, `400`, `404`, `409` | Chặn sửa liên hệ đã ngừng hoạt động (`isActive = false`) và chặn tự bỏ cờ `isPrimary` trực tiếp (`400`, buộc phải chỉ định Primary mới thay thế). |
| `PATCH` | `/api/v1/companies/me/contacts/:contactId/set-primary` | `@Roles('EMPLOYER')` + `@RequirePermissions('COMPANY_PROFILE_UPDATE')` | `EmployerCompanyController.setPrimaryCompanyContact` | `200`, `400`, `404`, `409` | Chuyển quyền Primary Contact nguyên tử trong transaction có `SELECT id FROM companies ... FOR UPDATE`; chặn đặt contact `INACTIVE` làm Primary. |
| `DELETE` | `/api/v1/companies/me/contacts/:contactId` | `@Roles('EMPLOYER')` + `@RequirePermissions('COMPANY_PROFILE_UPDATE')` | `EmployerCompanyController.deactivateMyCompanyContact` | `200`, `400`, `404` | **Soft-deactivate** (`is_active = false`); chặn vô hiệu hóa Primary Contact hiện tại hoặc chính liên hệ gắn với tài khoản đang đăng nhập (`400`). |
| `GET` | `/api/v1/career-center/companies` | `@RequirePermissions('COMPANY_CRM_MANAGE')` *(chỉ `CAREER_CENTER` có quyền này)* | `CareerCenterCompanyController.getCompaniesForCareerCenter` | `200`, `400`, `401`, `403` | Danh sách đối tác CRM: tìm kiếm `name`/`taxCode`/`email`, lọc `verificationStatus`, `relationshipStatus`, `industry`, sắp xếp allowlist (`createdAt`, `updatedAt`, `name`). |
| `GET` | `/api/v1/career-center/companies/:id` | `@RequirePermissions('COMPANY_CRM_MANAGE')` | `CareerCenterCompanyController.getCompanyDetailForCareerCenter` | `200`, `400`, `403`, `404` | Hồ sơ chi tiết CRM doanh nghiệp kèm `primaryContact` và Presigned `logoUrl`. |
| `GET` | `/api/v1/career-center/companies/:id/360` | `@RequirePermissions('COMPANY_CRM_MANAGE')` | `CareerCenterCompanyController.getCompany360ForCareerCenter` | `200`, `400`, `403`, `404` | Aggregator **Company 360° Phần 1**: 4 khối `READY` (`companySummary`, `verification`, `contacts`, `relationship`) + 3 khối khung `NOT_IMPLEMENTED` (`jobs`, `recruitment`, `crmEngagement`). |
| `GET` | `/api/v1/career-center/companies/:id/contacts` | `@RequirePermissions('COMPANY_CRM_MANAGE')` | `CareerCenterCompanyController.getCompanyContactsForCareerCenter` | `200`, `404` | Xem danh bạ người liên hệ (chỉ đọc) phục vụ Company 360°. |
| `GET` | `/api/v1/career-center/companies/:id/contacts/:contactId` | `@RequirePermissions('COMPANY_CRM_MANAGE')` | `CareerCenterCompanyController.getCompanyContactDetailForCareerCenter` | `200`, `404` | Xem chi tiết một người liên hệ thuộc doanh nghiệp (chỉ đọc). |
| `PATCH` | `/api/v1/career-center/companies/:id/relationship` | `@RequirePermissions('COMPANY_CRM_MANAGE')` | `CareerCenterCompanyController.updateCompanyRelationship` | `200`, `400`, `403`, `404` | Cập nhật `relationship_status` độc lập hoàn toàn với `verification_status`; lũy đẳng nếu giá trị không đổi (`isChanged: false`, không ghi rác Audit Log). |
| `POST` | `/api/v1/admin/companies/:id/transfer-ownership` | `@Roles('ADMIN')` + `@RequirePermissions('COMPANY_OWNERSHIP_TRANSFER')` | `AdminCompanyController.transferCompanyOwnership` | `200`, `400`, `403`, `404`, `409` | Khóa tài khoản HR cũ (`users.status = LOCKED` + thu hồi phiên), soft-deactivate & gỡ `userId = null` khỏi contact cũ, tạo `users` + `EMPLOYER` mới (`mustChangePassword = true`) và gắn Primary Contact mới trong 1 transaction `FOR UPDATE`. |

#### C. Module 06 — Quản lý Vòng đời & Xét duyệt Tin Tuyển dụng (11 Endpoints `[IMPLEMENTED]`)

| Method | Full Path (`/api/v1/...`) | Guards (`@Roles` / `@RequirePermissions`) | Controller / Method | HTTP Codes | Logic đặc biệt |
| :---: | :--- | :--- | :--- | :---: | :--- |
| `POST` | `/api/v1/employer/jobs` | `@Roles('EMPLOYER')` + `@RequirePermissions('JOB_CREATE')` | `EmployerJobController.createJob` | `201`, `400`, `403` | Bắt buộc công ty `APPROVED` (`canCompanyRecruit`); mặc định `status = DRAFT`; tự suy `companyId` & `createdBy` từ JWT; chặn `deadline < todayVn`, lương âm / `max < min`, trùng kỹ năng. |
| `GET` | `/api/v1/employer/jobs` | `@Roles('EMPLOYER')` *(kiểm tra active `company_contacts`)* | `EmployerJobController.getMyJobs` | `200`, `400`, `403` | Danh sách tin của công ty mình; trả kèm cờ dẫn xuất động `isExpired`. |
| `GET` | `/api/v1/employer/jobs/:id` | `@Roles('EMPLOYER')` *(kiểm tra active `company_contacts`)* | `EmployerJobController.getMyJobDetail` | `200`, `403`, `404` | Chống IDOR trả `404` nếu tin thuộc công ty khác; kèm `closureInfo` & `activityHistory` trích từ `activity_logs`. |
| `PATCH` | `/api/v1/employer/jobs/:id` | `@Roles('EMPLOYER')` + `@RequirePermissions('JOB_UPDATE')` | `EmployerJobController.updateJob` | `200`, `400`, `403`, `404` | `DRAFT`/`REJECTED`: sửa full whitelist + replace `job_skills` (giữ nguyên `status` & `rejectionReason`); `PUBLISHED`: **chỉ cho sửa duy nhất `description`** khi tin chưa hết hạn UTC+7; `PENDING_APPROVAL`/`CLOSED`: chặn `400`; hỗ trợ truyền `null` để xóa lương/deadline. |
| `POST` | `/api/v1/employer/jobs/:id/submit` | `@Roles('EMPLOYER')` + `@RequirePermissions('JOB_UPDATE')` | `EmployerJobController.submitJob` | `200`, `400`, `403`, `404`, `409` | `EmptyBodyPipe` chặn gửi kèm body; chuyển `DRAFT/REJECTED -> PENDING_APPROVAL` (giữ tạm `rejectionReason` cũ khi resubmit để Career Center đối chiếu); chặn gửi tin có `deadline` đã quá hạn; bắn thông báo `JOB_SUBMITTED`. |
| `POST` | `/api/v1/employer/jobs/:id/close` | `@Roles('EMPLOYER')` + `@RequirePermissions('JOB_UPDATE')` | `EmployerJobController.closeJob` | `200`, `400`, `403`, `404`, `409` | `EmptyBodyPipe`; chuyển `PUBLISHED -> CLOSED`; **chủ đích không chặn `canCompanyRecruit`** để công ty vừa bị `SUSPENDED` vẫn tự đóng tin đang mở được; không cho mở lại tin `CLOSED` (`409`). |
| `GET` | `/api/v1/career-center/jobs` | `@Roles('CAREER_CENTER')` + `@RequirePermissions('JOB_APPROVE')` | `CareerCenterJobController.getReviewQueue` | `200`, `400`, `403` | Mặc định lọc `status = PENDING_APPROVAL` (hỗ trợ `status = ALL`), xếp `updatedAt DESC` để cả tin submit mới và resubmit nổi lên đầu. |
| `GET` | `/api/v1/career-center/jobs/:id` | `@Roles('CAREER_CENTER')` + `@RequirePermissions('JOB_APPROVE')` | `CareerCenterJobController.getJobDetail` | `200`, `400`, `404` | Trả đầy đủ tin, công ty, người tạo, người duyệt, `canApprove`, `approveBlockReasons`, `closureInfo` & `activityHistory`. |
| `POST` | `/api/v1/career-center/jobs/:id/approve` | `@Roles('CAREER_CENTER')` + `@RequirePermissions('JOB_APPROVE')` | `CareerCenterJobController.approveJob` | `200`, `400`, `403`, `404`, `409` | `EmptyBodyPipe`; chuyển thẳng `PENDING_APPROVAL -> PUBLISHED` (xóa `rejectionReason = null`, ghi `reviewedBy`/`reviewedAt`); chặn `409` nếu công ty không còn `APPROVED` hoặc `deadline < todayVn`; bắn thông báo `JOB_APPROVED`. |
| `POST` | `/api/v1/career-center/jobs/:id/reject` | `@Roles('CAREER_CENTER')` + `@RequirePermissions('JOB_APPROVE')` | `CareerCenterJobController.rejectJob` | `200`, `400`, `403`, `404`, `409` | `RejectJobDto` bắt buộc `rejectionReason` không rỗng (`<= 2000` ký tự); chuyển `PENDING_APPROVAL -> REJECTED` (vẫn cho từ chối kể cả khi công ty `SUSPENDED` hoặc tin quá hạn để giải phóng hàng đợi); bắn thông báo `JOB_REJECTED`. |
| `POST` | `/api/v1/career-center/jobs/:id/close` | `@Roles('CAREER_CENTER')` + `@RequirePermissions('JOB_APPROVE')` | `CareerCenterJobController.closeJob` | `200`, `400`, `403`, `404`, `409` | `CloseJobDto` cho phép truyền `reason` tùy chọn (`<= 500` ký tự); chuyển `PUBLISHED -> CLOSED` trong mọi tình huống quản trị; lưu lý do vào `activity_logs.new_values` và bắn thông báo `JOB_CLOSED_BY_CAREER_CENTER`. |

#### D. Module 07 — Khám phá Việc làm Công khai & Lưu Việc làm Bookmark P1 (6 Endpoints `[IMPLEMENTED]`)

| Method | Full Path (`/api/v1/...`) | Guards (`@Roles` / `@RequirePermissions`) | Controller / Method | HTTP Codes | Logic đặc biệt |
| :---: | :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/jobs` | `@RequirePermissions('JOB_SEARCH')` *(cả 4 roles hiện có quyền này)* | `JobDiscoveryController.searchPublicJobs` | `200`, `400`, `401`, `403` | Chỉ trả tin thỏa đồng thời 3 điều kiện: `jobs.status = 'PUBLISHED'`, `companies.verification_status = 'APPROVED'`, và `(deadline IS NULL OR deadline >= todayVn)`; tìm không dấu `unaccent`, lọc `skills` (OR), overlap lương `COALESCE`; ẩn 3 cột kiểm duyệt; gắn `isSaved` nếu người gọi là `STUDENT`. |
| `GET` | `/api/v1/jobs/bookmarks` | `@Roles('STUDENT')` + `@RequirePermissions('JOB_BOOKMARK')` | `JobDiscoveryController.getMyBookmarks` | `200`, `400`, `401`, `403` | Đặt trước `@Get(':id')`; xếp `saved_jobs.created_at DESC, id DESC`; giữ lại cả tin đã đóng/hết hạn/công ty ngưng duyệt kèm `isAvailable` và 4 mức `availabilityStatus` (`OPEN`, `CLOSED`, `EXPIRED`, `UNAVAILABLE`). |
| `POST` | `/api/v1/jobs/:jobId/bookmark` | `@Roles('STUDENT')` + `@RequirePermissions('JOB_BOOKMARK')` | `JobDiscoveryController.createBookmark` | `201`, `400`, `403`, `404`, `409` | Chỉ cho lưu tin đang mở công khai (trả `404` nếu tin không mở); bắt mã lỗi Prisma `P2002` trên `uq_saved_jobs_pair` trả `409 Conflict` an toàn khi bấm đúp. |
| `DELETE` | `/api/v1/jobs/:jobId/bookmark` | `@Roles('STUDENT')` + `@RequirePermissions('JOB_BOOKMARK')` | `JobDiscoveryController.removeBookmark` | `200`, `400`, `403`, `404` | Dùng `deleteMany({ where: { studentId, jobId } })`; luôn cho phép bỏ lưu kể cả khi tin đã `CLOSED`/`EXPIRED`/`UNAVAILABLE`; chỉ xóa dòng `saved_jobs`, không ảnh hưởng `jobs`. |
| `GET` | `/api/v1/jobs/companies` | `@RequirePermissions('JOB_SEARCH')` | `JobDiscoveryController.searchPublicCompanies` | `200`, `400`, `401`, `403` | Đặt trước `@Get(':id')`; chỉ trả công ty `verification_status = 'APPROVED'` kèm `activeJobCount` (đếm tin `PUBLISHED` còn hạn UTC+7), hỗ trợ tìm không dấu, lọc `industry` & `hasActiveJobs`; ẩn `relationshipStatus` và `taxCode` nội bộ. |
| `GET` | `/api/v1/jobs/:id` | `@RequirePermissions('JOB_SEARCH')` | `JobDiscoveryController.getPublicJobDetail` | `200`, `400`, `401`, `403`, `404` | Áp dụng cùng bộ lọc 3 điều kiện mở công khai; trả `404` đồng nhất cho mọi tin nháp/chờ duyệt/bị từ chối/đã đóng/quá hạn/công ty chưa duyệt; ẩn 3 cột kiểm duyệt nội bộ. |

---

### 5.2. Quy tắc Nghiệp vụ & Máy Trạng thái (State Machines) Thực tế

1. **Module 05 — Tách lập hai trục trạng thái Doanh nghiệp & Chế độ Hậu kiểm sau `APPROVED`:**
   - Trục pháp nhân (`companies.verification_status`: `PENDING | APPROVED | REJECTED | SUSPENDED`) quyết định quyền hoạt động tuyển dụng thông qua hàm `canCompanyRecruit(status) === (status === 'APPROVED')`.
   - Trục quan hệ đối tác (`companies.relationship_status`: `NEW | POTENTIAL | ACTIVE | PARTNER | INACTIVE`) do duy nhất Career Center quản trị (`COMPANY_CRM_MANAGE`), không bao giờ tự động khóa quyền đăng tin của doanh nghiệp và không bao giờ lộ ra các API công khai của Module 07.
   - Sau khi doanh nghiệp đạt `APPROVED`, thao tác `PATCH /api/v1/companies/me` hoặc `POST /api/v1/companies/me/logo` **giữ nguyên `verification_status = APPROVED`** (không kéo tụt về `PENDING` gây gián đoạn tin tuyển dụng đang mở):
     - Cố tình gửi `taxCode` khác giá trị đã duyệt bị chặn cứng **`403 Forbidden`**.
     - Đổi tên pháp nhân `name` được cho phép lưu nhưng tự động đánh dấu `requiresPostApprovalReview: true`, ghi Audit Log và phát thông báo cảnh báo hậu kiểm `COMPANY_PROFILE_ALERT` tới toàn bộ cán bộ `CAREER_CENTER` đang `ACTIVE`.
   - Khi đăng ký hoặc sửa Mã số thuế trùng với công ty khác (`E02`), hệ thống trả `409 Conflict` kèm gợi ý email Primary Contact đã che mờ (`maskEmailForHint`, ví dụ `hr***@company.vn`) để doanh nghiệp liên hệ Admin thực hiện quy trình `transfer-ownership`.

2. **Module 06 — Máy trạng thái 5 bước của Tin tuyển dụng (`JobStatus` — Tuyệt đối không có `APPROVED`):**
   - Các chuyển đổi hợp lệ duy nhất trong code:
     - Tạo mới: `-> DRAFT`
     - Gửi duyệt lần đầu (`SUBMIT_JOB`): `DRAFT -> PENDING_APPROVAL`
     - Gửi duyệt lại (`RESUBMIT_JOB`): `REJECTED -> PENDING_APPROVAL` *(giữ tạm `rejection_reason` cũ trên bản ghi để cán bộ duyệt đối chiếu)*
     - Phê duyệt (`APPROVE_JOB`): `PENDING_APPROVAL -> PUBLISHED` *(xóa `rejection_reason = NULL`, gán `reviewed_by` & `reviewed_at`)*
     - Từ chối (`REJECT_JOB`): `PENDING_APPROVAL -> REJECTED` *(bắt buộc `rejection_reason` không rỗng)*
     - Đóng tin (`CLOSE_JOB` / `CLOSE_JOB_BY_CAREER_CENTER` / `AUTO_CLOSE_EXPIRED_JOB`): `PUBLISHED -> CLOSED` *(trạng thái kết thúc một chiều ở P0, mọi nỗ lực sửa/duyệt/đóng lại tin `CLOSED` đều bị chặn `400`/`409`)*.
   - Quy tắc chỉnh sửa theo trạng thái:
     - `DRAFT` & `REJECTED`: cho sửa toàn bộ trường trong whitelist + thay thế danh sách `job_skills` (không tự động đổi `status`).
     - `PUBLISHED` (khi còn hạn UTC+7): **chỉ cho phép sửa duy nhất cột `description`**; gửi kèm bất kỳ trường nào khác (kể cả gửi lại giá trị giống hệt hiện tại hoặc `skills`) đều bị từ chối toàn bộ với `400 Bad Request`. Nếu tin `PUBLISHED` đã quá hạn UTC+7 nhưng cron chưa kịp quét, `PATCH` cũng chặn ngay `400`.
     - `PENDING_APPROVAL` & `CLOSED`: khóa chỉnh sửa hoàn toàn (`400 Bad Request`).

3. **Module 03 — Ba chốt kiểm soát hiển thị Hồ sơ Sinh viên & Quyết định 2C:**
   - Một hồ sơ sinh viên chỉ xuất hiện trong kết quả tìm kiếm và chi tiết công khai khi thỏa đồng thời **3 điều kiện `AND`**:
     1. Sinh viên chủ động bật `students.career_profile_visibility = TRUE` (Opt-in).
     2. Tài khoản người dùng đang hoạt động `users.status = 'ACTIVE'`.
     3. Trạng thái học vụ nằm trong hằng số `DISCOVERABLE_STUDENT_STATUSES = [StudentStatus.ACTIVE]` (**Quyết định 2C** cho MVP: chỉ mở cho sinh viên đang theo học `ACTIVE`; cả `GRADUATED` và `SUSPENDED` đều ẩn).
   - Phía người xem: Nếu là `EMPLOYER`, bắt buộc phải có bản ghi `company_contacts` (`is_active = true`) gắn với công ty có `verification_status = 'APPROVED'` (nếu `PENDING`/`REJECTED`/`SUSPENDED` -> chặn `403 Forbidden`).

4. **Module 07 — Lọc Giao thoa Khoảng lương (`COALESCE` Range Overlap) & 4 trạng thái Bookmark:**
   - Khi sinh viên truyền `salaryMin` và/hoặc `salaryMax`, `JobDiscoveryService` áp dụng thuật toán giao thoa khoảng đóng có loại trừ tin lương thỏa thuận (`(j.salary_min IS NOT NULL OR j.salary_max IS NOT NULL)`):
     - Nếu truyền `query.salaryMin`: `COALESCE(j.salary_max, j.salary_min) >= query.salaryMin`
     - Nếu truyền `query.salaryMax`: `COALESCE(j.salary_min, j.salary_max) <= query.salaryMax`
     - Nếu `query.salaryMin > query.salaryMax`: chặn sớm `400 Bad Request`.
   - Với danh sách Bookmark (`GET /api/v1/jobs/bookmarks`), `resolveJobAvailability()` phân loại chính xác 4 trạng thái:
     - `UNAVAILABLE`: `company.verificationStatus !== 'APPROVED'` (`isAvailable: false`)
     - `CLOSED`: công ty `APPROVED` nhưng `job.status !== 'PUBLISHED'` (`isAvailable: false`)
     - `EXPIRED`: công ty `APPROVED`, `job.status === 'PUBLISHED'`, nhưng `deadline < todayVn` (`isAvailable: false`)
     - `OPEN`: công ty `APPROVED`, `job.status === 'PUBLISHED'`, và `(deadline === null || deadline >= todayVn)` (`isAvailable: true`).

---

### 5.3. Cơ chế Bảo mật, Chống Rò rỉ PII, Audit Log & Định tuyến Thông báo

1. **Bảo vệ PII Hai Lớp & Chống Search Oracle Attack (Module 03):**
   - **Lớp 1 — `SELECT` Allowlist cứng (`PUBLIC_STUDENT_PROFILE_SELECT`):** Chỉ truy vấn đúng các cột công khai (`students.id`, `displayName`, `bio`, `updatedAt`, `avatarFile.storageKey`, `studentMaster.{fullName, major, faculty, academicYear}`, `skills`, `experiences`, `projects`). Tuyệt đối không nạp lên bộ nhớ Node.js 9 nhóm PII/nhạy cảm: `student_code`, `institutional_email`, `users.email`, `citizen_id`, `phone`, `address`, `date_of_birth` (cả 2 bảng), `gender`, `gpa`, `student_cvs`.
   - **Lớp 2 — Che mờ PII trong văn bản tự do (`maskPiiInFreeText` tại `backend/src/common/utils/data-masking.util.ts`):** Quét toàn bộ trường chuỗi đầu ra (`fullName`, ` bio`, `skills[].skillName`, `experiences[].{companyName, position, description}`, `projects[].{name, role, technologies, description}` — chỉ trừ `projectUrl`) để che mờ: Email, đường dẫn `mailto:`/`tel:`, SĐT Việt Nam (`0...`, `+84...`, `84...` kể cả viết cách bằng dấu chấm/gạch/khoảng trắng) và dãy số định danh 9–12 chữ số (CCCD/CMND/MSSV số).
   - **Chống Search Oracle Attack:** Mệnh đề `WHERE` của `searchPublicCareerProfiles` chỉ tìm trên `full_name`, `display_name`, `major`, `faculty` và `student_skills.skill_name` — kẻ tấn công không thể nhập SĐT, CCCD, MSSV hay Email vào ô `search` để dò ngược danh tính sinh viên.

2. **Ẩn Dữ liệu Kiểm duyệt Nội bộ & Chống IDOR (Modules 05, 06, 07):**
   - Cả `JobDiscoveryService` (M07) và `JobService.getCompanyJobSummary` (`TASK-S3-07c`) đều sử dụng projection tường minh loại bỏ hoàn toàn 3 cột kiểm duyệt nội bộ (`rejection_reason`, `reviewed_by`, `reviewed_at`) cũng như `created_by`, `companies.relationship_status` và `companies.tax_code`.
   - Toàn bộ API chi tiết/cập nhật của Employer (`contacts/:contactId`, `employer/jobs/:id`) và Student (`bookmarks`) đều đối soát quyền sở hữu từ `userId` trong JWT sang `companyId`/`studentId` thực tế trong DB; truy cập tài nguyên của đơn vị khác trả `404 Not Found` đồng nhất để chống dò quét UUID (Anti-IDOR).

3. **Kiến trúc Ghi Nhật ký Kiểm toán (`activity_logs`) ở Sprint 3:**
   - **Nhánh Atomic In-Transaction (`tx.activityLog.create`):** Áp dụng cho toàn bộ thao tác thay đổi trạng thái nghiệp vụ của Module 05 và Module 06 (`COMPANY_PROFILE_UPDATED_POST_APPROVAL`, `COMPANY_RELATIONSHIP_STATUS_UPDATED`, `COMPANY_CONTACT_CREATED/UPDATED/PRIMARY_CHANGED/DEACTIVATED`, `COMPANY_OWNERSHIP_TRANSFERRED`, `CREATE_JOB`, `UPDATE_JOB`, `UPDATE_PUBLISHED_JOB_DESCRIPTION`, `SUBMIT_JOB`, `RESUBMIT_JOB`, `APPROVE_JOB`, `REJECT_JOB`, `CLOSE_JOB`, `CLOSE_JOB_BY_CAREER_CENTER`, `AUTO_CLOSE_EXPIRED_JOB`). Nếu ghi Audit Log lỗi, toàn bộ transaction rollback, đảm bảo không có biến đổi trạng thái nào thiếu dấu vết.
   - **Nhánh Fail-Open (`AuditLogService.record`):** Áp dụng cho sự kiện đọc/cài đặt ở Module 03 (`STUDENT_VISIBILITY_CHANGE` và `VIEW_PUBLIC_STUDENT_PROFILE`). Đặc biệt, payload `newValues` của `VIEW_PUBLIC_STUDENT_PROFILE` chỉ lưu `{ viewerRole, viewerCompanyId, endpoint }`, tuân thủ nghiêm ngặt nguyên tắc không lưu PII sinh viên vào bảng log và không làm sập request `GET 200` nếu tầng log gặp sự cố tạm thời.

4. **Định tuyến Thông báo Doanh nghiệp & Khóa Lũy đẳng `eventKey` (Module 12 giao thoa Sprint 3):**
   - Hàm dùng chung `resolveCompanyNotificationRecipientUserIds(companyId)` (triển khai đồng nhất tại `CompanyService`, `JobService` và `JobAutoCloseService`) truy vấn toàn bộ `company_contacts` thỏa `companyId AND is_active = true AND user_id IS NOT NULL` kết hợp `users.status = 'ACTIVE'`, ưu tiên `is_primary DESC, created_at ASC`. Nhờ vậy, sau khi Admin thực hiện `transfer-ownership`, mọi thông báo `JOB_APPROVED`, `JOB_REJECTED`, `JOB_AUTO_CLOSED`, `JOB_CLOSED_BY_CAREER_CENTER` tự động định tuyến sang tài khoản HR mới thay vì bắn nhầm về tài khoản `created_by` cũ đã bị khóa.
   - Mọi thông báo phát ra sau khi transaction đã commit (fail-open `try/catch`) và gắn `eventKey` định danh duy nhất (ví dụ `JOB_SUBMIT:${job.id}:${submitStamp}`, `JOB_REVIEW:${job.id}:${reviewedAt.toISOString()}:APPROVED`, `JOB_AUTO_CLOSE:${job.id}:${deadlineLabel}`, `COMPANY_NAME_CHANGE_ALERT:${company.id}:${updatedAt}`) kết hợp Partial Unique Index `uq_notifications_user_event_key` và xử lý nuốt lỗi `P2002` trong `NotificationService` để chống tạo thông báo trùng tuyệt đối.

---

### 5.4. Cơ chế Kiểm soát Đồng thời & Giao dịch Nguyên tử (Concurrency & Transactions)

| Vị trí trong Mã nguồn | Cơ chế Transaction / Khóa đồng thời thực tế | Bài toán Race Condition được giải quyết |
| :--- | :--- | :--- |
| `CompanyService` (`createMyCompanyContact`, `updateMyCompanyContact`, `setPrimaryCompanyContact`, `deactivateMyCompanyContact`) | `prisma.$transaction` + `SELECT id FROM companies WHERE id = $1 FOR UPDATE` + Partial Unique Index `uq_company_contacts_primary_active` + bắt `P2002` trả `409`. | Ngăn hai request đồng thời tạo hoặc chuyển 2 Primary Contact cùng hoạt động cho một doanh nghiệp. |
| `CompanyService.transferCompanyOwnership` | `prisma.$transaction` + `SELECT id FROM companies WHERE id = $1 FOR UPDATE` + khóa `users.status = LOCKED` + gọi `authService.revokeUserSessions()` + tạo User/Contact mới. | Ngăn hai Admin bàn giao chồng chéo cùng một công ty và cắt đứt ngay lập tức phiên đăng nhập của đại diện HR cũ. |
| `CompanyService.uploadCompanyLogo` | Upload MinIO trước -> `prisma.$transaction` (`FOR UPDATE` trên `companies`, tạo `files`, cập nhật `logo_file_id`) -> `catch`: gọi `deleteLogoObjectBestEffort(uploaded.storageKey)` (Compensating Cleanup); thành công: xóa tệp logo cũ ngoài transaction. | Tránh giữ khóa DB trong lúc truyền mạng I/O lên MinIO và không để lại tệp mồ côi trên Object Storage nếu DB rollback. |
| `JobService` (`updateJob`, `submitJob`, `approveJob`, `rejectJob`, `closeJobByEmployer`, `closeJobByCareerCenter`) | Kết hợp **2 tầng khóa phòng thủ** trong `prisma.$transaction`:<br>1. Pessimistic Row Lock: `SELECT id FROM jobs WHERE id = $1::uuid FOR UPDATE`<br>2. Conditional Atomic Update: `tx.job.updateMany({ where: { id, status: expectedStatus }, data: ... })` — nếu `updated.count !== 1` ném ngay `409 Conflict` và rollback cả dòng `activity_logs`. | Chặn tuyệt đối kịch bản 2 cán bộ Career Center bấm `Approve` / `Reject` cùng lúc, hoặc Employer bấm `Close` đồng thời với Career Center / Cron Auto-close (chỉ đúng 1 tác nhân thắng `200`, tác nhân đến sau nhận `409`, không ghi đúp Audit Log). |
| `JobAutoCloseService.runAutoCloseExpiredJobs` | Cờ in-memory `isRunning` chống chồng tick trên cùng process + xử lý theo lô 100 bản ghi; **mỗi tin quá hạn chạy trong một `$transaction` ngắn độc lập** dùng `tx.job.updateMany({ where: { id: job.id, status: JobStatus.PUBLISHED, deadline: { not: null, lt: cutoffDate } } })`. | Không khóa bảng diện rộng; nếu giữa lúc quét danh sách và lúc đóng tin mà tin vừa bị đóng thủ công hoặc gia hạn, `count === 0` sẽ bỏ qua êm ái (`skippedRace`), không phát thông báo thừa. |
| `JobService.getCompanyJobSummary` (`TASK-S3-07c`) | `prisma.$transaction(..., { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })` bọc cả 4 truy vấn (`groupBy`, `count active`, `count expired`, `findMany recentJobs`). | Đảm bảo tổng `byStatus.PUBLISHED === publishedBreakdown.active + publishedBreakdown.expired` luôn khớp toán học trên cùng một snapshot MVCC ngay cả khi có tin vừa chuyển trạng thái xen giữa. |
| `JobDiscoveryService.createBookmark` (`TASK-S3-09`) | Thực thi `prisma.savedJob.create` **ngoài transaction** dựa trực tiếp vào `UNIQUE INDEX uq_saved_jobs_pair (student_id, job_id)` và bắt `error.code === 'P2002'` chuyển thành `409 Conflict`. | Tránh lỗi aborted transaction state (`25P02`) của PostgreSQL và xử lý gọn trường hợp sinh viên double-click nút Lưu tin ở mili-giây kế nhau. |

---

## PHẦN 6: HIỆN TRẠNG FRONTEND SPRINT 3 & KẾT QUẢ KIỂM THỬ (`*.spec.ts`)

### 6.1. Kiểm kê Toàn diện Routes, Pages, Guards & Trạng thái Tích hợp API trên Frontend (`frontend/src/app/router.tsx`)

> **Xác nhận đặc biệt về nhánh `/admin/*`:** Trong `frontend/src/app/router.tsx` (dòng 174), toàn bộ nhánh `/admin/*` **ĐÃ ĐƯỢC BỌC** bởi `<ProtectedWorkspaceGuard allowedRoles={["SYSTEM_ADMIN"]} />` nằm bên trong `<ProtectedWorkspaceGuard />` (kiểm tra đăng nhập & ép đổi mật khẩu lần đầu `mustChangePassword`). Sự khác biệt mã vai trò giữa Backend (`ADMIN`) và Frontend (`SYSTEM_ADMIN`) đã được xử lý đồng bộ hai chiều qua hàm `normalizeAdminRole()` trong `frontend/src/features/auth/utils/authSession.ts`. Tuy nhiên, nội dung 3 trang `/admin/users`, `/admin/roles`, `/admin/audit` hiện vẫn là thẻ `<div>` placeholder tĩnh và chưa có màn hình UI cho API `POST /api/v1/admin/companies/:id/transfer-ownership`.

| Nhóm Vai trò & Guard (`router.tsx`) | Đường dẫn Route (Path) | Layout / Page & Component chính | Module | Hiện trạng tích hợp API thực tế |
| :--- | :--- | :--- | :---: | :--- |
| **Student**<br>`ProtectedWorkspaceGuard` *(2 route khám phá cho phép user đã đăng nhập; các route cá nhân khóa `allowedRoles={["STUDENT"]}`)* | `/student/jobs` | `AppLayout(STUDENT)` -> `StudentJobsPage` -> `JobDiscoveryPage` (`JobFilterBar`, `PublicJobCard`) | **M07** | `[IMPLEMENTED]` — Đã nối thật `GET /api/v1/jobs`, `GET /api/v1/jobs/companies` và toggle `POST/DELETE /api/v1/jobs/:jobId/bookmark`, đồng bộ URL query params. |
| **Student** | `/student/jobs/:jobId` | `AppLayout(STUDENT)` -> `StudentJobDetailPage` | **M07** | `[IMPLEMENTED]` — Đã nối thật `GET /api/v1/jobs/:id` & Bookmark; **nút "Ứng tuyển ngay" đang `disabled` chủ đích chờ Module 08 (Sprint 4)**. |
| **Student** (`allowedRoles={["STUDENT"]}`) | `/student/saved-jobs` | `AppLayout(STUDENT)` -> `StudentSavedJobsPage` | **M07 (P1)** | `[IMPLEMENTED]` — Đã nối thật `GET /api/v1/jobs/bookmarks`, hiển thị 4 badge `availabilityStatus` (`OPEN`, `CLOSED`, `EXPIRED`, `UNAVAILABLE`) và bỏ lưu kèm Undo Toast. |
| **Student** (`allowedRoles={["STUDENT"]}`) | `/student/profile` | `AppLayout(STUDENT)` -> `StudentProfilePage` | **M02 / M03** | `[IMPLEMENTED]` — Đã nối đầy đủ CRUD hồ sơ, CV, Avatar và công tắc `PATCH /api/v1/students/me/visibility`. |
| **Student** (`allowedRoles={["STUDENT"]}`) | `/student/applications`, `/student/interviews`, `/student/notifications` | Đang trỏ tạm về `StudentJobsPage` *(riêng chuông thông báo đã hoạt động trên Header `AppLayout`)* | M08 / M10 / M12 | `[PLANNED]` — Route giữ chỗ trên Sidebar chờ Sprint 4. |
| **Employer**<br>`allowedRoles={["EMPLOYER"]}` | `/employer/profile` | `AppLayout(EMPLOYER)` -> `EmployerProfilePage` + **`CompanyContactsPanel`** | **M04 / M05** | `[IMPLEMENTED]` — Đã nối đầy đủ `GET/PATCH /api/v1/companies/me`, upload logo, khóa ô `taxCode` sau `APPROVED`, cảnh báo hậu kiểm khi sửa tên công ty, và trọn bộ CRUD + Set Primary + Soft-deactivate danh bạ `company_contacts`. |
| **Employer**<br>`allowedRoles={["EMPLOYER"]}` | `/employer/jobs`<br>`/employer/jobs/new`<br>`/employer/jobs/:jobId`<br>`/employer/jobs/:jobId/edit` | `AppLayout(EMPLOYER)` -> `EmployerJobsPage`, `EmployerJobCreatePage`, `EmployerJobDetailPage`, `EmployerJobEditPage` (`JobForm`, `JobStatusBadge`, `CloseJobConfirmModal`) | **M06** | `[IMPLEMENTED]` — Đã nối đầy đủ 6 API `/api/v1/employer/jobs*`; form edit tự khóa toàn bộ trường ngoài `description` khi tin đang `PUBLISHED` còn hạn và chặn sửa khi `PENDING_APPROVAL`/`CLOSED`/`isExpired`. |
| **Employer**<br>`allowedRoles={["EMPLOYER"]}` | `/employer/candidates`<br>`/employer/candidates/:studentId` | `AppLayout(EMPLOYER)` -> `CareerProfilesPage`, `CareerProfileDetailPage` (`CareerProfileCard`, `CareerProfileFilterBar`) | **M03** | `[IMPLEMENTED]` — Danh sách gọi `GET /api/v1/employer/student-profiles`; trang chi tiết 2 cột read-only hiện gọi `GET /api/v1/career-profiles/:studentId` (hoạt động đúng, kiểm tra `APPROVED` & ghi audit `VIEW_PUBLIC_STUDENT_PROFILE`). |
| **Employer**<br>`allowedRoles={["EMPLOYER"]}` | `/employer/dashboard`, `/employer/pipeline`, `/employer/interviews`, `/employer/notifications` | `EmployerPipelinePage` (Mock Kanban UI tĩnh có banner thông báo dữ liệu mẫu) | M09 / M10 / M14 | `[PLANNED]` — Giao diện mẫu giữ chỗ chờ API Kanban & Phỏng vấn ở Sprint 4. |
| **Career Center**<br>`allowedRoles={["CAREER_CENTER"]}` | `/career-center/companies`<br>`/career-center/companies/:companyId`<br>*(kèm redirect từ `/career-center/crm/*`)* | `AppLayout(CAREER_CENTER)` -> `CrmCompaniesPage`, `CrmCompany360Page` (`UpdateRelationshipModal`, `CrmContactDetailDrawer`) | **M05** | `[IMPLEMENTED]` — Đã nối thật `GET /api/v1/career-center/companies`, `GET .../:id/360`, `GET .../:id/contacts/:contactId`, `PATCH .../:id/relationship`; hiển thị 4 khối `READY` và trạng thái chờ cho 3 khối `NOT_IMPLEMENTED`. |
| **Career Center**<br>`allowedRoles={["CAREER_CENTER"]}` | `/career-center/approvals/jobs`<br>`/career-center/approvals/jobs/:jobId` | `AppLayout(CAREER_CENTER)` -> `CareerCenterJobApprovalsPage`, `CareerCenterJobReviewDetailPage` | **M06** | `[IMPLEMENTED]` — Đã nối đầy đủ 5 API `/api/v1/career-center/jobs*` (hàng đợi, lọc `ALL` trạng thái, đối chiếu lý do từ chối cũ khi resubmit, `Approve`, `Reject` bắt buộc lý do, `Close` kèm lý do tùy chọn & lịch sử đóng tin). |
| **Career Center**<br>`allowedRoles={["CAREER_CENTER"]}` | `/career-center/students`<br>`/career-center/students/:studentId` | `AppLayout(CAREER_CENTER)` -> `CareerProfilesPage`, `CareerProfileDetailPage` | **M03** | `[IMPLEMENTED]` — Đã nối thật `GET /api/v1/career-profiles` và `GET /api/v1/career-profiles/:studentId`. |
| **Career Center**<br>`allowedRoles={["CAREER_CENTER"]}` | `/career-center/dashboard`, `/career-center/events`, `/career-center/reports` | `CareerCenterCrmPage` (Mock dashboard tĩnh) | M11 / M13 / M14 | `[PLANNED]` — Giữ chỗ chờ Sprint 5–6. |
| **System Admin**<br>`allowedRoles={["SYSTEM_ADMIN"]}` | `/admin/users`, `/admin/roles`, `/admin/audit` | `AppLayout(SYSTEM_ADMIN)` -> Các thẻ `<div>` tiêu đề placeholder | M01 / M05 / M15 | `[PARTIAL]` — Đã gắn Guard bảo vệ route theo vai trò, nhưng chưa xây dựng giao diện quản trị & chưa có màn hình gọi API `transfer-ownership`. |

---

### 6.2. Kiểm kê Các Tệp Kiểm thử (`*.spec.ts`, `*.e2e-spec.ts`) & Kết quả Chạy Thực tế

#### A. Kết quả Chạy Thực tế Unit Tests (`npm.cmd test -- --runInBand` tại `backend/`)
- **Tổng kết toàn bộ Backend:** **12 Test Suites** (**10 PASSED**, **2 FAILED**) | **161 Tests** (**132 PASSED**, **29 FAILED**) | Thời gian chạy: `47.987s` (chỉ đọc và chạy kiểm thử, tuyệt đối không chỉnh sửa mã nguồn).

| STT | Tệp Kiểm thử (`backend/src/...`) | Phân hệ | Kết quả Thực tế | Thống kê Kịch bản Kiểm thử trong Tệp |
| :-: | :--- | :---: | :---: | :--- |
| 01 | `modules/job/services/job.service.spec.ts` | **Module 06** | **PASS** | Kiểm thử toàn diện vòng đời `createJob`, `updateJob` (kể cả sửa `description` khi `PUBLISHED`, xóa lương/deadline về `null`, `salaryMin = 0`), `submitJob` / `resubmit`, `approveJob`, `rejectJob`, `closeJobByEmployer`, `closeJobByCareerCenter`, `evaluateJobApplicationEligibility`, `getCompanyJobSummary` (ẩn 3 cột kiểm duyệt) và xử lý race condition `updateMany.count === 0` (`409`). |
| 02 | `modules/job/services/job-auto-close.service.spec.ts` | **Module 06** (`TASK-S3-07`) | **PASS** *(8/8 tests)* | Kiểm thử ranh giới `23:59:59` vs `00:00:00` theo `Asia/Ho_Chi_Minh` (UTC+7), quét nhiều batch, bỏ qua tin `deadline = null`, `skippedRace` khi `updateMany.count === 0`, khóa `isRunning` chống chồng tick `@Cron`, ghi `AUTO_CLOSE_EXPIRED_JOB` (`actorUserId: null`) và gửi thông báo `JOB_AUTO_CLOSED` fail-open. |
| 03 | `modules/job/services/job-discovery.service.spec.ts` | **Module 07** (`TASK-S3-08/09`) | **PASS** *(26/26 tests)* | Kiểm thử `searchPublicJobs` (3 điều kiện mở công khai, tìm không dấu `unaccent`, lọc kỹ năng OR, giao thoa khoảng lương `COALESCE`, ẩn 3 cột kiểm duyệt, cờ `isSaved`), `getPublicJobDetail` (trả `404` đồng nhất cho tin đóng/nháp/hết hạn/công ty `SUSPENDED`), `searchPublicCompanies` (`activeJobCount`) và trọn bộ Bookmark P1 (4 mức `availabilityStatus`, bắt `P2002 -> 409`, bỏ lưu tin đã đóng). |
| 04 | `modules/student/services/public-student-profile.spec.ts` | **Module 03** (`TASK-S3-10/10a`) | **FAIL** *(11 passed, 1 failed)* | 11/12 test PASS (chặn Employer chưa `APPROVED` `403`, trả `404` cho `GRADUATED`/`SUSPENDED`/ẩn/user `LOCKED`, không lộ 9 nhóm PII, không để lộ `projectUrl` bị hỏng số, ghi audit `VIEW_PUBLIC_STUDENT_PROFILE` fail-open không chứa PII).<br>**1 test FAIL (dòng 293):** Kịch bản `masks PII leaked inside short fields...` kỳ vọng chuỗi `'Backend Intern hr***@company.vn'`, nhưng `maskEmailAddress` trong `data-masking.util.ts` quy định `localPart.length <= 2 ? localPart.slice(0, 1) : localPart.slice(0, 2)` nên `"hr"` (2 ký tự) trả ra `'Backend Intern h***@company.vn'`. *(Ngoài ra phát hiện thêm 1 lỗi gõ phím tiềm ẩn ở dòng 24 `data-masking.util.ts`: `atIndex === trimmed.length - 10` thay vì `- 1`, làm các email có phần `@domain` dài đúng 10 ký tự như `@gmail.com` bị thay cả cụm thành `'***'`)*. |
| 05 | `modules/company/services/company.service.spec.ts` | **Module 04 / 05** | **FAIL** *(0 passed, 28 failed — lỗi DI setup)* | File gồm 28 kịch bản unit test viết từ Sprint 2 cho Module 04 (`getMyCompanyProfile`, `updateMyCompanyProfile`, `uploadCompanyLogo`, `submitOrResubmitVerificationRequest`, `verifyCompany`...).<br>**Nguyên nhân FAIL đồng loạt khi khởi tạo `TestingModule`:** Ở `TASK-S3-03d`, `CompanyService` được tiêm thêm dependency thứ 4 là `@Inject(forwardRef(() => AuthService))` để phục vụ `transferCompanyOwnership`, nhưng `Test.createTestingModule` trong `company.service.spec.ts` chưa được bổ sung mock provider cho `AuthService` (và chưa viết thêm unit test mới cho CRUD `company_contacts`, `relationship_status`, `360`, `transferCompanyOwnership`). |
| 06–12 | 7 suites nền tảng khác (`student-validation.spec.ts`, `student-date-range.spec.ts`, `application-orchestrator.service.spec.ts`, `security.guards.spec.ts`, `http-exception.filter.spec.ts`, `audit-log.service.spec.ts`, `app.controller.spec.ts`) | Modules 01, 02, 15 & Core Guards | **PASS** *(7/7 suites)* | Toàn bộ kiểm thử Guards RBAC, Exception Filter, Audit Data Scrubbing, Google SSO / Student Orchestrator và Student DTO Validation đều PASS 100%. |

#### B. Hiện trạng E2E Tests (`backend/test/*.e2e-spec.ts`) & Postman Test Plan
1. **Kết quả thực thi `npm.cmd run test:e2e -- --runInBand`:** Dừng ở bước khởi tạo kết nối với mã lỗi `PrismaClientInitializationError (P1001: Can't reach database server at localhost:5432)` do dịch vụ Docker PostgreSQL không bật sẵn trong phiên máy trạm hiện tại.
2. **Kiểm toán tĩnh tệp `backend/test/job-module06.e2e-spec.ts` (`[IMPLEMENTED]` — 6 kịch bản tích hợp & đồng thời trên PostgreSQL thật):**
   - Kịch bản 1: RBAC Guard, Anti-IDOR giữa 2 công ty và DTO Whitelist / `EmptyBodyPipe` trên toàn bộ endpoints Module 06.
   - Kịch bản 2: Ghi nhận `salaryMin = 0` và cập nhật xóa `salaryMin`, `salaryMax`, `deadline` về đúng `SQL NULL`.
   - Kịch bản 3: Kiểm chứng `JobService.getCompanyJobSummary` tính đúng `active`/`expired` theo UTC+7 và ẩn hoàn toàn 3 trường kiểm duyệt nội bộ.
   - Kịch bản 4: Bắn song song `Promise.all` hai lệnh `approve` (hoặc `approve` đối đầu `reject`) từ 2 cán bộ Career Center -> đúng 1 request `200`, 1 request `409`, chỉ sinh đúng 1 dòng `activity_logs`.
   - Kịch bản 5: Bắn song song hai lệnh `close` (Career Center vs Career Center và Career Center vs Employer) -> đúng 1 request `200`, 1 request `409`.
   - Kịch bản 6: Đua đồng thời giữa HTTP `close` và `JobAutoCloseService.runAutoCloseExpiredJobs()`, cũng như 2 tiến trình scheduler chạy song song -> không ghi đúp `AUTO_CLOSE_EXPIRED_JOB`.
3. **Các phân hệ chưa có tệp `*.e2e-spec.ts` tự động:** Modules **03, 05, 07** hiện chưa có file Jest E2E tự động trong `backend/test/` (mới có tài liệu kịch bản kiểm thử thủ công/Postman chi tiết `docs/testing/POSTMAN_API_TEST_PLAN_MODULES_03_06_07.md` cho Modules 03, 06, 07).

---

## PHẦN 7: CHECKLIST ĐIỂM CẦN ĐỒNG BỘ TRƯỚC KHI VIẾT TOÀN VĂN CHƯƠNG 3

### 7.1. Danh mục Tài liệu Đặc tả & Mã nguồn Kiểm thử Nên Đồng bộ Trước khi Đưa Vào Khóa luận

1. **Đồng bộ `docs/DATABASE_ARCHITECTURE_SPECIFICATION.md` v1.1.0 với Schema thực tế (6 mục ưu tiên cao nhất cho Chương 3):**
   - **Mục §3.4 (`user_roles`):** Bổ sung cột `assigned_by UUID NULL` và khóa ngoại `REFERENCES users(id) ON DELETE SET NULL`.
   - **Mục §3.6 (`student_masters`):** Bổ sung 2 cột `citizen_id VARCHAR(20) NULL` (`UNIQUE uq_student_masters_citizen_id`) và `date_of_birth DATE NULL` để khớp với `schema.prisma` và `SRS_Module_02`.
   - **Mục §3.7 (`students`):** Bổ sung cột `gpa DECIMAL(3,2) NULL`.
   - **Mục §3.26 (`notifications`):** Chỉnh lại kích thước 3 cột theo migration thật (`type VARCHAR(60)`, `title VARCHAR(255)`, `event_key VARCHAR(150)`), tên constraint `chk_notifications_read_consistency` và bổ sung `idx_notifications_user_created`.
   - **Mục §3.29 (`activity_logs`):** Chỉnh lại theo migration thật (`resource_type VARCHAR(100) NOT NULL`, `resource_id VARCHAR(100) NULL`, `ip_address VARCHAR(45) NULL`, bỏ cột `user_agent` hoặc ghi chú rõ là thuộc lộ trình mở rộng).
   - **Mục §4.2 & §6.2:** Đổi tên `uq_student_default_cv` thành tên thật `uq_student_cvs_single_default`; ghi chú rõ PostgreSQL 16 dùng hàm lõi `gen_random_uuid()` nên chỉ cần bật extension `unaccent` (không cần `pgcrypto`), và cập nhật `README.md` từ "28 thực thể" thành **29 thực thể**.
2. **Đồng bộ các tài liệu SRS trước Sprint 4:**
   - **`SRS_Module_06_Job_Management.md` §9:** Cập nhật bảng API Endpoints từ đường dẫn nháp `/jobs/*` sang đường dẫn chính thức `/api/v1/employer/jobs/*` và `/api/v1/career-center/jobs/*`.
   - **`SRS_Module_08_Application_v1.2.0.md` §10.2 vs DB Spec §3.20:** Chốt thống nhất tên cột bảng `application_cv_snapshots` (`file_id`, `file_name`, `sha256_hash`, `snapshot_at`) trước khi tạo migration đầu tiên của Sprint 4.
   - **`DATABASE_ARCHITECTURE_SPECIFICATION.md` §3.24 (`crm_interactions`):** Bổ sung dòng `CONSTRAINT fk_crm_interactions_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL` vào khối SQL mẫu.
   - **`Scope_Project_WebCRM.md` §9:** Cập nhật trạng thái Frontend của `MOD-03` và `MOD-07` sang hoàn thành.
3. **Hai bản vá nhỏ ở tầng Code / Unit Test nên xử lý ở đầu Sprint 4 (không ảnh hưởng thiết kế ERD Chương 3):**
   - Bổ sung mock provider `{ provide: AuthService, useValue: { registerEmployerForTransfer: jest.fn(), revokeUserSessions: jest.fn() } }` vào `backend/src/modules/company/services/company.service.spec.ts` để khôi phục 28 unit tests PASS.
   - Sửa lỗi gõ phím `trimmed.length - 10` -> `trimmed.length - 1` tại dòng 24 tệp `backend/src/common/utils/data-masking.util.ts` và đồng bộ kỳ vọng test 2 ký tự local-part (`h***@company.vn`) trong `public-student-profile.spec.ts`.

---

### 7.2. Danh sách Open Questions & Hạng mục P1 / P2 Chưa Triển khai (Ghi nhận Trung thực cho Biên bản Sprint 3)

| Mã / Phân hệ | Nội dung Hạng mục Tồn đọng / Quyết định Mở | Trạng thái hiện tại | Lộ trình xử lý dự kiến |
| :--- | :--- | :---: | :--- |
| **M07 -> M08 (`Apply CTA`)** | Nút **"Ứng tuyển ngay"** trên màn hình chi tiết việc làm sinh viên (`/student/jobs/:jobId`) và cờ `hasApplied`. | Đang khóa `disabled` chủ đích trên UI; Backend M06 đã chuẩn bị sẵn hàm `JobService.evaluateJobApplicationEligibility()`. | **Sprint 4 — Module 08** (`applications` + `application_cv_snapshots`). |
| **M05 + M06 (`Company 360° — Khối jobs`)** | Khối `jobs` trong `GET /api/v1/career-center/companies/:id/360` vẫn trả `status: 'NOT_IMPLEMENTED'` (kèm `navigationLink: '/career-center/jobs?companyId=...'` lệch với route FE `/career-center/approvals/jobs`), dù `JobService.getCompanyJobSummary()` (`TASK-S3-07c`) đã code xong. | Chưa inject `JobModule` / `JobService` vào `CompanyService.getCompany360ForCareerCenter`. | Nối trực tiếp ở đầu **Sprint 4** cùng lúc với khối `recruitment` (Modules 08–10); khối `crmEngagement` nối ở **Sprint 5** (Module 11). |
| **M05 (`UI Admin Ownership Transfer`)** | Backend đã hoàn chỉnh `POST /api/v1/admin/companies/:id/transfer-ownership`, nhưng nhánh Frontend `/admin/*` mới chỉ là các thẻ placeholder. | Chưa có giao diện Web cho Admin thực hiện bàn giao tài khoản doanh nghiệp (hiện gọi qua Swagger/Postman). | Bổ sung cùng màn hình Quản trị hệ thống (**Module 01/15 UI** ở Sprint 5–6). |
| **M05 (`Multi-user HR Accounts — P1`)** | Cho phép một doanh nghiệp có nhiều tài khoản HR cùng đăng nhập song song (`company_contacts.user_id` cho nhiều nhân sự). | P0 hiện vận hành theo mô hình **1 tài khoản Employer active / doanh nghiệp** (danh bạ hỗ trợ nhiều `company_contacts` CRM nhưng các liên hệ phụ có `user_id = NULL`; hàm định tuyến thông báo đã viết sẵn cho mảng nhiều `user_id`). | Giữ ở mức **P1 mở rộng sau MVP** (cấu trúc CSDL `company_contacts` đã tương thích sẵn, không cần sửa bảng). |
| **M06 (`OQ-JOB-05 — Quyền JOB_CLOSE & Mở lại tin CLOSED`)** | Tách mã quyền nguyên tử `JOB_CLOSE` riêng khỏi `JOB_UPDATE`/`JOB_APPROVE` và tính năng Reopen/Clone tin `CLOSED`. | Đóng tin P0 là **một chiều vĩnh viễn** (`PUBLISHED -> CLOSED`); Employer dùng `JOB_UPDATE`, Career Center dùng `JOB_APPROVE`. | Giữ nguyên cho MVP để bảo toàn tính toàn vẹn thống kê đợt tuyển dụng; chỉ xem xét `Clone Job` ở P2. |
| **M04 + M06 (`Company SUSPENDED Policy`)** | Khi doanh nghiệp bị chuyển sang `SUSPENDED`, có tự động chuyển toàn bộ tin `PUBLISHED` của công ty đó sang `CLOSED` hay không? | Hiện tại **không tự động đổi cột `jobs.status` sang `CLOSED`**, nhưng cả `JobDiscoveryService` (M07) và `evaluateJobApplicationEligibility` đều kiểm tra `company.verificationStatus === 'APPROVED'`, nên tin lập tức **ẩn khỏi cổng tìm việc công khai**, Bookmark hiện `UNAVAILABLE`, khóa nộp đơn mới, đồng thời Career Center hoặc chính Employer vẫn gọi API `close` thủ công được. | Chính sách hiện tại an toàn (nếu gỡ `SUSPENDED` về `APPROVED`, các tin còn hạn không bị mất trạng thái `PUBLISHED`); cần ghi rõ quy tắc này trong Chương 3/Chương 4. |
| **M01 / M06 (`ADMIN giữ quyền JOB_SEARCH`)** | Vai trò `ADMIN` thuần kỹ thuật có nên giữ quyền `JOB_SEARCH` trong `seed.ts` hay không? | `seed.ts` hiện vẫn gán `JOB_SEARCH` cho `ADMIN`. | Quyết định nhỏ: có thể giữ để Admin kiểm tra vận hành cổng việc làm hoặc gỡ khỏi `seed.ts` nếu muốn tách biệt tuyệt đối vai trò kỹ thuật. |
| **QA (`E2E Automation cho M03, M05, M07`)** | Tự động hóa kiểm thử tích hợp Jest Supertest (`*.e2e-spec.ts`) trên PostgreSQL thật cho Modules 03, 05, 07 tương tự `job-module06.e2e-spec.ts`. | Mới có E2E tự động cho M06 + tài liệu Postman Test Plan chi tiết cho M03, M06, M07. | Bổ sung vào bộ regression E2E ở **Sprint 4 / Sprint 6**. |
