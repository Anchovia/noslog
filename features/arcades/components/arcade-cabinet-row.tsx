"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import type { StatusDotTone } from "@/components/ui/status-dot";
import TermHelp from "@/components/ui/term-help";
import type { ArcadeCabinet } from "@/features/arcades/schemas/public-arcade-schema";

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
type CabinetState =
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
