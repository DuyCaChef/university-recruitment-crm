# SRS MODULE 05 — COMPANY CRM

| Thuộc tính       | Giá trị                                   |
| ---------------- | ----------------------------------------- |
| **Mã tài liệu**  | `CRM-SRS-05`                              |
| **Dự án**        | Web CRM Sinh viên – Doanh nghiệp          |
| **Module**       | `05 — Company CRM`                        |
| **Module Code**  | `MOD-CRM-COMPANY`                         |
| **Priority**     | `P0`                                      |
| **Phiên bản**    | `1.0.0 (MVP Baseline — Draft for Review)` |
| **Trạng thái**   | `IN REVIEW`                               |
| **Architecture** | Modular Monolith                          |
| **Backend**      | NestJS + TypeScript                       |
| **Database**     | PostgreSQL 16 + Prisma                    |
| **Frontend**     | React + TypeScript                        |

> **Baseline:** Tài liệu này được xây dựng theo Scope Web CRM Sinh viên–Doanh nghiệp v1.1, Functional Requirements v1.0, tài liệu chốt luồng/nghiệp vụ và SRS Module 04. Các endpoint, permission code và một số ràng buộc dữ liệu trong tài liệu là **đề xuất triển khai** nhằm chuyển FR thành đặc tả có thể phát triển/kiểm thử; không mặc nhiên có nghĩa là đã tồn tại trong Database Architecture. Những điểm cần cập nhật DB hoặc chốt thêm được đánh dấu rõ trong mục Open Questions.

---

## 1. TỔNG QUAN VÀ MỤC TIÊU

### 1.1. Mục đích

Module Company CRM cung cấp khả năng quản lý quan hệ giữa trường đại học và doanh nghiệp tuyển dụng. Module cho phép Employer/Recruiter quản lý hồ sơ Company và Contact của chính Company mình; Career Center theo dõi hồ sơ doanh nghiệp, quản lý trạng thái quan hệ hợp tác và sử dụng Company 360° để điều hướng đến thông tin tuyển dụng, ứng viên, lịch sử tương tác và follow-up được các module liên quan quản lý.

Module trả lời các câu hỏi nghiệp vụ:

- Hồ sơ và đầu mối liên hệ của doanh nghiệp hiện tại là gì?
- Career Center đang phân loại/mối quan hệ với doanh nghiệp ở trạng thái nào?
- Những thông tin nghiệp vụ liên quan đến doanh nghiệp có thể được tổng hợp và điều hướng đến ở đâu?
- Những ghi chú nội bộ nào chỉ được phép hiển thị cho Career Center hoặc người dùng nội bộ có quyền?

### 1.2. Nguyên tắc thiết kế

1. **Company Profile khác Verification:** Module 05 quản lý hồ sơ hoạt động và thông tin CRM; `verification_status` thuộc vòng đời xét duyệt của Module 04 và không được cập nhật qua API Company Profile.
2. **Employer/Recruiter chỉ thao tác trên Company của mình:** Backend xác định Ownership từ người dùng đã xác thực và quan hệ Employer–Company; không tin `companyId` do Client tự gửi.
3. **Career Center xem Profile/Contact, không chỉnh sửa chúng trong Module 05:** Career Center có quyền cập nhật `relationship_status` theo lựa chọn nghiệp vụ đã thống nhất.
4. **Relationship status độc lập với verification status:** Company được `APPROVED` không tự động trở thành `PARTNER`; Job được publish không tự động đổi Company sang `RECRUITING`.
5. **Company 360° là màn hình tổng hợp/điều hướng:** Không sao chép CRUD hoặc sở hữu dữ liệu của Job, Application, Interview, Interaction, Follow-up, Notification hay Audit Log.
6. **Private notes phải được bảo vệ ở Backend:** Không chỉ ẩn ghi chú bằng UI. Employer/Recruiter không được đọc ghi chú nội bộ của Career Center.
7. **Module sở hữu dữ liệu của mình:** Giao tiếp giữa module thông qua public service/application use case/domain contract hoặc API nội bộ đã định nghĩa; không truy cập repository/table nội bộ của module khác.
8. **P0 trước mở rộng:** Không đưa vào MVP CRM automation, scoring, AI, email automation hay tích hợp CRM bên ngoài.

### 1.3. Phạm vi Module 05

```text
Module 04 — Company Registration & Verification
    └── Company + verification_status + verification history
                         │ public contract / company reference
                         ▼
Module 05 — Company CRM
    ├── Company Profile (business profile fields)
    ├── Contact Management
    ├── Company Relationship (Career Center updates)
    ├── Company 360° (summary + links to owning modules)
    └── Access-controlled internal CRM notes (subject to ownership decision)
                         │ links / public contracts
             ┌───────────┼───────────┬─────────────┐
             ▼           ▼           ▼             ▼
          Module 06   Module 08–10  Module 11   Module 12/15
            Job       Applications/ Interaction/ Notification/
                      Pipeline/     Follow-up    Audit Log
                      Interview
```

### 1.4. Business outcomes

- Company profile có thể được duy trì bởi Employer/Recruiter đúng quyền.
- Contact thuộc đúng Company và có thể được quản lý theo Ownership.
- Career Center cập nhật được phân loại quan hệ doanh nghiệp.
- Career Center có một điểm truy cập tổng hợp Company 360° mà không phá vỡ ranh giới module.
- Dữ liệu riêng tư/nội bộ không bị lộ qua API, truy vấn tổng hợp hoặc liên kết điều hướng.
- Các thay đổi quan trọng có thể được truy vết thông qua Audit Log Module 15.

---

## 2. PHẠM VI NGHIỆP VỤ

### 2.1. In Scope — P0

| STT | Chức năng                                             | Source FR                                                                         | Actor chính                         | Priority                                                                           |
| --: | ----------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------- |
|   1 | Xem Company Profile của Company mình                  | `FR-COM-03`                                                                       | Employer/Recruiter                  | P0                                                                                 |
|   2 | Cập nhật Company Profile của Company mình             | `FR-COM-03`                                                                       | Employer/Recruiter                  | P0                                                                                 |
|   3 | Career Center xem Company Profile                     | `FR-COM-03`, `FR-COM-05`                                                          | Career Center                       | P0                                                                                 |
|   4 | Xem danh sách Contact của Company                     | `FR-COM-04`                                                                       | Employer/Recruiter, Career Center   | P0                                                                                 |
|   5 | Tạo Contact thuộc Company mình                        | `FR-COM-04`                                                                       | Employer/Recruiter                  | P0                                                                                 |
|   6 | Cập nhật Contact thuộc Company mình                   | `FR-COM-04`                                                                       | Employer/Recruiter                  | P0                                                                                 |
|   7 | Vô hiệu hóa/xóa Contact theo quy tắc bảo toàn lịch sử | `FR-COM-04`                                                                       | Employer/Recruiter                  | P0, phương thức xóa cần chốt                                                       |
|   8 | Quản lý Contact chính (Primary Contact)               | `FR-COM-04`                                                                       | Employer/Recruiter                  | P0                                                                                 |
|   9 | Career Center xem Contact                             | `FR-COM-04`                                                                       | Career Center                       | P0                                                                                 |
|  10 | Career Center xem và cập nhật `relationship_status`   | `FR-CRM-03`                                                                       | Career Center                       | P0                                                                                 |
|  11 | Xem Company 360° tổng hợp và điều hướng               | `FR-COM-05`                                                                       | Career Center                       | P0                                                                                 |
|  12 | Xem internal/private notes theo quyền nội bộ          | Nhu cầu nghiệp vụ đã thống nhất; liên kết với `FR-CRM-01/02` cần phân định sở hữu | Career Center/người nội bộ có quyền | P0 ở mức kiểm soát truy cập; CRUD note phụ thuộc Module 11 nếu note là Interaction |
|  13 | Phát Audit Event cho thay đổi quan trọng              | `FR-ADM-01`, `FR-X-04`                                                            | Hệ thống                            | P0                                                                                 |

### 2.2. Out of Scope

- Đăng ký Company, gửi verification request, Approve/Reject, Resubmit và lưu lịch sử xét duyệt: Module 04.
- Tạo/sửa/duyệt/publish/close Job: Module 06.
- Quản lý Application, recruitment pipeline, interview và kết quả tuyển dụng: các module Application/Pipeline/Interview tương ứng.
- CRUD Interaction và Follow-up Task nếu các bản ghi này được quản lý theo `FR-CRM-01/02`: Module 11.
- Lưu/phân phối notification: Module 12.
- Lưu `activity_logs`: Module 15.
- Tự động chuyển `relationship_status` theo verification/job/application; CRM workflow automation.
- Email marketing, chiến dịch chăm sóc tự động, CRM scoring, AI lead scoring, đồng bộ CRM bên ngoài.
- Suspend/Reactivate Company nếu chưa có actor, permission và FR chính thức; trạng thái `SUSPENDED` vẫn do baseline Module 04 định nghĩa/enforce.
- Cấp tài khoản đăng nhập cho mọi Contact như một tính năng riêng, trừ khi Module 01 và baseline RBAC được cập nhật để hỗ trợ.

### 2.3. Ranh giới Module 04 và Module 05

| Nội dung                                       | Module sở hữu                                     | Module 05 được phép                                                                    |
| ---------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Company record và `verification_status`        | Module 04 / Company domain                        | Đọc qua public contract hoặc read model được phép; không cập nhật trạng thái xét duyệt |
| Verification request/history, reason, reviewer | Module 04                                         | Hiển thị thông tin được phép trong Company 360°; không CRUD request                    |
| Company Profile phục vụ hoạt động CRM          | Module 05                                         | Employer/Recruiter sửa Company của mình; Career Center chỉ xem trong Module 05         |
| Contact/Recruiter records                      | Module 05                                         | Employer/Recruiter quản lý Contact của Company mình; Career Center chỉ xem             |
| Company `relationship_status`                  | Module 05                                         | Career Center cập nhật; Employer/Recruiter không cập nhật                              |
| Company eligibility để tuyển dụng              | Policy contract Module 04; thực thi bởi Module 06 | Không tự quyết định hoặc bỏ qua gate; chỉ hiển thị trạng thái nếu cần                  |

