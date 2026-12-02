"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, MessageSquare, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import {
    addChartComment,
    deleteMyChartComment,
    hideChartComment,
    listChartComments,
    resolveChartComment,
} from "@/app/(site)/music/[index]/[difficulty]/draft-actions";
import {
    formatCommentTime,
    type PlaybackClock,
} from "@/components/chart-pattern/playbackClock";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import ActionMenu from "@/components/ui/action-menu";
import Avatar from "@/components/ui/avatar";
import { foundationButtonClass } from "@/components/ui/button";
import CompactSelect from "@/components/ui/compact-select";
import IntentLink from "@/components/ui/intent-link";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusMessage } from "@/components/ui/status-message";
import { contributionKeys } from "@/features/contributions/api/contribution-query-keys";
import ContributionLabel from "@/features/contributions/components/contribution-label";
import { CHART_COMMENT_MAX_LENGTH } from "@/features/contributions/schemas/chart-draft-schema";
import {
    CHART_COMMENT_KINDS,
    type ChartCommentKind,
    isChartCommentKind,
} from "@/features/contributions/schemas/chart-draft-schema";
import type { ChartCommentItem } from "@/features/contributions/server/chart-comment-service";
import { formatProfileDate } from "@/features/profile/profile-utils";

/** 뷰어(진행 막대 눈금)와 의견 구역이 같은 목록을 나눠 쓴다 */
export function chartCommentsOptions(
    chartId: number,
    initialComments: ChartCommentItem[]
) {
    return {
        queryKey: contributionKeys.chartComments(chartId),
        // 읽을 수 없으면(null) 빈 목록 — 공개 채보 댓글은 누구나 읽으므로 실제로는 오지 않는다
        queryFn: async () => (await listChartComments({ chartId })) ?? [],
        initialData: initialComments,
        staleTime: 30_000,
    };
}

/**
 * 공개 채보 뷰어의 「채보 의견」 구역 — 머리 아래 구역 하나.
 * 제목 줄 →16→ 목록(Frame.io 카드). 쓰기는 무대 오른쪽 위 의견 말풍선이 연다.
 * 시각을 누르면 뷰어가 그 시각으로 가고 주소에 `?t=` 가 붙는다. 「해결」 · 가리기는 운영자만.
 */
