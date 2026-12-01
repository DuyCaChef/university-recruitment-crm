# Báo cáo triển khai Giao diện Frontend Module 04 (Employer & Career Center)

## 1. Thông tin chung

| Thuộc tính | Giá trị |
|---|---|
| **Hạng mục** | Hoàn thiện Giao diện Frontend Module 04 — Company Registration & Verification |
| **Ngày thực hiện** | 2026-12-01 |
| **Phạm vi** | Feature `companies` (API client, TanStack Query hooks, schemas, components, pages), `AppLayout`, `EmployerPipelinePage`, `AppRouter` |
| **Module liên quan** | Module 04 (`FR-CVR-02`, `FR-CVR-03`, `FR-CVR-04`, `FR-CVR-05`, `FR-CVR-06`, `FR-CVR-07`, `FR-CVR-08`, `FR-CVR-09`) |
| **Công nghệ** | React 19, TypeScript (Strict / `verbatimModuleSyntax`), Vite 8, Tailwind CSS, TanStack Query v5, React Hook Form, Zod, Lucide React |
| **Kết quả kiểm thử** | `npm.cmd run lint` (0 errors, 0 warnings), `npm.cmd run build` (`tsc -b && vite build` thành công) |

---

## 2. Tổng quan công việc đã thực hiện

Đợt triển khai này hoàn thiện toàn bộ giao diện Frontend của Module 04 cho cả **Employer** và **Career Center**, đồng thời thay thế hoàn toàn cơ chế đọc trạng thái doanh nghiệp từ `localStorage` sang dữ liệu thực tế từ cơ sở dữ liệu thông qua API `CompanyModule`:

1. **Tầng API Client, Kiểu dữ liệu & React Query Hooks (`frontend/src/features/companies/`)**:
   - Xây dựng `companyApi` kết nối đồng bộ tới 7 endpoint Backend của `EmployerCompanyController` và `CareerCenterCompanyController`.
   - Cung cấp bộ hooks TanStack Query v5: `useMyCompany`, `useUpdateMyCompany`, `useUploadCompanyLogo`, `useSubmitCompanyVerification` (phía Employer) và `useCompanyVerificationQueue`, `useCompanyVerificationDetail`, `useVerifyCompany` (phía Career Center).
2. **Không gian Employer (`/employer/profile`, `/pending-approval`, `/employer/verification-status`, `AppLayout`, `EmployerPipelinePage`)**:
   - Nâng cấp `/employer/profile` thành trang **Hồ sơ Doanh nghiệp & Xác thực** đầy đủ: hiển thị trạng thái dẫn xuất (`NOT_SUBMITTED`, `PENDING_REVIEW`, `REJECTED` kèm lý do từ chối, `APPROVED`, `SUSPENDED`), form cập nhật hồ sơ, upload logo (PNG/JPG/WEBP $\le 5\text{MB}$), tự động khóa input khi `canEditProfile === false`, lịch sử các lần gửi duyệt và nút **"Gửi yêu cầu xét duyệt"** / **"Nộp lại hồ sơ"** kèm hộp thoại xác nhận.
   - Kết nối `useMyCompany` vào `AppLayout.tsx`, `CompanyVerificationStatusPage.tsx` và `EmployerPipelinePage.tsx` để đồng bộ trực tiếp từ CSDL.
3. **Không gian Career Center (`/career-center/approvals/companies`)**:
   - Xây dựng trang **Thẩm định Doanh nghiệp** (`CompanyApprovalsPage`) thay thế placeholder `CareerCenterCrmPage` trên route `/career-center/approvals/companies`.
   - Hỗ trợ bộ lọc trạng thái (`Chờ duyệt`, `Đã duyệt`, `Từ chối`, `Tất cả`), tìm kiếm có debounce theo tên/MST/email, sắp xếp theo `createdAt` hoặc `reviewedAt`, bảng hàng đợi phân trang, Drawer xem chi tiết hồ sơ + người liên hệ chính + toàn bộ lịch sử từ chối cũ, hộp thoại xác nhận Phê duyệt và Modal Từ chối bắt buộc nhập lý do.

---

## 3. Danh sách các file đã tạo mới & chỉnh sửa

### 3.1. Files tạo mới

