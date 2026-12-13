CREATE TYPE "company_relationship_status_new" AS ENUM (
  'NEW',
  'POTENTIAL',
  'ACTIVE',
  'PARTNER',
  'INACTIVE'
);

ALTER TABLE "companies"
  ALTER COLUMN "relationship_status" DROP DEFAULT;

ALTER TABLE "companies"
  ALTER COLUMN "relationship_status" TYPE "company_relationship_status_new"
  USING (
    CASE "relationship_status"::text
      WHEN 'ACTIVE_PARTNER' THEN 'ACTIVE'::"company_relationship_status_new"
      WHEN 'STRATEGIC'      THEN 'PARTNER'::"company_relationship_status_new"
      WHEN 'NEW'            THEN 'NEW'::"company_relationship_status_new"
      WHEN 'POTENTIAL'      THEN 'POTENTIAL'::"company_relationship_status_new"
      WHEN 'ACTIVE'         THEN 'ACTIVE'::"company_relationship_status_new"
      WHEN 'PARTNER'        THEN 'PARTNER'::"company_relationship_status_new"
      WHEN 'INACTIVE'       THEN 'INACTIVE'::"company_relationship_status_new"
      ELSE 'NEW'::"company_relationship_status_new"
    END
  );

ALTER TABLE "companies"
  ALTER COLUMN "relationship_status" SET DEFAULT 'NEW'::"company_relationship_status_new";

DROP TYPE "company_relationship_status";
ALTER TYPE "company_relationship_status_new" RENAME TO "company_relationship_status";
