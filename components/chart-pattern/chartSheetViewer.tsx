"use client";

import {
    Activity,
    Calendar,
    CalendarCheck,
    Info,
    Link2,
    List,
    Lock,
    Music2,
    Pencil,
    Share2,
    Timer,
    UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import PageContainer from "@/components/layout/page-container";
import MusicJacket from "@/components/music/music-jacket";
import ActionMenu from "@/components/ui/action-menu";
import Avatar from "@/components/ui/avatar";
import BackLink from "@/components/ui/back-link";
import { foundationButtonClass } from "@/components/ui/button";
import IconRow, { IconRows } from "@/components/ui/icon-row";
import ModalDialog from "@/components/ui/modal-dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import ChartComments, {
    ChartCommentBubble,
    chartCommentsOptions,
    useChartCommentDraft,
} from "@/features/contributions/components/chart-comments";
import ChartDraftEntry, {
    ChartDraftNarrowDialog,
    useChartDraftText,
} from "@/features/contributions/components/chart-draft-entry";
import ContributionLabel from "@/features/contributions/components/contribution-label";
import type { NameLabel } from "@/features/contributions/contribution-level";
import { formatProfileDate } from "@/features/profile/profile-utils";
import type { ChartCommentItem } from "@/features/contributions/server/chart-comment-service";
import { useViewerDefaults } from "@/components/chart-pattern/useViewerDefaults";
import { getChartPlaybackDurationMs } from "@/lib/chart-pattern/playback";
import { type ChartDocument } from "@/lib/chart-pattern/schema";
import type { UnlockStep } from "@/lib/music/unlock-condition";
import {
    formatBpm,
    formatEditorTime,
    getMeasureMarkers,
    getMeasurePanels,
    tickToMilliseconds,
} from "@/lib/chart-pattern/timing";

import ChartSheetStrip from "./chartSheetStrip";
import FallingChartViewer from "./fallingChartViewer";
import { createPlaybackClock, timeParam } from "./playbackClock";

interface ChartSheetViewerProps {
    title: string;
    localizedTitle?: string | null;
    artist: string | null;
    difficulty: string;
    level: number;
    revision: number | null;
    document: ChartDocument;
    /** 머리 그림 띠와 정보 창 머리에 쓰는 자켓입니다. */
    jacket?: { index: string; background: string | null };
    /** 정보 창 수록일 줄에 보이는 값입니다(YYYY-MM-DD) */
    releasedAt?: string | null;
    /** 정보 창 해금 조건 줄에 보이는, 이 난이도 몫의 단계입니다(이름은 번역을 마친 것) */
    unlockSteps?: UnlockStep[];
    /** 관리자 미리보기에서만 편집기로 돌아가는 링크로 씁니다. 공개 쪽 머리에는 돌아가기를 두지 않습니다. */
    backHref?: string;
    preview?: boolean;
    /** 출처 표기는 공개 채보에만 씁니다. extracted는 영상 추출 버전에서 나온 채보를 뜻합니다. */
    source?: ChartSource;
    /** 유저 기여 정보는 공개 채보에만 씁니다. 고치기 링크와 채보 의견 구역에 쓰입니다. */
    contribution?: ChartViewerContribution;
}

interface ChartSource {
    /** 작성자입니다. 유저 기여 채보면 실제 작성자와 기여 라벨이고, 아니면 공개한 운영자입니다. */
    author: {
        id: number | null;
        name: string;
        /** 프로필 이미지입니다(이름 옆에 동그랗게 놓습니다) */
        avatar: string | null;
        label: NameLabel | null;
    } | null;
    /** 작성자와 공개한 사람이 다를 때(유저 기여 채보)만 쓰며, 출처 창에 따로 적습니다. */
    publisher: { name: string } | null;
    publishedAt: string | null;
    extracted: boolean;
}

interface ChartViewerContribution {
    chartId: number;
    signedIn: boolean;
    canModerate: boolean;
    draftHref: string;
    loginHref: string;
    returnTo: string;
    initialComments: ChartCommentItem[];
    /** 주소 `?t=`에서 읽은 값으로, 처음 열 때 그 시각으로 갑니다. */
    initialTimeMs: number | null;
}

const VID2BMAP_PAPER_URL =
    "https://www.dbpia.co.kr/journal/articleDetail?nodeId=NODE11705207";
