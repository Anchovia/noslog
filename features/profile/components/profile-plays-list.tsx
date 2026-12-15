"use client";

import type { InfiniteData } from "@tanstack/react-query";
import {
    keepPreviousData,
    useInfiniteQuery,
    useQueryClient,
} from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { useRef, useState } from "react";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import Button from "@/components/ui/button";
import IntentLink from "@/components/ui/intent-link";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { LoadingStatus } from "@/components/ui/skeleton";
import { StatusMessage } from "@/components/ui/status-message";
import { profilePlaysOptions } from "@/features/profile/api/profile-plays";
import type {
    PROFILE_ACTIVITY_BATCH_SIZE,
    ProfileListPayload,
    ProfileMetric,
    ProfileMode,
} from "@/features/profile/schemas/public-profile-schema";
import { PROFILE_BATCH_SIZE } from "@/features/profile/schemas/public-profile-schema";
import useDelayedFlag from "@/lib/hooks/use-delayed-flag";

import ProfileOnlyMe from "./profile-only-me";
import ProfilePlayRow, {
    ProfilePlayListHead,
    ProfilePlayListSkeleton,
} from "./profile-play-row";

export default function ProfilePlaysList({
    userId,
    kind,
    mode,
    initialData,
    batch = PROFILE_BATCH_SIZE,
    onlyMe = false,
}: {
    userId: number;
    kind: "best" | "recent";
    mode: ProfileMode;
    initialData: ProfileListPayload | null;
    /** 한 번에 불러오는 수입니다. 개요는 5, 활동 탭은 20 입니다(제목 옆 링크가 없습니다) */
    batch?: typeof PROFILE_BATCH_SIZE | typeof PROFILE_ACTIVITY_BATCH_SIZE;
    /** 공개 설정으로 숨긴 최근 플레이를 본인이 볼 때 제목 아래에 나에게만 보입니다. */
    onlyMe?: boolean;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const client = useQueryClient();
    const region = useRef<HTMLElement>(null);
    const [metric, setMetric] = useState<ProfileMetric>("grade");
    const key = `${kind}:${kind === "recent" ? "basic" : mode}:${metric}`;
    const [previousKey, setPreviousKey] = useState(key);
    const [visit, setVisit] = useState(0);
    if (previousKey !== key) {
        setPreviousKey(key);
        setVisit(visit + 1);
    }
    const options = profilePlaysOptions(
        userId,
        {
            kind,
            mode: kind === "recent" ? "basic" : mode,
            metric,
            limit: batch,
        },
        visit
    );
    const result = useInfiniteQuery({
        ...options,
        initialData:
            !visit && initialData
                ? { pages: [initialData], pageParams: [0] }
                : undefined,
        placeholderData: keepPreviousData,
    });
    const [committed, setCommitted] = useState<InfiniteData<
        ProfileListPayload,
        number
    > | null>(null);
    if (result.data && !result.isPlaceholderData && result.data !== committed)
        setCommitted(result.data);
    const data = result.data ?? committed;
    const first = data?.pages[0];
    const hidden = data?.pages.some((page) => page.status === "hidden");
    const plays = data?.pages.flatMap((page) => page.items) ?? [];
    const busy = result.isFetching;
    // 지표나 모드를 바꾸면 순서와 값의 뜻이 바뀝니다. 이전 목록을 두지 않고 같은 줄 틀의 스켈레톤을 보여 줍니다.
    // 더 보기는 같은 지표에 줄만 이어 붙으므로 해당 없습니다(isPlaceholderData는 키가 바뀔 때만 true 입니다)
    const switching = useDelayedFlag(result.isPlaceholderData && busy);
    if (hidden) return null;
    const title = t(
        kind === "best" ? "profile.bestPlays" : "profile.recentPlays"
    );
    const listKind = kind === "best" ? "all" : "recent";
    const skeletonKind = kind === "best" ? "all" : undefined;
    function collapse() {
        if (!result.data) return;
        client.setQueryData(options.queryKey, {
            pages: [result.data.pages[0]],
            pageParams: [0],
        });
        region.current?.focus({ preventScroll: true });
        region.current?.scrollIntoView({ block: "start" });
    }
    return (
        <section
            ref={region}
            tabIndex={-1}
            className="nl-profile-section nl-profile-plays"
            data-kind={kind}
            aria-labelledby={`profile-${kind}-title`}
        >
            <div
                className="nl-profile-section__header"
                data-linked={batch === PROFILE_BATCH_SIZE || undefined}
            >
                <div className="nl-heading-row">
                    <h2
                        id={`profile-${kind}-title`}
                        className="nl-section-title"
                    >
                        {title}
                    </h2>
                    {batch === PROFILE_BATCH_SIZE && kind === "recent" ? (
                        <IntentLink
                            href={href(`/profile/${userId}/activity`)}
                            className="nl-heading-link nl-control"
                        >
                            {t("achievement.all")}
                            <ChevronRight aria-hidden />
                        </IntentLink>
                    ) : null}
                    {kind === "best" ? (
                        <SegmentedControl
                            label={title}
                            value={
                                result.isError && first
                                    ? first.query.metric
                                    : metric
                            }
                            onValueChange={setMetric}
                            options={[
                                { value: "grade", label: t("profile.grade") },
                                {
                                    value: "rating",
                                    label: t("profile.rating"),
                                },
                            ]}
                        />
                    ) : null}
                </div>
            </div>
            {onlyMe ? <ProfileOnlyMe /> : null}
            <div className="nl-profile-plays__content" aria-busy={busy}>
                {first?.status === "unavailable" ? (
                    <p className="nl-body-secondary nl-muted">
                        {t("rankings.ratingUnavailable")}
                    </p>
                ) : switching ? (
                    // 머리는 그대로 두고 줄만 스켈레톤으로 바꿉니다.
                    <>
                        <LoadingStatus label={t("profile.loading")} />
                        {kind === "best" ? (
                            <ProfilePlayListHead
                                kind="all"
                                metric={first?.query.metric ?? metric}
                            />
                        ) : null}
                        <ProfilePlayListSkeleton kind={skeletonKind} />
                    </>
                ) : plays.length ? (
                    <>
                        <ProfilePlayListHead
                            kind={listKind}
                            metric={first?.query.metric ?? metric}
                        />
                        <ol
                            className="nl-profile-play-list"
                            aria-label={`${kind === "best" ? `${first?.query.mode === "recital" ? "Recital" : "Basic"} · ${t(first?.query.metric === "rating" ? "rankings.metric.rating" : "rankings.metric.grade")} · ` : ""}${title}`}
                        >
                            {plays.map((play) => (
                                <ProfilePlayRow
                                    key={play.id}
                                    play={play}
                                    metric={first?.query.metric ?? metric}
                                />
                            ))}
                        </ol>
                    </>
                ) : busy ? (
                    // 첫 불러오기에서는 글자 대신 같은 줄 틀의 스켈레톤을 보여 줍니다(안내는 화면 읽기에만 둡니다)
                    <>
                        <LoadingStatus label={t("profile.loading")} />
                        {kind === "best" ? (
                            <ProfilePlayListHead kind="all" metric={metric} />
                        ) : null}
                        <ProfilePlayListSkeleton kind={skeletonKind} />
                    </>
                ) : (
                    <p className="nl-body-secondary nl-muted">
                        {t(
                            kind === "recent"
                                ? "profile.recentEmpty"
                                : "profile.bestEmpty"
                        )}
                    </p>
                )}
            </div>
            {result.isError ? (
                <StatusMessage
                    tone="quiet"
                    severity="danger"
                    role="alert"
                    title={t("profile.sectionFailed")}
                    action={
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                                if (result.isFetchNextPageError)
                                    await result.fetchNextPage();
                                else await result.refetch();
                                region.current?.focus({ preventScroll: true });
                            }}
                        >
                            {t("common.retry")}
                        </Button>
                    }
                />
            ) : null}
            {!switching &&
            plays.length > 0 &&
            (result.hasNextPage || plays.length > batch) ? (
                <div className="nl-profile-list-actions">
                    {result.hasNextPage ? (
                        <ActionButton
                            variant="secondary"
                            className="nl-button--more"
                            busy={result.isFetchingNextPage}
                            busyLabel={t("discovery.loading")}
                            onClick={() => void result.fetchNextPage()}
                        >
                            {t("profile.more")}
                        </ActionButton>
                    ) : null}
                    {plays.length > batch ? (
                        <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={collapse}
                        >
                            {t("profile.collapse")}
                        </Button>
                    ) : null}
                </div>
            ) : null}
        </section>
    );
}
