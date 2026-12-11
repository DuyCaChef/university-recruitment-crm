# Báo cáo chuẩn hóa typography toàn frontend AGU CRM

## 1. Thông tin chung

| Thuộc tính | Giá trị |
|---|---|
| Hạng mục | Chuẩn hóa typography trên toàn bộ frontend |
| Ngày thực hiện | 2026-12-11 |
| Phạm vi | Shared UI, layout/navigation, Auth, Student, Career Profile, Company, CRM, Pipeline và nội dung Admin khai báo trong router |
| Kết quả | Đã hoàn tất rà soát và cập nhật 47 file frontend cùng tài liệu design system |

## 2. Tóm tắt

Typography được chuyển sang các utility semantic hiện có trong Tailwind, căn theo vai trò của nội dung thay vì thay thế máy móc từng class:

- Tiêu đề trang, khu vực và component được chuẩn hóa theo `text-h1`, `text-h2` và `text-h3`.
- Nội dung thường, mô tả hỗ trợ và metadata được phân tách bằng `text-body`, `text-body-lg`, `text-small` và `text-caption`.
- `text-display` được sử dụng có chọn lọc cho điểm nhấn 404.
- Mã số thuế, email định danh và mã sinh viên dùng `text-mono font-mono`; số liệu hoặc số thứ tự thông thường không dùng monospace.
- Mục typography trong [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md) được đồng bộ với cấu hình hiện hành.

Không thay đổi thang chữ trong [tailwind.config.js](../../frontend/tailwind.config.js), nền tảng typography trong [globals.css](../../frontend/src/styles/globals.css), hoặc token/theme trong [tokens.css](../../frontend/src/styles/tokens.css). Không thay đổi logic nghiệp vụ, hành vi định tuyến, API, nội dung, màu sắc hay bố cục.

## 3. Nguồn typography và quy tắc áp dụng

Thang chữ được giữ nguyên theo cấu hình hiện có:

| Utility | Cỡ chữ | Vai trò |
|---|---:|---|
| `text-display` | 32px | Điểm nhấn hoặc KPI nổi bật, dùng tiết chế |
| `text-h1` | 24px | Tiêu đề trang |
| `text-h2` | 20px | Tiêu đề khu vực chính |
| `text-h3` | 18px | Tiêu đề thẻ, dialog và tiểu mục |
| `text-body-lg` | 16px | Nội dung cần tăng khả năng đọc |
| `text-body` | 14px | Nội dung CRM thông thường |
| `text-small` | 13px | Mô tả, nhãn và nội dung hỗ trợ |
| `text-caption` | 12px | Metadata ngắn và chú thích phụ |
| `text-mono` | 13px | Cỡ chữ dành cho dữ liệu dạng mã |

Nền tảng hiện hành là HTML 16px, body 14px / line-height 1.5, font Be Vietnam Pro và JetBrains Mono. `text-mono` chỉ định nghĩa cỡ chữ; phải kết hợp `font-mono` khi nội dung thực sự cần kiểu monospace.

## 4. Công việc theo batch

### Batch 1 — Shared UI Components

Chuẩn hóa typography ở button variants, badge, alert, banner, dialog, input/form styles, TagInput và logo thương hiệu. Helper/error text và nội dung hỗ trợ được đưa về semantic scale phù hợp; giữ nguyên variants, API component và hành vi.

Files: [Alert.tsx](../../frontend/src/components/ui/Alert.tsx), [BrandLogo.tsx](../../frontend/src/components/ui/BrandLogo.tsx), [Button.tsx](../../frontend/src/components/ui/Button.tsx), [FormDialog.tsx](../../frontend/src/components/ui/FormDialog.tsx), [TagInput.tsx](../../frontend/src/components/ui/TagInput.tsx), [fieldStyles.ts](../../frontend/src/components/ui/fieldStyles.ts), [variants.ts](../../frontend/src/components/ui/variants.ts).

### Batch 2 — Layout và navigation