export default function ChartComments({
    chartId,
    initialComments,
    signedIn,
    canModerate,
    returnTo,
    onSeek,
}: {
    chartId: number;
    initialComments: ChartCommentItem[];
    signedIn: boolean;
    canModerate: boolean;
    returnTo: string;
    onSeek: (timeMs: number) => void;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const id = useId();
    const query = useQuery(chartCommentsOptions(chartId, initialComments));
    // 한 단어 필터(2026-10-01 H2, osu! discussion 의 Pending · Resolved · All)
    const [filter, setFilter] = useState<"all" | "open" | "resolved">("all");
    const all = query.data;
    const comments = all.filter((comment) =>
        filter === "all"
            ? true
            : filter === "open"
              ? !comment.resolved
              : comment.resolved
    );
    return (
        <section
            className="nl-chart-comments nl-stack"
            aria-labelledby={`${id}-title`}
        >
            <div className="nl-heading-row">
                <h2 id={`${id}-title`} className="nl-section-title">
                    {t("contribution.comment.title", {
                        count: all.length,
                    })}
                </h2>
                {/* 로그아웃이면 필터 자리에 로그인 링크 */}
                {signedIn && all.length ? (
                    <SegmentedControl
                        size="sm"
                        label={t("contribution.comment.filterLabel")}
                        value={filter}
                        onValueChange={setFilter}
                        options={(["all", "open", "resolved"] as const).map(
                            (value) => ({
                                value,
                                label: t(
                                    `contribution.comment.filter.${value}`
                                ),
                            })
                        )}
                    />
                ) : null}
                {signedIn ? null : (
                    <IntentLink
                        className="nl-heading-link nl-control nl-chart-comments__login"
                        href={href(
                            `/login?returnTo=${encodeURIComponent(returnTo)}`
                        )}
                    >
                        {t("contribution.comment.login")}
                        <ChevronRight aria-hidden />
                    </IntentLink>
                )}
            </div>
            <div className="nl-stack nl-stack--8">
                {comments.length ? (
                    <div className="nl-chart-comments__list">
                        {comments.map((comment) => (
                            <ChartCommentRow
                                key={comment.id}
                                chartId={chartId}
                                comment={comment}
                                canModerate={canModerate}
                                onSeek={onSeek}
                            />
                        ))}
                    </div>
                ) : (
                    <p className="nl-body-secondary nl-muted">
                        {t("contribution.comment.empty")}
                    </p>
                )}
            </div>
        </section>
    );
}

/**
 * 쓰기 칸 상태 — 무대 아래(1056 이상)와 의견 구역(1055 이하) 두 자리가 나눠 쓴다(2026-10-15 L2).
 * 폭을 바꿔 자리가 바뀌어도 쓰던 글 · 종류 · 고정한 시각이 유지된다.
 */
export function useChartCommentDraft(chartId: number) {
    const locale = useLocale();
    const queryClient = useQueryClient();
    const [pinned, setPinned] = useState<number | null>(null);
    const [body, setBody] = useState("");
    const [kind, setKind] = useState<ChartCommentKind>("problem");
    const [error, setError] = useState<string | null>(null);
    const reset = () => {
        setBody("");
        setPinned(null);
        setError(null);
    };
    const mutation = useMutation({
        mutationFn: async (timeMs: number) => {
            const result = await addChartComment(
                { chartId, timeMs: Math.round(timeMs), body, kind },
                locale
            );
            if (!result.success) throw new Error(result.message);
            return result;
        },
        onSuccess: (result) => {
            reset();
            toast.success(result.message);
            void queryClient.invalidateQueries({
                queryKey: contributionKeys.chartComments(chartId),
            });
        },
        onError: (reason) => setError(reason.message),
    });
    return {
        body,
        setBody,
        kind,
        setKind,
        pinned,
        setPinned,
        error,
        reset,
        mutation,
    };
}

export type ChartCommentDraft = ReturnType<typeof useChartCommentDraft>;

/**
 * 의견 말풍선(니코니코 한 줄 + Frame.io 핀) — 보기 전환 아래 8 · 오른쪽 끝 맞춤의 원 단추(전환 높이 32).
 * 누르면 재생을 멈추고 그 자리에 쓰기 상자(최대 480 · 모서리 large · 면 elevated)가 열린다: 첫 줄 [시각 + 「에 의견 남기기」 | ✕], 둘째 줄 [종류 ▾ | 입력 | 남기기].
 * 시각은 열 때의 재생 위치로 고정하고, 시각을 누르면 지금 위치로 다시 맞춘다. 로그아웃이면 같은 자리 단추가 로그인으로 간다.
 * `sheet` 는 전체 악보 도구 줄 안 — 전환 왼쪽 단추에서 왼쪽으로 펼친 쓰기 줄(최대 600)이다.
 */
export function ChartCommentBubble({
    signedIn,
    returnTo,
    draft,
    clock,
    onOpen,
    placement,
}: {
    signedIn: boolean;
    returnTo: string;
    draft: ChartCommentDraft;
    clock: PlaybackClock;
    /** 상자를 열 때 — 재생 중이면 멈춘다 */
    onOpen: () => void;
    placement: "stage" | "sheet";
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const id = useId();
    const container = useRef<HTMLFormElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const { body, setBody, kind, setKind, pinned, setPinned, error, mutation } =
        draft;
    const timeMs = pinned ?? Math.round(clock.get());
    const trimmed = body.trim();
    const bubbleClass = foundationButtonClass({
        variant: "secondary",
        size: "icon-sm",
    });
    useEffect(() => {
        if (open) input.current?.focus();
    }, [open]);
    if (!signedIn)
        return (
            <IntentLink
                className={`${bubbleClass} nl-comment-bubble`}
                href={href(`/login?returnTo=${encodeURIComponent(returnTo)}`)}
                aria-label={t("contribution.comment.login")}
            >
                <MessageSquare className="nl-icon" aria-hidden />
            </IntentLink>
        );
    const close = () => {
        draft.reset();
        setOpen(false);
    };
    if (!open)
        return (
            <button
                type="button"
                className={`${bubbleClass} nl-comment-bubble`}
                aria-label={t("contribution.comment.open")}
                onClick={() => {
                    onOpen();
                    setPinned(Math.round(clock.get()));
                    setOpen(true);
                }}
            >
                <MessageSquare className="nl-icon" aria-hidden />
            </button>
        );
    const fullscreenRoot =
        typeof document === "undefined"
            ? null
            : (document.fullscreenElement as HTMLElement | null);
    return (
        <form
            ref={container}
            className="nl-comment-box"
            data-placement={placement}
            onSubmit={(event) => {
                event.preventDefault();
                if (trimmed && !mutation.isPending)
                    mutation.mutate(timeMs, {
                        onSuccess: () => setOpen(false),
                    });
            }}
            onKeyDown={(event) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    close();
                }
            }}
        >
            <div className="nl-comment-box__head">
                <p className="nl-comment-box__time">
                    <button
                        type="button"
                        className="nl-link nl-metric-value nl-chart-comments__time"
                        aria-label={t("contribution.comment.timeSync", {
                            time: formatCommentTime(timeMs),
                        })}
                        onClick={() => setPinned(Math.round(clock.get()))}
                    >
                        {formatCommentTime(timeMs)}
                    </button>
                    <span className="nl-control nl-muted">
                        {t("contribution.comment.atTime")}
                    </span>
                </p>
                <button
                    type="button"
                    className={foundationButtonClass({
                        variant: "ghost",
                        size: "icon-sm",
                    })}
                    aria-label={t("common.close")}
                    onClick={close}
                >
                    <X className="nl-icon" aria-hidden />
                </button>
            </div>
            <div className="nl-comment-box__row">
                <CompactSelect
                    label={t("contribution.comment.kindLabel")}
                    value={kind}
                    onValueChange={setKind}
                    container={fullscreenRoot}
                    options={CHART_COMMENT_KINDS.map((value) => ({
                        value,
                        label: t(`contribution.comment.kind.${value}`),
                    }))}
                />
                <input
                    ref={input}
                    id={`${id}-input`}
                    className="nl-input nl-chart-comments__input"
                    value={body}
                    maxLength={CHART_COMMENT_MAX_LENGTH}
                    placeholder={t("contribution.comment.placeholder")}
                    aria-label={t("contribution.comment.label")}
                    aria-invalid={Boolean(error) || undefined}
                    readOnly={mutation.isPending}
                    onChange={(event) => setBody(event.target.value)}
                />
                <ActionButton
                    type="submit"
                    disabled={!trimmed}
                    busy={mutation.isPending}
                    busyLabel={t("contribution.comment.sending")}
                >
                    {t("contribution.comment.send")}
                </ActionButton>
            </div>
            {error ? (
                <StatusMessage severity="danger" role="alert" title={error} />
            ) : null}
        </form>
    );
}

