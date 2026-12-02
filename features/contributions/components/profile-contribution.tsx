"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

import {
    countMyChartFieldProposals,
    countUnseenContributionResults,
    deleteMyChartDraft,
    listMyChartDrafts,
    listMyChartFieldProposals,
    markContributionResultsSeen,
} from "@/app/(site)/profile/[id]/contribution-actions";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import Button from "@/components/ui/button";
import IntentLink from "@/components/ui/intent-link";
import ModalDialog from "@/components/ui/modal-dialog";
import { SkeletonText } from "@/components/ui/skeleton";
import StatStrip from "@/components/ui/stat-strip";
import { StatusMessage } from "@/components/ui/status-message";
import { contributionKeys } from "@/features/contributions/api/contribution-query-keys";
import {
    CONTRIBUTION_KINDS,
    contributionLevel,
    contributionProgress,
    type ContributionTotals,
} from "@/features/contributions/contribution-level";
import { EDITABLE_DRAFT_STATUSES } from "@/features/contributions/schemas/chart-draft-schema";
import {
    CHART_FIELD_PROPOSAL_STATUSES,
    type ChartFieldProposalField,
    formatProposalValue,
} from "@/features/contributions/schemas/chart-field-proposal-schema";
import type { MyChartDraftItem } from "@/features/contributions/server/chart-draft-service";
import type { MyChartFieldProposal } from "@/features/contributions/server/chart-field-proposal-service";
import DeleteContributionDialog from "@/features/music/components/delete-contribution-dialog";
import { formatProfileDate } from "@/features/profile/profile-utils";
import type { MessageKey } from "@/lib/i18n/message-types";

const RECENT_COUNT = 3;
const ALL_COUNT = 100;

const FIELD_LABEL_KEYS: Record<ChartFieldProposalField, MessageKey | null> = {
    bpm: null,
    note_count: "music.info.noteCount",
    duration: "detail.duration",
    released_at: "music.info.releaseDate",
};

const STATUS_TONES: Record<string, "warning" | "success" | "danger"> = {
    pending: "warning",
    approved: "success",
    rejected: "danger",
};
// 채보 초안 상태 — 가이드 상태 태그: 검토 대기 = 경고 · 수정 요청 = 정보 · 공개 = 성공 · 작성 중 = 중립
const DRAFT_TONES: Record<string, "warning" | "info" | "success" | undefined> =
    {
        draft: undefined,
        pending: "warning",
        changes_requested: "info",
        approved: "success",
    };

type MineItem =
    | { kind: "field"; at: string; item: MyChartFieldProposal }
    | { kind: "chart"; at: string; item: MyChartDraftItem };

/** 곡 정보 제안 + 채보 초안을 최근 순으로 한 목록에 */
async function loadMine(limit: number): Promise<MineItem[]> {
    const [fields, drafts] = await Promise.all([
        listMyChartFieldProposals(limit),
        listMyChartDrafts(limit),
    ]);
    return [
        ...fields.map((item) => ({
            kind: "field" as const,
            at: item.createdAt,
            item,
        })),
        ...drafts.map((item) => ({
            kind: "chart" as const,
            at: item.updatedAt,
            item,
        })),
    ]
        .sort((left, right) => right.at.localeCompare(left.at))
        .slice(0, limit);
}

