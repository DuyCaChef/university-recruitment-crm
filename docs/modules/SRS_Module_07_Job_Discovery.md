# SRS MODULE 07 --- JOB DISCOVERY

**Mã tài liệu:** `CRM-SRS-JDISC-07`\
**Dự án:** Web CRM Sinh viên -- Doanh nghiệp\
**Module:** `07 — Job Discovery`\
**Phiên bản:** `1.1.0 (BACKEND SYNCHRONIZED)`\
**Priority:** `P0 (Job Discovery Core) + P1 (Bookmark)`\
**Trạng thái:** `Backend P0/P1, unit test service và Frontend UI (/student/jobs, /student/jobs/:jobId, /student/saved-jobs) đã triển khai; kiểm thử tích hợp/Postman, E2E và nút Ứng tuyển (Module 08) chưa triển khai`\
**CSDL:** PostgreSQL 16\
**ORM/Data Access:** Prisma

> **Baseline:** Tài liệu được xây dựng dựa trên Scope v1.1, Functional Requirements, tài liệu chốt luồng/nghiệp vụ, Technical Architecture và Database Architecture Specification của Web CRM. Module này đặc tả nghiệp vụ Job Discovery thuộc phạm vi MVP; không mở rộng sang các chức năng ngoài scope như AI matching, semantic search, multi-university.

### Lịch sử hiệu chỉnh

| Phiên bản | Nội dung |
| --- | --- |
| `1.1.0` | Đồng bộ Backend thực tế sau `TASK-S3-08`, `TASK-S3-09`, lọc `salaryMin`/`salaryMax`, endpoint `GET /api/v1/jobs/companies` và unit test `job-discovery.service.spec.ts`; đánh dấu riêng phần Postman/E2E và Frontend chưa thực hiện. |

---

## 1. TỔNG QUAN VÀ MỤC TIÊU

### 1.1. Mục đích

Module Job Discovery chịu trách nhiệm giúp sinh viên tìm kiếm, khám phá và xem các cơ hội việc làm do doanh nghiệp đăng tuyển trên hệ thống. Module nằm giữa dữ liệu tuyển dụng do Module 06 (Job Management) quản lý và nhu cầu tìm việc của sinh viên.

Module tập trung vào việc truy vấn, lọc, sắp xếp và hiển thị Job phù hợp, **không chịu trách nhiệm tạo hoặc phê duyệt tin tuyển dụng** (đó là nhiệm vụ của Module 06).

### 1.2. Mục tiêu thiết kế

```text
                       MODULE 07
                   JOB DISCOVERY
                         │
        ┌────────────────┼────────────────┐
        │                │                │
    Job Listing      Search/Filter    Job Detail
        │                │                │
   Public Jobs      Query & Match    Rich Content
        │                │                │
        └────────────────┼────────────────┘
                         │
                    Student
                    (Employer/Recruiter - tra cứu công khai)
                    (Career Center - tra cứu công khai)
```

### 1.3. Nguyên tắc

- Module 07 chỉ hiển thị Job đủ điều kiện công khai (status = PUBLISHED, chưa hết hạn, Company đủ điều kiện).
- Không tự ý sửa trạng thái Job hoặc truy cập trực tiếp repository nội bộ của Module 06.
- Việc đọc dữ liệu phải thông qua hợp đồng truy vấn công khai (public contract) do Module 06 cung cấp.
- Backend là nơi thực thi tất cả điều kiện lọc và xác minh quyền hiển thị.
- Bookmark Job là chức năng P1; không bắt buộc để nghiệm thu P0.
- Module 08 (Application) phải tự kiểm tra lại trạng thái Job khi tạo Application, không chỉ dựa vào kết quả truy vấn từ Module 07.

---

## 2. PHẠM VI MODULE

### 2.1. In Scope (P0)

| Mã            | Chức năng                   | Priority |
| ------------- | --------------------------- | -------- |
| `FR-JDISC-01` | Xem danh sách Job công khai | P0       |
| `FR-JDISC-02` | Tìm Job theo từ khóa        | P0       |
| `FR-JDISC-03` | Lọc Job theo tiêu chí       | P0       |
| `FR-JDISC-04` | Sắp xếp kết quả             | P0       |
| `FR-JDISC-05` | Phân trang kết quả          | P0       |
| `FR-JDISC-06` | Xem chi tiết Job công khai  | P0       |

### 2.2. In Scope (P1)

| Mã            | Chức năng                        | Priority |
| ------------- | -------------------------------- | -------- |
| `FR-JDISC-07` | Bookmark Job (lưu Job yêu thích) | P1       |
| `FR-JDISC-08` | Bỏ Bookmark Job                  | P1       |
| `FR-JDISC-09` | Xem danh sách Job đã Bookmark    | P1       |

### 2.3. Out of Scope

Các chức năng sau không thuộc phạm vi MVP của Module 07:

- AI-powered matching hoặc recommendation Job.
- Semantic search hoặc full-text search phức tạp.
- Major (ngành học) làm bộ lọc do chưa có quan hệ Job–Major rõ ràng; chốt đưa vào P0 khi có dữ liệu.
- Subscription hoặc notification khi Job mới được tạo.
- Export danh sách Job.
- Multi-language hoặc multi-university.

> **Lưu ý:** Work Mode (hình thức làm việc) là **bộ lọc P0 YÊU CẦU** bổ sung schema. Xem phần 4.3 và 5.1 để biết chi tiết bổ sung trường `work_mode` vào bảng `jobs`.

---

## 3. ACTOR VÀ TRÁCH NHIỆM

| Actor                      | Quyền/Trách nhiệm                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| **Guest (chưa đăng nhập)** | **Không được xem danh sách hay chi tiết Job** — yêu cầu đăng nhập (BR-JDISC-23)                     |
| **Student**                | Tìm kiếm, lọc, xem danh sách và chi tiết Job; Bookmark job (P1)                                     |
| **Employer/Recruiter**     | Có thể tra cứu Job công khai (sau khi đăng nhập); việc xem Job nội bộ của công ty sử dụng Module 06 |
| **Career Center**          | Có thể tra cứu Job công khai (sau khi đăng nhập); hàng đợi duyệt thuộc Module 06                    |
| **System Admin** (mã role trong DB/`seed.ts`: **`ADMIN`**) | Có quyền tìm kiếm công khai theo quyền `JOB_SEARCH`; không nhận quyền Bookmark                                  |

> **Quyết định chốt #4 (XONG):** Guest yêu cầu đăng nhập mới được xem Job Discovery. Bookmark luôn yêu cầu Student đăng nhập (BR-JDISC-15).

### Nguyên tắc phân quyền

1. Backend phải kiểm tra quyền, không chỉ ẩn nút/trang ở frontend.
2. Job chưa được công bố không được xuất hiện trong kết quả tìm kiếm công khai.
3. Không trả về dữ liệu nội bộ của doanh nghiệp hoặc thông tin ứng viên.
4. Quyền xem Job công khai không đồng nghĩa với quyền chỉnh sửa, duyệt hoặc đóng Job.
5. **Job Discovery là chức năng khám phá Job công khai, không phải giao diện quản lý tất cả Job trong hệ thống.**

---

## 4. MÔ HÌNH DỮ LIỆU VÀ RANH GIỚI SỞ HỮU

### 4.1. Dữ liệu Job Discovery sử dụng

