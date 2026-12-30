# MODULE 03: STUDENT CAREER DISCOVERY

- **Mã module:** `CRM-SRS-03`
- **Dự án:** Web CRM Sinh viên – Doanh nghiệp
- **Phân loại:** SRS – Software Requirements Specification
- **Phiên bản:** `1.1.0`
- **Trạng thái:** `Đã triển khai Backend & Frontend (TASK-S3-10, TASK-S3-10a + nhánh Job tại Module 07 TASK-S3-08/09)` — *Đã hoàn thiện UI bộ lọc mở rộng, `/employer/candidates`, `/career-center/students`, trang chi tiết 2 cột read-only và đồng bộ `/employer/student-profiles`; luồng Apply từ Job Detail chờ Module 08.*
- **Priority:** `P0/P1`

## 1. TỔNG QUAN

Module Student Career Discovery cung cấp lớp chức năng khám phá cơ hội nghề nghiệp trong Web CRM, gồm hai hướng:

1. Employer/Recruiter và Career Center tìm kiếm, lọc, xem Career Profile công khai của Student.
2. Student tìm kiếm, lọc, xem Job đang tuyển; Bookmark Job là P1.

Module 3 **không sở hữu dữ liệu gốc** của Student Profile hoặc Job. Module sử dụng dữ liệu được phép truy cập từ các module sở hữu dữ liệu.

### 1.1. Phạm vi

| Chức năng | Priority |
|---|---:|
| Tìm kiếm Career Profile công khai | P0 |
| Lọc Career Profile | P0 |
| Xem Career Profile | P0 |
| Tìm kiếm Job | P0 |
| Lọc Job | P0 |
| Xem Job Detail | P0 |
| Bookmark Job | P1 |
| Xem Saved Jobs | P1 |
| Remove Bookmark | P1 |

Nguồn requirement chính: `FR-STU-04` (công tắc hiển thị), `FR-STU-05` / `FR-SCD-01`, `FR-SCD-02` P0 và `FR-JDISC-01..03` (trước đây gọi `FR-JOB-05` P0, `FR-JOB-06` P1).

### 1.2. Ngoài phạm vi

- AI matching/recommendation.
- Semantic search, skill gap analysis, RAG assistant.
- AI tự động quyết định tuyển/loại ứng viên.
- Realtime chat, video interview.
- SSO/SIS integration.
- Social network nghề nghiệp.

## 2. ACTORS VÀ QUYỀN

| Actor | Quyền nghiệp vụ |
|---|---|
| **Student** | Tìm kiếm/lọc/xem Job công khai (`JOB_SEARCH`); Bookmark Job P1 (`JOB_BOOKMARK`); bật/tắt `career_profile_visibility` của chính mình (`PATCH /api/v1/students/me/visibility`). **Bị chặn `403 Forbidden`** ở cả 4 route tra cứu Career Profile. |
| **Employer/Recruiter** | Role `EMPLOYER` có quyền `STUDENT_PROFILE_READ` **và doanh nghiệp bắt buộc có `companies.verification_status = 'APPROVED'`** (`403` nếu `PENDING` / `REJECTED` / `SUSPENDED` hoặc contact ngừng hoạt động) để tìm kiếm/lọc/xem Career Profile công khai; có quyền `JOB_SEARCH` xem Job công khai. |
| **Career Center** | Role `CAREER_CENTER` có quyền `STUDENT_PROFILE_READ` (không cần `company_contacts`) để tìm kiếm/lọc/xem Career Profile công khai toàn trường; có quyền `JOB_SEARCH`. |
| **System Admin (`ADMIN`)** | Quản lý tài khoản và RBAC; **không có quyền `STUDENT_PROFILE_READ` nên bị chặn `403 Forbidden`** ở cả 4 route Career Profile Discovery. *(Ghi chú thực tế từ `backend/prisma/seed.ts`: `ADMIN` hiện vẫn được giữ quyền `JOB_SEARCH` ở nhánh `GET /api/v1/jobs`, không có `JOB_BOOKMARK`.)* |

Backend phải enforce authorization. Frontend không được là nơi quyết định quyền truy cập cuối cùng.

## 3. MODULE BOUNDARY

```text
CompanyModule (CompanyService: APPROVED check & resolveLogoUrl)
        ^
        | (1-way dependency)
StudentModule (Career Profile Discovery: EmployerStudentProfileController,
               CareerProfileController, StudentService)
        +
JobModule     (Job Discovery & Bookmark P1: JobDiscoveryController,
               JobDiscoveryService — đồng bộ Module 07)
```

- **Phân bổ kiến trúc thực tế (không tạo `CareerDiscoveryModule` riêng):** Module 03 là module logic gồm 2 nhánh:
  1. *Career Profile Discovery:* đặt trong **`StudentModule`** (`backend/src/modules/student/student.module.ts`, import `CompanyModule` — đồ thị phụ thuộc một chiều, không circular dependency).
  2. *Job Discovery & Bookmark (P1):* đặt trong **`JobModule`** (`backend/src/modules/job/job.module.ts`, import `PrismaModule`, `CompanyModule`, `NotificationModule`; controller/service tách biệt tại `JobDiscoveryController` / `JobDiscoveryService`, đồng bộ Module 07 — `TASK-S3-08`, `TASK-S3-09`).
- Student Profile (`StudentModule`) sở hữu dữ liệu `students`, `student_skills`, `student_experiences`, `student_projects`, `student_cvs`.
- Job Management (`JobModule`) sở hữu `jobs`, `job_skills` và bảng `saved_jobs` (Bookmark P1).
- Application (`ApplicationModule`) sở hữu Application và Recruitment Pipeline (Module 08).
- **Lưu ý minh bạch về ranh giới SQL:** Việc xác thực doanh nghiệp `APPROVED` đi qua `CompanyService` (`resolveEmployerCompanyIdOrThrow`, `canCompanyRecruit` và `resolveLogoUrl`), tuy nhiên câu truy vấn tìm kiếm 2 bước ở tầng đọc dùng `$queryRaw` tham số hóa `INNER JOIN` trực tiếp `public.students` + `public.users` + `public.student_masters` (và nhánh Job Discovery `INNER JOIN` `public.jobs` + `public.companies`) để hỗ trợ tìm kiếm tiếng Việt không dấu `unaccent` và phân trang 1 lượt. Đây là **đánh đổi hiệu năng có kiểm soát (Read-only SQL)** thay vì tuyên bố tuyệt đối không đọc chéo bảng.

