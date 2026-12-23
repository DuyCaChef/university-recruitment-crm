# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)

## Module 08 — Application Management

| Thuộc tính | Giá trị |
|---|---|
| Dự án | Web CRM hỗ trợ kết nối Sinh viên – Doanh nghiệp trong quy trình tuyển dụng tại trường đại học |
| Mã tài liệu | `CRM-SRS-APP-08` |
| Module | `08 — Application Management` |
| Phiên bản | `1.2.0` |
| Trạng thái | `IN REVIEW — Proposed Baseline` |
| Ưu tiên | `P0` |
| Ngày cập nhật | `2026-10-10` |
| Kiến trúc | Modular Monolith — NestJS + TypeScript |
| API | REST API, versioned `/api/v1` |
| Database | PostgreSQL 16 + Prisma |
| File storage | MinIO / S3-compatible Object Storage |
| Tài liệu liên quan | Scope Web CRM; Functional Requirements; Technical Architecture Specification; Database Architecture Specification; tài liệu chốt luồng và nghiệp vụ |

> **Trạng thái tài liệu:** Đây là bản SRS được chuẩn hóa từ nghiệp vụ Module 08 và các quyết định đã thống nhất. Những điểm chưa được chốt liên module được đánh dấu `PENDING CONFIRMATION`; không được coi là quyết định cuối cùng chỉ vì xuất hiện trong ví dụ, test case hoặc sơ đồ.

---

## 1. Mục đích

Module 08 quản lý đơn ứng tuyển (`Application`) của sinh viên đối với một tin tuyển dụng (`Job`). Module chịu trách nhiệm về vòng đời trạng thái đơn ứng tuyển, lịch sử thay đổi trạng thái, kiểm tra điều kiện ứng tuyển, quyền truy cập hồ sơ ứng viên và lưu giữ bản CV đã nộp tại thời điểm ứng tuyển.

Module 08 là **Single Source of Truth (SSOT)** cho trạng thái và lịch sử `Application`. Module 09 — Recruitment Pipeline — sử dụng public contract của Module 08, không tự cập nhật bảng `applications` hoặc ghi trực tiếp lịch sử trạng thái.

## 2. Phạm vi

### 2.1. Trong phạm vi MVP (P0)

- Sinh viên nộp đơn ứng tuyển vào Job đủ điều kiện.
- Ngăn sinh viên nộp trùng một Job.
- Sinh viên xem danh sách và chi tiết đơn của chính mình.
- Sinh viên rút đơn theo điều kiện đã chốt.
- Employer/Recruiter xem danh sách và chi tiết ứng viên thuộc Job của Company mình.
- Employer/Recruiter cập nhật trạng thái Application theo transition được cho phép.
- Ghi và truy vấn lịch sử trạng thái theo thứ tự thời gian.
- Lưu bản CV snapshot bất biến về mặt nghiệp vụ tại thời điểm Apply.
- Cung cấp public contract và domain events cho các module liên quan.
- Phân quyền backend theo role, ownership và relationship.
- Phát sinh audit event để Module 15 ghi vào Activity Log tập trung.

### 2.2. Ngoài phạm vi

- Tự động xếp hạng hoặc tự động tuyển/loại ứng viên bằng AI/ML.
- Semantic matching, recommendation, skill-gap analysis hoặc RAG.
- Thực hiện toàn bộ pipeline tuyển dụng riêng trong Module 08; Module 09 quản lý trải nghiệm pipeline ở mức nghiệp vụ bằng public contract.
- Quản lý lịch phỏng vấn chi tiết; thuộc Module 10. Module 08 chỉ phát sự kiện khi trạng thái chuyển sang `INTERVIEW`.
- Gửi email bên ngoài như một dependency bắt buộc của Apply.
- Chat, video interview, thanh toán, HRM hoặc tích hợp SIS/SSO bên ngoài.
- Cho phép người dùng tải hoặc thay thế file snapshot đã nộp.

## 3. Từ vựng và định nghĩa

| Thuật ngữ | Định nghĩa |
|---|---|
| Application | Đơn ứng tuyển của một Student vào một Job cụ thể. |
| Applicant | Student có Application cho Job. |
| CV nguồn | CV do Student quản lý trước khi nộp đơn. |
| CV snapshot | Bản sao file CV được lưu tại thời điểm Apply; độc lập với vòng đời của CV nguồn. |
| Status history | Bản ghi append-only mô tả mỗi lần Application thay đổi trạng thái. |
| Ownership | Quan hệ sở hữu tài nguyên: Student sở hữu Application của mình; Company quản lý các Application thuộc Job của Company. |
| Public contract | API/service/event được module khác sử dụng mà không truy cập repository hoặc bảng riêng của Module 08. |
| Optimistic concurrency | Cơ chế dùng `version` để phát hiện hai yêu cầu cập nhật đồng thời. |
| Transactional Outbox | Cơ chế ghi sự kiện cần phát vào bảng outbox trong cùng transaction với dữ liệu nghiệp vụ. |

## 4. Actor và quyền truy cập

| Actor | Quyền trong Module 08 | Giới hạn |
|---|---|---|
| Student | Apply; xem Application của mình; withdraw khi đủ điều kiện; xem status history của mình. | Không được xem Application của Student khác hoặc cập nhật trạng thái tuyển dụng. |
| Employer/Recruiter | Xem applicant list/detail của Job thuộc Company mình; cập nhật trạng thái theo quyền và transition hợp lệ; tải CV snapshot theo quyền. | Không truy cập Application của Company khác. Không được bỏ qua lifecycle. |
| Career Center | Theo dõi Application/history trong phạm vi permission được cấp. | Không mặc định có quyền tải CV snapshot; cần permission cụ thể và chính sách dữ liệu cá nhân. |
| System Admin | Quản trị kỹ thuật theo RBAC; hỗ trợ vận hành và audit theo quyền. | Không mặc định có quyền nghiệp vụ xem/tải mọi CV. |
| Module 09 | Đọc và yêu cầu thay đổi trạng thái thông qua public contract nếu được cấp quyền tích hợp. | Không truy cập trực tiếp bảng/repository riêng của Module 08. |
| Module 10 | Nhận event khi Application chuyển sang `INTERVIEW`. | Module 10 sở hữu dữ liệu Interview, không sở hữu trạng thái Application. |
| Module 12 | Nhận domain event để tạo in-app notification theo policy. | Không tự thay đổi Application. |
| Module 15 | Nhận audit event để ghi Activity Log tập trung. | Module 08 không ghi trực tiếp vào bảng Activity Log của Module 15. |

> Authorization luôn được kiểm tra ở backend. Việc ẩn nút trên frontend không được xem là biện pháp phân quyền.

## 5. Ranh giới module và phụ thuộc

