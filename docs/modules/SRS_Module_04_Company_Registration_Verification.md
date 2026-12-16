# SRS MODULE 04 — COMPANY REGISTRATION & VERIFICATION

| Thuộc tính | Giá trị |
|---|---|
| **Mã tài liệu** | `CRM-SRS-04` |
| **Dự án** | Web CRM Sinh viên – Doanh nghiệp |
| **Module** | `04 — Company Registration & Verification` |
| **Module Code** | `MOD-CVR` |
| **Priority** | `P0` |
| **Phiên bản** | `1.0.1 (MVP Baseline)` |
| **Trạng thái** | `IN REVIEW` |
| **Architecture** | Modular Monolith |
| **Backend** | NestJS + TypeScript (`CompanyModule`) |
| **Database** | PostgreSQL 16 + Prisma |

> **Baseline:** Tài liệu được xây dựng dựa trên Scope v1.1, Functional Requirements v1.0, Tài liệu chốt luồng/nghiệp vụ, Technical Architecture, Database Architecture Specification và SRS Module 01–03. Module này chỉ đặc tả vòng đời **gia nhập hệ thống** của doanh nghiệp (đăng ký → xét duyệt → resubmit); không mở rộng sang các chức năng ngoài scope MVP.

---

## 1. TỔNG QUAN VÀ MỤC TIÊU

### 1.1. Mục đích

Module Company Registration & Verification cho phép doanh nghiệp **tự đăng ký** tài khoản và hồ sơ doanh nghiệp ban đầu; hệ thống tự tạo yêu cầu xét duyệt đầu tiên để Career Center `Approve` hoặc `Reject`. Nếu bị `Reject`, doanh nghiệp chỉnh sửa hồ sơ và `Resubmit`.

Module trả lời câu hỏi nghiệp vụ:

> **Doanh nghiệp này đã đủ điều kiện tham gia tuyển dụng tại trường hay chưa?**

Module này **không phải toàn bộ Company Management**. Phần hồ sơ đầy đủ, Recruiter/Contact, Relationship và Company 360° thuộc Module 05 (Company CRM).

### 1.2. Thuộc tính tổng quan

| Thuộc tính | Nội dung |
|---|---|
| Business Actor chính | Employer/Recruiter, Career Center |
| Module kỹ thuật phụ trách | `CompanyModule` |
| Module liên quan | `AuthModule`, Company CRM, `JobModule`, `NotificationModule`, `AuditLogModule` |
| Kết quả cuối | Company `APPROVED` (VERIFIED) hoặc `REJECTED` |
| SSO | Không |
| OTP bắt buộc | Không |
| Email Invitation bắt buộc | Không |

### 1.3. Vị trí trong hệ thống

```text
        AUTHENTICATION & RBAC (Module 01)
                    │
                    ▼
        COMPANY REGISTRATION (Module 04)
                    │
                    ▼
        COMPANY VERIFICATION (Module 04)
                    │
          ┌─────────┴─────────┐
          ▼                   ▼
      REJECTED             APPROVED
          │                   │
          ▼                   ▼
      EDIT + RESUBMIT   COMPANY ACTIVE
          │                   │
          ▼        ┌──────────┼──────────┐
       PENDING     ▼          ▼          ▼
               Company     Recruiter/    Job
               Profile     Contact    (Module 06)
                   └────── Company CRM (Module 05) ──────┘
```

### 1.4. Nguyên tắc thiết kế

- **Registration ≠ Verified:** đăng ký tài khoản/công ty không đồng nghĩa doanh nghiệp đã được xác minh.
- **Không là "mini Company CRM":** Module 04 chỉ khởi tạo liên kết Employer–Company tối thiểu phục vụ Ownership khi đăng ký; quản lý Recruiter/Contact đầy đủ thuộc Module 05.
- **Policy, không thực thi thay module khác:** Module 04 cung cấp `CompanyAccessPolicy`; Module 06 mới thực thi điều kiện tạo/gửi Job.
- **Event, không ghi trực tiếp:** Module 04 phát Notification Event/Audit Event; `NotificationModule` và `AuditLogModule` sở hữu việc ghi dữ liệu tương ứng.
- Chỉ **Career Center** được Approve/Reject Company; System Admin không phải actor nghiệp vụ của quy trình này.
- Mỗi lần gửi xét duyệt tạo **một request mới**; lịch sử verification không bị ghi đè.
- `REJECTED` không được chuyển thẳng sang `APPROVED`; bắt buộc đi qua `EDIT → RESUBMIT → PENDING`.
- Backend là nơi enforce RBAC + Ownership + trạng thái Company; Frontend chỉ hỗ trợ hiển thị.
- Hệ thống chạy độc lập với dịch vụ email/OTP bên ngoài.

---

## 2. PHẠM VI MODULE

### 2.1. In Scope (P0)

| STT | Chức năng | Source FR | Priority |
|--:|---|---|---|
| 1 | Company Self-Registration (Account + Company + liên kết Employer–Company ban đầu) | `FR-AUTH-04` | P0 |
| 2 | Chỉnh sửa hồ sơ ban đầu phục vụ xét duyệt | `FR-COM-03` (một phần) | P0 |
| 3 | Gửi Verification Request | `FR-COM-01` | P0 |
| 4 | Xem trạng thái xét duyệt, lý do Reject, lịch sử request | `FR-COM-01` | P0 |
| 5 | Review Queue và xem chi tiết hồ sơ (Career Center) | `FR-COM-02` | P0 |
| 6 | Approve Company | `FR-COM-02` | P0 |
| 7 | Reject Company kèm reason | `FR-COM-02` | P0 |
| 8 | Edit + Resubmit sau Reject | `FR-COM-01`, `BR-03` | P0 |
| 9 | Company Verification Policy (`CompanyAccessPolicy` contract cho Module 06) | `BR-04`, `BR-13` | P0 |
| 10 | Phát Notification Event Approve/Reject (`NotificationModule` lưu/phân phối) | `FR-NOT-01` | P0 |
| 11 | Phát Audit Event các hành động quan trọng (`AuditLogModule` persist Activity Log) | `FR-ADM-01` | P0 |

### 2.2. Out of Scope

- SSO, OTP bắt buộc, Email verification, Email Invitation.
- Multi-university.
- AI Company Verification / AI đánh giá độ uy tín doanh nghiệp.
- Tự động xác minh mã số thuế qua API bên ngoài; tích hợp business registry bên thứ ba.
- Company Verification Document (upload giấy tờ) — định hướng **P1**.
- Quản lý đầy đủ Company Profile, Recruiter/Contact (thêm/sửa/xóa Contact, nhiều Recruiter, cấp account cho Contact), Relationship, Company 360° — thuộc **Module 05**.
- Tạo/gửi/duyệt Job và việc thực thi điều kiện Company `APPROVED` — thuộc **Module 06**.

### 2.3. Ranh giới với Module 01 và Module 05

| Nội dung | Module sở hữu |
|---|---|
| Tạo `users`, hash password, gán Role Employer | Module 01 (`AuthModule`) |
| Tạo `companies`, `company_verification_requests`, state machine verification, `CompanyAccessPolicy` | **Module 04** |
| Liên kết Employer–Company ban đầu (bản ghi `company_contacts` tối thiểu) phục vụ Ownership khi đăng ký | Module 04 **khởi tạo**; dữ liệu thuộc sở hữu Module 05 |
| Quản lý Recruiter/Contact đầy đủ, chỉnh sửa Company Profile đầy đủ, `relationship_status`, Company 360° | Module 05 |
| Thực thi điều kiện Company `APPROVED` khi tạo/gửi Job | Module 06 (gọi `CompanyAccessPolicy` của Module 04) |
| Lưu/phân phối `notifications` | `NotificationModule` (Module 04 phát event) |
| Persist `activity_logs` | `AuditLogModule` (Module 04 phát event) |

```text
Module 04
    │
    ├── User            (qua AuthModule — Module 01)
    ├── Company
    └── Initial Employer–Company ownership link
             │
             ▼
        Module 05 — Company CRM
             ├── Recruiter / Contact
             ├── Relationship
             └── Company 360°
```

---

## 3. ACTORS VÀ QUYỀN

| Actor | Vai trò trong module | Quyền chính |
|---|---|---|
| **Employer/Recruiter** | Khởi tạo quy trình | Đăng ký; tạo/sửa hồ sơ ban đầu; gửi Verification Request; xem trạng thái, reason, lịch sử; Resubmit |
| **Career Center** | Business Actor xét duyệt | Xem Review Queue; xem hồ sơ Company; Approve; Reject + reason |
| **System Admin** | Technical Actor | Không tham gia Approve/Reject; chỉ quản trị User/Role/Lock-Unlock/Activity Log theo Module 01 |

