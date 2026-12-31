import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import { BadgeCheck, RefreshCw } from "lucide-react";
import {
  Alert,
  Badge,
  Banner,
  Button,
  Toast,
  type ToastKind,
} from "@/components/ui";
import { cn } from "@/shared/lib/cn";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { AcademicInfoCard } from "../components/AcademicInfoCard";
import { CvsSection } from "../components/CvsSection";
import { DeleteConfirmDialog } from "../components/DeleteConfirmDialog";
import { ExperiencesSection } from "../components/ExperiencesSection";
import { PersonalInfoForm } from "../components/PersonalInfoForm";
import { ProfileCompletenessBar } from "../components/ProfileCompletenessBar";
import { ProjectsSection } from "../components/ProjectsSection";
import { SkillsSection } from "../components/SkillsSection";
import { StudentProfileSkeleton } from "../components/StudentProfileSkeleton";
import { VisibilityToggleCard } from "../components/VisibilityToggleCard";
import {
  inferProjectDomain,
  PROJECT_DOMAIN_PRESETS,
} from "../constants/projectDomains";
import { useStudentProfileQueries } from "../hooks/useStudentProfileQueries";
import type {
  CapabilityTab,
  ConfirmDeleteTarget,
  StudentProfile,
} from "../types";

const STATUS_META: Record<
  StudentProfile["status"],
  { label: string; variant: "success" | "neutral" | "danger" }
> = {
  ACTIVE: { label: "Đang học", variant: "success" },
  GRADUATED: { label: "Đã tốt nghiệp", variant: "neutral" },
  SUSPENDED: { label: "Bị đình chỉ", variant: "danger" },
};

const TOAST_AUTO_DISMISS_MS = 5000;
const CAPABILITY_TAB_ORDER: readonly CapabilityTab[] = [
  "skills",
  "experiences",
  "projects",
];

