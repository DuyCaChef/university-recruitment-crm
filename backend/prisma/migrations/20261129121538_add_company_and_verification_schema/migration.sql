-- CreateEnum
CREATE TYPE "company_verification_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "company_relationship_status" AS ENUM ('NEW', 'POTENTIAL', 'ACTIVE_PARTNER', 'STRATEGIC', 'INACTIVE');

-- CreateEnum
CREATE TYPE "verification_request_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(200) NOT NULL,
    "tax_code" VARCHAR(50),
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(30),
    "website" VARCHAR(500),
    "address" TEXT,
    "industry" VARCHAR(100),
    "company_size" VARCHAR(50),
    "description" TEXT,
    "logo_file_id" UUID,
    "verification_status" "company_verification_status" NOT NULL DEFAULT 'PENDING',
    "relationship_status" "company_relationship_status" NOT NULL DEFAULT 'NEW',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_contacts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "user_id" UUID,
    "full_name" VARCHAR(150) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(30),
    "position" VARCHAR(100),
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_verification_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "submitted_by" UUID NOT NULL,
    "status" "verification_request_status" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_verification_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_companies_tax_code" ON "companies"("tax_code");

-- CreateIndex
CREATE INDEX "companies_verification_status_idx" ON "companies"("verification_status");

-- CreateIndex
CREATE INDEX "companies_relationship_status_idx" ON "companies"("relationship_status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_company_contacts_user" ON "company_contacts"("user_id");

-- CreateIndex
CREATE INDEX "company_contacts_company_id_idx" ON "company_contacts"("company_id");

-- CreateIndex
CREATE INDEX "company_verification_requests_company_id_idx" ON "company_verification_requests"("company_id");

-- CreateIndex
CREATE INDEX "company_verification_requests_status_created_at_idx" ON "company_verification_requests"("status", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_logo_file_id_fkey" FOREIGN KEY ("logo_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_contacts" ADD CONSTRAINT "company_contacts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_contacts" ADD CONSTRAINT "company_contacts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_verification_requests" ADD CONSTRAINT "company_verification_requests_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_verification_requests" ADD CONSTRAINT "company_verification_requests_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_verification_requests" ADD CONSTRAINT "company_verification_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- DB-CHK-05: Bảo đảm mỗi doanh nghiệp chỉ có tối đa 01 Primary Contact đang hoạt động
CREATE UNIQUE INDEX "uq_company_contacts_primary_active"
ON "company_contacts" ("company_id")
WHERE "is_primary" = TRUE AND "is_active" = TRUE;

-- DB-CHK-06: Ngăn chặn doanh nghiệp gửi trùng lặp yêu cầu xét duyệt đang ở trạng thái PENDING
CREATE UNIQUE INDEX "uq_company_pending_verification"
ON "company_verification_requests" ("company_id")
WHERE "status" = 'PENDING';

-- SRS Module 04 (7.6): Bắt buộc có lý do không rỗng khi từ chối hồ sơ doanh nghiệp
ALTER TABLE "company_verification_requests"
ADD CONSTRAINT "chk_cvr_rejected_reason"
CHECK ("status" <> 'REJECTED' OR ("reason" IS NOT NULL AND length(trim("reason")) > 0));