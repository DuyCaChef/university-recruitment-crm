# SRS MODULE 06 — JOB MANAGEMENT

| Thuộc tính | Giá trị |
|---|---|
| **Mã tài liệu** | `CRM-SRS-06` |
| **Dự án** | Web CRM Sinh viên – Doanh nghiệp |
| **Module** | `06 — Job Management` |
| **Module Code** | `MOD-JOB` |
| **Priority** | `P0` |
| **Phiên bản** | `1.1.0` |
| **Trạng thái** | `IN REVIEW` |
| **Architecture** | Modular Monolith |
| **Backend** | NestJS + TypeScript (`JobModule`) |
| **Database** | PostgreSQL 16 + Prisma |

> Tài liệu dựa trên Scope v1.1, Functional Requirements v1.0, tài liệu chốt luồng/nghiệp vụ, Technical Architecture Specification, Database Architecture Specification và các quyết định đã chốt khi phân tích Module 06. Endpoint là đề xuất thiết kế cần đồng bộ với API Specification/Swagger trước khi triển khai.

---

## 1. TỔNG QUAN

### 1.1. Mục đích

Module 06 quản lý vòng đời tin tuyển dụng (Job): tạo nháp, cập nhật, gửi xét duyệt, Career Center duyệt/từ chối, chỉnh sửa/gửi lại và đóng Job. Module kiểm soát quyền sở hữu, điều kiện tham gia tuyển dụng của Company, trạng thái Job và phát Audit Event.

### 1.2. Phạm vi P0

- Tạo Job ở trạng thái `DRAFT`.
- Xem và cập nhật Job thuộc Company mà Employer/Recruiter được phép quản lý.
- Gửi Job xét duyệt.
- Career Center xem hàng đợi và chi tiết Job.
- Career Center duyệt trực tiếp `PENDING_APPROVAL → PUBLISHED`.
- Career Center từ chối Job với lý do bắt buộc.
- Employer chỉnh sửa Job `REJECTED` và gửi lại.
- Đóng Job đang `PUBLISHED`.
- Tự động đóng Job hết hạn: `PUBLISHED → CLOSED`.
- Enforce RBAC, ownership và Company eligibility ở Backend.
- Phát Audit Event qua Module 15.

### 1.3. Ngoài phạm vi

- Tìm kiếm/lọc, trang khám phá và bookmark: Module 07.
- Nộp Application: Module 08.
- Recruitment Pipeline: Module 09.
- Đăng tin lên nền tảng ngoài, AI viết Job, AI matching, ATS/HRM đầy đủ.
- Mở lại Job `CLOSED` trong P0.
- Trạng thái trung gian `APPROVED`.
- Bảng `job_status_histories`: không tạo theo quyết định hiện tại; sử dụng `activity_logs` do Module 15 sở hữu.

---

## 2. RANH GIỚI MODULE VÀ DEPENDENCIES

| Module | Quan hệ |
|---|---|
| 01 — Authentication & RBAC | Identity người dùng, role và permission |
| 04 — Company Registration & Verification | Cung cấp `CompanyAccessPolicy`/public contract kiểm tra Company có đủ điều kiện tuyển dụng |
| 05 — Company CRM | Sở hữu Company Profile, Contacts, Relationship và Company 360°; Module 06 chỉ sử dụng contract/dữ liệu công khai cần thiết |
| 07 — Job Discovery | Tìm kiếm/lọc/hiển thị Job công khai; chỉ Job đủ điều kiện mới được hiển thị |
| 08 — Application | Kiểm tra Job status và deadline trước khi tạo Application |
| 12 — Notification | Sở hữu notification; Module 06 phát Notification Event |
| 15 — Audit Log | Sở hữu `activity_logs`; Module 06 phát Audit Event, không ghi trực tiếp vào bảng/repository |

Nguyên tắc:
- Module 06 sở hữu nghiệp vụ và dữ liệu `jobs`, `job_skills`.
- Không truy cập trực tiếp repository/bảng nội bộ của module khác.
- Giao tiếp liên module qua public service, interface, application use case hoặc domain contract.
- Module 06 không tự sửa `companies.verification_status`.
- Module 06 không sở hữu `notifications` hay `activity_logs`.

---

## 3. ACTOR VÀ QUYỀN

| Actor | Quyền | Giới hạn |
|---|---|---|
| Employer/Recruiter | Tạo Job; xem/sửa Job thuộc Company được quản lý; submit/resubmit; đóng Job nếu có quyền | Không duyệt/từ chối; không truy cập Company khác; không tự đặt status |
| Career Center | Xem queue/chi tiết; approve/reject Job; đóng Job nếu có permission | Chỉ xử lý Job `PENDING_APPROVAL` khi duyệt/từ chối |
| Student | Xem Job công khai qua Module 07 | Không đọc Job nháp/chờ duyệt/từ chối qua API công khai |
| System Admin | Quyền kỹ thuật theo ma trận hệ thống | Không tự động có quyền nghiệp vụ duyệt Job |

**Security baseline:** Backend phải enforce RBAC, ownership và status. Không dựa vào ẩn/hiện nút trên UI. Backend xác định Company từ người dùng đã xác thực và quan hệ quyền hợp lệ; không tin `company_id` do Client gửi.

---

## 4. VÒNG ĐỜI JOB

### 4.1. Trạng thái

| Trạng thái | Ý nghĩa |
|---|---|
| `DRAFT` | Job mới tạo, chưa gửi duyệt |
| `PENDING_APPROVAL` | Đã gửi và chờ Career Center xét duyệt |
| `REJECTED` | Bị từ chối; Employer có thể sửa và gửi lại |
| `PUBLISHED` | Đã duyệt, có thể công khai nếu các điều kiện khác vẫn hợp lệ |
| `CLOSED` | Đóng thủ công hoặc tự động do hết hạn; không nhận Application mới |

### 4.2. State transition đã chốt