export function StudentProfilePage(): ReactElement {
  const [activeTab, setActiveTab] = useState<CapabilityTab>("skills");
  const tabButtonRefs = useRef<
    Partial<Record<CapabilityTab, HTMLButtonElement | null>>
  >({});
  const [toast, setToast] = useState<{
    kind: ToastKind;
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [confirmDelete, setConfirmDelete] =
    useState<ConfirmDeleteTarget | null>(null);

  const {
    profileQuery,
    skillsQuery,
    experiencesQuery,
    projectsQuery,
    cvsQuery,
    uploadAvatarMutation,
    deleteAvatarMutation,
    profileMutation,
    visibilityMutation,
    saveSkillMutation,
    deleteSkillMutation,
    saveExperienceMutation,
    deleteExperienceMutation,
    saveProjectMutation,
    deleteProjectMutation,
    cvUploadMutation,
    cvDefaultMutation,
    cvRenameMutation,
    cvDeleteMutation,
  } = useStudentProfileQueries();

  const dismissToast = useCallback((): void => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((kind: ToastKind, message: string): void => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ kind, message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, TOAST_AUTO_DISMISS_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showSuccess = useCallback(
    (message: string): void => {
      showToast("success", message);
    },
    [showToast],
  );

  const showError = useCallback(
    (message: string): void => {
      showToast("error", message);
    },
    [showToast],
  );

  const handleJumpToSection = useCallback(
    (sectionId: string, tab?: CapabilityTab): void => {
      if (tab) {
        setActiveTab(tab);
      }
      window.requestAnimationFrame(() => {
        document.getElementById(sectionId)?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    },
    [],
  );

  // ── Loading & Fatal Error States ───────────────────────────────────────────
  if (profileQuery.isPending) {
    return <StudentProfileSkeleton />;
  }

  const profile = profileQuery.data;

  if (profileQuery.isError || !profile?.id) {
    return (
      <Alert variant="danger" title="Không thể tải hồ sơ sinh viên">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <span>
            Không thể tải hồ sơ sinh viên. Vui lòng thử lại hoặc kiểm tra quyền
            truy cập.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void profileQuery.refetch()}
            className="shrink-0 bg-surface"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Thử lại</span>
          </Button>
        </div>
      </Alert>
    );
  }

  const skills = Array.isArray(skillsQuery.data) ? skillsQuery.data : [];
  const experiences = Array.isArray(experiencesQuery.data)
    ? experiencesQuery.data
    : [];
  const projects = Array.isArray(projectsQuery.data) ? projectsQuery.data : [];
  const cvs = Array.isArray(cvsQuery.data) ? cvsQuery.data : [];

  const skillsCount = skillsQuery.data ? skills.length : profile.skillsCount;
  const experiencesCount = experiencesQuery.data
    ? experiences.length
    : profile.experiencesCount;
  const projectsCount = projectsQuery.data
    ? projects.length
    : profile.projectsCount;

  const isGraduated = profile.status === "GRADUATED";
  const isSuspended = profile.status === "SUSPENDED";
  const defaultDomainKey = inferProjectDomain(profile.major, profile.faculty);
  const defaultDomainPreset = PROJECT_DOMAIN_PRESETS[defaultDomainKey];

  const cvsCount = cvsQuery.data ? cvs.length : profile.cvsCount;

  const handleTabListKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
  ): void => {
    const currentIndex = CAPABILITY_TAB_ORDER.indexOf(activeTab);
    if (currentIndex < 0) return;

    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % CAPABILITY_TAB_ORDER.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex =
        (currentIndex - 1 + CAPABILITY_TAB_ORDER.length) %
        CAPABILITY_TAB_ORDER.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = CAPABILITY_TAB_ORDER.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = CAPABILITY_TAB_ORDER[nextIndex];
    setActiveTab(nextTab);
    tabButtonRefs.current[nextTab]?.focus();
  };

  const currentStatusMeta = STATUS_META[profile.status] ?? {
    label: "Đang hoạt động",
    variant: "neutral" as const,
  };

  const isDeletePending =
    deleteSkillMutation.isPending ||
    deleteExperienceMutation.isPending ||
    deleteProjectMutation.isPending ||
    cvDeleteMutation.isPending ||
    deleteAvatarMutation.isPending;

  const handleExecuteDelete = (): void => {
    if (!confirmDelete || isSuspended) return;

    if (confirmDelete.type === "skill") {
      deleteSkillMutation.mutate(confirmDelete.id, {
        onSuccess: () => {
          setConfirmDelete(null);
          showSuccess("Đã xóa kỹ năng khỏi hồ sơ.");
        },
        onError: (err) => {
          setConfirmDelete(null);
          showError(extractApiErrorMessage(err, "Không thể xóa kỹ năng."));
        },
      });
    } else if (confirmDelete.type === "experience") {
      deleteExperienceMutation.mutate(confirmDelete.id, {
        onSuccess: () => {
          setConfirmDelete(null);
          showSuccess("Đã xóa kinh nghiệm làm việc.");
        },
        onError: (err) => {
          setConfirmDelete(null);
          showError(
            extractApiErrorMessage(err, "Không thể xóa kinh nghiệm làm việc."),
          );
        },
      });
    } else if (confirmDelete.type === "project") {
      deleteProjectMutation.mutate(confirmDelete.id, {
        onSuccess: () => {
          setConfirmDelete(null);
          showSuccess("Đã xóa dự án / đề tài khỏi hồ sơ.");
        },
        onError: (err) => {
          setConfirmDelete(null);
          showError(
            extractApiErrorMessage(err, "Không thể xóa dự án / đề tài."),
          );
        },
      });
    } else if (confirmDelete.type === "cv") {
      cvDeleteMutation.mutate(confirmDelete.id, {
        onSuccess: () => {
          setConfirmDelete(null);
          showSuccess("Đã xóa bản CV khỏi kho cá nhân.");
        },
        onError: (err) => {
          setConfirmDelete(null);
          showError(extractApiErrorMessage(err, "Không thể xóa bản CV."));
        },
      });
    } else if (confirmDelete.type === "avatar") {
      deleteAvatarMutation.mutate(undefined, {
        onSuccess: () => {
          setConfirmDelete(null);
          showSuccess("Đã gỡ ảnh đại diện.");
        },
        onError: (err) => {
          setConfirmDelete(null);
          showError(extractApiErrorMessage(err, "Không thể gỡ ảnh đại diện."));
        },
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Header trang ─────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-h1 text-ink">Hồ sơ sinh viên</h1>
          <p className="mt-1 text-small text-ink-2">
            Quản lý thông tin cá nhân, năng lực chuyên môn và các bản CV ứng
            tuyển.
          </p>
        </div>
        <Badge
          variant={currentStatusMeta.variant}
          icon={<BadgeCheck className="h-3.5 w-3.5" />}
        >
          {currentStatusMeta.label}
        </Badge>
      </div>

      {isSuspended && (
        <Banner variant="danger" className="rounded-card border">
          Tài khoản đang ở trạng thái đình chỉ học tập. Các chức năng cập nhật
          hồ sơ, quản lý CV và ứng tuyển đã bị khóa.
        </Banner>
      )}

      {isGraduated && (
        <Banner variant="info" className="rounded-card border">
          Tài khoản đang ở trạng thái Đã tốt nghiệp. Bạn vẫn có thể cập nhật
          hồ sơ, quản lý CV và theo dõi cơ hội việc làm phù hợp.
        </Banner>
      )}

      <ProfileCompletenessBar
        profile={profile}
        skillsCount={skillsCount}
        experiencesCount={experiencesCount}
        projectsCount={projectsCount}
        cvsCount={cvsCount}
        onJumpToSection={handleJumpToSection}
      />

      {/* ── Khối 1: Thông tin học thuật gốc (Read-only) & Visibility ─────── */}
      <section
        id="academic-info-section"
        className="grid gap-4 desktop:grid-cols-[minmax(0,1.55fr)_minmax(280px,.45fr)]"
      >
        <AcademicInfoCard
          profile={profile}
          isSuspended={isSuspended}
          isUploadingAvatar={uploadAvatarMutation.isPending}
          isDeletingAvatar={deleteAvatarMutation.isPending}
          onUploadAvatar={(file, callbacks) =>
            uploadAvatarMutation.mutate(file, callbacks)
          }
          onRequestDeleteAvatar={() =>
            setConfirmDelete({
              type: "avatar",
              id: "avatar",
              label: "ảnh đại diện hiện tại",
            })
          }
          onNotice={showSuccess}
          onError={showError}
        />

        <VisibilityToggleCard
          visibility={profile.careerProfileVisibility}
          isSuspended={isSuspended}
          isPending={visibilityMutation.isPending}
          onToggle={(nextVisibility, callbacks) =>
            visibilityMutation.mutate(nextVisibility, callbacks)
          }
          onNotice={showSuccess}
          onError={showError}
        />
      </section>

      {/* ── Khối 2: Thông tin cá nhân (Editable) ─────────────────────────── */}
      <PersonalInfoForm
        profile={profile}
        isSuspended={isSuspended}
        isPending={profileMutation.isPending}
        onSubmitProfile={(payload, callbacks) =>
          profileMutation.mutate(payload, callbacks)
        }
        onNotice={showSuccess}
        onError={showError}
      />

      {/* ── Khối 3: Kỹ năng, Kinh nghiệm làm việc & Dự án / Đề tài ───────── */}
      <section
        id="capability-section"
        className="overflow-hidden rounded-card border border-line bg-surface shadow-sm"
      >
        <div
          className="flex flex-wrap gap-1 border-b border-line px-4 pt-3"
          role="tablist"
          aria-label="Hồ sơ năng lực"
          onKeyDown={handleTabListKeyDown}
        >
          {(
            [
              ["skills", "Kỹ năng", skillsCount],
              ["experiences", "Kinh nghiệm", experiencesCount],
              ["projects", "Dự án / Đề tài", projectsCount],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              ref={(el) => {
                tabButtonRefs.current[id] = el;
              }}
              id={`capability-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              aria-controls={`capability-panel-${id}`}
              tabIndex={activeTab === id ? 0 : -1}
              onClick={() => setActiveTab(id)}
              className={cn(
                "flex min-h-11 items-center gap-2 border-b-2 px-3 text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                activeTab === id
                  ? "border-brand-600 text-brand-text"
                  : "border-transparent text-ink-2 hover:text-brand-text",
              )}
            >
              {label}
              <span
                className={cn(
                  "rounded-pill px-2 py-0.5 text-caption tabular-nums transition-colors",
                  activeTab === id
                    ? "bg-brand-100 text-brand-text"
                    : "bg-subtle text-ink-2",
                )}
              >
                {count}
              </span>
            </button>
          ))}
        </div>

        <div
          id={`capability-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`capability-tab-${activeTab}`}
          className="p-5"
        >
          {activeTab === "skills" && (
            <SkillsSection
              skills={skills}
              isLoading={skillsQuery.isPending}
              isError={skillsQuery.isError && skillsQuery.data === undefined}
              onRetry={() => void skillsQuery.refetch()}
              defaultSkillPlaceholder={defaultDomainPreset.skillPlaceholder}
              isSuspended={isSuspended}
              isSaving={saveSkillMutation.isPending}
              onSaveSkill={(params, callbacks) =>
                saveSkillMutation.mutate(params, callbacks)
              }
              onRequestDelete={setConfirmDelete}
              onNotice={showSuccess}
              onError={showError}
            />
          )}

          {activeTab === "experiences" && (
            <ExperiencesSection
              experiences={experiences}
              isLoading={experiencesQuery.isPending}
              isError={
                experiencesQuery.isError &&
                experiencesQuery.data === undefined
              }
              onRetry={() => void experiencesQuery.refetch()}
              defaultCompanyPlaceholder={defaultDomainPreset.companyPlaceholder}
              defaultPositionPlaceholder={
                defaultDomainPreset.positionPlaceholder
              }
              isSuspended={isSuspended}
              isSaving={saveExperienceMutation.isPending}
              onSaveExperience={(params, callbacks) =>
                saveExperienceMutation.mutate(params, callbacks)
              }
              onRequestDelete={setConfirmDelete}
              onNotice={showSuccess}
              onError={showError}
            />
          )}

          {activeTab === "projects" && (
            <ProjectsSection
              projects={projects}
              isLoading={projectsQuery.isPending}
              isError={
                projectsQuery.isError && projectsQuery.data === undefined
              }
              onRetry={() => void projectsQuery.refetch()}
              defaultDomainKey={defaultDomainKey}
              isSuspended={isSuspended}
              isSaving={saveProjectMutation.isPending}
              onSaveProject={(params, callbacks) =>
                saveProjectMutation.mutate(params, callbacks)
              }
              onRequestDelete={setConfirmDelete}
              onNotice={showSuccess}
              onError={showError}
            />
          )}
        </div>
      </section>

      {/* ── Khối 4: Quản lý đa bản CV ─────────────────────────────────────── */}
      <CvsSection
        cvs={cvs}
        isLoading={cvsQuery.isPending}
        isError={cvsQuery.isError && cvsQuery.data === undefined}
        onRetry={() => void cvsQuery.refetch()}
        isSuspended={isSuspended}
        isUploading={cvUploadMutation.isPending}
        isSettingDefault={cvDefaultMutation.isPending}
        isRenaming={cvRenameMutation.isPending}
        onUploadCv={(params, callbacks) =>
          cvUploadMutation.mutate(params, callbacks)
        }
        onSetDefaultCv={(cvId, callbacks) =>
          cvDefaultMutation.mutate(cvId, callbacks)
        }
        onRenameCv={(params, callbacks) =>
          cvRenameMutation.mutate(params, callbacks)
        }
        onRequestDelete={setConfirmDelete}
        onNotice={showSuccess}
        onError={showError}
      />

      {/* ── Hộp thoại xác nhận xóa dữ liệu ───────────────────────────────── */}
      <DeleteConfirmDialog
        target={confirmDelete}
        isPending={isDeletePending}
        isSuspended={isSuspended}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleExecuteDelete}
      />

      {/* ── Thông báo nổi phản hồi thao tác ───────────────────────────────── */}
      {toast && (
        <Toast
          kind={toast.kind}
          message={toast.message}
          onDismiss={dismissToast}
        />
      )}
    </div>
  );
}

export default StudentProfilePage;
