import { z } from "zod";
import {
  formatDateOnlyVi,
  getTodayVnDateString,
} from "../constants/jobDisplay";
import type {
  CreateEmployerJobPayload,
  EmployerJobItem,
  EmploymentType,
  UpdateEmployerJobPayload,
  WorkMode,
} from "../types";

export const MAX_JOB_TITLE_LENGTH = 200;
export const MAX_JOB_LOCATION_LENGTH = 255;
export const MAX_JOB_SALARY = 9_999_999_999_999.99;
export const MAX_JOB_SKILLS = 30;
export const MAX_JOB_SKILL_NAME_LENGTH = 100;
export const MAX_JOB_SKILL_LEVEL_LENGTH = 30;

export const JOB_SKILL_LEVEL_OPTIONS = [
  "Cơ bản",
  "Khá",
  "Thành thạo",
  "Chuyên sâu",
] as const;

export interface JobSkillDomainGroup {
  key: "tech" | "economics" | "agri" | "soft";
  label: string;
  skills: readonly string[];
}

/**
 * Nhóm gợi ý kỹ năng đa ngành theo các khối đào tạo chính của Trường Đại học An Giang (AGU).
 */
export const JOB_SKILL_DOMAIN_GROUPS: readonly JobSkillDomainGroup[] = [
  {
    key: "tech",
    label: "CNTT & Kỹ thuật",
    skills: [
      "TypeScript",
      "React",
      "NestJS",
      "PostgreSQL",
      "SQL",
      "Python",
      "Git",
      "UI/UX",
    ],
  },
  {
    key: "economics",
    label: "Kinh tế & Văn phòng",
    skills: [
      "Excel nâng cao",
      "Kế toán",
      "Marketing",
      "Bán hàng",
      "Phân tích tài chính",
      "Chăm sóc khách hàng",
      "Tin học văn phòng",
    ],
  },
  {
    key: "agri",
    label: "Nông – Thủy sản",
    skills: [
      "Quy trình VietGAP",
      "Kiểm nghiệm chất lượng",
      "Kỹ thuật hiện trường",
      "Nuôi trồng thủy sản",
      "Bảo vệ thực vật",
      "Xử lý số liệu",
    ],
  },
  {
    key: "soft",
    label: "Ngoại ngữ & Kỹ năng mềm",
    skills: [
      "Tiếng Anh giao tiếp",
      "IELTS",
      "Biên - Phiên dịch",
      "Thuyết trình",
      "Làm việc nhóm",
      "Quản lý dự án",
    ],
  },
];

export const JOB_LOCATION_PRESETS = [
  "Long Xuyên, An Giang",
  "Châu Đốc, An Giang",
  "Cần Thơ",
  "TP. Hồ Chí Minh",
  "Làm việc từ xa",
] as const;

export interface JobSalaryPreset {
  id: string;
  label: string;
  min: string;
  max: string;
}

export const JOB_SALARY_PRESETS: readonly JobSalaryPreset[] = [
  { id: "negotiable", label: "Thỏa thuận", min: "", max: "" },
  {
    id: "intern",
    label: "3 – 5 triệu (Thực tập)",
    min: "3000000",
    max: "5000000",
  },
  {
    id: "fresher",
    label: "6 – 9 triệu (Mới ra trường)",
    min: "6000000",
    max: "9000000",
  },
  { id: "junior", label: "10 – 15 triệu", min: "10000000", max: "15000000" },
];

export const JOB_DEADLINE_PRESET_DAYS = [15, 30, 60] as const;