> Career Center là Business Actor; System Admin là Technical/System Actor. Không thiết kế `Admin → Approve Company` như nghiệp vụ bình thường.

---

## 4. MÔ HÌNH TRẠNG THÁI

### 4.1. Company Verification Status

Database sử dụng enum `company_verification_status`: `PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`.

> **Canonical name:** tài liệu nghiệp vụ dùng "APPROVED/VERIFIED" như một trạng thái logic; SRS, API và DB dùng duy nhất giá trị **`APPROVED`**. UI có thể hiển thị nhãn *Verified / Đã xác minh*.

| Status | Ý nghĩa | Tuyển dụng đầy đủ |
|---|---|:-:|
| `PENDING` | Đã đăng ký, chưa được Career Center duyệt (bao gồm cả giai đoạn chưa gửi request và đang chờ duyệt) | ✗ |
| `APPROVED` | Đã được duyệt và được phép hoạt động tuyển dụng | ✓ |
| `REJECTED` | Career Center từ chối; có reason; được sửa và Resubmit | ✗ |
| `SUSPENDED` | Từng được duyệt nhưng đang bị tạm ngưng | ✗ |

### 4.2. Verification Request Status

Enum `verification_request_status`: `PENDING`, `APPROVED`, `REJECTED`.

### 4.3. State machine của Company

```text
                    ┌───────────────┐
        Register ──►│    PENDING    │◄──────────────┐
                    └───────┬───────┘               │
                            │ Submit Verification   │ Edit + Resubmit
                            ▼                       │ (tạo Request mới)
                     Career Center Review           │
                       │             │              │
                    Reject        Approve           │
                       │             │              │
                       ▼             ▼              │
                 ┌──────────┐  ┌────────────┐       │
                 │ REJECTED │  │  APPROVED  │       │
                 └────┬─────┘  └─────┬──────┘       │
                      └──────────────┼──────────────┘
                                     │ (suspend — xem OQ-04)
                                     ▼
                                SUSPENDED
```

### 4.4. Quan hệ giữa `companies.verification_status` và request

| Sự kiện | `company_verification_requests` | `companies.verification_status` |
|---|---|---|
| Register | Tạo request đầu tiên `PENDING` | `PENDING` |
| Submit hồ sơ chưa gửi (nếu có) | Tạo request `PENDING` | `PENDING` |
| Approve | Request → `APPROVED` | → `APPROVED` |
| Reject | Request → `REJECTED` + `reason` | → `REJECTED` |
| Resubmit | Tạo request **mới** `PENDING` (request cũ giữ nguyên) | `REJECTED` → `PENDING` |

> `PENDING` là trạng thái **canonical duy nhất** trong database. "Chưa gửi xét duyệt" và "Đang chờ duyệt" chỉ là *display state* suy ra từ Company + Verification Request; **không** thêm enum `NOT_SUBMITTED` hay trạng thái tương tự vào DB.

**Trạng thái hiển thị dẫn xuất (UI/API, không thêm enum vào DB):**

| Điều kiện | Nhãn hiển thị |
|---|---|
| Company `PENDING` và không có request `PENDING` | Chưa gửi xét duyệt |
| Company `PENDING` và có request `PENDING` | Đang chờ duyệt |
| Company `REJECTED` | Bị từ chối — cần chỉnh sửa |
| Company `APPROVED` | Đã xác minh |
| Company `SUSPENDED` | Tạm ngưng |

### 4.5. Ma trận chuyển trạng thái hợp lệ

| Từ \ Sang | PENDING | APPROVED | REJECTED | SUSPENDED |
|---|:-:|:-:|:-:|:-:|
| *(chưa tồn tại)* | ✓ Register | ✗ | ✗ | ✗ |
| `PENDING` | — | ✓ Approve (có request PENDING) | ✓ Reject (có request PENDING) | ✗ |
| `REJECTED` | ✓ Resubmit | ✗ | — | ✗ |
| `APPROVED` | ✗ | — | ✗ | ✓ (xem OQ-04) |
| `SUSPENDED` | ✗ | (xem OQ-04) | ✗ | — |

---

## 5. ĐẶC TẢ YÊU CẦU CHỨC NĂNG

### 5.1. FR-CVR-01 — Company Self-Registration

**Priority:** P0 | **Actor:** Employer/Recruiter | **Source:** `FR-AUTH-04`

**Preconditions**
- Chưa có account/company tương ứng.

**Dữ liệu đầu vào đề xuất**

| Nhóm | Trường | Bắt buộc |
|---|---|:-:|
| Account | `email`, `password`, `confirmPassword` | ✓ |
| Company | `name`, `companyEmail` (`email`), `taxCode` (`tax_code`) | ✓ |
| Company | `companyPhone` (`phone`), `website`, `address`, `description` *(logo tải lên sau qua `POST /api/v1/companies/me/logo`)* | Tùy chọn |
| Người đại diện đăng ký (dùng cho liên kết Ownership ban đầu) | `fullName`, `representativePhone` (`phone`), `position` | `fullName` ✓ |

**Main Flow**
1. Employer mở màn hình Company Register.
2. Nhập thông tin account, company và contact chính.
3. Client gửi request đến Backend.
4. Backend validate dữ liệu.
5. Backend kiểm tra `users.email` chưa tồn tại (`409 Conflict`, `errorCode: 'E01'`).
6. Backend kiểm tra `companies.tax_code` bắt buộc nhập và chưa tồn tại (`409 Conflict`, `errorCode: 'E02'`).
7. Trong **một transaction nghiệp vụ**: yêu cầu `AuthModule` tạo `users` (password hash, `ACTIVE`) và gán Role Employer → tạo `companies` (`verification_status = PENDING`) → tạo liên kết Employer–Company ban đầu (bản ghi `company_contacts` tối thiểu với `user_id` = user vừa tạo, để thể hiện Ownership) → tạo `company_verification_requests` đầu tiên (`status = PENDING`, `submitted_by` = user vừa tạo).
8. Sau khi transaction commit, phát Audit Event `REGISTER_COMPANY`.
9. Backend trả kết quả; Employer được chuyển tới màn hình Verification Status.

```text
Employer
   │ Register
   ▼
Backend (một transaction)
   ├── users            (ACTIVE)
   ├── user_roles       (EMPLOYER)
   ├── companies        (PENDING)
   ├── Employer–Company link (company_contacts tối thiểu, user_id)
   ├── company_verification_requests (PENDING)
   └── COMMIT
        └── Audit Event REGISTER_COMPANY ──► AuditLogModule
```

**Alternative / Exception Flow**

| Mã | Trường hợp | Kết quả |
|---|---|---|
| `E01` | Email account đã tồn tại | Reject, `409 Conflict` |
| `E02` | `tax_code` đã tồn tại | Reject, `409 Conflict` (`errorCode: 'E02'`); không tạo Company trùng. Hệ thống truy vấn Primary Contact đang hoạt động (hoặc liên hệ hoạt động ưu tiên) của doanh nghiệp hiện có, che mờ email (dạng `hr***@domain.vn`) và trả về thông báo hướng dẫn liên hệ đồng nghiệp này hoặc Trung tâm Hướng nghiệp AGU để được hỗ trợ chuyển giao quyền quản trị |
| `E03` | Thiếu trường bắt buộc / confirm password không khớp | `400 Bad Request` |
| `E04` | Một bước trong transaction thất bại | Rollback; không để lại account/company dở dang |

**Business Rules**
- Company mới luôn có `verification_status = PENDING`; **không** được nhận `APPROVED` mặc định.
- Liên kết Employer–Company ban đầu chỉ phục vụ Ownership; thêm/sửa/xóa Contact và nhiều Recruiter thuộc Module 05. Module 04 không cung cấp CRUD Contact.
- **Mã số thuế (`taxCode`) là trường bắt buộc** trong luồng tự đăng ký doanh nghiệp (`POST /api/v1/auth/register-company` / alias `POST /api/v1/auth/company/register`) nhằm chống tạo trùng pháp nhân (định dạng 10 hoặc 13 chữ số, `UNIQUE`). Cột CSDL `companies.tax_code` vẫn cho phép `NULL` đối với các đối tác nội bộ đặc thù không có MST (như cơ quan nhà nước/tổ chức phi chính phủ).
- Không yêu cầu OTP/email verification/invitation.

**Acceptance Criteria**
- Registration hợp lệ tạo User, Company `PENDING`, liên kết Employer–Company ban đầu và đúng một request `PENDING` để xuất hiện trong Review Queue.
- Email/`tax_code` trùng bị từ chối.
- Không tạo dữ liệu một phần khi lỗi.

---

### 5.2. FR-CVR-02 — Xem trạng thái xét duyệt và lịch sử

