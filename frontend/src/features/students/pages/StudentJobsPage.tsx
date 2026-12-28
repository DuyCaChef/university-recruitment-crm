import type { ReactElement } from "react";
import { JobDiscoveryPage } from "@/features/jobs/pages/JobDiscoveryPage";

/**
 * StudentJobsPage — Trang Danh sách & Tìm kiếm việc làm dành cho sinh viên (/student/jobs).
 * Tái sử dụng JobDiscoveryPage trong feature jobs để tuân thủ quy ước module hóa (DESIGN_SYSTEM.md §8.1).
 */
export default function StudentJobsPage(): ReactElement {
  return <JobDiscoveryPage />;
}