const VID2BMAP_GITHUB_URL = "https://github.com/Neutrinoant/vid2bmap";

/** 폰과 태블릿의 곡 머리 동작입니다. 정보, 고치기, 공유를 점 세 개 메뉴 하나로 묶었고 프로필 머리와 같은 공용 메뉴를 씁니다. */
function ChartCompactMenu({
    contribution,
    preview,
    onInfo,
    onShare,
}: {
    contribution: ChartViewerContribution | undefined;
    preview: boolean | undefined;
    onInfo: () => void;
    onShare: () => void;
}) {
    const t = useTranslations();
    const router = useRouter();
    const [narrow, setNarrow] = useState(false);
    const { text: editText } = useChartDraftText(
        contribution?.chartId ?? 0,
        contribution?.signedIn ?? false,
        t("contribution.entry.edit")
    );
    const items = [
        { label: t("chart.infoShort"), onSelect: onInfo },
        contribution
            ? {
                  label: editText,
                  onSelect: () =>
                      contribution.signedIn
                          ? setNarrow(true)
                          : router.push(contribution.loginHref),
              }
            : null,
        preview ? null : { label: t("chart.share"), onSelect: onShare },
    ].filter((item) => item !== null);
    return (
        <>
            <ActionMenu label={t("profile.more")} items={items} />
            {contribution ? (
                <ChartDraftNarrowDialog
                    open={narrow}
                    onOpenChange={setNarrow}
                    href={contribution.draftHref}
                />
            ) : null}
        </>
    );
}

function chartContentEnd(document: ChartDocument) {
    return document.notes.reduce((maximum, note) => {
        const time = tickToMilliseconds(
            note.tick + note.durationTicks,
            document.timingPoints,
            document.ticksPerQuarter
        );
        return Math.max(maximum, time);
    }, 0);
}