**Priority:** P0 | **Actor:** Employer/Recruiter | **Source:** `FR-COM-01`

**Preconditions:** Employer đã đăng nhập và liên kết với một Company qua `company_contacts.user_id`.

**Functional Requirement**
Employer xem được:
- `verification_status` hiện tại của Company (kèm nhãn hiển thị dẫn xuất).
- Request gần nhất và `reason` nếu bị `REJECTED`.
- Lịch sử toàn bộ Verification Request của Company mình.

**Business Rules**
- Employer chỉ xem Company/Request thuộc Company của mình (Ownership).
- `reviewed_by` chỉ hiển thị ở mức cần thiết (ví dụ "Career Center"), không lộ thông tin cá nhân nhân sự nếu không cần.

**Acceptance Criteria**
- Employer thấy đúng trạng thái và lý do Reject.
- Employer không xem được Company/Request của Company khác (`403`).

---

### 5.3. FR-CVR-03 — Chỉnh sửa hồ sơ doanh nghiệp & Bảo vệ định danh sau duyệt

**Priority:** P0 | **Actor:** Employer/Recruiter | **Source:** `FR-COM-03`

**Preconditions:** Company tồn tại và thuộc quyền Employer (qua `company_contacts.user_id` với `is_active = TRUE`).

**Functional Requirement**
Cho phép Employer cập nhật thông tin hồ sơ CRM (`name`, `email`, `phone`, `website`, `address`, `industry`, `company_size`, `description`, `logo_file_id`) qua `PATCH /api/v1/companies/me` và tải lên logo (`POST /api/v1/companies/me/logo`) ngay cả khi doanh nghiệp đang ở trạng thái `APPROVED` mà **không** đẩy ngược về `PENDING`. Trường `tax_code` chỉ được cập nhật trước khi `APPROVED`.

**Business Rules**
- Cho phép chỉnh sửa khi Company ở trạng thái `PENDING` (chưa có request `PENDING`), `REJECTED`, hoặc `APPROVED`.
- Khi đang có request `PENDING` chờ Career Center thẩm định hoặc khi Company đang `SUSPENDED`, hồ sơ **không được chỉnh sửa** (`409 Conflict`) để bảo đảm tính nhất quán trong lúc xét duyệt.
- **Bảo vệ định danh sau khi `APPROVED`:**
  - **Khóa cứng trường `tax_code`:** Sau khi `APPROVED`, mọi yêu cầu gửi giá trị `taxCode` khác với giá trị hiện tại sẽ bị từ chối với mã lỗi `403 Forbidden`.
  - **Cảnh báo hậu kiểm khi đổi tên (`name`):** Nếu doanh nghiệp `APPROVED` thay đổi `name`, hệ thống vẫn giữ nguyên `APPROVED` để không làm gián đoạn các tin tuyển dụng đang mở, đồng thời gắn cờ `requiresPostApprovalReview: true` (`alertType: 'APPROVED_COMPANY_NAME_CHANGED'`) vào `activity_logs` (`UPDATE_COMPANY_PROFILE`) và phát thông báo In-app loại `COMPANY_PROFILE_ALERT` tới toàn bộ cán bộ `CAREER_CENTER` đang hoạt động để hậu kiểm.
- Không thay đổi `verification_status` hoặc `relationship_status` thông qua API cập nhật hồ sơ.
- `tax_code` phải giữ UNIQUE; nếu trùng khi cập nhật trước lúc duyệt, trả `409 Conflict (E02)` kèm email Primary Contact che mờ.
- Logo là tệp ảnh PNG/JPG/WEBP $\le$ 5MB (kiểm tra Magic Bytes), lưu trên MinIO bucket private `agu-crm-storage/logos/`, metadata lưu trong `files`.

**Acceptance Criteria**
- Employer sửa được hồ sơ khi Company `PENDING` (chưa submit), `REJECTED` hoặc `APPROVED` (không đẩy ngược `APPROVED` về `PENDING`).
- Thay đổi `taxCode` khi đã `APPROVED` bị từ chối `403 Forbidden`.
- Doanh nghiệp `APPROVED` đổi `name` giữ nguyên `APPROVED`, ghi Audit Log có cờ hậu kiểm và phát `COMPANY_PROFILE_ALERT` cho toàn bộ cán bộ `CAREER_CENTER` đang hoạt động.
- Không thể sửa `verification_status`, `relationship_status` qua API này.
- Sửa `tax_code` trùng bị từ chối `409 Conflict (E02)`.

---

### 5.4. FR-CVR-04 — Gửi Verification Request

**Priority:** P0 | **Actor:** Employer/Recruiter | **Source:** `FR-COM-01`

**Preconditions**
- Company ở `PENDING`.
- Company đã có hồ sơ ban đầu (trường tối thiểu — xem 5.4.1).
- Company chưa có request `PENDING`.

> Đăng ký mới tự tạo request xét duyệt đầu tiên trong transaction. FR-CVR-04 áp dụng cho hồ sơ PENDING chưa gửi (ví dụ dữ liệu cũ/chuyển đổi), không phải bước bắt buộc sau đăng ký mới.

**Main Flow**
1. Employer mở màn hình Company Verification Status.
2. Chọn *Gửi yêu cầu xét duyệt*.
3. Backend xác thực Employer và Ownership.
4. Backend kiểm tra `verification_status = PENDING` và không có request `PENDING`.
5. Backend kiểm tra hồ sơ tối thiểu.
6. Backend tạo `company_verification_requests` (`status = PENDING`, `submitted_by = currentUser`).
7. Phát Audit Event `SUBMIT_COMPANY_VERIFICATION`.
8. Trả kết quả; Company xuất hiện trong Review Queue của Career Center.

#### 5.4.1. Hồ sơ tối thiểu để Submit (đề xuất)

| Trường | Yêu cầu |
|---|---|
| `companies.name` | Không rỗng |
| `companies.email` | Không rỗng, đúng định dạng |
| Liên kết Employer–Company | Tồn tại (Employer đang gửi thuộc Company) |
| `companies.tax_code` | Cột DB cho phép `NULL` (áp dụng cho đối tác nội bộ đặc thù không có MST như cơ quan nhà nước/tổ chức phi chính phủ); **bắt buộc nhập** trong luồng tự đăng ký (`POST /api/v1/auth/register-company`) và có ràng buộc `UNIQUE` |

**Exception Flow**

| Trường hợp | Kết quả |
|---|---|
| Company chưa có hồ sơ tối thiểu | `422 Unprocessable Entity` |
| Company không ở trạng thái phù hợp (`APPROVED`, `SUSPENDED`) | `409 Conflict` |
| Đã có request `PENDING` (submit nhiều lần) | `409 Conflict`; không tạo request thứ hai |
| Company `REJECTED` gọi submit | Xử lý theo FR-CVR-08 (Resubmit) |
| Employer không thuộc Company | `403 Forbidden` |

**Acceptance Criteria**
- Sau Submit tồn tại đúng một request `PENDING`.
- Career Center thấy Company trong Review Queue.
- Submit lặp không tạo request trùng.

---

### 5.5. FR-CVR-05 — Review Queue và xem hồ sơ Company

**Priority:** P0 | **Actor:** Career Center | **Source:** `FR-COM-02`

**Functional Requirement**
Career Center xem danh sách Verification Request cần xử lý (mặc định `status = PENDING`, sắp xếp theo `created_at` tăng dần) và xem chi tiết hồ sơ Company, Contact chính, lịch sử request trước đó.

**Business Rules**
- Chỉ actor có Permission review Company được truy cập.
- Danh sách có pagination và filter theo `status`.
- Chi tiết hiển thị số lần submit và reason của các lần Reject trước đó để hỗ trợ quyết định.

**Acceptance Criteria**
- Career Center thấy request `PENDING` mới nhất theo hàng đợi.
- Actor không có quyền nhận `403`.
- Danh sách phân trang, không truy vấn không giới hạn.

---

### 5.6. FR-CVR-06 — Approve Company

**Priority:** P0 | **Actor:** Career Center | **Source:** `FR-COM-02`, `BR-02`

**Preconditions:** Có request `PENDING`; Company `PENDING`.

**Main Flow**
1. Career Center mở request từ Review Queue.
2. Xem hồ sơ Company.
3. Chọn **Approve**.
4. Backend kiểm tra Permission, request còn `PENDING`, Company còn `PENDING`.
5. Trong **một transaction**:
   - request: `status = APPROVED`, `reviewed_by = currentUser`, `reviewed_at = now()`;
   - company: `verification_status = APPROVED`;
   - phát Notification Event `COMPANY_APPROVED` (→ `NotificationModule`);
   - phát Audit Event `APPROVE_COMPANY` (→ `AuditLogModule`).