| Module | Trách nhiệm liên quan | Cách Module 08 tích hợp |
|---|---|---|
| Module 01 — Authentication & RBAC | Danh tính, account, role, permission | Lấy actor đã xác thực và kiểm tra permission theo cơ chế dùng chung. |
| Module 02 — Student Profile & CV | Student profile và CV nguồn | Kiểm tra CV thuộc Student và khả dụng; không dùng file nguồn để thay thế snapshot sau Apply. |
| Module 04 — Company Registration & Verification | Trạng thái xét duyệt Company | Gọi Company Eligibility Contract; Company phải ở trạng thái `APPROVED`. |
| Module 06 — Job Management | Job lifecycle và deadline | Gọi Job Contract để xác minh Job tồn tại, được publish và đủ điều kiện nhận Application. |
| Module 07 — Job Discovery | Quy tắc hiển thị Job | Dùng cùng quy tắc deadline/eligibility với Module 06 và Module 08. |
| Module 09 — Recruitment Pipeline | Trải nghiệm quản lý pipeline | Dùng public contract của Module 08; không ghi trực tiếp Application/status history. |
| Module 10 — Interview | Lịch và kết quả phỏng vấn | Nhận event `ApplicationStatusChanged` khi trạng thái chuyển sang `INTERVIEW`. |
| Module 12 — Notification | In-app notification | Tiêu thụ domain event một cách idempotent. |
| Module 15 — Audit Log | Activity Log toàn hệ thống | Nhận audit event từ Module 08. |

**Nguyên tắc Modular Monolith:** module khác không truy cập trực tiếp private repository hoặc bảng của Module 08. Việc tích hợp thực hiện qua application service/public contract và domain event đã công bố.

## 6. Business flow

### 6.1. Apply

1. Student đã đăng nhập và tài khoản/hồ sơ đủ điều kiện.
2. Student mở Job và chọn CV nguồn.
3. Backend xác minh Student, Job, Company, deadline, CV ownership/availability và duplicate Application.
4. Backend tạo `application_id` và sao chép file CV nguồn sang object storage theo key riêng của snapshot.
5. Backend xác minh file đã lưu, tính SHA-256 checksum và ghi metadata snapshot.
6. Trong transaction database, tạo Application trạng thái `APPLIED` và history ban đầu.
7. Sau khi commit, phát domain event/audit event theo cơ chế sự kiện được triển khai.
8. Nếu bước database thất bại sau khi object đã được ghi, hệ thống phải lên lịch/khởi tạo cleanup; không được giả định thao tác xóa object luôn thành công.

```mermaid
sequenceDiagram
    autonumber
    actor Student
    participant API as Module 08 API
    participant Job as Module 06 Job Contract
    participant Company as Module 04 Company Contract
    participant CV as Module 02 CV Contract
    participant Storage as MinIO / S3
    participant DB as PostgreSQL
    participant Events as Domain Events / Outbox

    Student->>API: POST /applications (jobId, cvId)
    API->>Job: Validate published job + deadline
    API->>Company: Check company eligibility
    API->>CV: Validate CV ownership + availability
    API->>DB: Check duplicate (jobId, studentId)
    API->>Storage: Copy CV to application snapshot key
    Storage-->>API: Object stored
    API->>API: Verify checksum / metadata
    API->>DB: Transaction: Application + snapshot metadata + initial history
    DB-->>API: Commit
    API->>Events: Publish / persist event after commit
    API-->>Student: 201 Created
```

### 6.2. Withdraw

1. Student yêu cầu withdraw Application của chính mình.
2. Backend xác minh ownership và trạng thái hiện tại.
3. Chỉ cho phép withdraw nếu trạng thái là `APPLIED`, `REVIEWING` hoặc `SHORTLISTED`.
4. Cập nhật trạng thái sang `WITHDRAWN`, ghi `withdrawn_at`, tăng `version` và thêm history trong cùng transaction.
5. Phát event sau khi transaction commit.

### 6.3. Employer cập nhật trạng thái

1. Employer/Recruiter gửi trạng thái đích và `expectedVersion`.
2. Backend xác minh quyền với Company/Job/Application.
3. Backend tải trạng thái hiện tại và xác minh transition theo ma trận đã duyệt.
4. Thực hiện conditional update theo `id + status/version` và insert history trong cùng transaction.
5. Nếu cập nhật không còn khớp vì một request đồng thời đã thắng, trả `409 Conflict`; không tạo history giả.

## 7. Trạng thái Application

### 7.1. Danh sách trạng thái

| Trạng thái | Ý nghĩa | Nhóm |
|---|---|---|
| `APPLIED` | Đơn vừa được nộp | Active |
| `REVIEWING` | Nhà tuyển dụng đang xem xét | Active |
| `SHORTLISTED` | Ứng viên được chọn vào danh sách ngắn | Active |
| `INTERVIEW` | Ứng viên đang ở giai đoạn phỏng vấn | Active |
| `OFFER` | Đã đến giai đoạn đề nghị tuyển dụng | Active |
| `HIRED` | Ứng viên được tuyển | Terminal |
| `REJECTED` | Đơn bị từ chối | Terminal |
| `WITHDRAWN` | Student đã rút đơn hợp lệ | Terminal |

### 7.2. Transition đã thống nhất

- Luồng chính: `APPLIED → REVIEWING → SHORTLISTED → INTERVIEW → OFFER → HIRED`.
- `REJECTED` và `WITHDRAWN` là trạng thái kết thúc.
- Student chỉ được withdraw ở `APPLIED`, `REVIEWING`, `SHORTLISTED`; không withdraw từ `INTERVIEW` trở đi.
- Mọi thay đổi trạng thái phải có status history.
- Module 08 là nơi duy nhất quyết định và ghi nhận trạng thái Application.

### 7.3. Transition cần xác nhận trước khi baseline

Các transition sau **không được tự xem là đã chốt** nếu chưa được chủ dự án xác nhận:

| Transition | Trạng thái quyết định | Ghi chú |
|---|---|---|
| `APPLIED → REJECTED` | `PENDING CONFIRMATION` | Cần xác nhận có cho phép từ chối ngay sau khi nộp hay phải qua `REVIEWING`. |
| `REVIEWING → REJECTED` | `PENDING CONFIRMATION` | Đề xuất nghiệp vụ hợp lý nhưng cần chốt trong transition matrix. |
| `SHORTLISTED → REJECTED` | `PENDING CONFIRMATION` | Cần chốt theo pipeline thực tế. |
| `INTERVIEW → REJECTED` | `PENDING CONFIRMATION` | Cần thống nhất với Module 10 về kết quả phỏng vấn. |
| `OFFER → REJECTED` | `PENDING CONFIRMATION` | Cần phân biệt từ chối ứng viên trước khi gửi offer với ứng viên từ chối offer; không gộp hai ý nghĩa nếu cần theo dõi riêng. |
| Bỏ qua trạng thái trung gian | `NOT ALLOWED BY DEFAULT` | Chỉ cho phép nếu transition matrix được phê duyệt rõ ràng. |