export const AGU_STANDARD_DESCRIPTION_TEMPLATE = `1. Giới thiệu vị trí:
- Tham gia cùng đội ngũ chuyên môn trong môi trường thực tế, có người hướng dẫn trực tiếp.

2. Nhiệm vụ chính:
- 
- 

3. Yêu cầu dành cho sinh viên / ứng viên AGU:
- Sinh viên năm 3, năm 4 hoặc vừa tốt nghiệp chuyên ngành liên quan.
- Chủ động học hỏi, tinh thần trách nhiệm và phối hợp nhóm tốt.

4. Quyền lợi & Lộ trình phát triển:
- Hỗ trợ xác nhận dấu thực tập / cơ hội trở thành nhân viên chính thức sau đánh giá.
- Phụ cấp / lương thưởng theo năng lực và hiệu quả công việc.`;

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const SALARY_NUMBER_REGEX = /^-?\d+(?:\.\d+)?$/;
const GROUPED_DOT_SALARY_REGEX = /^-?\d{1,3}(?:\.\d{3})+$/;
const GROUPED_COMMA_SALARY_REGEX = /^-?\d{1,3}(?:,\d{3})+$/;

/**
 * Kiểm tra chuỗi ngày YYYY-MM-DD có tồn tại thật trên lịch (khớp backend job-date.util.ts).
 */