| Dữ liệu                              | Module sở hữu           | Module 07 sử dụng như thế nào   |
| ------------------------------------ | ----------------------- | ------------------------------- |
| Job và trạng thái Job                | Module 06               | Truy vấn qua public contract    |
| `employment_type`                    | Module 06               | Lọc loại hình công việc         |
| `work_mode`                          | Module 06 (đã bổ sung ở `TASK-S3-04`) | Lọc hình thức làm việc          |
| `location`, `deadline`, `created_at` | Module 06               | Lọc và sắp xếp                  |
| Job Skills                           | Module 06               | Lọc theo kỹ năng                |
| Tên, logo, Industry của Company      | Module Company          | Lấy trường được phép công khai  |
| Company eligibility                  | Module 04               | Kiểm tra qua public contract    |
| Saved Jobs (Bookmark)                | Module 07 (P1)          | Lưu và truy vấn Job đã lưu      |
| Application                          | Module 08               | Điều hướng sang luồng ứng tuyển |

### 4.2. Bảng `saved_jobs` (cho Bookmark P1)

```sql
CREATE TABLE saved_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL,
    job_id UUID NOT NULL,
    created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT saved_jobs_student_id_fkey FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT saved_jobs_job_id_fkey FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX uq_saved_jobs_pair ON saved_jobs(student_id, job_id);
CREATE INDEX idx_saved_jobs_student_created_id_desc ON saved_jobs(student_id, created_at DESC, id DESC);
CREATE INDEX idx_saved_jobs_job_id ON saved_jobs(job_id);
```

| Cột                            | Kiểu        | Null | Default | Ý nghĩa                          |
| ------------------------------ | ----------- | ---- | ------- | -------------------------------- |
| `id`                           | UUID        | NO   | UUID    | PK                               |
| `student_id`                   | UUID        | NO   | ---     | FK `students.id`; `ON DELETE CASCADE` |
| `job_id`                       | UUID        | NO   | ---     | FK `jobs.id`; `ON DELETE CASCADE`     |
| `created_at`                   | TIMESTAMPTZ(6) | NO | `now()` | Thời điểm lưu; dùng để sắp xếp mới lưu trước |
| `uq_saved_jobs_pair`           | UNIQUE INDEX | --- | --- | Chặn lưu trùng `(student_id, job_id)` ở PostgreSQL |
| `idx_saved_jobs_student_created_id_desc` | INDEX | --- | --- | Tối ưu `(student_id, created_at DESC, id DESC)` |
| `idx_saved_jobs_job_id`        | INDEX       | ---  | ---     | Tối ưu tra cứu và `CASCADE DELETE` theo `job_id` |

**Chính sách xóa (ON DELETE):**

- **CASCADE** cho cả `student_id` và `job_id`: chỉ `ON DELETE CASCADE` kích hoạt khi bản ghi cha được xóa vật lý.
- Bỏ lưu chỉ thực hiện `DELETE` dòng `saved_jobs`; nó **không** xóa `jobs`.
- Tin chuyển sang `CLOSED` hoặc hết hạn chỉ thay đổi trạng thái/snapshot thời gian, nên Bookmark cũ không bị xóa và vẫn được giữ trong danh sách.

### 4.3. Trường `work_mode` trên bảng `jobs` (đã bổ sung ở `TASK-S3-04`)

```sql
-- Đã triển khai trong migration 20261217113301_add_jobs_module_06
CREATE TYPE "work_mode" AS ENUM ('ONSITE', 'REMOTE', 'HYBRID');
-- Cột trên bảng jobs:
"work_mode" "work_mode" -- nullable, không đặt default ONSITE
```

**Enum giá trị (`work_mode`):**

- `ONSITE` — làm việc tại địa điểm của doanh nghiệp.
- `REMOTE` — làm việc từ xa.
- `HYBRID` — kết hợp tại văn phòng và từ xa.

**Chú ý:** `work_mode` là `WorkMode?` (nullable, không đặt default `ONSITE`). Khi Student lọc theo Work Mode cụ thể, Job không có giá trị tương ứng (`NULL`) sẽ không khớp bộ lọc đó.

---

## 5. PHẠM VI CHỨC NĂNG VÀ MỨC ƯU TIÊN

### 5.1. Bộ lọc P0

| Bộ lọc              | Trường hoặc nguồn dữ liệu         | Ghi chú                                         |
| ------------------- | --------------------------------- | ----------------------------------------------- |
| **Keyword**         | `jobs.title`, `jobs.description`, `companies.name` | Tìm không dấu trên tiêu đề, mô tả và tên doanh nghiệp |
| **Industry**        | `companies.industry` `VARCHAR(100) NULL` | Lọc theo lĩnh vực doanh nghiệp (khớp `schema.prisma`) |
| **Skills**          | `job_skills.skill_name`           | OR logic; nhận `?skills=Java,Python` hoặc `?skills=Java&skills=Python`, tối đa 20 |
| **Location**        | `jobs.location`                   | Lọc theo địa điểm làm việc                      |
| **Employment Type** | `jobs.employment_type`            | FULL_TIME / PART_TIME / INTERNSHIP / CONTRACT   |
| **Work Mode**       | `jobs.work_mode` (enum `work_mode`, đã bổ sung ở `TASK-S3-04`) | ONSITE / REMOTE / HYBRID |
| **Deadline**        | `jobs.deadline`                   | `deadlineFrom`/`deadlineTo` định dạng `YYYY-MM-DD` |
| **Company**         | `jobs.company_id` + Company info  | `companyId` UUID v4 của một doanh nghiệp cụ thể |
| **Salary**          | `jobs.salary_min`, `jobs.salary_max` | `salaryMin`/`salaryMax` VNĐ, overlap hai khoảng, không âm, tối đa 2 chữ số thập phân |

### 5.2. Bộ lọc ngoài P0

| Bộ lọc    | Trạng thái                                               |
| --------- | -------------------------------------------------------- |
| **Major** | Chưa đưa vào P0 cho đến khi có quan hệ Job–Major rõ ràng |

**Quy tắc lọc lương:** khi `salaryMin`/`salaryMax` được gửi, hệ thống dùng khoảng giao nhau (overlap): `COALESCE(j.salary_max, j.salary_min) >= salaryMin` và `COALESCE(j.salary_min, j.salary_max) <= salaryMax`. Job có cả hai cột lương `NULL` được loại khi áp dụng bộ lọc mức lương; `salaryMin <= salaryMax`, giá trị từ 0 đến 9.999.999.999.999 và tối đa 2 chữ số thập phân.

---

## 6. ĐIỀU KIỆN ĐỂ XUẤT HIỆN TRONG JOB DISCOVERY

### 6.1. Quy tắc công khai (BR-JDISC-01 đến BR-JDISC-05)

Một Job chỉ được trả về trong danh sách công khai khi thỏa mãn **tất cả** điều kiện sau:

1. **`jobs.status = PUBLISHED`** — chỉ hiển thị Job đã được phê duyệt.
2. **Job chưa hết hạn** — theo quy tắc deadline đã thống nhất.
3. **Company liên quan phải đủ điều kiện tuyển dụng** theo hợp đồng eligibility của Module 04:
   - Company phải ở trạng thái **`APPROVED`** (đã được duyệt bởi Career Center).
   - Company **không ở trạng thái `SUSPENDED`** hoặc `REJECTED`.
   - Module 07 **không truy cập trực tiếp** repository nội bộ của Module 04; phải sử dụng **public contract** do Module 04 cung cấp.
4. **Job không bị đóng hoặc bị ẩn theo chính sách hệ thống**.
5. **Các trường được trả về không làm lộ dữ liệu nội bộ**.