> Không phát triển các transition đang pending như hành vi đã xác nhận. Trước khi implementation, chuyển từng dòng trong bảng trên thành `CONFIRMED` hoặc loại khỏi ma trận.

### 7.4. Mermaid state diagram — luồng đã xác nhận

```mermaid
stateDiagram-v2
    [*] --> APPLIED
    APPLIED --> REVIEWING
    REVIEWING --> SHORTLISTED
    SHORTLISTED --> INTERVIEW
    INTERVIEW --> OFFER
    OFFER --> HIRED

    APPLIED --> WITHDRAWN: Student withdraw
    REVIEWING --> WITHDRAWN: Student withdraw
    SHORTLISTED --> WITHDRAWN: Student withdraw

    HIRED --> [*]
    WITHDRAWN --> [*]
```

Sơ đồ trên chỉ thể hiện các transition đã thống nhất. Nhánh `REJECTED` sẽ được thêm sau khi transition matrix được chốt.

## 8. Functional requirements

### FR-APP-01 — Submit Application

| Thuộc tính | Đặc tả |
|---|---|
| Priority | P0 |
| Actor | Student |
| Preconditions | Student đã xác thực; tài khoản Student được phép hoạt động; Job và Company đáp ứng eligibility; CV thuộc Student và khả dụng. |
| Trigger | Student xác nhận Apply cho một Job. |
| Main flow | Backend kiểm tra điều kiện; chặn duplicate; tạo CV snapshot; tạo Application ở `APPLIED`; tạo history ban đầu; phát event sau commit. |
| Postconditions | Có đúng một Application cho cặp `(job_id, student_id)`; snapshot gắn với Application; history ban đầu tồn tại. |
| Acceptance criteria | Apply hợp lệ trả Application mới; Apply trùng bị từ chối; không có Application thiếu snapshot nếu snapshot là điều kiện bắt buộc của MVP; lỗi không để lại object mồ côi không được theo dõi. |

**Validation rules:**

- `Job.status` phải là `PUBLISHED` tại thời điểm backend xác minh.
- Company phải `APPROVED` theo Module 04 contract; Company `PENDING`, `REJECTED` hoặc `SUSPENDED` không được nhận Application.
- Deadline phải được kiểm tra ở thời điểm Apply, không phụ thuộc việc scheduler đã kịp đóng Job hay chưa.
- Module 07 đã dùng helper ngày UTC+7 `job-date.util.ts` để thống nhất ngày VN; Module 08 khi triển khai phải tự áp dụng quy tắc tương đương và không chỉ dựa vào kết quả hiển thị của Module 07 (`TC-JDISC-18`).
- Quy ước `deadline` đã chốt thống nhất cho Module 06/07/08 (kiểu `DATE NULL`):
  - Tin có `deadline` hết hạn **sau cuối ngày `deadline` (`23:59:59`)** theo múi giờ **`Asia/Ho_Chi_Minh` (UTC+7)** (`còn hạn`: `deadline >= today_vn`, `hết hạn`: `deadline < today_vn`).
  - Lưu ý kỹ thuật: container PostgreSQL thường chạy UTC nên **không dùng `CURRENT_DATE` trực tiếp** — dùng `(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date` hoặc truyền ngày hiện tại theo múi giờ `Asia/Ho_Chi_Minh` từ Backend.
- Nếu `deadline IS NULL`, tin tuyển dụng vẫn hợp lệ để nhận Application khi `Job.status = 'PUBLISHED'` và Company đủ điều kiện (`APPROVED`).
- CV được chọn phải thuộc Student đang đăng nhập, tồn tại và đọc được.
- Không cho phép tạo Application thứ hai cho cùng `(job_id, student_id)`, kể cả khi request đồng thời.
- `student_id` được suy ra từ authenticated principal; không tin `studentId` do client gửi.

### FR-APP-02 — Withdraw Application

| Thuộc tính | Đặc tả |
|---|---|
| Priority | P0 |
| Actor | Student |
| Preconditions | Application tồn tại và thuộc Student đang đăng nhập. |
| Main flow | Xác minh trạng thái; conditional update sang `WITHDRAWN`; set `withdrawn_at`; tăng `version`; insert history cùng transaction; phát event sau commit. |
| Acceptance criteria | Chỉ các trạng thái `APPLIED`, `REVIEWING`, `SHORTLISTED` được withdraw; request đồng thời hoặc trạng thái không còn hợp lệ trả conflict; không có status update nếu history insert thất bại. |

### FR-APP-03 — View Applicants and Application Detail

| Thuộc tính | Đặc tả |
|---|---|
| Priority | P0 |
| Actor | Employer/Recruiter |
| Preconditions | Actor đã xác thực và có quyền trên Company/Job tương ứng. |
| Main flow | Lấy danh sách Application theo Job; lọc/sắp xếp/phân trang; xem chi tiết và metadata snapshot nếu có quyền. |
| Acceptance criteria | Chỉ dữ liệu thuộc Company của actor được trả về; phân trang có giới hạn; backend xác minh ownership cho cả list và detail. |

### FR-APP-04 — Update Application Status

| Thuộc tính | Đặc tả |
|---|---|
| Priority | P0 |
| Actor | Employer/Recruiter hoặc service/module được cấp quyền qua public contract |
| Preconditions | Application tồn tại; actor có quyền; transition đã được xác nhận; `expectedVersion` hợp lệ. |
| Main flow | Xác minh ownership/permission; kiểm tra transition; conditional update theo version/trạng thái; insert status history trong cùng transaction; phát event sau commit. |
| Acceptance criteria | Status update và history atomic; concurrent update chỉ có một request thắng; stale version trả `409 Conflict`; không tin `oldStatus` do client gửi. |

### FR-APP-05 — View Application Status History

| Thuộc tính | Đặc tả |
|---|---|
| Priority | P0 |
| Actor | Student, Employer/Recruiter, Career Center theo quyền |
| Main flow | Trả history theo thứ tự thời gian tăng dần (`changed_at ASC`) hoặc theo cursor tương đương, có thứ tự ổn định khi trùng timestamp. |
| Acceptance criteria | Bản ghi đầu tiên có `old_status = NULL`, `new_status = APPLIED`; mỗi transition được ghi đúng actor, thời gian, trạng thái trước/sau; history không được sửa/xóa qua API thông thường. |

### FR-APP-06 — Preserve CV Snapshot