6. Trả kết quả thành công.

**Business Rules**
- Chỉ Career Center được Approve.
- Approve **không** tự thay đổi `relationship_status` (do Module 05 quản lý).

**Exception Flow**

| Trường hợp | Kết quả |
|---|---|
| Không phải Career Center | `403 Forbidden` |
| Request không còn `PENDING` (đã xử lý bởi người khác) | `409 Conflict` |
| Request không tồn tại | `404 Not Found` |

**Acceptance Criteria**
- Company chuyển `APPROVED`; request lưu `reviewed_by`, `reviewed_at`.
- Notification Event và Audit Event `APPROVE_COMPANY` được phát; Employer nhận notification và log được ghi bởi module sở hữu.

---

### 5.7. FR-CVR-07 — Reject Company

**Priority:** P0 | **Actor:** Career Center | **Source:** `FR-COM-02`, `BR-03`

**Preconditions:** Có request `PENDING`.

**Main Flow**
1. Career Center mở request và chọn **Reject**.
2. Nhập `reason`.
3. Backend kiểm tra Permission, trạng thái và `reason` không rỗng (sau khi trim).
4. Trong **một transaction**:
   - request: `status = REJECTED`, `reason`, `reviewed_by`, `reviewed_at`;
   - company: `verification_status = REJECTED`;
   - phát Notification Event `COMPANY_REJECTED` kèm tóm tắt lý do (→ `NotificationModule`);
   - phát Audit Event `REJECT_COMPANY` (→ `AuditLogModule`).
5. Trả kết quả thành công.

**Business Rules**
- `reason` bắt buộc, không rỗng; DB có CHECK: request `REJECTED` phải có `reason` không rỗng.
- Reject không xóa dữ liệu Company/request.

**Exception Flow**

| Trường hợp | Kết quả |
|---|---|
| Thiếu hoặc rỗng `reason` | `400 Bad Request` |
| Không phải Career Center | `403 Forbidden` |
| Request không còn `PENDING` | `409 Conflict` |

**Acceptance Criteria**
- Reject không có reason bị từ chối.
- Company chuyển `REJECTED`, request lưu reason.
- Employer nhận notification và xem được reason.

---

### 5.8. FR-CVR-08 — Edit + Resubmit

**Priority:** P0 | **Actor:** Employer/Recruiter | **Source:** `FR-COM-01`, `BR-03`

**Preconditions:** Company `REJECTED`.

**Main Flow**
1. Employer xem reason Reject.
2. Chỉnh sửa hồ sơ (FR-CVR-03).
3. Chọn **Resubmit**.
4. Backend kiểm tra Ownership, Company `REJECTED`, hồ sơ tối thiểu.
5. Trong **một transaction**: tạo request **mới** `PENDING` (request `REJECTED` cũ giữ nguyên) → company `REJECTED → PENDING` → phát Audit Event `RESUBMIT_COMPANY_VERIFICATION`.
6. Company quay lại Review Queue.

```text
Request #1: PENDING → REJECTED (reason)
                         │
                  Edit + Resubmit
                         ▼
Request #2: PENDING → APPROVED / REJECTED
```

**Business Rules**
- Không có chuyển `REJECTED → APPROVED` trực tiếp.
- Resubmit luôn tạo request mới để bảo toàn lịch sử.

**Acceptance Criteria**
- Sau Resubmit Company là `PENDING`, có đúng một request `PENDING`, request cũ không đổi.
- Career Center xem được toàn bộ lịch sử lần submit/reason.
- Company không phải `REJECTED` gọi Resubmit → `409 Conflict`.

---

### 5.9. FR-CVR-09 — Company Verification Policy (Public Domain Contract)

**Priority:** P0 | **Actor:** Module 06 (`JobModule`) và các module tuyển dụng khác | **Source:** `BR-04`, `BR-13` (Scope/nghiệp vụ), `FR-JOB-01`

**Functional Requirement**
Module 04 cung cấp một policy/service công khai — ví dụ `CompanyAccessPolicy.canRecruit(companyId)` — để module khác xác định Company có đủ điều kiện hoạt động tuyển dụng đầy đủ hay không, dựa trên `companies.verification_status`.

```text
CompanyModule
    │
    └── CompanyAccessPolicy
            │
            └── canRecruit(companyId)
                         │
                         ▼
                    JobModule (Module 06)
                    thực thi điều kiện tạo/gửi Job
```

| Company Status | `canRecruit` | Ghi chú |
|---|:-:|---|
| `PENDING` | ✗ | Chưa được duyệt |
| `REJECTED` | ✗ | Cần Edit + Resubmit |
| `SUSPENDED` | ✗ | Lịch sử Job/Application vẫn được giữ |
| `APPROVED` | ✓ | Được tham gia tuyển dụng |

**Ranh giới trách nhiệm**
- Module 04 **chỉ** cung cấp policy/contract và trạng thái Company; Module 04 **không** tạo, sửa, chặn hay duyệt Job.
- **Module 06 thực thi** điều kiện tạo/gửi Job (`FR-JOB-01`, `FR-JOB-02`) bằng cách gọi policy này ở Backend.
- Module 06 và các module khác không truy cập trực tiếp bảng/repository `companies` để tự suy luận trạng thái.
- Company `PENDING`/`REJECTED` vẫn đăng nhập được để xem trạng thái và chỉnh sửa hồ sơ, nhưng không đạt điều kiện tuyển dụng.
- Với `SUSPENDED`: hành vi chi tiết trên Job/Application hiện có (ví dụ không nhận Application mới) do Module 06/08 thực thi dựa vào policy này.

**Acceptance Criteria**
- Policy trả `false` cho Company `PENDING`/`REJECTED`/`SUSPENDED` và `true` cho `APPROVED`.
- Module 06 sử dụng policy thông qua interface công khai của `CompanyModule`.

---

### 5.10. FR-CVR-10 — Notification Event và Audit Event

**Priority:** P0 | **Source:** `FR-NOT-01`, `FR-ADM-01`

**Functional Requirement**
Module 04 **phát event** khi có sự kiện nghiệp vụ quan trọng; việc lưu/phân phối thuộc module sở hữu:

```text
CompanyModule
   │
   ├── Notification Event ──► NotificationModule ──► notifications ──► Employer
   │
   └── Audit Event ─────────► AuditLogModule ──────► activity_logs
```

| Sự kiện | Notification Event (→ `NotificationModule`) | Audit Event (→ `AuditLogModule`) |
|---|---|---|
| Register Company | — | `REGISTER_COMPANY` (đề xuất) |
| Submit | Career Center (tùy chọn — OQ-06) | `SUBMIT_COMPANY_VERIFICATION` (đề xuất) |
| Approve | `COMPANY_APPROVED` → các `company_contacts` có `is_active = TRUE AND user_id IS NOT NULL` (ưu tiên `is_primary DESC`) | `APPROVE_COMPANY` |
| Reject | `COMPANY_REJECTED` (kèm tóm tắt reason) → các `company_contacts` có `is_active = TRUE AND user_id IS NOT NULL` | `REJECT_COMPANY` |
| Approved Name Changed | `COMPANY_PROFILE_ALERT` → toàn bộ cán bộ `CAREER_CENTER` đang `ACTIVE` | `UPDATE_COMPANY_PROFILE` (`requiresPostApprovalReview: true`, `alertType: APPROVED_COMPANY_NAME_CHANGED`) |
| Resubmit | — (hiển thị trong Review Queue) | `RESUBMIT_COMPANY_VERIFICATION` |

**Business Rules**
- `NotificationModule` sở hữu logic lưu/phân phối notification; `AuditLogModule` sở hữu việc persist Activity Log.
- **Định tuyến thông báo Doanh nghiệp:** Mọi thông báo gửi cho doanh nghiệp bắt buộc truy vấn danh sách `user_id` từ `company_contacts` thỏa `is_active = TRUE AND user_id IS NOT NULL` (ưu tiên `is_primary DESC`), tuyệt đối không gửi theo `primaryContact.userId` nếu Primary Contact là nhân sự CRM chưa gắn tài khoản (`user_id = NULL`).
- In-app Notification là ưu tiên; email không phải dependency.
- Audit Event của hành động quan trọng không được bỏ sót; cơ chế phát (đồng bộ trong cùng transaction hoặc ngay sau commit) do Technical Design quyết định.

**Acceptance Criteria**
- Approve/Reject phát đúng Notification Event và Audit Event; Employer nhận notification và log được ghi bởi module sở hữu.

---

## 6. BUSINESS RULES

