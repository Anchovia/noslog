"use client";

import { Check, Wrench } from "lucide-react";
import { useState, useTransition } from "react";

import { confirmCabinetRunning } from "@/app/(site)/gamecenter/actions";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import Button from "@/components/ui/button";
import IntentLink from "@/components/ui/intent-link";
import StatusDot, { type StatusDotTone } from "@/components/ui/status-dot";
import { StatusMessage } from "@/components/ui/status-message";
import TermHelp from "@/components/ui/term-help";
import { daysAgo } from "@/features/arcades/arcade-discovery";
import type {
    ArcadeCabinet,
    PublicArcade,
} from "@/features/arcades/schemas/public-arcade-schema";

import ArcadeReportDialog from "./arcade-report-dialog";
import { CabinetFeatures, CabinetTags } from "./arcade-traits";

export function cabinetLabel(
    cabinet: ArcadeCabinet,
    t: ReturnType<typeof useTranslations>
) {
    return (
        cabinet.label ??
        t("arcades.cabinetNumber", { count: cabinet.position + 1 })
    );
}

/** 색 점의 단계입니다. 가동 중이면 상태(양호, 보통, 주의)를 따르고 보통은 노랑, 주의는 이용 불가와 같은 빨강입니다. */
export type CabinetState =
    "unknown" | "unavailable" | "caution" | "normal" | "available";

export function cabinetState(cabinet: ArcadeCabinet): CabinetState {
    if (cabinet.stale || cabinet.availability === "unknown") return "unknown";
    if (cabinet.availability === "unavailable") return "unavailable";
    if (cabinet.condition === "caution") return "caution";
    return cabinet.condition === "normal" ? "normal" : "available";
}

/** 상태 점 색입니다. 가동과 양호는 초록, 보통은 노랑, 주의와 이용 불가는 빨강, 미확인은 빈 원입니다. */
export function cabinetDotTone(state: CabinetState): StatusDotTone {
    if (state === "unknown") return "empty";
    if (state === "caution" || state === "unavailable") return "danger";
    return state === "normal" ? "warning" : "success";
}

/** 상태 글입니다. 가동(양호), 가동(주의), 이용 불가, 미확인 중 하나입니다. */
function cabinetStateLabel(
    cabinet: ArcadeCabinet,
    t: ReturnType<typeof useTranslations>
) {
    const state = cabinetState(cabinet);
    if (state === "unknown") return t("arcades.unknown");
    if (state === "unavailable") return t("arcades.status.unavailable");
    return cabinet.condition !== "unknown"
        ? `${t("arcades.cabinetAvailable")} · ${t(`arcades.status.${cabinet.condition}`)}`
        : t("arcades.cabinetAvailable");
}

/**
 * 상태 글자입니다. 관리자가 적은 상태 이유가 있으면 점선 밑줄을 긋고 팝오버로 이유를 보여 줍니다.
 * 물음표 아이콘은 끕니다. 라벨이 행 오른쪽 끝에 붙어 있어 아이콘만큼 밀리면 줄끼리 끝이 어긋납니다.
 * 상태가 미확인이나 이용 불가로 내려가면(condition unknown) 옛 이유는 보이지 않습니다.
 */
export function CabinetStateText({ cabinet }: { cabinet: ArcadeCabinet }) {
    const t = useTranslations();
    const stateLabel = cabinetStateLabel(cabinet, t);
    if (!cabinet.conditionNote || cabinet.condition === "unknown")
        return stateLabel;
    return (
        <TermHelp
            icon={false}
            help
            title={stateLabel}
            description={cabinet.conditionNote}
            ariaLabel={t("arcades.conditionReasonAria", {
                label: cabinetLabel(cabinet, t),
                state: stateLabel,
            })}
        >
            {stateLabel}
        </TermHelp>
    );
}

/**
 * 기체 한 대는 면 카드 하나입니다. 실제 오락실 표기(1번기, 2번기)를 따르고 위치 메모, 상태(색 점과 글자), 신선도를 같이 둡니다.
 * 가동 확인 버튼은 로그인 이용자가 한 번 누르는 버튼이며 카드의 주 액션이라 흰 버튼입니다(목록 카드의 자세히 보기와 같은 서열).
 * 고장 신고 버튼은 이 기체를 대상으로 신고 창을 여는 보조 버튼입니다. 둘 다 글자만 둡니다.
 * 확인한 사람 수와 신고 건수는 각 버튼 글자 오른쪽 숫자(버튼 글자색)로 보이고 시각 줄에는 시각만 남깁니다.
 */