| STT | Tệp tin | Vai trò & Chức năng chính |
|---|---|---|
| 1 | [types.ts](../../frontend/src/features/companies/types.ts) | Định nghĩa toàn bộ TypeScript types/interfaces cho hồ sơ doanh nghiệp, trạng thái dẫn xuất (`DerivedVerificationDisplayState`), payload cập nhật, phản hồi upload logo, lịch sử request, hàng đợi Review Queue, chi tiết xét duyệt và quyết định Approve/Reject khớp 100% contract Backend. |
| 2 | [companyProfile.schema.ts](../../frontend/src/features/companies/schemas/companyProfile.schema.ts) | Zod schemas thẩm định form cập nhật hồ sơ (`companyProfileSchema`: tên, email, MST 10/13 số, SĐT VN theo `VN_PHONE_REGEX`, URL website, địa chỉ, lĩnh vực, quy mô, mô tả tối đa 1000 ký tự) và modal từ chối (`rejectCompanySchema`: lý do bắt buộc 1–2000 ký tự); đồng thời khai báo hằng số kiểm tra logo (`ALLOWED_COMPANY_LOGO_TYPES`, `MAX_COMPANY_LOGO_BYTES`, `COMPANY_SIZE_OPTIONS`). |
| 3 | [companyApi.ts](../../frontend/src/features/companies/api/companyApi.ts) | API client sử dụng `axiosClient` và hàm `unwrapData<T>` chuẩn (bóc lớp `AxiosResponse` và envelope `{ statusCode, message, data }`) cho các endpoint: `GET /companies/me`, `PATCH /companies/me`, `POST /companies/me/logo` (`multipart/form-data`), `POST /companies/me/verification-requests`, `GET /career-center/company-verifications`, `GET /career-center/companies/:id/verification-detail` và `PATCH /career-center/companies/:id/verify`. |
| 4 | [useCompanyQueries.ts](../../frontend/src/features/companies/hooks/useCompanyQueries.ts) | Khai báo `COMPANY_QUERY_KEYS` và các hooks TanStack Query: `useMyCompany`, `useUpdateMyCompany`, `useUploadCompanyLogo`, `useSubmitCompanyVerification`, `useCompanyVerificationQueue` (`keepPreviousData`), `useCompanyVerificationDetail`, `useVerifyCompany` kèm cập nhật cache và invalidate query tự động sau mutation. |
| 5 | [verificationDisplay.ts](../../frontend/src/features/companies/utils/verificationDisplay.ts) | Tách cấu hình nhãn, badge variant, tiêu đề và mô tả cho 5 trạng thái dẫn xuất (`DERIVED_VERIFICATION_UI`), 3 trạng thái request (`REQUEST_STATUS_META`) và nhãn quan hệ CRM (`RELATIONSHIP_STATUS_LABELS`) để dùng thống nhất trên toàn UI. |
| 6 | [EmployerProfilePage.tsx](../../frontend/src/features/companies/pages/EmployerProfilePage.tsx) | Trang `/employer/profile`: hiển thị thẻ trạng thái dẫn xuất & khung lý do từ chối khi `REJECTED`, nút **"Gửi yêu cầu xét duyệt"** / **"Nộp lại hồ sơ"** (chặn gửi khi form đang có thay đổi chưa lưu `isDirty`, kèm dialog xác nhận), khối xem & tải lên logo doanh nghiệp, biểu mẫu cập nhật 9 trường thông tin công ty (khóa toàn bộ input/nút khi `canEditProfile === false`, bắt lỗi `E02` trùng MST) và bảng lịch sử các lần gửi duyệt. |
| 7 | [CompanyVerificationDetailDrawer.tsx](../../frontend/src/features/companies/components/CompanyVerificationDetailDrawer.tsx) | Slide-over Drawer (hỗ trợ phím `Escape`) dành cho Career Center: hiển thị đầy đủ thông tin pháp nhân, logo, người liên hệ chính, thống kê số lần gửi/bị từ chối (`submissionStats`), dòng thời gian toàn bộ lịch sử xét duyệt & các lý do từ chối trước đó, cùng nút **Phê duyệt** / **Từ chối** khi hồ sơ còn `PENDING`. |
| 8 | [VerifyCompanyModals.tsx](../../frontend/src/features/companies/components/VerifyCompanyModals.tsx) | Chứa `ApproveCompanyDialog` (hộp thoại xác nhận phê duyệt) và `RejectCompanyDialog` (modal dùng React Hook Form + `rejectCompanySchema` + `useWatch()` đếm ký tự, bắt buộc nhập `rejection_reason` khi từ chối). |
| 9 | [CompanyApprovalsPage.tsx](../../frontend/src/features/companies/pages/CompanyApprovalsPage.tsx) | Màn hình `/career-center/approvals/companies`: bộ lọc tab trạng thái (`Chờ duyệt`, `Đã duyệt`, `Từ chối`, `Tất cả`), ô tìm kiếm có debounce (`useDebounce` 350ms), chọn trường sắp xếp (`createdAt` / `reviewedAt`) và chiều sắp xếp (`asc` / `desc`), bảng hàng đợi phân trang (10 dòng/trang), thao tác nhanh **Chi tiết** / **Duyệt** / **Từ chối** và đồng bộ với Drawer & Modals. |