```text
CREATE → DRAFT
DRAFT → PENDING_APPROVAL              (Submit)
PENDING_APPROVAL → PUBLISHED          (Career Center Approve)
PENDING_APPROVAL → REJECTED           (Career Center Reject + reason)
REJECTED → REJECTED                   (Employer Edit; status giữ nguyên)
REJECTED → PENDING_APPROVAL           (Resubmit)
PUBLISHED → PUBLISHED                 (chỉ sửa description)
PUBLISHED → CLOSED                    (Close hoặc Auto-close khi hết hạn)
```

Quy tắc:
1. Approve chuyển trực tiếp `PENDING_APPROVAL → PUBLISHED`; không có trạng thái `APPROVED`; xóa `rejection_reason = NULL`, cập nhật `reviewed_by` và `reviewed_at` mới.
2. Reject bắt buộc có `rejection_reason` không rỗng (`btrim(rejection_reason) <> ''`); ghi `rejection_reason`, `reviewed_by`, `reviewed_at`.
3. Khi sửa Job `REJECTED`, status vẫn `REJECTED`; chỉ Resubmit mới chuyển sang `PENDING_APPROVAL`, đồng thời giữ tạm `rejection_reason` cũ để Career Center đối chiếu khi duyệt lại (lịch sử đầy đủ nằm ở `activity_logs` của Module 15).
4. Khi `PUBLISHED`, chỉ được sửa trực tiếp `description`; không sửa trực tiếp field khác.
5. Job `PUBLISHED` có thể được đóng bởi actor có permission hoặc scheduler khi hết hạn.
6. Không reopen `CLOSED` trong P0.
7. Client không được tự truyền status để ép chuyển trạng thái.

### 4.3. Ma trận chuyển trạng thái

| Từ | Hành động | Đến | Actor/điều kiện |
|---|---|---|---|
| Không tồn tại | Create | `DRAFT` | Employer; Company đủ điều kiện và thuộc quyền |
| `DRAFT` | Submit | `PENDING_APPROVAL` | Employer; dữ liệu hợp lệ; Company eligible |
| `PENDING_APPROVAL` | Approve | `PUBLISHED` | Career Center có permission; xóa `rejection_reason = NULL`, cập nhật `reviewed_by`, `reviewed_at` |
| `PENDING_APPROVAL` | Reject | `REJECTED` | Career Center; `rejection_reason` bắt buộc không rỗng; ghi `reviewed_by`, `reviewed_at` |
| `REJECTED` | Edit | `REJECTED` | Employer có ownership |
| `REJECTED` | Resubmit | `PENDING_APPROVAL` | Employer; dữ liệu và Company hợp lệ; giữ tạm `rejection_reason` cũ để đối chiếu |
| `PUBLISHED` | Edit description | `PUBLISHED` | Employer có quyền; chỉ field description |
| `PUBLISHED` | Close | `CLOSED` | Actor có permission |
| `PUBLISHED` | Expire | `CLOSED` | Scheduler khi deadline đến/hết hạn |

Mọi chuyển trạng thái không có trong bảng phải bị từ chối. Request lặp hoặc trạng thái đã bị thay đổi bởi actor khác nên trả `409 Conflict`.

---

## 5. FUNCTIONAL REQUIREMENTS

> Giữ mã FR theo Functional Requirements Baseline v1.0. `FR-JOB-06` Bookmark là P1 thuộc Module 07, không thuộc Module 06.

### 5.1. FR-JOB-01 — Tạo/cập nhật Job (P0)

**Actor:** Employer/Recruiter.

**Preconditions:** Đăng nhập; có quyền; Company thuộc phạm vi quản lý; Company eligible theo Module 04.

**Behavior**
- Tạo Job mới ở `DRAFT`.
- Xem Job thuộc Company được quản lý.
- `DRAFT`: sửa các field Job được phép.
- `REJECTED`: sửa field được phép nhưng giữ status `REJECTED`.
- `PUBLISHED`: chỉ sửa `description`.
- `PENDING_APPROVAL` và `CLOSED`: không sửa nội dung Job trong baseline P0.
- `company_id`, `created_by`, `status` và metadata hệ thống không được Client tự ghi đè.

**Acceptance criteria**
- Job mới luôn có `status = DRAFT`.
- Employer không thể xem/sửa Job của Company khác.
- Salary không âm; nếu cả `salary_min` và `salary_max` có giá trị thì `salary_max >= salary_min`.
- Cập nhật field ngoài `description` cho Job `PUBLISHED` bị từ chối.
- Request không hợp lệ không làm thay đổi dữ liệu.

### 5.2. FR-JOB-02 — Gửi Job xét duyệt (P0)

**Actor:** Employer/Recruiter.

**Preconditions:** Job thuộc quyền quản lý; trạng thái `DRAFT` hoặc `REJECTED`; Company eligible.

**Behavior**
1. Validate trường bắt buộc và quy tắc dữ liệu.
2. Kiểm tra ownership, status và Company eligibility.
3. Chuyển status sang `PENDING_APPROVAL`.
4. Phát Audit Event và Notification Event theo contract.

**Acceptance criteria**
- Chỉ `DRAFT`/`REJECTED` được submit.
- Company `PENDING`, `REJECTED` hoặc `SUSPENDED` không được gửi Job.
- Không cho Client đặt `status = PUBLISHED`.
- Submit lặp không tạo chuyển trạng thái trùng.

### 5.3. FR-JOB-03 — Duyệt/từ chối Job (P0)

**Actor:** Career Center.

- Career Center có permission xem queue và chi tiết Job.
- Approve: `PENDING_APPROVAL → PUBLISHED`.
- Reject: `PENDING_APPROVAL → REJECTED`, reason bắt buộc.
- Phát Audit Event và Notification Event theo contract.

**Acceptance criteria**
- Employer/Student không thể Approve/Reject.
- Reason rỗng hoặc chỉ có whitespace bị từ chối.
- Không xử lý Job không ở `PENDING_APPROVAL`.
- Xử lý đồng thời chỉ cho phép một chuyển trạng thái thành công.

### 5.4. FR-JOB-04 — Publish/Close Job (P0)

Trong thiết kế đã chốt, Approve là hành động đưa Job thẳng sang `PUBLISHED`; không có endpoint Publish riêng trong P0. Actor có permission có thể đóng Job `PUBLISHED`. Scheduler tự chuyển Job `PUBLISHED → CLOSED` khi hết hạn.