function ChartCommentRow({
    chartId,
    comment,
    canModerate,
    onSeek,
}: {
    chartId: number;
    comment: ChartCommentItem;
    canModerate: boolean;
    onSeek: (timeMs: number) => void;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const locale = useLocale();
    const id = useId();
    const queryClient = useQueryClient();
    const mutation = useMutation({
        mutationFn: async (action: "delete" | "resolve" | "hide") => {
            const result =
                action === "delete"
                    ? await deleteMyChartComment(comment.id, locale)
                    : action === "resolve"
                      ? await resolveChartComment(comment.id)
                      : await hideChartComment(comment.id);
            if (!result.success) throw new Error(result.message);
            return result;
        },
        onSuccess: (result) => {
            toast.success(result.message);
            void queryClient.invalidateQueries({
                queryKey: contributionKeys.chartComments(chartId),
            });
        },
        onError: (reason) => toast.error(reason.message),
    });
    const name = comment.user.username ?? t("ranking.unknownPlayer");
    const writtenAt = new Date(comment.createdAt);
    const actions = [
        ...(canModerate && !comment.resolved
            ? [
                  {
                      label: t("contribution.comment.resolve"),
                      onSelect: () => mutation.mutate("resolve"),
                  },
              ]
            : []),
        ...(comment.own && !comment.resolved
            ? [
                  {
                      label: t("contribution.comment.delete"),
                      onSelect: () => mutation.mutate("delete"),
                      destructive: true,
                  },
              ]
            : []),
        ...(canModerate && !comment.own
            ? [
                  {
                      label: t("contribution.comment.hide"),
                      onSelect: () => mutation.mutate("hide"),
                      destructive: true,
                  },
              ]
            : []),
    ];
    return (
        <article
            className="nl-chart-comment"
            aria-labelledby={`${id}-name`}
            aria-busy={mutation.isPending || undefined}
        >
            <div className="nl-chart-comment__head">
                <Avatar
                    size="small"
                    src={comment.user.avatar}
                    fallbackName={name}
                />
                <IntentLink
                    id={`${id}-name`}
                    href={href(`/profile/${comment.user.id}`)}
                    className="nl-opinion-row__name nl-metadata nl-metadata--bold"
                >
                    {name}
                </IntentLink>
                <ContributionLabel label={comment.user.label} />
                <span className="nl-metadata nl-muted">
                    <time
                        dateTime={comment.createdAt}
                        title={writtenAt.toLocaleString(locale)}
                    >
                        {locale === "ko"
                            ? formatProfileDate(
                                  comment.createdAt,
                                  "ko",
                                  "",
                                  "Asia/Seoul"
                              ).slice(5)
                            : writtenAt.toLocaleDateString(locale, {
                                  month: "numeric",
                                  day: "numeric",
                                  timeZone: "Asia/Seoul",
                              })}
                    </time>
                </span>
                {comment.resolved ? (
                    <span className="nl-tag nl-tag--status" data-tone="success">
                        {t("contribution.comment.resolved")}
                    </span>
                ) : (
                    <span className="nl-tag">
                        {t(
                            isChartCommentKind(comment.kind)
                                ? `contribution.comment.kind.${comment.kind}`
                                : "contribution.comment.kind.problem"
                        )}
                    </span>
                )}
                {actions.length ? (
                    <ActionMenu
                        label={t("contribution.comment.actions", { name })}
                        items={actions}
                        disabled={mutation.isPending}
                    />
                ) : null}
            </div>
            <p className="nl-body-secondary nl-chart-comment__body">
                <button
                    type="button"
                    className="nl-chart-comment__time nl-metric-value"
                    aria-label={t("contribution.comment.seek", {
                        time: formatCommentTime(comment.timeMs),
                    })}
                    onClick={() => onSeek(comment.timeMs)}
                >
                    {formatCommentTime(comment.timeMs)}
                </button>
                {comment.body}
            </p>
        </article>
    );
}
