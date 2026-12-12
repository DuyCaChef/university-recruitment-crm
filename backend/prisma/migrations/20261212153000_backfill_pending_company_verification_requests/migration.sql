INSERT INTO "company_verification_requests" (
    "company_id",
    "submitted_by",
    "status",
    "created_at"
)
SELECT
    c."id",
    contact."user_id",
    'PENDING'::"verification_request_status",
    c."created_at"
FROM "companies" c
JOIN "company_contacts" contact
    ON contact."company_id" = c."id"
   AND contact."is_primary" = TRUE
   AND contact."is_active" = TRUE
   AND contact."user_id" IS NOT NULL
WHERE c."verification_status" = 'PENDING'
  AND NOT EXISTS (
      SELECT 1
      FROM "company_verification_requests" request
      WHERE request."company_id" = c."id"
  );