function DraftRow({ item }: { item: MyChartDraftItem }) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const base = `/music/${item.chart.musicIndex}/${item.chart.difficulty.toLowerCase()}/pattern`;
    const tone = DRAFT_TONES[item.status];
    const queryClient = useQueryClient();
    return (
        <li className="nl-profile-contribution__item">
            <div className="nl-profile-contribution__item-head">
                <IntentLink
                    href={href(
                        item.status === "approved" ? base : `${base}/draft`
                    )}
                    className="nl-profile-contribution__what nl-entity-title nl-link"
                >
                    {item.chart.title}
                </IntentLink>
                <div className="flex shrink-0 items-center gap-nl-8">
                    <span
                        className={tone ? "nl-tag nl-tag--status" : "nl-tag"}
                        data-tone={tone}
                    >
                        {t(`contribution.draftStatus.${item.status}`)}
                    </span>
                    {EDITABLE_DRAFT_STATUSES.includes(item.status) ? (
                        <DeleteContributionDialog
                            kind="draft"
                            trigger={
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-label={`${item.chart.title} ${t("contribution.draft.delete")}`}
                                >
                                    {t("contribution.draft.delete")}
                                </Button>
                            }
                            onConfirm={async () => {
                                const result = await deleteMyChartDraft(
                                    item.id,
                                    locale
                                );
                                if (!result.success)
                                    throw new Error(result.message);
                            }}
                            onDeleted={() =>
                                void queryClient.invalidateQueries({
                                    queryKey: contributionKeys.mine(),
                                })
                            }
                        />
                    ) : null}
                </div>
            </div>
            {/* 메타 줄 = 난이도(난이도 색) · 종류 · 그때그때 다른 값 — 최근 플레이 · 기록 표와 같은 문법(2026-10-01 B) */}
            <p className="nl-metadata nl-muted">
                <span
                    className={`nl-level--${item.chart.difficulty.toLowerCase()}`}
                >
                    {item.chart.difficulty.toUpperCase()} {item.chart.level}
                </span>
                {" · "}
                {t("contribution.section.chartItem")}
                {" · "}
                {item.status === "approved" && item.publishedAt
                    ? `${t("contribution.section.publishedPoints", { points: 20 })} · ${locale === "ko" ? formatProfileDate(item.publishedAt, "ko", "", "Asia/Seoul") : item.publishedAt.slice(0, 10)}`
                    : item.openComments
                      ? t("contribution.section.openComments", {
                            count: item.openComments.toLocaleString(locale),
                        })
                      : locale === "ko"
                        ? formatProfileDate(
                              item.updatedAt,
                              "ko",
                              "",
                              "Asia/Seoul"
                          )
                        : new Date(item.updatedAt).toLocaleDateString(locale, {
                              timeZone: "Asia/Seoul",
                          })}
            </p>
        </li>
    );
}

function ProposalList({ items }: { items: MineItem[] }) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    return (
        <ul className="nl-profile-contribution__list">
            {items.map((entry) => {
                if (entry.kind === "chart")
                    return (
                        <DraftRow
                            key={`chart-${entry.item.id}`}
                            item={entry.item}
                        />
                    );
                const item = entry.item;
                const labelKey = FIELD_LABEL_KEYS[item.field];
                const fieldLabel = labelKey ? t(labelKey) : "BPM";
                const tone = STATUS_TONES[item.status] ?? "warning";
                const before =
                    item.previousValue === null
                        ? "—"
                        : formatProposalValue(
                              item.field,
                              item.previousValue,
                              locale
                          );
                return (
                    <li
                        key={`field-${item.id}`}
                        className="nl-profile-contribution__item"
                    >
                        <div className="nl-profile-contribution__item-head">
                            <IntentLink
                                href={href(
                                    `/music/${item.chart.musicIndex}/${item.chart.difficulty.toLowerCase()}`
                                )}
                                className="nl-profile-contribution__what nl-entity-title nl-link"
                            >
                                {item.chart.title}
                            </IntentLink>
                            <span
                                className="nl-tag nl-tag--status"
                                data-tone={tone}
                            >
                                {t(
                                    `contribution.status.${item.status === "approved" || item.status === "rejected" ? item.status : "pending"}`
                                )}
                            </span>
                        </div>
                        {/* 메타 줄 = 난이도 · 칸 이름 · 값 변화(2026-10-01 B) */}
                        <p className="nl-metadata nl-muted">
                            <span
                                className={`nl-level--${item.chart.difficulty.toLowerCase()}`}
                            >
                                {item.chart.difficulty.toUpperCase()}{" "}
                                {item.chart.level}
                            </span>
                            {" · "}
                            {fieldLabel} {before} →{" "}
                            {formatProposalValue(
                                item.field,
                                item.value,
                                locale
                            )}
                        </p>
                        {item.status === "approved" && item.appliedValue ? (
                            <p className="nl-metadata nl-muted">
                                {t("contribution.section.appliedEdited", {
                                    value: formatProposalValue(
                                        item.field,
                                        item.appliedValue,
                                        locale
                                    ),
                                })}
                            </p>
                        ) : null}
                        {item.status === "rejected" &&
                        (item.rejectReasonCode || item.rejectReason) ? (
                            <p className="nl-metadata nl-profile-contribution__reason">
                                {t("contribution.rejectReason", {
                                    reason: [
                                        item.rejectReasonCode
                                            ? t(
                                                  `contribution.rejectReason.${item.rejectReasonCode}` as MessageKey
                                              )
                                            : null,
                                        item.rejectReason,
                                    ]
                                        .filter(Boolean)
                                        .join(" · "),
                                })}
                            </p>
                        ) : null}
                    </li>
                );
            })}
        </ul>
    );
}