| Thuộc tính | Đặc tả |
|---|---|
| Priority | P0 |
| Actor | System; Student/Employer sử dụng theo quyền |
| Main flow | Sao chép file CV nguồn vào object key riêng của Application; lưu metadata và SHA-256; cung cấp tải xuống có kiểm soát quyền. |
| Acceptance criteria | Thay đổi hoặc xóa CV nguồn không làm thay đổi/xóa snapshot; snapshot không được ghi đè qua API thông thường; checksum có thể dùng để kiểm tra tính toàn vẹn. |

## 9. Business rules

| ID | Quy tắc |
|---|---|
| BR-APP-01 | Một Student chỉ có tối đa một Application cho một Job. Enforce bằng unique constraint ở database. |
| BR-APP-02 | Eligibility của Job và deadline được kiểm tra ở backend tại thời điểm Apply theo policy dùng chung của Module 06/07/08. |
| BR-APP-03 | Company phải có trạng thái `APPROVED` theo Module 04 contract. |
| BR-APP-04 | Job phải ở trạng thái `PUBLISHED` theo Module 06 contract. |
| BR-APP-05 | CV nguồn phải thuộc Student đang Apply. |
| BR-APP-06 | Application khởi tạo với trạng thái `APPLIED`. |
| BR-APP-07 | History ban đầu ghi `old_status = NULL`, `new_status = APPLIED`. |
| BR-APP-08 | Mọi thay đổi status và status history phải nằm trong cùng transaction database. |
| BR-APP-09 | Student chỉ withdraw từ `APPLIED`, `REVIEWING`, `SHORTLISTED`. |
| BR-APP-10 | `WITHDRAWN`, `REJECTED`, `HIRED` là trạng thái kết thúc theo baseline; các transition khác phải được định nghĩa tường minh. |
| BR-APP-11 | Chỉ Module 08 được phép ghi current status và status history của Application. |
| BR-APP-12 | Employer chỉ truy cập Application thuộc Job/Company mà actor có quyền quản lý. |
| BR-APP-13 | Student chỉ xem và withdraw Application của chính mình. |
| BR-APP-14 | CV snapshot độc lập với vòng đời CV nguồn. |
| BR-APP-15 | Snapshot metadata lưu object key, tên file gốc, MIME type, kích thước, checksum và thời điểm tạo. |
| BR-APP-16 | Không trả object storage key nội bộ trực tiếp cho client nếu không cần thiết; tải xuống phải qua backend authorization và URL có thời hạn. |
| BR-APP-17 | `version` tăng khi current status được cập nhật thành công. |
| BR-APP-18 | Các event phát ra sau commit; consumer phải xử lý idempotent. Nếu không dùng Outbox, phải tài liệu hóa cách khôi phục event bị mất. |
| BR-APP-19 | Application/status history không bị hard-delete theo luồng nghiệp vụ thông thường; retention/archival phải tuân theo chính sách dữ liệu toàn hệ thống. |
| BR-APP-20 | Application không được dùng AI để tự quyết định tuyển hoặc loại ứng viên. |

## 10. Data model

> Đây là logical schema đề xuất cho Module 08. Tên cột, enum, relation và index phải được đối chiếu với `schema.prisma` thực tế trước khi migration; tài liệu này không tự động thay thế Database Architecture Specification.

### 10.1. `applications`

| Cột | Kiểu gợi ý | Null | Ràng buộc / ý nghĩa |
|---|---|---:|---|
| `id` | UUID | No | Primary key; có thể pre-generate trước khi ghi object snapshot. |
| `job_id` | UUID | No | FK tới `jobs.id` (`UUID`, đã có trong `schema.prisma` từ `TASK-S3-04`) do Module 06 sở hữu (`ON DELETE RESTRICT`). |
| `student_id` | UUID | No | FK tới Student. |
| `cv_id` | UUID | Yes | Reference CV nguồn đã chọn; không phải nguồn file tải xuống sau Apply. `ON DELETE SET NULL` phù hợp nếu schema cho phép. |
| `status` | `application_status` | No | Default `APPLIED`. |
| `version` | Integer | No | Default `1`; dùng optimistic concurrency. |
| `applied_at` | `TIMESTAMPTZ` | No | Thời điểm Apply. |
| `withdrawn_at` | `TIMESTAMPTZ` | Yes | Chỉ có giá trị khi status là `WITHDRAWN`. |
| `created_at` | `TIMESTAMPTZ` | No | Thời điểm tạo. |
| `updated_at` | `TIMESTAMPTZ` | No | Thời điểm cập nhật. |

**Constraints:**

- `UNIQUE(job_id, student_id)`.
- `CHECK (version >= 1)`.
- `CHECK ((status = 'WITHDRAWN' AND withdrawn_at IS NOT NULL) OR (status <> 'WITHDRAWN' AND withdrawn_at IS NULL))`, nếu quy tắc lưu `withdrawn_at` được thống nhất như vậy.
- Tránh tạo thêm một unique index trùng với unique constraint `(job_id, student_id)`; PostgreSQL đã tạo index cho unique constraint.

### 10.2. `application_cv_snapshots`

| Cột | Kiểu gợi ý | Null | Ràng buộc / ý nghĩa |
|---|---|---:|---|
| `id` | UUID | No | Primary key. |
| `application_id` | UUID | No | Một snapshot cho mỗi Application; unique FK. |
| `original_cv_id` | UUID | Yes | Reference lịch sử tùy chọn; không nên dùng FK restrictive khiến xóa CV nguồn bị chặn. |
| `storage_key` | `VARCHAR/TEXT` | No | Object key riêng của snapshot; không trả trực tiếp cho client. |
| `original_filename` | `VARCHAR(255)` | No | Tên file an toàn để hiển thị/tải xuống. |
| `mime_type` | `VARCHAR(100)` | No | MIME type được xác minh từ nội dung, không chỉ tin header client. |
| `file_size` | `BIGINT` | No | Phải lớn hơn 0 và không vượt giới hạn file được cấu hình. |
| `checksum_sha256` | `CHAR(64)` | No | SHA-256 của file snapshot. |
| `created_at` | `TIMESTAMPTZ` | No | Thời điểm tạo snapshot. |

**Constraints and storage rules:**

- `UNIQUE(application_id)` — không tạo thêm unique index trùng lặp.
- `UNIQUE(storage_key)` để tránh hai snapshot dùng chung object key.
- Xác minh checksum sau khi ghi/copy object.
- Snapshot không được cập nhật/ghi đè qua API nghiệp vụ thông thường.
- Việc xóa object phải theo retention policy, không theo thao tác xóa CV nguồn.
- `ON DELETE CASCADE` từ Application tới snapshot chỉ được dùng nếu policy cho phép xóa vật lý Application; mặc định nên hạn chế hard-delete dữ liệu tuyển dụng đã phát sinh.

### 10.3. `application_status_histories`