## 4. CAREER PROFILE DISCOVERY

### 4.1. FR-DISC-01 – Tìm kiếm Career Profile công khai

**Priority:** P0  
**Actor:** Employer/Recruiter (`EMPLOYER` thuộc công ty `APPROVED`); Career Center (`CAREER_CENTER`).

**Preconditions**
- Actor đã đăng nhập với JWT hợp lệ (`users.status = 'ACTIVE'`).
- Actor có quyền `STUDENT_PROFILE_READ` (và nếu là `EMPLOYER`, doanh nghiệp của actor bắt buộc có `companies.verification_status = 'APPROVED'` và contact `is_active = TRUE`).
- Sinh viên đáp ứng đồng thời **3 chốt điều kiện hiển thị bắt buộc**:
  1. `students.career_profile_visibility = TRUE` (kiểu `Boolean`, mặc định `false` — không phải chuỗi `'PUBLIC'`).
  2. `users.status = 'ACTIVE'` (ẩn tài khoản `LOCKED`, `INACTIVE`).
  3. `student_masters.status IN (DISCOVERABLE_STUDENT_STATUSES)` — **Quyết định 2C:** Trong MVP chỉ mở `[StudentStatus.ACTIVE]` (do email `@student.agu.edu.vn` có thể hết hạn sau tốt nghiệp và hệ thống chưa tích hợp SIS); thiết kế hằng số cấu hình để sẵn sàng mở rộng `StudentStatus.GRADUATED` về sau khi có chính sách cựu sinh viên.