/** 불러오는 동안 — 제안 줄과 같은 틀(제목 · 값), 글자 자리만 스켈레톤 */
function ProposalListSkeleton({ count }: { count: number }) {
    return (
        <ul className="nl-profile-contribution__list" aria-busy="true">
            {Array.from({ length: count }, (_, index) => (
                <li key={index} className="nl-profile-contribution__item">
                    <div className="nl-profile-contribution__item-head">
                        <SkeletonText className="nl-entity-title" width="l" />
                    </div>
                    <SkeletonText className="nl-metadata" width="s" />
                </li>
            ))}
        </ul>
    );
}

/**
 * 내 제안 상태별 수(2026-10-01 B2, 본인만) — 종류별 대신 검토 중 · 반영됨 · 반려를 센다.
 * 거절을 한 덩어리로 뭉개지 않는 MusicBrainz 편집 목록과 같은 셈법. 종류별 수는 등급 줄 옆 글줄이 말한다
 */
function MyProposalCounts() {
    const t = useTranslations();
    const locale = useLocale();
    const counts = useQuery({
        queryKey: contributionKeys.mineCounts(),
        queryFn: () => countMyChartFieldProposals(),
        staleTime: 60_000,
        retry: false,
    });
    // 처음 받는 동안에는 라벨은 실제 글자 · 값 자리만 스켈레톤(가이드 「로딩」)
    return (
        <StatStrip
            items={CHART_FIELD_PROPOSAL_STATUSES.map((status) => ({
                key: status,
                label: t(`contribution.status.${status}`),
                value: counts.isPending ? (
                    <SkeletonText className="nl-component-title" sample="00" />
                ) : (
                    (counts.data?.[status] ?? 0).toLocaleString(locale)
                ),
            }))}
        />
    );
}

function useRecentProposals() {
    return useQuery({
        queryKey: contributionKeys.mineRecent(),
        queryFn: () => loadMine(RECENT_COUNT + 1),
        staleTime: 60_000,
        retry: false,
    });
}

/** 구역 제목 줄 오른쪽 「모두 보기 ›」(다른 구역과 같은 링크 모양) — 누르면 창에 최근 100건 */
function AllProposalsLink() {
    const t = useTranslations();
    const [open, setOpen] = useState(false);
    const recent = useRecentProposals();
    const all = useQuery({
        queryKey: contributionKeys.mineAll(),
        queryFn: () => loadMine(ALL_COUNT),
        enabled: open,
        staleTime: 60_000,
        retry: false,
    });
    if ((recent.data?.length ?? 0) <= RECENT_COUNT) return null;
    return (
        <ModalDialog
            open={open}
            onOpenChange={setOpen}
            size="large"
            title={t("contribution.section.allTitle")}
            trigger={
                <button type="button" className="nl-heading-link nl-control">
                    {t("achievement.all")}
                    <ChevronRight aria-hidden />
                </button>
            }
        >
            {all.isPending ? (
                <ProposalListSkeleton count={6} />
            ) : all.isError ? (
                <StatusMessage
                    tone="quiet"
                    severity="danger"
                    role="alert"
                    title={t("contribution.section.loadError")}
                    action={
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void all.refetch()}
                        >
                            {t("common.retry")}
                        </Button>
                    }
                />
            ) : (
                <ProposalList items={all.data ?? []} />
            )}
        </ModalDialog>
    );
}

/** 내 제안(본인만) — 최근 3건. 전체는 구역 제목 줄 오른쪽 「모두 보기 ›」 */
function MyProposals() {
    const t = useTranslations();
    const recent = useRecentProposals();
    const items = recent.data ?? [];
    return (
        // 「내 제안 · 나에게만 보입니다」 머리 줄은 두지 않는다(2026-09-26, 사용자 — 목록만으로 충분)
        <div className="nl-profile-contribution__mine">
            {recent.isPending ? (
                <ProposalListSkeleton count={RECENT_COUNT} />
            ) : recent.isError ? (
                // 구역 불러오기 실패 = quiet + 「다시 시도」(가이드 상태 메시지, 2026-10-01 규칙 맞춤)
                <StatusMessage
                    tone="quiet"
                    severity="danger"
                    role="alert"
                    title={t("contribution.section.loadError")}
                    action={
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void recent.refetch()}
                        >
                            {t("common.retry")}
                        </Button>
                    }
                />
            ) : items.length ? (
                <ProposalList items={items.slice(0, RECENT_COUNT)} />
            ) : (
                <p className="nl-body-secondary nl-muted">
                    {t("contribution.section.mineEmpty")}
                </p>
            )}
        </div>
    );
}

