# Kế Hoạch & Kịch Bản Kiểm Thử API Bằng Postman — Modules 06, 07, 03

> **Phạm vi:** Tổng hợp toàn bộ các trường hợp kiểm thử API bám sát code backend đã triển khai tại:
> - **Module 06 — Job Management:** `backend/src/modules/job/controllers/employer-job.controller.ts`, `career-center-job.controller.ts`, `job.service.ts`, `job-auto-close.service.ts`
> - **Module 07 — Job Discovery:** `backend/src/modules/job/controllers/job-discovery.controller.ts`, `job-discovery.service.ts`
> - **Module 03 — Student Career Discovery:** `backend/src/modules/student/controllers/student.controller.ts` (`PATCH /students/me/visibility`), `employer-student-profile.controller.ts`, `career-profile.controller.ts`, `student.service.ts`, `common/utils/data-masking.util.ts`

---

## 0. Thiết lập môi trường Postman & Pre-conditions

### 0.1. Cấu hình chung
- **Base URL (`{{baseUrl}}`):** `http://localhost:3000/api/v1`
- **Global Pipes (`main.ts`):** `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } })` — mọi trường thừa ngoài DTO đều trả về `400 Bad Request`.
- **Global Guards (`app.module.ts`):** Chạy tuần tự `JwtAuthGuard` $\rightarrow$ `RolesGuard` $\rightarrow$ `PermissionsGuard`.
  - Thiếu/sai/hết hạn JWT $\rightarrow$ `401 Unauthorized`.
  - Tài khoản có `mustChangePassword = true` $\rightarrow$ `403 Forbidden` (`errorCode: PASSWORD_CHANGE_REQUIRED`) ở mọi endpoint ngoài `/auth/change-password`, `/auth/password`, `/auth/logout`.
  - Sai `@Roles(...)` hoặc thiếu `@RequirePermissions(...)` $\rightarrow$ `403 Forbidden`.

### 0.2. Lấy JWT Access Token đưa vào Postman Environment
- **Cho `EMPLOYER`, `CAREER_CENTER`, `ADMIN`:** Gọi `POST {{baseUrl}}/auth/login` với body:
  ```json
  {
    "email": "hr@company.vn",
    "password": "Password@123"
  }
  ```
  Lấy `data.accessToken` gán vào biến môi trường Postman tương ứng.
- **Lưu ý cho `STUDENT`:** `POST /auth/login` chặn `STUDENT` với `403 Forbidden (SSO_REQUIRED)`. Để lấy `token_student_active`, thực hiện đăng nhập qua Google SSO trên trình duyệt (`GET /api/v1/auth/google`), sau đó lấy JWT từ URL `/auth/callback?token=...` hoặc `localStorage.getItem("access_token")`.

### 0.3. Danh sách biến token & dữ liệu mẫu khuyến nghị trong Postman Environment

| Biến Postman | Mô tả tài khoản / Dữ liệu cần chuẩn bị |
|---|---|
| `token_employer_approved` | Tài khoản `EMPLOYER` liên kết `CompanyContact` (`isActive = true`) thuộc công ty A có `verificationStatus = APPROVED` |
| `token_employer_other` | Tài khoản `EMPLOYER` thuộc công ty B (`APPROVED`) — dùng test chống IDOR |
| `token_employer_pending` | Tài khoản `EMPLOYER` thuộc công ty `PENDING` hoặc `REJECTED` |
| `token_employer_suspended` | Tài khoản `EMPLOYER` thuộc công ty `SUSPENDED` |
| `token_career_center` | Tài khoản `CAREER_CENTER` (`ACTIVE`, có `JOB_APPROVE`, `JOB_SEARCH`, `STUDENT_PROFILE_READ`) |
| `token_student_active` | Tài khoản `STUDENT` (`users.status = ACTIVE`, `student_masters.status = ACTIVE`, có `JOB_SEARCH`, `JOB_BOOKMARK`) |
| `token_student_other` | Tài khoản `STUDENT` thứ 2 — dùng test Anti-IDOR Bookmark |
| `token_admin` | Tài khoản `ADMIN` (chỉ có `JOB_SEARCH`; không có `JOB_CREATE`, `JOB_UPDATE`, `JOB_APPROVE`, `JOB_BOOKMARK`, `STUDENT_PROFILE_READ`) |
| `todayVn` | Ngày hôm nay theo múi giờ Việt Nam `Asia/Ho_Chi_Minh` (`YYYY-MM-DD`) |
| `yesterdayVn` | Ngày hôm qua theo múi giờ Việt Nam (`YYYY-MM-DD`) |
| `futureDate` | Ngày tương lai hợp lệ (`YYYY-MM-DD`) |

---

## PHẦN 1: MODULE 6 — JOB MANAGEMENT

### 1.1. Tổng hợp Endpoints Module 6

| Method | Endpoint | Role | Permission | Ghi chú |
|---|---|---|---|---|
| `POST` | `/employer/jobs` | `EMPLOYER` | `JOB_CREATE` | Tạo tin nháp (`DRAFT`), chặn nếu công ty chưa `APPROVED` |
| `GET` | `/employer/jobs` | `EMPLOYER` | — | Danh sách tin thuộc công ty của mình |
| `GET` | `/employer/jobs/:id` | `EMPLOYER` | — | Chi tiết tin thuộc công ty của mình (`ParseUUIDPipe v4`) |
| `PATCH` | `/employer/jobs/:id` | `EMPLOYER` | `JOB_UPDATE` | Sửa tin theo ma trận trạng thái vòng đời |
| `POST` | `/employer/jobs/:id/submit` | `EMPLOYER` | `JOB_UPDATE` | `DRAFT`/`REJECTED` $\rightarrow$ `PENDING_APPROVAL` (`EmptyBodyPipe`) |
| `POST` | `/employer/jobs/:id/close` | `EMPLOYER` | `JOB_UPDATE` | `PUBLISHED` $\rightarrow$ `CLOSED` (`EmptyBodyPipe`) |
| `GET` | `/career-center/jobs` | `CAREER_CENTER` | `JOB_APPROVE` | Hàng đợi xét duyệt (mặc định `PENDING_APPROVAL`, `updatedAt DESC`) |
| `GET` | `/career-center/jobs/:id` | `CAREER_CENTER` | `JOB_APPROVE` | Chi tiết tin kèm `canApprove`, `approveBlockReasons` |
| `POST` | `/career-center/jobs/:id/approve` | `CAREER_CENTER` | `JOB_APPROVE` | `PENDING_APPROVAL` $\rightarrow$ `PUBLISHED` (`EmptyBodyPipe`) |
| `POST` | `/career-center/jobs/:id/reject` | `CAREER_CENTER` | `JOB_APPROVE` | `PENDING_APPROVAL` $\rightarrow$ `REJECTED` (`RejectJobDto`) |
| `POST` | `/career-center/jobs/:id/close` | `CAREER_CENTER` | `JOB_APPROVE` | `PUBLISHED` $\rightarrow$ `CLOSED` (`CloseJobDto` tùy chọn) |