**Functional Requirement**
Cho phép tìm kiếm Career Profile công khai theo từ khóa tiếng Việt không dấu (`unaccent`, tự động escape `\`, `%`, `_`) và phân trang/sắp xếp an toàn.

**Main Flow**
1. Actor mở cổng tìm kiếm hồ sơ ứng viên.
2. Nhập `keyword` (`<= 200` ký tự) và/hoặc các tham số lọc, phân trang (`page`, `limit`), sắp xếp (`sortBy`, `sortOrder`).
3. Gửi request tới `GET /api/v1/employer/student-profiles` hoặc `GET /api/v1/career-profiles`.
4. Backend kiểm tra Guard (`JWT`, `@Roles`, `@RequirePermissions('STUDENT_PROFILE_READ')`), riêng `EMPLOYER` kiểm tra công ty `APPROVED` qua `CompanyService`.
5. Thực thi truy vấn 2 bước (`executePublicStudentProfileSearch`):
   - **Bước 1 (Raw SQL tham số hóa):** Gắn 3 điều kiện hiển thị bắt buộc, đếm `total` và lấy danh sách UUID theo trang; `keyword` tìm không dấu trên `sm.full_name`, `sm.major`, `sm.faculty`, `student_skills.skill_name`, `student_experiences` (`company_name`, `position`) và `student_projects` (`name`, `role`, `technologies`). **Cố tình không quét `s.display_name`, `s.bio`, `se.description`, `sp.description`** để chống dò ngược PII đã che mờ (Search Oracle Attack).
   - **Bước 2 (Prisma `findMany` + Allowlist + Masking):** Tải dữ liệu theo `PUBLIC_STUDENT_PROFILE_SELECT`, tái khẳng định 3 điều kiện hiển thị (chống race condition), giữ đúng thứ tự Bước 1, sinh Presigned URL 1 giờ cho avatar và chạy Data Masking lớp 2 (`maskPiiInFreeText`).
6. Trả danh sách kết quả công khai (không ghi `activity_logs` ở API tìm kiếm để tránh phình bảng log).

**Alternative Flow**
- Không nhập điều kiện: trả danh sách Career Profile công khai theo phân trang mặc định (`page = 1`, `limit = 10`, sắp xếp `updatedAt DESC, id DESC`).
- Không có kết quả: trả danh sách rỗng (`items: []`, `meta.total = 0`).

**Exception Flow**
- Chưa đăng nhập / Token hết hạn: `401 Unauthorized`.
- Sai role (`STUDENT`, `ADMIN`), thiếu `STUDENT_PROFILE_READ`, hoặc công ty chưa `APPROVED` (`PENDING`/`REJECTED`/`SUSPENDED`): `403 Forbidden`.
- Tham số query rỗng hoặc sai kiểu/giới hạn (kiểm tra bằng `getRawQueryValue`): `400 Bad Request`.

**Business Rules**
- Chỉ hồ sơ thỏa mãn đồng thời 3 điều kiện công khai mới xuất hiện.
- Không quét văn bản tự do (`display_name`, `bio`, `description`) khi tìm kiếm `keyword`.
- Tuyệt đối không trả dữ liệu riêng tư (`phone`, `email`, `address`, `dateOfBirth`, `gender`, `gpa`, `studentCode`, `citizenId`, `student_cvs`, `storageKey`).

**Acceptance Criteria**
- Kết quả chỉ chứa sinh viên thỏa cả 3 điều kiện (`visibility = TRUE`, `user = ACTIVE`, `student_master = ACTIVE`).
- Từ khóa không dấu/có dấu và ký tự `%`, `_` tìm kiếm chính xác; từ khóa trùng PII trong `bio`/`description`/`display_name` không làm lộ hồ sơ (chống Search Oracle Attack).
- Không rò rỉ dữ liệu riêng tư; actor thiếu quyền hoặc công ty chưa `APPROVED` bị chặn `403 Forbidden`.

### 4.2. FR-DISC-02 – Lọc, Phân trang và Sắp xếp Career Profile

**Priority:** P0  
**Actor:** Employer/Recruiter (`EMPLOYER` công ty `APPROVED`); Career Center (`CAREER_CENTER`).

Tham số truy vấn được hỗ trợ trong `PublicCareerProfileQueryDto`:
- `page` (số nguyên `1..100000`, mặc định `1`), `limit` (số nguyên `1..100`, mặc định `10`).
- `keyword` (`<= 200`, tìm không dấu trên các trường có cấu trúc nêu tại `FR-DISC-01`).
- `major` (`<= 150`, tìm không dấu trên `sm.major`).
- `faculty` (`<= 150`, tìm không dấu trên `sm.faculty`).
- `academicYear` (số nguyên `1..9999`, khớp chính xác `sm.academic_year`).
- `skills` (mảng tối đa `20` kỹ năng, mỗi tên `<= 100`, hỗ trợ cả `?skills=A,B` và `?skills=A&skills=B`; **logic `OR`** dùng `EXISTS` chống nhân bản dòng khi SV khớp nhiều kỹ năng, so khớp chính xác `LOWER(btrim(ss.skill_name))` để `Java` không lẫn với `JavaScript`); giữ alias `skill` đơn tương thích ngược (gộp chung vào bộ lọc `skills`).
- `hasExperience` (boolean nghiêm ngặt `"true"`/`"false"`), `experienceKeyword` (`<= 150`, tìm không dấu trên `se.company_name`, `se.position`).
- `hasProject` (boolean nghiêm ngặt `"true"`/`"false"`), `projectKeyword` (`<= 150`, tìm không dấu trên `sp.name`, `sp.role`, `sp.technologies`).
- `sortBy` whitelist (`updatedAt`, `fullName`, `academicYear`), `sortOrder` (`asc` | `desc`), mặc định `updatedAt DESC, id DESC`. *(Khi `sortBy = 'fullName'`, sắp theo `LOWER(unaccent(COALESCE(s.display_name, sm.full_name)))`.)*

**Rules**
- Chỉ lọc trên tập hồ sơ thỏa 3 điều kiện công khai và actor được phép xem.
- **Không hỗ trợ** bộ lọc `gpa`, giới tính, tuổi, mức lương kỳ vọng, `proficiency`, hay `studentStatus` (`GRADUATED`) trong MVP.
- Tham số chuỗi rỗng (`?page=`, `?hasExperience=yes`...) bị `getRawQueryValue` + validator chặn bằng `400 Bad Request`, không âm thầm ép kiểu ngầm.

**Acceptance Criteria**
- Kết quả phản ánh đúng sự kết hợp `AND` giữa các bộ lọc và `OR` trong `skills` mà không bị nhân bản bản ghi sinh viên.
- Không làm lộ Career Profile ẩn hoặc sử dụng private data làm tiêu chí lọc.
- `Java` không khớp nhầm `JavaScript`; tham số sai kiểu trả `400 Bad Request`.

### 4.3. FR-DISC-03 – Xem Chi tiết Career Profile & Data Masking 2 lớp

**Priority:** P0  
**Actor:** Employer/Recruiter (`EMPLOYER` công ty `APPROVED`); Career Center (`CAREER_CENTER`).

**Public Career Profile trả về đúng Allowlist (`mapPublicCareerProfile`):**
- `studentId` (`students.id`).
- `fullName` (`displayName ?? studentMaster.fullName` — đã qua `maskPiiInFreeText`).
- `avatarUrl` (Presigned URL hiệu lực 1 giờ hoặc `null`, tuyệt đối không trả `storageKey`).
- `major`, `faculty`, `academicYear`.
- `bio` (đã qua `maskPiiInFreeText`).
- `skills[]`: `{ skillName, proficiency }`.
- `experiences[]`: `{ companyName, position, startDate, endDate, description }` (`companyName`, `position`, `description` qua `maskPiiInFreeText`).
- `projects[]`: `{ name, description, role, technologies, projectUrl, startDate, endDate }` (`name`, `description`, `role`, `technologies` qua `maskPiiInFreeText`; **giữ nguyên `projectUrl`** để không làm hỏng liên kết GitHub/demo).

**Bảo vệ PII 2 lớp (Backend là ranh giới bảo mật):**
- **Lớp 1 — `SELECT` Allowlist (`PUBLIC_STUDENT_PROFILE_SELECT`):** Không tải lên RAM Node.js `phone`, `address`, `dateOfBirth`, `gender`, `gpa`, `userId`, `studentMasterId`, `avatarFileId` (`students`); `studentCode`, `institutionalEmail`, `citizenId`, `dateOfBirth`, `status`, `userId` (`student_masters`); `email`, `passwordHash`, `lastLoginAt` (`users`); toàn bộ bảng `student_cvs`; và `storageKey` (chỉ dùng nội bộ để ký Presigned URL).
- **Lớp 2 — Data Masking văn bản tự do (`maskPiiInFreeText`):** Tự động che mờ email (`maskEmailAddress`), SĐT Việt Nam (`maskPhoneNumber` dùng chung `VN_PHONE_REGEX`, hỗ trợ di động 10 số `03/05/07/08/09`, cố định 11 số `02`, `+84`/`84`), và chuỗi nghi CCCD 12 số (`maskCitizenId`) nếu sinh viên lỡ nhập vào `displayName`, `bio`, kinh nghiệm hoặc dự án (trừ `projectUrl`).

**Audit Log:** Khi gọi API xem chi tiết (`:studentId`) và hồ sơ thực sự tồn tại & công khai, hệ thống ghi nhận `VIEW_PUBLIC_STUDENT_PROFILE` (`resourceType = 'STUDENT'`, `resourceId = student.id`, `newValues = { viewerRole, companyId, endpoint }`, không chứa PII) theo cơ chế fail-open kèm `logger.warn`. Không ghi log khi `403`/`404`.

## 5. JOB DISCOVERY (ĐỒNG BỘ MODULE 07 — `TASK-S3-08`, `TASK-S3-09`)

> Chi tiết đầy đủ của nhánh Job Discovery nằm tại `SRS_Module_07_Job_Discovery.md` (`CRM-SRS-JDISC-07`). Phần dưới đây đồng bộ các điểm giao nhau thực tế đã triển khai trong `JobDiscoveryController` / `JobDiscoveryService`.

### 5.1. FR-DISC-04 – Tìm kiếm Job

**Priority:** P0  
**Actor:** Tài khoản đã đăng nhập có quyền `JOB_SEARCH` (`STUDENT`, `EMPLOYER`, `CAREER_CENTER`, `ADMIN`; Guest chưa đăng nhập bị chặn `401`).

Cho phép tìm kiếm và hiển thị Job đang công khai dựa trên các trường thực tế trong schema MVP (`jobs` + `job_skills` + `companies` — **lưu ý schema MVP không có cột `jobs.major` và `jobs.requirements`**):
- `title`, `description`, `companies.name` (tìm tiếng Việt không dấu `unaccent`).
- `skills` (`job_skills`: `skillName`, `requiredLevel`).
- `industry` (`companies.industry`).
- `location` (`jobs.location`).
- `workMode` (`ONSITE`, `REMOTE`, `HYBRID`, nullable).
- `employmentType` (`FULL_TIME`, `PART_TIME`, `INTERNSHIP`, `CONTRACT`).
- `salaryMin`, `salaryMax` (`Decimal(15,2)`, VNĐ).
- `deadline` (`DATE NULL`, hết hạn sau `23:59:59` múi giờ `Asia/Ho_Chi_Minh` UTC+7).
- `company` (kèm danh bạ công ty `APPROVED` tại `GET /api/v1/jobs/companies` với `activeJobCount`) và cờ `isBookmarked`.

**Job lifecycle**

```text
DRAFT -> PENDING_APPROVAL -> PUBLISHED -> CLOSED
                 |
                 v
             REJECTED -> EDIT -> RESUBMIT -> PENDING_APPROVAL
```

**Rules**
- Chỉ hiển thị tin thỏa đồng thời 3 điều kiện: `jobs.status = 'PUBLISHED'`, `(jobs.deadline IS NULL OR jobs.deadline >= todayVn)` theo `Asia/Ho_Chi_Minh`, và `companies.verification_status = 'APPROVED'`.
- Tuyệt đối loại bỏ các trường kiểm duyệt nội bộ (`rejectionReason`, `reviewedBy`, `reviewedAt`, `createdBy`, `status`) và dữ liệu nội bộ doanh nghiệp (`taxCode`, `email`, `phone`, `verificationStatus`, `relationshipStatus`, `storageKey`).
- Tin `CLOSED` hoặc hết hạn không còn hiển thị trong Discovery và bị Module 08 từ chối khi nộp đơn.

### 5.2. FR-DISC-05 – Lọc Job

**Priority:** P0  
**Actor:** Tài khoản đã đăng nhập có quyền `JOB_SEARCH`.

Filter chính (`QueryPublicJobsDto`):

| Filter | Nguồn & Quy tắc thực tế |
|---|---|
| `keyword` | `jobs.title`, `jobs.description`, `companies.name` (không dấu `unaccent`, `<= 200`) |
| `industry` | `companies.industry` (không dấu `unaccent`, `<= 100`) |
| `location` | `jobs.location` (không dấu `unaccent`, `<= 255`) |
| `skills` | `job_skills.skill_name` (OR logic qua `EXISTS`, tối đa 20, khớp `LOWER(btrim(skill_name))`) |
| `employmentType` | `jobs.employment_type` (`FULL_TIME`, `PART_TIME`, `INTERNSHIP`, `CONTRACT`) |
| `workMode` | `jobs.work_mode` (`ONSITE`, `REMOTE`, `HYBRID`; tin `NULL` bị loại khi lọc) |
| `salaryMin` / `salaryMax` | Lọc khoảng giao nhau (overlap) bằng `COALESCE`; tin lương thỏa thuận (`NULL, NULL`) bị loại |
| `deadlineFrom` / `deadlineTo` | `jobs.deadline` (`YYYY-MM-DD`; tin `deadline = NULL` bị loại khi lọc khoảng ngày) |
| `companyId` | `jobs.company_id` (UUID v4) |

*(Bộ lọc `Major` chưa thuộc phạm vi P0 do bảng `jobs` không có cột `major`. Sắp xếp mặc định `created_at DESC, id DESC`, phân trang `page`/`limit`.)*

### 5.3. FR-DISC-06 – Xem Job Detail

**Priority:** P0  
**Actor:** Tài khoản có quyền `JOB_SEARCH`.

`GET /api/v1/jobs/:id` áp dụng cùng 3 điều kiện công khai và trả về `404 Not Found` thống nhất nếu tin ẩn, hết hạn hoặc công ty chưa `APPROVED`. Response gồm `title`, `description`, `location`, `employmentType`, `workMode`, `salaryMin`, `salaryMax`, `deadline`, `skills`, `company` (`id`, `name`, `industry`, `companySize`, `website`, `address`, `logoUrl`, `description`) và `isBookmarked` (`STUDENT` trả `true/false`, role khác luôn `false`).

Từ Job Detail:

```text
Job Detail
  |-- Apply -> Application Module (Module 08 — chờ Sprint tiếp theo)
  `-- Bookmark -> Saved Jobs (P1 — đã triển khai ở Module 07)
```

Module 03/07 không xử lý Application status hoặc Recruitment Pipeline.

## 6. BOOKMARK JOB (P1 — ĐỒNG BỘ MODULE 07 `TASK-S3-09`)

### 6.1. FR-DISC-07 – Bookmark Job

**Priority:** P1  
**Actor:** `STUDENT` có quyền `JOB_BOOKMARK`.

**Preconditions**
- Sinh viên đã đăng nhập và có hồ sơ trong bảng `students` (thiếu trả `403 Forbidden`).
- Job đang đủ điều kiện công khai (`PUBLISHED`, còn hạn UTC+7, công ty `APPROVED`; sai trả `404 Not Found`).

**Main Flow**
1. Student mở Job Detail hoặc danh sách Job công khai.
2. Gửi `POST /api/v1/jobs/:jobId/bookmark` (`ParseUUIDPipe` v4).
3. Backend xác thực `studentId` từ JWT (Anti-IDOR), kiểm tra Job đủ điều kiện công khai và tạo bản ghi `saved_jobs`.
4. Trả `201 Created` (`{ id, jobId, isBookmarked: true, savedAt }`).

**Business Rule**
Một Student không được Bookmark cùng một Job nhiều lần (`uq_saved_jobs_pair` trên `(student_id, job_id)` — bắt lỗi Prisma `P2002` ngoài `$transaction` trả `409 Conflict`).

### 6.2. FR-DISC-08 – Remove Bookmark

**Priority:** P1  
**Actor:** `STUDENT` có quyền `JOB_BOOKMARK`.

Gửi `DELETE /api/v1/jobs/:jobId/bookmark`. Luôn cho phép bỏ lưu dù tin đã đóng/hết hạn/công ty tạm ngưng; xóa theo cặp `(studentId, jobId)` (Anti-IDOR), trả `404 Not Found` nếu không tồn tại trong danh sách đã lưu. Chỉ xóa bản ghi `saved_jobs`, không ảnh hưởng tới bảng `jobs` (chính sách `ON DELETE CASCADE` chỉ kích hoạt khi xóa vật lý Student hoặc Job).

### 6.3. FR-DISC-09 – Xem Saved Jobs

**Priority:** P1  
**Actor:** `STUDENT` có quyền `JOB_BOOKMARK`.

Gửi `GET /api/v1/jobs/bookmarks` (`page`, `limit`), sắp xếp mới lưu trước (`created_at DESC, id DESC`). Chỉ trả danh sách của chính sinh viên đang đăng nhập. Tin đã đóng, hết hạn hoặc công ty không còn `APPROVED` vẫn được giữ kèm cờ `isAvailable` và `availabilityStatus` (`AVAILABLE | CLOSED | EXPIRED | UNAVAILABLE`) mà không làm lộ `job.status` hay `company.verificationStatus` gốc.

## 7. PRIVACY & DATA ACCESS

Database sử dụng 3 chốt điều kiện bắt buộc:

```text
1. students.career_profile_visibility = TRUE   (Boolean, DEFAULT FALSE)
2. users.status = 'ACTIVE'
3. student_masters.status IN (DISCOVERABLE_STUDENT_STATUSES)  -- MVP: ['ACTIVE'] (Quyết định 2C)
```

- `FALSE`: Career Profile không xuất hiện trong public Discovery (API chi tiết trả `404 Not Found`).
- `TRUE`: Career Profile chỉ xuất hiện khi tài khoản `ACTIVE`, học vụ `ACTIVE` (MVP) và người gọi có đủ quyền (`EMPLOYER` công ty `APPROVED` hoặc `CAREER_CENTER`).

**Privacy by default & Data Masking 2 lớp** là nguyên tắc bắt buộc:
- **Lớp 1 (`SELECT` Allowlist):** `PUBLIC_STUDENT_PROFILE_SELECT` không nạp các cột nhạy cảm vào RAM Node.js.
- **Lớp 2 (`maskPiiInFreeText`):** Tự động che mờ email, SĐT Việt Nam (`VN_PHONE_REGEX`) và chuỗi nghi CCCD 12 số trên `fullName`/`displayName`, `bio`, kinh nghiệm và dự án (trừ `projectUrl`). Đồng thời truy vấn tìm kiếm `keyword` **không quét** `s.display_name`, `s.bio`, `se.description`, `sp.description` để chống dò ngược PII (Search Oracle Attack).

| Dữ liệu | Hiển thị công khai thực tế | Ghi chú bảo vệ |
|---|---|---|
| `studentId` (`students.id`) | Có | Định danh hồ sơ công khai |
| `fullName` (`display_name ?? student_masters.full_name`) | Có *(đã mask PII)* | Qua `maskPiiInFreeText`; không quét `display_name` khi search |
| `avatarUrl` | Có *(Presigned URL 1h)* | Từ `avatar_file_id -> files.storage_key`; ẩn `storageKey` |
| `major`, `faculty`, `academicYear` | Có | Từ `student_masters` |
| `bio` | Có *(đã mask PII)* | Qua `maskPiiInFreeText`; không quét khi search |
| `skills[]` (`skillName`, `proficiency`) | Có | Chỉ đọc `skillName`, `proficiency` |
| `experiences[]` (`companyName`, `position`, `startDate`, `endDate`, `description`) | Có *(đã mask PII)* | Mask trên `companyName`, `position`, `description` |
| `projects[]` (`name`, `description`, `role`, `technologies`, `projectUrl`, `startDate`, `endDate`) | Có *(đã mask PII, giữ nguyên `projectUrl`)* | Mask trên `name`, `description`, `role`, `technologies` |
| `phone`, `address`, `dateOfBirth`, `gender`, `gpa` (`students`) | **Không** | Bị loại ở `SELECT` allowlist |
| `studentCode`, `institutionalEmail`, `citizenId`, `dateOfBirth`, `status` (`student_masters`) | **Không** | Bị loại ở `SELECT` allowlist |
| `email`, `passwordHash`, `lastLoginAt` (`users`) | **Không** | Bị loại ở `SELECT` allowlist |
| `student_cvs`, `storageKey`, Transcript/Certificate | **Không** | Chỉ lộ CV Snapshot khi SV chủ động ứng tuyển (Module 08) |

## 8. DATA MODEL / DATA SOURCES

Module 3 không tạo bảng `career_profiles` riêng theo thiết kế hiện tại.

### 8.1. Career Profile

```text
student_masters (full_name, major, faculty, academic_year, status)
  `-- students (display_name, avatar_file_id -> files, bio, career_profile_visibility)
        |-- student_skills
        |-- student_experiences
        |-- student_projects
        `-- student_cvs (chỉ dùng nội bộ M02/M08, KHÔNG trả ra Discovery)
```

Career Profile là dữ liệu tổng hợp từ `StudentModule` (phối hợp kiểm tra `APPROVED` qua `CompanyService`).

### 8.2. Job Discovery

```text
companies (verification_status = 'APPROVED', industry, logo_file_id -> files)
  `-- jobs (status, deadline, work_mode, employment_type, salary_min, salary_max)
        `-- job_skills
```

### 8.3. Saved Jobs

```text
saved_jobs
  |-- id
  |-- student_id (FK -> students.id, ON DELETE CASCADE)
  |-- job_id     (FK -> jobs.id, ON DELETE CASCADE)
  `-- created_at
```

Constraint & Indexes: `uq_saved_jobs_pair` (`UNIQUE(student_id, job_id)`), `idx_saved_jobs_student_created_id_desc` (`student_id, created_at DESC, id DESC`), `idx_saved_jobs_job_id` (`job_id`).

## 9. DATA OWNERSHIP

| Dữ liệu | Module sở hữu | Module 03 |
|---|---|---|
| Student Profile (`students`, `student_masters`) | `StudentModule` (M02) | Read-only (Select allowlist + Data Masking) |
| Student Skills / Experiences / Projects | `StudentModule` (M02) | Read-only (qua `StudentService`) |
| Student CV (`student_cvs`) | `StudentModule` (M02) | Không truy cập / không trả trong Discovery |
| Career Profile visibility | `StudentModule` (M02) | Enforce khi Discovery (`= TRUE`) |
| Company eligibility (`APPROVED`) | `CompanyModule` (M04/M05) | Kiểm tra qua `CompanyService` (`canCompanyRecruit`) |
| Job & Job Skills | `JobModule` (M06) | Read-only (qua `JobDiscoveryService`) |
| Saved Job | `JobModule` (M07 scope) | Create/Read/Delete (qua `JobDiscoveryService`) |
| Activity Log (`VIEW_PUBLIC_STUDENT_PROFILE`) | `AuditLogModule` (M15) | Ghi qua `AuditLogService` (fail-open ở detail) |
| Application / Recruitment Pipeline | `ApplicationModule` (M08/M09) | Không sở hữu |

## 10. USE CASE MAP

```text
Employer/Recruiter
  |-- UC-DISC-01 Search Career Profile
  |-- UC-DISC-02 Filter Career Profile
  `-- UC-DISC-03 View Career Profile

Career Center
  |-- UC-DISC-01 Search Career Profile
  |-- UC-DISC-02 Filter Career Profile
  `-- UC-DISC-03 View Career Profile

Student
  |-- UC-DISC-04 Search Job
  |-- UC-DISC-05 Filter Job
  |-- UC-DISC-06 View Job Detail
  |-- UC-DISC-07 Bookmark Job [P1]
  |-- UC-DISC-08 Remove Bookmark [P1]
  `-- UC-DISC-09 View Saved Jobs [P1]
```

## 11. END-TO-END FLOW

### Employer / Career Center tìm và xem hồ sơ Student

```text
Employer / Career Center
      -> GET /api/v1/employer/student-profiles (hoặc /api/v1/career-profiles)
      -> Guards: JWT + @Roles + @RequirePermissions('STUDENT_PROFILE_READ')
      -> Nếu EMPLOYER: CompanyService xác thực công ty APPROVED
      -> Bước 1 ($queryRaw unaccent): visibility=TRUE, user=ACTIVE, sm.status IN ['ACTIVE']
      -> Bước 2 (Prisma findMany allowlist) + Data Masking 2 lớp
      -> Danh sách hồ sơ công khai (không ghi ActivityLog)
      -> Chọn 1 hồ sơ -> GET .../:studentId
      -> Ghi Audit Log VIEW_PUBLIC_STUDENT_PROFILE (fail-open, không PII) -> Chi tiết hồ sơ đã che mờ
```

### Student tìm Job

```text
Student
  -> Job Discovery (GET /api/v1/jobs)
  -> Guards: JWT + JOB_SEARCH
  -> PUBLISHED + còn hạn UTC+7 + Company APPROVED (unaccent + filters)
  -> Job Detail (GET /api/v1/jobs/:id)
       |-- Apply -> Application Module (Module 08 — Sprint sau)
       `-- Bookmark -> POST /api/v1/jobs/:jobId/bookmark -> saved_jobs (P1)
```

## 12. ERROR & EDGE CASES

| Case | HTTP Status & Expected behavior |
|---|---|
| Chưa đăng nhập / JWT sai hoặc hết hạn | `401 Unauthorized` |
| Sai role (`STUDENT`, `ADMIN`), thiếu `STUDENT_PROFILE_READ`/`JOB_SEARCH`/`JOB_BOOKMARK`, `EMPLOYER` có công ty chưa `APPROVED` (`PENDING`/`REJECTED`/`SUSPENDED`) hoặc `STUDENT` thiếu bản ghi `students` | `403 Forbidden` (không ghi audit log) |
| Tham số tìm kiếm, lọc, phân trang, sắp xếp rỗng/sai kiểu hoặc `:studentId`/`:jobId` không phải UUID v4 | `400 Bad Request` |
| Career Profile ẩn (`visibility = false`), tài khoản `LOCKED`/`INACTIVE`, SV `GRADUATED`/`SUSPENDED` (MVP), hoặc không tồn tại ở API chi tiết `:studentId` | `404 Not Found` thống nhất (không ghi audit log) |
| Không tìm thấy Profile hoặc Job ở API tìm kiếm danh sách | `200 OK` kèm `items: []`, `meta.total = 0` |
| Job không `PUBLISHED`, đã hết deadline (UTC+7) hoặc thuộc công ty chưa `APPROVED` | Ẩn khỏi danh sách; `GET /jobs/:id` & `POST /jobs/:jobId/bookmark` trả `404 Not Found` |
| Bookmark trùng `(student_id, job_id)` | `409 Conflict` (`uq_saved_jobs_pair` chặn race condition) |
| Bỏ bookmark bản ghi không tồn tại / của SV khác | `404 Not Found` |

## 13. API SPECIFICATION (ĐÃ TRIỂN KHAI)

### 13.1. Nhánh Career Profile Discovery (`StudentModule`)

| Method | Endpoint | Guard & Điều kiện | Response / Ghi chú |
|---|---|---|---|
| `GET` | `/api/v1/employer/student-profiles` | `@Roles('EMPLOYER')`, `@RequirePermissions('STUDENT_PROFILE_READ')`, công ty bắt buộc `APPROVED` | `{ statusCode, message, data: { items, meta } }` |
| `GET` | `/api/v1/employer/student-profiles/:studentId` | Như trên + `ParseUUIDPipe` v4 | Chi tiết đã che mờ PII + ghi audit `VIEW_PUBLIC_STUDENT_PROFILE` |
| `GET` | `/api/v1/career-profiles` | `@Roles('EMPLOYER', 'CAREER_CENTER')`, `@RequirePermissions('STUDENT_PROFILE_READ')` (`EMPLOYER` bắt buộc `APPROVED`) | Giữ `data.total` kèm `data.items` và `data.meta` để tương thích ngược Frontend cũ |
| `GET` | `/api/v1/career-profiles/:studentId` | Như `/career-profiles` + `ParseUUIDPipe` v4 | Dùng chung logic `fetchAndFormatPublicCareerProfileDetail` + ghi audit `VIEW_PUBLIC_STUDENT_PROFILE` |
| `PATCH` | `/api/v1/students/me/visibility` | `@Roles('STUDENT')` (thuộc Module 02) | Bật/tắt `careerProfileVisibility` + ghi `STUDENT_CAREER_PROFILE_VISIBILITY_CHANGED` |

### 13.2. Nhánh Job Discovery & Bookmark (`JobModule` — Module 07)

| Method | Endpoint | Guard & Điều kiện | Ghi chú |
|---|---|---|---|
| `GET` | `/api/v1/jobs` | `@RequirePermissions('JOB_SEARCH')` | Danh sách Job công khai, tìm không dấu, lọc đa tiêu chí, `isBookmarked` |
| `GET` | `/api/v1/jobs/companies` | `@RequirePermissions('JOB_SEARCH')` | Danh bạ doanh nghiệp `APPROVED` kèm `activeJobCount` |
| `GET` | `/api/v1/jobs/bookmarks` | `@Roles('STUDENT')`, `@RequirePermissions('JOB_BOOKMARK')` | Danh sách đã lưu kèm `isAvailable` / `availabilityStatus` |
| `POST` | `/api/v1/jobs/:jobId/bookmark` | `@Roles('STUDENT')`, `@RequirePermissions('JOB_BOOKMARK')` | `201 Created`; `409` nếu trùng; `404` nếu tin không công khai |
| `DELETE` | `/api/v1/jobs/:jobId/bookmark` | `@Roles('STUDENT')`, `@RequirePermissions('JOB_BOOKMARK')` | `200 OK`; luôn cho phép bỏ lưu khi tin đã đóng/hết hạn |
| `GET` | `/api/v1/jobs/:id` | `@RequirePermissions('JOB_SEARCH')` | Chi tiết Job công khai; `404` nếu ẩn/hết hạn/công ty chưa `APPROVED` |

## 14. ACCEPTANCE CRITERIA TỔNG HỢP

| ID | Acceptance Criteria |
|---|---|
| AC-DISC-01 | Employer/Recruiter có thể tìm Career Profile public |
| AC-DISC-02 | Career Profile private không xuất hiện trong public result |
| AC-DISC-03 | Employer không nhận private Student data nếu không có quyền |
| AC-DISC-04 | Career Center xem Career Profile theo permission |
| AC-DISC-05 | Student có thể tìm Job |
| AC-DISC-06 | Student có thể lọc Job theo tiêu chí được hỗ trợ |
| AC-DISC-07 | Student có thể xem Job Detail |
| AC-DISC-08 | Job không PUBLISHED không xuất hiện như Job đang tuyển |
| AC-DISC-09 | Student có thể Bookmark Job ở P1 |
| AC-DISC-10 | Không tồn tại duplicate Bookmark |
| AC-DISC-11 | Student chỉ xem/quản lý Saved Jobs của chính mình |
| AC-DISC-12 | Apply từ Job Detail chuyển sang Application Module |

## 15. TRACEABILITY MATRIX

| Module Requirement | Source Requirement | Priority |
|---|---|---:|
| FR-DISC-01 Search Career Profile | `FR-STU-05` (SRS M02) / `FR-SCD-01` (FR) *(kèm công tắc `FR-STU-04`)* | P0 |
| FR-DISC-02 Filter Career Profile | `FR-STU-05` (SRS M02) / `FR-SCD-01` (FR) | P0 |
| FR-DISC-03 View Career Profile | `FR-STU-05` (SRS M02) / `FR-SCD-02` (FR) | P0 |
| FR-DISC-04 Search Job | `FR-JDISC-01` (FR) / `FR-JDISC-01..02` (SRS M07) | P0 |
| FR-DISC-05 Filter Job | `FR-JDISC-01` (FR) / `FR-JDISC-03..05` (SRS M07) | P0 |
| FR-DISC-06 View Job Detail | `FR-JDISC-02` (FR) / `FR-JDISC-06` (SRS M07) | P0 |
| FR-DISC-07 Bookmark Job | `FR-JDISC-03` (FR) / `FR-JDISC-07` (SRS M07) | P1 |
| FR-DISC-08 Remove Bookmark | `FR-JDISC-03` (FR) / `FR-JDISC-08` (SRS M07) | P1 |
| FR-DISC-09 View Saved Jobs | `FR-JDISC-03` (FR) / `FR-JDISC-09` (SRS M07) | P1 |

## 16. NON-FUNCTIONAL REQUIREMENTS

### NFR-DISC-01 — Security

Authorization (`JwtAuthGuard`, `RolesGuard`, `PermissionsGuard`, kiểm tra `APPROVED` cho `EMPLOYER`) phải được kiểm tra tại Backend.

### NFR-DISC-02 — Privacy

Áp dụng bảo vệ 2 lớp (`SELECT` allowlist + `maskPiiInFreeText`) và không quét `display_name`/`bio`/`description` khi tìm `keyword` để chống dò ngược PII.

### NFR-DISC-03 — Performance

- **Chiến lược truy vấn 2 bước (nhánh Career Profile & Job Discovery):** Bước 1 dùng raw SQL tham số hóa (`unaccent`, `EXISTS` chống nhân bản dòng, `LIMIT/OFFSET`) lấy `total` và danh sách UUID; Bước 2 dùng Prisma `findMany` với `select` allowlist, tái khẳng định điều kiện công khai và giữ nguyên thứ tự Bước 1.
- **Chỉ mục PostgreSQL phục vụ Module 03 (`TASK-S3-10a`):**
  - `idx_students_visibility_updated_id_desc` trên `students(career_profile_visibility, updated_at DESC, id DESC)`
  - `idx_student_masters_status_academic_year` trên `student_masters(status, academic_year)`
  - `idx_student_skills_lower_btrim_skill_name` trên `student_skills(LOWER(btrim(skill_name)), student_id)`
  - Kết hợp extension `unaccent` cho tìm kiếm tiếng Việt không dấu.
- **Chỉ mục nhánh Job Discovery (Module 07):** `idx_jobs_published_recent`, `idx_jobs_status_deadline`, `idx_jobs_company_id`, `idx_jobs_created_id_desc`, `idx_job_skills_lower_skill_name`, `uq_saved_jobs_pair`, `idx_saved_jobs_student_created_id_desc`, `idx_saved_jobs_job_id`.

### NFR-DISC-04 — Pagination

Danh sách Career Profile, Job và Saved Jobs phải hỗ trợ phân trang (`page`: `1..100000`, `limit`: `1..100`) kèm `meta { total, page, limit, totalPages }`.

### NFR-DISC-05 — Audit

- `STUDENT_CAREER_PROFILE_VISIBILITY_CHANGED`: ghi khi sinh viên bật/tắt `career_profile_visibility` (`PATCH /api/v1/students/me/visibility`).
- `VIEW_PUBLIC_STUDENT_PROFILE`: chỉ ghi khi gọi API xem **chi tiết** (`GET /api/v1/employer/student-profiles/:studentId` hoặc `GET /api/v1/career-profiles/:studentId`) và hồ sơ thực sự tồn tại & công khai; **không ghi** khi `403`/`404` và **không ghi** ở API tìm kiếm danh sách để tránh phình bảng `activity_logs`.
- Payload audit ghi `resourceType = 'STUDENT'`, `resourceId = student.id`, `newValues = { viewerRole, companyId, endpoint }` (tuyệt đối không lưu PII sinh viên) và xử lý **fail-open** kèm `logger.warn` để lỗi ghi log tạm thời không làm gián đoạn thao tác đọc `GET`.

## 17. DEPENDENCIES

```text
Authentication & RBAC
        |
        v
Student Career Discovery
   |         |          |
   v         v          v
Student    Job       Application
Profile    Module    Module
```

Required:
- Authentication & RBAC.
- Student Registration & Profile.
- Job Management / Job data.
- Application Module cho luồng Apply.

Không dependency:
- SSO/SIS.
- AI.
- Realtime Chat.
- External Calendar.
- Email nâng cao.

## 18. FUTURE EXTENSION

Các hướng mở rộng chưa triển khai trong MVP hiện tại:

- **Mở rộng P1/P2 cho Career Profile Discovery:**
  - Nút *"Mời ứng tuyển" (Invite to Apply)* từ hồ sơ công khai gửi thông báo qua `notifications` (Module 12).
  - Mở rộng `DISCOVERABLE_STUDENT_STATUSES` để hỗ trợ cựu sinh viên (`StudentStatus.GRADUATED`) khi nhà trường ban hành chính sách định danh cựu sinh viên sau tốt nghiệp.
- **Định hướng P2 (AI):**

```text
AI Matching
    -> Recommendation
    -> Skill Gap Analysis
    -> Semantic Search
    -> RAG Career Assistant
```

## 19. DESIGN DECISIONS

### Decision 01 — Không tạo bảng `career_profiles` hay `CareerDiscoveryModule` riêng

Career Profile được tổng hợp từ `StudentModule` (`students` + các bảng con) để tránh nhân bản dữ liệu; nhánh Job Discovery & Bookmark đặt tại `JobModule` (`JobDiscoveryController`/`Service`), tránh vòng lặp phụ thuộc.

### Decision 02 — Privacy mặc định & Quyết định 2C

`career_profile_visibility = FALSE` (kiểu `Boolean`); đồng thời kết hợp `users.status = 'ACTIVE'` và `DISCOVERABLE_STUDENT_STATUSES = [StudentStatus.ACTIVE]` (Quyết định 2C) cùng Data Masking 2 lớp (`SELECT` allowlist + `maskPiiInFreeText`).

### Decision 03 — Discovery không sở hữu Job

Job thuộc Job Management; Discovery chỉ đọc dữ liệu Job đã được phép công bố.

### Decision 04 — Bookmark là P1

Theo Functional Requirements, `FR-JOB-06` là P1.

### Decision 05 — Không AI Matching trong MVP

AI matching/recommendation/semantic search thuộc P2.

### Decision 06 — Không SSO

Module 3 không phụ thuộc SSO. Authentication được cung cấp bởi Authentication & RBAC nội bộ của hệ thống.

## 20. SUMMARY

Module 3 cung cấp hai nhóm chức năng cốt lõi:

1. **Career Profile Discovery:** Employer/Recruiter và Career Center tìm kiếm, lọc, xem Career Profile public.
2. **Job Discovery:** Student tìm kiếm, lọc, xem Job Detail; Bookmark là P1.

Module tập trung vào **Discovery**, không thay thế Student Profile, Job Management hay Application. Privacy, Data Masking 2 lớp, Authorization và Audit Log là các yêu cầu nền tảng của thiết kế.

*(Lưu ý tiến độ: Phần Backend và Frontend của cả 2 nhánh đã triển khai hoàn tất — gồm `/employer/candidates`, `/career-center/students` kết nối `/employer/student-profiles` & `/career-profiles` với bộ lọc mở rộng, chuẩn hóa đọc `data.items` + `data.meta`, trang chi tiết 2 cột read-only ẩn PII/CV kèm xử lý riêng `400/403/404`, cùng `/student/jobs`, `/student/jobs/:jobId`, `/student/saved-jobs` của Module 07; luồng Apply từ Job Detail chờ Module 08 và kiểm thử tích hợp/E2E thực hiện ở bước nghiệm thu.)*

## LỊCH SỬ PHIÊN BẢN

| Phiên bản | Ngày / Mốc | Nội dung thay đổi |
|---|---|---|
| `1.0.0` | Baseline ban đầu | Đặc tả khung ban đầu cho Module 03 — Student Career Discovery (`IN REVIEW`). |
| `1.1.0` | Sau `TASK-S3-10`, `TASK-S3-10a` | Đồng bộ hoàn toàn với mã nguồn Backend: kiến trúc 2 nhánh (`StudentModule` + `JobModule`), 4 route Career Profile thực tế + 6 route Job Discovery (Module 07 `TASK-S3-08/09`), 3 chốt điều kiện + Quyết định 2C (`DISCOVERABLE_STUDENT_STATUSES = [ACTIVE]`), `PublicCareerProfileQueryDto`, Data Masking 2 lớp & chống Search Oracle Attack, audit `VIEW_PUBLIC_STUDENT_PROFILE` fail-open, 3 index mới + `unaccent`, hướng mở rộng *Mời ứng tuyển*. |
