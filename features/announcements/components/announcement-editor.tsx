"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FieldErrors } from "react-hook-form";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import {
    createAnnouncement,
    requestAnnouncementImageUpload,
    updateAnnouncement,
} from "@/app/admin/announcements/actions";
import ActionButton from "@/components/ui/action-button";
import AreaTabs from "@/components/ui/area-tabs";
import { foundationButtonClass } from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import { fieldDescription, FormField, Input } from "@/components/ui/form-field";
import type { MarkdownEditorLabels } from "@/components/ui/markdown-editor";
import MarkdownEditor from "@/components/ui/markdown-editor";
import ResponsiveDialog from "@/components/ui/responsive-dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import AnnouncementBanner from "@/features/announcements/components/announcement-banner";
import AnnouncementBannerBuilder from "@/features/announcements/components/announcement-banner-builder";
import AnnouncementBody from "@/features/announcements/components/announcement-body";
import AnnouncementDeleteButton from "@/features/announcements/components/announcement-delete-button";
import TierChangeImageBuilder from "@/features/announcements/components/tier-change-image-builder";
import TierRebalanceImageBuilder from "@/features/announcements/components/tier-rebalance-image-builder";
import {
    attachAnnouncementImage,
    attachTierChangeImage,
} from "@/features/announcements/lib/attach-tier-change-image";
import { tierRebalanceImageAlt } from "@/features/announcements/lib/tier-rebalance-image";
import {
    ANNOUNCEMENT_BANNER_REQUIRED,
    ANNOUNCEMENT_CATEGORY_LABELS,
    ANNOUNCEMENT_CONTENT_MAX_LENGTH,
    ANNOUNCEMENT_LOCALE_LABELS,
    ANNOUNCEMENT_LOCALES,
    ANNOUNCEMENT_PLACEMENT_LABELS,
    ANNOUNCEMENT_PLACEMENTS,
    ANNOUNCEMENT_SLUG_MAX_LENGTH,
    ANNOUNCEMENT_TITLE_MAX_LENGTH,
    announcementFormSchema,
    type AnnouncementFormValues,
    type AnnouncementValues,
    createAnnouncementFormData,
    suggestAnnouncementSlug,
} from "@/features/announcements/schemas/announcement-schema";
import {
    ANNOUNCEMENT_CATEGORIES,
    type AnnouncementCategory,
} from "@/features/announcements/schemas/public-announcement-schema";
import PollFormSection from "@/features/polls/components/poll-form-section";
import { ANNOUNCEMENT_POLL_LABELS } from "@/features/polls/components/poll-labels";
import type { PollInput } from "@/features/polls/schemas/poll-schema";
import { applyFormActionFailure, applyFormRootError } from "@/lib/forms/errors";
import type { Locale } from "@/lib/i18n/routing";
import {
    reencodeImageForUpload,
    uploadGrantedImage,
} from "@/lib/uploads/client-image-upload";

export interface AnnouncementEditorData {
    id?: number;
    publicSlug: string;
    placement: AnnouncementFormValues["placement"];
    category: AnnouncementCategory;
    priority: number;
    activeFrom: string;
    expiresAt: string;
    isPublished: boolean;
    translations: Record<
        Locale,
        { title: string; content: string; bannerUrl: string }
    >;
    /** 글에 딸린 투표(2026-09-23 V2) — 없으면 null, 표가 들어왔으면 votes 로 잠근다 */
    poll?: { input: PollInput; votes: number } | null;
}

export const emptyAnnouncementEditorData: AnnouncementEditorData = {
    publicSlug: "",
    placement: "ROUTINE",
    category: "NOTICE",
    priority: 0,
    activeFrom: "",
    expiresAt: "",
    isPublished: false,
    translations: {
        ko: { title: "", content: "", bannerUrl: "" },
        ja: { title: "", content: "", bannerUrl: "" },
        en: { title: "", content: "", bannerUrl: "" },
    },
};

