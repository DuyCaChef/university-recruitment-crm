-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "type" VARCHAR(60) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "message" TEXT NOT NULL,
    "resource_type" VARCHAR(50),
    "resource_id" UUID,
    "event_key" VARCHAR(150),
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_notifications_user_read_created" ON "notifications"("user_id", "is_read", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_notifications_user_created" ON "notifications"("user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Chống tạo trùng thông báo cho cùng một sự kiện nghiệp vụ (Idempotency)
CREATE UNIQUE INDEX "uq_notifications_user_event_key"
  ON "public"."notifications" ("user_id", "event_key")
  WHERE "event_key" IS NOT NULL;

-- Đảm bảo tính nhất quán giữa trạng thái đã đọc và thời điểm đọc
ALTER TABLE "public"."notifications"
  ADD CONSTRAINT "chk_notifications_read_consistency"
  CHECK (
    ("is_read" = FALSE AND "read_at" IS NULL)
    OR ("is_read" = TRUE AND "read_at" IS NOT NULL)
  );