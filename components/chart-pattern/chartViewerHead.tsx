"use client";

import { Maximize, Minimize } from "lucide-react";
import type { ReactNode } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import Button from "@/components/ui/button";
import { formatEditorTime } from "@/lib/chart-pattern/timing";
import useMediaQuery from "@/lib/hooks/use-media-query";

import type { FullscreenMode } from "./useFullscreen";

/** 채보 뷰어 머리 줄입니다. 왼쪽에는 시각과 길이 칩을 두고(폰 폭 672 미만은 인라인으로 두며 전체화면에서는 모두 칩을 그리지 않습니다) 오른쪽 끝에는 도구(의견 말풍선, 보기 전환)와 전체화면을 둡니다. 폰 폭에서는 말풍선이 줄 왼쪽 끝에 가고 보기 전환과 전체화면이 오른쪽 끝에 갑니다. 낙하형과 전체 악보가 같이 씁니다. */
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
    /** 의견 말풍선은 672 이상에서 도구 묶음 맨 앞에 오고 폰 폭에서는 줄 왼쪽 끝에 옵니다. */
    toolsStart?: ReactNode;
    toolsEnd?: ReactNode;
    /** 낙하형 전체화면은 하단 막대가 시각과 전체화면을 가지므로 머리에서는 뺍니다. */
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