| Cột | Kiểu gợi ý | Null | Ràng buộc / ý nghĩa |
|---|---|---:|---|
| `id` | UUID | No | Primary key. |
| `application_id` | UUID | No | FK tới Application. |
| `old_status` | `application_status` | Yes | NULL chỉ cho bản ghi đầu tiên. |
| `new_status` | `application_status` | No | Trạng thái sau transition. |
| `changed_by` | UUID | No | Actor thực hiện; với tác vụ hệ thống cần quy ước system actor rõ ràng. |
| `note` | `TEXT` | Yes | Ghi chú tùy chọn, có giới hạn và kiểm soát dữ liệu nhạy cảm. |
| `changed_at` | `TIMESTAMPTZ` | No | Thời điểm thay đổi. |

**History invariants:**

- Insert-only qua service nghiệp vụ; không có endpoint cập nhật/xóa history.
- Bản ghi đầu tiên có `old_status = NULL`, `new_status = APPLIED`.
- Mỗi transition thành công có đúng một bản ghi history tương ứng.
- History insert lỗi thì status update phải rollback.
- `ON DELETE RESTRICT` hoặc cơ chế retention/archival phù hợp để tránh mất lịch sử.
- Có thể bổ sung DB role/permission để hạn chế `UPDATE`/`DELETE` history ngoài migration/admin operation được kiểm soát.

### 10.4. Index đề xuất

| Bảng | Index | Mục đích |
|---|---|---|
| `applications` | Unique `(job_id, student_id)` | Ngăn Apply trùng. |
| `applications` | `(student_id, applied_at DESC)` | Danh sách Application của Student. |
| `applications` | `(job_id, status, applied_at DESC)` | Applicant list và pipeline theo Job. |
| `applications` | `(student_id, status)` | Bộ lọc trạng thái của Student. |
| `application_cv_snapshots` | Unique `(application_id)` | Tìm snapshot duy nhất cho Application. |
| `application_cv_snapshots` | Unique `(storage_key)` | Ngăn trùng object key. |
| `application_status_histories` | `(application_id, changed_at ASC, id ASC)` | Lấy timeline ổn định. |

Không thêm index chỉ vì đã liệt kê trong tài liệu nếu unique constraint đã tạo index tương đương. Index cuối cùng cần được đối chiếu với truy vấn Prisma và đo hiệu năng.

## 11. API contract

> Endpoint dưới đây là baseline đề xuất. Tên DTO, response envelope, pagination convention và error schema phải thống nhất với API convention toàn hệ thống trước khi implementation.

### 11.1. Endpoint list

| Method | Endpoint | Actor | Mục đích |
|---|---|---|---|
| `POST` | `/api/v1/applications` | Student | Tạo Application. |
| `GET` | `/api/v1/applications/mine` | Student | Danh sách Application của chính mình. |
| `GET` | `/api/v1/applications/:id` | Student/Employer/Career Center theo quyền | Chi tiết Application. |
| `POST` | `/api/v1/applications/:id/withdraw` | Student | Withdraw Application. |
| `GET` | `/api/v1/jobs/:jobId/applications` | Employer/Recruiter | Applicant list theo Job. |
| `PATCH` | `/api/v1/applications/:id/status` | Employer/Recruiter hoặc public contract caller | Cập nhật status hợp lệ. |
| `GET` | `/api/v1/applications/:id/history` | Actor có quyền | Status history. |
| `GET` | `/api/v1/applications/:id/cv-download` | Actor có permission | Lấy URL tải CV snapshot có thời hạn. |

`GET /jobs/:jobId/applications` nằm dưới URL resource `jobs` nhưng nghiệp vụ applicant list thuộc Module 08. Cần ghi rõ route ownership trong API catalog và đảm bảo controller gọi Module 08 service/public contract, không làm Module 06 sở hữu Application.

### 11.2. Request payload đề xuất

**POST `/api/v1/applications`**

```json
{
  "jobId": "uuid",
  "cvId": "uuid"
}
```

- Không nhận `studentId` từ client; lấy từ authenticated principal.
- Không nhận `status`, `appliedAt`, `version` hoặc `snapshot storageKey` từ client.

**PATCH `/api/v1/applications/:id/status`**

```json
{
  "status": "REVIEWING",
  "expectedVersion": 1,
  "note": "Optional note"
}
```

- `expectedVersion` là version client đã đọc.
- `oldStatus` không được lấy từ payload làm nguồn sự thật.
- Backend tự đọc current status và kiểm tra transition.

### 11.3. Response mẫu — tạo Application

```json
{
  "data": {
    "id": "uuid",
    "jobId": "uuid",
    "studentId": "uuid",
    "status": "APPLIED",
    "version": 1,
    "appliedAt": "2026-10-10T06:00:00.000Z",
    "cvSnapshot": {
      "filename": "cv.pdf",
      "mimeType": "application/pdf",
      "sizeBytes": 123456,
      "checksumSha256": "<64-hex-characters>"
    }
  }
}
```

Giá trị trên chỉ minh họa cấu trúc; không phải dữ liệu thực tế. Không trả `storage_key` nội bộ trong response.

### 11.4. Pagination/filter

- Applicant list phải hỗ trợ pagination; không trả toàn bộ danh sách không giới hạn.
- API cần chốt tên query parameters thống nhất, ví dụ `page`, `pageSize`, `status`, `sort`.
- Phải có `pageSize` tối đa được cấu hình.
- Mặc định sort theo `applied_at DESC`, có tie-breaker ổn định như `id DESC`.
- Chỉ hỗ trợ filter/sort được xác định rõ trong API contract; không cho client truyền tên cột SQL tùy ý.

### 11.5. HTTP status và error codes

| HTTP | Khi sử dụng |
|---|---|
| `200 OK` | Đọc dữ liệu hoặc cập nhật thành công khi API convention dùng 200. |
| `201 Created` | Apply thành công. |
| `400 Bad Request` | Payload/query không hợp lệ hoặc validation lỗi. |
| `401 Unauthorized` | Chưa xác thực hoặc credential/session không hợp lệ. |
| `403 Forbidden` | Đã xác thực nhưng không có quyền thực hiện hành động. |
| `404 Not Found` | Resource không tồn tại; có thể dùng để ẩn sự tồn tại resource theo anti-enumeration policy. |
| `409 Conflict` | Duplicate Application, stale version/concurrent update, hoặc business-state conflict theo API convention đã chốt. |
| `413 Payload Too Large` | File vượt giới hạn kích thước nếu API upload/copy path có thể trả mã này. |
| `415 Unsupported Media Type` | File type không được chấp nhận. |
| `500 Internal Server Error` | Lỗi không dự kiến; không lộ stack trace/secret. |

Cần thống nhất một mã cho mỗi tình huống trong test cases. Đặc biệt không để cùng một tình huống vừa mô tả `400` vừa mô tả `409`, hoặc vừa `403` vừa `404`, nếu không có policy phân biệt rõ.

**Error envelope đề xuất:**