// 게시 창에 있는 칸 — 이 칸에 오류가 나면 창을 열어 보여 준다
const DIALOG_FIELDS = [
    "publicSlug",
    "placement",
    "category",
    "priority",
    "activeFrom",
    "expiresAt",
] as const;

const EDITOR_LABELS: MarkdownEditorLabels = {
    write: "쓰기",
    preview: "미리보기",
    tabs: "본문 보기",
    tools: "서식",
    empty: "미리 볼 내용이 없습니다.",
    back: "이어 쓰기",
    headings: "소제목",
    heading: "큰 소제목",
    subheading: "작은 소제목",
    bold: "굵게",
    italic: "기울임",
    strike: "취소선",
    quote: "인용",
    code: "코드",
    table: "표",
    tableBlock: "| 제목 | 제목 |\n| --- | --- |\n| 내용 | 내용 |",
    rule: "구분선",
    list: "목록",
    ordered: "번호 목록",
    link: "링크",
    image: "이미지",
    uploading: "이미지 올리는 중…",
    invalidImage: "JPG · PNG · WebP · 4MB 까지 올릴 수 있습니다.",
    uploadFailed: "이미지를 올리지 못했습니다.",
};

// 본문 이미지 한 장 — 한 장 전용 토큰으로 공개 저장소에 바로 올리고 주소를 돌려준다
async function uploadAnnouncementImage(file: File) {
    const upload = await requestAnnouncementImageUpload(file.type);
    if (!upload.success) throw new Error(upload.message);
    return uploadGrantedImage(file, upload, "public");
}

// 글쓴이가 고른 사진은 다시 그려 메타데이터를 지운다. 서열 이미지는 이 화면이 그린 PNG 라 크기 · 글자를 그대로 둔다
async function uploadPickedAnnouncementImage(file: File) {
    return uploadAnnouncementImage(await reencodeImageForUpload(file));
}

type SaveMode = "draft" | "publish";