| ID | Business Rule | Nguồn |
|---|---|---|
| `BR-COM-01` | Company mới đăng ký có status `PENDING` | Baseline (BR-01/BR-09) |
| `BR-COM-02` | Chỉ Career Center được Approve/Reject Company | Baseline (BR-02/BR-10) |
| `BR-COM-03` | Reject Company bắt buộc có `reason` | Baseline (BR-03/BR-11) |
| `BR-COM-04` | Company `REJECTED` được chỉnh sửa và Resubmit | Baseline (BR-12) |
| `BR-COM-05` | Resubmit tạo một Verification Request mới để bảo toàn lịch sử | Baseline (thiết kế DB) |
| `BR-COM-06` | Chỉ Company `APPROVED` (VERIFIED) mới hoạt động tuyển dụng bình thường | Baseline (BR-04/BR-14) |
| `BR-COM-07` | Company `SUSPENDED` không được tuyển dụng bình thường; lịch sử vẫn giữ | Baseline (BR-13) |
| `BR-COM-08` | Employer/Recruiter chỉ thao tác trên Company thuộc quyền sở hữu/relationship của mình | Suy ra từ Ownership |
| `BR-COM-09` | Backend phải enforce RBAC + Ownership | Suy ra từ BR-02/BR-17 |
| `BR-COM-10` | Không bắt buộc OTP/email verification/email invitation | Baseline |
| `BR-COM-11` | Không sử dụng SSO | Baseline |
| `BR-COM-12` | Các hành động quan trọng phải được ghi Activity Log (Module 04 phát Audit Event; `AuditLogModule` persist) | Baseline (BR-18) |
| `BR-COM-13` | Mỗi Company có tối đa một Verification Request `PENDING` tại một thời điểm | Thiết kế đề xuất |
| `BR-COM-14` | Verification Request đã `APPROVED`/`REJECTED` là bất biến (không sửa/xóa) | Thiết kế đề xuất |
| `BR-COM-15` | `tax_code` UNIQUE nếu có; `users.email` UNIQUE toàn hệ thống | Database Architecture |
| `BR-COM-16` | Một request chỉ được xử lý một lần; xử lý lặp trả `409` | Thiết kế đề xuất |
| `BR-COM-17` | Module 04 chỉ khởi tạo liên kết Employer–Company ban đầu; quản lý Contact đầy đủ thuộc Module 05 | Ranh giới module |
| `BR-COM-18` | Module 04 cung cấp `CompanyAccessPolicy`; Module 06 thực thi điều kiện tạo/gửi Job | Ranh giới module |
| `BR-COM-19` | Module 04 phát Notification/Audit Event; `NotificationModule`/`AuditLogModule` sở hữu việc ghi dữ liệu | Ranh giới module |
| `BR-COM-20` | `taxCode` **bắt buộc nhập** khi tự đăng ký doanh nghiệp (`POST /api/v1/auth/register-company`) nhằm chống tạo trùng pháp nhân và có ràng buộc `UNIQUE`; cột DB `companies.tax_code` vẫn giữ `NULL` cho các đối tác nội bộ đặc thù không có MST (cơ quan nhà nước/tổ chức phi chính phủ) | `RegisterCompanyDto` & Database Architecture |

> `BR-COM-01` → `BR-COM-07` bám trực tiếp baseline nghiệp vụ; `BR-COM-08` → `BR-COM-20` là phần thiết kế/kiến trúc suy ra từ ownership, security, database và các quyết định hệ thống đã chốt.

---

## 7. ĐẶC TẢ DỮ LIỆU

### 7.1. Các bảng sử dụng

```text
users ───< company_contacts >─── companies
                                     │
                                     └──< company_verification_requests
                                                ├── submitted_by ─► users
                                                └── reviewed_by  ─► users (nullable)
companies.logo_file_id ─► files (nullable)
```

| Bảng | Chủ sở hữu | Vai trò của Module 04 |
|---|---|---|
| `companies` | **Module 04** (hồ sơ đầy đủ: Module 05) | Tạo, quản lý `verification_status` |
| `company_verification_requests` | **Module 04** | Sở hữu đầy đủ |
| `company_contacts` | Module 05 | Chỉ tạo liên kết Employer–Company tối thiểu khi đăng ký |
| `users`, `user_roles` | Module 01 | Gọi qua `AuthModule` |
| `notifications` | `NotificationModule` | Phát event |
| `activity_logs` | `AuditLogModule` | Phát event |

Module 04 **không thêm bảng mới** vào Database Architecture hiện tại.

### 7.2. Bảng `companies` (trường liên quan)

| Cột | Kiểu | Null | Default | Ghi chú trong Module 04 |
|---|---|---|---|---|
| `id` | UUID | NO | `gen_random_uuid()` | PK |
| `name` | VARCHAR(200) | NO | — | Không UNIQUE toàn cục |
| `tax_code` | VARCHAR(50) | YES | NULL | UNIQUE nếu có; **bắt buộc** trong API tự đăng ký; khóa cứng sau `APPROVED` |
| `email` | VARCHAR(255) | NO | — | Email doanh nghiệp |
| `phone`, `website`, `address`, `description` | — | YES | NULL | Hồ sơ CRM |
| `industry` | VARCHAR(100) | YES | NULL | Lĩnh vực hoạt động *(Đã chuẩn hóa & triển khai trong CSDL)* |
| `company_size` | VARCHAR(50) | YES | NULL | Quy mô nhân sự *(Đã chuẩn hóa & triển khai trong CSDL)* |
| `logo_file_id` | UUID | YES | NULL | FK `files.id` |
| `verification_status` | `company_verification_status` | NO | `PENDING` | `PENDING/APPROVED/REJECTED/SUSPENDED` |
| `relationship_status` | `company_relationship_status` | NO | `NEW` | **Không** thay đổi bởi Module 04 |
| `created_at`, `updated_at` | TIMESTAMPTZ | NO | `now()` | |

### 7.3. Bảng `company_verification_requests`

| Cột | Kiểu | Null | Default | Ý nghĩa / ràng buộc |
|---|---|---|---|---|
| `id` | UUID | NO | `gen_random_uuid()` | PK |
| `company_id` | UUID | NO | — | FK `companies.id` |
| `submitted_by` | UUID | NO | — | FK `users.id`; người gửi |
| `status` | `verification_request_status` | NO | `PENDING` | `PENDING/APPROVED/REJECTED` |
| `reason` | TEXT | YES | NULL | Bắt buộc, không rỗng khi `REJECTED` |
| `reviewed_by` | UUID | YES | NULL | FK `users.id`; Career Center xét duyệt |
| `reviewed_at` | TIMESTAMPTZ | YES | NULL | Thời điểm xét duyệt |
| `created_at` | TIMESTAMPTZ | NO | `now()` | Thời điểm gửi |

### 7.4. Bảng `company_contacts` (Liên kết Ownership & Danh bạ CRM — sở hữu bởi Module 05)

| Cột / Chỉ mục | Kiểu / Định nghĩa | Ghi chú trạng thái |
|---|---|---|
| `company_id` | `UUID NOT NULL` | FK `companies.id` |
| `user_id` | `UUID NULL UNIQUE` (`uq_company_contacts_user`) | FK `users.id` (`ON DELETE SET NULL`); nullable để hỗ trợ Contact CRM chưa có account *(Đã chuẩn hóa & triển khai trong CSDL)* |
| `is_primary` | `BOOLEAN NOT NULL DEFAULT FALSE` | Đầu mối liên hệ chính; tối đa một Primary Contact đang hoạt động/Company |
| `is_active` | `BOOLEAN NOT NULL DEFAULT TRUE` | Phục vụ soft-deactivate bảo toàn lịch sử CRM *(Đã chuẩn hóa & triển khai trong CSDL)* |
| `uq_company_contacts_primary_active` | `UNIQUE (company_id) WHERE is_primary = TRUE AND is_active = TRUE` | Partial Unique Index bảo vệ duy nhất 01 Primary Contact đang hoạt động *(Đã chuẩn hóa & triển khai trong CSDL)* |

Khi đăng ký, Module 04 tạo bản ghi Initial Primary Contact (`company_id`, `user_id`, `full_name`, `email`, `phone`, `position`, `is_primary = TRUE`, `is_active = TRUE`). Mọi thao tác thêm/sửa/vô hiệu hóa mềm Contact tiếp theo thuộc Module 05; thao tác chuyển giao quyền sở hữu doanh nghiệp (`POST /api/v1/admin/companies/:id/transfer-ownership`) do System Admin thực hiện.

### 7.5. Ownership: Employer → Company

```text
currentUser (users.id)
      │
      ▼
company_contacts.user_id
      │
      ▼
company_contacts.company_id
      │
      ▼
companies.id   ← chỉ được thao tác Company này
```

### 7.6. Ràng buộc và Index

