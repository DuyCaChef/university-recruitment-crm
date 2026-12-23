-- CreateIndex
CREATE INDEX "idx_student_masters_status_academic_year" ON "student_masters"("status", "academic_year");

-- CreateIndex
CREATE INDEX "idx_students_visibility_updated_id_desc" ON "students"("career_profile_visibility", "updated_at" DESC, "id" DESC);

-- Expression index khớp bộ lọc kỹ năng OR trong Module 03:
-- WHERE ss.student_id = s.id AND LOWER(btrim(ss.skill_name)) IN (...)
CREATE INDEX IF NOT EXISTS "idx_student_skills_lower_btrim_skill_name"
ON "student_skills" (LOWER(btrim("skill_name")), "student_id");