export function isValidCalendarDateOnly(value: string): boolean {
  if (!DATE_ONLY_REGEX.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

/**
 * Cộng thêm số ngày dương vào chuỗi YYYY-MM-DD bằng toán học UTC thuần để tránh lệch múi giờ.
 */
export function addDaysToDateOnly(dateOnly: string, days: number): string {
  const [year, month, day] = dateOnly.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export type SalaryParseErrorReason = "format" | "negative" | "decimals" | "max";

export interface SalaryParseResult {
  valid: boolean;
  value: number | null;
  reason?: SalaryParseErrorReason;
}

/**
 * Phân tích chuỗi lương thô (VNĐ) đồng bộ với Backend:
 * - Chuỗi rỗng -> null (lương thỏa thuận / để trống).
 * - Tự động chuẩn hóa dấu phân cách hàng nghìn phổ biến tại VN (VD: "5.000.000", "5,000,000", "5 000 000").
 * - Không chấp nhận ký tự lạ, số mũ (1e5), số âm (BR-JOB-12), > 2 chữ số thập phân hoặc vượt DECIMAL(15,2).
 */
export function parseSalaryInput(raw: string): SalaryParseResult {
  const compact = raw.trim().replace(/\s+/g, "");
  if (compact === "") {
    return { valid: true, value: null };
  }

  let normalized = compact;
  if (GROUPED_DOT_SALARY_REGEX.test(compact)) {
    normalized = compact.replace(/\./g, "");
  } else if (GROUPED_COMMA_SALARY_REGEX.test(compact)) {
    normalized = compact.replace(/,/g, "");
  }

  if (!SALARY_NUMBER_REGEX.test(normalized)) {
    return { valid: false, value: null, reason: "format" };
  }

  const numericValue = Number(normalized);
  if (!Number.isFinite(numericValue)) {
    return { valid: false, value: null, reason: "format" };
  }

  if (numericValue < 0) {
    return { valid: false, value: null, reason: "negative" };
  }

  const decimalPart = normalized.split(".")[1];
  if (decimalPart && decimalPart.length > 2) {
    return { valid: false, value: null, reason: "decimals" };
  }

  if (numericValue > MAX_JOB_SALARY) {
    return { valid: false, value: null, reason: "max" };
  }

  return { valid: true, value: numericValue };
}

function getSalaryErrorMessage(
  label: string,
  reason?: SalaryParseErrorReason,
): string {
  switch (reason) {
    case "negative":
      return `${label} không được âm.`;
    case "decimals":
      return `${label} chỉ chấp nhận tối đa 2 chữ số thập phân.`;
    case "max":
      return `${label} vượt quá giới hạn cho phép.`;
    case "format":
    default:
      return `${label} phải là số hợp lệ (VD: 5000000 hoặc 5.000.000).`;
  }
}

export const jobSkillFieldSchema = z.object({
  skillName: z
    .string()
    .trim()
    .min(1, "Tên kỹ năng không được để trống.")
    .max(
      MAX_JOB_SKILL_NAME_LENGTH,
      `Tên kỹ năng không được vượt quá ${MAX_JOB_SKILL_NAME_LENGTH} ký tự.`,
    ),
  requiredLevel: z
    .string()
    .trim()
    .max(
      MAX_JOB_SKILL_LEVEL_LENGTH,
      `Mức độ yêu cầu không được vượt quá ${MAX_JOB_SKILL_LEVEL_LENGTH} ký tự.`,
    ),
});

export interface EmployerJobFormValues {
  title: string;
  description: string;
  location: string;
  employmentType: "" | EmploymentType;
  workMode: "" | WorkMode;
  salaryMin: string;
  salaryMax: string;
  deadline: string;
  skills: Array<{
    skillName: string;
    requiredLevel: string;
  }>;
}

export const DEFAULT_EMPLOYER_JOB_FORM_VALUES: EmployerJobFormValues = {
  title: "",
  description: "",
  location: "",
  employmentType: "",
  workMode: "",
  salaryMin: "",
  salaryMax: "",
  deadline: "",
  skills: [],
};

/**
 * Tạo Zod schema cho form Tạo/Sửa tin tuyển dụng.
 * Tham số `getTodayVn` được gọi động tại thời điểm validate để bảo đảm đúng mốc ngày
 * Việt Nam (Asia/Ho_Chi_Minh, UTC+7) ngay cả khi người dùng mở trang qua nửa đêm.
 */
export function createEmployerJobSchema(
  getTodayVn: () => string = getTodayVnDateString,
) {
  return z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Vui lòng nhập tiêu đề tin tuyển dụng.")
        .max(
          MAX_JOB_TITLE_LENGTH,
          `Tiêu đề tin tuyển dụng không được vượt quá ${MAX_JOB_TITLE_LENGTH} ký tự.`,
        ),
      description: z
        .string()
        .trim()
        .min(1, "Vui lòng nhập mô tả chi tiết công việc."),
      location: z
        .string()
        .trim()
        .max(
          MAX_JOB_LOCATION_LENGTH,
          `Địa điểm làm việc không được vượt quá ${MAX_JOB_LOCATION_LENGTH} ký tự.`,
        ),
      employmentType: z
        .enum(["", "FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"])
        .refine((val) => val !== "", "Vui lòng chọn loại hình tuyển dụng."),
      workMode: z.enum(["", "ONSITE", "REMOTE", "HYBRID"]),
      salaryMin: z.string(),
      salaryMax: z.string(),
      deadline: z.string(),
      skills: z
        .array(jobSkillFieldSchema)
        .max(
          MAX_JOB_SKILLS,
          `Chỉ được khai báo tối đa ${MAX_JOB_SKILLS} kỹ năng cho một tin tuyển dụng.`,
        ),
    })
    .superRefine((data, ctx) => {
      // 1. Kiểm tra BR-JOB-12: lương không âm và salaryMax >= salaryMin nếu cả hai có giá trị
      const minResult = parseSalaryInput(data.salaryMin);
      const maxResult = parseSalaryInput(data.salaryMax);

      if (!minResult.valid) {
        ctx.addIssue({
          code: "custom",
          path: ["salaryMin"],
          message: getSalaryErrorMessage(
            "Mức lương tối thiểu",
            minResult.reason,
          ),
        });
      }

      if (!maxResult.valid) {
        ctx.addIssue({
          code: "custom",
          path: ["salaryMax"],
          message: getSalaryErrorMessage("Mức lương tối đa", maxResult.reason),
        });
      }

      if (
        minResult.valid &&
        maxResult.valid &&
        minResult.value !== null &&
        maxResult.value !== null &&
        maxResult.value < minResult.value
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["salaryMax"],
          message:
            "Mức lương tối đa phải lớn hơn hoặc bằng mức lương tối thiểu.",
        });
      }

      // 2. Kiểm tra OQ-JOB-08 & múi giờ UTC+7: deadline cho phép để trống;
      // nếu nhập thì phải đúng định dạng ngày tồn tại và >= ngày hiện tại tại Việt Nam.
      const trimmedDeadline = data.deadline.trim();
      if (trimmedDeadline !== "") {
        if (!isValidCalendarDateOnly(trimmedDeadline)) {
          ctx.addIssue({
            code: "custom",
            path: ["deadline"],
            message:
              "Hạn nộp hồ sơ không hợp lệ. Vui lòng chọn ngày tồn tại trên lịch.",
          });
        } else {
          const todayVn = getTodayVn();
          if (trimmedDeadline < todayVn) {
            ctx.addIssue({
              code: "custom",
              path: ["deadline"],
              message: `Hạn nộp hồ sơ phải từ hôm nay (${formatDateOnlyVi(todayVn)}, giờ Việt Nam UTC+7) trở đi.`,
            });
          }
        }
      }

      // 3. Chống trùng lặp kỹ năng không phân biệt hoa/thường (khớp uq_job_skills_name ở Backend)
      const seenSkills = new Set<string>();
      data.skills.forEach((skill, index) => {
        const key = skill.skillName.trim().toLowerCase();
        if (!key) return;
        if (seenSkills.has(key)) {
          ctx.addIssue({
            code: "custom",
            path: ["skills", index, "skillName"],
            message: `Kỹ năng "${skill.skillName.trim()}" bị trùng lặp trong danh sách.`,
          });
        } else {
          seenSkills.add(key);
        }
      });
    });
}