- `CLOSED` không được mở lại trong P0.
- Job `CLOSED` hoặc đã quá deadline không nhận Application mới.
- Module 08 phải kiểm tra deadline kể cả khi scheduler chưa chạy.
- Nếu Company không còn đủ điều kiện tuyển dụng, phối hợp Module 07/08 để không hiển thị/nhận Application. Không tự động đổi Job status chỉ vì Company bị `SUSPENDED` nếu chưa có rule riêng.

### 5.5. FR-JOB-05 — Tìm kiếm/lọc Job (P0, thuộc Module 07)

Module 06 cung cấp Job data/contract; Module 07 sở hữu search, filter, public listing và detail. Chỉ Job `PUBLISHED` và đáp ứng điều kiện công khai mới được hiển thị cho Student.

### 5.6. FR-JOB-06 — Bookmark Job (P1, Module 07)

Ngoài phạm vi Module 06.

---

## 6. BUSINESS RULES

| Mã | Quy tắc |
|---|---|
| `BR-JOB-01` | Job mới có trạng thái `DRAFT`. |
| `BR-JOB-02` | Employer chỉ thao tác trên Job thuộc Company được phép quản lý. |
| `BR-JOB-03` | Backend enforce RBAC, ownership và status; không tin `company_id`, `created_by`, `status` từ Client. |
| `BR-JOB-04` | Chỉ Company eligible theo Module 04 mới được tạo/gửi Job tham gia tuyển dụng. |
| `BR-JOB-05` | Job phải qua Career Center xét duyệt trước khi công khai. |
| `BR-JOB-06` | Approve trực tiếp `PENDING_APPROVAL → PUBLISHED`; không có `APPROVED` trung gian. |
| `BR-JOB-07` | Reject bắt buộc có reason không rỗng. |
| `BR-JOB-08` | Sửa Job `REJECTED` không đổi status; Resubmit mới chuyển `PENDING_APPROVAL`. |
| `BR-JOB-09` | Job `PUBLISHED` chỉ được sửa trực tiếp `description`. |
| `BR-JOB-10` | Job `PUBLISHED` tự chuyển `CLOSED` khi hết hạn. |
| `BR-JOB-11` | Job `CLOSED` hoặc quá deadline không nhận Application mới; Module 08 kiểm tra deadline độc lập. |
| `BR-JOB-12` | Salary không âm; nếu cả min/max có giá trị thì max không nhỏ hơn min. |
| `BR-JOB-13` | Hành động quan trọng phát Audit Event qua Module 15, có trạng thái trước/sau. |
| `BR-JOB-14` | Audit log không được sửa/xóa qua chức năng nghiệp vụ thông thường. |
| `BR-JOB-15` | Không reopen Job `CLOSED` trong P0. |
| `BR-JOB-16` | Company `SUSPENDED` không được tuyển dụng bình thường; Module 06 chặn create/submit, Module 07/08 chặn public/apply theo contract. |
| `BR-JOB-17` | `activity_logs` do Module 15 sở hữu; Module 06 không ghi trực tiếp vào bảng/repository này. |

---

## 7. USE CASE SPECIFICATION

### UC-JOB-01 — Create Job Draft

**Precondition:** Employer đăng nhập; có quyền; Company thuộc quyền quản lý và eligible.  
**Postcondition:** Job mới được lưu với `DRAFT`.

**Main flow**
1. Employer mở form tạo Job.
2. Backend xác định Company theo user đã xác thực và quan hệ quyền.
3. Employer nhập nội dung Job và kỹ năng yêu cầu.
4. Backend validate.
5. Backend tạo `jobs` và `job_skills` liên quan trong transaction.
6. Trả Job mới; phát Audit Event phù hợp.

**Exceptions:** Company không eligible → từ chối; dữ liệu không hợp lệ → validation error; Client cố ghi status/created_by trái phép → không chấp nhận field hệ thống.

### UC-JOB-02 — View/Update Own Job

1. Employer yêu cầu danh sách/chi tiết Job.
2. Backend kiểm tra ownership.
3. Khi cập nhật, Backend kiểm tra trạng thái và whitelist field.
4. Backend lưu thay đổi hợp lệ và phát Audit Event cho hành động quan trọng.

**Exceptions:** Job không tồn tại → `404`; không có quyền → `403` hoặc `404` theo chính sách; `PENDING_APPROVAL`/`CLOSED` → từ chối sửa; Job `PUBLISHED` có field ngoài `description` → từ chối toàn bộ request.

### UC-JOB-03 — Submit Job for Approval

1. Employer Submit Job.
2. Backend kiểm tra ownership/status.
3. Gọi Company eligibility contract của Module 04.
4. Validate nội dung.
5. Cập nhật sang `PENDING_APPROVAL`.
6. Sau commit, phát Audit Event/Notification Event theo contract.
7. Job xuất hiện trong queue xét duyệt.

Company không eligible → từ chối; status không hợp lệ → `409`; validation fail → lỗi phù hợp; lỗi DB → rollback.

### UC-JOB-04 — Review Job Queue

Career Center được xác thực và có permission; Backend trả danh sách `PENDING_APPROVAL` có phân trang; Career Center mở chi tiết và chọn Approve/Reject.

### UC-JOB-05 — Approve Job

1. Career Center chọn Approve.
2. Backend kiểm tra permission và status hiện tại.
3. Cập nhật có điều kiện `PENDING_APPROVAL → PUBLISHED`: xóa `rejection_reason = NULL`, cập nhật `reviewed_by` và `reviewed_at` mới.
4. Phát Audit Event và Notification Event theo contract.

Nếu Job đã được xử lý hoặc status thay đổi đồng thời → `409`; không ghi nhận chuyển trạng thái thứ hai.

### UC-JOB-06 — Reject Job with Reason