> Company Profile có thể dùng chung một Company aggregate/bảng `companies` với Module 04. Ranh giới module là ranh giới quyền sở hữu nghiệp vụ và API, không bắt buộc phải tạo một bảng Company thứ hai.

### 2.4. Ranh giới Module 05 và các Module CRM khác

| Dữ liệu/chức năng                       | Module sở hữu                                                                                        | Company 360°                                                                 |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Company Profile, Contacts, Relationship | Module 05                                                                                            | Hiển thị trực tiếp trong phạm vi quyền                                       |
| Verification status/history             | Module 04                                                                                            | Hiển thị tóm tắt/đường dẫn chi tiết theo quyền                               |
| Jobs                                    | Module 06                                                                                            | Hiển thị danh sách tóm tắt và liên kết sang Job detail                       |
| Applications/candidates                 | Module Application                                                                                   | Hiển thị số liệu/danh sách được cấp quyền; không tự quản lý trạng thái       |
| Pipeline/recruitment history            | Module Recruitment Pipeline                                                                          | Hiển thị tóm tắt/đường dẫn                                                   |
| Interviews/results                      | Module Interview                                                                                     | Hiển thị thông tin được phép và liên kết                                     |
| Interactions/Follow-ups                 | Module 11                                                                                            | Hiển thị timeline/tóm tắt theo contract và quyền                             |
| Internal notes                          | Module 11 nếu là Interaction/note gắn với Interaction; nếu là note độc lập thì cần chốt schema/owner | Chỉ hiển thị cho Career Center/người nội bộ được cấp quyền                   |
| Notifications                           | Module 12                                                                                            | Có thể điều hướng từ notification; không đọc/ghi trực tiếp bảng notification |
| Activity Log                            | Module 15                                                                                            | Chỉ xem qua chức năng Audit được cấp quyền; không ghi trực tiếp bảng log     |

---

## 3. ACTORS VÀ MA TRẬN QUYỀN

### 3.1. Actors

| Actor                  | Loại                | Vai trò trong Module 05                                                                                                              |
| ---------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Employer/Recruiter** | Business Actor      | Xem/sửa Company Profile của Company mình; quản lý Contact thuộc Company mình; không sửa Relationship; không xem private notes nội bộ |
| **Career Center**      | Business Actor      | Xem Company Profile và Contact; cập nhật Relationship; xem Company 360°; đọc internal notes nếu có permission                        |
| **System Admin**       | Technical Actor     | Không mặc nhiên có quyền đọc/sửa mọi dữ liệu CRM. Chỉ thao tác nếu được cấp permission hỗ trợ cụ thể và phải audit                   |
| **Các Module nội bộ**  | System/Module Actor | Đọc dữ liệu qua public contract hoặc truy vấn được thiết kế rõ ràng; không vượt quyền sở hữu dữ liệu                                 |

### 3.2. Permission matrix đề xuất

| Chức năng                   |                   Employer/Recruiter — Company của mình | Employer/Recruiter — Company khác |       Career Center |                               System Admin |
| --------------------------- | ------------------------------------------------------: | --------------------------------: | ------------------: | -----------------------------------------: |
| Xem Company Profile         |                                                       ✓ |                                 ✗ |                   ✓ |              Theo permission hỗ trợ cụ thể |
| Sửa Company Profile         |                                                       ✓ |                                 ✗ |   ✗ trong Module 05 |                             Không mặc định |
| Xem Contact                 |                                                       ✓ |                                 ✗ |                   ✓ |              Theo permission hỗ trợ cụ thể |
| Tạo/Sửa/Vô hiệu hóa Contact |                                                       ✓ |                                 ✗ |                   ✗ |                             Không mặc định |
| Đặt Primary Contact         |                                                       ✓ |                                 ✗ |                   ✗ |                             Không mặc định |
| Xem Relationship            |                               Có thể hiển thị read-only |                                 ✗ |                   ✓ |              Theo permission hỗ trợ cụ thể |
| Cập nhật Relationship       |                                                       ✗ |                                 ✗ |                   ✓ |                             Không mặc định |
| Xem Company 360° nội bộ     | Không thuộc baseline P0; chỉ dashboard Company của mình |                                 ✗ |                   ✓ |                             Không mặc định |
| Xem internal/private notes  |                                                       ✗ |                                 ✗ | ✓ nếu có permission | Chỉ khi permission hỗ trợ được cấp rõ ràng |
| Xem Audit Log               |                                                       ✗ |                                 ✗ |      Theo Module 15 |               Theo Module 15 và permission |

> **Quy tắc:** System Admin không được tự động đồng nghĩa với Business Data Administrator. Nếu cần quyền hỗ trợ dữ liệu, phải định nghĩa permission riêng, phạm vi dữ liệu, cơ chế audit và quy trình sử dụng.

---

## 4. BUSINESS RULES