Chuẩn hóa tiêu đề layout, nhãn điều hướng, nội dung sidebar/mobile navigation và public layout. Giữ cách điều hướng responsive; tiêu đề app layout vẫn giảm cỡ trên mobile để phù hợp header cố định.

Files: [AppLayout.tsx](../../frontend/src/layouts/AppLayout.tsx), [PublicLayout.tsx](../../frontend/src/layouts/PublicLayout.tsx), [AppSidebar.tsx](../../frontend/src/layouts/app-navigation/AppSidebar.tsx), [MobileNavigation.tsx](../../frontend/src/layouts/app-navigation/MobileNavigation.tsx), [NavItemLink.tsx](../../frontend/src/layouts/app-navigation/NavItemLink.tsx), [NavItemList.tsx](../../frontend/src/layouts/app-navigation/NavItemList.tsx).

### Batch 3 — Authentication

Chuẩn hóa tiêu đề, mô tả, helper/error text, stepper, CTA và thông tin định danh trong các trang/thành phần Auth. Các cỡ heading tùy chỉnh được thay bằng semantic utility phù hợp; nội dung email dạng định danh dùng monospace.

Components: [AguSsoButton.tsx](../../frontend/src/features/auth/components/AguSsoButton.tsx), [CompanyRegisterSuccessState.tsx](../../frontend/src/features/auth/components/CompanyRegisterSuccessState.tsx), [CredentialsLoginForm.tsx](../../frontend/src/features/auth/components/CredentialsLoginForm.tsx), [ForgotPasswordModal.tsx](../../frontend/src/features/auth/components/ForgotPasswordModal.tsx), [RegistrationStepper.tsx](../../frontend/src/features/auth/components/RegistrationStepper.tsx).

Pages: [AuthCallbackPage.tsx](../../frontend/src/features/auth/pages/AuthCallbackPage.tsx), [ChangePasswordPage.tsx](../../frontend/src/features/auth/pages/ChangePasswordPage.tsx), [CompanyRegisterPage.tsx](../../frontend/src/features/auth/pages/CompanyRegisterPage.tsx), [ForbiddenPage.tsx](../../frontend/src/features/auth/pages/ForbiddenPage.tsx), [UnauthorizedPage.tsx](../../frontend/src/features/auth/pages/UnauthorizedPage.tsx).

### Batch 4 — Student, Career Profile và Company

Chuẩn hóa trang hồ sơ, thông tin học thuật, dự án/kinh nghiệm/kỹ năng, thẻ ứng viên, bộ lọc, chi tiết hồ sơ và các màn hồ sơ/xét duyệt doanh nghiệp. Bảng dữ liệu và thông tin quan trọng được giữ ở cỡ dễ đọc; mã sinh viên và mã số thuế được xử lý như định danh.

Student: [AcademicInfoCard.tsx](../../frontend/src/features/students/components/AcademicInfoCard.tsx), [CvsSection.tsx](../../frontend/src/features/students/components/CvsSection.tsx), [DeleteConfirmDialog.tsx](../../frontend/src/features/students/components/DeleteConfirmDialog.tsx), [ExperiencesSection.tsx](../../frontend/src/features/students/components/ExperiencesSection.tsx), [ProjectsSection.tsx](../../frontend/src/features/students/components/ProjectsSection.tsx), [SkillsSection.tsx](../../frontend/src/features/students/components/SkillsSection.tsx), [VisibilityToggleCard.tsx](../../frontend/src/features/students/components/VisibilityToggleCard.tsx), [StudentJobsPage.tsx](../../frontend/src/features/students/pages/StudentJobsPage.tsx), [StudentProfilePage.tsx](../../frontend/src/features/students/pages/StudentProfilePage.tsx).

Career Profile: [CareerProfileCard.tsx](../../frontend/src/features/career-profiles/components/CareerProfileCard.tsx), [CareerProfileDetailHeader.tsx](../../frontend/src/features/career-profiles/components/CareerProfileDetailHeader.tsx), [CareerProfileDetailSections.tsx](../../frontend/src/features/career-profiles/components/CareerProfileDetailSections.tsx), [CareerProfileFilterBar.tsx](../../frontend/src/features/career-profiles/components/CareerProfileFilterBar.tsx), [CareerProfileDetailPage.tsx](../../frontend/src/features/career-profiles/pages/CareerProfileDetailPage.tsx), [CareerProfilesPage.tsx](../../frontend/src/features/career-profiles/pages/CareerProfilesPage.tsx).