---

### 1.2. Employer — Tạo tin tuyển dụng nháp (`POST /employer/jobs`)

| Mã TC | Nhóm | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M6-01** | Auth | Không gửi header `Authorization` hoặc gửi JWT hết hạn/sai | `401 Unauthorized` |
| **M6-02** | RBAC | Gọi bằng `token_student_active`, `token_career_center`, `token_admin` hoặc `EMPLOYER` thiếu quyền `JOB_CREATE` | `403 Forbidden` |
| **M6-03** | Business Gate | Gọi bằng `token_employer_pending` (`PENDING`/`REJECTED`), `token_employer_suspended` (`SUSPENDED`) hoặc tài khoản `EMPLOYER` có `CompanyContact.isActive = false` | `403 Forbidden` |
| **M6-04** | Happy Path | `token_employer_approved` + payload đầy đủ: `title`, `description`, `employmentType`, `workMode`, `location`, `salaryMin`, `salaryMax`, `deadline = {{futureDate}}`, `skills` | `201 Created`; `status = "DRAFT"`, `rejectionReason = null`, `reviewedBy = null`, `reviewedAt = null`, `isExpired = false`, `companyId` & `createdBy` suy ra từ JWT; có `ActivityLog` action `CREATE_JOB` |
| **M6-05** | Happy Path | Payload tối thiểu: chỉ gửi `title`, `description`, `employmentType` | `201 Created`; `workMode = null`, `location = null`, `salaryMin = null`, `salaryMax = null`, `deadline = null`, `skills = []` |
| **M6-06** | Boundary | `salaryMin = 0`, `salaryMax = 0`; hoặc `salaryMin = 5000000`, `salaryMax = 5000000`; hoặc `salaryMin = 5000000.25` (2 số thập phân); hoặc chỉ truyền `salaryMin` không truyền `salaryMax` | `201 Created` |
| **M6-07** | Boundary | `deadline = {{todayVn}}` (ngày hôm nay theo `Asia/Ho_Chi_Minh`, UTC+7) | `201 Created` |
| **M6-08** | Boundary | `skills` có đúng `30` phần tử (`MAX_JOB_SKILLS`), `location` chuỗi rỗng `""` (tự chuẩn hóa về `null`), `requiredLevel` chuỗi rỗng `""` (về `null`) | `201 Created` |
| **M6-09** | Validation | Thiếu `title` / `description` / `employmentType`, hoặc `title: "   "`, `description: "   "` | `400 Bad Request` |
| **M6-10** | Validation | `title` > 200 ký tự, `location` > 255 ký tự, `skillName` > 100 ký tự, `requiredLevel` > 30 ký tự, hoặc `skills` có `31` phần tử | `400 Bad Request` |
| **M6-11** | Validation (Strict Type) | Gửi `title: 123`, `description: true`, `salaryMin: true`, `salaryMin: "1e5"`, `salaryMin: ""`, `salaryMin: 10.123` (3 chữ số thập phân) | `400 Bad Request` (không bị `enableImplicitConversion` ép kiểu ngầm) |
| **M6-12** | Validation (Salary) | `salaryMin: -1`, `salaryMax: -100`, `salaryMin: 10000000000000` (vượt `9999999999999.99`), hoặc `salaryMin: 12000000, salaryMax: 8000000` | `400 Bad Request` |
| **M6-13** | Validation (Deadline) | `deadline: "22-12-2026"`, `deadline: "2026-02-30"` (ngày không tồn tại), `deadline: "   "`, `deadline: ""`, hoặc `deadline: "{{yesterdayVn}}"` | `400 Bad Request` |
| **M6-14** | Validation (Enum) | `employmentType: "FREELANCE"` hoặc `workMode: "FLEXIBLE"` | `400 Bad Request` |
| **M6-15** | Validation (Skills) | `skills` trùng tên không phân biệt hoa/thường (`[{"skillName":"TypeScript"}, {"skillName":" typescript "}]`) hoặc `skillName: "   "` | `400 Bad Request` |
| **M6-16** | Anti-Mass-Assignment | Gửi kèm `status: "PUBLISHED"`, `companyId`, `createdBy`, `reviewedBy`, `rejectionReason` | `400 Bad Request` (`forbidNonWhitelisted`) |

**Payload mẫu cho M6-04:**
```json
{
  "title": "  Thực tập sinh Backend NestJS  ",
  "description": "Phát triển RESTful API với NestJS, PostgreSQL và Prisma ORM.",
  "location": "Long Xuyên, An Giang",
  "employmentType": "INTERNSHIP",
  "workMode": "HYBRID",
  "salaryMin": 5000000,
  "salaryMax": 8000000,
  "deadline": "2026-12-31",
  "skills": [
    { "skillName": "TypeScript", "requiredLevel": "Cơ bản" },
    { "skillName": "PostgreSQL", "requiredLevel": "Khá" }
  ]
}
```

---

### 1.3. Employer — Danh sách & Chi tiết tin của mình (`GET /employer/jobs`, `GET /employer/jobs/:id`)