| Mã               | Quy tắc                                                                                                                                                                                      |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BR-CRM-COMP-01` | Employer/Recruiter chỉ xem và cập nhật Company mà người dùng hiện tại được liên kết/quyền sở hữu thông qua quan hệ Employer–Company.                                                         |
| `BR-CRM-COMP-02` | Career Center chỉ xem Company Profile và Contact trong Module 05; không dùng API Module 05 để chỉnh sửa hai loại dữ liệu này.                                                                |
| `BR-CRM-COMP-03` | API cập nhật Company Profile không được nhận hoặc thay đổi `verification_status`, `relationship_status`, ID hệ thống, timestamps do Client tự điều khiển hoặc trường ngoài allowlist.        |
| `BR-CRM-COMP-04` | `verification_status` do Module 04 quản lý. Module 05 không được tự chuyển `PENDING/APPROVED/REJECTED/SUSPENDED`.                                                                            |
| `BR-CRM-COMP-05` | `relationship_status` do Career Center cập nhật; Employer/Recruiter chỉ xem read-only nếu trường này được hiển thị.                                                                          |
| `BR-CRM-COMP-06` | `relationship_status` và `verification_status` là hai khái niệm độc lập; không tự động suy ra trạng thái này từ trạng thái kia.                                                              |
| `BR-CRM-COMP-07` | Giá trị `relationship_status` hợp lệ: `NEW`, `POTENTIAL`, `ACTIVE`, `RECRUITING`, `PARTNER`, `INACTIVE`.                                                                                     |
| `BR-CRM-COMP-08` | Contact thuộc về đúng một Company. Employer/Recruiter chỉ thao tác Contact của Company mình.                                                                                                 |
| `BR-CRM-COMP-09` | Nếu Company sử dụng `is_primary`, mỗi Company chỉ có tối đa một Contact đang được đánh dấu primary tại cùng thời điểm.                                                                       |
| `BR-CRM-COMP-10` | Contact không đồng nghĩa với Account đăng nhập. Vô hiệu hóa/xóa Contact không được tự động xóa `users` hoặc account của người đó.                                                            |
| `BR-CRM-COMP-11` | Không xóa dây chuyền Interaction/Follow-up/Recruitment History khi Contact bị vô hiệu hóa hoặc không còn hoạt động.                                                                          |
| `BR-CRM-COMP-12` | Company 360° chỉ tổng hợp và liên kết dữ liệu. Module 05 không trở thành chủ sở hữu dữ liệu của các module được liên kết.                                                                    |
| `BR-CRM-COMP-13` | Internal/private notes chỉ trả về cho Career Center hoặc người dùng nội bộ có permission phù hợp; Employer/Recruiter không được xem qua API trực tiếp hoặc endpoint tổng hợp.                |
| `BR-CRM-COMP-14` | Các thay đổi quan trọng đối với Profile, Contact và Relationship phải phát Audit Event; Module 15 sở hữu việc persist Audit Log.                                                             |
| `BR-CRM-COMP-15` | Thay đổi Company Profile không tự động đưa Company đã `APPROVED` về `PENDING`. Quy tắc tái xác minh thông tin định danh cần được chốt riêng.                                                 |
| `BR-CRM-COMP-16` | Không tự động đổi Relationship thành `PARTNER` sau Approve hoặc `RECRUITING` khi Job được publish; chỉ Career Center được cập nhật theo nghiệp vụ hiện tại.                                  |
| `BR-CRM-COMP-17` | Các endpoint danh sách Company/Contact phải có pagination và giới hạn filter/sort theo allowlist.                                                                                            |
| `BR-CRM-COMP-18` | Nếu Company chưa được `APPROVED`, Module 05 vẫn có thể cho phép quản lý profile/contact theo quyền, nhưng không được cấp quyền tạo/publish Job; Module 06 phải thực thi Company Status Gate. |

---

## 5. ĐẶC TẢ YÊU CẦU CHỨC NĂNG

### 5.1. `FR-CRM-COMP-01` — Xem Company Profile

**Priority:** P0  
**Source:** `FR-COM-03`  
**Actors:** Employer/Recruiter, Career Center

**Preconditions**

- Người dùng đã đăng nhập.
- Employer/Recruiter phải có quan hệ Ownership/association hợp lệ với Company.
- Career Center có permission xem Company CRM.

**Functional Requirement**

- Employer/Recruiter xem hồ sơ Company mình.
- Career Center xem hồ sơ Company theo mã Company hoặc từ Company 360°.
- Trường `verification_status` có thể được hiển thị như thông tin read-only lấy từ Module 04/public contract.
- `relationship_status` có thể hiển thị read-only cho Employer/Recruiter; Career Center xem giá trị hiện tại.

**Company Profile fields — đề xuất cho MVP**

| Trường                |           Bắt buộc nghiệp vụ | Nguồn/ghi chú                                                                                   |
| --------------------- | ---------------------------: | ----------------------------------------------------------------------------------------------- |
| `name`                |                           Có | Đã có trong `companies`                                                                         |
| `logo_file_id`        |                        Không | Metadata file; binary nằm ở MinIO/S3-compatible storage                                         |
| `website`             |                        Không | Đã có trong `companies`                                                                         |
| `email`               |     Có theo profile baseline | Đã có trong `companies`; cần xác nhận email liên hệ Company có cần UNIQUE hay không             |
| `phone`               |        Theo baseline profile | Đã có trong `companies`                                                                         |
| `address`             |        Theo baseline profile | Đã có trong `companies`                                                                         |
| `industry`            |    Có theo yêu cầu nghiệp vụ | **Chưa có trong schema DB baseline đã nêu ở SRS Module 04; cần cập nhật Database Architecture** |
| `company_size`        |    Có theo yêu cầu nghiệp vụ | **Chưa có trong schema DB baseline đã nêu ở SRS Module 04; cần cập nhật Database Architecture** |
| `description`         |            Không/khuyến nghị | Đã có trong `companies`                                                                         |
| `recruitment_contact` | Cần mô hình hóa bằng Contact | Không nên duy trì song song một trường text trùng lặp nếu đã có `company_contacts`              |
| `culture`             |                           P1 | Ngoài MVP P0 nếu chưa có FR riêng                                                               |
| `benefits`            |                           P1 | Ngoài MVP P0 nếu chưa có FR riêng                                                               |
| `working_environment` |                           P1 | Ngoài MVP P0 nếu chưa có FR riêng                                                               |
| Social links          |                           P1 | Ngoài MVP P0 nếu chưa có FR riêng                                                               |

**Main Flow**

1. Người dùng mở trang Company Profile.
2. Backend xác thực session/token và role/permission.
3. Với Employer/Recruiter, Backend suy ra Company được phép truy cập từ user hiện tại; không tin Company ID tùy ý.
4. Backend lấy Profile từ Company service/public contract và lấy các trường CRM thuộc Module 05.
5. Backend trả về DTO chỉ chứa trường được phép xem.
6. Frontend hiển thị Profile và trạng thái read-only phù hợp với actor.

**Alternative / Exception Flow**

- `401`: chưa đăng nhập hoặc credential không hợp lệ.
- `403`: Employer/Recruiter không có quyền với Company yêu cầu.
- `404`: Company không tồn tại hoặc chính sách bảo vệ tài nguyên quy định trả `404` để tránh lộ sự tồn tại.
- `503`/lỗi phụ thuộc nội bộ: không thể tải dữ liệu Module 04 hoặc module được liên kết; hiển thị phần dữ liệu có thể tải nếu API thiết kế hỗ trợ partial response, không giả lập dữ liệu thành công.

**Acceptance Criteria**

- Employer A không xem được Company B.
- Career Center xem được Company theo permission.
- Response không trả các trường nội bộ/nhạy cảm ngoài phạm vi.
- `verification_status` và `relationship_status` không thể bị sửa thông qua chức năng xem Profile.

---

### 5.2. `FR-CRM-COMP-02` — Cập nhật Company Profile

**Priority:** P0  
**Source:** `FR-COM-03`  
**Actor:** Employer/Recruiter

**Preconditions**

- Đã đăng nhập.
- Người dùng có quyền cập nhật Company Profile.
- Company thuộc quyền người dùng.

**Functional Requirement**
Employer/Recruiter có thể cập nhật các trường Company Profile được phép trong allowlist, tối thiểu gồm: `name`, `logo_file_id`, `website`, `email`, `phone`, `address`, `industry`, `company_size`, `description` khi schema đã được đồng bộ.

**Main Flow**

1. Employer mở trang Profile của Company mình.
2. Sửa một hoặc nhiều trường được phép.
3. Frontend gửi `PATCH` đến API Profile.
4. Backend xác thực, kiểm tra Ownership và validate dữ liệu.
5. Backend loại bỏ/từ chối trường không được phép như `verification_status`, `relationship_status`, `id`, `created_at`.
6. Backend cập nhật các trường hợp lệ trong transaction.
7. Backend phát Audit Event chứa actor, resource, action và các thay đổi phù hợp với chính sách log.
8. Backend trả Profile mới; Frontend cập nhật dữ liệu hiển thị.

**Business Rules**

- Career Center không dùng API này để sửa Company Profile trong Module 05.
- Profile update không được thay đổi verification state.
- `tax_code` tồn tại trong DB và có ràng buộc UNIQUE nếu không NULL; nếu cho phép chỉnh sửa qua Module 05, Backend phải kiểm tra uniqueness và chốt quy tắc tái xác minh khi đổi MST.
- Không tự động reset Company `APPROVED` sang `PENDING` chỉ vì thay đổi profile.
- Nếu thay đổi thông tin định danh trọng yếu như `name`/`tax_code`, phương án tái xác minh/đánh dấu cần review là Open Question; không tự triển khai ngầm.
- File logo phải qua File Storage validation; không nhận URL tùy ý để coi là file đã được kiểm duyệt.

**Exception Flow**

- Ownership không hợp lệ: `403`.
- Trường không hợp lệ hoặc ngoài allowlist: `400`.
- `tax_code` trùng (nếu endpoint cho phép sửa trường này): `409`.
- File ID không hợp lệ/không thuộc quyền sử dụng: `400` hoặc `403` theo File Module contract.
- Concurrent update: dùng optimistic concurrency/version check nếu kiến trúc DB/API hỗ trợ; nếu không, ghi rõ chính sách cập nhật cuối cùng thắng và cân nhắc nâng cấp.

**Acceptance Criteria**

- Employer sửa được Profile của Company mình.
- Employer không sửa được Profile Company khác.
- Career Center không sửa được Profile qua API Module 05.
- Request chứa `verification_status` hoặc `relationship_status` không thể thay đổi các trường này.
- Thay đổi được Audit Log ghi nhận qua Module 15.

---

### 5.3. `FR-CRM-COMP-03` — Xem danh sách và chi tiết Contact

**Priority:** P0  
**Source:** `FR-COM-04`  
**Actors:** Employer/Recruiter, Career Center

**Preconditions**

- Người dùng đã đăng nhập.
- Employer/Recruiter có Ownership hợp lệ với Company; Career Center có permission xem CRM.

**Functional Requirement**

- Hiển thị danh sách Contact của Company.
- Cho phép xem thông tin chi tiết Contact theo quyền.
- Contact tối thiểu có thể bao gồm `full_name`, `email`, `phone`, `position`, `is_primary` và trạng thái hoạt động nếu schema được mở rộng.
- Career Center chỉ xem Contact; không tạo/sửa/xóa trong Module 05 theo baseline hiện tại.

**Main Flow**

1. Người dùng mở tab Contact.
2. Backend xác thực role và phạm vi Company.
3. Backend truy vấn Contact thuộc Company được phép truy cập.
4. Backend trả danh sách có pagination khi cần.
5. Người dùng chọn Contact để xem chi tiết.

**Acceptance Criteria**

- Không trả Contact thuộc Company khác.
- Career Center chỉ có quyền đọc Contact.
- Dữ liệu Contact không tự động tiết lộ thông tin Account nhạy cảm.

---

### 5.4. `FR-CRM-COMP-04` — Tạo Contact

**Priority:** P0  
**Source:** `FR-COM-04`  
**Actor:** Employer/Recruiter

**Preconditions**

- Employer/Recruiter đã đăng nhập và có quyền quản lý Contact của Company.
- Company thuộc quyền người dùng.

**Input đề xuất**

| Trường       |                Bắt buộc | Ghi chú                                                                  |
| ------------ | ----------------------: | ------------------------------------------------------------------------ |
| `full_name`  |                      Có | Tên Contact                                                              |
| `email`      | Có theo schema hiện tại | Định dạng email hợp lệ; không tự suy luận email này là Account đăng nhập |
| `phone`      |       Tùy theo baseline | Chuẩn hóa/validate định dạng                                             |
| `position`   |                Tùy chọn | Chức vụ                                                                  |
| `is_primary` |     Có giá trị mặc định | Nếu chọn Primary, kiểm tra ràng buộc một Primary/Company                 |

**Main Flow**

1. Employer chọn thêm Contact.
2. Nhập thông tin Contact.
3. Backend xác thực permission và Ownership.
4. Backend validate dữ liệu.
5. Nếu đặt Contact mới là Primary, Backend đảm bảo Company không có Primary khác; cách xử lý là từ chối hoặc chuyển Primary cần thống nhất và phải atomic.
6. Backend tạo Contact và phát Audit Event.
7. Backend trả Contact vừa tạo.

**Business Rules**

- Contact được gắn với Company từ Ownership context; không tin `company_id` bất kỳ từ Client.
- Tạo Contact không đồng nghĩa tạo User/Account hoặc gán Role.
- Nếu schema hiện tại bắt buộc `user_id` cho mọi `company_contacts`, cần rà soát Database Architecture: Contact CRM không có account đăng nhập vẫn phải được biểu diễn hợp lệ, hoặc phải có mô hình tách Contact khỏi liên kết User–Company.
- Contact chính không được trùng trong cùng Company.

**Acceptance Criteria**

- Employer tạo được Contact thuộc Company mình.
- Không tạo Contact cho Company khác.
- Không tạo Account mới ngoài ý muốn.
- Ràng buộc Primary Contact được giữ ngay cả khi có request đồng thời.

---

### 5.5. `FR-CRM-COMP-05` — Cập nhật Contact

**Priority:** P0  
**Source:** `FR-COM-04`  
**Actor:** Employer/Recruiter

**Functional Requirement**
Employer/Recruiter cập nhật các trường Contact được phép của Contact thuộc Company mình.

**Main Flow**

1. Employer mở Contact thuộc Company mình.
2. Sửa các trường được phép.
3. Backend kiểm tra role, Ownership, dữ liệu và quy tắc Primary Contact.
4. Backend lưu thay đổi và phát Audit Event.
5. Backend trả Contact đã cập nhật.

**Business Rules**

- Không được đổi `company_id` để chuyển Contact sang Company khác qua API cập nhật thông thường.
- Không được chỉnh sửa ID, timestamps, trường hệ thống hoặc `user_id` ngoài workflow được định nghĩa.
- Career Center không cập nhật Contact trong Module 05.
- Nếu đổi Contact chính, thao tác phải bảo đảm không tạo trạng thái có hai Primary Contact.

**Acceptance Criteria**

- Employer chỉ cập nhật Contact thuộc Company mình.
- Career Center không cập nhật được Contact.
- Primary Contact constraint không bị vi phạm.

---

### 5.6. `FR-CRM-COMP-06` — Vô hiệu hóa Contact / bảo toàn lịch sử

**Priority:** P0  
**Source:** `FR-COM-04` và nguyên tắc bảo toàn CRM history  
**Actor:** Employer/Recruiter

**Đề xuất baseline:** Ưu tiên **deactivate/soft delete** thay vì xóa vật lý nếu Contact đã có Interaction, Follow-up hoặc recruitment history. Đây là đề xuất cần đồng bộ Database Architecture trước triển khai.

**Functional Requirement**

- Employer/Recruiter có thể yêu cầu ngừng sử dụng Contact thuộc Company mình nếu nghiệp vụ cho phép.
- Hành động này không xóa User/Account liên quan và không xóa lịch sử Interaction/Follow-up.
- Nếu Contact đang là Primary, hệ thống phải yêu cầu chọn Primary khác hoặc bỏ Primary theo quy tắc đã chốt.

**Exception Flow**

- Contact không tồn tại/không thuộc Company: `404` hoặc `403` theo chính sách bảo vệ tài nguyên.
- Contact có lịch sử: không hard-delete; chuyển trạng thái inactive theo schema được phê duyệt.
- Contact là Primary duy nhất: yêu cầu xử lý Primary trước khi deactivate hoặc cho phép Company tạm không có Primary nếu baseline quyết định như vậy.

**Acceptance Criteria**

- Contact không còn xuất hiện trong danh sách mặc định đang hoạt động sau khi deactivate.
- Lịch sử liên quan vẫn truy xuất được cho người có quyền.
- Account đăng nhập, nếu có, không bị xóa tự động.

---

### 5.7. `FR-CRM-COMP-07` — Quản lý Primary Contact

**Priority:** P0  
**Source:** `FR-COM-04`  
**Actor:** Employer/Recruiter

**Functional Requirement**
Cho phép Employer/Recruiter chỉ định một Contact làm đầu mối chính cho Company, với tối đa một Contact `is_primary = TRUE` tại một thời điểm.

**Business Rules**

- Ràng buộc cần được bảo vệ ở cả application logic và database nếu PostgreSQL schema cho phép, ví dụ partial unique index trên `company_id` cho Contact active có `is_primary = TRUE`.
- Nếu đổi Primary, thao tác bỏ Primary cũ và đặt Primary mới phải nguyên tử.
- Không tự động đặt Contact mới thành Primary nếu Company đã có Primary, trừ khi người dùng chọn hoặc nghiệp vụ quy định rõ.

**Acceptance Criteria**

- Không tồn tại hai Primary Contact cùng Company.
- Hai request đồng thời không thể tạo trạng thái vi phạm constraint.
- Việc thay Primary được ghi Audit Event.

---

### 5.8. `FR-CRM-COMP-08` — Xem Company Relationship

**Priority:** P0  
**Source:** `FR-CRM-03`  
**Actors:** Career Center; Employer/Recruiter có thể xem read-only nếu UI chọn hiển thị

**Functional Requirement**
Hiển thị `relationship_status` hiện tại của Company và giải thích nhãn trạng thái phù hợp trên giao diện.

**Relationship values**

| Giá trị      | Diễn giải đề xuất                                    |
| ------------ | ---------------------------------------------------- |
| `NEW`        | Doanh nghiệp mới trong CRM, chưa phân loại sâu       |
| `POTENTIAL`  | Doanh nghiệp tiềm năng cần tiếp tục tiếp cận         |
| `ACTIVE`     | Doanh nghiệp đang có hoạt động quan hệ với trường    |
| `RECRUITING` | Doanh nghiệp đang có hoạt động tuyển dụng với trường |
| `PARTNER`    | Doanh nghiệp được Career Center phân loại là đối tác |
| `INACTIVE`   | Quan hệ hiện không hoạt động                         |

> Các diễn giải trên là nhãn nghiệp vụ đề xuất; danh sách enum được lấy từ baseline. Không suy diễn thành workflow tự động.

**Acceptance Criteria**

- Hiển thị đúng giá trị hiện tại.
- Employer/Recruiter không thể thay đổi Relationship qua API Profile.
- Trạng thái không tự đổi khi verification/job đổi trạng thái.

---

### 5.9. `FR-CRM-COMP-09` — Career Center cập nhật Company Relationship

**Priority:** P0  
**Source:** `FR-CRM-03`  
**Actor:** Career Center

**Preconditions**

- Career Center đã đăng nhập và có permission cập nhật Company Relationship.
- Company tồn tại.
- Giá trị mới thuộc enum cho phép.

**Main Flow**

1. Career Center mở Company Profile hoặc Company 360°.
2. Chọn cập nhật Relationship.
3. Chọn `relationship_status` mới; có thể nhập reason nếu quy tắc triển khai yêu cầu.
4. Backend kiểm tra permission, Company và enum.
5. Backend lưu giá trị mới.
6. Backend phát Audit Event có old/new status, actor và thời gian.
7. Backend trả trạng thái mới.

**Business Rules**

- Chỉ Career Center được cập nhật trạng thái này trong nghiệp vụ bình thường.
- Không tự động chuyển trạng thái dựa trên verification status, Job, Application hoặc Interview.
- Không áp đặt transition graph ngoài danh sách enum cho đến khi baseline chốt ma trận chuyển trạng thái.
- Khuyến nghị lưu lịch sử old/new status, `changed_by`, `changed_at`, `reason` tùy chọn; nếu chưa có bảng lịch sử, cần cập nhật DB spec trước khi coi đây là requirement triển khai.

**Exception Flow**

- Employer/Recruiter gọi endpoint: `403`.
- Giá trị ngoài enum: `400`.
- Company không tồn tại: `404`.
- Cập nhật đồng thời: bảo đảm Audit Event và dữ liệu mới nhất nhất quán; dùng optimistic locking nếu được triển khai.

**Acceptance Criteria**

- Career Center cập nhật được Relationship.
- Employer/Recruiter và System Admin không được tự động cấp quyền cập nhật.
- Lịch sử thay đổi được audit; nếu triển khai bảng Relationship History thì giữ đủ old/new values.

---

### 5.10. `FR-CRM-COMP-10` — Company 360° Summary & Navigation

**Priority:** P0  
**Source:** `FR-COM-05`  
**Actor chính:** Career Center

**Mục đích**
Cung cấp một trang tổng hợp thông tin Company và liên kết đến dữ liệu chi tiết do các module khác sở hữu. Company 360° không thay thế trang quản lý chuyên biệt của các module.

**Thành phần tổng hợp đề xuất**

| Section                | Dữ liệu hiển thị                                            | Owner                           | Hành vi                                    |
| ---------------------- | ----------------------------------------------------------- | ------------------------------- | ------------------------------------------ |
| Company Summary        | Tên, logo, ngành, quy mô, thông tin liên hệ                 | Module 05                       | Hiển thị Profile                           |
| Verification           | `verification_status`, request gần nhất, lịch sử theo quyền | Module 04                       | Liên kết sang màn hình Module 04           |
| Contacts               | Danh sách Contact và Primary Contact                        | Module 05                       | Xem chi tiết Contact                       |
| Relationship           | `relationship_status` hiện tại                              | Module 05                       | Career Center cập nhật theo permission     |
| Jobs                   | Số lượng/danh sách Job theo trạng thái                      | Module 06                       | Link sang Job detail/list                  |
| Applicants/Recruitment | Thống kê hoặc danh sách được cấp quyền                      | Module Application/Pipeline     | Link sang màn hình sở hữu dữ liệu          |
| Interviews/Results     | Tóm tắt theo quyền                                          | Module Interview                | Link sang chi tiết                         |
| Interactions           | Timeline/tóm tắt Interaction                                | Module 11                       | Link sang Interaction detail               |
| Follow-ups             | Task sắp đến hạn/quá hạn/đã hoàn thành theo quyền           | Module 11                       | Link sang Follow-up detail                 |
| Internal Notes         | Notes được phép xem                                         | Module sở hữu note đã được chốt | Chỉ hiển thị cho user nội bộ có permission |

**Main Flow**

1. Career Center mở Company 360° từ danh sách Company hoặc tìm kiếm Company.
2. Backend kiểm tra permission xem Company 360°.
3. Backend lấy Profile, Contact, Relationship từ Module 05.
4. Backend lấy verification summary và các số liệu cần thiết thông qua public contracts/read models của module sở hữu dữ liệu.
5. Backend chỉ trả các section mà người dùng có quyền xem.
6. Frontend hiển thị summary và liên kết đến trang chi tiết của module tương ứng.

**Business Rules**

- P0 chỉ yêu cầu Company 360° cho Career Center. Không mặc định Employer được xem toàn bộ Company 360° nội bộ.
- Employer có thể có dashboard riêng chỉ dành cho Company mình, không bao gồm internal notes hoặc thông tin ứng viên ngoài quyền.
- Một module không được gọi repository nội bộ của module khác hoặc truy vấn trực tiếp bảng do module khác sở hữu chỉ để tiện dựng màn hình.
- Nếu một service phụ trợ tạm lỗi, không được bịa/điền số liệu mặc định có vẻ như dữ liệu thật. Có thể trả section status/partial result nếu API design xác định rõ.
- Mọi liên kết phải kiểm tra quyền ở đích; biết URL/ID không đồng nghĩa có quyền truy cập.

**Acceptance Criteria**

- Company 360° hiển thị đúng thông tin tổng hợp và liên kết.
- Mỗi section chỉ trả dữ liệu trong quyền người dùng.
- Thao tác chi tiết được thực hiện ở module sở hữu dữ liệu.
- Employer không xem được Company 360° của Company khác hoặc private notes.

---

### 5.11. `FR-CRM-COMP-11` — Access-Controlled Internal/Private Notes

**Priority:** P0 về quyền truy cập; mô hình dữ liệu cần chốt  
**Actors:** Career Center và người nội bộ được cấp permission

**Phân định sở hữu**

- Nếu note là nội dung của Interaction hoặc Follow-up, Module 11 sở hữu CRUD, persistence và lifecycle; Module 05 chỉ hiển thị qua contract được phép.
- Nếu cần một loại Company note độc lập không gắn Interaction/Follow-up, phải quyết định entity, schema, permission và module owner trước khi triển khai. Không tự tạo bảng trong Module 05 mà chưa đồng bộ DB Architecture.

**Functional Requirement**

- Chỉ Career Center/người dùng nội bộ có permission được đọc private notes.
- Employer/Recruiter không được xem note qua endpoint notes, Company 360°, API export, search result hoặc response tổng hợp.
- Quyền đọc note được kiểm tra ở Backend cho mỗi request.
- Việc tạo/sửa/xóa note theo owner module; không quy định CRUD trong Module 05 nếu note thuộc Module 11.

**Security Acceptance Criteria**

- Employer/Recruiter gọi endpoint note trực tiếp nhận `403` hoặc response không tiết lộ sự tồn tại của tài nguyên theo chính sách API.
- Endpoint Company 360° không chứa private note với actor không được phép.
- Role System Admin không mặc nhiên được xem note.
- Nội dung note không bị ghi vào log kỹ thuật không cần thiết; Audit Log nên ghi action/resource/actor và metadata cần thiết, tránh lưu nguyên nội dung nhạy cảm nếu không có lý do.

---

## 6. DATA MODEL VÀ RÀNG BUỘC

### 6.1. Nguyên tắc dữ liệu

- Dùng Company entity hiện hữu; không tạo bản sao Company riêng cho CRM.
- Module 05 sở hữu các nghiệp vụ Company Profile, Contact và Relationship, nhưng các trường chung có thể nằm trong cùng bảng `companies` đã được Module 04 khởi tạo.
- Module 04 tạo liên kết Employer–Company ban đầu khi đăng ký. Module 05 quản lý Contact lifecycle theo schema đã thống nhất.
- Dữ liệu verification, Job, Application, Interview, Interaction, Follow-up, Notification và Audit Log vẫn thuộc module tương ứng.

### 6.2. `companies` — trường hiện hữu và phần cần đồng bộ

| Field                      | Vai trò                  | Trạng thái baseline                                                                               |
| -------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------- |
| `id`                       | Primary key              | Hiện hữu                                                                                          |
| `name`                     | Tên doanh nghiệp         | Hiện hữu                                                                                          |
| `tax_code`                 | Mã số thuế               | Nullable; UNIQUE nếu có giá trị theo Module 04                                                    |
| `email`                    | Email Company            | Hiện hữu                                                                                          |
| `phone`                    | Điện thoại               | Hiện hữu                                                                                          |
| `website`                  | Website                  | Hiện hữu                                                                                          |
| `address`                  | Địa chỉ                  | Hiện hữu                                                                                          |
| `description`              | Mô tả                    | Hiện hữu                                                                                          |
| `logo_file_id`             | Tham chiếu metadata file | Hiện hữu theo baseline Module 04                                                                  |
| `verification_status`      | Trạng thái xác minh      | Module 04 sở hữu; Module 05 read-only                                                             |
| `relationship_status`      | Phân loại quan hệ CRM    | Enum baseline có; Module 05 sở hữu nghiệp vụ cập nhật                                             |
| `industry`                 | Ngành                    | Được nhắc trong FR/profile nhưng chưa có trong schema đã nêu ở SRS Module 04; cần bổ sung DB spec |
| `company_size`             | Quy mô doanh nghiệp      | Được nhắc trong FR/profile nhưng chưa có trong schema đã nêu ở SRS Module 04; cần bổ sung DB spec |
| `created_at`, `updated_at` | Audit timestamps         | Hiện hữu                                                                                          |

> Không tự chọn enum/các khoảng quy mô cho `industry` và `company_size` trong tài liệu này. Cần quyết định kiểu dữ liệu và danh mục giá trị ở Database Architecture/API specification để UI, DB và validation dùng cùng một chuẩn.

### 6.3. `company_contacts` — Contact CRM

Các trường được nhắc trong baseline hiện tại:

| Field                      | Ý nghĩa                              | Ghi chú                                                             |
| -------------------------- | ------------------------------------ | ------------------------------------------------------------------- |
| `id`                       | Primary key                          | Cần tồn tại trong bảng triển khai                                   |
| `company_id`               | Company sở hữu Contact               | FK tới Company                                                      |
| `user_id`                  | Liên kết User nếu Contact có account | Module 04 hiện tạo liên kết Employer–Company ban đầu qua trường này |
| `full_name`                | Tên Contact                          | Bắt buộc theo schema hiện tại                                       |
| `email`                    | Email Contact                        | Bắt buộc theo schema hiện tại                                       |
| `phone`                    | Số điện thoại                        | Theo schema                                                         |
| `position`                 | Chức vụ                              | Theo schema                                                         |
| `is_primary`               | Đầu mối chính                        | Tối đa một Primary/Company                                          |
| `created_at`, `updated_at` | Timestamps                           | Theo schema                                                         |

**Điểm cần xử lý trước khi migration:** SRS Module 04 mô tả `company_contacts.user_id` là UNIQUE và dùng bản ghi này cho Ownership; đồng thời Module 05 cần hỗ trợ nhiều Contact, trong đó không phải Contact nào cũng nhất thiết là Account đăng nhập. Nếu schema hiện tại bắt buộc `user_id` NOT NULL và UNIQUE cho mọi Contact thì mô hình này có thể không đáp ứng nhiều Contact không có account. Cần chọn một phương án và cập nhật Database Architecture, ví dụ:

1. Cho phép `user_id` nullable, giữ UNIQUE khi có user liên kết; Contact CRM không có account vẫn hợp lệ; hoặc
2. Tách bảng liên kết User–Company/Company Membership khỏi bảng `company_contacts`; Contact là hồ sơ liên hệ độc lập.

Không triển khai workaround bằng cách tạo account giả cho mỗi Contact.

### 6.4. Primary Contact constraint

Đề xuất ràng buộc PostgreSQL (cần đồng bộ DB spec với định nghĩa active/inactive):

```sql
-- Ví dụ nếu bảng có cột is_active và mỗi Company chỉ có một Primary Contact active.
CREATE UNIQUE INDEX uq_company_contacts_primary_active
ON company_contacts (company_id)
WHERE is_primary = TRUE AND is_active = TRUE;
```

Nếu chưa có `is_active`, phải chốt cách biểu diễn deactivation trước khi dùng index này. Có thể dùng transaction để bỏ Primary cũ và đặt Primary mới, nhưng application logic đơn thuần không đủ chống mọi race condition.

### 6.5. Relationship history — đề xuất bổ sung

Baseline hiện xác định `relationship_status`, nhưng chưa xác nhận bảng lịch sử riêng. Khuyến nghị bổ sung entity `company_relationship_histories` hoặc cơ chế history tương đương nếu cần truy vấn timeline:

| Field đề xuất | Mục đích                        |
| ------------- | ------------------------------- |
| `id`          | ID lịch sử                      |
| `company_id`  | Company được cập nhật           |
| `old_status`  | Relationship trước khi thay đổi |
| `new_status`  | Relationship mới                |
| `changed_by`  | User Career Center thực hiện    |
| `changed_at`  | Thời điểm thay đổi              |
| `reason`      | Lý do tùy chọn                  |

Nếu chưa có entity này, tối thiểu cần Audit Event old/new status ở Module 15. Audit Log không nhất thiết thay thế hoàn toàn bảng nghiệp vụ history nếu màn hình cần truy vấn và lọc lịch sử Relationship thường xuyên.

### 6.6. Internal notes

Không khẳng định có bảng note riêng trong DB baseline. Nếu note thuộc Interaction/Follow-up, sử dụng entity và permission của Module 11. Nếu cần Company-level note độc lập, phải bổ sung entity/field rõ ràng vào Database Architecture sau khi chốt owner, visibility và retention.

---

## 7. API REQUIREMENTS — PROPOSED BASELINE

> Các endpoint dưới đây là đề xuất thiết kế để triển khai; cần thống nhất prefix, DTO, error schema và permission code với API Specification/Module 01. Không để endpoint Company CRM làm thay chức năng Module 04 hoặc module khác.

### 7.1. Employer/Recruiter — Company Profile

| Method & Path                                              | Mục đích                                    | FR               |
| ---------------------------------------------------------- | ------------------------------------------- | ---------------- |
| `GET /api/v1/companies/me/profile`                         | Xem Profile Company của người dùng hiện tại | `FR-CRM-COMP-01` |
| `PATCH /api/v1/companies/me/profile`                       | Cập nhật Profile của Company hiện tại       | `FR-CRM-COMP-02` |
| `GET /api/v1/companies/me/contacts`                        | Danh sách Contact của Company hiện tại      | `FR-CRM-COMP-03` |
| `POST /api/v1/companies/me/contacts`                       | Tạo Contact                                 | `FR-CRM-COMP-04` |
| `GET /api/v1/companies/me/contacts/:contactId`             | Chi tiết Contact của Company hiện tại       | `FR-CRM-COMP-03` |
| `PATCH /api/v1/companies/me/contacts/:contactId`           | Cập nhật Contact                            | `FR-CRM-COMP-05` |
| `POST /api/v1/companies/me/contacts/:contactId/deactivate` | Vô hiệu hóa Contact (nếu được chốt)         | `FR-CRM-COMP-06` |
| `PATCH /api/v1/companies/me/contacts/:contactId/primary`   | Đặt Contact làm Primary                     | `FR-CRM-COMP-07` |

### 7.2. Career Center — Company CRM

| Method & Path                                         | Mục đích                                     | FR                                 |
| ----------------------------------------------------- | -------------------------------------------- | ---------------------------------- |
| `GET /api/v1/crm/companies`                           | Danh sách/tìm kiếm Company CRM có pagination | `FR-CRM-COMP-01`, `FR-CRM-COMP-10` |
| `GET /api/v1/crm/companies/:companyId/profile`        | Xem Profile                                  | `FR-CRM-COMP-01`                   |
| `GET /api/v1/crm/companies/:companyId/contacts`       | Xem Contact                                  | `FR-CRM-COMP-03`                   |
| `GET /api/v1/crm/companies/:companyId/relationship`   | Xem Relationship                             | `FR-CRM-COMP-08`                   |
| `PATCH /api/v1/crm/companies/:companyId/relationship` | Cập nhật Relationship                        | `FR-CRM-COMP-09`                   |
| `GET /api/v1/crm/companies/:companyId/360`            | Company 360° summary + authorized links      | `FR-CRM-COMP-10`                   |

### 7.3. Internal Notes

Không đề xuất endpoint CRUD note riêng ở Module 05 cho đến khi chốt owner:

- Nếu note thuộc Module 11, dùng endpoint/contract của Module 11 và áp dụng internal-only permission.
- Module 05 có thể yêu cầu Module 11 cung cấp notes/timeline đã lọc theo quyền để render trong Company 360°.
- Không được trả note qua endpoint Employer Profile hoặc Contact.

### 7.4. HTTP status đề xuất

| HTTP                       | Trường hợp                                                              |
| -------------------------- | ----------------------------------------------------------------------- |
| `200 OK`                   | GET/PATCH thành công                                                    |
| `201 Created`              | Tạo Contact thành công                                                  |
| `400 Bad Request`          | DTO sai, enum không hợp lệ, field không được phép                       |
| `401 Unauthorized`         | Chưa xác thực                                                           |
| `403 Forbidden`            | Không có permission hoặc không có Ownership                             |
| `404 Not Found`            | Resource không tồn tại hoặc được ẩn theo chính sách chống dò ID         |
| `409 Conflict`             | Unique constraint, Primary Contact conflict, dữ liệu đồng thời xung đột |
| `422 Unprocessable Entity` | Dữ liệu đúng cú pháp nhưng không thỏa business rule                     |
| `500/503`                  | Lỗi hệ thống/phụ thuộc module; response không được lộ nội bộ            |

### 7.5. Permission code đề xuất

| Permission code               | Mô tả                                          | Role dự kiến                              |
| ----------------------------- | ---------------------------------------------- | ----------------------------------------- |
| `company.profile.read_own`    | Xem Profile Company mình                       | Employer/Recruiter                        |
| `company.profile.update_own`  | Cập nhật Profile Company mình                  | Employer/Recruiter                        |
| `company.contact.read_own`    | Xem Contact Company mình                       | Employer/Recruiter                        |
| `company.contact.manage_own`  | Tạo/sửa/vô hiệu hóa Contact Company mình       | Employer/Recruiter                        |
| `company.crm.read`            | Xem Company CRM                                | Career Center                             |
| `company.relationship.read`   | Xem Relationship                               | Career Center; Employer read-only nếu bật |
| `company.relationship.update` | Cập nhật Relationship                          | Career Center                             |
| `company.360.read`            | Xem Company 360°                               | Career Center                             |
| `company.internal_note.read`  | Đọc private note nội bộ                        | Career Center/người nội bộ được cấp quyền |
| `company.support_access`      | Hỗ trợ truy cập Company CRM nếu được phê duyệt | Không gán mặc định; cần quy trình rõ      |

> Permission code là đề xuất. Cần đồng bộ seed RBAC và naming convention với Module 01 trước khi triển khai.

---

## 8. AUTHORIZATION FLOW

```text
HTTP Request
    │
    ▼