### 3.2. Files đã chỉnh sửa

| STT | Tệp tin | Chi tiết thay đổi & Chức năng |
|---|---|---|
| 1 | [CompanyVerificationStatusPage.tsx](../../frontend/src/features/companies/pages/CompanyVerificationStatusPage.tsx) | Chuyển từ đọc `localStorage` (`getStoredUser` / `getEmployerVerificationInfo`) sang gọi `useMyCompany()` để đồng bộ trạng thái thật từ CSDL; bổ sung loading skeleton, error retry, hiển thị 5 trạng thái dẫn xuất (`NOT_SUBMITTED`, `PENDING_REVIEW`, `REJECTED`, `APPROVED`, `SUSPENDED`), hiển thị logo, lịch sử request và nút gửi/nộp lại xét duyệt nhanh qua `useSubmitCompanyVerification()`. |
| 2 | [AppLayout.tsx](../../frontend/src/layouts/AppLayout.tsx) | Gọi `useMyCompany({ enabled: role === "EMPLOYER" })` thay cho đọc `localStorage`; đồng bộ tên doanh nghiệp (`company.name`) và logo (`company.logoUrl`) lên Sidebar/Header; hiển thị Banner cảnh báo trạng thái xác thực theo dữ liệu thật (`NOT_SUBMITTED`, `PENDING_REVIEW`, `REJECTED` kèm `latestRejectionReason`, `SUSPENDED`) với nút dẫn tới `/employer/profile` và `/pending-approval`; bổ sung `queryClient.clear()` trong `handleLogout` để xóa cache khi đổi tài khoản. |
| 3 | [EmployerPipelinePage.tsx](../../frontend/src/features/pipeline/pages/EmployerPipelinePage.tsx) | Kết nối `useMyCompany()` thay cho `localStorage`; vô hiệu hóa nút **"Tạo tin tuyển dụng mới"** khi `verificationStatus !== "APPROVED"` kèm tooltip động (`lockHint`) và liên kết điều hướng phù hợp tới `/employer/profile` hoặc `/pending-approval`. |
| 4 | [router.tsx](../../frontend/src/app/router.tsx) | Lazy-load `EmployerProfilePage` và `CompanyApprovalsPage`; cập nhật route `/employer/profile` trỏ về `EmployerProfilePage`; bọc không gian `<AppLayout role="CAREER_CENTER">` bởi `<ProtectedWorkspaceGuard allowedRoles={["CAREER_CENTER"]} />` và gắn route `/career-center/approvals/companies` về `CompanyApprovalsPage` (giữ `CareerCenterCrmPage` cho các route CRM còn lại). |

---

## 4. Chi tiết luồng nghiệp vụ đã xử lý

### 4.1. Luồng phía Employer (`FR-CVR-02`, `FR-CVR-03`, `FR-CVR-04`, `FR-CVR-08`, `FR-CVR-09`)
- **Đồng bộ trạng thái xuyên suốt UI**: Khi đăng nhập với vai trò `EMPLOYER`, `AppLayout`, `CompanyVerificationStatusPage`, `EmployerProfilePage` và `EmployerPipelinePage` dùng chung cache TanStack Query `["companies", "me"]` từ `GET /api/v1/companies/me`. Mọi thay đổi từ hành động lưu hồ sơ, đổi logo hoặc gửi duyệt đều cập nhật tức thì Banner trên layout và trạng thái khóa nút tạo tin tuyển dụng.
- **Chỉnh sửa hồ sơ & Upload Logo**:
  - Khi `canEditProfile === true` (`NOT_SUBMITTED` hoặc `REJECTED`), Employer có thể sửa 9 trường thông tin và tải logo mới qua `POST /api/v1/companies/me/logo`.
  - Khi `canEditProfile === false` (`PENDING_REVIEW`, `APPROVED`, `SUSPENDED`), toàn bộ input, nút chọn logo và nút lưu tự động bị khóa (`disabled`) kèm banner giải thích.