```json
{
  "error": {
    "code": "APPLICATION_ALREADY_EXISTS",
    "message": "Student has already applied to this job.",
    "requestId": "correlation-id"
  }
}
```

Thông báo cho client không được làm lộ dữ liệu của Company/Student khác.

## 12. CV snapshot và xử lý lỗi object storage

### 12.1. Quy ước object key

```text
applications/{applicationId}/snapshot/{snapshotId}.pdf
```

- Object key do backend tạo, không lấy trực tiếp từ filename client.
- Kiểm tra phần mở rộng, MIME type thực tế, kích thước và nội dung file theo policy upload chung.
- Không cho phép file thực thi hoặc loại file không được phép.
- Filename gốc chỉ dùng để hiển thị/tải xuống an toàn; phải loại bỏ path traversal và ký tự nguy hiểm.

### 12.2. Saga/compensation tối thiểu

Database transaction và object storage không phải một distributed transaction. Quy trình phải xử lý các trạng thái lỗi sau:

1. **Object write/copy thất bại:** không tạo Application; trả lỗi phù hợp.
2. **Object thành công, DB transaction thất bại:** thử xóa object; nếu cleanup thất bại, ghi nhận tác vụ cleanup có thể retry và phát cảnh báo/monitoring.
3. **DB commit thành công, event publish thất bại:** dùng Transactional Outbox nếu nằm trong phạm vi MVP; nếu chưa dùng, phải có cơ chế reconciliation/retry được mô tả rõ.
4. **Checksum mismatch:** không hoàn tất Apply; không cung cấp snapshot tải xuống như file hợp lệ; ghi nhận lỗi và xử lý object theo quy trình cleanup.

Không khẳng định cleanup thành công chỉ vì đã gọi hàm `removeObject`. Cần kiểm tra kết quả hoặc ghi nhận lỗi có thể retry.

### 12.3. Tính bất biến và retention

- Snapshot là bản sao độc lập của CV nguồn.
- API thông thường không cho sửa nội dung hoặc metadata định danh của snapshot.
- Quyền object storage chỉ cấp thao tác cần thiết cho service; không public bucket.
- Presigned URL có thời hạn ngắn; thời hạn chính xác phải thống nhất với security policy toàn hệ thống. `15 phút` chỉ là giá trị đề xuất nếu chưa có baseline chung.
- Retention/deletion phải tuân theo policy dữ liệu cá nhân và lưu trữ tuyển dụng của dự án; không tự ý xóa snapshot khi Student xóa CV nguồn.

## 13. Security và privacy

| ID | Yêu cầu |
|---|---|
| SEC-APP-01 | Tất cả endpoint yêu cầu xác thực phù hợp; kiểm tra quyền ở backend. |
| SEC-APP-02 | Kiểm tra ownership theo Student → Application và Company → Job → Application. |
| SEC-APP-03 | Không cho Employer của Company A xem Application/CV snapshot thuộc Company B. |
| SEC-APP-04 | Không cho Student xem Application hoặc history của Student khác. |
| SEC-APP-05 | Không mặc định cấp quyền tải CV cho Career Center/System Admin; cần permission rõ ràng, ví dụ `application.cv_snapshot.read.all`. |
| SEC-APP-06 | CV snapshot không public; tải xuống phải xác minh quyền ở thời điểm yêu cầu URL. |
| SEC-APP-07 | Không tin `studentId`, `companyId`, `oldStatus`, `storageKey` hoặc metadata bảo mật do client gửi. |
| SEC-APP-08 | Chống IDOR bằng cách kiểm tra quyền trên từng resource, không chỉ xác thực login. |
| SEC-APP-09 | Log không ghi password, token, presigned URL đầy đủ hoặc nội dung CV. |
| SEC-APP-10 | Ghi nhận audit event cho Apply, Withdraw, status update, CV download theo policy tập trung. |
| SEC-APP-11 | Status history không có chức năng sửa/xóa cho actor nghiệp vụ. |
| SEC-APP-12 | Lỗi API không tiết lộ thông tin nhạy cảm, internal storage path hoặc stack trace. |

### 13.1. Permission keys đề xuất

| Permission | Mục đích |
|---|---|
| `application.create.own` | Student tạo Application cho chính mình. |
| `application.read.own` | Student đọc Application của mình. |
| `application.withdraw.own` | Student withdraw Application của mình khi đủ điều kiện. |
| `application.read.company` | Employer/Recruiter đọc Application thuộc Company được cấp quyền. |
| `application.status.update.company` | Employer/Recruiter cập nhật status thuộc Company được cấp quyền. |
| `application.history.read.own` | Student đọc history của mình. |
| `application.history.read.company` | Employer/Recruiter đọc history thuộc Company được cấp quyền. |
| `application.history.read.all` | Career Center đọc history toàn phạm vi nếu được cấp. |
| `application.cv_snapshot.read.company` | Tải snapshot của ứng viên thuộc Company được cấp quyền. |
| `application.cv_snapshot.read.all` | Quyền đặc biệt để tải snapshot trên phạm vi toàn hệ thống nếu policy cho phép. |

Các key trên là đề xuất naming; phải đối chiếu permission catalog của Module 01 trước khi chốt.

## 14. Domain events và tích hợp

### 14.1. Event catalog

| Event | Khi phát | Consumer dự kiến |
|---|---|---|
| `ApplicationCreated` | Application và initial history đã commit. | Module 12 Notification; Module 15 Audit; các consumer được duyệt. |
| `ApplicationStatusChanged` | Một status transition đã commit. | Module 09, Module 10 khi status thành `INTERVIEW`, Module 12, Module 15. |
| `ApplicationWithdrawn` | Application chuyển sang `WITHDRAWN` thành công. | Module 12, Module 15 và consumer cần thiết. |

### 14.2. Envelope đề xuất

```json
{
  "eventId": "uuid",
  "eventType": "ApplicationStatusChanged",
  "schemaVersion": 1,
  "occurredAt": "2026-10-10T06:00:00.000Z",
  "applicationId": "uuid",
  "jobId": "uuid",
  "studentId": "uuid",
  "previousStatus": "APPLIED",
  "currentStatus": "REVIEWING",
  "version": 2,
  "actorId": "uuid"
}
```

Payload thực tế cần tuân theo data-minimization; không gửi CV content hoặc thông tin cá nhân không cần thiết.

### 14.3. Reliability và idempotency

- Ưu tiên Transactional Outbox để không mất event khi process dừng sau DB commit nhưng trước publish.
- Nếu outbox không được triển khai trong MVP, phải ghi rõ limitation và cách retry/reconcile.
- Mỗi event có `eventId` duy nhất; consumer lưu dấu xử lý hoặc dùng cơ chế idempotent tương đương.
- `ApplicationWithdrawn` có thể là event chuyên biệt đồng thời với `ApplicationStatusChanged` khi transition là `WITHDRAWN`; consumer phải deduplicate hoặc phân định rõ mục đích hai event để tránh gửi notification hai lần.
- Consumer không được giả định event chỉ đến một lần hoặc luôn đúng thứ tự nếu chưa có bảo đảm kỹ thuật.