1. Career Center nhập reason.
2. Backend validate `rejection_reason` không rỗng (`btrim(rejection_reason) <> ''`).
3. Cập nhật `PENDING_APPROVAL → REJECTED`: ghi `rejection_reason`, `reviewed_by`, `reviewed_at`.
4. Phát Audit Event ghi trạng thái cũ/mới và reason.
5. Thông báo Employer theo Notification contract.

Reason thiếu → `400`; status không đổi.

### UC-JOB-07 — Edit and Resubmit Rejected Job

Employer mở Job `REJECTED`, chỉnh sửa field được phép (status vẫn `REJECTED`), sau đó Resubmit. Backend kiểm tra ownership, Company eligibility và dữ liệu rồi chuyển `REJECTED → PENDING_APPROVAL`, giữ tạm `rejection_reason` cũ trên bảng `jobs` để Career Center đối chiếu khi duyệt lại (lịch sử đầy đủ nằm ở `activity_logs` của Module 15).

### UC-JOB-08 — Close Published Job / Auto-close

**Manual close:** Actor có quyền yêu cầu đóng; Backend xác nhận `PUBLISHED`, chuyển `CLOSED` và phát Audit Event.

**Auto-close:** Scheduler tìm Job `PUBLISHED` hết hạn, cập nhật có điều kiện sang `CLOSED`, phát `AUTO_CLOSE_EXPIRED_JOB`. Tác vụ phải retry an toàn; lỗi một Job không chặn toàn bộ batch. Module 08 vẫn kiểm tra deadline trước khi nhận Application.

**Cần chốt trước triển khai:** `deadline DATE` hết hạn đầu ngày hay sau cuối ngày; timezone scheduler; quy tắc notification khi auto-close.

### UC-JOB-09 — Validate Company Eligibility

Module 06 gọi public contract Module 04; nhận kết quả eligibility; cho phép/từ chối Create/Submit tương ứng. Module 06 không tự cập nhật Company status.

---

## 8. ĐẶC TẢ DỮ LIỆU

### 8.1. Bảng liên quan

| Bảng | Chủ sở hữu | Vai trò Module 06 |
|---|---|---|
| `jobs` | Module 06 | Sở hữu Job và trạng thái hiện tại |
| `job_skills` | Module 06 | Sở hữu kỹ năng yêu cầu |
| `companies` | Module 04/Company domain | Dùng contract để kiểm tra eligibility; không truy cập repository nội bộ |
| `company_contacts` | Module 05 | Ownership/relationship qua contract phù hợp |
| `users`/roles/permissions | Module 01 | Identity và permission |
| `activity_logs` | Module 15 | Nhận Audit Event; Module 06 không sở hữu bảng |
| `notifications` | Module 12 | Nhận Notification Event |
| `applications` | Module 08 | Module 08 tự kiểm tra Job eligibility; Module 06 không sửa bảng này |

**Không thêm bảng `job_status_histories`.** Audit trạng thái Job dùng `activity_logs` do Module 15 sở hữu.

### 8.2. `jobs` theo Database Architecture hiện tại (đã triển khai ở TASK-S3-04)

| Cột | Kiểu/ý nghĩa | Quy tắc |
|---|---|---|
| `id` | `UUID`, PK | Default `gen_random_uuid()` |
| `company_id` | `UUID NOT NULL` tham chiếu `companies(id)` | Bắt buộc; `ON DELETE RESTRICT`; kiểm tra ownership ở Backend |
| `created_by` | `UUID NOT NULL` tham chiếu `users(id)` | Lấy từ user đã xác thực; `ON DELETE RESTRICT` |
| `title` | `VARCHAR(200) NOT NULL` | Bắt buộc ngay khi tạo `DRAFT` |
| `description` | `TEXT NOT NULL` | Bắt buộc ngay khi tạo `DRAFT`; chỉ field được sửa trực tiếp khi `PUBLISHED` |
| `location` | `VARCHAR(255) NULL` | Tùy chọn |
| `employment_type` | Enum `employment_type NOT NULL` (`FULL_TIME`, `PART_TIME`, `INTERNSHIP`, `CONTRACT`) | Bắt buộc ngay khi tạo `DRAFT`; phải thuộc enum |
| `work_mode` | Enum `work_mode NULL` (`ONSITE`, `REMOTE`, `HYBRID`) | Tùy chọn, không đặt default `ONSITE` (phục vụ lọc P0 Module 07) |
| `salary_min` | `DECIMAL(15,2) NULL` (VNĐ) | Không âm nếu có (`chk_jobs_salary_non_negative`) |
| `salary_max` | `DECIMAL(15,2) NULL` (VNĐ) | Không âm; `salary_max >= salary_min` khi cả hai có giá trị (`chk_jobs_salary_range`) |
| `deadline` | `DATE NULL` | Tin không có `deadline` vẫn hiển thị bình thường khi `PUBLISHED` và Company đủ điều kiện. Tin có `deadline` hết hạn sau cuối ngày `deadline` (`23:59:59`) theo múi giờ `Asia/Ho_Chi_Minh` (UTC+7): còn hạn khi `deadline >= today_vn`, hết hạn khi `deadline < today_vn` |
| `status` | Enum `job_status NOT NULL`, default `DRAFT` | `DRAFT`, `PENDING_APPROVAL`, `PUBLISHED`, `REJECTED`, `CLOSED` (không có `APPROVED`) |
| `rejection_reason` | `TEXT NULL` | Bắt buộc không rỗng khi `status = 'REJECTED'` (`chk_jobs_rejection_reason_required`); xóa về `NULL` khi `APPROVE` |
| `reviewed_by` | `UUID NULL` tham chiếu `users(id)` | `ON DELETE SET NULL`; cập nhật khi `APPROVE` / `REJECT` |
| `reviewed_at` | `TIMESTAMPTZ(6) NULL` | Thời điểm duyệt/từ chối gần nhất |
| `created_at` | `TIMESTAMPTZ(6) NOT NULL` | Thời điểm tạo (`DEFAULT CURRENT_TIMESTAMP`) |
| `updated_at` | `TIMESTAMPTZ(6) NOT NULL` | Thời điểm cập nhật (`DEFAULT CURRENT_TIMESTAMP`) |