Authentication Guard ───────────────► 401 nếu chưa xác thực
    │
    ▼
RBAC / Permission Guard ─────────────► 403 nếu không có permission
    │
    ▼
Ownership / Scope Check
    ├── Employer/Recruiter: Company gắn với currentUser
    └── Career Center: phạm vi CRM theo permission
    │
    ▼
Field Allowlist + Input Validation
    │
    ▼
Business Rule / State-independent checks
    │
    ▼
Application Use Case / Transaction
    │
    ├── Persist dữ liệu thuộc Module 05
    ├── Gọi public contract của module khác nếu cần
    └── Phát Audit Event ─────────────► Module 15
```

### 8.1. Ownership requirements

- Không tin `companyId`, `userId`, `role`, `verification_status`, `relationship_status` do Client gửi để quyết định quyền.
- Với Employer/Recruiter, suy ra Company được phép thao tác từ `currentUser` và liên kết ownership/membership đã được xác thực.
- Nếu một User có thể gắn nhiều Company trong tương lai, API `/companies/me` phải xử lý rõ Company context; không giả định một user luôn chỉ có một Company nếu DB/baseline chưa đảm bảo điều đó.
- Mọi endpoint Contact phải kiểm tra Contact thuộc Company được phép, không chỉ kiểm tra Contact ID tồn tại.
- Mọi link từ Company 360° đến module khác phải được kiểm tra quyền lại tại endpoint đích.

### 8.2. Field-level authorization

- Profile PATCH chỉ nhận các field trong allowlist.
- Không nhận `verification_status` hoặc `relationship_status` từ Employer/Recruiter.
- Career Center chỉ cập nhật Relationship qua endpoint chuyên biệt.
- Internal notes phải lọc theo permission trước khi tạo response; không lấy toàn bộ dữ liệu rồi chỉ ẩn trên React.

---

## 9. TRANSACTION, CONCURRENCY VÀ AUDIT

| Nghiệp vụ              | Yêu cầu toàn vẹn                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------- |
| Update Company Profile | Validate allowlist; cập nhật trường Profile được phép; phát Audit Event                 |
| Create Contact         | Company ownership check + tạo Contact; bảo vệ constraint Primary nếu được chọn          |
| Update Contact         | Kiểm tra Contact thuộc Company; không đổi Company/User link ngoài workflow              |
| Change Primary Contact | Bỏ Primary cũ và đặt Primary mới nguyên tử; DB constraint chống race condition          |
| Deactivate Contact     | Giữ lịch sử; không xóa Account hoặc dữ liệu module khác                                 |
| Update Relationship    | Kiểm tra old status, ghi new status và Audit Event; history table nếu được chốt         |
| Company 360°           | Tổng hợp read-only qua contract/read model; không có transaction ghi xuyên nhiều module |

Nguyên tắc:

- Transaction chỉ bao quanh thay đổi cần atomicity; không giữ transaction trong lúc gọi dịch vụ chậm hoặc upload file.
- Việc ghi `activity_logs` thuộc Module 15. Module 05 phát event/contract; không ghi trực tiếp bảng Audit Log.
- Nếu yêu cầu Audit Event không được mất khi transaction thành công, cần thống nhất cơ chế phát sau commit hoặc transactional outbox với kiến trúc chung.
- Không dùng Company 360° làm lý do để cập nhật trực tiếp bảng của Module 04/06/08–11.
- Xử lý concurrent update bằng DB constraints và optimistic/pessimistic locking khi phù hợp; không chỉ dựa vào kiểm tra UI.

### 9.1. Audit actions đề xuất

| Action                        | Resource                           | Dữ liệu audit cần thiết                                                     |
| ----------------------------- | ---------------------------------- | --------------------------------------------------------------------------- |
| `UPDATE_COMPANY_PROFILE`      | `COMPANY`                          | Actor, Company ID, danh sách field thay đổi, old/new values theo chính sách |
| `CREATE_COMPANY_CONTACT`      | `COMPANY_CONTACT`                  | Actor, Company ID, Contact ID                                               |
| `UPDATE_COMPANY_CONTACT`      | `COMPANY_CONTACT`                  | Actor, Contact ID, field changes                                            |
| `DEACTIVATE_COMPANY_CONTACT`  | `COMPANY_CONTACT`                  | Actor, Contact ID, thời điểm và trạng thái                                  |
| `SET_PRIMARY_COMPANY_CONTACT` | `COMPANY_CONTACT`                  | Primary cũ/mới, Company ID                                                  |
| `UPDATE_COMPANY_RELATIONSHIP` | `COMPANY`                          | Old/new relationship status, actor, timestamp, reason nếu có                |
| `READ_INTERNAL_NOTE`          | Note resource (nếu policy yêu cầu) | Chỉ ghi metadata cần thiết; tránh log nội dung note                         |

Các action trên là tên đề xuất và cần đồng bộ enum/action catalog của Module 15.

---

## 10. NON-FUNCTIONAL REQUIREMENTS

| ID                | Yêu cầu                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| `NFR-CRM-COMP-01` | Tất cả authorization, Ownership và field-level authorization phải được enforce ở Backend.                            |
| `NFR-CRM-COMP-02` | API danh sách Company/Contact hỗ trợ pagination; giới hạn page size và filter/sort allowlist.                        |
| `NFR-CRM-COMP-03` | Company Profile và Contact response chỉ trả dữ liệu cần thiết cho actor hiện tại.                                    |
| `NFR-CRM-COMP-04` | Private notes không được lộ qua endpoint trực tiếp, Company 360°, search, export hoặc log kỹ thuật.                  |
| `NFR-CRM-COMP-05` | Các thao tác Profile/Contact/Relationship quan trọng có Audit Event theo chuẩn Module 15.                            |
| `NFR-CRM-COMP-06` | Primary Contact constraint phải được bảo vệ khi có request đồng thời.                                                |
| `NFR-CRM-COMP-07` | Company 360° không phụ thuộc vào quyền truy cập repository nội bộ của module khác; dùng public contracts/read model. |
| `NFR-CRM-COMP-08` | Lỗi từ module phụ thuộc phải được xử lý rõ; không trả dữ liệu giả hoặc trạng thái mặc định gây hiểu nhầm.            |
| `NFR-CRM-COMP-09` | Controller chỉ điều phối request/response; business rules nằm trong application/domain layer.                        |
| `NFR-CRM-COMP-10` | Có unit/integration tests cho RBAC, Ownership, field allowlist, Primary Contact và internal-note privacy.            |
| `NFR-CRM-COMP-11` | Company CRM core hoạt động độc lập với AI, email automation và tích hợp CRM bên ngoài.                               |
| `NFR-CRM-COMP-12` | Dữ liệu lịch sử không bị xóa dây chuyền khi Contact được deactivate.                                                 |

---

## 11. USE CASE MAP

| UC ID đề xuất    | Use Case                    | Actor                                  | FR               |
| ---------------- | --------------------------- | -------------------------------------- | ---------------- |
| `UC-CRM-COMP-01` | View Own Company Profile    | Employer/Recruiter                     | `FR-CRM-COMP-01` |
| `UC-CRM-COMP-02` | Update Own Company Profile  | Employer/Recruiter                     | `FR-CRM-COMP-02` |
| `UC-CRM-COMP-03` | View Company Contacts       | Employer/Recruiter, Career Center      | `FR-CRM-COMP-03` |
| `UC-CRM-COMP-04` | Create Company Contact      | Employer/Recruiter                     | `FR-CRM-COMP-04` |
| `UC-CRM-COMP-05` | Update Company Contact      | Employer/Recruiter                     | `FR-CRM-COMP-05` |
| `UC-CRM-COMP-06` | Deactivate Company Contact  | Employer/Recruiter                     | `FR-CRM-COMP-06` |
| `UC-CRM-COMP-07` | Set Primary Contact         | Employer/Recruiter                     | `FR-CRM-COMP-07` |
| `UC-CRM-COMP-08` | View Company Relationship   | Career Center                          | `FR-CRM-COMP-08` |
| `UC-CRM-COMP-09` | Update Company Relationship | Career Center                          | `FR-CRM-COMP-09` |
| `UC-CRM-COMP-10` | View Company 360°           | Career Center                          | `FR-CRM-COMP-10` |
| `UC-CRM-COMP-11` | View Internal Notes         | Career Center/authorized internal user | `FR-CRM-COMP-11` |

> Các mã `FR-CRM-COMP-*` và `UC-CRM-COMP-*` là mã phân rã trong SRS Module 05, không thay thế mã FR nguồn của Functional Requirements v1.0.

---

## 12. ACCEPTANCE TEST MATRIX

| Test ID          | Scenario                                                      | Expected Result                                                                                          |
| ---------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `TC-CRM-COMP-01` | Employer A xem Profile Company A                              | `200`; trả đúng dữ liệu được phép                                                                        |
| `TC-CRM-COMP-02` | Employer A xem Profile Company B                              | `403` hoặc `404` theo chính sách tài nguyên                                                              |
| `TC-CRM-COMP-03` | Career Center xem Profile                                     | Thành công; dữ liệu read-only                                                                            |
| `TC-CRM-COMP-04` | Career Center gọi PATCH Company Profile                       | `403` trong Module 05                                                                                    |
| `TC-CRM-COMP-05` | Employer cập nhật Profile Company mình với field hợp lệ       | Thành công; phát Audit Event                                                                             |
| `TC-CRM-COMP-06` | Client gửi `verification_status=APPROVED` trong Profile PATCH | Bị từ chối/bỏ qua; không thay đổi verification state                                                     |
| `TC-CRM-COMP-07` | Client gửi `relationship_status=PARTNER` trong Profile PATCH  | Bị từ chối/bỏ qua; không thay đổi Relationship                                                           |
| `TC-CRM-COMP-08` | Employer A xem Contact Company B                              | `403` hoặc `404`                                                                                         |
| `TC-CRM-COMP-09` | Employer tạo Contact hợp lệ thuộc Company mình                | `201`; Contact được gắn đúng Company                                                                     |
| `TC-CRM-COMP-10` | Employer gửi `company_id` của Company khác khi tạo Contact    | Backend không dùng giá trị này để vượt Ownership; request bị từ chối hoặc Company được suy ra từ context |
| `TC-CRM-COMP-11` | Career Center tạo/sửa Contact                                 | `403` theo lựa chọn nghiệp vụ hiện tại                                                                   |
| `TC-CRM-COMP-12` | Đặt hai Contact cùng Primary trong một Company                | DB/application ngăn vi phạm; chỉ tối đa một Primary                                                      |
| `TC-CRM-COMP-13` | Hai request đồng thời đặt Primary                             | Không để lại hai Primary; một request có thể nhận `409`                                                  |
| `TC-CRM-COMP-14` | Deactivate Contact đã có Interaction                          | Contact ngừng hoạt động; lịch sử Interaction vẫn còn                                                     |
| `TC-CRM-COMP-15` | Deactivate Contact có liên kết Account                        | Account không bị xóa tự động                                                                             |
| `TC-CRM-COMP-16` | Employer gọi Update Relationship                              | `403`                                                                                                    |
| `TC-CRM-COMP-17` | Career Center cập nhật Relationship bằng enum hợp lệ          | Thành công; phát Audit Event old/new                                                                     |
| `TC-CRM-COMP-18` | Career Center cập nhật Relationship bằng enum sai             | `400`                                                                                                    |
| `TC-CRM-COMP-19` | Company được APPROVED nhưng Relationship là NEW               | Không tự động đổi thành PARTNER                                                                          |
| `TC-CRM-COMP-20` | Job chuyển sang PUBLISHED                                     | Relationship không tự đổi thành RECRUITING                                                               |
| `TC-CRM-COMP-21` | Career Center mở Company 360°                                 | Hiển thị summary và link sang module sở hữu dữ liệu                                                      |
| `TC-CRM-COMP-22` | Employer cố truy cập Company 360° nội bộ của Company khác     | Bị từ chối                                                                                               |
| `TC-CRM-COMP-23` | Employer gọi endpoint private note trực tiếp                  | `403`/`404`; không lộ note                                                                               |
| `TC-CRM-COMP-24` | Employer xem Company 360°/summary được phép                   | Không chứa private notes                                                                                 |
| `TC-CRM-COMP-25` | System Admin không có `company.support_access` đọc note       | Bị từ chối                                                                                               |
| `TC-CRM-COMP-26` | Module phụ thuộc Company 360° bị lỗi                          | UI/API thể hiện lỗi/partial result rõ ràng, không bịa dữ liệu                                            |
| `TC-CRM-COMP-27` | Update Profile thành công                                     | Audit Event được phát và Module 15 persist theo contract                                                 |
| `TC-CRM-COMP-28` | Relationship update thành công                                | Lưu trạng thái mới và có audit; history table nếu đã triển khai                                          |
| `TC-CRM-COMP-29` | Contact list lớn                                              | Pagination hoạt động, không trả toàn bộ dữ liệu vô hạn                                                   |
| `TC-CRM-COMP-30` | Schema chưa bổ sung `industry`/`company_size`                 | Không giả định các field đã tồn tại; implementation phải chờ DB contract được đồng bộ                    |

---

## 13. TRACEABILITY MATRIX

| Requirement SRS                        | Source FR / Baseline                                                               | Entity/Module                                                                                  | Actor                                  | Priority            |
| -------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------- |
| `FR-CRM-COMP-01` View Profile          | `FR-COM-03`                                                                        | `companies`; Module 05 + read-only Module 04 fields                                            | Employer, Career Center                | P0                  |
| `FR-CRM-COMP-02` Update Profile        | `FR-COM-03`                                                                        | `companies`, `files`                                                                           | Employer                               | P0                  |
| `FR-CRM-COMP-03` View Contacts         | `FR-COM-04`                                                                        | `company_contacts`                                                                             | Employer, Career Center                | P0                  |
| `FR-CRM-COMP-04` Create Contact        | `FR-COM-04`                                                                        | `company_contacts`                                                                             | Employer                               | P0                  |
| `FR-CRM-COMP-05` Update Contact        | `FR-COM-04`                                                                        | `company_contacts`                                                                             | Employer                               | P0                  |
| `FR-CRM-COMP-06` Deactivate Contact    | `FR-COM-04`; đề xuất bảo toàn history                                              | `company_contacts` (cần active/deleted marker nếu chọn soft delete)                            | Employer                               | P0, cần chốt schema |
| `FR-CRM-COMP-07` Primary Contact       | `FR-COM-04`                                                                        | `company_contacts`, unique constraint/index                                                    | Employer                               | P0                  |
| `FR-CRM-COMP-08` View Relationship     | `FR-CRM-03`                                                                        | `companies.relationship_status`                                                                | Career Center                          | P0                  |
| `FR-CRM-COMP-09` Update Relationship   | `FR-CRM-03`                                                                        | `companies.relationship_status`, Audit Log/history                                             | Career Center                          | P0                  |
| `FR-CRM-COMP-10` Company 360°          | `FR-COM-05`                                                                        | Company Profile + read contracts từ Module 04, 06, Application, Pipeline, Interview, Module 11 | Career Center                          | P0                  |
| `FR-CRM-COMP-11` Internal Notes Access | `FR-CRM-01/02` nếu note thuộc Interaction/Follow-up; lựa chọn nội bộ đã thống nhất | Module 11 hoặc entity cần chốt                                                                 | Career Center/authorized internal user | P0 access control   |
| Audit Events                           | `FR-ADM-01`, `FR-X-04`                                                             | Module 15 sở hữu `activity_logs`                                                               | System                                 | P0                  |

---

## 14. DEPENDENCIES VÀ CONTRACTS

```text
Module 01 — Authentication & RBAC
       │ Auth Guard, User, Role, Permission
       ▼
