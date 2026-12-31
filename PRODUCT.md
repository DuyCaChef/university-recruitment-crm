# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

*(Inferred from `README.md` and `docs/Scope_Project_WebCRM.md` — pending explicit confirmation)*

Four strictly separated roles operate within one university (Trường Đại học An Giang — ĐHQG-HCM):

1. **Sinh viên (Student):** Authenticates via Student Master Data / AGU Google SSO; maintains Career Profile, skills, projects, certificates, and multiple CV versions; searches and bookmarks verified jobs; submits applications with an immutable CV Snapshot (SHA-256); tracks application status and interview invitations.
2. **Doanh nghiệp / Nhà tuyển dụng (Employer / Recruiter):** Registers company legal details for verification; manages company profile and recruiter contacts; posts and manages job lifecycle; screens candidates on a Kanban Recruitment Pipeline (`Applied → Reviewing → Shortlisted → Interview → Offer → Hired/Rejected`); schedules interviews and records evaluation outcomes.
3. **Cán bộ Trung tâm Hướng nghiệp & Hỗ trợ Sinh viên (Career Center Officer):** Verifies employers and approves/rejects job postings; manages partner CRM (`relationship_status`, Interactions, Follow-up Tasks, Company 360°); coordinates Career Events / Job Fairs; monitors KPI dashboards and reports.
4. **Quản trị viên hệ thống (System Admin):** Manages users, RBAC roles, account lock/unlock, system settings, and Audit Log. Does not interfere with internal CRM notes or employer hiring workflows.

## Product Purpose

**Cổng Việc làm AGU** is a centralized University Recruitment CRM connecting students, partner employers, and the Career Center across the full recruitment and partner-relationship lifecycle.

*(Inferred from `docs/Scope_Project_WebCRM.md` — pending explicit confirmation)* Success means replacing fragmented spreadsheets, emails, forms, and social media channels with:
- Institutional memory for employer relationships (no lost contact/history when staff rotate).
- Verified job opportunities and transparent, trackable application/interview flows for students.
- Structured candidate pipelines filtered by university major/training programs for employers.
- Quantitative operational reporting for the Career Center.

## Positioning

*(Inferred from `README.md` and `docs/Scope_Project_WebCRM.md` — pending explicit confirmation)*

A **University Recruitment CRM** — not a mass-market commercial job portal (e.g. TopCV, VietnamWorks) and not an open career social network (e.g. LinkedIn). Its distinguishing mechanism is combining **partner relationship management** (Company & Contact CRM, Interactions, Follow-up Tasks, Company 360°) with a **school-verified recruitment pipeline** tied to official student data and immutable SHA-256 CV snapshots.

## Operating Context

*(Inferred from `README.md`, `docs/Scope_Project_WebCRM.md`, and `frontend/src/app/router.tsx`)*

- Single-university deployment (Trường Đại học An Giang, ĐHQG-HCM) coordinated by the Career Center.
- Responsive web SPA supporting desktop and mobile browsers (no native mobile app).
- Core routes span 4 workspaces: `/student/*`, `/employer/*`, `/career-center/*`, and `/admin/*`, plus auth flows (`/login`, `/register`, `/auth/callback`, `/change-password`).
- Operates independently without requiring external SMS/email OTP servers in core scope.

## Capabilities and Constraints

- **Language (confirmed):** Vietnamese is the primary UI language (`vi`). Keep established technical/domain terms in English where standard (e.g., CRM, CV, Kanban, SSO, RBAC, SHA-256, Company 360°).
- **Existing engineering conventions (from repo):** React 19 + Vite + TypeScript (strict), Tailwind CSS v3, React Router v7, TanStack Query v5, React Hook Form + Zod, Axios, Lucide React icons. Existing design rules and tokens live in `docs/DESIGN_SYSTEM.md`.
- **In scope (from `docs/Scope_Project_WebCRM.md` — pending confirmation):** 15 core modules covering auth, student profile, candidate discovery, company verification, partner CRM, job management/discovery, applications, recruitment pipeline, interviews, interactions/follow-ups, in-app notifications, career events, reporting, and audit logs.
- **Out of scope (from `docs/Scope_Project_WebCRM.md` — pending confirmation):** multi-university / multi-tenant SaaS, external OTP/email dependency for acceptance, realtime chat or social feeds, complex interview scorecards/built-in video calls, SIS/HRM replacement, AI-driven hiring decisions, and native mobile apps.
- **Security constraint:** RBAC and data ownership are enforced at the backend; Audit Log excludes sensitive secrets. System Admin does not access internal CRM notes or hiring decisions.
- **Open / unconfirmed:** Any scope changes since `docs/Scope_Project_WebCRM.md` v1.2, and whether real AGU partner/KPI data is available for production demos.

## Brand Commitments

- **Product name:** Cổng Việc làm AGU.
- **Institution:** Trung tâm Hướng nghiệp & Hỗ trợ Sinh viên — Trường Đại học An Giang (ĐHQG-HCM).
- **Language voice (confirmed):** Vietnamese-first, keeping established industry terms (`CRM`, `CV`, `Kanban`, `SSO`) concise and clear.
- **Existing assets:**
  - `frontend/public/images/logo_AGU_HCM.png`
  - `frontend/public/icons/favicon.svg`
  - `frontend/public/icons/google-color.svg`
- **Existing design system reference:** `docs/DESIGN_SYSTEM.md` (v2.5.1). Visual tokens and rules remain governed there and are not duplicated in this file.

## Evidence on Hand

*(Inventory verified from repository — pending explicit confirmation on what else exists outside the repo)*

- **Verified assets:** `frontend/public/images/logo_AGU_HCM.png`, `frontend/public/icons/favicon.svg`, `frontend/public/icons/google-color.svg`.
- **Documentation specs:** `docs/Scope_Project_WebCRM.md`, `docs/Functional_Requirements_Web_CRM.md`, `docs/Tai_lieu_Luong_va_Nghiep-Vu.md`, `docs/DATABASE_ARCHITECTURE_SPECIFICATION.md`, `docs/DESIGN_SYSTEM.md`.
- **Demo/seed data only:** Sample accounts and companies referenced in `README.md` / seed scripts (e.g., `admin@agu.edu.vn`, `careercenter@agu.edu.vn`, `recruiter@fpt.com`, `dca2001@agu.edu.vn`) are for development/testing — not verified partner endorsements.
- **Absences not to fabricate:** No confirmed testimonials, real-world placement statistics, live partner logos beyond AGU's own logo, or production deployment metrics are present in the repository.

## Product Principles

*(Inferred from `README.md` and `docs/Scope_Project_WebCRM.md` — pending confirmation)*

1. **Relationship continuity over one-off listings:** Every employer interaction, contact, and follow-up task belongs to the Career Center's shared record (Company 360°), never trapped in personal inboxes or sheets.
2. **Verified trust by default:** Companies and job postings pass Career Center approval before reaching students; applications freeze an immutable CV snapshot (SHA-256) at submission time.
3. **Clear role boundaries:** Each of the 4 actors operates in its own scoped workspace; data ownership and RBAC are enforced server-side.
4. **Operational clarity in Vietnamese:** Workflows, labels, and status tracking serve university students, staff, and local employers clearly in Vietnamese without unnecessary jargon.
5. **Self-contained core operation:** Core recruitment and CRM workflows function reliably without external mail/OTP services or opaque AI automation.

## Accessibility & Inclusion

- **Standard (confirmed):** Target **WCAG AA** accessibility (contrast, keyboard operability, semantic structure, and readable Vietnamese diacritics).