- **Gửi / Nộp lại yêu cầu xét duyệt**:
  - Khi `canSubmit === true`, Employer bấm **"Gửi yêu cầu xét duyệt"** (lần đầu) hoặc **"Nộp lại hồ sơ"** (sau khi bị `REJECTED`), xác nhận trên `FormDialog` để gọi `POST /api/v1/companies/me/verification-requests`.
  - Nếu biểu mẫu đang có chỉnh sửa chưa lưu (`isDirty === true`), nút gửi duyệt được khóa tạm thời với nhắc nhở lưu thay đổi trước để bảo đảm Career Center thẩm định đúng dữ liệu mới nhất.

### 4.2. Luồng phía Career Center (`FR-CVR-05`, `FR-CVR-06`, `FR-CVR-07`)
- **Hàng đợi thẩm định (`/career-center/approvals/companies`)**:
  - Mặc định lọc `status = PENDING` và sắp xếp `createdAt asc` (hồ sơ gửi trước hiển thị trước).
  - Hỗ trợ chuyển tab `Chờ duyệt` / `Đã duyệt` / `Từ chối` / `Tất cả`, tìm kiếm có debounce (tên công ty, mã số thuế, email) và phân trang.
- **Xem chi tiết & Quyết định**:
  - Mở `CompanyVerificationDetailDrawer` xem toàn bộ thông tin pháp nhân, `primaryContact`, thống kê `totalSubmissions` / `rejectedCount` và toàn bộ lịch sử từ chối cũ kèm lý do.
  - Bấm **Phê duyệt** (mở `ApproveCompanyDialog`) hoặc **Từ chối** (mở `RejectCompanyDialog` bắt buộc nhập lý do). Sau khi `PATCH /api/v1/career-center/companies/:id/verify` thành công, hàng đợi và chi tiết được invalidate tự động để phản ánh trạng thái mới.

---

## 5. Kiểm tra chất lượng & Tuân thủ kỹ thuật

### 5.1. Tuân thủ Design System & Quy chuẩn mã nguồn
- Toàn bộ component sử dụng semantic design tokens (`bg-surface`, `bg-subtle`, `bg-canvas`, `border-line`, `text-ink`, `text-ink-2`, `text-ink-3`, `rounded-panel`, `rounded-card`, `rounded-button`, `bg-warning-bg`, `text-warning-ink`, `bg-danger-bg`, `text-danger-ink`, `bg-success-bg`, `text-success-ink`).
- Rà soát tự động bằng regex trên toàn bộ `frontend/src/features/companies`, `AppLayout.tsx`, `EmployerPipelinePage.tsx` và `router.tsx`: không có breakpoint `sm:`, `lg:`, `xl:` (chỉ dùng `md:` và `desktop:`) và không có mã màu hex hard-code.
- Tuân thủ React Compiler & TypeScript Strict (`verbatimModuleSyntax: true`): dùng `useWatch()` thay cho `watch()`, không dùng `any`, toàn bộ payload API được unwrap an toàn.

### 5.2. Kết quả kiểm thử tự động

Chạy trong thư mục `frontend/`:

1. **ESLint (`npm.cmd run lint`)**:
   - Kết quả: Exit code `0` — **0 errors, 0 warnings**.
2. **TypeScript & Vite Production Build (`npm.cmd run build` → `tsc -b && vite build`)**:
   - Kết quả: Exit code `0` — biên dịch `2219 modules` và đóng gói production bundle hoàn tất trong `15.35s`.
   - Các chunk liên quan được tách riêng gọn nhẹ:
     - `CompanyVerificationStatusPage-*.js`: `10.21 kB`
     - `EmployerProfilePage-*.js`: `17.59 kB`
     - `CompanyApprovalsPage-*.js`: `26.69 kB`