Module 05 — Company CRM
       ├── Company Profile / Contact / Relationship
       ├── Company 360° aggregator
       │      ├── Module 04: Company verification summary / public policy data
       │      ├── Module 06: Job summary and links
       │      ├── Application/Pipeline/Interview: authorized recruitment summary
       │      └── Module 11: Interaction/Follow-up/private notes as authorized
       └── Audit Event ───────────────────────────────► Module 15
```

### Required dependencies

- Module 01 — Authentication & RBAC.
- Module 04 — Company entity reference, verification state read-only, ownership/bootstrap-link contract as defined.
- File Storage — logo metadata/authorization if logo upload is supported.
- Module 06 and recruitment modules — Company 360° summaries/links.
- Module 11 — Interaction, Follow-up and internal notes if these are the selected owners.
- Module 15 — Audit Event persistence.

### Không dependency

- SSO, mandatory OTP/email verification, mandatory email invitation.
- AI/RAG/semantic matching/recommendation.
- External CRM/marketing automation.
- External company registry/tax-code lookup.

---

## 15. OPEN QUESTIONS / DESIGN DECISIONS CẦN CHỐT

| ID          | Vấn đề                                                                                                                                   | Đề xuất                                                                                                         | Mức ảnh hưởng                                  |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `OQ-CRM-01` | Schema `companies` thiếu `industry`, `company_size` dù FR/profile yêu cầu                                                                | Bổ sung Database Architecture và migration; chốt kiểu dữ liệu/danh mục trước API/UI                             | Cao — cần xử lý trước implementation Profile   |
| `OQ-CRM-02` | `company_contacts.user_id` hiện được dùng làm ownership link, có thể UNIQUE/NOT NULL, nhưng Module 05 cần nhiều Contact không có account | Tách Company Membership khỏi Contact hoặc cho phép `user_id` nullable + UNIQUE khi có giá trị                   | Cao — ảnh hưởng ERD, Ownership và CRUD Contact |
| `OQ-CRM-03` | Contact delete policy                                                                                                                    | Khuyến nghị deactivate/soft delete nếu đã có history; cần field/schema active state                             | Trung bình/Cao                                 |
| `OQ-CRM-04` | Primary Contact constraint                                                                                                               | Dùng DB partial unique index và transaction; cần xác định xử lý khi Contact primary bị deactivate               | Cao — toàn vẹn dữ liệu                         |
| `OQ-CRM-05` | Company `APPROVED` đổi `name`/`tax_code`                                                                                                 | Không tự reset verification; cần quyết định có flag review, tạo request mới hay Career Center xử lý thủ công    | Cao — liên quan Module 04                      |
| `OQ-CRM-06` | Relationship history                                                                                                                     | Khuyến nghị bảng history riêng nếu UI cần timeline; nếu không, Audit Log old/new status là tối thiểu            | Trung bình                                     |
| `OQ-CRM-07` | Relationship transition graph                                                                                                            | MVP cho phép Career Center chọn enum hợp lệ; không áp đặt transition graph/automation cho đến khi có quyết định | Trung bình                                     |
| `OQ-CRM-08` | Internal notes entity owner                                                                                                              | Nếu note gắn Interaction/Follow-up, Module 11 sở hữu; nếu note độc lập cần chốt owner/schema/retention          | Cao về privacy và ranh giới module             |
| `OQ-CRM-09` | Employer access vào Company 360°                                                                                                         | P0 chỉ Career Center có Company 360° nội bộ; Employer có Company dashboard riêng                                | Trung bình                                     |
| `OQ-CRM-10` | Career Center sửa Profile/Contact?                                                                                                       | Đã chốt cho Module 05: chỉ xem; không cấp write permission                                                      | Đã chốt theo lựa chọn nghiệp vụ                |
| `OQ-CRM-11` | System Admin hỗ trợ truy cập dữ liệu CRM                                                                                                 | Không cấp mặc định; nếu cần, tạo permission, scope, audit và quy trình riêng                                    | Trung bình                                     |
| `OQ-CRM-12` | Company profile fields P1 (culture/benefits/environment/social links)                                                                    | Để ngoài P0; bổ sung khi scope/DB được cập nhật                                                                 | Thấp cho MVP                                   |
| `OQ-CRM-13` | Tên permission code và endpoint prefix                                                                                                   | Đồng bộ convention của Module 01 và API Specification                                                           | Trung bình                                     |
| `OQ-CRM-14` | Quy tắc email Company/Contact uniqueness                                                                                                 | Không tự áp UNIQUE mới ngoài baseline; cần chốt theo nghiệp vụ và DB                                            | Trung bình                                     |
| `OQ-CRM-15` | Company 360° partial failure/caching                                                                                                     | Định nghĩa timeout, partial response và freshness trong Technical Design                                        | Trung bình                                     |

---

## 16. DEFINITION OF DONE

Module 05 được coi là sẵn sàng nghiệm thu P0 khi:

- [ ] Employer/Recruiter xem và cập nhật được Company Profile của Company mình.
- [ ] Career Center xem được Company Profile nhưng không sửa Profile trong Module 05.
- [ ] Profile API không thể cập nhật `verification_status` hoặc `relationship_status` trái quyền.
- [ ] Employer/Recruiter xem, tạo, sửa và xử lý Contact theo quyền/Ownership.
- [ ] Contact không bị nhầm với Account đăng nhập; không xóa Account hoặc lịch sử CRM dây chuyền.
- [ ] Ràng buộc tối đa một Primary Contact/Company được bảo vệ ở DB/application.
- [ ] Career Center cập nhật được `relationship_status`; actor khác không được cập nhật.
- [ ] Relationship không tự động thay đổi theo Company verification hoặc Job lifecycle.
- [ ] Company 360° hiển thị tổng hợp và liên kết đến module sở hữu dữ liệu, không duplicate CRUD.
- [ ] Internal/private notes không lộ qua API, Company 360°, search hoặc response của Employer.
- [ ] Các thay đổi quan trọng phát Audit Event theo contract Module 15.
- [ ] Unit/integration tests bao phủ RBAC, Ownership, field-level authorization, Primary Contact, Relationship và private-note privacy.
- [ ] Database Architecture đã giải quyết `industry`, `company_size`, Contact–User relationship, soft delete và Primary Contact constraint trước khi triển khai đầy đủ.
- [ ] Các Open Questions ảnh hưởng đến schema/permission đã được quyết định hoặc được ghi nhận là chưa thuộc phạm vi nghiệm thu.

---

## PHỤ LỤC A — TÓM TẮT QUYẾT ĐỊNH NGHIỆP VỤ

| Chủ đề                  | Quyết định baseline                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------ |
| Company Profile         | Employer/Recruiter tự sửa Company của mình; Career Center chỉ xem trong Module 05                      |
| Verification status     | Module 04 sở hữu; Profile PATCH không được sửa                                                         |
| Contact                 | Employer/Recruiter quản lý Contact của Company mình; Career Center chỉ xem                             |
| Contact vs Account      | Là hai khái niệm riêng; Contact không tự động cần Account                                              |
| Primary Contact         | Tối đa một Contact chính/Company                                                                       |
| Contact delete          | Khuyến nghị deactivate/soft delete nếu có lịch sử; cần đồng bộ schema                                  |
| Relationship status     | Chỉ Career Center cập nhật                                                                             |
| Relationship values     | `NEW`, `POTENTIAL`, `ACTIVE`, `RECRUITING`, `PARTNER`, `INACTIVE`                                      |
| Relationship automation | Không tự đổi theo verification/job/application                                                         |
| Company 360°            | Màn hình tổng hợp và liên kết; Career Center là actor P0 chính                                         |
| Internal notes          | Chỉ Career Center/người nội bộ được cấp quyền; owner là Module 11 nếu note thuộc Interaction/Follow-up |
| System Admin            | Không mặc nhiên được đọc/sửa mọi business data                                                         |
| Audit                   | Module 05 phát event; Module 15 persist Audit Log                                                      |
| Scope                   | Không thêm AI, CRM automation hoặc tích hợp ngoài vào P0                                               |

## PHỤ LỤC B — GHI CHÚ TƯƠNG THÍCH BASELINE

1. Mã FR trong tài liệu này là mã phân rã cho SRS Module 05. Traceability về mã nguồn `FR-COM-03`, `FR-COM-04`, `FR-COM-05`, `FR-CRM-01`, `FR-CRM-02`, `FR-CRM-03` được thể hiện ở mục 13.
2. Module 04 vẫn là nguồn sở hữu verification lifecycle và public company status policy. Module 05 không được dùng Company CRM để bypass Company Status Gate của Module 06.
3. Database schema có thể cần cập nhật để hỗ trợ đúng nghiệp vụ nhiều Contact, Contact không có Account, `industry`, `company_size`, soft delete và Relationship history. Các thay đổi này phải được phản ánh trong Database Architecture và migrations trước khi coi là implementation baseline.
4. Endpoint/permission/audit action được nêu là proposed baseline, cần đồng bộ với convention chung của dự án.
