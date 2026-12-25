import {
  formatDateOnlyVi,
  getTodayVnDateString,
} from "./jobDisplay";
import {
  isValidCalendarDateOnly,
  MAX_JOB_TITLE_LENGTH,
  parseSalaryInput,
  type EmployerJobFormValues,
} from "../schemas/jobForm.schema";

export interface JobReadinessItem {
  id: "title" | "type" | "desc" | "salary" | "deadline";
  targetId: string;
  label: string;
  ok: boolean;
}

export function getJobReadinessChecklist(
  values: Pick<
    EmployerJobFormValues,
    | "title"
    | "description"
    | "employmentType"
    | "salaryMin"
    | "salaryMax"
    | "deadline"
  >,
  todayVn: string = getTodayVnDateString(),
): JobReadinessItem[] {
  const title = values.title.trim();
  const minSalary = parseSalaryInput(values.salaryMin);
  const maxSalary = parseSalaryInput(values.salaryMax);
  const hasSalaryRangeConflict =
    minSalary.valid &&
    maxSalary.valid &&
    minSalary.value !== null &&
    maxSalary.value !== null &&
    maxSalary.value < minSalary.value;
  const deadline = values.deadline.trim();

  return [
    {
      id: "title",
      targetId: "job-title",
      label: "Tiêu đề vị trí (1–200 ký tự)",
      ok: title.length > 0 && title.length <= MAX_JOB_TITLE_LENGTH,
    },
    {
      id: "type",
      targetId: "job-employment-type-internship",
      label: "Loại hình tuyển dụng",
      ok: values.employmentType !== "",
    },
    {
      id: "desc",
      targetId: "job-description",
      label: "Mô tả công việc chi tiết",
      ok: values.description.trim().length > 0,
    },
    {
      id: "salary",
      targetId: "job-salary-min",
      label: "Mức lương hợp lệ / Thỏa thuận",
      ok: minSalary.valid && maxSalary.valid && !hasSalaryRangeConflict,
    },
    {
      id: "deadline",
      targetId: "job-deadline",
      label:
        deadline === ""
          ? "Tuyển liên tục (không giới hạn)"
          : `Hạn nộp ${formatDateOnlyVi(deadline)}`,
      ok:
        deadline === "" ||
        (isValidCalendarDateOnly(deadline) && deadline >= todayVn),
    },
  ];
}
