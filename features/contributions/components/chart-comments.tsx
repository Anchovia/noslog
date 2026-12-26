"use client";

import * as Popover from "@radix-ui/react-popover";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, MessageSquare, X } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import {
    addChartComment,
    deleteMyChartComment,
    hideChartComment,
    listChartComments,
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
import IntentLink from "@/components/ui/intent-link";
import { overlayPosition } from "@/components/ui/overlay-position";
import { StatusMessage } from "@/components/ui/status-message";
import { contributionKeys } from "@/features/contributions/api/contribution-query-keys";
import ContributionLabel from "@/features/contributions/components/contribution-label";
import { CHART_COMMENT_MAX_LENGTH } from "@/features/contributions/schemas/chart-draft-schema";
import type { ChartCommentItem } from "@/features/contributions/server/chart-comment-service";
import { formatProfileDate } from "@/features/profile/profile-utils";
import useMediaQuery from "@/lib/hooks/use-media-query";

/** 뷰어(진행 막대 눈금)와 의견 구역이 같은 목록을 나눠 씁니다. */
export function chartCommentsOptions(
    chartId: number,
    initialComments: ChartCommentItem[]
) {
    return {
        queryKey: contributionKeys.chartComments(chartId),
        // 읽을 수 없으면(null) 빈 목록을 씁니다. 공개 채보 댓글은 누구나 읽으므로 실제로는 오지 않습니다.
        queryFn: async () => (await listChartComments({ chartId })) ?? [],
        initialData: initialComments,
        staleTime: 30_000,
    };
}

/**
 * 공개 채보 뷰어의 채보 의견 구역으로 머리 아래 구역 하나입니다.
 * 제목 줄, 간격 16, 목록(Frame.io 카드) 순입니다. 쓰기는 무대 오른쪽 위 의견 말풍선이 엽니다.
 * 시각을 누르면 뷰어가 그 시각으로 가고 주소에 `?t=`가 붙습니다. 가리기는 운영자만 합니다.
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
    const comments = query.data;
    return (
        <section
            className="nl-chart-comments nl-stack"
            aria-labelledby={`${id}-title`}
        >
            <div className="nl-heading-row">
                <h2 id={`${id}-title`} className="nl-section-title">
                    {t("contribution.comment.title", {
                        count: comments.length,
                    })}
                </h2>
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
 * 쓰기 칸 상태를 무대 아래(1056 이상)와 의견 구역(1055 이하) 두 자리가 나눠 씁니다.
 * 폭을 바꿔 자리가 바뀌어도 쓰던 글이 유지됩니다.
 */
export function useChartCommentDraft(chartId: number) {
    const locale = useLocale();
    const queryClient = useQueryClient();
    const [body, setBody] = useState("");
    const [error, setError] = useState<string | null>(null);
    const reset = () => {
        setBody("");
        setError(null);
    };
    const mutation = useMutation({
        mutationFn: async (timeMs: number) => {
            const result = await addChartComment(
                { chartId, timeMs: Math.round(timeMs), body },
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
        error,
        reset,
        mutation,
    };
}

export type ChartCommentDraft = ReturnType<typeof useChartCommentDraft>;

/**
 * 의견 말풍선(니코니코 한 줄과 Frame.io 핀)은 머리 도구 줄의 보기 전환 왼쪽 단추입니다(전환과 같은 높이).
 * 누르면 재생을 멈추고 단추 아래로 쓰기 창(떠 있는 창, 최대 480, 전체 악보 600)이 열립니다. 창 오른쪽 끝이 단추 오른쪽 끝이고 왼쪽 아래로 뻗으며(폰 폭은 단추가 왼쪽 끝이라 왼쪽 끝 맞춤으로 오른쪽 아래로 뻗습니다),
 * 단추와 머리 줄은 그대로입니다. 첫 줄은 [시각 + 에 의견 남기기 문구 | 닫기 단추]이고 둘째 줄은 [입력 | 남기기]입니다.
 * 시각은 열려 있는 동안 늘 지금 재생 위치(0.1초 단위)이고 저장되는 값도 같습니다. 쓰던 글은 시각이 바뀌어도 그대로입니다.
 * 닫기는 닫기 단추, Esc, 바깥 누르기, 단추 다시 누르기로 하고 닫으면 쓰던 값은 버립니다. 로그아웃이면 같은 자리 단추가 로그인으로 갑니다.
 * 전체화면이면 창을 전체화면 요소 안에 그려야 보입니다.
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
    /** 상자를 열 때 재생 중이면 멈춥니다. */
    onOpen: () => void;
    placement: "stage" | "sheet";
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const id = useId();
    // 폰 폭(672 미만)은 말풍선이 줄 왼쪽 끝이라 창이 단추 왼쪽 끝에서 오른쪽 아래로 뻗습니다.
    const phone = !useMediaQuery("(min-width: 672px)");
    const input = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const { body, setBody, error, mutation } = draft;
    // 창이 열려 있을 때만, 표시 단위(0.1초)가 바뀔 때 다시 그립니다. 재생 중 60ms마다 그리지 않고 입력 칸 포커스도 그대로 둡니다.
    const tenths = useSyncExternalStore(
        clock.subscribe,
        () => (open ? Math.round(clock.get() / 100) : 0),
        () => 0
    );
    const timeMs = tenths * 100;
    const trimmed = body.trim();
    const bubbleClass = foundationButtonClass({
        variant: "secondary",
        size: "icon-sm",
    });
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
    const fullscreenRoot =
        typeof document === "undefined"
            ? null
            : (document.fullscreenElement as HTMLElement | null);
    return (
        <Popover.Root
            open={open}
            onOpenChange={(next) => {
                if (next) onOpen();
                else draft.reset();
                setOpen(next);
            }}
        >
            <Popover.Trigger asChild>
                <button
                    type="button"
                    className={`${bubbleClass} nl-comment-bubble`}
                    aria-label={t("contribution.comment.open")}
                >
                    <MessageSquare className="nl-icon" aria-hidden />
                </button>
            </Popover.Trigger>
            <Popover.Portal container={fullscreenRoot}>
                <div className="noslog-ui">
                    <Popover.Content
                        side="bottom"
                        align={phone ? "start" : "end"}
                        sideOffset={overlayPosition.sideOffset}
                        collisionPadding={overlayPosition.collisionPadding}
                        className="nl-floating-panel nl-comment-box"
                        data-placement={placement}
                        onOpenAutoFocus={(event) => {
                            event.preventDefault();
                            input.current?.focus();
                        }}
                    >
                        <form
                            className="nl-comment-box__form"
                            onSubmit={(event) => {
                                event.preventDefault();
                                if (trimmed && !mutation.isPending)
                                    mutation.mutate(timeMs, {
                                        onSuccess: () => setOpen(false),
                                    });
                            }}
                        >
                            <div className="nl-comment-box__head">
                                <p className="nl-comment-box__time">
                                    <span className="nl-metric-value nl-chart-comments__time">
                                        {formatCommentTime(timeMs)}
                                    </span>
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
                                <input
                                    ref={input}
                                    id={`${id}-input`}
                                    className="nl-input nl-chart-comments__input"
                                    value={body}
                                    maxLength={CHART_COMMENT_MAX_LENGTH}
                                    placeholder={t(
                                        "contribution.comment.placeholder"
                                    )}
                                    aria-label={t("contribution.comment.label")}
                                    aria-invalid={Boolean(error) || undefined}
                                    readOnly={mutation.isPending}
                                    onChange={(event) =>
                                        setBody(event.target.value)
                                    }
                                />
                                <ActionButton
                                    type="submit"
                                    disabled={!trimmed}
                                    busy={mutation.isPending}
                                    busyLabel={t(
                                        "contribution.comment.sending"
                                    )}
                                >
                                    {t("contribution.comment.send")}
                                </ActionButton>
                            </div>
                            {error ? (
                                <StatusMessage
                                    severity="danger"
                                    role="alert"
                                    title={error}
                                />
                            ) : null}
                        </form>
                    </Popover.Content>
                </div>
            </Popover.Portal>
        </Popover.Root>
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
        mutationFn: async (action: "delete" | "hide") => {
            const result =
                action === "delete"
                    ? await deleteMyChartComment(comment.id, locale)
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
        ...(comment.own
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
