-- CreateEnum
CREATE TYPE "application_status" AS ENUM ('APPLIED', 'REVIEWING', 'SHORTLISTED', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "job_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "cv_id" UUID,
    "status" "application_status" NOT NULL DEFAULT 'APPLIED',
    "version" INTEGER NOT NULL DEFAULT 1,
    "applied_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawn_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_cv_snapshots" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "application_id" UUID NOT NULL,
    "file_id" UUID,
    "file_name" VARCHAR(255) NOT NULL,
    "file_size" BIGINT NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "storage_key" VARCHAR(500) NOT NULL,
    "sha256_hash" CHAR(64) NOT NULL,
    "snapshot_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_cv_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_status_histories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "application_id" UUID NOT NULL,
    "old_status" "application_status",
    "new_status" "application_status" NOT NULL,
    "changed_by" UUID NOT NULL,
    "note" TEXT,
    "changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_status_histories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_applications_job_status_applied_id_desc" ON "applications"("job_id", "status", "applied_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "idx_applications_student_applied_id_desc" ON "applications"("student_id", "applied_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "idx_applications_student_status" ON "applications"("student_id", "status");

-- CreateIndex
CREATE INDEX "idx_applications_applied_at_desc" ON "applications"("applied_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_applications_job_student" ON "applications"("job_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_cv_snapshots_application" ON "application_cv_snapshots"("application_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_cv_snapshots_storage_key" ON "application_cv_snapshots"("storage_key");

-- CreateIndex
CREATE INDEX "idx_app_histories_app_changed_id_asc" ON "application_status_histories"("application_id", "changed_at" ASC, "id" ASC);

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "student_cvs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_cv_snapshots" ADD CONSTRAINT "application_cv_snapshots_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_cv_snapshots" ADD CONSTRAINT "application_cv_snapshots_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_status_histories" ADD CONSTRAINT "application_status_histories_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_status_histories" ADD CONSTRAINT "application_status_histories_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===================================================================
-- RÀNG BUỘC TOÀN VẸN BỔ SUNG CHO MODULE 08 (APPLICATION LIFECYCLE)
-- ===================================================================

-- 1. Kiểm soát version >= 1 cho Optimistic Concurrency Control (Module 08 & 09)
ALTER TABLE "applications"
  ADD CONSTRAINT "chk_applications_version_positive"
  CHECK ("version" >= 1);

-- 2. Đồng bộ trạng thái WITHDRAWN với mốc thời gian withdrawn_at
ALTER TABLE "applications"
  ADD CONSTRAINT "chk_applications_withdrawn_timestamp"
  CHECK (
    ("status" = 'WITHDRAWN' AND "withdrawn_at" IS NOT NULL)
    OR ("status" <> 'WITHDRAWN' AND "withdrawn_at" IS NULL)
  );

-- 3. Dung lượng CV snapshot > 0 và mã băm SHA-256 đúng 64 ký tự hex
ALTER TABLE "application_cv_snapshots"
  ADD CONSTRAINT "chk_cv_snapshots_size"
  CHECK ("file_size" > 0),
  ADD CONSTRAINT "chk_cv_snapshots_sha256_hex"
  CHECK ("sha256_hash" ~* '^[0-9a-f]{64}$');

-- 4. Bản ghi khởi tạo bắt buộc old_status NULL -> APPLIED; bản ghi sau phải đổi trạng thái
ALTER TABLE "application_status_histories"
  ADD CONSTRAINT "chk_app_histories_status_transition"
  CHECK (
    ("old_status" IS NULL AND "new_status" = 'APPLIED')
    OR ("old_status" IS NOT NULL AND "old_status" <> "new_status")
  );

-- 5. Bảo đảm mỗi đơn ứng tuyển chỉ có duy nhất 01 bản ghi lịch sử khởi tạo (old_status IS NULL)
CREATE UNIQUE INDEX "uq_app_histories_initial_applied"
  ON "application_status_histories" ("application_id")
  WHERE "old_status" IS NULL;