export default function ArcadeCabinetRow({
    arcade,
    cabinet,
    now,
    isAuthenticated,
    checkedByMe,
    onChecked,
}: {
    arcade: PublicArcade;
    cabinet: ArcadeCabinet;
    now: Date;
    isAuthenticated: boolean;
    checkedByMe: boolean;
    onChecked: (cabinetId: number, checkedAt: string) => void;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const [busy, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    // 로그아웃 상태에서 잠긴 가동 확인 버튼을 탭했을 때입니다. 터치에는 hover(title)가 없어 행 안에 같은 안내를 띄웁니다.
    const [loginHint, setLoginHint] = useState(false);
    const label = cabinetLabel(cabinet, t);
    const state = cabinetState(cabinet);
    const tone =
        state === "caution" || state === "unavailable" ? state : undefined;
    const checkedDays = daysAgo(cabinet.lastCheckedAt, now);
    const verifiedDays = daysAgo(cabinet.verifiedAt, now);
    const reportedDays = daysAgo(cabinet.latestReportAt, now);
    const meta = [
        checkedDays !== null
            ? checkedDays === 0
                ? t("arcades.checkedToday")
                : t("arcades.checkedAgo", { count: checkedDays })
            : verifiedDays !== null && !cabinet.stale
              ? verifiedDays === 0
                  ? t("arcades.checkedToday")
                  : t("arcades.checkedAgo", { count: verifiedDays })
              : t("arcades.neverChecked"),
        cabinet.openReports && reportedDays !== null
            ? reportedDays === 0
                ? t("arcades.reportedToday")
                : t("arcades.reportedAgo", { count: reportedDays })
            : null,
    ].filter(Boolean);
    const checkCount = cabinet.checkCount ? (
        <span className="nl-metric-value nl-arcade-cabinet__count">
            {cabinet.checkCount}
        </span>
    ) : null;
    const confirmAria = `${t("arcades.confirmRunningAria", { label })}${
        cabinet.checkCount
            ? ` · ${t("arcades.checkedBy", { count: cabinet.checkCount })}`
            : ""
    }`;
    function confirm() {
        setError(null);
        startTransition(async () => {
            const result = await confirmCabinetRunning(
                cabinet.id,
                locale
            ).catch(() => ({
                success: false as const,
                message: t("arcades.confirmFailed"),
            }));
            if (result.success) onChecked(cabinet.id, result.checkedAt);
            else setError(result.message);
        });
    }
    return (
        <li className="nl-arcade-cabinet" data-tone={tone}>
            {/* 두 열로 나눕니다. 왼쪽은 이름과 위치 메모, 오른쪽은 상태와 확인 시각입니다(상태의 근거라 상태 밑에 둡니다) */}
            <div className="nl-arcade-cabinet__row">
                <span className="nl-stack nl-stack--4">
                    <IntentLink
                        className="nl-entity-title"
                        href={href(
                            `/gamecenter/${arcade.slug}/cabinets/${cabinet.id}`
                        )}
                    >
                        {label}
                    </IntentLink>
                    {cabinet.note ? (
                        <span className="nl-metadata nl-muted">
                            {cabinet.note}
                        </span>
                    ) : null}
                </span>
                <span className="nl-arcade-cabinet__status">
                    <span
                        className="nl-control nl-arcade-cabinet__state"
                        data-state={state}
                    >
                        <StatusDot tone={cabinetDotTone(state)} />
                        <CabinetStateText cabinet={cabinet} />
                    </span>
                    {/* 한 줄 글로 이어 씁니다. 조각마다 간격을 주고 가운뎃점까지 붙이면 점 앞이 더 벌어지기 때문입니다. */}
                    <span className="nl-arcade-cabinet__meta nl-metadata nl-muted">
                        {meta.join(" · ")}
                    </span>
                </span>
            </div>
            {/* 태그(있다 / 없다), 특징(정도), 버튼을 둡니다. */}
            <CabinetTags tags={cabinet.tags} />
            <CabinetFeatures
                features={cabinet.features}
                note={cabinet.featureNote}
                cameraNote={cabinet.cameraNote}
            />
            <div className="nl-arcade-cabinet__actions">
                {isAuthenticated ? (
                    <ActionButton
                        variant="secondary"
                        size="sm"
                        busy={busy}
                        busyLabel={t("arcades.confirmRunning")}
                        disabled={checkedByMe}
                        aria-label={confirmAria}
                        aria-pressed={checkedByMe}
                        onClick={confirm}
                    >
                        <Check className="nl-icon-small" aria-hidden />
                        {t(
                            checkedByMe
                                ? "arcades.confirmedRunning"
                                : "arcades.confirmRunning"
                        )}
                        {checkCount}
                    </ActionButton>
                ) : (
                    // 로그아웃이면 비활성처럼 어둡게 보이고(data-locked) hover에 이유(title)가 뜹니다. 진짜 disabled는 hover를 막아 title이 안 뜹니다.
                    <Button
                        variant="secondary"
                        size="sm"
                        data-locked=""
                        aria-disabled="true"
                        aria-label={confirmAria}
                        title={t("arcades.loginToUse")}
                        onClick={() => setLoginHint(true)}
                    >
                        <Check className="nl-icon-small" aria-hidden />
                        {t("arcades.confirmRunning")}
                        {checkCount}
                    </Button>
                )}
                <ArcadeReportDialog
                    arcade={arcade}
                    isAuthenticated={isAuthenticated}
                    initialCabinetId={cabinet.id}
                    initialReportType="unavailable"
                    triggerLabel={t("arcades.reportBroken")}
                    triggerIcon={Wrench}
                    triggerSuffix={
                        cabinet.openReports ? (
                            <span className="nl-metric-value nl-arcade-cabinet__count">
                                {cabinet.openReports}
                            </span>
                        ) : null
                    }
                    triggerAriaLabel={`${t("arcades.reportBrokenAria", { label })}${
                        cabinet.openReports
                            ? ` · ${t("arcades.openReports", { count: cabinet.openReports })}`
                            : ""
                    }`}
                />
            </div>
            {error ? (
                <StatusMessage severity="danger" role="alert" title={error} />
            ) : null}
            {loginHint && !isAuthenticated ? (
                <p className="nl-metadata nl-muted" role="status">
                    {t("arcades.loginToUse")}
                </p>
            ) : null}
        </li>
    );
}
