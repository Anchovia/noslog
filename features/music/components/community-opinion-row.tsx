"use client";

import type { ReactNode } from "react";
import { useId, useState } from "react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionMenu from "@/components/ui/action-menu";
import Avatar from "@/components/ui/avatar";
import IntentLink from "@/components/ui/intent-link";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatusMessage } from "@/components/ui/status-message";
import ContributionLabel from "@/features/contributions/components/contribution-label";
import useCommunityMutation from "@/features/music/hooks/use-community-mutation";
import useCommunityTranslation from "@/features/music/hooks/use-community-translation";
import type { OpinionPage } from "@/features/music/schemas/community-schema";
import { formatProfileDate } from "@/features/profile/profile-utils";

import DeleteContributionDialog from "./delete-contribution-dialog";
import OpinionLike from "./opinion-like";
import OpinionReplies from "./opinion-replies";
import ReportOpinionDialog from "./report-opinion-dialog";

export default function CommunityOpinionRow({
    item,
    chartId,
    accountId,
    returnTo,
    onEdit,
    onDeleted,
    editor,
    canReply = false,
    translationEnabled = false,
}: {
    item: OpinionPage["items"][number];
    chartId: number;
    accountId?: number;
    returnTo: string;
    onEdit: () => void;
    onDeleted: () => void;
    /** 내 의견을 고치는 중이면 본문 자리에 작성 칸을 보여 줍니다. */
    editor?: ReactNode;
    /** 로그인했고 이 채보 기록이 있어 답글을 쓸 수 있는지 나타냅니다. */
    canReply?: boolean;
    /** 번역 전용 키가 설정돼 있는지 나타냅니다(없으면 번역 버튼을 두지 않습니다) */
    translationEnabled?: boolean;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const locale = useLocale();
    const id = useId();
    const [action, setAction] = useState<"delete" | "report" | null>(null);
    const [reported, setReported] = useState(false);
    const mutation = useCommunityMutation(chartId);
    const translation = useCommunityTranslation({
        kind: "opinion",
        id: item.id,
        text: item.opinion,
        language: item.language,
        translations: item.translations,
        enabled: translationEnabled && item.translatable,
        signedIn: Boolean(accountId),
    });
    const name = item.user.username ?? t("ranking.unknownPlayer");
    const writtenAt = new Date(item.updatedAt);
    // 상자 없는 목록 줄은 아바타 32 열과 내용 열(사이 12)로 이루어집니다. 첫 줄은 이름, 날짜, 점 세 개 순서이고 그 아래 본문이 옵니다.
    // 그 아래에 동작 줄이 있습니다(좋아요는 한때 뺐던 추천을 되살린 것입니다)
    return (
        <article
            className="nl-opinion-row"
            tabIndex={-1}
            aria-labelledby={`${id}-name`}
        >
            <Avatar src={item.user.avatar} size="compact" />
            <div className="nl-stack nl-stack--4">
                <div className="nl-opinion-row__header">
                    <IntentLink
                        id={`${id}-name`}
                        href={href(`/profile/${item.user.id}`)}
                        className="nl-opinion-row__name nl-metadata nl-metadata--bold"
                    >
                        {name}
                    </IntentLink>
                    <ContributionLabel label={item.user.label} />
                    <span className="nl-metadata nl-muted">
                        <time
                            dateTime={item.updatedAt}
                            title={writtenAt.toLocaleString(locale)}
                        >
                            {locale === "ko"
                                ? formatProfileDate(
                                      item.updatedAt,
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
                        {item.edited ? ` · ${t("community.edited")}` : ""}
                    </span>
                    {/* 지운 의견 자리는 고치거나 신고할 것이 없습니다. */}
                    {item.opinion === null ? null : (
                        <ActionMenu
                            label={t("community.opinionActions", { name })}
                            items={
                                item.own
                                    ? [
                                          {
                                              label: t("community.edit"),
                                              onSelect: onEdit,
                                          },
                                          {
                                              label: t(
                                                  "community.delete.opinion.action"
                                              ),
                                              onSelect: () =>
                                                  setAction("delete"),
                                              destructive: true,
                                          },
                                      ]
                                    : [
                                          {
                                              label: t("community.report"),
                                              onSelect: () =>
                                                  setAction("report"),
                                          },
                                      ]
                            }
                        />
                    )}
                </div>
                {editor ??
                    (item.opinion === null ? (
                        <p className="nl-body-secondary nl-muted nl-opinion-row__body">
                            {t("community.opinionRemoved")}
                        </p>
                    ) : (
                        <>
                            <p
                                className="nl-body-secondary nl-opinion-row__body"
                                lang={translation.lang}
                            >
                                {translation.text}
                            </p>
                            {translation.note}
                        </>
                    ))}
                {translation.error ? (
                    <StatusMessage
                        severity="danger"
                        role="alert"
                        title={translation.error}
                    />
                ) : null}
                {editor ? null : (
                    <OpinionReplies
                        opinion={item}
                        chartId={chartId}
                        accountId={accountId}
                        canReply={canReply}
                        returnTo={returnTo}
                        translate={translation.button}
                        like={
                            item.opinion === null ? null : (
                                <OpinionLike
                                    count={item.helpfulCount}
                                    pressed={item.viewerHelpful}
                                    canReact={item.canReact}
                                    signedIn={Boolean(accountId)}
                                    loginHref={href(
                                        `/login?returnTo=${encodeURIComponent(returnTo)}`
                                    )}
                                    pending={mutation.isPending}
                                    onToggle={(selected) =>
                                        mutation.mutate({
                                            action: "helpful",
                                            evaluationId: item.id,
                                            selected,
                                        })
                                    }
                                />
                            )
                        }
                    />
                )}
                {mutation.isError ? (
                    <StatusMessage
                        severity="danger"
                        role="alert"
                        title={mutation.error.message}
                    />
                ) : null}
                {reported ? (
                    <p className="nl-control" role="status">
                        {t("community.reportReceived")}
                    </p>
                ) : null}
            </div>
            <DeleteContributionDialog
                kind="opinion"
                open={action === "delete"}
                onOpenChange={(open) => {
                    if (!open) setAction(null);
                }}
                onConfirm={() =>
                    mutation.mutateAsync({ action: "delete-opinion", chartId })
                }
                onDeleted={onDeleted}
            />
            {action === "report" ? (
                <ReportOpinionDialog
                    chartId={chartId}
                    evaluationId={item.id}
                    accountId={accountId}
                    returnTo={returnTo}
                    onClose={() => setAction(null)}
                    onReported={() => setReported(true)}
                />
            ) : null}
        </article>
    );
}

/** 의견 줄 스켈레톤은 같은 줄 틀(사진 32 열과 내용 열 사이 12, 이름 줄, 간격 4, 본문)을 씁니다. */
export function CommunityOpinionRowSkeleton() {
    return (
        <div className="nl-opinion-row" aria-hidden="true">
            <span className="nl-avatar nl-avatar--compact nl-skeleton" />
            <div className="nl-stack nl-stack--4">
                <div className="nl-opinion-row__header">
                    <SkeletonText className="nl-emphasis-label" width="s" />
                </div>
                <SkeletonText className="nl-body-secondary" width="l" />
            </div>
        </div>
    );
}