| Ràng buộc / Index | Mục đích |
|---|---|
| `UNIQUE(users.email)` | Không trùng account |
| `UNIQUE(companies.tax_code)` | Không trùng Company theo MST |
| `INDEX(companies.verification_status)` | Lọc Company theo trạng thái |
| `INDEX(company_verification_requests.company_id)` | Lịch sử request của Company |
| `INDEX(company_verification_requests.status, created_at)` | Review Queue |
| `UNIQUE(company_contacts.user_id)` | Một User chỉ liên kết một Contact |
| `CHECK`: `status = 'REJECTED'` ⇒ `reason` không rỗng | Bắt buộc reason khi Reject |
| `FK ... ON DELETE RESTRICT/NO ACTION` | Company → Verification Requests: bảo toàn lịch sử |
| `FK reviewed_by ... SET NULL` | Cho phép khi actor bị deactivated |

**Đã chuẩn hóa & triển khai trong CSDL (Migration `20261129121538`):**

```sql
-- DB-CHK-05: Bảo đảm mỗi doanh nghiệp chỉ có tối đa 01 Primary Contact đang hoạt động
CREATE UNIQUE INDEX uq_company_contacts_primary_active
ON company_contacts (company_id)
WHERE is_primary = TRUE AND is_active = TRUE;

-- DB-CHK-06: Mỗi Company chỉ có tối đa một request PENDING
CREATE UNIQUE INDEX uq_company_pending_verification
ON company_verification_requests (company_id)
WHERE status = 'PENDING';
```

### 7.7. Đồng bộ cột `industry` và `company_size` trong `companies`

Hai cột `companies.industry` (`VARCHAR(100) NULL`) và `companies.company_size` (`VARCHAR(50) NULL`) **đã được chuẩn hóa và triển khai trong CSDL** (`schema.prisma` & migration `20261129121538`), đồng bộ hoàn toàn giữa Module 04, Module 05 và API Profile (`PATCH /api/v1/companies/me`).

---

## 8. TRANSACTION VÀ TÍNH TOÀN VẸN DỮ LIỆU

| Nghiệp vụ | Các thay đổi trong cùng transaction |
|---|---|
| Company Registration | `users` + `user_roles` (qua `AuthModule`) + `companies` + liên kết Employer–Company tối thiểu; phát Audit Event |
| Submit Verification | Kiểm tra trạng thái + tạo request `PENDING`; phát Audit Event |
| Approve | request → `APPROVED` + company → `APPROVED`; phát Notification Event + Audit Event |
| Reject | request → `REJECTED` (+reason) + company → `REJECTED`; phát Notification Event + Audit Event |
| Resubmit | Tạo request mới `PENDING` + company `REJECTED → PENDING`; phát Audit Event |

Nguyên tắc:
- Transaction ngắn, chỉ bao quanh thay đổi cần atomicity.
- Dùng khóa/điều kiện trạng thái để chống xử lý đồng thời (hai Career Center Approve/Reject cùng lúc; Employer Submit hai lần).
- Upload logo: lưu object → tạo metadata; không giữ transaction trong lúc upload MinIO.
- Cross-module (AuthModule ↔ CompanyModule) thực hiện qua public service/application use case, không truy cập repository nội bộ của nhau.
- Việc persist `notifications`/`activity_logs` do `NotificationModule`/`AuditLogModule` thực hiện; thời điểm phát (cùng transaction hoặc sau commit) do Technical Design quyết định, nhưng Audit Event của hành động quan trọng không được bỏ sót.

---

## 9. API REQUIREMENTS — PROPOSED BASELINE

> Endpoint dưới đây là đề xuất thiết kế cho SRS, không phải endpoint đã được chốt cứng trong Functional Requirements. DTO/response schema/error-code chi tiết thuộc API Specification.

### 9.1. Employer/Recruiter

| Method & Path | Mục đích | FR |
|---|---|---|
| `POST /api/v1/auth/register-company` *(alias: `/api/v1/auth/company/register`)* | Đăng ký Company (ủy quyền `ApplicationOrchestratorService` → `AuthService` + `CompanyService`) | `FR-CVR-01` |
| `GET /api/v1/companies/me` | Xem hồ sơ + `verification_status` dẫn xuất + lịch sử request | `FR-CVR-02` |
| `PATCH /api/v1/companies/me` | Chỉnh sửa hồ sơ doanh nghiệp (cho phép cả khi `APPROVED`; khóa `taxCode` sau duyệt) | `FR-CVR-03` |
| `POST /api/v1/companies/me/logo` | Tải lên logo doanh nghiệp lên MinIO (PNG/JPG/WEBP $\le$ 5MB) | `FR-CVR-03` |
| `POST /api/v1/companies/me/verification-requests` | Submit hoặc Resubmit (Backend quyết định theo trạng thái Company) | `FR-CVR-04`, `FR-CVR-08` |
| `GET /api/v1/companies/me/verification-requests` | Lịch sử request | `FR-CVR-02` |

### 9.2. Career Center

| Method & Path | Mục đích | FR |
|---|---|---|
| `GET /api/v1/career-center/company-verifications?status=PENDING&page=1&limit=10` | Review Queue | `FR-CVR-05` |
| `GET /api/v1/career-center/company-verifications/:requestId` | Chi tiết request + hồ sơ Company + lịch sử | `FR-CVR-05` |
| `GET /api/v1/career-center/companies/:id/verification-detail` | Chi tiết hồ sơ xét duyệt và lịch sử thẩm định theo `companyId` | `FR-CVR-05` |
| `PATCH /api/v1/career-center/companies/:id/verify` | Approve hoặc Reject doanh nghiệp (body: `status`, `rejection_reason` khi `REJECTED`) | `FR-CVR-06`, `FR-CVR-07` |

### 9.3. HTTP Status

| Status | Trường hợp |
|---|---|
| `201` | Register/Submit thành công |
| `200` | Approve/Reject/Get/Patch thành công |
| `400` | Request không hợp lệ; thiếu `reason` khi Reject |
| `401` | Chưa xác thực |
| `403` | Không có Permission hoặc vi phạm Ownership |
| `404` | Request/Company không tồn tại |
| `409` | Email/`tax_code` trùng; trạng thái không phù hợp; request đã xử lý; đã có request `PENDING` |
| `422` | Hồ sơ chưa đủ điều kiện Submit |

### 9.4. Permission chuẩn hóa (đã đồng bộ trong `backend/prisma/seed.ts`)

| Permission code | Role |
|---|---|
| `COMPANY_PROFILE_UPDATE` | `EMPLOYER` |
| `COMPANY_VERIFY_REQUEST` | `EMPLOYER` |
| `COMPANY_VERIFY_REVIEW` | `CAREER_CENTER` |

---

## 10. AUTHORIZATION FLOW

```text
HTTP Request
     │
     ▼
Authentication Guard ── không hợp lệ → 401
     │
     ▼
RBAC (Permission)    ── không có quyền → 403
     │
     ▼
Ownership            ── Employer: Company ∈ company_contacts.user_id → else 403
     │                  Career Center: không giới hạn theo Company
     ▼
State Check          ── trạng thái Company/Request không hợp lệ → 409
     │
     ▼
Use Case (Transaction)
```

Ví dụ: Employer A gọi `GET /companies/me/verification-requests` chỉ nhận request thuộc Company của A; không có cách truyền `companyId` tùy ý để xem Company khác.

---

## 11. SEQUENCE FLOW

### 11.1. Happy Path — Approve

```text
Employer      Frontend     Auth/Company        Career Center
   │ Register    │              │                    │
   ├────────────►│ Register     │                    │
   │             ├─────────────►│ Create User        │
   │             │              │ Create Company     │
   │             │              │ status=PENDING     │
   │ Submit      │              │                    │
   ├────────────►├─────────────►│ Create Request     │
   │             │              │ (PENDING)          │
   │             │              ├───────────────────►│ Review Queue
   │             │              │◄───────────────────┤ Approve
   │             │              │ Request=APPROVED   │
   │             │              │ Company=APPROVED   │
   │◄────────────┤◄─────────────┤ Notification       │
```

### 11.2. Reject → Resubmit

```text
Employer       CompanyModule        Career Center
   │ Submit         │                    │
   ├───────────────►│ Request #1 PENDING │
   │                ├───────────────────►│ Review
   │                │◄───────────────────┤ Reject + reason
   │◄───────────────┤ Company=REJECTED   │
   │ Edit Profile   │                    │
   ├───────────────►│                    │
   │ Resubmit       │                    │
   ├───────────────►│ Request #2 PENDING │
   │                │ Company=PENDING    │
   │                ├───────────────────►│ Review again
```

---

## 12. EXCEPTION & EDGE CASES