/**
 * 새 결과 점(2026-10-01 A2) — 아직 보지 않은 처리 결과가 있으면 구역 제목 뒤에 점 8.
 * 피드백 새 답변과 같은 부품 · 같은 문법이고, 구역을 열어 본 순간 본 것으로 표시한다
 */
function UnseenResultDot() {
    const t = useTranslations();
    const unseen = useQuery({
        queryKey: contributionKeys.mineUnseen(),
        queryFn: () => countUnseenContributionResults(),
        staleTime: Infinity,
        retry: false,
    }).data;
    useEffect(() => {
        if (unseen) void markContributionResultsSeen();
    }, [unseen]);
    if (!unseen) return null;
    return (
        <span
            className="nl-unread-dot"
            role="img"
            aria-label={t("contribution.section.newResult")}
        />
    );
}

/**
 * 등급이 무엇으로 쌓였는지(2026-10-01 F2) — 반영된 종류만 「곡 정보 5 · 채보 1」 로.
 * 숫자 등급만 두면 Lv.N 이 무엇을 뜻하는지 알 수 없다(지도 · 카탈로그 계열은 모두 등급 옆에 뜻을 적는다)
 */
function LevelMadeOf({ totals }: { totals: ContributionTotals | undefined }) {
    const t = useTranslations();
    const locale = useLocale();
    const parts = CONTRIBUTION_KINDS.filter(
        (kind) => (totals?.[kind] ?? 0) > 0
    ).map(
        (kind) =>
            `${t(`contribution.section.kind.${kind}`)} ${(totals?.[kind] ?? 0).toLocaleString(locale)}`
    );
    if (!parts.length) return null;
    return <p className="nl-metadata nl-muted">{parts.join(" · ")}</p>;
}

/**
 * 프로필 「기여」 구역(2026-09-24 P1) — 넓은 화면은 오른쪽 열(기록 개요 · 최근 플레이 아래), 폰은 맨 아래.
 * 모두에게: 등급 · 점수 · 다음 등급까지 · 종류별 반영 수. 본인에게만: 내 제안(반려 사유 포함).
 * 남의 프로필에서 기여가 없으면 구역을 두지 않는다.
 */
export default function ProfileContribution({
    totals,
    isOwner,
}: {
    totals: ContributionTotals | undefined;
    isOwner: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const value = contributionLevel(totals?.points ?? 0);
    if (!value.level && !isOwner) return null;
    const progress = contributionProgress(value);
    return (
        <section
            id="profile-contribution"
            className="nl-profile-section nl-profile-contribution"
            aria-labelledby="profile-contribution-title"
        >
            <div className="nl-profile-section__header" data-linked>
                <div className="nl-heading-row">
                    <h2
                        id="profile-contribution-title"
                        className="nl-section-title"
                    >
                        {t("contribution.section.title")}
                        {isOwner ? <UnseenResultDot /> : null}
                    </h2>
                    {isOwner ? <AllProposalsLink /> : null}
                </div>
            </div>
            <div className="nl-stack nl-stack--12">
                {value.level ? (
                    <>
                        <div className="nl-profile-contribution__level">
                            <span className="nl-tag">
                                <span className="nl-contribution-label__prefix">
                                    {t("contribution.label.prefix")}
                                </span>
                                Lv.{value.level}
                            </span>
                            <span className="nl-metadata nl-muted">
                                {t("contribution.label.points", {
                                    points: value.points.toLocaleString(locale),
                                })}{" "}
                                ·{" "}
                                {value.next === null
                                    ? t("contribution.section.max")
                                    : t("contribution.section.progress", {
                                          next: value.level + 1,
                                          remaining: (
                                              value.next - value.points
                                          ).toLocaleString(locale),
                                      })}
                            </span>
                        </div>
                        <div
                            className="nl-bar-list__track"
                            role="progressbar"
                            aria-label={t("contribution.section.progressAria")}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(progress * 100)}
                        >
                            <span
                                className="nl-bar-list__fill"
                                style={{ width: `${progress * 100}%` }}
                            />
                        </div>
                        <LevelMadeOf totals={totals} />
                        {isOwner ? (
                            <MyProposalCounts />
                        ) : (
                            <StatStrip
                                items={CONTRIBUTION_KINDS.map((kind) => ({
                                    key: kind,
                                    label: t(
                                        `contribution.section.kind.${kind}`
                                    ),
                                    value: (totals?.[kind] ?? 0).toLocaleString(
                                        locale
                                    ),
                                }))}
                            />
                        )}
                    </>
                ) : (
                    <p className="nl-body-secondary">
                        {t("contribution.section.none")}
                    </p>
                )}
            </div>
            {isOwner ? <MyProposals /> : null}
        </section>
    );
}
