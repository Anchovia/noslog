"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
    ChartNoAxesColumn,
    CircleHelp,
    ImagePlus,
    Link2,
    Pencil,
    Trash2,
    X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type { ChangeEvent } from "react";
import { useMemo, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import {
    discardEventBanner,
    requestEventBannerUpload,
    requestEventImageUpload,
    saveEvent,
} from "@/app/(site)/events/actions";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import ActionMenu from "@/components/ui/action-menu";
import { foundationButtonClass } from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import Disclosure from "@/components/ui/disclosure";
import { fieldDescription, FormField, Input } from "@/components/ui/form-field";
import FullScreenDialog from "@/components/ui/full-screen-dialog";
import IconButton from "@/components/ui/icon-button";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import TermHelp from "@/components/ui/term-help";
import AnnouncementBody from "@/features/announcements/components/announcement-body";
import {
    createEventFormSchema,
    EVENT_CONTENT_MAX_LENGTH,
    EVENT_TITLE_MAX_LENGTH,
    eventFormData,
    type EventFormValues,
    isEventBannerMissing,
} from "@/features/events/schemas/event-schema";
import PollBuilderDialog from "@/features/polls/components/poll-builder-dialog";
import { pollLabelsFrom } from "@/features/polls/components/poll-labels";
import {
    emptyPollInput,
    pickLocaleText,
    POLL_RESULT_VISIBILITIES,
    type PollInput,
} from "@/features/polls/schemas/poll-schema";
import { applyFormActionFailure, applyFormRootError } from "@/lib/forms/errors";
import useObjectUrl from "@/lib/hooks/use-object-url";
import {
    IMAGE_ACCEPT,
    imageFileValidationError,
} from "@/lib/image-upload-rules";
import {
    reencodeImageForUpload,
    uploadGrantedImage,
} from "@/lib/uploads/client-image-upload";

import EventBodyField, { type EventBodyHandle } from "./event-body-field";
import EventDeleteButton from "./event-delete-button";
import { EventBanner } from "./event-parts";
import EventPollBlock from "./event-poll-block";

type SaveMode = "draft" | "submit";

export default function EventEditor({
    event,
    siteUrl,
}: {
    event: {
        id?: number;
        values: EventFormValues;
        submittedBefore: boolean;
        /** 저장된 글이면 아래 줄 왼쪽에 「삭제」(2026-09-18 D1) */
        isPublic?: boolean;
        /** 글에 딸린 투표(2026-09-23 V2) */
        poll?: { input: PollInput; votes: number } | null;
    };
    siteUrl: string;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const router = useRouter();
    const [pollOpen, setPollOpen] = useState(false);
    const [previewOpen, setPreviewOpen] = useState(false);
    const body = useRef<EventBodyHandle | null>(null);
    const [pending, setPending] = useState<SaveMode | null>(null);
    // 저장 상태(2026-09-23 L2)
    const [saveState, setSaveState] = useState<"saved" | "failed" | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [poll, setPoll] = useState<PollInput | null>(
        event.poll?.input ?? null
    );
    const schema = useMemo(() => createEventFormSchema(t), [t]);
    const {
        register,
        control,
        handleSubmit,
        setValue,
        reset,
        setError,
        clearErrors,
        formState: { errors, isDirty },
    } = useForm<EventFormValues>({
        resolver: zodResolver(schema),
        mode: "onTouched",
        defaultValues: event.values,
    });
    const content = useWatch({ control, name: "content" }) ?? "";
    const title = useWatch({ control, name: "title" }) ?? "";
    const bannerUrl = useWatch({ control, name: "bannerUrl" }) ?? "";
    const preview = useObjectUrl(file);
    const bannerSrc = preview ?? (bannerUrl || null);

    function changeFile(input: ChangeEvent<HTMLInputElement>) {
        const next = input.target.files?.[0] ?? null;
        input.target.value = "";
        if (!next) return;
        if (imageFileValidationError(next)) {
            setError("bannerUrl", { message: t("events.invalidImage") });
            return;
        }
        clearErrors("bannerUrl");
        setFile(next);
    }

    function save(mode: SaveMode) {
        clearErrors("root");
        if (isEventBannerMissing(bannerSrc ?? "", mode === "submit")) {
            setError("bannerUrl", { message: t("events.bannerRequired") });
            toast.error(t("events.checkInput"));
            return Promise.resolve();
        }
        return handleSubmit(
            async (values) => {
                setPending(mode);
                let uploaded = "";
                try {
                    if (file) {
                        const image = await reencodeImageForUpload(file);
                        const upload = await requestEventBannerUpload(
                            image.type,
                            locale
                        );
                        if (!upload.success) {
                            setError("bannerUrl", { message: upload.message });
                            return;
                        }
                        uploaded = await uploadGrantedImage(
                            image,
                            upload,
                            "public"
                        );
                    }
                    const result = await saveEvent(
                        eventFormData(
                            {
                                ...values,
                                bannerUrl: uploaded || values.bannerUrl,
                            },
                            {
                                id: event.id,
                                submit: mode === "submit",
                                locale,
                                poll,
                            }
                        )
                    );
                    if (!result.success) {
                        setSaveState("failed");
                        if (uploaded) await discardEventBanner(uploaded);
                        applyFormActionFailure(setError, result, toast.error);
                        return;
                    }
                    if (uploaded) {
                        setValue("bannerUrl", uploaded);
                        setFile(null);
                    }
                    setSaveState("saved");
                    reset(values, { keepDefaultValues: false });
                    toast.success(result.message);
                    if (mode === "submit") router.replace(href("/events/mine"));
                    else if (event.id === undefined)
                        router.replace(href(`/events/${result.id}/edit`));
                    else router.refresh();
                } catch {
                    if (uploaded)
                        await discardEventBanner(uploaded).catch(() => null);
                    applyFormRootError(
                        setError,
                        t("events.saveFailed"),
                        toast.error
                    );
                } finally {
                    setPending(null);
                }
            },
            () => {
                toast.error(t("events.checkInput"));
            }
        )();
    }

    const submitLabel = event.submittedBefore
        ? t("events.actions.resubmit")
        : t("events.actions.submit");
    const startDate = useWatch({ control, name: "startDate" });
    const endDate = useWatch({ control, name: "endDate" });
    const votes = event.poll?.votes ?? 0;
    const published = Boolean(event.isPublic);
    const pollLabels = pollLabelsFrom(t);
    const resultOptions = POLL_RESULT_VISIBILITIES.map((value) => ({
        value,
        label: pollLabels.resultOptions[value],
    }));
    const editorLabels = {
        tools: t("events.editor.tools"),
        heading: t("events.editor.heading"),
        subheading: t("events.editor.subheading"),
        bold: t("events.editor.bold"),
        italic: t("events.editor.italic"),
        strike: t("events.editor.strike"),
        quote: t("events.editor.quote"),
        code: t("events.editor.code"),
        table: t("events.editor.table"),
        rule: t("events.editor.rule"),
        list: t("events.editor.list"),
        ordered: t("events.editor.ordered"),
        link: t("events.editor.link"),
        tableBlock: t("events.editor.tableBlock"),
        uploading: t("events.editor.uploading"),
        invalidImage: t("events.invalidImage"),
        uploadFailed: t("events.uploadFailed"),
    };
    const openPollBuilder = () => {
        if (!poll) setPoll(emptyPollInput(locale));
        setPollOpen(true);
    };

    return (
        <form
            className="nl-event-editor"
            noValidate
            onSubmit={(formEvent) => formEvent.preventDefault()}
        >
            <div className="nl-event-editor__edit">
                <div className="nl-event-editor__bar">
                    <ButtonLink
                        href={href("/events/mine")}
                        variant="secondary"
                        size="icon"
                        aria-label={t("events.actions.leave")}
                        className="nl-event-editor__close"
                    >
                        <X className="nl-icon" aria-hidden />
                    </ButtonLink>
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
                                ? t("events.save.saving")
                                : isDirty
                                  ? t("events.save.unsaved")
                                  : saveState === "failed"
                                    ? t("events.save.failed")
                                    : t("events.save.saved")}
                        </span>
                    ) : null}
                    <span className="nl-event-editor__bar-tools">
                        <TermHelp
                            ariaLabel={t("events.editor.help")}
                            description={t("events.form.contentHelp")}
                            icon={false}
                            plain
                            iconButton
                        >
                            <CircleHelp className="nl-icon" aria-hidden />
                        </TermHelp>
                        <ActionButton
                            variant="secondary"
                            busy={pending === "draft"}
                            busyLabel={t("events.actions.saving")}
                            onClick={() => save("draft")}
                        >
                            {t("events.actions.saveDraft")}
                        </ActionButton>
                        <ActionButton
                            variant="secondary"
                            onClick={() => setPreviewOpen(true)}
                        >
                            {t("events.editor.preview")}
                        </ActionButton>
                    </span>
                    <span className="nl-event-editor__bar-more">
                        <ActionMenu
                            label={t("profile.more")}
                            items={[
                                {
                                    label: t("events.editor.help"),
                                    onSelect: () =>
                                        toast(t("events.form.contentHelp")),
                                },
                                {
                                    label: t("events.actions.saveDraft"),
                                    onSelect: () => void save("draft"),
                                },
                                {
                                    label: t("events.editor.preview"),
                                    onSelect: () => setPreviewOpen(true),
                                },
                            ]}
                        />
                    </span>
                    <ActionButton
                        busy={pending === "submit"}
                        busyLabel={t("events.actions.saving")}
                        onClick={() => {
                            clearErrors("root");
                            void save("submit");
                        }}
                    >
                        {submitLabel}
                    </ActionButton>
                </div>

                <div className="nl-event-editor__column">
                    <div className="nl-event-editor__insert">
                        <ActionButton
                            variant="secondary"
                            onClick={() => body.current?.insertImage()}
                        >
                            <ImagePlus className="nl-icon" aria-hidden />
                            {t("events.editor.image")}
                        </ActionButton>
                        <ActionButton
                            variant="secondary"
                            onClick={() => body.current?.insertLink()}
                        >
                            <Link2 className="nl-icon" aria-hidden />
                            {t("events.editor.link")}
                        </ActionButton>
                        <ActionButton
                            variant="secondary"
                            aria-label={pollLabels.create}
                            disabled={published || Boolean(poll)}
                            onClick={openPollBuilder}
                        >
                            <ChartNoAxesColumn
                                className="nl-icon"
                                aria-hidden
                            />
                            {pollLabels.title}
                        </ActionButton>
                    </div>

                    <div className="nl-event-editor__banner">
                        {bannerSrc ? (
                            <>
                                <EventBanner
                                    src={bannerSrc}
                                    sizes="(min-width: 1056px) 796px, 100vw"
                                />
                                <div className="nl-event-editor__banner-actions">
                                    <label
                                        className={foundationButtonClass({
                                            variant: "secondary",
                                            size: "sm",
                                        })}
                                    >
                                        <Pencil
                                            className="nl-icon"
                                            aria-hidden
                                        />
                                        {t("events.form.changeBanner")}
                                        <input
                                            type="file"
                                            accept={IMAGE_ACCEPT}
                                            className="sr-only"
                                            onChange={changeFile}
                                        />
                                    </label>
                                    <IconButton
                                        label={t("events.form.removeBanner")}
                                        variant="secondary"
                                        size="compact"
                                        disabled={pending !== null}
                                        onClick={() => {
                                            setFile(null);
                                            setValue("bannerUrl", "");
                                        }}
                                    >
                                        <Trash2
                                            className="nl-icon"
                                            aria-hidden
                                        />
                                    </IconButton>
                                </div>
                                <span className="nl-event-editor__ratio nl-tag">
                                    {t("events.form.banner")} · 2.4 : 1
                                </span>
                            </>
                        ) : (
                            <label
                                className={foundationButtonClass({
                                    variant: "secondary",
                                })}
                            >
                                {t("events.form.attachBanner")}
                                <input
                                    type="file"
                                    accept={IMAGE_ACCEPT}
                                    className="sr-only"
                                    onChange={changeFile}
                                />
                            </label>
                        )}
                    </div>
                    {errors.bannerUrl?.message ? (
                        <p className="nl-field__error" role="alert">
                            {errors.bannerUrl.message}
                        </p>
                    ) : null}

                    <input
                        id="event-title"
                        className="nl-event-editor__title"
                        placeholder={t("events.form.title")}
                        aria-label={t("events.form.title")}
                        maxLength={EVENT_TITLE_MAX_LENGTH}
                        aria-invalid={Boolean(errors.title)}
                        aria-describedby={fieldDescription("event-title", {
                            error: Boolean(errors.title),
                        })}
                        {...register("title")}
                    />
                    {errors.title?.message ? (
                        <p
                            id="event-title-error"
                            className="nl-field__error"
                            role="alert"
                        >
                            {errors.title.message}
                        </p>
                    ) : null}
                    <Controller
                        control={control}
                        name="content"
                        render={({ field }) => (
                            <EventBodyField
                                id="event-content"
                                value={field.value}
                                onChange={field.onChange}
                                onBlur={field.onBlur}
                                inputRef={field.ref}
                                maxLength={EVENT_CONTENT_MAX_LENGTH}
                                invalid={Boolean(errors.content)}
                                describedBy={fieldDescription("event-content", {
                                    help: true,
                                })}
                                placeholder={t("events.form.content")}
                                labels={editorLabels}
                                controlRef={body}
                                onPrimaryAction={() => {
                                    clearErrors("root");
                                    void save("submit");
                                }}
                                onUploadImage={async (image) => {
                                    const encoded =
                                        await reencodeImageForUpload(image);
                                    const upload =
                                        await requestEventImageUpload(
                                            encoded.type,
                                            locale
                                        );
                                    if (!upload.success)
                                        throw new Error(upload.message);
                                    return uploadGrantedImage(
                                        encoded,
                                        upload,
                                        "public"
                                    );
                                }}
                            />
                        )}
                    />
                    <p
                        id="event-content-help"
                        className="nl-field__help nl-events__help-row"
                    >
                        {errors.content?.message ? (
                            <span className="nl-field__error" role="alert">
                                {errors.content.message}
                            </span>
                        ) : (
                            <span />
                        )}
                        {content.length >= EVENT_CONTENT_MAX_LENGTH * 0.75 ? (
                            <span>
                                {content.length.toLocaleString(locale)} /{" "}
                                {EVENT_CONTENT_MAX_LENGTH.toLocaleString(
                                    locale
                                )}
                            </span>
                        ) : null}
                    </p>

                    {poll ? (
                        <EventPollBlock
                            value={poll}
                            locale={locale}
                            labels={pollLabels}
                            votes={votes}
                            locked={votes > 0 || published}
                            onEdit={() => setPollOpen(true)}
                            onRemove={() => setPoll(null)}
                        />
                    ) : null}

                    {errors.root?.server?.message ? (
                        <p
                            className="nl-body-secondary nl-field__error"
                            role="alert"
                        >
                            {errors.root.server.message}
                        </p>
                    ) : null}
                </div>
            </div>

            <aside
                className="nl-event-editor__rail"
                aria-label={t("events.settings.title")}
            >
                <h2 className="nl-event-editor__rail-title">
                    {t("events.settings.title")}
                </h2>
                <section className="nl-event-editor__rail-section">
                    <h3 className="nl-component-title">
                        {t("events.settings.period")}
                    </h3>
                    <FormField
                        id="event-start"
                        label={t("events.form.start")}
                        error={errors.startDate?.message}
                    >
                        <Input
                            id="event-start"
                            type="date"
                            aria-invalid={Boolean(errors.startDate)}
                            aria-describedby={fieldDescription("event-start", {
                                error: Boolean(errors.startDate),
                            })}
                            {...register("startDate")}
                        />
                    </FormField>
                    <FormField
                        id="event-end"
                        label={t("events.form.end")}
                        error={errors.endDate?.message}
                    >
                        <Input
                            id="event-end"
                            type="date"
                            aria-invalid={Boolean(errors.endDate)}
                            aria-describedby={fieldDescription("event-end", {
                                error: Boolean(errors.endDate),
                            })}
                            {...register("endDate")}
                        />
                    </FormField>
                </section>
                {poll ? (
                    <>
                        <div className="nl-event-editor__rail-row">
                            <span
                                id="event-poll-results-label"
                                className="nl-component-title"
                            >
                                {t("events.settings.pollResults")}
                            </span>
                            <Select
                                aria-labelledby="event-poll-results-label"
                                value={poll.results}
                                options={resultOptions}
                                disabled={published || votes > 0}
                                onValueChange={(next) =>
                                    setPoll({
                                        ...poll,
                                        results: next as PollInput["results"],
                                    })
                                }
                            />
                        </div>
                        <div className="nl-event-editor__rail-row nl-event-editor__rail-row--switch">
                            <label
                                htmlFor="event-poll-close"
                                className="nl-component-title"
                            >
                                {t("events.settings.pollClose")}
                            </label>
                            <Switch
                                id="event-poll-close"
                                checked={Boolean(poll.closesAt)}
                                onCheckedChange={(next) =>
                                    setPoll({
                                        ...poll,
                                        closesAt: next
                                            ? endDate || startDate || null
                                            : null,
                                    })
                                }
                            />
                        </div>
                    </>
                ) : null}
                <Disclosure
                    row
                    title={t("events.settings.more")}
                    className="nl-event-editor__more"
                >
                    <div className="nl-event-editor__more-body">
                        <p className="nl-field__help">
                            {t("events.form.bannerHelp")}
                        </p>
                        <p className="nl-field__help">
                            {t("events.form.reviewNotice")}
                        </p>
                    </div>
                </Disclosure>
                {event.id !== undefined ? (
                    <div className="nl-event-editor__rail-foot">
                        <EventDeleteButton
                            id={event.id}
                            title={event.values.title}
                            isPublic={published}
                        />
                    </div>
                ) : null}
            </aside>

            <FullScreenDialog
                open={previewOpen}
                onOpenChange={setPreviewOpen}
                title={t("events.editor.preview")}
                footer={
                    <ActionButton onClick={() => setPreviewOpen(false)}>
                        {t("events.editor.back")}
                    </ActionButton>
                }
            >
                <div className="nl-event-editor__preview">
                    <article className="nl-announcements__detail">
                        <header className="nl-announcements__heading">
                            <h1 className="nl-page-title">
                                {title || t("events.form.title")}
                            </h1>
                        </header>
                        {content.trim() ? (
                            <AnnouncementBody
                                content={content}
                                locale={locale}
                                siteUrl={siteUrl}
                                externalLabel={t("shell.externalLink")}
                            />
                        ) : (
                            <p className="nl-body-secondary nl-muted">
                                {t("events.editor.empty")}
                            </p>
                        )}
                    </article>
                </div>
            </FullScreenDialog>
            <PollBuilderDialog
                key={pollOpen ? "open" : "closed"}
                open={pollOpen}
                onOpenChange={setPollOpen}
                onCancel={() => {
                    if (poll && !pickLocaleText(poll.question, locale))
                        setPoll(null);
                }}
                value={poll ?? emptyPollInput(locale)}
                onSave={setPoll}
                labels={pollLabels}
                locales={[locale]}
                locked={votes > 0}
                published={published}
            />
        </form>
    );
}