| Trường hợp | Kết quả |
|---|---|
| Email/account đã tồn tại | Reject registration (`409`) |
| `tax_code` đã tồn tại | Reject/không tạo Company trùng (`409`) |
| Company chưa có hồ sơ tối thiểu | Không cho Submit (`422`) |
| Company không ở trạng thái phù hợp để Submit | `409` |
| Submit nhiều lần khi đã có request `PENDING` | `409`; không tạo request thứ hai |
| Không phải Career Center gọi Approve/Reject | `403 Forbidden` |
| Reject không nhập `reason` | `400 Bad Request` |
| Hai Career Center xử lý cùng một request | Người thứ hai nhận `409` |
| Company đang `APPROVED` Submit lại | Reject request (`409`) |
| Company `SUSPENDED`/`PENDING`/`REJECTED` tạo/gửi Job | `CompanyAccessPolicy` trả không đủ điều kiện; Module 06 từ chối |
| Employer truy cập Company không thuộc quyền | `403 Forbidden` |
| Account Employer bị `LOCKED`/`INACTIVE` | Không đăng nhập (Module 01); dữ liệu Company vẫn được giữ |
| Lỗi giữa chừng khi Register | Rollback toàn bộ |

---

## 13. SECURITY, PRIVACY VÀ AUDIT

| Mã | Requirement |
|---|---|
| `SEC-CVR-01` | Approve/Reject chỉ thực hiện khi Backend xác nhận Permission của Career Center |
| `SEC-CVR-02` | Ownership của Employer luôn suy ra từ `currentUser` → `company_contacts`, không tin `companyId` từ Client |
| `SEC-CVR-03` | Không trả `password_hash` hay thông tin nhạy cảm trong response |
| `SEC-CVR-04` | Validate Body/Query/Params; whitelist field cho filter/sort Review Queue |
| `SEC-CVR-05` | Logo upload kiểm tra MIME/size/extension; object không public mặc định |
| `SEC-CVR-06` | Không log password/credential |

**Audit Event (Module 04 phát; `AuditLogModule` ghi `activity_logs`) — action đề xuất**

| Action | Ghi chú |
|---|---|
| `REGISTER_COMPANY` | Đề xuất bổ sung |
| `SUBMIT_COMPANY_VERIFICATION` | Đề xuất bổ sung |
| `RESUBMIT_COMPANY_VERIFICATION` | Đề xuất bổ sung |
| `APPROVE_COMPANY` | Có trong baseline nghiệp vụ |
| `REJECT_COMPANY` | Có trong baseline nghiệp vụ |

`resource_type = 'COMPANY'` (hoặc `COMPANY_VERIFICATION_REQUEST`), `resource_id` tương ứng; `old_values/new_values` lưu snapshot `verification_status`.

---

## 14. NON-FUNCTIONAL REQUIREMENTS

| ID | Yêu cầu |
|---|---|
| `NFR-CVR-01` | Authorization và state check thực hiện ở Backend |
| `NFR-CVR-02` | Review Queue có pagination; p95 ≤ 800 ms với dataset demo (theo NFR-PERF-02) |
| `NFR-CVR-03` | Verification history không bị mất; không hard-delete request |
| `NFR-CVR-04` | Các thay đổi trạng thái thực hiện trong transaction; có bảo vệ chống xử lý đồng thời |
| `NFR-CVR-05` | Controller không chứa business logic; state machine nằm ở domain/use case |
| `NFR-CVR-06` | Module hoạt động không phụ thuộc email/OTP/dịch vụ bên ngoài |
| `NFR-CVR-07` | Có unit/integration test cho state transition và ownership |

---

## 15. USE CASE MAP

| UC (đề xuất) | Use Case | Actor | FR | Baseline UC |
|---|---|---|---|---|
| `UC-COM-01` | Company Self-Registration | Employer | `FR-CVR-01` | UC02 |
| `UC-COM-02` | Submit Company Verification | Employer | `FR-CVR-04` | UC22 |
| `UC-COM-03` | Review Company Verification | Career Center | `FR-CVR-05` | UC31 |
| `UC-COM-04` | Approve Company | Career Center | `FR-CVR-06` | UC32 |
| `UC-COM-05` | Reject Company | Career Center | `FR-CVR-07` | UC32 |
| `UC-COM-06` | Resubmit Company Verification | Employer | `FR-CVR-08` | UC22 |

> Mã `UC-COM-xx` là cách phân rã để thiết kế SRS Module 04, không phải mã UC chính thức mới của baseline (baseline hiện có UC22, UC31, UC32; Company Register ở tài liệu nghiệp vụ là UC02).

---

## 16. ACCEPTANCE TEST MATRIX

| Test ID | Scenario | Expected Result |
|---|---|---|
| `TC-CVR-01` | Register Company hợp lệ | Tạo User, Company `PENDING`, liên kết Employer–Company và request `PENDING`; xuất hiện trong Review Queue |
| `TC-CVR-02` | Register với email đã tồn tại | `409` |
| `TC-CVR-03` | Register với `tax_code` đã tồn tại | `409`; không tạo Company |
| `TC-CVR-04` | Lỗi giữa transaction Register | Rollback, không dữ liệu dở dang |
| `TC-CVR-05` | Submit khi hồ sơ đủ | Tạo request `PENDING`; xuất hiện trong Review Queue |
| `TC-CVR-06` | Submit khi hồ sơ thiếu | `422` |
| `TC-CVR-07` | Submit hai lần liên tiếp | Lần hai `409`; chỉ một request `PENDING` |
| `TC-CVR-08` | Career Center Approve | Company `APPROVED`; request lưu `reviewed_by/at`; phát Notification Event + Audit Event |
| `TC-CVR-09` | Career Center Reject có reason | Company `REJECTED`; reason lưu; phát Notification Event + Audit Event |
| `TC-CVR-10` | Reject không có/rỗng reason | `400` |
| `TC-CVR-11` | Employer gọi Approve/Reject | `403` |
| `TC-CVR-12` | System Admin gọi Approve | `403` |
| `TC-CVR-13` | Employer A xem request của Company B | `403` |
| `TC-CVR-14` | Employer sửa hồ sơ khi `REJECTED` | Thành công |
| `TC-CVR-15` | Employer sửa hồ sơ khi có request `PENDING` | Bị từ chối (theo OQ-03) |
| `TC-CVR-16` | Resubmit sau Reject | Request mới `PENDING`; request cũ giữ nguyên; Company `PENDING` |
| `TC-CVR-17` | Resubmit khi Company `APPROVED` | `409` |
| `TC-CVR-18` | Hai Career Center xử lý cùng request | Người thứ hai `409` |
| `TC-CVR-19` | `CompanyAccessPolicy.canRecruit` với Company `PENDING`/`REJECTED`/`SUSPENDED` | Trả `false`; Module 06 dùng kết quả để từ chối tạo/gửi Job |
| `TC-CVR-20` | `CompanyAccessPolicy.canRecruit` với Company `APPROVED` | Trả `true` |
| `TC-CVR-21` | Xem lịch sử request sau 2 lần submit | Hiển thị đủ 2 request, đúng thứ tự và reason |
| `TC-CVR-22` | Client gửi `verification_status` trong PATCH hồ sơ | Bị bỏ qua/từ chối |
| `TC-CVR-23` | Register doanh nghiệp khi thiếu `taxCode` | Bị từ chối `400 Bad Request` (`taxCode` là trường bắt buộc trong API tự đăng ký); Submit khi DB đã có công ty đặc thù không có MST vẫn cho phép nếu đủ `name` & `email` |
| `TC-CVR-24` | Nhập `tax_code` đã tồn tại (Register hoặc PATCH trước khi `APPROVED`) | `409 Conflict (E02)` kèm email Primary Contact đang hoạt động đã che mờ (`hr***@domain.vn`) |
| `TC-CVR-25` | Employer sửa hồ sơ CRM hoặc upload logo khi Company đã `APPROVED` | `200 OK`; giữ nguyên `APPROVED`; đổi `taxCode` bị chặn `403 Forbidden`; đổi `name` gắn cờ hậu kiểm Audit Log & phát `COMPANY_PROFILE_ALERT` tới `CAREER_CENTER` |

---

## 17. TRACEABILITY MATRIX