## 15. Non-functional requirements

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-APP-01 | Integrity | Duplicate prevention phải được bảo đảm bởi database constraint, không chỉ frontend check. |
| NFR-APP-02 | Consistency | Status update và history là atomic. |
| NFR-APP-03 | Concurrency | Concurrent status update được bảo vệ bằng optimistic concurrency/conditional update. |
| NFR-APP-04 | Security | Backend authorization và ownership check áp dụng cho mọi API đọc/sửa/tải CV. |
| NFR-APP-05 | Traceability | Apply, Withdraw, status transition và hành động nhạy cảm có thể truy vết. |
| NFR-APP-06 | File integrity | Snapshot có checksum SHA-256 và metadata đã xác minh. |
| NFR-APP-07 | Reliability | Lỗi cleanup/event có cơ chế ghi nhận, retry hoặc reconciliation. |
| NFR-APP-08 | Performance | Applicant list và các truy vấn thường dùng phải có pagination và index phù hợp. Ngưỡng p95 cụ thể cần benchmark và thống nhất ở NFR toàn hệ thống. |
| NFR-APP-09 | Maintainability | Module khác tích hợp qua public contract/event, không phụ thuộc private repository. |
| NFR-APP-10 | Scope control | Không thêm AI, SSO, SIS integration hoặc dịch vụ ngoài scope MVP. |

> Các chỉ tiêu như `Apply p95 ≤ 1500 ms với CV ≤ 5 MB`, `20 concurrent users` hoặc `Applicant list p95 ≤ 500 ms` chỉ được đưa thành acceptance threshold khi đã được xác nhận trong NFR baseline toàn hệ thống và kiểm thử trên môi trường có cấu hình xác định.

## 16. Test plan và acceptance criteria

### 16.1. Functional tests

| Test ID | Tình huống | Kết quả mong đợi |
|---|---|---|
| TC-APP-001 | Apply với Job PUBLISHED, Company APPROVED, CV hợp lệ | Tạo Application `APPLIED`, snapshot và history ban đầu. |
| TC-APP-002 | Apply khi chưa đăng nhập | `401`; không tạo dữ liệu. |
| TC-APP-003 | Apply với Job không tồn tại | Trả mã theo API error policy; không tạo Application. |
| TC-APP-004 | Apply với Job chưa PUBLISHED | Từ chối; không tạo Application. |
| TC-APP-005 | Apply khi deadline đã hết theo shared policy | Từ chối; không phụ thuộc scheduler. |
| TC-APP-006 | Apply với Company chưa APPROVED | Từ chối theo Company Eligibility Contract. |
| TC-APP-007 | Apply với Company SUSPENDED | Từ chối. |
| TC-APP-008 | Apply bằng CV của Student khác | Từ chối; không copy CV. |
| TC-APP-009 | Apply trùng Job | Conflict theo error convention; unique constraint bảo vệ dữ liệu. |
| TC-APP-010 | Object copy thất bại | Không tạo Application/history. |
| TC-APP-011 | DB transaction thất bại sau khi object được ghi | Không có Application; cleanup được thử và failure được ghi nhận/retry. |
| TC-APP-012 | History initial insert thất bại | Application creation rollback; không có trạng thái thiếu history. |
| TC-APP-013 | Student xem Application của mình | Thành công. |
| TC-APP-014 | Student xem Application của Student khác | Từ chối theo anti-enumeration policy. |
| TC-APP-015 | Employer xem applicant list của Company mình | Chỉ trả Application thuộc Job/Company được phép. |
| TC-APP-016 | Employer xem applicant của Company khác | Từ chối; không rò rỉ dữ liệu. |
| TC-APP-017 | Payload không hợp lệ | Trả `400 Bad Request`. |
| TC-APP-018 | Withdraw từ `APPLIED` | Thành công; status `WITHDRAWN`, `withdrawn_at` và history được ghi. |
| TC-APP-019 | Withdraw từ `REVIEWING` | Thành công. |
| TC-APP-020 | Withdraw từ `SHORTLISTED` | Thành công. |
| TC-APP-021 | Withdraw từ `INTERVIEW` hoặc sau đó | Từ chối; status không đổi. |
| TC-APP-022 | Withdraw Application không thuộc Student | Từ chối. |
| TC-APP-023 | Transition hợp lệ đã được xác nhận | Cập nhật status và thêm đúng một history. |
| TC-APP-024 | Employer cập nhật Application của Company khác | Từ chối; bao gồm list/detail/update/download. |
| TC-APP-025 | Transition không được cho phép | Conflict/validation theo error convention; không ghi history. |
| TC-APP-026 | `expectedVersion` cũ | `409 Conflict`; không ghi history. |
| TC-APP-027 | History query | Timeline theo thứ tự ổn định; bản ghi đầu là `NULL → APPLIED`. |
| TC-APP-028 | CV nguồn bị sửa sau Apply | Snapshot không đổi; checksum vẫn đúng. |
| TC-APP-029 | Actor không có permission tải CV | Từ chối theo permission policy; mã `403` hoặc `404` phải thống nhất với anti-enumeration convention. |
| TC-APP-030 | Tải CV snapshot hợp lệ | Trả URL ngắn hạn hoặc luồng download được kiểm soát; không lộ storage key. |
| TC-APP-031 | Thử sửa/xóa history qua API | Không có endpoint hoặc bị từ chối. |
| TC-APP-032 | Xóa CV nguồn | CV nguồn có thể được xóa theo Module 02 policy; snapshot vẫn tải được và checksum hợp lệ. |
| TC-APP-033 | Status update thành công nhưng history insert lỗi | Toàn bộ transaction rollback; status cũ còn nguyên. |
| TC-APP-034 | Job có deadline NULL | Kết quả khớp shared deadline policy đã được phê duyệt. |
| TC-APP-035 | Hai request Apply đồng thời cùng Student/Job | Chỉ một Application tồn tại; request còn lại nhận conflict. |
| TC-APP-036 | Hai status update đồng thời cùng version | Chỉ một request commit; history khớp status thực tế. |
| TC-APP-037 | Cleanup object thất bại | Có retry/monitoring; lỗi không bị nuốt. |
| TC-APP-038 | Consumer nhận lại cùng event | Không tạo notification/side effect trùng. |
| TC-APP-039 | Career Center thiếu `application.cv_snapshot.read.all` | Không nhận được URL/file snapshot. |
| TC-APP-040 | Presigned URL hết hạn | Không tải được file sau khi hết hạn theo policy. |
| TC-APP-041 | Snapshot checksum không khớp | Apply không hoàn tất hoặc snapshot bị cách ly; lỗi được ghi nhận. |
| TC-APP-042 | Deadline vừa chạm ranh giới | Kết quả nhất quán giữa Module 06, 07 và 08 theo timezone/boundary policy đã chốt. |

