-- Bật extension unaccent của PostgreSQL để hỗ trợ tìm kiếm tiếng Việt không dấu
-- (tìm theo title, description, company name, location và industry)
CREATE EXTENSION IF NOT EXISTS unaccent;