Company: [CompanyVerificationDetailDrawer.tsx](../../frontend/src/features/companies/components/CompanyVerificationDetailDrawer.tsx), [VerifyCompanyModals.tsx](../../frontend/src/features/companies/components/VerifyCompanyModals.tsx), [CompanyApprovalsPage.tsx](../../frontend/src/features/companies/pages/CompanyApprovalsPage.tsx), [CompanyVerificationStatusPage.tsx](../../frontend/src/features/companies/pages/CompanyVerificationStatusPage.tsx), [EmployerProfilePage.tsx](../../frontend/src/features/companies/pages/EmployerProfilePage.tsx).

### Batch 5 — CRM, Pipeline, Admin, 404 và tài liệu

Chuẩn hóa tiêu đề và nội dung của CRM/Pipeline, nội dung placeholder Admin khai báo trong router và trang 404. Đồng bộ tài liệu typography mà không chỉnh các phần design system khác.

Files: [CareerCenterCrmPage.tsx](../../frontend/src/features/crm/pages/CareerCenterCrmPage.tsx), [EmployerPipelinePage.tsx](../../frontend/src/features/pipeline/pages/EmployerPipelinePage.tsx), [router.tsx](../../frontend/src/app/router.tsx), [NotFoundPage.tsx](../../frontend/src/pages/NotFoundPage.tsx), [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md).

## 5. Ngoại lệ được giữ lại

- Tiêu đề chính trong header mobile của `AppLayout` vẫn dùng cỡ responsive nhỏ hơn desktop để tránh gây tràn hoặc phá vỡ header cố định.
- `text-caption` tiếp tục được dùng cho metadata ngắn, bộ đếm, nhãn trạng thái và overline ngắn trong luồng đăng nhập; đây là các vai trò ngắn/thứ yếu, không phải đoạn nội dung cần đọc dài.
- `tabular-nums` được giữ cho số liệu cần căn cột; không đồng nghĩa với việc dùng font monospace.
- Không còn utility cỡ chữ Tailwind mặc định (`text-xs`, `text-sm`, `text-base`, …) hoặc arbitrary font-size trong `frontend/src` sau rà soát.

## 6. Kiểm tra chất lượng

| Kiểm tra | Kết quả |
|---|---|
| `npm.cmd run lint` (chạy tại `frontend/`) | Thành công, exit code 0 |
| `npm.cmd run build` (chạy tại `frontend/`) | Thành công; `tsc -b` và Vite production build hoàn tất |
| `git diff --check` | Thành công |
| Tìm utility cỡ chữ mặc định/arbitrary trong `frontend/src` | Không còn kết quả |
| Test tự động | Không có script test trong `frontend/package.json` |

## 7. Visual QA và giới hạn

Đã mở frontend local để xem Login, đăng ký doanh nghiệp và trang 404. Biểu mẫu đăng ký được xem ở light và dark theme trên mobile; kiểm tra kích thước/overflow tại 375px, 768px, 1024px, 1025px và 1440px. Không phát hiện tràn ngang ở các màn đã kiểm tra.

Các màn cần phiên đăng nhập như dashboard, bảng dữ liệu và hồ sơ Employer không được kiểm tra trực quan trong browser do không có phiên xác thực. Typography trong mã nguồn các khu vực này đã được rà soát; cần kiểm tra trực quan bổ sung khi có tài khoản/phiên phù hợp.

## 8. Kết luận

Refactor tập trung vào typography, không thay đổi thang cấu hình hoặc theme tokens. Các component và page được rà theo vai trò nội dung, tài liệu đã đồng bộ với cấu hình thực tế, lint/build và kiểm tra diff đều đạt. Những giới hạn còn lại chủ yếu là visual QA trên các route được bảo vệ bởi đăng nhập.
