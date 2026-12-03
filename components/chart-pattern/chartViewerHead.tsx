"use client";

import { Maximize, Minimize } from "lucide-react";
import type { ReactNode } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import Button from "@/components/ui/button";
import { formatEditorTime } from "@/lib/chart-pattern/timing";
import useMediaQuery from "@/lib/hooks/use-media-query";

import type { FullscreenMode } from "./useFullscreen";

/** 채보 뷰어 머리 줄: 왼쪽 「시각 / 길이」 칩(폰 폭 672 미만은 인라인, 전체화면 모두 칩을 그리지 않는다), 오른쪽 끝 도구(의견 말풍선, 보기 전환), 전체화면. 폰 폭은 말풍선이 줄 왼쪽 끝, 보기 전환, 전체화면이 오른쪽 끝. 낙하형, 전체 악보가 같이 쓴다 */
export default function ChartViewerHead({
    currentMs,
    durationMs,
    fullscreen,
    toolsStart,
    toolsEnd,
    hideTimeAndFullscreen = false,
}: {
    currentMs: number;
    durationMs: number;
    fullscreen: {
        mode: FullscreenMode;
        active: boolean;
        toggle: () => Promise<void>;
    };
    /** 의견 말풍선: 672 이상은 도구 묶음 맨 앞, 폰 폭은 줄 왼쪽 끝 */
    toolsStart?: ReactNode;
    toolsEnd?: ReactNode;
    /** 낙하형 전체화면: 하단 막대가 시각, 전체화면을 가지므로 머리에서는 뺀다 */
    hideTimeAndFullscreen?: boolean;
}) {
    const t = useTranslations();
    const phone = !useMediaQuery("(min-width: 672px)");
    const showChip = !hideTimeAndFullscreen && !phone;
    return (
        <div className="nl-chart-strip__head">
            {phone ? toolsStart : null}
            {showChip ? (
                <p
                    className="nl-metric-value nl-chart-strip__position"
                    aria-live="polite"
                    aria-label={t("chart.position")}
                >
                    {formatEditorTime(currentMs)}
                    <span className="nl-muted">
                        {" / "}
                        {formatEditorTime(durationMs)}
                    </span>
                </p>
            ) : null}
            <div className="nl-chart-strip__tools">
                {phone ? null : toolsStart}
                {toolsEnd}
                {hideTimeAndFullscreen ? null : (
                    <Button
                        variant="secondary"
                        size="icon"
                        onClick={() => void fullscreen.toggle()}
                        aria-label={t(
                            fullscreen.active
                                ? "chart.exitFullscreen"
                                : "chart.fullscreen"
                        )}
                    >
                        {fullscreen.active ? (
                            <Minimize className="nl-icon" />
                        ) : (
                            <Maximize className="nl-icon" />
                        )}
                    </Button>
                )}
            </div>
        </div>
    );
}
