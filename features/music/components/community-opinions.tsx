"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import Disclosure from "@/components/ui/disclosure";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusMessage } from "@/components/ui/status-message";
import { communityOpinionOptions } from "@/features/music/api/community";
import type { OpinionPage } from "@/features/music/schemas/community-schema";

import CommunityOpinionRow, {
    CommunityOpinionRowSkeleton,
} from "./community-opinion-row";

export default function CommunityOpinions({
    chartId,
    initialData,
    accountId,
    returnTo,
    onEdit,
    composer,
    headerAction,
    editor,
    canReply = false,
}: {
    chartId: number;
    initialData: OpinionPage;
    accountId?: number;
    returnTo: string;
    onEdit: () => void;
    /** 구역 제목 아래 새 의견 작성 칸입니다. */
    composer?: ReactNode;
    /** 제목 줄 오른쪽 끝에는 로그아웃이면 로그인하고 의견 남기기 링크가 놓입니다. */
    headerAction?: ReactNode;
    /** 내 의견을 고치는 중이면 그 줄에 넣을 작성 칸입니다. */
    editor?: ReactNode;
    /** 로그인했고 이 채보 기록이 있어 답글을 쓸 수 있는지 나타냅니다. */
    canReply?: boolean;
}) {
    const t = useTranslations();
    const id = useId();
    // 최신순과 좋아요순을 지원합니다(좋아요를 되살리며 정렬도 되살렸습니다). 첫 화면에 받은 목록은 최신순입니다.
    const [sort, setSort] = useState<"newest" | "helpful">("newest");
    const list = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLSpanElement>(null);
    const appendFocus = useRef<number | null>(null);
    const query = useInfiniteQuery({
        ...communityOpinionOptions({ chartId, sort }, accountId),
        initialData:
            sort === "newest"
                ? { pageParams: [0], pages: [initialData] }
                : undefined,
    });
    const items =
        query.data?.pages
            .flatMap((page) => page.items)
            .filter(
                (item, index, all) =>
                    all.findIndex((other) => other.id === item.id) === index
            ) ?? [];
    useEffect(() => {
        if (appendFocus.current === null || items.length <= appendFocus.current)
            return;
        list.current
            ?.querySelectorAll<HTMLElement>("article")
            [appendFocus.current]?.focus();
        appendFocus.current = null;
    }, [items.length]);
    const handleMore = async () => {
        appendFocus.current = items.length;
        const result = await query.fetchNextPage();
        if (result.isError) appendFocus.current = null;
    };
    const total = query.data?.pages[0].total ?? initialData.total;
    return (
        <section
            className="nl-opinions nl-detail-box"
            aria-busy={query.isFetching}
            aria-labelledby={id}
        >
            <Disclosure
                heading="section"
                open
                title={
                    <span className="nl-opinions__title">
                        {t("community.opinionLabel")}
                        <span className="nl-filter-count nl-metadata">
                            {total}
                        </span>
                    </span>
                }
                titleId={id}
                titleRef={heading}
                action={
                    headerAction || total > 1 ? (
                        <>
                            {headerAction}
                            {total > 1 ? (
                                <div className="nl-opinions__sort">
                                    <SegmentedControl
                                        size="sm"
                                        label={t("discovery.sortLabel")}
                                        value={sort}
                                        onValueChange={setSort}
                                        options={[
                                            {
                                                value: "newest",
                                                label: t(
                                                    "community.sort.newest"
                                                ),
                                            },
                                            {
                                                value: "helpful",
                                                label: t(
                                                    "community.sort.likes"
                                                ),
                                            },
                                        ]}
                                    />
                                </div>
                            ) : null}
                        </>
                    ) : undefined
                }
            >
                <div className="nl-opinions__body nl-stack nl-stack--8">
                    {composer}
                    {items.length ? (
                        <div className="nl-opinions__list" ref={list}>
                            {items.map((item) => (
                                <CommunityOpinionRow
                                    key={item.id}
                                    item={item}
                                    chartId={chartId}
                                    accountId={accountId}
                                    returnTo={returnTo}
                                    onEdit={onEdit}
                                    onDeleted={() => heading.current?.focus()}
                                    editor={item.own ? editor : undefined}
                                    canReply={canReply}
                                    translationEnabled={
                                        query.data?.pages[0]
                                            .translationEnabled ??
                                        initialData.translationEnabled
                                    }
                                />
                            ))}
                        </div>
                    ) : null}
                    {query.isPending ? (
                        // 불러오는 동안에는 의견 목록과 같은 줄 틀의 스켈레톤을 보여 줍니다.
                        <div className="nl-opinions__list" aria-hidden="true">
                            {[0, 1].map((index) => (
                                <CommunityOpinionRowSkeleton key={index} />
                            ))}
                        </div>
                    ) : !items.length && !composer && !query.isError ? (
                        // 작성 칸이 없는 로그아웃 화면에서는 구역이 통째로 비므로 한 줄을 남깁니다.
                        <p className="nl-body-secondary nl-muted">
                            {t("community.noOpinions")}
                        </p>
                    ) : null}
                    {query.isError ? (
                        <StatusMessage
                            tone="quiet"
                            severity="danger"
                            role="alert"
                            title={t("community.loadError")}
                            action={
                                <ActionButton
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                        void (query.isFetchNextPageError
                                            ? query.fetchNextPage()
                                            : query.refetch())
                                    }
                                >
                                    {t("common.retry")}
                                </ActionButton>
                            }
                        />
                    ) : null}
                    {query.hasNextPage && !query.isError ? (
                        <ActionButton
                            variant="secondary"
                            className="nl-button--more"
                            busy={query.isFetchingNextPage}
                            busyLabel={t("discovery.loading")}
                            onClick={() => void handleMore()}
                        >
                            {t("community.moreOpinions")}
                        </ActionButton>
                    ) : null}
                </div>
            </Disclosure>
        </section>
    );
}