### 6.2. Xử lý deadline = NULL

Do schema cho phép `deadline = NULL`, quy tắc sau được chốt:

- **Nếu `deadline IS NULL`:** Job có thể tiếp tục hiển thị khi trạng thái vẫn là PUBLISHED và Company còn đủ điều kiện.
- **Nếu có `deadline`:** Job chỉ được coi là còn hạn khi chưa vượt quá deadline.
- **Module 08 phải kiểm tra lại** trạng thái và deadline lúc tạo Application, không chỉ dựa vào việc Job đang xuất hiện trên giao diện.

### 6.3. Xử lý Company SUSPENDED

- Module 07 **không hiển thị Job của Company SUSPENDED**.
- Module 06 chịu trách nhiệm đóng/quản lý trạng thái Job.
- Module 07 **không tự sửa trạng thái Job** chỉ vì Company bị đình chỉ.
- Áp dụng eligibility policy tại thời điểm truy vấn để lọc Job phù hợp.

---

## 7. QUYẾT ĐỊNH NGHIỆP VỤ ĐÃ CHỐT

| Nội dung                        | Quyết định            | Hệ quả thiết kế                                                               |
| ------------------------------- | --------------------- | ----------------------------------------------------------------------------- |
| **Major**                       | Chưa đưa vào P0       | Không triển khai bộ lọc Major cho đến khi có quan hệ Job–Major rõ ràng        |
| **Employment Type / Work Mode** | Tách riêng            | Giữ `employment_type` hiện có; bổ sung `work_mode` vào schema                 |
| **Bookmark**                    | P1                    | Không bắt buộc để nghiệm thu chức năng P0                                     |
| **deadline = NULL**             | Vẫn hiển thị          | Job không có deadline vẫn được hiển thị nếu PUBLISHED và Company đủ điều kiện |
| **Sắp xếp mặc định**            | Job mới nhất trước    | Sắp xếp theo `created_at DESC`, tiêu chí phụ là `id DESC` để thứ tự ổn định   |
| **Company SUSPENDED**           | Ẩn Job khỏi Discovery | Module 07 áp dụng eligibility policy; Module 06 vẫn sở hữu trạng thái Job     |

---

## 8. QUY TRÌNH NGHIỆP VỤ CHÍNH

### 8.1. Luồng tìm kiếm và xem Job

```text
1. Student mở trang Job Discovery
2. Hệ thống truy vấn các Job đủ điều kiện công khai và trả về danh sách phân trang
3. Student nhập từ khóa hoặc chọn các bộ lọc
4. Frontend gửi điều kiện tìm kiếm đến API; backend kiểm tra và chuẩn hóa tham số
5. Module 07 truy vấn Job thông qua giao diện công khai của Module 06,
   kết hợp thông tin Company được phép công khai
6. Hệ thống trả về kết quả đã lọc, sắp xếp và phân trang
7. Student chọn một Job để xem chi tiết
8. Student có thể chuyển sang luồng Apply của Module 08 hoặc Bookmark nếu chức năng P1 được triển khai
```

### 8.2. Các luồng thay thế và ngoại lệ

- **Không có kết quả:** Trả danh sách rỗng, không coi đây là lỗi hệ thống.
- **Bộ lọc không hợp lệ:** Trả lỗi validation rõ ràng, không âm thầm bỏ qua tham số.
- **Job vừa bị đóng hoặc hết hạn:** Không trả Job đó trong danh sách công khai; nếu người dùng mở URL cũ, thông báo Job không còn tuyển.
- **Company bị chuyển sang SUSPENDED:** Ngừng hiển thị Job theo eligibility policy.
- **Job bị thay đổi trạng thái trong lúc Student đang xem:** Kiểm tra lại ở bước xem chi tiết và đặc biệt ở Module 08 khi tạo Application.
- **Lỗi truy vấn hoặc dependency:** Trả lỗi phù hợp; không chuyển sang hiển thị dữ liệu chưa được xác minh là công khai.

### 8.3. Luồng Bookmark Job — Tạo Bookmark mới (P1)

```text
1. Student (đã đăng nhập) xem chi tiết Job
2. Student chọn nút "Lưu Job" hoặc tương tự
3. Frontend gửi request POST /jobs/:jobId/bookmark
4. Backend xác minh:
   - Student đã đăng nhập
   - Job tồn tại và ĐỦ ĐIỀU KIỆN CÔNG KHAI (status=PUBLISHED, chưa hết hạn, Company đủ điều kiện)
   - Student chưa bookmark Job này (UNIQUE constraint)
5. Tạo bản ghi trong saved_jobs
6. Hiển thị phản hồi thành công
```

### 8.4. Luồng Xem & Giữ Bookmark Job (P1)

```text
1. Student truy cập trang "Saved Jobs"
2. Hệ thống load danh sách saved_jobs của Student
3. Với mỗi Job:
   - Nếu Job còn đủ điều kiện công khai → hiển thị bình thường
   - Nếu Job đã CLOSED, hết hạn, hoặc Company không đủ điều kiện →
     hiển thị rõ "Job không còn tuyển"
4. Student vẫn có thể bỏ lưu Job đã đóng hoặc hết hạn
5. Xóa Bookmark không ảnh hưởng tới Job trong hệ thống
```

**Quy tắc quan trọng:**

- **Tạo Bookmark MỚI**: Chỉ cho phép nếu Job đang công khai (BR-JDISC-20).
- **GIỮ Bookmark cũ**: Vẫn giữ trong danh sách khi Job đóng/hết hạn (BR-JDISC-19), nhưng phải hiển thị trạng thái rõ ràng.
- **Bỏ Bookmark**: Luôn cho phép, dù Job còn công khai hay không.

---

## 9. BUSINESS RULES