**Ràng buộc kiểm tra (`CHECK` constraints):**
- `chk_jobs_salary_non_negative`: `(salary_min IS NULL OR salary_min >= 0) AND (salary_max IS NULL OR salary_max >= 0)`
- `chk_jobs_salary_range`: `salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min`
- `chk_jobs_rejection_reason_required`: `status <> 'REJECTED' OR (rejection_reason IS NOT NULL AND btrim(rejection_reason) <> '')`

**Hệ thống Index thực tế trên `jobs`:**
- `idx_jobs_company_id` trên `(company_id)`
- `idx_jobs_status_deadline` trên `(status, deadline)`
- `idx_jobs_created_id_desc` trên `(created_at DESC, id DESC)`
- `idx_jobs_published_recent` (Partial Index) trên `(created_at DESC, id DESC) WHERE status = 'PUBLISHED'`

### 8.3. `job_skills`

| Cột | Kiểu/ý nghĩa | Quy tắc |
|---|---|---|
| `id` | `UUID`, PK | Default `gen_random_uuid()` |
| `job_id` | `UUID NOT NULL` tham chiếu `jobs(id)` | Bắt buộc; `ON DELETE CASCADE` |
| `skill_name` | `VARCHAR(100) NOT NULL` | Không rỗng (`chk_job_skills_name_not_blank`: `btrim(skill_name) <> ''`); không trùng không phân biệt hoa/thường và khoảng trắng đầu/cuối |
| `required_level` | `VARCHAR(30) NULL` | Tùy chọn |

- **Expression Unique Index `uq_job_skills_name`:** `UNIQUE` trên `(job_id, LOWER(btrim(skill_name)))` (đồng bộ quy ước với `student_skills`; `schema.prisma` chủ động không khai báo `@@unique` để dùng Expression Unique Index ở SQL).
- **Expression Index `idx_job_skills_lower_skill_name`:** Index trên `LOWER(btrim(skill_name))` tối ưu cho bộ lọc kỹ năng (OR logic) ở Module 07.

### 8.4. Audit bằng `activity_logs`

Bảng hiện có của Module 15 gồm các trường chính `actor_user_id`, `action`, `resource_type`, `resource_id`, `old_values`, `new_values`, `created_at` (cùng metadata như IP/User-Agent nếu có). Module 06 phát Audit Event; Module 15 chịu trách nhiệm validate/persist.

Ví dụ payload duyệt Job:

```json
{
  "action": "APPROVE_JOB",
  "resource_type": "JOB",
  "resource_id": "<job-uuid>",
  "old_values": { "status": "PENDING_APPROVAL" },
  "new_values": { "status": "PUBLISHED" }
}
```

Ví dụ payload từ chối:

```json
{
  "action": "REJECT_JOB",
  "resource_type": "JOB",
  "resource_id": "<job-uuid>",
  "old_values": { "status": "PENDING_APPROVAL" },
  "new_values": { "status": "REJECTED", "reason": "<rejection-reason>" }
}
```

Đây là event payload minh họa, không phải chỉ thị để Module 06 ghi trực tiếp vào `activity_logs`.

### 8.5. Audit actions đề xuất

| Action | Trigger |
|---|---|
| `CREATE_JOB` | Tạo Job nháp |
| `UPDATE_JOB` | Cập nhật Job hợp lệ |
| `SUBMIT_JOB` | Gửi xét duyệt |
| `APPROVE_JOB` | Duyệt sang `PUBLISHED` |
| `REJECT_JOB` | Từ chối, có reason |
| `RESUBMIT_JOB` | Gửi lại Job |
| `CLOSE_JOB` | Đóng thủ công |
| `AUTO_CLOSE_EXPIRED_JOB` | Scheduler đóng Job hết hạn |

Audit payload không được chứa credential hoặc dữ liệu nhạy cảm không cần thiết.

---

## 9. API REQUIREMENTS — PROPOSED BASELINE

> Endpoint dưới đây là đề xuất cho SRS, chưa phải API contract cuối. Đồng bộ tên route, DTO, response và error code trong API Specification/Swagger.

### 9.1. Employer/Recruiter

| Method | Endpoint | Mục đích |
|---|---|---|
| `POST` | `/jobs` | Tạo Job nháp |
| `GET` | `/jobs/mine` | Danh sách Job user có quyền quản lý |
| `GET` | `/jobs/:id` | Xem chi tiết có quyền |
| `PATCH` | `/jobs/:id` | Cập nhật theo trạng thái/field whitelist |
| `POST` | `/jobs/:id/submit` | Submit/resubmit |
| `POST` | `/jobs/:id/close` | Đóng Job nếu có quyền |

### 9.2. Career Center

| Method | Endpoint | Mục đích |
|---|---|---|
| `GET` | `/jobs/pending-approval` | Queue xét duyệt, có phân trang |
| `GET` | `/jobs/:id` | Xem chi tiết |
| `POST` | `/jobs/:id/approve` | Chuyển thẳng sang `PUBLISHED` |
| `POST` | `/jobs/:id/reject` | Từ chối, body có `reason` |
| `POST` | `/jobs/:id/close` | Đóng Job nếu có permission |

Không tạo `/publish` riêng trong P0 vì Approve đã chuyển trực tiếp sang `PUBLISHED`.

### 9.3. HTTP errors đề xuất

| Tình huống | HTTP |
|---|---|
| Body/params không hợp lệ | `400 Bad Request` |
| Chưa đăng nhập | `401 Unauthorized` |
| Không có quyền/ownership | `403 Forbidden` hoặc `404` theo chính sách |
| Job không tồn tại | `404 Not Found` |
| State transition sai/xử lý đồng thời | `409 Conflict` |
| Company không eligible | Mã lỗi nghiệp vụ thống nhất, đề xuất `403` |
| Lỗi không mong đợi | `500 Internal Server Error` |

### 9.4. DTO/security

- Client không được tự ghi `status`, `created_by`, reviewer metadata hoặc đổi `company_id` trái phép.
- Reject bắt buộc có `reason`.
- Validate enum `employment_type`, salary min/max, required fields.
- Review queue có pagination; sort/filter dùng whitelist.
- Swagger/OpenAPI mô tả permission, validation và error response.