/**
 * Chuyển đổi dữ liệu form đã vượt qua validate thành payload chuẩn cho POST /employer/jobs.
 * Không gửi các trường hệ thống (status, companyId, createdBy) theo BR-JOB-03.
 */
export function buildCreateJobPayload(
  values: EmployerJobFormValues,
): CreateEmployerJobPayload {
  const minParsed = parseSalaryInput(values.salaryMin);
  const maxParsed = parseSalaryInput(values.salaryMax);
  const trimmedLocation = values.location.trim();
  const trimmedDeadline = values.deadline.trim();

  const skills = values.skills
    .map((item) => {
      const skillName = item.skillName.trim();
      const requiredLevel = item.requiredLevel.trim();
      return {
        skillName,
        requiredLevel: requiredLevel || null,
      };
    })
    .filter((item) => item.skillName.length > 0);

  return {
    title: values.title.trim(),
    description: values.description.trim(),
    location: trimmedLocation || null,
    employmentType: values.employmentType as EmploymentType,
    workMode: values.workMode === "" ? null : values.workMode,
    salaryMin: minParsed.valid ? minParsed.value : null,
    salaryMax: maxParsed.valid ? maxParsed.value : null,
    deadline: trimmedDeadline || null,
    skills,
  };
}

/**
 * Schema tối giản khi tin đang ở trạng thái PUBLISHED (chỉ cho phép sửa trực tiếp description).
 */
export function createPublishedDescriptionOnlySchema() {
  return z.object({
    title: z.string(),
    description: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập mô tả chi tiết công việc."),
    location: z.string(),
    employmentType: z.enum([
      "",
      "FULL_TIME",
      "PART_TIME",
      "INTERNSHIP",
      "CONTRACT",
    ]),
    workMode: z.enum(["", "ONSITE", "REMOTE", "HYBRID"]),
    salaryMin: z.string(),
    salaryMax: z.string(),
    deadline: z.string(),
    skills: z.array(jobSkillFieldSchema),
  });
}

/**
 * Đưa dữ liệu tin tuyển dụng từ API về dạng giá trị hiển thị trên form chỉnh sửa.
 */
export function jobToFormValues(job: EmployerJobItem): EmployerJobFormValues {
  const cleanDeadline = job.deadline
    ? job.deadline.includes("T")
      ? job.deadline.split("T")[0]
      : job.deadline
    : "";

  return {
    title: job.title ?? "",
    description: job.description ?? "",
    location: job.location ?? "",
    employmentType: job.employmentType,
    workMode: job.workMode ?? "",
    salaryMin: job.salaryMin !== null ? String(job.salaryMin) : "",
    salaryMax: job.salaryMax !== null ? String(job.salaryMax) : "",
    deadline: cleanDeadline,
    skills: job.skills.map((skill) => ({
      skillName: skill.skillName,
      requiredLevel: skill.requiredLevel ?? "",
    })),
  };
}

