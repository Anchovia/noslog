"use client";

/* eslint-disable @next/next/no-img-element -- 미리보기는 브라우저에서 만든 이미지 주소(object URL)를 그대로 보여 주므로 next/image를 쓸 수 없습니다 */

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import Button from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import ModalDialog from "@/components/ui/modal-dialog";
import { LoadingStatus } from "@/components/ui/skeleton";
import { StatusMessage } from "@/components/ui/status-message";
import {
    tierBrowserListOptions,
    tierBrowserRecordsOptions,
} from "@/features/tiers/api/tier-browser";
import { selectTierBrowserBands } from "@/features/tiers/lib/tier-browser-list";
import {
    canvasBlob,
    defaultExportBands,
    drawTierImage,
    TIER_EXPORT_MAX,
} from "@/features/tiers/lib/tier-export-image";
import type {
    TierBrowserOverview,
    TierBrowserQuery,
} from "@/features/tiers/schemas/tier-browser-schema";
import { cn } from "@/lib/cn";
import useImageShare from "@/lib/hooks/use-image-share";
import { formatTierValue } from "@/lib/tiers/tier-scope";

import { sortTierBrowserEntries } from "./tier-browser-bands";
import { tierStripValue } from "./tier-browser-card";

// 창의 표시 선택(곡 이름, 내 달성)은 이 브라우저에 기억합니다(PIU Scores의 Remembered for next time)
const OPTIONS_KEY = "noslog-tier-export";
type ExportOptions = { names: boolean; achievement: boolean };
const DEFAULT_OPTIONS: ExportOptions = { names: false, achievement: true };

function readOptions(): ExportOptions {
    try {
        const saved = JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? "null");
        return {
            names:
                typeof saved?.names === "boolean"
                    ? saved.names
                    : DEFAULT_OPTIONS.names,
            achievement:
                typeof saved?.achievement === "boolean"
                    ? saved.achievement
                    : DEFAULT_OPTIONS.achievement,
        };
    } catch {
        return DEFAULT_OPTIONS;
    }
}