---

## 10. TRANSACTION VÀ TÍNH TOÀN VẸN

| Nghiệp vụ | Thay đổi cần atomicity |
|---|---|
| Create Job | `jobs` + `job_skills` |
| Update Job | Các field được phép và skills nếu có cập nhật |
| Submit | Kiểm tra trạng thái và chuyển sang `PENDING_APPROVAL` |
| Approve/Reject | Cập nhật status có điều kiện để ngăn xử lý đồng thời |
| Resubmit | Kiểm tra `REJECTED`, validate, chuyển `PENDING_APPROVAL` |
| Close | Cập nhật có điều kiện `PUBLISHED → CLOSED` |
| Auto-close | Batch update có điều kiện; retry an toàn |

Nguyên tắc:
1. Transaction ngắn, không giữ trong lúc gọi mạng hoặc xử lý lâu.
2. Dùng conditional update/optimistic concurrency hoặc lock phù hợp để ngăn hai reviewer xử lý cùng một Job thành công.
3. Không được âm thầm bỏ Audit Event khi thay đổi trạng thái đã commit.
4. `activity_logs` thuộc Module 15; Module 06 không tự insert. Cơ chế tích hợp có thể phát event sau commit hoặc dùng transactional outbox nếu kiến trúc cần bảo đảm không mất event; cần chốt với Technical Architecture.
5. Scheduler phải idempotent; chỉ phát audit khi chuyển trạng thái thực sự thành công.
6. Module 08 kiểm tra cả `status` và `deadline`, không phụ thuộc riêng scheduler.

---

## 11. SCHEDULED JOB — AUTO-CLOSE

- Chỉ xử lý Job đang `PUBLISHED`, có `deadline IS NOT NULL` và `deadline < today_vn`, trong đó tin có `deadline` hết hạn **sau cuối ngày `deadline` (`23:59:59`)** theo múi giờ **`Asia/Ho_Chi_Minh` (UTC+7)**.
- Lưu ý kỹ thuật: container PostgreSQL thường chạy UTC nên không dùng `CURRENT_DATE` trực tiếp — dùng `(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date` hoặc truyền ngày hiện tại theo múi giờ `Asia/Ho_Chi_Minh` từ Backend.
- Cập nhật có điều kiện để không ghi đè Job đã đóng thủ công.
- Phát `AUTO_CLOSE_EXPIRED_JOB` qua Audit contract.
- Có logging, retry an toàn; lỗi một Job không chặn toàn bộ batch.
- Không phát notification trùng khi scheduler retry.
- Module 08 từ chối Application khi deadline qua dù scheduler chưa chạy.

**Cần chốt:** hành vi khi Company `SUSPENDED`. Baseline hiện chưa quyết định tự động chuyển Job sang `CLOSED` chỉ vì Company bị suspend.

---

## 12. NOTIFICATION VÀ AUDIT EVENT

### 12.1. Audit Event

| Trigger | Action |
|---|---|
| Create | `CREATE_JOB` |
| Update | `UPDATE_JOB` |
| Submit | `SUBMIT_JOB` |
| Approve | `APPROVE_JOB` |
| Reject | `REJECT_JOB` |
| Resubmit | `RESUBMIT_JOB` |
| Manual close | `CLOSE_JOB` |
| Auto-close | `AUTO_CLOSE_EXPIRED_JOB` |

Event tối thiểu xác định action, resource type/ID, actor nếu có, trạng thái trước/sau và thời điểm. Với auto-close, actor có thể null nếu contract cho phép; nguồn hệ thống cần được thể hiện trong event metadata.

### 12.2. Notification Event

Module 12 sở hữu template, recipient resolution, persistence, retry và inbox. Module 06 chỉ phát event theo contract. Trigger có thể gồm:
- Job được submit: thông báo Career Center.
- Job được approve/reject: thông báo Employer/Recruiter.
- Job auto-close: thông báo nếu baseline notification yêu cầu.

Không bắt buộc email nếu baseline chưa yêu cầu.

---

## 13. SECURITY & PRIVACY

| Mã | Requirement |
|---|---|
| `SEC-JOB-01` | API quản lý Job yêu cầu authentication |
| `SEC-JOB-02` | Backend enforce RBAC trên mọi thao tác |
| `SEC-JOB-03` | Employer chỉ truy cập Job thuộc Company trong phạm vi quyền |
| `SEC-JOB-04` | `company_id` được kiểm tra phía Backend, không tin Client |
| `SEC-JOB-05` | Client không tự đặt `status`, `created_by` hoặc reviewer metadata |
| `SEC-JOB-06` | Chỉ Career Center có permission được Approve/Reject |
| `SEC-JOB-07` | Job không `PUBLISHED` không được trả như Job công khai |
| `SEC-JOB-08` | Company eligibility được kiểm tra qua Module 04 contract |
| `SEC-JOB-09` | Job `CLOSED`/hết deadline không nhận Application mới; Module 08 kiểm tra độc lập |
| `SEC-JOB-10` | Audit payload không chứa credential/PII không cần thiết |
| `SEC-JOB-11` | Reason từ chối chỉ hiển thị cho actor liên quan có quyền; 3 cột nội bộ (`rejection_reason`, `reviewed_by`, `reviewed_at`) phải bị loại khỏi DTO/select allowlist của API công khai Module 07 |
| `SEC-JOB-12` | System Admin không mặc nhiên có business permission duyệt Job |

---

## 14. NON-FUNCTIONAL REQUIREMENTS