// 공지 등록·수정 (2026-09-18 E2). 쓰는 화면엔 언어 탭 · 제목 · 본문만 두고, 분류 · 종류 · 기간 · 주소는
// 「게시」 를 누르면 뜨는 창으로. 번역 세 벌은 탭으로 오가되 입력은 모두 마운트해 값을 유지한다
export default function AnnouncementEditor({
    announcement,
    siteUrl,
}: {
    announcement: AnnouncementEditorData;
    siteUrl: string;
}) {
    const router = useRouter();
    const isCreate = announcement.id === undefined;
    const wasPublished = announcement.isPublished;
    const [locale, setLocale] = useState<Locale>("ko");
    const [poll, setPoll] = useState<PollInput | null>(
        announcement.poll?.input ?? null
    );
    const [dialog, setDialog] = useState<SaveMode | null>(null);
    const [songImageBusy, setSongImageBusy] = useState(false);
    const [summaryImageBusy, setSummaryImageBusy] = useState(false);
    const [bannerBusy, setBannerBusy] = useState(false);
    const tierImageBusy = songImageBusy || summaryImageBusy || bannerBusy;
    const [pending, setPending] = useState<SaveMode | null>(null);
    // 저장 상태(2026-09-23 L2) — 저장 안 한 변경 · 저장 중 · 저장됨 · 저장 실패
    const [saveState, setSaveState] = useState<"saved" | "failed" | null>(null);
    const {
        register,
        control,
        handleSubmit,
        getValues,
        reset,
        setValue,
        setError,
        clearErrors,
        formState: { errors, isDirty },
    } = useForm<AnnouncementFormValues, unknown, AnnouncementValues>({
        resolver: zodResolver(announcementFormSchema),
        mode: "onTouched",
        defaultValues: {
            publicSlug: announcement.publicSlug,
            placement: announcement.placement,
            category: announcement.category,
            priority: announcement.priority,
            activeFrom: announcement.activeFrom,
            expiresAt: announcement.expiresAt,
            isPublished: announcement.isPublished,
            translations: announcement.translations,
        },
    });
    const placement = useWatch({ control, name: "placement" });
    const translations = useWatch({ control, name: "translations" });
    const category = (useWatch({ control, name: "category" }) ??
        "NOTICE") as AnnouncementCategory;

    // 오류가 난 곳으로 데려간다 — 번역이면 창을 닫고 그 언어 탭, 게시 창 칸이면 창을 연다
    function reveal(
        fieldErrors: FieldErrors<AnnouncementFormValues>,
        mode: SaveMode
    ) {
        const failed = ANNOUNCEMENT_LOCALES.find(
            (item) => fieldErrors.translations?.[item]
        );
        if (failed) {
            setDialog(null);
            setLocale(failed);
            return;
        }
        if (DIALOG_FIELDS.some((field) => fieldErrors[field])) setDialog(mode);
    }

    function suggestSlug() {
        const { en, ko } = getValues("translations");
        return (
            suggestAnnouncementSlug(en.title) ||
            suggestAnnouncementSlug(ko.title)
        );
    }

    function save(mode: SaveMode, publish: boolean) {
        if (tierImageBusy) return;
        clearErrors();
        // 주소를 비워 뒀으면 제목에서 만든다 — 임시저장도 주소가 필요하다(저장 규칙은 그대로)
        if (!getValues("publicSlug").trim()) {
            const suggestion = suggestSlug();
            if (suggestion) setValue("publicSlug", suggestion);
        }
        setValue("isPublished", publish);
        return handleSubmit(
            async (values) => {
                setPending(mode);
                try {
                    const formData = createAnnouncementFormData(
                        { ...values, poll },
                        announcement.id
                    );
                    const result = isCreate
                        ? await createAnnouncement(formData)
                        : await updateAnnouncement(formData);
                    if (!result.success) {
                        setSaveState("failed");
                        applyFormActionFailure(setError, result, toast.error);
                        return;
                    }
                    setSaveState("saved");
                    // 저장한 값이 곧 기준값 — 「저장 안 한 변경」 표시가 풀린다
                    reset(getValues(), { keepDefaultValues: false });
                    setDialog(null);
                    toast.success(result.message);
                    if (isCreate)
                        router.replace(`/admin/announcements/${result.id}`);
                    else router.refresh();
                } catch {
                    const message = isCreate
                        ? "공지사항을 등록하지 못했습니다."
                        : "공지사항을 저장하지 못했습니다.";
                    applyFormRootError(setError, message, toast.error);
                } finally {
                    setPending(null);
                }
            },
            (fieldErrors) => {
                reveal(fieldErrors, mode);
                toast.error("공지 입력을 확인해주세요.");
            }
        )();
    }

    function fillSlugFromTitle() {
        const suggestion = suggestSlug();
        if (!suggestion) {
            toast.error("영문 제목에서 공개 주소를 만들 수 없습니다.");
            return;
        }
        setValue("publicSlug", suggestion, {
            shouldDirty: true,
            shouldValidate: true,
        });
    }

    const localeHasError = (item: Locale) =>
        Boolean(errors.translations?.[item]);
    // 「게시」 = 아직 비공개인 글을 공개 · 「업데이트」 = 공개 중인 글을 고침 (WordPress 방식)
    const publishLabel = wasPublished ? "업데이트" : "게시";
    const dialogTitle =
        dialog === "draft"
            ? "게시 설정"
            : wasPublished
              ? "공지 업데이트"
              : "공지 게시";
    const draftLabel = wasPublished ? "비공개로 전환" : "임시저장";
    const confirmLabel = dialog === "draft" ? draftLabel : publishLabel;

    const settings = (
        <div className="nl-stack">
            <FormField
                id="announcement-category"
                label="분류"
                help="제목 앞에 붙는 분류 태그. 홈 · 목록 · 상세에 함께 표시됩니다."
                error={errors.category?.message}
            >
                <Controller
                    control={control}
                    name="category"
                    render={({ field }) => (
                        <Select
                            id="announcement-category"
                            invalid={Boolean(errors.category)}
                            aria-describedby={fieldDescription(
                                "announcement-category",
                                { help: true, error: Boolean(errors.category) }
                            )}
                            value={field.value ?? ""}
                            onValueChange={field.onChange}
                            onBlur={field.onBlur}
                            triggerRef={field.ref}
                            options={ANNOUNCEMENT_CATEGORIES.map((value) => ({
                                value,
                                label: ANNOUNCEMENT_CATEGORY_LABELS[value],
                            }))}
                        />
                    )}
                />
            </FormField>
            <FormField
                id="announcement-placement"
                label="공지 종류"
                help="중대 공지는 홈 공지 줄과 공지 목록 1쪽 맨 위에 고정되며 노출 기간이 필요합니다."
                error={errors.placement?.message}
            >
                <Controller
                    control={control}
                    name="placement"
                    render={({ field }) => (
                        <SegmentedControl
                            label="공지 종류"
                            value={field.value}
                            onValueChange={field.onChange}
                            options={ANNOUNCEMENT_PLACEMENTS.map((value) => ({
                                value,
                                label: ANNOUNCEMENT_PLACEMENT_LABELS[value],
                            }))}
                        />
                    )}
                />
            </FormField>
            {placement === "SERVICE_CRITICAL" ? (
                <>
                    <FormField
                        id="announcement-active-from"
                        label="노출 시작 (한국 시간)"
                        help="공개 시각보다 이르면 공개 시각으로 맞춥니다."
                        error={errors.activeFrom?.message}
                    >
                        <Input
                            id="announcement-active-from"
                            type="datetime-local"
                            aria-invalid={Boolean(errors.activeFrom)}
                            aria-describedby={fieldDescription(
                                "announcement-active-from",
                                {
                                    help: true,
                                    error: Boolean(errors.activeFrom),
                                }
                            )}
                            {...register("activeFrom")}
                        />
                    </FormField>
                    <FormField
                        id="announcement-expires-at"
                        label="노출 종료 (한국 시간)"
                        help="비워 두면 비공개로 바꿀 때까지 유지됩니다."
                        error={errors.expiresAt?.message}
                    >
                        <Input
                            id="announcement-expires-at"
                            type="datetime-local"
                            aria-invalid={Boolean(errors.expiresAt)}
                            aria-describedby={fieldDescription(
                                "announcement-expires-at",
                                { help: true, error: Boolean(errors.expiresAt) }
                            )}
                            {...register("expiresAt")}
                        />
                    </FormField>
                    <FormField
                        id="announcement-priority"
                        label="우선순위"
                        help="여러 중대 공지가 겹치면 숫자가 큰 쪽을 먼저 보여줍니다."
                        error={errors.priority?.message}
                    >
                        <Input
                            id="announcement-priority"
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={999}
                            step={1}
                            aria-invalid={Boolean(errors.priority)}
                            aria-describedby={fieldDescription(
                                "announcement-priority",
                                { help: true, error: Boolean(errors.priority) }
                            )}
                            {...register("priority")}
                        />
                    </FormField>
                </>
            ) : null}
            <FormField
                id="announcement-slug"
                label="공개 주소"
                help={
                    <>
                        <code>/announcements/</code> 뒤에 붙는 주소. 영문 소문자
                        · 숫자 · 하이픈만.
                    </>
                }
                error={errors.publicSlug?.message}
            >
                <Input
                    id="announcement-slug"
                    lang="en"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={ANNOUNCEMENT_SLUG_MAX_LENGTH}
                    aria-invalid={Boolean(errors.publicSlug)}
                    aria-describedby={fieldDescription("announcement-slug", {
                        help: true,
                        error: Boolean(errors.publicSlug),
                    })}
                    {...register("publicSlug")}
                />
                <button
                    type="button"
                    className={foundationButtonClass({ variant: "secondary" })}
                    onClick={fillSlugFromTitle}
                >
                    제목에서 만들기
                </button>
            </FormField>
            {dialog === "publish" && !wasPublished ? (
                <p className="nl-field__help">
                    세 언어 번역이 모두 있어야 공개됩니다. 처음 공개한 시각이
                    공개일로 남습니다.
                </p>
            ) : null}
            {errors.root?.server?.message ? (
                <p className="nl-body-secondary nl-field__error" role="alert">
                    {errors.root.server.message}
                </p>
            ) : null}
        </div>
    );
    const confirm = (
        <ActionButton
            disabled={tierImageBusy}
            busy={pending !== null}
            busyLabel="저장 중"
            onClick={() =>
                save(dialog ?? "publish", dialog === "draft" ? false : true)
            }
        >
            {confirmLabel}
        </ActionButton>
    );
    const closeDialog = (next: boolean) => {
        if (!next && pending === null) setDialog(null);
    };

    return (
        <form
            className="nl-admin-form nl-stack nl-stack--32"
            noValidate
            onSubmit={(event) => event.preventDefault()}
        >
            <AreaTabs
                label="언어"
                value={locale}
                onValueChange={setLocale}
                options={ANNOUNCEMENT_LOCALES.map((item) => ({
                    value: item,
                    label: (
                        <>
                            {ANNOUNCEMENT_LOCALE_LABELS[item]}
                            {localeHasError(item) ? (
                                <span
                                    className="nl-unread-dot"
                                    role="img"
                                    aria-label="입력 오류"
                                />
                            ) : null}
                        </>
                    ),
                }))}
            >
                {ANNOUNCEMENT_LOCALES.map((item) => {
                    const titleId = `announcement-title-${item}`;
                    const contentId = `announcement-content-${item}`;
                    const titleError =
                        errors.translations?.[item]?.title?.message;
                    const contentError =
                        errors.translations?.[item]?.content?.message;
                    const length = translations?.[item]?.content?.length ?? 0;
                    // 세 언어 입력은 모두 그려 두고 지금 언어만 보인다(쓰던 값 · 오류 표시 유지)
                    return (
                        <div
                            key={item}
                            hidden={locale !== item}
                            className="nl-stack"
                        >
                            <FormField
                                id={titleId}
                                label="제목"
                                error={titleError}
                            >
                                <Input
                                    id={titleId}
                                    lang={item}
                                    maxLength={ANNOUNCEMENT_TITLE_MAX_LENGTH}
                                    aria-invalid={Boolean(titleError)}
                                    aria-describedby={fieldDescription(
                                        titleId,
                                        {
                                            error: Boolean(titleError),
                                        }
                                    )}
                                    {...register(`translations.${item}.title`)}
                                />
                            </FormField>
                            {/* 오류는 안내 자리를 대신하고 글자 수는 그대로 — 피드백 창과 같은 도움말 줄 */}
                            <FormField
                                id={contentId}
                                label="본문"
                                help={
                                    <span className="nl-admin-form__help-row">
                                        {contentError ? (
                                            <span
                                                className="nl-field__error"
                                                role="alert"
                                            >
                                                {contentError}
                                            </span>
                                        ) : (
                                            <span>
                                                마크다운으로 씁니다 · 이미지는
                                                버튼 · 붙여 넣기 · 끌어다 놓기
                                            </span>
                                        )}
                                        {/* 글자 수는 한도의 75% 를 넘을 때만 보여 준다(2026-09-23 C) */}
                                        {length >=
                                        ANNOUNCEMENT_CONTENT_MAX_LENGTH *
                                            0.75 ? (
                                            <span>
                                                {length.toLocaleString("ko-KR")}{" "}
                                                /{" "}
                                                {ANNOUNCEMENT_CONTENT_MAX_LENGTH.toLocaleString(
                                                    "ko-KR"
                                                )}
                                            </span>
                                        ) : null}
                                    </span>
                                }
                            >
                                <Controller
                                    control={control}
                                    name={`translations.${item}.content`}
                                    render={({ field }) => (
                                        <MarkdownEditor
                                            id={contentId}
                                            name={field.name}
                                            inputRef={field.ref}
                                            value={field.value}
                                            onChange={field.onChange}
                                            onBlur={field.onBlur}
                                            lang={item}
                                            maxLength={
                                                ANNOUNCEMENT_CONTENT_MAX_LENGTH
                                            }
                                            invalid={Boolean(contentError)}
                                            describedBy={fieldDescription(
                                                contentId,
                                                { help: true }
                                            )}
                                            labels={EDITOR_LABELS}
                                            onUploadImage={
                                                uploadPickedAnnouncementImage
                                            }
                                            onPrimaryAction={() => {
                                                if (tierImageBusy) return;
                                                clearErrors();
                                                setDialog("publish");
                                            }}
                                            // 미리보기는 공개 글과 같은 틀 — 분류 · 제목 · 본문(2026-09-23 P2)
                                            renderPreview={(value) => (
                                                <article className="nl-announcements__detail">
                                                    <header className="nl-announcements__heading">
                                                        <div className="nl-announcement-meta nl-metadata nl-muted">
                                                            <span className="nl-tag">
                                                                {
                                                                    ANNOUNCEMENT_CATEGORY_LABELS[
                                                                        category
                                                                    ]
                                                                }
                                                            </span>
                                                        </div>
                                                        <h1 className="nl-page-title">
                                                            {translations[item]
                                                                ?.title ||
                                                                "제목 없음"}
                                                        </h1>
                                                    </header>
                                                    <AnnouncementBanner
                                                        url={
                                                            translations[item]
                                                                ?.bannerUrl
                                                        }
                                                        title={
                                                            translations[item]
                                                                ?.title ?? ""
                                                        }
                                                    />
                                                    <AnnouncementBody
                                                        content={value}
                                                        locale={item}
                                                        siteUrl={siteUrl}
                                                        externalLabel="외부 링크"
                                                    />
                                                </article>
                                            )}
                                        />
                                    )}
                                />
                            </FormField>
                        </div>
                    );
                })}
            </AreaTabs>

            <AnnouncementBannerBuilder
                titles={{
                    ko: translations?.ko?.title ?? "",
                    ja: translations?.ja?.title ?? "",
                    en: translations?.en?.title ?? "",
                }}
                bannerUrls={{
                    ko: translations?.ko?.bannerUrl ?? "",
                    ja: translations?.ja?.bannerUrl ?? "",
                    en: translations?.en?.bannerUrl ?? "",
                }}
                upload={uploadAnnouncementImage}
                disabled={pending !== null || songImageBusy || summaryImageBusy}
                onBusyChange={setBannerBusy}
                onChange={(urls) => {
                    for (const item of ANNOUNCEMENT_LOCALES)
                        setValue(`translations.${item}.bannerUrl`, urls[item], {
                            shouldDirty: true,
                        });
                }}
            />
            {ANNOUNCEMENT_LOCALES.some(
                (item) => errors.translations?.[item]?.bannerUrl
            ) ? (
                <p className="nl-field__help nl-field__error" role="alert">
                    {ANNOUNCEMENT_BANNER_REQUIRED}
                </p>
            ) : null}

            <TierChangeImageBuilder
                locale={locale}
                disabled={pending !== null || summaryImageBusy || bannerBusy}
                onBusyChange={setSongImageBusy}
                onAttach={async (file, data) => {
                    const targetLocale = locale;
                    const name =
                        `translations.${targetLocale}.content` as const;
                    await attachTierChangeImage({
                        file,
                        data,
                        locale: targetLocale,
                        upload: uploadAnnouncementImage,
                        getContent: () => getValues(name),
                        setContent: (content) =>
                            setValue(name, content, {
                                shouldDirty: true,
                                shouldValidate: true,
                            }),
                    });
                    toast.success("서열 변경 이미지를 본문에 첨부했습니다.");
                }}
            />

            <TierRebalanceImageBuilder
                locale={locale}
                disabled={pending !== null || songImageBusy || bannerBusy}
                onBusyChange={setSummaryImageBusy}
                onAttach={async (file, data) => {
                    const targetLocale = locale;
                    const name =
                        `translations.${targetLocale}.content` as const;
                    await attachAnnouncementImage({
                        file,
                        alt: tierRebalanceImageAlt(data, targetLocale),
                        upload: uploadAnnouncementImage,
                        getContent: () => getValues(name),
                        setContent: (content) =>
                            setValue(name, content, {
                                shouldDirty: true,
                                shouldValidate: true,
                            }),
                    });
                    toast.success(
                        "서열 전체 재배치 요약 이미지를 본문에 첨부했습니다."
                    );
                }}
            />

            <PollFormSection
                value={poll}
                onChange={setPoll}
                labels={ANNOUNCEMENT_POLL_LABELS}
                locales={[...ANNOUNCEMENT_LOCALES]}
                locale={locale}
                votes={announcement.poll?.votes ?? 0}
            />

            {!dialog && errors.root?.server?.message ? (
                <p className="nl-body-secondary nl-field__error" role="alert">
                    {errors.root.server.message}
                </p>
            ) : null}

            <div className="nl-form-bar nl-admin-form__actions">
                <div>
                    <ButtonLink href="/admin/announcements" variant="ghost">
                        나가기
                    </ButtonLink>
                    {!isCreate && announcement.id !== undefined ? (
                        <AnnouncementDeleteButton
                            id={announcement.id}
                            title={announcement.translations.ko.title}
                        />
                    ) : null}
                    {!isCreate && wasPublished && announcement.publicSlug ? (
                        <ButtonLink
                            href={`/announcements/${announcement.publicSlug}`}
                            target="_blank"
                            rel="noreferrer"
                            plain
                            variant="ghost"
                        >
                            공개 페이지
                            <ExternalLink
                                className="nl-icon-small"
                                aria-hidden
                            />
                        </ButtonLink>
                    ) : null}
                </div>
                <div>
                    {/* 저장 상태 — 오른쪽 묶음 맨 앞(2026-09-23 L2) */}
                    {pending !== null || saveState || isDirty ? (
                        <span
                            className="nl-form-bar__state nl-metadata"
                            data-state={
                                pending !== null
                                    ? "saving"
                                    : isDirty
                                      ? "dirty"
                                      : (saveState ?? undefined)
                            }
                            role="status"
                        >
                            {pending !== null
                                ? "저장 중"
                                : isDirty
                                  ? "저장 안 한 변경"
                                  : saveState === "failed"
                                    ? "저장 실패"
                                    : "저장됨"}
                        </span>
                    ) : null}
                    <ActionButton
                        variant="secondary"
                        disabled={tierImageBusy}
                        busy={pending !== null && dialog === null}
                        busyLabel="저장 중"
                        onClick={() => save("draft", false)}
                    >
                        {draftLabel}
                    </ActionButton>
                    <ActionButton
                        disabled={tierImageBusy}
                        onClick={() => {
                            clearErrors();
                            setDialog("publish");
                        }}
                    >
                        {publishLabel}
                    </ActionButton>
                </div>
            </div>

            <ResponsiveDialog
                open={dialog !== null}
                onOpenChange={closeDialog}
                title={dialogTitle}
                footer={confirm}
                modalFooter={
                    <>
                        <button
                            type="button"
                            className={foundationButtonClass({
                                variant: "secondary",
                            })}
                            onClick={() => closeDialog(false)}
                        >
                            취소
                        </button>
                        {confirm}
                    </>
                }
            >
                {settings}
            </ResponsiveDialog>
        </form>
    );
}