| Module Requirement | Source Requirement | Database | Actor | Priority |
|---|---|---|---|---|
| `FR-CVR-01` Registration | `FR-AUTH-04` | `users`, `user_roles` (qua `AuthModule`), `companies`, liên kết `company_contacts` tối thiểu | Employer | P0 |
| `FR-CVR-02` Xem trạng thái/lịch sử | `FR-COM-01` | `companies`, `company_verification_requests` | Employer | P0 |
| `FR-CVR-03` Sửa hồ sơ ban đầu | `FR-COM-03` | `companies`, `files` | Employer | P0 |
| `FR-CVR-04` Submit | `FR-COM-01` | `company_verification_requests` | Employer | P0 |
| `FR-CVR-05` Review Queue | `FR-COM-02` | `company_verification_requests`, `companies` | Career Center | P0 |
| `FR-CVR-06` Approve | `FR-COM-02` | `company_verification_requests`, `companies`; event → `notifications`, `activity_logs` | Career Center | P0 |
| `FR-CVR-07` Reject | `FR-COM-02` | như trên + `reason` | Career Center | P0 |
| `FR-CVR-08` Resubmit | `FR-COM-01`, `BR-03` | `company_verification_requests`, `companies` | Employer | P0 |
| `FR-CVR-09` Verification Policy (`CompanyAccessPolicy`) | `BR-04`, `BR-13` | `companies.verification_status` | Module 06 (consumer) | P0 |
| `FR-CVR-10` Notification Event & Audit Event | `FR-NOT-01`, `FR-ADM-01` | `notifications`, `activity_logs` (sở hữu bởi `NotificationModule`/`AuditLogModule`) | Employer, hệ thống | P0 |

---

## 18. DEPENDENCIES

```text
Module 01 — Authentication & RBAC
        │  (User, Role, Permission, Auth Guard)
        ▼
Module 04 — Company Registration & Verification
        │
        ├──► Module 05 — Company CRM          (Profile, Contact, Relationship, 360°)
        ├──► Module 06 — Job Management       (gọi CompanyAccessPolicy; Module 06 thực thi)
        ├──► Notification Module              (nhận Notification Event)
        └──► AuditLog Module                  (nhận Audit Event REGISTER/SUBMIT/APPROVE/REJECT)
```

**Required:** Authentication & RBAC, Notification, AuditLog, File Storage (logo, nếu dùng).
**Không dependency:** SSO, OTP/Email service, AI, API tra cứu MST bên ngoài.

---

## 19. OPEN QUESTIONS / DESIGN DECISIONS CẦN CHỐT

| ID | Vấn đề | Đề xuất hiện tại |
|---|---|---|
| `OQ-01` | `industry`, `company_size` trong bảng `companies` | **Đã chốt & triển khai trong CSDL:** đã bổ sung `industry VARCHAR(100) NULL` và `company_size VARCHAR(50) NULL` vào `companies` (`schema.prisma` & migration) |
| `OQ-02` | Quy tắc `tax_code` khi đăng ký | **Đã chốt:** `taxCode` **bắt buộc nhập** trong API tự đăng ký (`POST /api/v1/auth/register-company`, `UNIQUE`) để chống tạo trùng pháp nhân; cột DB `companies.tax_code` giữ `NULL` cho các đối tác nội bộ đặc thù không có MST (cơ quan nhà nước/tổ chức phi chính phủ) |
| `OQ-03` | Có khóa chỉnh sửa hồ sơ khi request `PENDING`? | **Đã chốt:** Chặn sửa khi đang có request `PENDING` chờ duyệt hoặc `SUSPENDED`; cho phép sửa khi `PENDING` (chưa submit), `REJECTED` hoặc `APPROVED` |
| `OQ-04` | Ai Suspend/Reactivate Company và ở module nào? Baseline có trạng thái `SUSPENDED` nhưng chưa có FR/actor cụ thể | Module 04 chỉ **định nghĩa và enforce** trạng thái; hành động Suspend/Reactivate do Career Center, đặc tả ở Module 05 hoặc bổ sung FR |
| `OQ-05` | Khi Company `APPROVED` sửa thông tin identity (`name`, `tax_code`) | **Đã chốt:** Khóa cứng `tax_code` (`403 Forbidden` nếu thay đổi); khi đổi `name` giữ nguyên `APPROVED`, gắn cờ `requiresPostApprovalReview: true` (`alertType: APPROVED_COMPANY_NAME_CHANGED`) vào `activity_logs` và phát `COMPANY_PROFILE_ALERT` tới toàn bộ `CAREER_CENTER` đang hoạt động |
| `OQ-06` | Career Center có nhận notification khi có request mới/Resubmit? | Tùy chọn P0/P1; Review Queue là cơ chế chính |
| `OQ-07` | Partial unique index `uq_company_pending_verification` và `uq_company_contacts_primary_active` | **Đã chuẩn hóa & triển khai trong CSDL** (migration `20261129121538`) |
| `OQ-08` | Đồng bộ Permission code mới, event contract và Audit Log action | **Đã chốt & triển khai:** `COMPANY_PROFILE_UPDATE`, `COMPANY_VERIFY_REQUEST`, `COMPANY_VERIFY_REVIEW` đã được seed trong `backend/prisma/seed.ts` |

---

## 20. DEFINITION OF DONE

### Registration
- [ ] Employer đăng ký tạo được User, Company `PENDING` và liên kết Employer–Company ban đầu trong một transaction.
- [ ] Email và `tax_code` trùng bị từ chối.

### Verification
- [ ] Employer Submit tạo đúng một request `PENDING`.
- [ ] Career Center thấy Review Queue có phân trang.
- [ ] Approve đồng bộ request + Company và phát Notification Event + Audit Event.
- [ ] Reject bắt buộc reason, đồng bộ request + Company và phát Notification Event + Audit Event.
- [ ] Resubmit tạo request mới, giữ nguyên lịch sử.

### Authorization
- [ ] Chỉ Career Center Approve/Reject; Employer/Admin bị `403`.
- [ ] Employer không truy cập Company khác.
- [ ] `CompanyAccessPolicy` trả đúng cho từng trạng thái (Module 06 thực thi chặn Job).

### Data & Audit
- [ ] Không có chuyển trạng thái ngoài ma trận mục 4.5.
- [ ] Xử lý đồng thời không tạo request `PENDING` trùng hay xử lý lặp.
- [ ] Audit Event được phát đủ cho các hành động quan trọng (`AuditLogModule` persist).
- [ ] Không có chức năng ngoài scope MVP (SSO/OTP/Invitation/AI/MST API).

---

## 21. TÓM TẮT MODULE

```text
MODULE 04 — COMPANY REGISTRATION & VERIFICATION

Registration
├── Self-register (User + Company + liên kết Employer–Company)
└── Company = PENDING

Verification
├── Submit Verification Request
├── Career Center Review Queue
├── Approve  → APPROVED
└── Reject (+reason) → REJECTED
        └── Edit → Resubmit → Request mới → PENDING

Gate & Governance
├── CompanyAccessPolicy (Module 06 thực thi)
├── Ownership + RBAC ở Backend
├── Verification History (company_verification_requests)
└── Notification Event + Audit Event
```

**Kết luận:** Module 04 kiểm soát việc doanh nghiệp có đủ điều kiện tham gia tuyển dụng tại trường hay chưa. Điểm cốt lõi của thiết kế là tách `companies.verification_status` (trạng thái hiện tại) khỏi `company_verification_requests` (lịch sử từng lần xét duyệt), để mô hình hóa chính xác vòng đời `PENDING → REJECTED → RESUBMIT → PENDING → APPROVED` mà không mất dấu vết, đồng thời cung cấp `CompanyAccessPolicy` để các module tuyển dụng chỉ cho phép nghiệp vụ khi Company đã được Career Center `APPROVE`.

---

## 22. LỊCH SỬ HIỆU CHỈNH

| Phiên bản | Nội dung |
|---|---|
| `1.0.0` | Bản SRS Module 04 ban đầu |
| `1.0.1` | Làm rõ ranh giới module: (1) Module 04 chỉ tạo liên kết Employer–Company ban đầu, Contact đầy đủ thuộc Module 05; (2) FR-CVR-09 đổi thành Company Verification Policy, Module 06 thực thi; (3) Notification/Audit do Module 04 phát event, `NotificationModule`/`AuditLogModule` sở hữu ghi dữ liệu; (4) `tax_code` không bắt buộc, nếu có phải UNIQUE; (5) giữ nguyên các nghiệp vụ baseline |
| `1.0.2` | Đồng bộ 100% với mã nguồn thực tế: (1) `taxCode` bắt buộc trong `POST /api/v1/auth/register-company` và lỗi `409 (E02)` trả kèm email Primary Contact che mờ (`hr***@domain.vn`); (2) đồng bộ bảng `companies` (`industry`, `company_size`) & `company_contacts` (`user_id` nullable UNIQUE, `is_active`, `uq_company_contacts_primary_active`) đã triển khai trong CSDL; (3) cho phép Employer sửa hồ sơ CRM và upload logo khi `APPROVED`, khóa cứng `taxCode` (`403`) và phát cảnh báo hậu kiểm `COMPANY_PROFILE_ALERT` khi đổi `name`; (4) cập nhật endpoint thực tế và permission code trong `seed.ts` |