| Mã | Nhóm | Yêu cầu | Kiểm tra |
|---|---|---|---|
| `NFR-JOB-01` | Security | RBAC/ownership ở Backend | Negative API tests |
| `NFR-JOB-02` | Integrity | Chỉ cho state transition hợp lệ | Integration tests |
| `NFR-JOB-03` | Integrity | Không xử lý trùng khi hai reviewer thao tác đồng thời | Concurrency test |
| `NFR-JOB-04` | Auditability | Hành động quan trọng phát Audit Event | Contract/integration test |
| `NFR-JOB-05` | Reliability | Scheduler idempotent, retry được | Scheduler test |
| `NFR-JOB-06` | Maintainability | Không truy cập repository nội bộ module khác | Code review |
| `NFR-JOB-07` | API | API được mô tả bằng Swagger/OpenAPI | Swagger review |
| `NFR-JOB-08` | Validation | Enum, salary và field whitelist được validate | Unit/API test |
| `NFR-JOB-09` | Performance | Review queue/list có pagination | API/code review |
| `NFR-JOB-10` | Reliability | Lỗi một Job auto-close không chặn các Job khác | Scheduler test |

---

## 15. TEST SCENARIOS / ACCEPTANCE CHECKLIST

| ID | Kịch bản | Kết quả mong đợi |
|---|---|---|
| `TC-JOB-01` | Employer tạo Job hợp lệ | Tạo `DRAFT` |
| `TC-JOB-02` | Client truyền `status=PUBLISHED` khi tạo | Không chấp nhận status Client |
| `TC-JOB-03` | Employer truy cập Job Company khác | Bị từ chối |
| `TC-JOB-04` | Company chưa `APPROVED` submit Job | Bị chặn bởi Company policy |
| `TC-JOB-05` | Submit thiếu field bắt buộc | Validation error, status không đổi |
| `TC-JOB-06` | Salary âm | Validation error |
| `TC-JOB-07` | `salary_max < salary_min` | Validation error |
| `TC-JOB-08` | Submit Job `DRAFT` hợp lệ | `PENDING_APPROVAL` |
| `TC-JOB-09` | Submit lặp Job đang pending | `409`, không chuyển trùng |
| `TC-JOB-10` | Reject không có reason | `400`, status không đổi |
| `TC-JOB-11` | Employer gọi Approve | `403` |
| `TC-JOB-12` | Career Center Approve Job pending | Chuyển trực tiếp `PUBLISHED` |
| `TC-JOB-13` | Approve Job không còn pending | `409` |
| `TC-JOB-14` | Employer sửa Job pending | Bị từ chối |
| `TC-JOB-15` | Employer sửa Job rejected | Nội dung đổi, status vẫn `REJECTED` |
| `TC-JOB-16` | Resubmit Job rejected hợp lệ | `PENDING_APPROVAL` |
| `TC-JOB-17` | Student truy cập Job `DRAFT` qua public API | Không trả như Job công khai |
| `TC-JOB-18` | Application gửi tới Job `CLOSED` | Module 08 từ chối |
| `TC-JOB-19` | Hai reviewer cùng xử lý một Job | Chỉ một chuyển trạng thái thành công |
| `TC-JOB-20` | Sửa description của Job `PUBLISHED` | Cho phép, status giữ nguyên |
| `TC-JOB-21` | Sửa title của Job `PUBLISHED` | Từ chối |
| `TC-JOB-22` | Scheduler xử lý Job published hết hạn | Chuyển `CLOSED` |
| `TC-JOB-23` | Scheduler chạy lại với Job closed | Không chuyển/audit trùng |
| `TC-JOB-24` | Deadline qua nhưng scheduler chưa chạy | Module 08 vẫn từ chối Application |
| `TC-JOB-25` | Company suspended khi Job published | Không hiển thị/nhận apply bình thường; không tự đổi status nếu chưa có rule |
| `TC-JOB-26` | Status transition thành công | Audit Event có action/resource/status cũ-mới |
| `TC-JOB-27` | Audit service gặp lỗi | Không âm thầm bỏ audit; retry/outbox theo kiến trúc |
| `TC-JOB-28` | Client gửi field hệ thống ngoài whitelist | Không ghi đè dữ liệu hệ thống |

---

## 16. TRACEABILITY

| Functional Requirement | Use Case | Entity/Resource | API đề xuất | Test |
|---|---|---|---|---|
| `FR-JOB-01` | `UC-JOB-01`, `UC-JOB-02` | `jobs`, `job_skills` | `POST /jobs`, `GET /jobs/:id`, `PATCH /jobs/:id` | `TC-JOB-01..07`, `14..15`, `20..21`, `28` |
| `FR-JOB-02` | `UC-JOB-03`, `UC-JOB-07` | `jobs`, Audit Event | `POST /jobs/:id/submit` | `TC-JOB-04..09`, `16` |
| `FR-JOB-03` | `UC-JOB-04..06` | `jobs`, `activity_logs` via Module 15 | queue, `/approve`, `/reject` | `TC-JOB-10..13`, `19`, `26..27` |
| `FR-JOB-04` | `UC-JOB-05`, `UC-JOB-08` | `jobs`, Audit Event | `/approve`, `/close`, scheduler | `TC-JOB-18`, `22..25` |
| `FR-JOB-05` | Module 07 | Public Job contract | Module 07 API | `TC-JOB-17` |
| `FR-JOB-06` P1 | Module 07 | `saved_jobs` | Module 07 API | Ngoài Module 06 |

---

## 17. DEPENDENCY OVERVIEW

```text
Module 01 — Authentication & RBAC
        │
        ▼
Module 06 — Job Management ───────────► Module 15 — Audit Log
        │                               Audit Event → activity_logs
        ├──► Module 04 — Company Eligibility Policy
        ├──► Module 05 — Company data/ownership contract
        ├──► Module 07 — Job Discovery (public eligible Job)
        ├──► Module 08 — Application (status/deadline validation)
        └──► Module 12 — Notification (Notification Event)
```

**Ghi chú liên module:** Backend Module 07 (Job Discovery/Bookmark) đã triển khai trong `JobModule` cùng `JobDiscoveryController`/`JobDiscoveryService` nhưng tách route công khai `/api/v1/jobs` khỏi `/api/v1/employer/jobs` và `/api/v1/career-center/jobs`. Bảng `saved_jobs` thuộc phạm vi sở hữu P1 của Module 07; không thay đổi các `OQ-JOB-*` đang chờ quyết định.

Required: Module 01, Module 04 eligibility contract và Module 15 Audit contract. Module 12 được tích hợp khi phát sinh notification thuộc baseline. Không phụ thuộc AI, SSO, OTP, external job posting hoặc third-party ATS.