| Mã TC | Endpoint | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M6-17** | `GET /employer/jobs` | Gọi không query param bằng `token_employer_approved` | `200 OK`; mặc định `page=1, limit=10, sortBy=createdAt, sortOrder=desc`; chỉ trả tin của công ty A; `reviewedBy` hiển thị `"Career Center"` hoặc `null` |
| **M6-18** | `GET /employer/jobs` | Lọc `status`, `employmentType`, `workMode`, `search` (theo `title` insensitive), `sortBy` (`createdAt`, `updatedAt`, `deadline`, `title`), `sortOrder` (`asc`/`desc`) | `200 OK`; khi `sortBy=deadline`, bản ghi `deadline = null` nằm cuối |
| **M6-19** | `GET /employer/jobs` | Kiểm tra cờ `isExpired` trên các tin | `isExpired = true` **chỉ khi** `status = PUBLISHED` và `deadline < todayVn`; tin `DRAFT`/`REJECTED`/`CLOSED` có `deadline < todayVn` vẫn `isExpired = false` |
| **M6-20** | `GET /employer/jobs` | Gọi bằng `token_employer_suspended` | `200 OK` (cho phép xem lại danh sách tin cũ) |
| **M6-21** | `GET /employer/jobs` | `page=0`, `limit=51`, `status=UNKNOWN`, `sortBy=salaryMin`, `search` > 100 ký tự | `400 Bad Request` |
| **M6-22** | `GET /employer/jobs/:id` | Xem tin công ty A / Xem tin công ty B bằng `token_employer_approved` (Anti-IDOR) / `:id = abc` | Tin mình: `200 OK` (lưu ý `skills` sort theo `skillName asc`); tin công ty B: `404 Not Found`; UUID sai: `400 Bad Request` |

---

### 1.4. Employer — Cập nhật tin theo vòng đời (`PATCH /employer/jobs/:id`)

| Mã TC | Trạng thái tin / Điều kiện | Đầu vào / Hành động | Kết quả kỳ vọng |
|---|---|---|---|
| **M6-23** | Validation / Gate | Gửi body rỗng `{}` $\rightarrow$ `400`; tin thuộc công ty B $\rightarrow$ `404`; công ty `PENDING`/`SUSPENDED` $\rightarrow$ `403` | Đúng mã `400` / `404` / `403` |
| **M6-24** | `DRAFT` | Sửa nhiều trường + `skills` (đổi hoa/thường tên skill từ `"TypeScript"` sang `"typescript"`, xóa toàn bộ bằng `"skills": []`, gỡ hạn nộp bằng `"deadline": null`, gỡ trần lương bằng `"salaryMax": null`) | `200 OK`; `status` giữ `DRAFT`; ghi `ActivityLog` (`UPDATE_JOB`) chỉ chứa các trường thực sự thay đổi |
| **M6-25** | `DRAFT` (Cross-field DB) | Tin trong DB đang có `salaryMax = 8000000`, gửi `{ "salaryMin": 10000000 }` | `400 Bad Request` |
| **M6-26** | `DRAFT` (No-op diff) | Gửi payload giống hệt giá trị hiện có trong DB | `200 OK`; không phát sinh bản ghi `ActivityLog` dư thừa |
| **M6-27** | `REJECTED` | Cập nhật sửa lỗi `title`, `description`, `deadline`, `skills` trên tin `REJECTED` | `200 OK`; **giữ nguyên** `status = "REJECTED"` và **giữ nguyên** `rejectionReason` cũ |
| **M6-28** | `PUBLISHED` (còn hạn) | Chỉ gửi duy nhất `{ "description": "Cập nhật mô tả mới..." }` | `200 OK`; cập nhật `description` và ghi `ActivityLog` |
| **M6-29** | `PUBLISHED` (còn hạn) | Gửi `{ "description": "...", "title": "Tên mới" }` hoặc chỉ sửa `location` / `salaryMin` / `deadline` / `skills` | `400 Bad Request` (chặn toàn bộ, không cập nhật một phần) |
| **M6-30** | `PUBLISHED` (quá hạn) | Tin `PUBLISHED` có `deadline < todayVn` (Scheduler chưa đóng): gửi `{ "description": "..." }` | `400 Bad Request` |
| **M6-31** | `PENDING_APPROVAL` / `CLOSED` | Gửi bất kỳ payload hợp lệ nào | `400 Bad Request` |
| **M6-32** | Security | Gửi field thừa ngoài whitelist (`status`, `companyId`, `rejectionReason`) | `400 Bad Request` |

---

### 1.5. Employer — Gửi duyệt & Gửi duyệt lại (`POST /employer/jobs/:id/submit`)

| Mã TC | Nhóm | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M6-33** | `EmptyBodyPipe` | Gửi kèm bất kỳ body không rỗng nào (`{"status":"PENDING_APPROVAL"}`, `{"note":"x"}`, `[1]`, `"abc"`) | `400 Bad Request` |
| **M6-34** | Happy Path (`DRAFT`) | Gửi không body hoặc `{}` lên tin `DRAFT` hợp lệ | `200 OK`; `status = "PENDING_APPROVAL"`; ghi `ActivityLog` (`SUBMIT_JOB`); tạo `Notification` (`JOB_SUBMITTED`) cho mọi `CAREER_CENTER` đang `ACTIVE` |
| **M6-35** | Happy Path (`REJECTED`) | Gửi duyệt lại tin `REJECTED` hợp lệ | `200 OK`; `status = "PENDING_APPROVAL"`; **giữ nguyên** `rejectionReason`, `reviewedBy`, `reviewedAt` cũ; ghi `ActivityLog` (`RESUBMIT_JOB` kèm `previousRejectionReason`); tạo `Notification` (`JOB_RESUBMITTED`) |
| **M6-36** | Deadline Guard | Tin `DRAFT`/`REJECTED` có `deadline < todayVn` (tạo từ ngày trước, sang hôm sau quá hạn mới submit) | `400 Bad Request` |
| **M6-37** | Conflict / Concurrency | Submit tin đang `PENDING_APPROVAL` (gửi lặp), `PUBLISHED`, `CLOSED`; hoặc bắn 2 request `submit` đồng thời | `409 Conflict` |
| **M6-38** | Gate / IDOR | Công ty `PENDING`/`SUSPENDED` $\rightarrow$ `403`; tin công ty khác $\rightarrow$ `404` | Đúng mã `403` / `404` |

---

### 1.6. Employer — Chủ động đóng tin (`POST /employer/jobs/:id/close`)