| Mã            | Business Rule                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------- |
| `BR-JDISC-01` | Chỉ Job có trạng thái PUBLISHED mới đủ điều kiện xuất hiện trong Discovery công khai.                             |
| `BR-JDISC-02` | Job DRAFT, PENDING_APPROVAL, REJECTED hoặc CLOSED không được hiển thị như cơ hội đang tuyển.                      |
| `BR-JDISC-03` | Job có deadline và đã hết hạn không được hiển thị như cơ hội đang tuyển.                                          |
| `BR-JDISC-04` | Job có deadline = NULL vẫn được hiển thị nếu PUBLISHED và Company đủ điều kiện.                                   |
| `BR-JDISC-05` | Job thuộc Company SUSPENDED bị ẩn khỏi Discovery; Module 07 không tự đổi trạng thái Job.                          |
| `BR-JDISC-06` | Job được sắp xếp mặc định theo thời điểm tạo mới nhất trước (created_at DESC, id DESC).                           |
| `BR-JDISC-07` | Module 07 chỉ trả về các trường dữ liệu được phép công khai.                                                      |
| `BR-JDISC-08` | Module 07 không thay đổi vòng đời Job do Module 06 sở hữu.                                                        |
| `BR-JDISC-09` | Major không thuộc phạm vi bộ lọc P0 ở phiên bản hiện tại.                                                         |
| `BR-JDISC-10` | Bookmark là chức năng P1; việc Bookmark không tạo Application.                                                    |
| `BR-JDISC-11` | Khi kết hợp nhiều bộ lọc khác loại, hệ thống áp dụng điều kiện AND.                                               |
| `BR-JDISC-12` | Nếu một bộ lọc cho phép chọn nhiều giá trị, các giá trị trong cùng bộ lọc kết hợp bằng OR.                        |
| `BR-JDISC-13` | Khi xóa bộ lọc, hệ thống truy vấn lại theo các điều kiện còn lại.                                                 |
| `BR-JDISC-14` | Khi đổi điều kiện tìm kiếm, Frontend chịu trách nhiệm đặt lại `page = 1`; Backend không tự thay đổi request của client.        |
| `BR-JDISC-15` | Chỉ Student đã đăng nhập mới được tạo hoặc xóa Bookmark.                                                          |
| `BR-JDISC-16` | Một Student không thể Bookmark trùng cùng một Job; lưu trùng trả `409 Conflict` và DB giữ duy nhất 1 dòng.              |
| `BR-JDISC-17` | Student chỉ xem và quản lý Bookmark của chính mình.                                                               |
| `BR-JDISC-18` | Bỏ Bookmark không xóa Job.                                                                                        |
| `BR-JDISC-19` | Job đã đóng hoặc hết hạn có thể được giữ trong danh sách Bookmark với `isAvailable=false` và `availabilityStatus` tương ứng. |
| `BR-JDISC-20` | Chỉ cho phép tạo Bookmark MỚI với Job đang công khai (status=PUBLISHED, chưa hết hạn, Company đủ điều kiện).      |
| `BR-JDISC-21` | Bookmark cũ được GIỮ khi Job đóng/hết hạn hoặc Company không APPROVED; trả `CLOSED`, `EXPIRED` hoặc `UNAVAILABLE` và không lộ `status`/`verificationStatus` gốc. |
| `BR-JDISC-22` | Company phải được xác minh là APPROVED bởi Career Center mới được tuyển dụng; không chỉ kiểm tra không SUSPENDED. |
| `BR-JDISC-23` | Guest (chưa đăng nhập) phải đăng nhập mới được xem danh sách Job, chi tiết Job, hay tạo Bookmark.                 |
| `BR-JDISC-24` | Tìm kiếm không phân biệt dấu tiếng Việt: "công nghệ" = "cong nghe" (sử dụng unaccent).                            |
| `BR-JDISC-25` | Khi Student chọn nhiều kỹ năng, Job phải yêu cầu ít nhất một trong các kỹ năng đó (OR logic).                     |
| `BR-JDISC-26` | API error: 404 cho Job không công khai hoặc Bookmark không tồn tại; 400 cho tham số không hợp lệ; 401 khi chưa đăng nhập; 403 khi thiếu quyền/hồ sơ Student; 409 khi lưu trùng. |

---

## 10. ĐẶC TẢ YÊU CẦU CHỨC NĂNG

### 10.1. FR-JDISC-01 — Xem danh sách Job công khai

**Priority:** P0

#### Main Flow

1. Student mở trang Job Discovery.
2. Frontend gửi yêu cầu lấy danh sách Job với phân trang mặc định.
3. Backend chuẩn hóa tham số phân trang và sắp xếp.
4. Module 07 truy vấn Job qua public contract của Module 06.
5. Hệ thống lọc Job theo trạng thái, deadline và eligibility của Company.
6. Hệ thống sắp xếp Job mới nhất trước (`created_at DESC, id DESC`).
7. Phân trang kết quả.
8. Frontend hiển thị danh sách và thông tin phân trang.

#### Acceptance Criteria

- [ ] Danh sách chỉ chứa Job PUBLISHED đủ điều kiện công khai.
- [ ] Job mới nhất xuất hiện trước.
- [ ] Phân trang hoạt động chính xác.
- [ ] Không có Job DRAFT, PENDING_APPROVAL, REJECTED, CLOSED trong kết quả.

---

### 10.2. FR-JDISC-02 — Tìm Job theo từ khóa

**Priority:** P0

#### Main Flow

1. Student nhập từ khóa trong thanh tìm kiếm.
2. Frontend gửi tham số `keyword` đến API.
3. Backend validate keyword và chuẩn hóa:
   - Trim whitespace.
   - Không phân biệt chữ hoa/chữ thường (LOWER).
   - **Không phân biệt dấu tiếng Việt** (BR-JDISC-24): "công nghệ" = "cong nghe" (sử dụng unaccent PostgreSQL hoặc tương đương).
4. Hệ thống tìm kiếm trên `jobs.title` và `jobs.description`.
5. Kết hợp với điều kiện công khai.
6. Trả về kết quả đã sắp xếp và phân trang.

#### Acceptance Criteria

- [ ] Tìm kiếm theo keyword hoạt động khi có và không có kết quả.
- [ ] Không phân biệt chữ hoa/chữ thường.
- [ ] Tìm kiếm "công nghệ" = "cong nghe" — trả cùng kết quả.
- [ ] Trả danh sách rỗng nếu không có kết quả, không coi là lỗi.

> **Quyết định chốt #2 (XONG):** Không phân biệt dấu tiếng Việt. Triển khai: PostgreSQL `unaccent` extension hoặc collation tương đương.

---

### 10.3. FR-JDISC-03 — Lọc Job theo tiêu chí

**Priority:** P0

#### Main Flow

1. Student chọn một hoặc nhiều bộ lọc (Industry, Skill, Location, Employment Type, Deadline, Company, v.v.).
2. Frontend gửi tham số lọc đến API.
3. Backend validate giá trị bộ lọc.
4. Hệ thống áp dụng điều kiện AND giữa các bộ lọc khác loại.
5. Áp dụng điều kiện OR cho các giá trị trong cùng một bộ lọc.
6. Kết hợp với điều kiện công khai.
7. Trả về kết quả phù hợp.

#### Acceptance Criteria

- [ ] Kết hợp nhiều bộ lọc trả về đúng tập kết quả.
- [ ] Bộ lọc không được bỏ qua chỉ vì không có kết quả.
- [ ] Bộ lọc không hợp lệ trả lỗi validation rõ ràng.

#### Chú ý về bộ lọc Skill

- **Quy tắc kết hợp nhiều kỹ năng (BR-JDISC-25):** Sử dụng **OR** — Job yêu cầu ít nhất một trong các kỹ năng được chọn.
  - Ví dụ: Student chọn [Java, Python] → Job yêu cầu Java OR Python (hoặc cả hai).
  - Điều này linh hoạt hơn cho sinh viên; họ có thể tìm Job phù hợp với bất kỳ kỹ năng nào họ có.

> **Quyết định chốt #5 (XONG):** Skill filter sử dụng OR. Cộng với AND của các bộ lọc khác (br-jdisc-11).

---

### 10.4. FR-JDISC-04 — Sắp xếp kết quả

**Priority:** P0

#### Business Rule

- **Sắp xếp mặc định:** `created_at DESC, id DESC` (Job mới nhất trước).
- **Tiêu chí phụ:** `id DESC` để đảm bảo thứ tự ổn định khi `created_at` bằng nhau.
- **Không cho phép client tùy ý chọn cột sắp xếp** — chỉ hỗ trợ các kiểu sắp xếp được định nghĩa sẵn.

#### Acceptance Criteria

- [ ] Kết quả sắp xếp chính xác.
- [ ] Thứ tự ổn định giữa các lần truy vấn cùng điều kiện.

---

### 10.5. FR-JDISC-05 — Phân trang kết quả

**Priority:** P0

#### Business Rule

- **Tham số:** `page` và `limit`.
- **Validation:** Cả hai phải hợp lệ; `limit` có giới hạn tối đa (ví dụ 100).
- **Kết quả:** Trả về `totalItems`, `totalPages`, `page`, `limit` trong metadata.