export default function ChartSheetViewer({
    title,
    localizedTitle,
    artist,
    difficulty,
    level,
    revision,
    document,
    jacket,
    releasedAt = null,
    unlockSteps = [],
    backHref,
    preview = false,
    source,
    contribution,
}: ChartSheetViewerProps) {
    const locale = useLocale();
    const t = useTranslations();
    const numberLocale =
        locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "ko-KR";
    // 화면 설정의 채보 뷰어 기본값이 보기 방식을 정하되, 이 방문에서 바꾸기 전에는 기본값을 씁니다.
    const [viewerDefaults] = useViewerDefaults();
    const [viewChoice, setViewMode] = useState<"falling" | "sheet" | null>(
        null
    );
    const viewMode = viewChoice ?? viewerDefaults.view;
    // 전체화면이던 채로 보기를 바꾸면 새 뷰어가 이어서 전체화면에 들어갑니다(뷰어마다 전체화면 요소가 달라 전환 때 사라지기 때문입니다)
    const [fullscreenOn, setFullscreenOn] = useState(false);
    const resumeFullscreen = { start: fullscreenOn, onChange: setFullscreenOn };
    // 정보 창은 넓은 폭 버튼과 좁은 폭 더보기가 같이 엽니다.
    const [infoOpen, setInfoOpen] = useState(false);
    // 의견 쓰기 상자를 열 때 재생을 멈추는 신호입니다.
    const [pauseRequest, setPauseRequest] = useState(0);
    const stageRef = useRef<HTMLDivElement | null>(null);
    const [clock] = useState(() =>
        createPlaybackClock(contribution?.initialTimeMs ?? 0)
    );
    const [seekRequest, setSeekRequest] = useState(() =>
        contribution?.initialTimeMs == null
            ? null
            : { timeMs: contribution.initialTimeMs, key: 0 }
    );
    const comments = useQuery({
        ...chartCommentsOptions(
            contribution?.chartId ?? 0,
            contribution?.initialComments ?? []
        ),
        enabled: Boolean(contribution),
    }).data;
    // 쓰기 칸 상태는 무대 아래(1056 이상)와 의견 구역(1055 이하) 두 자리가 나눠 씁니다.
    const commentDraft = useChartCommentDraft(contribution?.chartId ?? 0);
    const markers = useMemo(
        () => comments.map((comment) => comment.timeMs),
        [comments]
    );
    const playbackDurationMs = useMemo(
        () => getChartPlaybackDurationMs(document),
        [document]
    );
    const contentEndMs = useMemo(() => chartContentEnd(document), [document]);
    const panels = useMemo(
        () =>
            getMeasurePanels(
                document.timingPoints,
                document.ticksPerQuarter,
                contentEndMs,
                4,
                { completeLastPanel: true }
            ),
        [contentEndMs, document.ticksPerQuarter, document.timingPoints]
    );
    const measureMarkers = useMemo(
        () =>
            getMeasureMarkers(
                document.timingPoints,
                document.ticksPerQuarter,
                panels.at(-1)?.endMs ?? contentEndMs
            ),
        [contentEndMs, document.ticksPerQuarter, document.timingPoints, panels]
    );

    const difficultyClass = `nl-level--${difficulty.toLowerCase()}`;
    // 의견 시각을 누르거나 주소 `?t=`로 들어오면 낙하형이 그 시각에 서고 캔버스가 보이게 올립니다. 주소는 공유용으로 바꿔 둡니다.
    const seekTo = (timeMs: number) => {
        setViewMode("falling");
        setSeekRequest({ timeMs, key: Date.now() });
        clock.set(timeMs);
        const url = new URL(window.location.href);
        url.searchParams.set("t", timeParam(timeMs));
        window.history.replaceState(
            window.history.state,
            "",
            `${url.pathname}${url.search}`
        );
        stageRef.current?.scrollIntoView({ block: "start" });
    };
    // 무대 아래 동작 버튼(유튜브 채널 줄의 버튼 자리)은 고치기, 출처(영상 추출만), 공유입니다.
    const actionClass = foundationButtonClass({ variant: "secondary" });
    async function copyLink() {
        const url = new URL(window.location.href);
        url.searchParams.delete("t");
        try {
            await navigator.clipboard.writeText(url.href);
            toast.success(t("tiers.linkCopied"));
        } catch {
            toast.error(t("tiers.linkCopyFailed"));
        }
    }
    // 넓은 화면은 기본 크기 보조 버튼에 아이콘과 글자를 쓰고, 폰은 글자 없는 아이콘 버튼을 씁니다(유튜브 폰 동작 줄. 이름은 스크린리더와 툴팁이 말합니다)
    function renderActions(compact: boolean) {
        // 정보는 가운데 창(노트 배치, 링크, 채보 정보)으로 엽니다. 폰과 태블릿 머리는 더 보기 메뉴 항목이 같은 창을 엽니다.
        const infoButton = (
            <button
                type="button"
                className={actionClass}
                onClick={() => setInfoOpen(true)}
            >
                <Info className="nl-icon" aria-hidden />
                {t("chart.infoShort")}
            </button>
        );
        if (compact)
            return (
                <div className="nl-chart-viewer__actions">
                    <ChartCompactMenu
                        contribution={contribution}
                        preview={preview}
                        onInfo={() => setInfoOpen(true)}
                        onShare={() => void copyLink()}
                    />
                </div>
            );
        return (
            <div className="nl-chart-viewer__actions">
                {contribution ? (
                    <ChartDraftEntry
                        chartId={contribution.chartId}
                        draftHref={contribution.draftHref}
                        loginHref={contribution.loginHref}
                        signedIn={contribution.signedIn}
                        label={t("contribution.entry.edit")}
                        className={actionClass}
                        icon={<Pencil className="nl-icon" aria-hidden />}
                    />
                ) : null}
                {infoButton}
                {preview ? null : (
                    <button
                        type="button"
                        className={actionClass}
                        onClick={() => void copyLink()}
                    >
                        <Share2 className="nl-icon" aria-hidden />
                        {t("chart.share")}
                    </button>
                )}
            </div>
        );
    }
    // 작성자는 넓은 폭에서 오른쪽 맞춤 글(위 채보 흐림, 아래 이름과 기여 라벨) 오른쪽에 아바타 56 을 둡니다(Quaver의 Created by 줄). 좁은 폭에서는 아바타 32, 이름, 라벨을 한 줄에 놓습니다.
    function renderAuthor(wide: boolean) {
        if (!source?.author) return null;
        const label = <ContributionLabel label={source.author.label} />;
        if (!wide)
            return (
                <p className="nl-chart-viewer__byline nl-body-secondary">
                    <Avatar
                        src={source.author.avatar}
                        size="compact"
                        fallbackName={source.author.name}
                    />
                    {source.author.name}
                    {label}
                </p>
            );
        return (
            <div className="nl-chart-viewer__author">
                <div className="nl-chart-viewer__author-text">
                    <span className="nl-metadata nl-muted">
                        {t("chart.source.chart")}
                    </span>
                    <span className="nl-chart-viewer__author-name">
                        <strong className="nl-entity-title">
                            {source.author.name}
                        </strong>
                        {label}
                    </span>
                </div>
                <Avatar
                    src={source.author.avatar}
                    fallbackName={source.author.name}
                    className="nl-chart-viewer__author-avatar"
                />
            </div>
        );
    }

    // 정보 창은 머리(자켓 48, 제목, 흐린 채보 정보), 노트 배치(영상 추출만), 링크, 채보 정보(아이콘 사실 줄)로 이루어집니다.
    const bpms = document.timingPoints.map((point) => point.bpm);
    const bpmText =
        Math.min(...bpms) === Math.max(...bpms)
            ? `BPM ${formatBpm(bpms[0])}`
            : `BPM ${formatBpm(Math.min(...bpms))}–${formatBpm(Math.max(...bpms))}`;
    const tempoChanges = Math.max(0, document.timingPoints.length - 1);
    const noteTypeCount = (type: string) =>
        document.notes.filter((note) => note.type === type).length;
    const infoDialog = (
        <ModalDialog
            open={infoOpen}
            onOpenChange={setInfoOpen}
            size="large"
            title={
                <span className="nl-chart-info__title">
                    {jacket ? (
                        <MusicJacket
                            index={jacket.index}
                            background={jacket.background}
                            title={title}
                            appearance="foundation"
                            className="nl-chart-info__jacket"
                        />
                    ) : null}
                    <span className="nl-chart-info__heading">
                        <span className="nl-entity-title">{title}</span>
                        <span className="nl-control nl-muted">
                            {t("chart.info")}
                        </span>
                    </span>
                </span>
            }
        >
            <div className="nl-chart-info nl-stack nl-stack--24">
                {source?.extracted ? (
                    <section className="nl-stack nl-stack--8">
                        <h3 className="nl-component-title">
                            {t("chart.source.notes")}
                        </h3>
                        <p className="nl-body-secondary">
                            {t("chart.source.notesBody")}
                        </p>
                        <p className="nl-control">{t("chart.source.tool")}</p>
                    </section>
                ) : null}
                {source?.extracted ? (
                    <section className="nl-stack nl-stack--8">
                        <h3 className="nl-component-title">
                            {t("chart.link")}
                        </h3>
                        <IconRows>
                            <IconRow icon={Link2} detail={VID2BMAP_PAPER_URL}>
                                <a
                                    href={VID2BMAP_PAPER_URL}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="nl-link nl-text-link--underlined"
                                >
                                    {t("chart.source.paper")}
                                </a>
                            </IconRow>
                            <IconRow icon={Link2} detail={VID2BMAP_GITHUB_URL}>
                                <a
                                    href={VID2BMAP_GITHUB_URL}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="nl-link nl-text-link--underlined"
                                >
                                    GitHub
                                </a>
                            </IconRow>
                        </IconRows>
                    </section>
                ) : null}
                <section className="nl-stack nl-stack--8">
                    <h3 className="nl-component-title">{t("chart.info")}</h3>
                    <IconRows>
                        <IconRow icon={Activity}>
                            {bpmText} · {t("music.info.tempoChanges")}{" "}
                            {t("music.info.tempoChangesCount", {
                                count: tempoChanges,
                            })}
                        </IconRow>
                        <IconRow icon={Music2}>
                            {t("chart.noteCount", {
                                count: document.notes.length.toLocaleString(
                                    numberLocale
                                ),
                            })}
                        </IconRow>
                        <IconRow icon={Timer}>
                            {formatEditorTime(playbackDurationMs)}
                        </IconRow>
                        <IconRow icon={List}>
                            {(["tenuto", "glissando", "trill"] as const)
                                .map(
                                    (type) =>
                                        `${t(`music.filter.${type}`)} ${noteTypeCount(type).toLocaleString(numberLocale)}`
                                )
                                .join(" · ")}
                        </IconRow>
                        {releasedAt ? (
                            <IconRow icon={Calendar}>
                                {t("chart.releasedOn", {
                                    date:
                                        locale === "ko"
                                            ? formatProfileDate(
                                                  releasedAt,
                                                  "ko",
                                                  "",
                                                  "UTC"
                                              )
                                            : releasedAt,
                                })}
                            </IconRow>
                        ) : null}
                        {unlockSteps.length ? (
                            <IconRow icon={Lock}>
                                {t("music.info.unlock")}{" "}
                                {unlockSteps
                                    .map((step) =>
                                        step.requires
                                            ? t("music.info.unlockRequires", {
                                                  title: step.requires.title,
                                                  difficulty:
                                                      step.requires.difficulty,
                                              })
                                            : step.name
                                    )
                                    .join(" · ")}
                            </IconRow>
                        ) : null}
                        {revision !== null && source?.publishedAt ? (
                            <IconRow icon={CalendarCheck}>
                                {t(
                                    source.publisher
                                        ? "chart.source.publishedBy"
                                        : "chart.source.published",
                                    {
                                        revision,
                                        name: source.publisher?.name ?? "",
                                        date:
                                            locale === "ko"
                                                ? formatProfileDate(
                                                      source.publishedAt,
                                                      "ko",
                                                      "",
                                                      "Asia/Seoul"
                                                  )
                                                : new Intl.DateTimeFormat(
                                                      numberLocale,
                                                      { dateStyle: "medium" }
                                                  ).format(
                                                      new Date(
                                                          source.publishedAt
                                                      )
                                                  ),
                                    }
                                )}
                            </IconRow>
                        ) : null}
                        {source?.author ? (
                            <IconRow icon={UserRound}>
                                {renderAuthor(false)}
                            </IconRow>
                        ) : null}
                    </IconRows>
                </section>
            </div>
        </ModalDialog>
    );

    // 낙하형은 보기 전환과 의견 말풍선을 무대 안 오른쪽 위에 두고(전환 아래 8 에 말풍선, 오른쪽 끝 맞춤), 전체 악보는 도구 줄 오른쪽에 둡니다(말풍선, 전환, 전체화면 순서)
    const viewSwitch = (
        <SegmentedControl
            label={t("chart.viewMode")}
            value={viewMode}
            onValueChange={setViewMode}
            options={[
                { value: "falling", label: t("chart.falling") },
                { value: "sheet", label: t("chart.sheet") },
            ]}
        />
    );
    const bubbleAt = (placement: "stage" | "sheet") =>
        contribution ? (
            <ChartCommentBubble
                signedIn={contribution.signedIn}
                returnTo={contribution.returnTo}
                draft={commentDraft}
                clock={clock}
                placement={placement}
                onOpen={() => setPauseRequest((value) => value + 1)}
            />
        ) : null;

    return (
        <PageContainer
            className="noslog-ui nl-chart-viewer nl-stack nl-stack--24"
            data-comment-entry={contribution ? "" : undefined}
        >
            {preview && backHref ? (
                <BackLink href={backHref}>{t("chart.back")}</BackLink>
            ) : null}
            {/* 넓은 화면(1056 이상) 머리는 Quaver를 따릅니다. 자켓 그림 띠는 220 이고 자켓 200 이 띠에 110 걸치며, 자켓 오른쪽에 제목 묶음, 띠 오른쪽 아래에 버튼, 띠 아래 오른쪽에 작성자를 둡니다. */}
            <header className="nl-chart-viewer__head nl-chart-viewer__head--wide">
                <div className="nl-chart-viewer__band">
                    {jacket ? (
                        <span
                            className="nl-chart-viewer__band-image"
                            aria-hidden
                        >
                            <MusicJacket
                                index={jacket.index}
                                background={jacket.background}
                                title={title}
                                appearance="foundation"
                            />
                        </span>
                    ) : null}
                    <div className="nl-chart-viewer__band-actions">
                        {renderActions(false)}
                    </div>
                </div>
                <div className="nl-chart-viewer__headline">
                    {jacket ? (
                        <MusicJacket
                            index={jacket.index}
                            background={jacket.background}
                            title={title}
                            appearance="foundation"
                            className="nl-chart-viewer__jacket"
                        />
                    ) : null}
                    <div className="nl-chart-viewer__titles">
                        <div className="nl-chart-viewer__title-row">
                            <h1 className="nl-page-title">{title}</h1>
                            <span className={`nl-control ${difficultyClass}`}>
                                {difficulty} · Lv {level}
                            </span>
                            {preview ? (
                                <span className="nl-metadata nl-muted">
                                    {t("chart.preview")}
                                </span>
                            ) : null}
                        </div>
                        {localizedTitle ? (
                            <p className="nl-body-secondary nl-muted">
                                {localizedTitle}
                            </p>
                        ) : null}
                        <p className="nl-body-secondary">
                            {artist ?? t("chart.unknownArtist")}
                        </p>
                    </div>
                    {renderAuthor(true)}
                </div>
            </header>
            {/* 폰과 태블릿 머리는 유튜브 폰 시청 화면을 따르며 뷰어 위에 놓입니다(PC와 같은 순서). 자켓 80 과 제목 한 줄(오른쪽 끝 정보, 고치기, 공유 아이콘), 난이도, 곡 이름, 아티스트, 작성자 순입니다. */}
            <header className="nl-chart-viewer__head nl-chart-viewer__head--compact">
                <div className="nl-chart-viewer__compact-main">
                    {jacket ? (
                        <MusicJacket
                            index={jacket.index}
                            background={jacket.background}
                            title={title}
                            appearance="foundation"
                            className="nl-chart-viewer__compact-jacket"
                        />
                    ) : null}
                    <div className="nl-chart-viewer__titles">
                        <div className="nl-chart-viewer__compact-title-row">
                            <h1 className="nl-page-title nl-chart-viewer__compact-title">
                                {title}
                            </h1>
                            {renderActions(true)}
                        </div>
                        <p className="nl-chart-viewer__compact-level">
                            <span className={`nl-control ${difficultyClass}`}>
                                {difficulty} · Lv {level}
                            </span>
                            {preview ? (
                                <span className="nl-metadata nl-muted">
                                    {t("chart.preview")}
                                </span>
                            ) : null}
                        </p>
                        {localizedTitle ? (
                            <p className="nl-body-secondary nl-muted">
                                {localizedTitle}
                            </p>
                        ) : null}
                        <p className="nl-body-secondary">
                            {artist ?? t("chart.unknownArtist")}
                        </p>
                    </div>
                </div>
                {source?.author ? (
                    <div className="nl-chart-viewer__byline-row nl-chart-viewer__byline-row--compact">
                        {renderAuthor(false)}
                    </div>
                ) : null}
            </header>
            {/* 무대에서 조작 줄은 무대 아래쪽에 겹치고, 보기 전환은 무대 안 오른쪽 위 16 에, 그 아래 8 에 의견 말풍선이 놓입니다. */}
            <div className="nl-chart-viewer__stage-group">
                <div
                    ref={stageRef}
                    className="nl-chart-viewer__stage"
                    data-view={viewMode}
                >
                    {viewMode === "falling" ? (
                        document.notes.length === 0 ? (
                            <p className="nl-chart-viewer__placeholder nl-body-secondary nl-muted">
                                {t("chart.empty")}
                                <span className="nl-chart-stage__corner">
                                    {viewSwitch}
                                </span>
                            </p>
                        ) : (
                            <FallingChartViewer
                                document={document}
                                seekRequest={seekRequest}
                                markers={contribution ? markers : undefined}
                                onTimeChange={clock.set}
                                pauseRequest={pauseRequest}
                                resumeFullscreen={resumeFullscreen}
                                overlay={
                                    <>
                                        {bubbleAt("stage")}
                                        {viewSwitch}
                                    </>
                                }
                                headStart={bubbleAt("sheet")}
                                headEnd={viewSwitch}
                            />
                        )
                    ) : (
                        <ChartSheetStrip
                            panels={panels}
                            document={document}
                            measureMarkers={measureMarkers}
                            durationMs={playbackDurationMs}
                            resumeFullscreen={resumeFullscreen}
                            onTimeChange={clock.set}
                            toolsStart={bubbleAt("sheet")}
                            toolsEnd={viewSwitch}
                        />
                    )}
                </div>
            </div>
            {infoDialog}
            {contribution ? (
                <ChartComments
                    chartId={contribution.chartId}
                    initialComments={contribution.initialComments}
                    signedIn={contribution.signedIn}
                    canModerate={contribution.canModerate}
                    returnTo={contribution.returnTo}
                    onSeek={seekTo}
                />
            ) : null}
        </PageContainer>
    );
}