| Mã TC | Nhóm | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M6-39** | `EmptyBodyPipe` | Gửi kèm body (`{"reason":"hết nhu cầu"}`, `{"status":"CLOSED"}`) | `400 Bad Request` |
| **M6-40** | Happy Path | Đóng tin đang `PUBLISHED` của công ty mình (không body) | `200 OK`; `status = "CLOSED"`; ghi `ActivityLog` (`CLOSE_JOB`, `closeMode: "MANUAL"`, `closedByRole: "EMPLOYER"`) |
| **M6-41** | Edge Case | Công ty đang `SUSPENDED` (hoặc tin `PUBLISHED` đã quá hạn nộp `deadline < todayVn`) tự đóng tin | `200 OK` (chủ động không chặn theo `canCompanyRecruit`, ghi `wasDeadlineExpired: true/false`) |
| **M6-42** | Conflict / IDOR | Đóng tin `DRAFT` / `PENDING_APPROVAL` / `REJECTED` / đã `CLOSED` $\rightarrow$ `409 Conflict`; tin công ty khác $\rightarrow$ `404` | Đúng mã `409` / `404` |

---

### 1.7. Career Center — Hàng đợi, Chi tiết, Duyệt, Từ chối & Đóng tin (`/career-center/jobs/*`)

| Mã TC | Endpoint | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M6-43** | Toàn bộ `/career-center/jobs*` | Gọi bằng `token_employer_approved`, `token_student_active`, `token_admin` hoặc `CAREER_CENTER` thiếu `JOB_APPROVE` | `403 Forbidden` |
| **M6-44** | `GET /career-center/jobs` | Gọi không query param | `200 OK`; mặc định lọc `status = PENDING_APPROVAL`, sắp xếp `updatedAt DESC`; cả tin mới submit và resubmit nổi lên đầu |
| **M6-45** | `GET /career-center/jobs` | Truyền `status=ALL`, `companyId=<uuid>`, `employmentType`, `workMode`, `search` (khớp `title`, `company.name`, `company.taxCode`), `sortBy` (`updatedAt`, `createdAt`, `deadline`, `reviewedAt`, `title`) | `200 OK`; trả kèm `company`, `creator`, `reviewer`, `canApprove`, `approveBlockReasons` |
| **M6-46** | `GET /career-center/jobs` | `status=INVALID`, `companyId=abc`, `limit=101`, `sortBy=salaryMin` | `400 Bad Request` |
| **M6-47** | `GET /career-center/jobs/:id` | Xem tin `RESUBMIT` / tin `PENDING_APPROVAL` có công ty `SUSPENDED` hoặc `deadline < todayVn` | `200 OK`; tin resubmit vẫn thấy `rejectionReason` cũ; tin bị chặn có `canApprove = false` và `approveBlockReasons` chứa `COMPANY_NOT_ELIGIBLE` / `DEADLINE_EXPIRED` |
| **M6-48** | `POST .../approve` | Duyệt tin `PENDING_APPROVAL` hợp lệ (không body / `{}`) | `200 OK`; chuyển thẳng `PUBLISHED` (không có trạng thái `APPROVED`), `rejectionReason = null`, cập nhật `reviewedBy`/`reviewedAt`; ghi `ActivityLog` (`APPROVE_JOB`); gửi `Notification` (`JOB_APPROVED`) cho contact của công ty |
| **M6-49** | `POST .../approve` | Gửi kèm body (`{"note":"ok"}`) | `400 Bad Request` (`EmptyBodyPipe`) |
| **M6-50** | `POST .../approve` | Duyệt tin khi: (1) công ty không còn `APPROVED` (`SUSPENDED`/`PENDING`), (2) `deadline < todayVn`, (3) tin không ở `PENDING_APPROVAL` (`DRAFT`/`REJECTED`/`PUBLISHED`/`CLOSED`) | `409 Conflict` |
| **M6-51** | `POST .../approve` (Concurrency) | Gửi 2 request `approve` (hoặc 1 `approve` + 1 `reject`) song song qua Postman Runner / Intruder | 1 request thành công `200 OK`, request còn lại nhận `409 Conflict` |
| **M6-52** | `POST .../reject` | Gửi `{ "rejectionReason": "  Thiếu yêu cầu kỹ năng và hạn nộp đã qua.  " }` lên tin `PENDING_APPROVAL` | `200 OK`; `status = "REJECTED"`, `rejectionReason` đã trim, cập nhật `reviewedBy`/`reviewedAt`; ghi `ActivityLog` (`REJECT_JOB`); gửi `Notification` (`JOB_REJECTED`) |
| **M6-53** | `POST .../reject` | Từ chối tin khi công ty đang `SUSPENDED` hoặc `deadline < todayVn` | `200 OK` (chủ động cho phép để tránh kẹt hàng đợi) |
| **M6-54** | `POST .../reject` | Thiếu `rejectionReason`, `""`, `"   "`, > 2000 ký tự, kiểu số `123`, hoặc kèm field thừa | `400 Bad Request` |
| **M6-55** | `POST .../reject` | Từ chối tin không ở `PENDING_APPROVAL` | `409 Conflict` |
| **M6-56** | `POST .../close` | Gọi không body, `{}`, `{ "reason": "Vi phạm nội quy" }`, hoặc `{ "reason": null }` lên tin `PUBLISHED` | `200 OK`; `status = "CLOSED"`; **giữ nguyên** `rejectionReason`, `reviewedBy`, `reviewedAt`; ghi `ActivityLog` (`CLOSE_JOB`, `closedByRole: "CAREER_CENTER"`); gửi `Notification` (`JOB_CLOSED_BY_CAREER_CENTER`) |
| **M6-57** | `POST .../close` | Đóng tin `PUBLISHED` khi công ty đang `SUSPENDED`, tin quá hạn, hoặc HR tạo tin đã bị khóa (`LOCKED`) | `200 OK` (không rollback dù công ty không còn tài khoản HR active nhận thông báo) |
| **M6-58** | `POST .../close` | Gửi `{ "reason": 123 }`, `{ "reason": true }`, `reason` > 500 ký tự, hoặc field thừa (`status: "PUBLISHED"`, `companyId`) | `400 Bad Request` |
| **M6-59** | `POST .../close` | Đóng tin `DRAFT`, `PENDING_APPROVAL`, `REJECTED`, hoặc đã `CLOSED` | `409 Conflict` |