---

## 18. OPEN QUESTIONS / DESIGN DECISIONS

| ID | Vấn đề | Trạng thái |
|---|---|---|
| `OQ-JOB-01` | `deadline DATE` hết hạn đầu ngày hay sau cuối ngày? | **Đã chốt (Resolved):** Tin có `deadline` hết hạn sau cuối ngày `deadline` (`23:59:59`) theo múi giờ `Asia/Ho_Chi_Minh` (UTC+7): còn hạn khi `deadline >= today_vn`, hết hạn khi `deadline < today_vn`. |
| `OQ-JOB-02` | Timezone scheduler | **Đã chốt (Resolved):** Sử dụng múi giờ `Asia/Ho_Chi_Minh` (UTC+7); không dùng `CURRENT_DATE` trực tiếp khi DB chạy UTC mà dùng `(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date` hoặc ngày VN từ Backend. |
| `OQ-JOB-03` | Audit Event persist đồng bộ, sau commit hay qua outbox? | Cần thống nhất với Technical Architecture |
| `OQ-JOB-04` | Company `SUSPENDED` có tự động đóng Job published không? | Chưa chốt; hiện chỉ chặn tuyển dụng bình thường |
| `OQ-JOB-05` | Ai được đóng Job thủ công? | Actor phải có permission; chốt trong permission matrix (ghi chú: `seed.ts` hiện có `JOB_SEARCH`, `JOB_BOOKMARK`, `JOB_CREATE`, `JOB_UPDATE`, `JOB_APPROVE` — chưa có mã `JOB_CLOSE` riêng) |
| `OQ-JOB-06` | Reviewer/rejection reason có cần cột riêng trong `jobs` không? | **Đã chốt (Resolved):** Đã bổ sung đủ 3 cột `rejection_reason TEXT NULL`, `reviewed_by UUID NULL` (`ON DELETE SET NULL`), `reviewed_at TIMESTAMPTZ(6) NULL` trên `jobs` ở `TASK-S3-04` (đồng bộ `company_verification_requests`); lịch sử đầy đủ vẫn qua `activity_logs` của Module 15. |
| `OQ-JOB-07` | Có cần version history cho nội dung Job không? | Ngoài scope P0 hiện tại |
| `OQ-JOB-08` | Job không có deadline có được phép không? | **Đã chốt (Resolved):** Cho phép (`deadline DATE NULL`); tin không có `deadline` vẫn hiển thị bình thường khi `PUBLISHED` và Company đủ điều kiện; scheduler chỉ xử lý Job có `deadline`. |

---

## 19. TIÊU CHÍ HOÀN THÀNH

- [ ] Đủ chức năng P0 trong scope.
- [ ] State transition đúng ma trận Mục 4.
- [ ] RBAC, ownership và Company eligibility được enforce ở Backend.
- [ ] Quy tắc sửa Job theo trạng thái được áp dụng.
- [ ] Approve trực tiếp sang `PUBLISHED`; Reject yêu cầu reason.
- [ ] Job hết hạn auto-close; Module 08 kiểm tra deadline độc lập.
- [ ] Audit Event được phát qua Module 15; Module 06 không ghi trực tiếp `activity_logs`.
- [ ] API có validation, pagination và Swagger/OpenAPI.
- [ ] Có test business rules, race conditions và scheduler.
- [ ] Không thêm `job_status_histories`.
- [ ] Không triển khai tính năng ngoài scope MVP.

---

## 20. TÓM TẮT MODULE

```text
MODULE 06 — JOB MANAGEMENT

Lifecycle
├── Create → DRAFT
├── Submit → PENDING_APPROVAL
├── Approve → PUBLISHED
├── Reject (+ reason) → REJECTED
│       └── Edit (still REJECTED) → Resubmit → PENDING_APPROVAL
├── Published: only description can be edited directly
└── Close/Expiry → CLOSED

Governance
├── RBAC + Ownership at Backend
├── Company eligibility contract from Module 04
├── Discovery belongs to Module 07
├── Application eligibility belongs to Module 08
├── Audit Event → Module 15 → activity_logs
└── Notification Event → Module 12
```

**Kết luận:** Module 06 sở hữu vòng đời Job, thực thi quyền và Company eligibility, đồng thời bảo đảm state transition hợp lệ. Theo quyết định hiện tại, không tạo bảng `job_status_histories`; các hành động quan trọng được audit qua `activity_logs` do Module 15 sở hữu. Cần có cơ chế tích hợp đáng tin cậy để không mất Audit Event khi xảy ra lỗi.

---

## 21. LỊCH SỬ HIỆU CHỈNH

| Phiên bản | Nội dung |
|---|---|
| `1.0.0` | Đặc tả Module 06; Approve trực tiếp sang `PUBLISHED`; sửa Job `REJECTED` giữ trạng thái đến khi Resubmit; Job `PUBLISHED` chỉ sửa `description`; auto-close khi hết hạn; dùng `activity_logs` thay vì tạo `job_status_histories`. |
| `1.1.0` | Đồng bộ theo `TASK-S3-04` (`backend/prisma/schema.prisma` và migration `20261217113301_add_jobs_module_06`): bổ sung `work_mode`, `rejection_reason`, `reviewed_by`, `reviewed_at` và quy tắc cập nhật khi `REJECT`/`RESUBMIT`/`APPROVE`; ghi rõ `title`, `description`, `employment_type` là `NOT NULL` khi tạo `DRAFT`; bổ sung `ON DELETE`, `CHECK` constraints và 4 index thực tế trên `jobs`; cập nhật `uq_job_skills_name`, `chk_job_skills_name_not_blank`, `idx_job_skills_lower_skill_name` trên `job_skills`; chốt `OQ-JOB-01`, `OQ-JOB-02`, `OQ-JOB-06`, `OQ-JOB-08` và quy ước `deadline` UTC+7; bổ sung lưu ý ẩn 3 cột kiểm duyệt ở API công khai Module 07 (`SEC-JOB-11`). |
