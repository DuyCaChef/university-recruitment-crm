-- CreateEnum
CREATE TYPE "job_status" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'REJECTED', 'CLOSED');

-- CreateEnum
CREATE TYPE "employment_type" AS ENUM ('FULL_TIME', 'PART_TIME', 'INTERNSHIP', 'CONTRACT');

-- CreateEnum
CREATE TYPE "work_mode" AS ENUM ('ONSITE', 'REMOTE', 'HYBRID');

-- CreateTable
CREATE TABLE "jobs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "location" VARCHAR(255),
    "employment_type" "employment_type" NOT NULL,
    "work_mode" "work_mode",
    "salary_min" DECIMAL(15,2),
    "salary_max" DECIMAL(15,2),
    "deadline" DATE,
    "status" "job_status" NOT NULL DEFAULT 'DRAFT',
    "rejection_reason" TEXT,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_skills" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "job_id" UUID NOT NULL,
    "skill_name" VARCHAR(100) NOT NULL,
    "required_level" VARCHAR(30),

    CONSTRAINT "job_skills_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_jobs_company_id" ON "jobs"("company_id");

-- CreateIndex
CREATE INDEX "idx_jobs_status_deadline" ON "jobs"("status", "deadline");

-- CreateIndex
CREATE INDEX "idx_jobs_created_id_desc" ON "jobs"("created_at" DESC, "id" DESC);

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_skills" ADD CONSTRAINT "job_skills_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 1. Lương không âm và salary_max >= salary_min (BR-JOB-12)
ALTER TABLE "jobs"
ADD CONSTRAINT "chk_jobs_salary_non_negative" CHECK (
  ("salary_min" IS NULL OR "salary_min" >= 0) AND
  ("salary_max" IS NULL OR "salary_max" >= 0)
),
ADD CONSTRAINT "chk_jobs_salary_range" CHECK (
  "salary_min" IS NULL OR "salary_max" IS NULL OR "salary_max" >= "salary_min"
);

-- 2. Bắt buộc lý do từ chối không rỗng khi trạng thái là REJECTED (BR-JOB-07)
ALTER TABLE "jobs"
ADD CONSTRAINT "chk_jobs_rejection_reason_required" CHECK (
  "status" <> 'REJECTED' OR ("rejection_reason" IS NOT NULL AND btrim("rejection_reason") <> '')
);

-- 3. Chống kỹ năng rỗng và chống trùng không phân biệt hoa/thường
ALTER TABLE "job_skills"
ADD CONSTRAINT "chk_job_skills_name_not_blank" CHECK (btrim("skill_name") <> '');

CREATE UNIQUE INDEX "uq_job_skills_name"
ON "job_skills" ("job_id", LOWER(btrim("skill_name")));

-- 4. Partial index tối ưu cho truy vấn danh sách tin đang mở ở Module 07
CREATE INDEX "idx_jobs_published_recent"
ON "jobs" ("created_at" DESC, "id" DESC)
WHERE "status" = 'PUBLISHED';

-- 5. Expression index tối ưu cho bộ lọc kỹ năng (OR logic) ở Module 07
CREATE INDEX "idx_job_skills_lower_skill_name"
ON "job_skills" (LOWER(btrim("skill_name")));