### 16.2. Test kỹ thuật bắt buộc

- Unit test cho transition validator và withdraw policy.
- Integration test cho transaction Application + snapshot metadata + initial history.
- Integration test bảo đảm status update và history atomic.
- Integration test unique constraint khi Apply đồng thời.
- Authorization tests cho Student ownership và Company ownership.
- Object storage tests cho copy, checksum, cleanup failure và download authorization.
- Contract tests cho Module 04 Company Eligibility và Module 06 Job Contract.
- Event tests cho outbox/retry hoặc failure/reconciliation và consumer idempotency.

## 17. Traceability matrix

| Requirement | Business rule | API | Data | Test |
|---|---|---|---|---|
| FR-APP-01 Apply | BR-APP-01..08 | `POST /applications` | `applications`, `application_cv_snapshots`, `application_status_histories` | TC-APP-001..012, 034, 035, 041, 042 |
| FR-APP-02 Withdraw | BR-APP-09..11 | `POST /applications/:id/withdraw` | `applications`, `application_status_histories` | TC-APP-018..022 |
| FR-APP-03 Applicant list/detail | BR-APP-12..13 | `GET /jobs/:jobId/applications`, `GET /applications/:id` | `applications` | TC-APP-013..016, 024 |
| FR-APP-04 Status update | BR-APP-08, 10, 11, 17 | `PATCH /applications/:id/status` | `applications`, `application_status_histories` | TC-APP-023..026, 033, 036 |
| FR-APP-05 History | BR-APP-07, 08, 11, 19 | `GET /applications/:id/history` | `application_status_histories` | TC-APP-027, 031, 033 |
| FR-APP-06 CV snapshot | BR-APP-14..16 | `GET /applications/:id/cv-download` | `application_cv_snapshots` | TC-APP-028..030, 032, 037, 039..041 |

## 18. Quyết định cần chốt trước khi chuyển `READY FOR BASELINE`

| ID | Quyết định | Trạng thái hiện tại | Điều kiện đóng |
|---|---|---|---|
| DEC-APP-01 | Deadline boundary/timezone và `deadline = NULL` | `RESOLVED (TASK-S3-04)` | Đã chốt thống nhất M06/M07/M08: `DATE NULL`, hết hạn sau `23:59:59` `Asia/Ho_Chi_Minh` (UTC+7), `deadline IS NULL` vẫn hợp lệ; không dùng `CURRENT_DATE` trực tiếp trên DB UTC. |
| DEC-APP-02 | Transition từ từng trạng thái sang `REJECTED` | `PENDING CONFIRMATION` | Transition matrix có đầy đủ source, target, actor, permission và lý do. |
| DEC-APP-03 | Ý nghĩa `OFFER → REJECTED` | `PENDING CONFIRMATION` | Phân biệt ứng viên bị loại và ứng viên từ chối offer nếu cần hai kết quả riêng. |
| DEC-APP-04 | Event delivery | `PROPOSED` | Chốt Transactional Outbox hoặc cách retry/reconciliation trong MVP. |
| DEC-APP-05 | Error mapping cho business conflict/permission | `PENDING API STANDARDIZATION` | Một tình huống có một HTTP code nhất quán; xác định anti-enumeration policy. |
| DEC-APP-06 | CV download permission và URL TTL | `PENDING SECURITY CONFIRMATION` | Module 01/security policy chốt permission và thời hạn URL. |
| DEC-APP-07 | Retention, archival và physical deletion | `PENDING DATA GOVERNANCE CONFIRMATION` | Có policy để không làm mất status history/snapshot trái quy định. |
| DEC-APP-08 | NFR performance threshold | `PENDING NFR BASELINE` | Có cấu hình test, dataset, concurrency và percentile được xác nhận. |
| DEC-APP-09 | API pagination/response envelope | `PENDING API STANDARDIZATION` | Khớp convention REST/OpenAPI toàn hệ thống. |
| DEC-APP-10 | Permission keys | `PENDING MODULE 01 ALIGNMENT` | Tên permission khớp catalog RBAC trung tâm. |

## 19. Definition of Done

Module 08 chỉ được xem là hoàn thành khi:

- [ ] Các quyết định P0 ở Mục 18 đã được chốt hoặc có ngoại lệ được phê duyệt.
- [ ] Transition matrix được xác nhận và triển khai bằng một validator dùng chung.
- [ ] Apply, Withdraw, status update và history hoạt động theo đúng transaction/integrity rules.
- [ ] Duplicate Application được chặn ở database.
- [ ] CV snapshot độc lập với CV nguồn, có checksum và quyền truy cập an toàn.
- [ ] Cleanup failure và event failure không bị bỏ qua; có retry hoặc quy trình vận hành được tài liệu hóa.
- [ ] Backend authorization được kiểm thử cho Student, Employer, Career Center và System Admin theo permission thực tế.
- [ ] API contract được mô tả trong OpenAPI/Swagger và thống nhất error schema/pagination.
- [ ] Các test chức năng, tích hợp, bảo mật và concurrency P0 đều pass.
- [ ] Các domain events có version/idempotency strategy và consumer được kiểm thử.
- [ ] Schema SRS được đối chiếu với Prisma schema và migration; không có index/constraint trùng lặp.
- [ ] Không có chức năng AI, SSO, SIS integration hoặc scope ngoài MVP được thêm vào Module 08.
- [ ] Status được xác nhận là `READY FOR BASELINE` bởi người phụ trách nghiệp vụ/kiến trúc.

## 20. Lịch sử phiên bản

| Phiên bản | Ngày | Thay đổi | Trạng thái |
|---|---|---|---|
| `1.0.0` | — | Bản SRS Module 08 ban đầu. | Superseded |
| `1.1.0` | `2026-10-09` | Refined baseline được review; phát hiện một số quyết định liên module, index trùng, transaction/event và test cần làm rõ. | In Review |
| `1.2.0` | `2026-10-10` | Chuẩn hóa cấu trúc Markdown; tách quyết định đã chốt khỏi pending; bổ sung contract/API, integrity, snapshot compensation, security, events, tests và traceability. | `IN REVIEW — Proposed Baseline` |

---

**Kết luận:** SRS này là tài liệu thiết kế yêu cầu cho Module 08, chưa tự động đồng nghĩa với việc toàn bộ các quyết định đang pending đã được phê duyệt. Trước khi code hoặc đóng baseline, cần đối chiếu API convention, RBAC permission catalog, Module 06/07 deadline policy và Prisma schema thực tế.