#### Acceptance Criteria

- [ ] Phân trang không trả trùng Job giữa các trang.
- [ ] Metadata phân trang chính xác.
- [ ] Tham số không hợp lệ trả lỗi validation.

---

### 10.6. FR-JDISC-06 — Xem chi tiết Job công khai

**Priority:** P0

#### Main Flow

1. Student chọn một Job từ danh sách.
2. Frontend gọi API chi tiết `GET /jobs/:jobId`.
3. Backend kiểm tra Job tồn tại và đủ điều kiện công khai.
4. Trả về chi tiết đầy đủ: mô tả, điều kiện công việc, kỹ năng, loại hình, Work Mode, deadline, thông tin Company.
5. Frontend hiển thị chi tiết cùng hành động Apply nếu phù hợp.

#### Acceptance Criteria

- [ ] Chi tiết Job không làm lộ dữ liệu nội bộ.
- [ ] Job không còn đủ điều kiện công khai → thông báo không còn tuyển.
- [ ] Job không tồn tại → trả lỗi không tìm thấy.

---

### 10.7. FR-JDISC-07 — Bookmark Job (P1)

**Priority:** P1

#### Main Flow — Tạo Bookmark mới

1. Student (đã đăng nhập) xem chi tiết Job.
2. Job phải đang công khai (status=PUBLISHED, chưa hết hạn, Company đủ điều kiện).
3. Chọn nút "Lưu Job" hoặc tương tự.
4. Backend xác minh:
   - Student đã đăng nhập.
   - Job tồn tại và đủ điều kiện công khai.
   - Student chưa bookmark Job này.
5. Tạo bản ghi trong `saved_jobs`.
6. Hiển thị phản hồi thành công.

#### Business Rules

- Chỉ Student đã đăng nhập mới được bookmark (BR-JDISC-15).
- Một Student không thể bookmark trùng cùng một Job (BR-JDISC-16, UNIQUE constraint).
- Bookmark không tạo Application (BR-JDISC-10).
- **Chỉ cho phép tạo Bookmark MỚI nếu Job đang công khai** (BR-JDISC-20).

#### Acceptance Criteria

- [ ] Student đã đăng nhập + Job công khai → Bookmark thành công.
- [ ] Job không còn công khai → từ chối tạo Bookmark mới; trả HTTP 400 hoặc 404.
- [ ] Bookmark trùng → trả `409 Conflict`; PostgreSQL `uq_saved_jobs_pair` chỉ giữ duy nhất 1 dòng.
- [ ] Job không công khai → trả `404 Not Found`, không tạo bản ghi.
- [ ] Thiếu hồ sơ sinh viên → trả `403 Forbidden`.
- [ ] Student không thể bookmark Job khác tên/ID.

---

### 10.8. FR-JDISC-08 — Bỏ Bookmark Job (P1)

**Priority:** P1

#### Main Flow

1. Student chọn Job đã bookmark.
2. Chọn nút "Bỏ lưu" hoặc tương tự.
3. Backend xác minh quyền và ownership.
4. Xóa bản ghi trong `saved_jobs`.
5. Hiển thị phản hồi thành công.

#### Acceptance Criteria

- [ ] Bỏ bookmark thành công.
- [ ] Bỏ tin chưa lưu, đã bỏ trước đó hoặc thuộc Student khác → `404 Not Found`.
- [ ] Student không thể xóa bookmark của Student khác.
- [ ] Thiếu hồ sơ sinh viên → `403 Forbidden`.

---

### 10.9. FR-JDISC-09 — Xem danh sách Job đã Bookmark (P1)

**Priority:** P1

#### Main Flow

1. Student truy cập trang "Saved Jobs" hoặc tương tự.
2. Frontend gửi yêu cầu lấy danh sách bookmark của Student hiện tại.
3. Backend load danh sách `saved_jobs` kèm thông tin Job (nếu còn tồn tại).
4. Trả về danh sách phân trang.

#### Business Rules

- Student chỉ xem bookmark của chính mình.
- Job đã đóng hoặc hết hạn có thể được giữ trong danh sách với trạng thái rõ ràng.

#### Acceptance Criteria

- [ ] Danh sách chỉ chứa bookmark của Student hiện tại.
- [ ] Job đã đóng/hết hạn/công ty không APPROVED vẫn xuất hiện và có `isAvailable=false`.
- [ ] `availabilityStatus` chính xác là `AVAILABLE | CLOSED | EXPIRED | UNAVAILABLE`.
- [ ] Response không lộ `job.status`, `company.verificationStatus`, `logoFile` hoặc `storageKey`.

---

## 11. USE CASE

| Use Case      | Tên                           | Actor   | Priority |
| ------------- | ----------------------------- | ------- | -------- |
| `UC-JDISC-01` | Xem danh sách Job công khai   | Student | P0       |
| `UC-JDISC-02` | Tìm kiếm Job theo từ khóa     | Student | P0       |
| `UC-JDISC-03` | Lọc Job theo tiêu chí         | Student | P0       |
| `UC-JDISC-04` | Xem chi tiết Job              | Student | P0       |
| `UC-JDISC-05` | Sắp xếp và phân trang kết quả | Student | P0       |
| `UC-JDISC-06` | Bookmark Job                  | Student | P1       |
| `UC-JDISC-07` | Bỏ Bookmark Job               | Student | P1       |
| `UC-JDISC-08` | Xem danh sách Job đã Bookmark | Student | P1       |

---

## 12. KIẾN TRÚC VÀ RANH GIỚI MODULE

### 12.1. Sơ đồ logic

```text
React Frontend
  ├─ Trang danh sách Job
  ├─ Bộ lọc
  └─ Chi tiết Job

         │
         ▼

Module 07 — Job Discovery
  ├─ JobDiscoveryController (đặt trong JobModule)
  ├─ JobDiscoveryService
  ├─ Query DTO / Validation
  └─ SavedJob queries

         │
         ▼

Prisma + PostgreSQL public tables
  ├─ INNER JOIN jobs/companies
  ├─ Bước 1 $queryRaw: COUNT và danh sách ID
  └─ Bước 2 Prisma findMany theo allowlist công khai

         │
         ▼

PostgreSQL
  ├─ Dữ liệu Job và các quan hệ
  └─ Được phép truy vấn qua contract
```

### 12.2. Nguyên tắc kiến trúc cần giữ

- Module 07 sở hữu logic truy vấn và khám phá Job, **không sở hữu vòng đời Job**.
- **Không import hoặc sử dụng trực tiếp repository nội bộ của Module 06**.
- **Không tự ghi trạng thái Job**.
- Nếu Module 07 cần dữ liệu Company, sử dụng contract phù hợp để lấy dữ liệu được phép công khai.
- `JobDiscoveryController` và `JobDiscoveryService` thuộc `JobModule`, tách hoàn toàn khỏi `/api/v1/employer/jobs` và `/api/v1/career-center/jobs`.
- Truy vấn danh sách INNER JOIN `public.companies` để hỗ trợ `unaccent` tên/ngành, lọc `APPROVED` và phân trang chính xác. Logo tái sử dụng `CompanyService.resolveLogoUrl()`.
- **Module 08 phải tự xác minh** điều kiện ứng tuyển khi tạo Application; không tin vào kết quả truy vấn trước đó từ frontend.
- Bookmark, nếu triển khai, phải được bảo vệ bằng RBAC và ownership.

---

## 13. API REQUIREMENTS

Tiền tố thực tế: `/api/v1/jobs`.