function areSkillArraysEqual(
  current: EmployerJobItem["skills"],
  incoming: Array<{ skillName: string; requiredLevel: string | null }>,
): boolean {
  if (current.length !== incoming.length) return false;
  const sortFn = (
    a: { skillName: string; requiredLevel: string | null },
    b: { skillName: string; requiredLevel: string | null },
  ) => a.skillName.toLowerCase().localeCompare(b.skillName.toLowerCase());

  const sortedCurrent = [...current]
    .map((s) => ({
      skillName: s.skillName.trim(),
      requiredLevel: s.requiredLevel?.trim() || null,
    }))
    .sort(sortFn);
  const sortedIncoming = [...incoming].sort(sortFn);

  return sortedCurrent.every(
    (item, idx) =>
      item.skillName === sortedIncoming[idx].skillName &&
      item.requiredLevel === sortedIncoming[idx].requiredLevel,
  );
}

/**
 * Tính diff tối thiểu gửi lên PATCH /employer/jobs/:id.
 * - Với chế độ `description_only` (PUBLISHED): CHỈ gửi duy nhất `{ description }`.
 * - Với chế độ `full` (DRAFT / REJECTED): chỉ gửi các trường thực sự thay đổi.
 * - Trả về `null` nếu không có thay đổi nào (tránh gửi body rỗng bị Backend trả 400).
 */
export function buildUpdateJobPayload(
  original: EmployerJobItem,
  values: EmployerJobFormValues,
  mode: "full" | "description_only",
): UpdateEmployerJobPayload | null {
  const nextDescription = values.description.trim();

  if (mode === "description_only") {
    if (nextDescription === original.description.trim()) {
      return null;
    }
    return { description: nextDescription };
  }

  const payload: UpdateEmployerJobPayload = {};
  const nextTitle = values.title.trim();
  const nextLocation = values.location.trim() || null;
  const nextWorkMode = values.workMode === "" ? null : values.workMode;
  const minParsed = parseSalaryInput(values.salaryMin);
  const maxParsed = parseSalaryInput(values.salaryMax);
  const nextSalaryMin = minParsed.valid ? minParsed.value : null;
  const nextSalaryMax = maxParsed.valid ? maxParsed.value : null;
  const nextDeadline = values.deadline.trim() || null;
  const origDeadline = original.deadline
    ? original.deadline.includes("T")
      ? original.deadline.split("T")[0]
      : original.deadline
    : null;

  if (nextTitle !== original.title.trim()) {
    payload.title = nextTitle;
  }
  if (nextDescription !== original.description.trim()) {
    payload.description = nextDescription;
  }
  if (nextLocation !== (original.location?.trim() || null)) {
    payload.location = nextLocation;
  }
  if (
    values.employmentType !== "" &&
    values.employmentType !== original.employmentType
  ) {
    payload.employmentType = values.employmentType;
  }
  if (nextWorkMode !== (original.workMode ?? null)) {
    payload.workMode = nextWorkMode;
  }
  if (nextSalaryMin !== original.salaryMin) {
    payload.salaryMin = nextSalaryMin;
  }
  if (nextSalaryMax !== original.salaryMax) {
    payload.salaryMax = nextSalaryMax;
  }
  if (nextDeadline !== origDeadline) {
    payload.deadline = nextDeadline;
  }

  const normalizedSkills = values.skills
    .map((item) => ({
      skillName: item.skillName.trim(),
      requiredLevel: item.requiredLevel.trim() || null,
    }))
    .filter((item) => item.skillName.length > 0);

  if (!areSkillArraysEqual(original.skills, normalizedSkills)) {
    payload.skills = normalizedSkills;
  }

  return Object.keys(payload).length > 0 ? payload : null;
}