> **Cách kiểm chứng tác vụ nền `JobAutoCloseService` & `Notification`:**
> - Kiểm chứng thông báo sau `submit`, `approve`, `reject`, `close` bằng `GET {{baseUrl}}/notifications` và `GET {{baseUrl}}/notifications/unread-count`.
> - Để kiểm tra Auto-close trên môi trường dev: tạo 1 tin `PUBLISHED` rồi chỉnh `deadline` trong DB về `yesterdayVn`, chờ tick đầu giờ (`0 * * * *` giờ VN) hoặc chạy test `job-auto-close.service.spec.ts` $\rightarrow$ xác nhận `status = CLOSED`, có `ActivityLog` (`actorUserId = null`, `action = AUTO_CLOSE_EXPIRED_JOB`) và `Notification` (`JOB_AUTO_CLOSED`); các tin `deadline = todayVn`, `deadline = null` hoặc khác `PUBLISHED` không bị ảnh hưởng.

---

## PHẦN 2: MODULE 7 — JOB DISCOVERY

> Endpoints tại [job-discovery.controller.ts](file:///d:/university-recruitment-crm/backend/src/modules/job/controllers/job-discovery.controller.ts).
> Lưu ý: Toàn bộ endpoint `/jobs*` yêu cầu Bearer JWT hợp lệ (không `@Public()`).

### 2.1. Tổng hợp Endpoints Module 7

| Method | Endpoint | Role | Permission | Ghi chú |
|---|---|---|---|---|
| `GET` | `/jobs` | Mọi role có `JOB_SEARCH` | `JOB_SEARCH` | Tìm kiếm không dấu, lọc đa tiêu chí tin công khai |
| `GET` | `/jobs/companies` | Mọi role có `JOB_SEARCH` | `JOB_SEARCH` | Danh bạ công ty `APPROVED` kèm `activeJobCount` |
| `GET` | `/jobs/:id` | Mọi role có `JOB_SEARCH` | `JOB_SEARCH` | Chi tiết tin công khai (tin ẩn/hết hạn/công ty chưa duyệt $\rightarrow$ `404`) |
| `GET` | `/jobs/bookmarks` | `STUDENT` | `JOB_BOOKMARK` | Danh sách việc làm đã lưu của sinh viên đang đăng nhập |
| `POST` | `/jobs/:jobId/bookmark` | `STUDENT` | `JOB_BOOKMARK` | Lưu tin công khai vào danh sách yêu thích |
| `DELETE` | `/jobs/:jobId/bookmark` | `STUDENT` | `JOB_BOOKMARK` | Bỏ lưu tin khỏi danh sách yêu thích |

---

### 2.2. Tìm kiếm & Lọc danh sách việc làm công khai (`GET /jobs`)

| Mã TC | Nhóm | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M7-01** | Auth/RBAC | Không token $\rightarrow$ `401`; User bị thu hồi `JOB_SEARCH` $\rightarrow$ `403`; cả 4 role (`STUDENT`, `EMPLOYER`, `CAREER_CENTER`, `ADMIN`) gọi $\rightarrow$ `200` | `isBookmarked` trả `true`/`false` cho `STUDENT`, luôn `false` cho các role khác |
| **M7-02** | Visibility Rules | Trong DB có đủ tin: `DRAFT`, `PENDING_APPROVAL`, `REJECTED`, `CLOSED`, `PUBLISHED` quá hạn (`deadline < todayVn`), `PUBLISHED` thuộc công ty `PENDING`/`REJECTED`/`SUSPENDED`, và `PUBLISHED` còn hạn thuộc công ty `APPROVED` | **Chỉ** các tin `PUBLISHED` còn hạn (`deadline >= todayVn` hoặc `null`) thuộc công ty `APPROVED` được trả về |
| **M7-03** | Boundary Timezone | Tin `PUBLISHED` có `deadline = {{todayVn}}` (hạn cuối hôm nay UTC+7) và tin `deadline = null` | Vẫn xuất hiện trong `items` |
| **M7-04** | Data Allowlist | Kiểm tra cấu trúc JSON từng item trong `data.items` | Không lộ `status`, `rejectionReason`, `reviewedBy`, `reviewedAt`, `createdBy`, `company.taxCode`, `company.email`, `company.phone`, `company.verificationStatus`, `company.relationshipStatus`, `storageKey`; có `company.logoUrl` |
| **M7-05** | Search `unaccent` | `?keyword=cong nghe` (không dấu, chữ thường) | Khớp tin có dấu tiếng Việt trong `title`, `description`, hoặc `company.name` (ví dụ `"Công nghệ thông tin"`) |
| **M7-06** | SQL LIKE Escape | `?keyword=100%` hoặc `?keyword=a_b` | Chỉ khớp chuỗi thực sự chứa `100%` hoặc `a_b`, không biến `%`/`_` thành wildcard |
| **M7-07** | Filter Text | `?industry=phan mem&location=an giang` | Lọc không dấu trên `companies.industry` và `jobs.location` |
| **M7-08** | Filter Enums | `?employmentType=internship&workMode=remote` (chữ thường); kiểm tra tin có `workMode = null` | Tự uppercase thành `INTERNSHIP` / `REMOTE`; tin `workMode = null` bị loại khi lọc `workMode`; enum sai $\rightarrow$ `400` |
| **M7-09** | Filter Skills (OR) | Thử cả 2 cú pháp `?skills=Java,Python` và `?skills=Java&skills=Python`; có tin có cả 2 skill và tin chỉ có `JavaScript` | Logic **OR**; tin khớp cả 2 skill không bị lặp dòng; `Java` **không nhầm** `JavaScript` |
| **M7-10** | Filter `companyId` | `?companyId=<id công ty APPROVED>` vs `<id công ty SUSPENDED>` vs `not-uuid` | `APPROVED` trả tin của công ty đó; `SUSPENDED` trả `items: []`; UUID sai $\rightarrow$ `400` |
| **M7-11** | Filter Deadline | `?deadlineFrom=2026-12-25&deadlineTo=2027-01-31` | Tin `deadline = null` bị loại khi lọc khoảng ngày; `deadlineFrom > deadlineTo` hoặc `2026-02-30` $\rightarrow$ `400` |
| **M7-12** | Filter Salary Overlap | `?salaryMin=10000000&salaryMax=20000000` (có tin thỏa thuận `null, null`, tin `8tr-12tr`, tin chỉ có `salaryMin=15tr`) | Tin `null, null` bị loại; tin giao khoảng (ví dụ `8tr-12tr`) vẫn khớp; `salaryMin > salaryMax` hoặc số âm/chữ $\rightarrow$ `400` |
| **M7-13** | Pagination / Bad Query | Kiểm tra sắp xếp mặc định `created_at DESC, id DESC`; gửi `page=0`, `limit=101`, `page=""`, `skills` > 20 mục, `keyword` > 200 ký tự | Trang hợp lệ trả `meta { total, page, limit, totalPages }`; param sai $\rightarrow$ `400` |

---

### 2.3. Xem chi tiết việc làm & Danh sách doanh nghiệp (`GET /jobs/:id`, `GET /jobs/companies`)

| Mã TC | Endpoint | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M7-14** | `GET /jobs/:id` | `:id` của tin `PUBLISHED`, còn hạn UTC+7, thuộc công ty `APPROVED` | `200 OK`; có `description`, `company.description`, `skills`, `logoUrl`, `isBookmarked`; không lộ field nội bộ |
| **M7-15** | `GET /jobs/:id` | `:id` của tin không tồn tại / `DRAFT` / `PENDING_APPROVAL` / `REJECTED` / `CLOSED` / `PUBLISHED` quá hạn / thuộc công ty `PENDING`/`REJECTED`/`SUSPENDED` | Tất cả 7 trường hợp đều trả **`404 Not Found` thống nhất** |
| **M7-16** | `GET /jobs/:id` | `:id` không phải UUID v4 (`/jobs/not-a-uuid`) | `400 Bad Request` |
| **M7-17** | `GET /jobs/companies` | Gọi không query param | `200 OK` (không bị nhầm vào `:id`); chỉ trả công ty `APPROVED`, sắp xếp `LOWER(name) ASC`; có `activeJobCount`, `logoUrl`; ẩn dữ liệu CRM nội bộ |
| **M7-18** | `GET /jobs/companies` | `?keyword=phan mem&industry=cong nghe&hasActiveJobs=true` | Lọc không dấu và chỉ giữ công ty có ít nhất 1 tin `PUBLISHED` còn hạn UTC+7 |
| **M7-19** | `GET /jobs/companies` | `?hasActiveJobs=yes`, `?hasActiveJobs=1`, `?hasActiveJobs=`, `?page=0`, `?limit=101` | `400 Bad Request` |

---

### 2.4. Bookmark việc làm cho Sinh viên (`POST /jobs/:jobId/bookmark`, `GET /jobs/bookmarks`, `DELETE /jobs/:jobId/bookmark`)

| Mã TC | Endpoint | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M7-20** | RBAC (cả 3 API) | Gọi bằng `token_employer_approved`, `token_career_center`, `token_admin`, hoặc `STUDENT` thiếu `JOB_BOOKMARK`, hoặc user `STUDENT` chưa có bản ghi trong bảng `students` | `403 Forbidden` |
| **M7-21** | `POST /:jobId/bookmark` | `token_student_active` + `:jobId` là tin đang công khai | `201 Created`; `{ id, jobId, isBookmarked: true, savedAt }`; `GET /jobs` & `GET /jobs/:id` hiển thị `isBookmarked: true` |
| **M7-22** | `POST /:jobId/bookmark` | `:jobId` là tin `DRAFT` / `PENDING_APPROVAL` / `REJECTED` / `CLOSED` / quá hạn / công ty `SUSPENDED` / không tồn tại | `404 Not Found` |
| **M7-23** | `POST /:jobId/bookmark` | Lưu trùng tin đã bookmark (gọi lần 2 hoặc 2 request song song) | `409 Conflict` |
| **M7-24** | `POST /:jobId/bookmark` | `:jobId` sai định dạng UUID v4 | `400 Bad Request` |
| **M7-25** | `GET /jobs/bookmarks` | SV A gọi sau khi lưu 2 tin ở các thời điểm khác nhau; kiểm tra phân trang `page`, `limit` và dữ liệu SV B | `200 OK`; mới lưu đứng trước (`created_at DESC`); SV A chỉ thấy bookmark của chính mình |
| **M7-26** | `GET /jobs/bookmarks` | Tin đã lưu sau đó chuyển sang:<br>1. Còn mở (`PUBLISHED`, còn hạn, công ty `APPROVED`)<br>2. Bị đóng (`CLOSED`)<br>3. Quá hạn (`deadline < todayVn`)<br>4. Công ty `SUSPENDED` | Tin vẫn còn trong danh sách, không lộ `job.status`/`verificationStatus`:<br>1. `isAvailable: true, availabilityStatus: "AVAILABLE"`<br>2. `isAvailable: false, availabilityStatus: "CLOSED"`<br>3. `isAvailable: false, availabilityStatus: "EXPIRED"`<br>4. `isAvailable: false, availabilityStatus: "UNAVAILABLE"` |
| **M7-27** | `DELETE /:jobId/bookmark` | Bỏ lưu tin đang mở hoặc tin đã `CLOSED` / `EXPIRED` / công ty `SUSPENDED` | `200 OK`; `{ jobId, isBookmarked: false }`; tin gốc trong bảng `jobs` không bị xóa |
| **M7-28** | `DELETE /:jobId/bookmark` | Bỏ lưu tin chưa từng lưu, gọi xóa lần 2, hoặc SV B cố bỏ lưu bookmark của SV A | `404 Not Found` |
| **M7-29** | Re-bookmark | Lưu $\rightarrow$ Bỏ lưu $\rightarrow$ Lưu lại cùng tin đó khi tin còn mở | `201 Created` |

---

## PHẦN 3: MODULE 3 — STUDENT CAREER DISCOVERY

> Endpoints tại `student.controller.ts`, `employer-student-profile.controller.ts` và `career-profile.controller.ts`.

### 3.1. Tổng hợp Endpoints Module 3

| Method | Endpoint | Role | Permission | Ghi chú |
|---|---|---|---|---|
| `PATCH` | `/students/me/visibility` | `STUDENT` | — | Bật/tắt `careerProfileVisibility` |
| `GET` | `/employer/student-profiles` | `EMPLOYER` | `STUDENT_PROFILE_READ` | Tìm kiếm/lọc SV công khai (bắt buộc công ty `APPROVED`) |
| `GET` | `/employer/student-profiles/:studentId` | `EMPLOYER` | `STUDENT_PROFILE_READ` | Chi tiết SV công khai + Data Masking + Audit Log |
| `GET` | `/career-profiles` | `EMPLOYER`, `CAREER_CENTER` | `STUDENT_PROFILE_READ` | Endpoint dùng chung (tương thích ngược, trả thêm `total`) |
| `GET` | `/career-profiles/:studentId` | `EMPLOYER`, `CAREER_CENTER` | `STUDENT_PROFILE_READ` | Chi tiết SV công khai cho Employer / Career Center |

---

### 3.2. Sinh viên bật/tắt hiển thị hồ sơ (`PATCH /students/me/visibility`)

| Mã TC | Nhóm | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M3-01** | RBAC / Status | Gọi bằng `EMPLOYER`, `CAREER_CENTER`, `ADMIN` $\rightarrow$ `403`; gọi bằng SV có `studentMaster.status = SUSPENDED` $\rightarrow$ `403` | `403 Forbidden` |
| **M3-02** | Happy Path | Gửi `{ "visibility": true }`, sau đó `{ "visibility": false }` (hoặc `"true"` / `"false"`) | `200 OK`; cập nhật `careerProfileVisibility`; ghi `ActivityLog` (`STUDENT_CAREER_PROFILE_VISIBILITY_CHANGED`) |
| **M3-03** | Validation | Gửi `{ "visibility": "yes" }`, `{ "visibility": 1 }`, `{ "visibility": null }`, `{}` | `400 Bad Request` |

---

### 3.3. Doanh nghiệp tra cứu & xem chi tiết hồ sơ SV (`GET /employer/student-profiles`, `GET /employer/student-profiles/:studentId`)

| Mã TC | Nhóm | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M3-04** | Auth & Company Gate | Không token $\rightarrow$ `401`; `STUDENT`/`CAREER_CENTER`/`ADMIN` hoặc `EMPLOYER` thiếu `STUDENT_PROFILE_READ` $\rightarrow$ `403`; `token_employer_pending` / `token_employer_suspended` $\rightarrow$ `403` | Đúng mã `401`/`403`; khi bị `403` ở API detail **không ghi** `ActivityLog` |
| **M3-05** | Điều kiện hiển thị | Chuẩn bị 4 SV:<br>1. `careerProfileVisibility = false`<br>2. `user.status = LOCKED` hoặc `INACTIVE`<br>3. `studentMaster.status = SUSPENDED` hoặc `GRADUATED`<br>4. `visibility = true`, `user = ACTIVE`, `studentMaster = ACTIVE` | List chỉ trả SV (4); gọi API detail cho (1), (2), (3) đều trả `404 Not Found` và **không ghi** `ActivityLog` |
| **M3-06** | Search `unaccent` | `?keyword=cong nghe` (không dấu) khớp `fullName`, `major`, `faculty`, `skills.skillName`, `experiences.(companyName|position)`, `projects.(name|role|technologies)`; thử `?keyword=100%` | `200 OK`, tìm đúng không dấu và escape `%`, `_`, `\` an toàn |
| **M3-07** | **Chống dò ngược PII** | SV công khai có chuỗi đặc trưng (ví dụ SĐT/email hoặc từ khóa `"bi mat pii"`) nằm trong `displayName`, `bio`, `experiences.description`, hoặc `projects.description`; lấy đúng chuỗi đó làm `?keyword=` | **Không trả về SV đó** (truy vấn không quét `display_name`, `bio`, `description`) |
| **M3-08** | Filter kết hợp | Thử `major`, `faculty`, `academicYear`, `skills=ReactJS,NestJS` (và `skills=ReactJS&skills=NestJS` + alias `skill=NestJS`, OR logic, `Java` không nhầm `JavaScript`), `hasExperience=true/false`, `experienceKeyword`, `hasProject=true/false`, `projectKeyword` | Trả đúng tập khớp, không lặp dòng khi SV khớp nhiều skill |
| **M3-09** | Sort & Validation | Thử `sortBy` (`updatedAt`, `fullName`, `academicYear`), `sortOrder` (`asc`/`desc`); test lỗi: `page=0`, `limit=101`, `page=""`, `hasExperience=yes`, `hasProject=1`, `sortBy=gpa`, `academicYear=0`, `:studentId=abc` | Sort đúng; các input sai đều trả `400 Bad Request` |
| **M3-10** | **Data Masking & PII Allowlist** | SV công khai có đủ dữ liệu cá nhân (`phone`, `institutionalEmail`, `address`, `dateOfBirth`, `gender`, `gpa`, `studentCode`, `citizenId`, `cvs`) **VÀ** có cài cắm email, SĐT VN (`0912 345 678`, `+84 987 654 321`, `0296.384.1110`), CCCD 12 số (`089203001234`) trong `displayName`, `bio`, `experiences.(companyName|position|description)`, `projects.(name|description|role|technologies)`, kèm số không phải SĐT (`15000000`, `commit 0912345678ab`) và `projectUrl` có chứa dãy số (`https://github.com/agu-crm/0912345678-demo`) | 1. **Tuyệt đối không có** `phone`, `email`, `institutionalEmail`, `address`, `dateOfBirth`, `gender`, `gpa`, `studentCode`, `citizenId`, `cvs`, `storageKey`, `avatarFile` trong response.<br>2. Email $\rightarrow$ `an***@...`, SĐT $\rightarrow$ `091****678` / `+84****321` / `029****110`, CCCD $\rightarrow$ `089******234`.<br>3. Giữ nguyên `projectUrl`, `15000000`, `commit 0912345678ab`.<br>4. Trả `avatarUrl` (Presigned URL hoặc `null`). |
| **M3-11** | Audit Log | So sánh `GET /employer/student-profiles` vs `GET /employer/student-profiles/:studentId` (`200 OK`) | List **không ghi** log; Detail ghi 1 bản ghi `ActivityLog` với `action = "VIEW_PUBLIC_STUDENT_PROFILE"`, `resourceType = "STUDENT"`, `resourceId = studentId`, `newValues = { viewerRole: "EMPLOYER", companyId, endpoint: "EMPLOYER_STUDENT_PROFILES" }` (không chứa PII) |

---

### 3.4. Endpoint dùng chung Employer & Career Center (`GET /career-profiles`, `GET /career-profiles/:studentId`)

| Mã TC | Nhóm | Đầu vào / Điều kiện | Kết quả kỳ vọng |
|---|---|---|---|
| **M3-12** | RBAC | Gọi bằng `token_student_active` hoặc `token_admin` | `403 Forbidden` |
| **M3-13** | `CAREER_CENTER` | Gọi cả list và detail bằng `token_career_center` (không cần `CompanyContact`) | `200 OK`; list trả cả `data.total`, `data.items`, `data.meta`; detail ghi `ActivityLog` `VIEW_PUBLIC_STUDENT_PROFILE` (`viewerRole: "CAREER_CENTER"`, `companyId: null`, `endpoint: "CAREER_PROFILES"`) |
| **M3-14** | Chống bypass (`EMPLOYER`) | Gọi bằng `token_employer_pending` hoặc `token_employer_suspended` | `403 Forbidden` (không cho đi đường vòng qua `/career-profiles`) |
| **M3-15** | `EMPLOYER` hợp lệ | Gọi detail bằng `token_employer_approved` | `200 OK` kèm Data Masking đầy đủ; ghi `ActivityLog` (`viewerRole: "EMPLOYER"`, `companyId`, `endpoint: "CAREER_PROFILES"`) |
| **M3-16** | Detail `404` | Gọi detail với `:studentId` không tồn tại hoặc `visibility = false` | `404 Not Found` và **không ghi** `ActivityLog` |

---

## PHẦN 4: KỊCH BẢN CHẠY LIÊN THÔNG E2E TRONG POSTMAN RUNNER

### Kịch bản E2E 1: Vòng đời Tin tuyển dụng $\rightarrow$ Khám phá việc làm $\rightarrow$ Bookmark (Module 6 $\leftrightarrow$ Module 7)
1. **`POST /employer/jobs`** (`token_employer_approved`) $\rightarrow$ tạo tin `DRAFT`, lưu `{{jobId}}`.
2. **`GET /jobs/{{jobId}}`** (`token_student_active`) $\rightarrow$ `404` (tin nháp chưa công khai).
3. **`PATCH /employer/jobs/{{jobId}}`** (`token_employer_approved`) $\rightarrow$ sửa thông tin và `skills`.
4. **`POST /employer/jobs/{{jobId}}/submit`** (`token_employer_approved`) $\rightarrow$ `PENDING_APPROVAL`.
5. **`GET /notifications`** (`token_career_center`) $\rightarrow$ có thông báo `JOB_SUBMITTED`.
6. **`GET /career-center/jobs`** (`token_career_center`) $\rightarrow$ thấy `{{jobId}}` đứng đầu hàng đợi.
7. **`POST /career-center/jobs/{{jobId}}/reject`** (`token_career_center`) $\rightarrow$ `REJECTED` kèm lý do.
8. **`PATCH /employer/jobs/{{jobId}}`** (`token_employer_approved`) $\rightarrow$ sửa lại tin (vẫn giữ `rejectionReason`), sau đó **`POST /employer/jobs/{{jobId}}/submit`** $\rightarrow$ resubmit.
9. **`GET /career-center/jobs/{{jobId}}`** (`token_career_center`) $\rightarrow$ kiểm tra thấy cả nội dung mới lẫn `rejectionReason` cũ, `canApprove = true`.
10. **`POST /career-center/jobs/{{jobId}}/approve`** (`token_career_center`) $\rightarrow$ `PUBLISHED`.
11. **`GET /jobs?keyword=...`** & **`GET /jobs/{{jobId}}`** (`token_student_active`) $\rightarrow$ thấy tin hiển thị với `isBookmarked: false`.
12. **`POST /jobs/{{jobId}}/bookmark`** (`token_student_active`) $\rightarrow$ `201`; **`GET /jobs/{{jobId}}`** thấy `isBookmarked: true`; **`GET /jobs/bookmarks`** thấy `availabilityStatus: "AVAILABLE"`.
13. **`PATCH /employer/jobs/{{jobId}}`** (`token_employer_approved`) với `{ "description": "..." }` $\rightarrow$ `200`; thử gửi kèm `title` $\rightarrow$ `400`.
14. **`POST /career-center/jobs/{{jobId}}/close`** (`token_career_center`) $\rightarrow$ `CLOSED`.
15. **`GET /jobs/{{jobId}}`** (`token_student_active`) $\rightarrow$ `404`; **`GET /jobs/bookmarks`** thấy tin vẫn giữ lại với `isAvailable: false, availabilityStatus: "CLOSED"`.
16. **`DELETE /jobs/{{jobId}}/bookmark`** (`token_student_active`) $\rightarrow$ `200`; tin biến mất khỏi `GET /jobs/bookmarks`.

### Kịch bản E2E 2: Công khai hồ sơ $\rightarrow$ Tra cứu & Data Masking (Module 3)
1. **`PATCH /students/me`** (`token_student_active`) $\rightarrow$ cập nhật `bio` chứa SĐT/email/CCCD giả định, đồng thời đảm bảo `visibility = false` qua **`PATCH /students/me/visibility`**.
2. **`GET /employer/student-profiles/{{studentId}}`** (`token_employer_approved`) $\rightarrow$ `404`.
3. **`PATCH /students/me/visibility`** (`token_student_active`) với `{ "visibility": true }` $\rightarrow$ `200`.
4. **`GET /employer/student-profiles?skills=...`** (`token_employer_approved`) $\rightarrow$ thấy SV xuất hiện.
5. **`GET /employer/student-profiles/{{studentId}}`** (`token_employer_approved`) $\rightarrow$ `200`, xác minh PII có cấu trúc bị loại bỏ hoàn toàn, PII trong văn bản tự do bị che mờ, `projectUrl` giữ nguyên, và có log `VIEW_PUBLIC_STUDENT_PROFILE`.
6. **`PATCH /students/me/visibility`** (`token_student_active`) với `{ "visibility": false }` $\rightarrow$ gọi lại **`GET /employer/student-profiles/{{studentId}}`** trả `404`.