| Method | Endpoint | Quyền thực tế | Mục đích |
| ------ | -------- | ------------- | -------- |
| `GET` | `/api/v1/jobs` | `JOB_SEARCH` | Danh sách, tìm kiếm, lọc, sắp xếp và phân trang |
| `GET` | `/api/v1/jobs/bookmarks` | `STUDENT` + `JOB_BOOKMARK` | Danh sách Bookmark của sinh viên |
| `POST` | `/api/v1/jobs/:jobId/bookmark` | `STUDENT` + `JOB_BOOKMARK` | Lưu Bookmark, `201 Created` |
| `DELETE` | `/api/v1/jobs/:jobId/bookmark` | `STUDENT` + `JOB_BOOKMARK` | Bỏ Bookmark, `200 OK` |
| `GET` | `/api/v1/jobs/companies` | `JOB_SEARCH` | Danh bạ doanh nghiệp APPROVED |
| `GET` | `/api/v1/jobs/:id` | `JOB_SEARCH` | Chi tiết Job công khai |

Route tĩnh `bookmarks` và `companies` phải được khai báo trước `:id` để chuỗi tĩnh không bị `ParseUUIDPipe` xử lý như UUID.

### 13.3. Ví dụ truy vấn danh sách

```
GET /api/v1/jobs?keyword=backend&location=Ho%20Chi%20Minh&employmentType=INTERNSHIP&skills=Java,Python&salaryMin=10000000&salaryMax=20000000&page=1&limit=10
```

**Tham số:**

- `keyword`: Tìm không dấu trong `title`, `description` và `companies.name`.
- `location`: Lọc theo địa điểm.
- `employmentType`: Lọc theo loại hình công việc.
- `workMode`: Lọc theo hình thức làm việc (nếu bổ sung).
- `industry`: Lọc theo lĩnh vực doanh nghiệp.
- `skills`: OR logic, nhận `Java,Python` hoặc các tham số lặp, tối đa 20 kỹ năng.
- `companyId`: UUID v4 của công ty.
- `deadlineFrom`, `deadlineTo`: Lọc theo khoảng hạn ứng tuyển.
- `salaryMin`, `salaryMax`: Mức lương VNĐ, lọc overlap; tối đa 2 chữ số thập phân.
- `page`: Trang hiện tại (default 1).
- `limit`: Số bản ghi/trang (default 10, tối đa 100).

### 13.4. Ví dụ Response danh sách

```json
{
  "statusCode": 200,
  "message": "Lấy danh sách việc làm công khai thành công.",
  "data": {
    "items": [
    {
      "id": "job-uuid",
      "title": "Backend Developer Intern",
      "company": {
        "id": "company-uuid",
        "name": "Example Company",
        "logoUrl": null
      },
      "location": "Ho Chi Minh City",
      "employmentType": "INTERNSHIP",
      "workMode": "REMOTE",
      "deadline": null,
      "createdAt": "2026-10-08T09:00:00Z",
      "isBookmarked": true
    }
    ],
    "meta": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "totalPages": 1
    }
  }
}
```

**Ví dụ POST bookmark:**

```json
{
  "statusCode": 201,
  "message": "Lưu tin tuyển dụng thành công.",
  "data": {
    "id": "saved-job-uuid",
    "jobId": "job-uuid",
    "isBookmarked": true,
    "savedAt": "2026-12-21T10:00:00.000Z"
  }
}
```

**Ví dụ DELETE bookmark:**

```json
{
  "statusCode": 200,
  "message": "Bỏ lưu tin tuyển dụng thành công.",
  "data": {
    "jobId": "job-uuid",
    "isBookmarked": false
  }
}
```

**Ví dụ phần tử GET bookmarks:**

```json
{
  "id": "saved-job-uuid",
  "jobId": "job-uuid",
  "savedAt": "2026-12-21T10:00:00.000Z",
  "isAvailable": false,
  "availabilityStatus": "EXPIRED",
  "job": {}
}
```

**Ví dụ GET companies:**

```json
{
  "statusCode": 200,
  "message": "Lấy danh sách doanh nghiệp công khai thành công.",
  "data": {
    "items": [
      {
        "id": "company-uuid",
        "name": "Công ty Công nghệ AGU",
        "industry": "Phần mềm",
        "logoUrl": "https://minio.local/logos/company.png",
        "activeJobCount": 3
      }
    ],
    "meta": { "total": 1, "page": 1, "limit": 10, "totalPages": 1 }
  }
}
```

### 13.5. Quy tắc API cần chốt

1. `page` và `limit` phải được validate; `limit` có giới hạn tối đa.
2. Mặc định sắp xếp theo `created_at DESC, id DESC`.
3. Không cho phép client tùy ý chọn cột sắp xếp.
4. Chi tiết Job phải kiểm tra điều kiện công khai tương tự danh sách.
5. **Mã lỗi thống nhất (BR-JDISC-26):**
   - **404 Not Found:** Job không tồn tại, hoặc không còn đủ điều kiện công khai (status ≠ PUBLISHED, hết hạn, Company không APPROVED, v.v.). Cách này tránh tiết lộ sự tồn tại của Job không được công khai.
   - **400 Bad Request:** Tham số không hợp lệ (page, limit, filter không hợp lệ).
   - **401 Unauthorized:** Student chưa đăng nhập khi truy cập API yêu cầu đăng nhập (Bookmark endpoints).
   - **403 Forbidden:** Thiếu quyền/hồ sơ sinh viên; thiếu hồ sơ sinh viên khi tạo/xem/xóa Bookmark.
   - **409 Conflict:** Student lưu trùng cùng một Job; bắt `P2002` ra ngoài `$transaction`.
6. API Bookmark phải kiểm tra ownership ở backend.
7. Không trả thông tin ứng viên, ghi chú nội bộ CRM, hay dữ liệu xác minh Company không dành cho công chúng.
8. Các cột trong response danh sách **chỉ bao gồm thông tin được phép công khai**.

> **Quyết định chốt #3 (XONG):** Dùng 404 thống nhất cho Job không công khai; frontend có thể hiển thị thông báo khác nhau dựa vào context.

---

## 14. BẢNG KIỂM THỬ NGHIỆM THU