function seoulDate() {
    // en-CA는 YYYY-MM-DD 꼴로 날짜를 만듭니다.
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

type Rendered = { jpeg: Blob; png: () => Promise<Blob | null>; url: string };

function TierExportPreview({
    query,
    overview,
    title,
    conditions,
    formatBands,
}: {
    query: TierBrowserQuery;
    overview: TierBrowserOverview;
    title: string;
    conditions: string[];
    formatBands: (values: number[]) => string;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const client = useQueryClient();
    const host = useRef<HTMLDivElement>(null);
    const pickerId = useId();
    const [options, setOptions] = useState(readOptions);
    const [attempt, setAttempt] = useState(0);
    const [rendered, setRendered] = useState<Rendered | null>(null);
    const [failed, setFailed] = useState(false);
    const [status, setStatus] = useState<
        "idle" | "working" | "copied" | "error"
    >("idle");
    // 복사됨 글자는 2초 뒤 원래 글자로 돌아옵니다.
    useEffect(() => {
        if (status !== "copied") return;
        const timer = window.setTimeout(() => setStatus("idle"), 2000);
        return () => window.clearTimeout(timer);
    }, [status]);
    const signedIn = overview.viewerId !== null;
    const showAchievement = signedIn && options.achievement;
    // 지금 조건(필터, 구간)의 구간 중에서 창에서 이 안의 구간을 골라 이미지에만 씁니다(페이지 필터는 그대로 둡니다).
    const available =
        overview.list?.bands.filter(
            (band) =>
                band.totalCount > 0 &&
                (!query.bands.length || query.bands.includes(band.value))
        ) ?? [];
    const availableTotal = available.reduce(
        (sum, band) => sum + band.totalCount,
        0
    );
    const [picked, setPicked] = useState(() => defaultExportBands(available));
    // 500을 넘으면 처음부터 펼친 채 엽니다. 막힌 자리에서 바로 고를 수 있습니다.
    const [picking, setPicking] = useState(
        () => availableTotal > TIER_EXPORT_MAX
    );
    const bands = available.filter((band) => picked.includes(band.value));
    const total = bands.reduce((sum, band) => sum + band.totalCount, 0);
    const blocked = total > TIER_EXPORT_MAX || total === 0;
    const listBandCount =
        overview.list?.bands.filter((band) => band.totalCount > 0).length ?? 0;
    // 서열표의 모든 구간이 아니면 제목에 구간을 적습니다(페이지 필터 대신 창에서 고른 구간입니다)
    // 곡이 있는 구간끼리 이어져 있으면 12.5 부터 13.5 꼴로 적고(빈 구간은 끊긴 것으로 보지 않습니다) 아니면 페이지 조건 토큰 표기를 씁니다.
    const firstIndex = available.indexOf(bands[0]);
    const contiguous =
        bands.length > 1 &&
        available.indexOf(bands.at(-1)!) - firstIndex + 1 === bands.length;
    const bandLabel =
        bands.length && bands.length < listBandCount
            ? contiguous
                ? `${formatTierValue(bands.at(-1)!.value)}–${formatTierValue(bands[0].value)}`
                : formatBands(bands.map((band) => band.value))
            : null;
    const heading = [
        title,
        ...(bandLabel ? [bandLabel] : []),
        ...conditions,
    ].join(" · ");
    const pickedKey = picked.join(",");
    const date = seoulDate();
    const fileName = `noslog-${[
        query.mode,
        query.goal,
        ...query.difficulties,
        ...query.levels,
        ...(bandLabel ? bands.map((band) => formatTierValue(band.value)) : []),
        date,
    ]
        .join("-")
        .toLowerCase()
        .replaceAll(/[^\p{L}\p{N}.-]/gu, "-")}.jpg`;

    function changeOptions(next: ExportOptions) {
        setOptions(next);
        try {
            localStorage.setItem(OPTIONS_KEY, JSON.stringify(next));
        } catch {
            // 저장하지 못하는 환경이면 이번 창에서만 씁니다.
        }
    }

    useEffect(() => {
        if (blocked || !host.current) return;
        let cancelled = false;
        let objectUrl: string | null = null;
        // 새 조건이나 표시로 다시 그리는 동안 이전 미리보기를 걷습니다(외부 캔버스와 주소 자원을 이 효과가 소유합니다).
        setRendered(null);
        setFailed(false);
        void (async () => {
            try {
                const sort =
                    query.sort === "score" && !signedIn
                        ? "position"
                        : query.sort;
                // 화면이 받아 둔 서열표 전체와 내 기록을 그대로 씁니다(없으면 한 번 받습니다).
                const [list, mine] = await Promise.all([
                    client.fetchQuery(
                        tierBrowserListOptions(
                            query,
                            locale,
                            overview.showLocalizedTitle
                        )
                    ),
                    overview.viewerId === null
                        ? null
                        : client.fetchQuery(
                              tierBrowserRecordsOptions(
                                  query,
                                  overview.viewerId
                              )
                          ),
                ]);
                const content = selectTierBrowserBands(
                    list.bands,
                    mine?.records ?? null,
                    query.q
                );
                const exportBands = bands.map((band) => ({
                    value: band.value,
                    entries: sortTierBrowserEntries(
                        content.get(band.id)?.entries ?? [],
                        sort
                    ),
                }));
                const canvas = await drawTierImage({
                    host: host.current!,
                    title: heading,
                    subtitle: showAchievement
                        ? t("tiers.achieved", {
                              count: overview
                                  .list!.bands.filter((band) =>
                                      bands.includes(band)
                                  )
                                  .reduce(
                                      (sum, band) =>
                                          sum + (band.achievedCount ?? 0),
                                      0
                                  ),
                              total,
                          })
                        : null,
                    date,
                    url: window.location.href,
                    bands: exportBands,
                    goal: query.goal,
                    stripValue: (entry) => tierStripValue(entry.record, locale),
                    achievedLabel: (count, all) =>
                        t("tiers.achieved", { count, total: all }),
                    showNames: options.names,
                    showAchievement,
                });
                const jpeg = await canvasBlob(canvas, "image/jpeg");
                if (!jpeg) throw new Error("jpeg");
                if (cancelled) return;
                objectUrl = URL.createObjectURL(jpeg);
                setRendered({
                    jpeg,
                    url: objectUrl,
                    png: () => canvasBlob(canvas, "image/png"),
                });
            } catch {
                if (!cancelled) setFailed(true);
            }
        })();
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
        // bands와 heading은 query와 overview에서 나옵니다
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query, overview, options, attempt, locale, blocked, pickedKey]);

    const file = rendered
        ? new File([rendered.jpeg], fileName, { type: "image/jpeg" })
        : null;
    const payload = file
        ? {
              files: [file],
              title: t("tiers.export.shareTitle", { list: title }),
              text: t("tiers.export.shareText", { list: heading }),
              url: window.location.href,
          }
        : null;
    const { canCopy, canShare, ...imageShare } = useImageShare(payload);
    const preparing = !blocked && !failed && !rendered;
    const disabled = blocked || !rendered || status === "working";

    function download() {
        if (!rendered) return;
        imageShare.download(rendered.url, fileName);
    }
    async function copy() {
        if (!rendered || !canCopy) return;
        setStatus("working");
        // 클립보드는 PNG만 받는 브라우저가 많아 복사만 PNG로 만듭니다.
        setStatus(await imageShare.copy(rendered.png));
    }
    async function share() {
        const next = await imageShare.share(() => setStatus("working"));
        if (next) setStatus(next);
    }

    return (
        <div className="nl-image-share__body" ref={host}>
            {/* 담기는 것은 지금 서열표와 필터 조건에 창에서 고른 구간을 더한 범위입니다. 오른쪽 구간 고르기로 목록을 펼칩니다. */}
            <div className="nl-tier-export__scope">
                <p className="nl-control nl-muted">
                    {t("tiers.export.scope", {
                        list: heading,
                        bands: bands.length,
                        count: total.toLocaleString(locale),
                    })}
                </p>
                {available.length > 1 ? (
                    <button
                        type="button"
                        className="nl-link nl-text-link--underlined nl-control"
                        aria-expanded={picking}
                        aria-controls={pickerId}
                        onClick={() => setPicking(!picking)}
                    >
                        {t(
                            picking
                                ? "tiers.export.pickDone"
                                : "tiers.export.pickBands"
                        )}
                    </button>
                ) : null}
            </div>
            {picking ? (
                <div className="nl-tier-export__picker" id={pickerId}>
                    <div
                        className="nl-tier-band-options"
                        role="group"
                        aria-label={t("tiers.bands")}
                    >
                        {available.map((band) => (
                            <Checkbox
                                key={band.id}
                                className="nl-tier-band-option nl-focus-inset"
                                checked={picked.includes(band.value)}
                                onChange={() =>
                                    setPicked((current) =>
                                        current.includes(band.value)
                                            ? current.filter(
                                                  (value) =>
                                                      value !== band.value
                                              )
                                            : [...current, band.value]
                                    )
                                }
                                label={
                                    <>
                                        <span>
                                            {formatTierValue(band.value)}
                                        </span>
                                        <span className="nl-muted">
                                            {t("tiers.songCount", {
                                                count: band.totalCount,
                                            })}
                                        </span>
                                    </>
                                }
                            />
                        ))}
                    </div>
                    <p
                        className="nl-tier-export__tally nl-metadata nl-muted"
                        aria-live="polite"
                    >
                        <span>
                            {t("tiers.export.tally", {
                                count: total.toLocaleString(locale),
                                max: TIER_EXPORT_MAX.toLocaleString(locale),
                            })}
                        </span>
                        <span>
                            {total > TIER_EXPORT_MAX
                                ? t("tiers.export.over", {
                                      count: (
                                          total - TIER_EXPORT_MAX
                                      ).toLocaleString(locale),
                                  })
                                : t("tiers.export.left", {
                                      count: (
                                          TIER_EXPORT_MAX - total
                                      ).toLocaleString(locale),
                                  })}
                        </span>
                    </p>
                </div>
            ) : null}
            {blocked ? (
                <StatusMessage
                    severity="warning"
                    role="status"
                    title={
                        total === 0
                            ? t("tiers.export.empty")
                            : t("tiers.export.tooMany", {
                                  max: TIER_EXPORT_MAX.toLocaleString(locale),
                                  count: total.toLocaleString(locale),
                              })
                    }
                />
            ) : failed ? (
                <StatusMessage
                    severity="danger"
                    role="alert"
                    title={t("profile.imageError")}
                />
            ) : (
                <>
                    <div
                        className={cn(
                            "nl-image-share__preview nl-tier-export__preview",
                            preparing && "nl-skeleton"
                        )}
                        aria-busy={preparing}
                    >
                        {rendered ? (
                            <img
                                src={rendered.url}
                                alt={t("tiers.export.preview", {
                                    list: heading,
                                })}
                            />
                        ) : null}
                    </div>
                    {preparing ? (
                        <LoadingStatus label={t("profile.preparingImage")} />
                    ) : null}
                </>
            )}
            <div className="nl-tier-export__options">
                <Checkbox
                    label={t("tiers.export.names")}
                    checked={options.names}
                    onChange={(event) =>
                        changeOptions({
                            ...options,
                            names: event.currentTarget.checked,
                        })
                    }
                />
                {signedIn ? (
                    <Checkbox
                        label={t("tiers.export.achievement")}
                        checked={options.achievement}
                        onChange={(event) =>
                            changeOptions({
                                ...options,
                                achievement: event.currentTarget.checked,
                            })
                        }
                    />
                ) : null}
            </div>
            {/* 복사에 성공하면 상자 대신 버튼 글자가 잠깐 복사됨으로 바뀝니다. 알림은 화면 읽기로 전합니다. */}
            {status === "copied" ? (
                <span className="sr-only" role="status">
                    {t("profile.copiedImage")}
                </span>
            ) : status === "error" ? (
                <StatusMessage
                    severity="danger"
                    role="alert"
                    title={t("profile.imageError")}
                />
            ) : null}
            <div className="nl-image-share__actions">
                {failed ? (
                    <Button
                        variant="primary"
                        onClick={() => setAttempt((value) => value + 1)}
                    >
                        {t("common.retry")}
                    </Button>
                ) : (
                    <>
                        <Button
                            className="nl-image-share__save"
                            variant="primary"
                            disabled={disabled}
                            onClick={download}
                        >
                            {t("profile.saveImage")}
                        </Button>
                        <div className="nl-image-share__secondary">
                            <Button
                                variant="secondary"
                                disabled={disabled || !canCopy}
                                onClick={() => void copy()}
                            >
                                {status === "copied"
                                    ? t("common.copied")
                                    : t("profile.copyImage")}
                            </Button>
                            <Button
                                variant="secondary"
                                disabled={disabled}
                                onClick={() => void share()}
                            >
                                {t(
                                    canShare
                                        ? "profile.shareAction"
                                        : "profile.shareX"
                                )}
                            </Button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

/**
 * 서열표 이미지 내보내기는 제목 줄 점 세 개 메뉴의 이미지로 내보내기가 여는 창입니다.
 * 프로필 카드 내보내기와 같은 창(nl-image-share)이며 담기는 범위 한 줄, 미리보기, 표시 선택, 저장, 복사, 공유를 둡니다.
 */
export default function TierExportDialog({
    query,
    overview,
    title,
    conditions,
    formatBands,
    open,
    onOpenChange,
    onCloseAutoFocus,
}: {
    query: TierBrowserQuery;
    overview: TierBrowserOverview;
    title: string;
    conditions: string[];
    /** 구간 값 목록과 조건 글자(12.5 부터 13.5, 13.5 외 2)입니다. 페이지 조건 토큰과 같은 표기를 씁니다. */
    formatBands: (values: number[]) => string;
    /** 제목 줄 점 세 개 메뉴의 이미지로 내보내기가 엽니다. 창만 있고 여는 버튼은 없습니다. */
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onCloseAutoFocus?: (event: Event) => void;
}) {
    const t = useTranslations();
    return (
        <ModalDialog
            open={open}
            onOpenChange={onOpenChange}
            onCloseAutoFocus={onCloseAutoFocus}
            title={t("tiers.export.title")}
            className="nl-image-share"
        >
            {open ? (
                <TierExportPreview
                    query={query}
                    overview={overview}
                    title={title}
                    conditions={conditions}
                    formatBands={formatBands}
                />
            ) : null}
        </ModalDialog>
    );
}