| Test ID        | Kịch bản                                        | Kết quả mong đợi                                                     |
| -------------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| `TC-JDISC-01`  | Truy vấn danh sách mặc định                     | Job mới nhất trước                                                   |
| `TC-JDISC-02`  | Job ở trạng thái DRAFT                          | Không hiển thị công khai                                             |
| `TC-JDISC-03`  | Job ở trạng thái PENDING_APPROVAL               | Không hiển thị công khai                                             |
| `TC-JDISC-04`  | Job ở trạng thái REJECTED                       | Không hiển thị công khai                                             |
| `TC-JDISC-05`  | Job ở trạng thái CLOSED                         | Không hiển thị như Job đang tuyển                                    |
| `TC-JDISC-06`  | Job đã hết deadline                             | Không hiển thị như cơ hội đang tuyển                                 |
| `TC-JDISC-07`  | Job có deadline = NULL, Company hợp lệ          | Vẫn được hiển thị nếu PUBLISHED                                      |
| `TC-JDISC-08`  | Job thuộc Company SUSPENDED                     | Bị ẩn, trạng thái Job không tự đổi                                   |
| `TC-JDISC-08a` | Job thuộc Company ở trạng thái PENDING          | Không hiển thị (phải APPROVED)                                       |
| `TC-JDISC-08b` | Job thuộc Company ở trạng thái REJECTED         | Không hiển thị (phải APPROVED)                                       |
| `TC-JDISC-09`  | Lọc INTERNSHIP và REMOTE                        | Kết quả thỏa cả hai điều kiện                                        |
| `TC-JDISC-10`  | Lọc Work Mode khi Job có work_mode = NULL       | Job không khớp bộ lọc Work Mode cụ thể                               |
| `TC-JDISC-11`  | Tìm từ khóa không có kết quả                    | Trả danh sách rỗng                                                   |
| `TC-JDISC-12`  | Truyền page hoặc limit không hợp lệ             | Backend trả lỗi validation phù hợp                                   |
| `TC-JDISC-13`  | Mở URL của Job không còn công khai              | Trả 404 Not Found (không lộ tồn tại)                                 |
| `TC-JDISC-14`  | Student truy cập/xóa Bookmark của Student khác | Trả `404 Not Found` (P1)                                             |
| `TC-JDISC-15`  | Bookmark cùng Job nhiều lần                     | Trả `409 Conflict`; DB chỉ giữ 1 dòng qua `uq_saved_jobs_pair` (P1) |
| `TC-JDISC-16`  | Tạo Bookmark Job không còn công khai            | Trả `404 Not Found`, không tạo dòng mới (P1)                         |
| `TC-JDISC-17`  | Job đóng/hết hạn sau khi đã Bookmark            | `isAvailable=false`, `availabilityStatus` đúng; không lộ `status`/`verificationStatus` (P1) |
| `TC-JDISC-18`  | Module 08 nhận yêu cầu Apply cho Job đã hết hạn | Module 08 từ chối Application                                        |

Các kịch bản bổ sung trong `job-discovery.service.spec.ts` bao gồm: DTO `salaryMin=0`, lọc overlap bằng `COALESCE`, `salaryMin > salaryMax`, cờ `isBookmarked` cho Student và role khác, 4 trạng thái Bookmark, mã `403/404/409`, và `GET /jobs/companies` ẩn dữ liệu CRM/kèm `activeJobCount`. Kết quả chạy thực tế: 1 suite, 26 test đều PASS. `TC-JDISC-18` thuộc Module 08 và chưa được đánh dấu hoàn thành.

---

## 15. SECURITY REQUIREMENTS

| Mã             | Requirement                                                                        |
| -------------- | ---------------------------------------------------------------------------------- |
| `SEC-JDISC-01` | Không để lộ Job chưa công bố, dữ liệu nội bộ hoặc thông tin riêng tư (tuyệt đối loại bỏ 3 cột kiểm duyệt nội bộ `rejection_reason`, `reviewed_by`, `reviewed_at` khỏi public listing/detail DTO). |
| `SEC-JDISC-02` | Backend kiểm tra quyền; không chỉ ẩn nút/trang ở frontend.                         |
| `SEC-JDISC-03` | Job chưa công bố không được xuất hiện trong kết quả tìm kiếm.                      |
| `SEC-JDISC-04` | Không trả dữ liệu nội bộ của doanh nghiệp hoặc thông tin ứng viên.                 |
| `SEC-JDISC-05` | Quyền xem Job công khai không đồng nghĩa với quyền chỉnh sửa, duyệt hoặc đóng Job. |
| `SEC-JDISC-06` | Bookmark phải được bảo vệ bằng RBAC và ownership.                                  |
| `SEC-JDISC-07` | Student không thể xem/xóa Bookmark của Student khác.                               |
| `SEC-JDISC-08` | Module 08 phải tự kiểm tra lại trạng thái Job khi tạo Application.                 |

---

## 16. NON-FUNCTIONAL REQUIREMENTS

### 16.1. Security

- Không hiển thị Job chưa công bố.
- Kiểm tra ownership/eligibility ở Backend.
- Không trả dữ liệu nhạy cảm.

### 16.2. Performance

- Có phân trang để truy vấn danh sách có kiểm soát.
- Truy vấn lọc và danh sách công khai tận dụng hệ thống index thực tế đã triển khai ở `TASK-S3-04`: `idx_jobs_published_recent` (Partial Index `created_at DESC, id DESC WHERE status = 'PUBLISHED'`), `idx_jobs_status_deadline`, `idx_jobs_company_id`, `idx_jobs_created_id_desc`, và `idx_job_skills_lower_skill_name`.
- `saved_jobs` có `uq_saved_jobs_pair`, `idx_saved_jobs_student_created_id_desc` và `idx_saved_jobs_job_id`.
- Danh sách công khai dùng chiến lược hai bước: `$queryRaw` đếm/lấy ID theo điều kiện công khai rồi Prisma `findMany` theo allowlist; không tải toàn bộ dữ liệu trong bước đếm.
- Truy vấn `isBookmarked` gom danh sách jobId một lượt (`resolveBookmarkedJobIds`) và logo gom theo `storageKey` (`resolveUniqueLogoUrls`) để tránh N+1.
- Truy vấn lọc kỹ năng (OR logic) nên so khớp theo biểu thức `LOWER(btrim("skill_name"))` để tận dụng Expression Index `idx_job_skills_lower_skill_name`.

### 16.3. Data Integrity

- Không trả kết quả trùng do JOIN với `job_skills` hoặc các bảng liên quan.

### 16.4. Reliability

- Xử lý lỗi từ contract của Module 06 một cách an toàn.

### 16.5. Usability

- Giữ bộ lọc phù hợp khi chuyển trang.
- Hỗ trợ xóa bộ lọc.
- Hiển thị rõ trạng thái khi Job không còn tuyển.

### 16.6. Consistency

- Kết quả danh sách và chi tiết áp dụng cùng điều kiện hiển thị công khai.

---

## 17. TRANSACTION VÀ TÍNH TOÀN VẸN DỮ LIỆU

### 17.1. Bookmark Job (P1)

```text
Verify Student logged in
      │
      ▼
Check Job exists & eligible
      │
      ▼
Check no duplicate (UNIQUE constraint)
      │
      ▼
Insert into saved_jobs
```

Các thay đổi phải được thực hiện trong transaction để đảm bảo atomicity.

---

## 18. DEPENDENCY VỚI CÁC MODULE KHÁC

```text
                         MODULE 07
                    JOB DISCOVERY
                         │
        ┌────────────────┼────────────────┐
        ▼                ▼                ▼
    Module 06        Module 04        Module 08
   Job Management   Company Reg.    Application
        │                │                │
        └────────────────┼────────────────┘
                         ▼
                    Student Module
                         │
                         ▼
                  Dashboard / Notification
```

- **Module 06 (Job Management):** Public contract để truy vấn Job công khai.
- **Module 04 (Company Registration):** Public contract để kiểm tra eligibility Company.
- **Module 08 (Application):** Tự xác minh điều kiện ứng tuyển; không dựa vào kết quả Module 07.

---

## 19. DEFINITION OF DONE

Module 07 được xem là hoàn thành MVP khi:

- [x] Student có thể xem danh sách Job công khai (`/student/jobs`).
- [x] Tìm kiếm theo keyword hoạt động.
- [x] Lọc Job theo các tiêu chí P0 hoạt động chính xác.
- [x] Sắp xếp và phân trang hoạt động.
- [x] Student có thể xem chi tiết Job (`/student/jobs/:jobId`).
- [x] Job DRAFT, PENDING_APPROVAL, REJECTED, CLOSED không xuất hiện công khai.
- [x] Job hết deadline bị loại khỏi danh sách dù tác vụ tự động đóng chưa chạy.
- [x] Job của Company không `APPROVED` (`PENDING`/`REJECTED`/`SUSPENDED`) không hiển thị.
- [ ] Module 08 từ chối Application nếu Job không còn đủ điều kiện.
- [x] Backend `TASK-S3-08`/`TASK-S3-09` đã triển khai danh sách, chi tiết, Bookmark và danh bạ công ty.
- [x] Unit test `job-discovery.service.spec.ts` đã triển khai các kịch bản DTO, lương, `isBookmarked`, Bookmark và companies.
- [x] Frontend UI cho Module 07 (`/student/jobs`, `/student/jobs/:jobId`, `/student/saved-jobs` và Bookmark theo quyền `STUDENT` + `JOB_BOOKMARK`).
- [ ] Kiểm thử tích hợp/Postman và E2E cho Module 07.
- [ ] Bookmark không tạo bản ghi trùng (đã enforce DB/unit test; E2E chưa thực hiện).
- [x] Student không thể xem/xóa Bookmark của Student khác (Backend enforce Anti-IDOR).
- [x] Backend enforce tất cả điều kiện công khai; Frontend chỉ hỗ trợ UX.
- [x] Không có chức năng ngoài scope MVP được đưa vào acceptance baseline.

---

## 20. DECISION POINTS — TRẠNG THÁI CHỐT

| #     | Vấn đề              | Quyết định                                                    | Status  |
| ----- | ------------------- | ------------------------------------------------------------- | ------- |
| **1** | Company Eligibility | **APPROVED** — Module 07 kiểm tra via Module 04 contract      | ✅ XONG |
| **2** | Industry Schema     | **`VARCHAR(100) NULL`** — khớp `companies.industry` trong `schema.prisma` và SRS Module 05 | ✅ XONG |
| **3** | Work Mode           | **Enum `work_mode` (`ONSITE`, `REMOTE`, `HYBRID`)**, nullable, không default — đã migrate ở `TASK-S3-04` | ✅ XONG |
| **4** | Deadline            | **Hết hạn sau cuối ngày `23:59:59` UTC+7 (`Asia/Ho_Chi_Minh`)** — dùng `(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date` hoặc ngày VN từ Backend (thống nhất M06/M07/M08) | ✅ XONG |
| **5** | Keyword Search      | **Không phân biệt dấu** — unaccent: "công nghệ" = "cong nghe" | ✅ XONG |
| **6** | Guest Access        | **Yêu cầu đăng nhập** — Guest không xem Job                   | ✅ XONG |
| **7** | API Error Code      | **404** — Job không công khai; 400 param lỗi; 401 chưa login  | ✅ XONG |
| **8** | Skill Filter        | **OR Logic** — chọn [Java, Python] yêu cầu ít nhất một        | ✅ XONG |
| **9** | Bookmark Logic      | **TẠO=công khai; GIỮ=khi đóng** — hiển thị "không còn tuyển"  | ✅ XONG |

### Tóm tắt:

- **✅ XONG (9/9):** #1, #2, #3, #4, #5, #6, #7, #8, #9 — toàn bộ Decision Points đã chốt quyết định
- **Sẵn sàng:** 100% (9/9) DECISION POINTS đã chốt; SRS sẵn sàng triển khai phần P0 ngay

---

## 21. TRACEABILITY MATRIX

| Functional Requirement | Use Case                      | Database                          | Actor                                      |
| ---------------------- | ----------------------------- | --------------------------------- | ------------------------------------------ |
| `FR-JDISC-01`          | Xem danh sách Job công khai   | `jobs`                            | Student, Employer/Recruiter, Career Center |
| `FR-JDISC-02`          | Tìm Job theo từ khóa          | `jobs`                            | Student                                    |
| `FR-JDISC-03`          | Lọc Job theo tiêu chí         | `jobs`, `job_skills`              | Student                                    |
| `FR-JDISC-04`          | Sắp xếp kết quả               | `jobs`                            | Student                                    |
| `FR-JDISC-05`          | Phân trang kết quả            | `jobs`                            | Student                                    |
| `FR-JDISC-06`          | Xem chi tiết Job              | `jobs`, `job_skills`, `companies` | Student, Employer/Recruiter, Career Center |
| `FR-JDISC-07`          | Bookmark Job                  | `saved_jobs`, `jobs`, `students`  | Student                                    |
| `FR-JDISC-08`          | Bỏ Bookmark Job               | `saved_jobs`                      | Student                                    |
| `FR-JDISC-09`          | Xem danh sách Job đã Bookmark | `saved_jobs`, `jobs`              | Student                                    |

---

## 22. TÓM TẮT MODULE

```text
MODULE 07 — JOB DISCOVERY

Luồng chính (P0)
├── Danh sách Job công khai
├── Tìm kiếm Job
├── Lọc Job (Keyword, Industry, Skills, Location, Employment Type, Work Mode, Deadline, Company, salaryMin/salaryMax)
├── Danh bạ công ty APPROVED (GET /api/v1/jobs/companies)
├── Sắp xếp kết quả
├── Phân trang
└── Xem chi tiết Job

Chức năng bổ sung (P1)
├── Bookmark Job
├── Bỏ Bookmark
└── Xem danh sách Bookmark

Điều kiện công khai
├── Job status = PUBLISHED
├── Chưa hết deadline (hoặc deadline = NULL)
├── Company APPROVED (loại PENDING / REJECTED / SUSPENDED)
└── Không làm lộ dữ liệu nội bộ

Quyết định nghiệp vụ
├── Major: ngoài P0
├── Employment Type + Work Mode: tách riêng
├── Bookmark: P1
├── deadline = NULL: vẫn hiển thị
├── Sắp xếp: created_at DESC, id DESC
└── Company SUSPENDED: ẩn Job, không tự đổi trạng thái
```

---

## 23. KẾT LUẬN

Module 07 Job Discovery là chức năng khám phá Job công khai dành cho sinh viên và các actor khác. Phạm vi P0 tập trung vào danh sách, tìm kiếm, lọc, sắp xếp, phân trang và xem chi tiết Job. Bookmark Job là chức năng P1, không bắt buộc cho MVP nhưng được thiết kế để dễ triển khai sau.

**Mã lỗi API & Bookmark:** Đã chốt (`BR-JDISC-26`).

**Trạng thái Decision Points:** Toàn bộ **9/9 (100%) DECISION POINTS** đã được chốt và đồng bộ schema ở `TASK-S3-04` (`work_mode` enum nullable, `companies.industry VARCHAR(100) NULL`, quy ước `deadline` hết hạn sau `23:59:59` UTC+7 `Asia/Ho_Chi_Minh`).

### Các nguyên tắc kiến trúc cần giữ:

- **Module 07 không sở hữu vòng đời Job** — Module 06 quản lý.
- **Không truy cập trực tiếp repository nội bộ Module 06** — sử dụng public contract.
- **Backend enforce tất cả điều kiện công khai** — Frontend chỉ hỗ trợ UX.
- **Module 08 phải tự kiểm tra lại** trạng thái Job khi tạo Application.

### Tiếp theo:

Toàn bộ các DECISION POINTS (#1–#9) đã được chốt; Backend P0/P1 và Frontend UI (`/student/jobs`, `/student/jobs/:jobId`, `/student/saved-jobs`) đã triển khai đồng bộ. **Trạng thái hiện tại: P0/P1 IMPLEMENTED (BE + FE) — chờ kiểm thử tích hợp/E2E và luồng Apply (Module 08).**
