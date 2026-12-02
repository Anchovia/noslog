"use client";

import { Plus } from "lucide-react";
import { useRef, useState } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import ActionMenu from "@/components/ui/action-menu";
import IntentLink from "@/components/ui/intent-link";
import type { ChartFieldProposalField } from "@/features/contributions/schemas/chart-field-proposal-schema";

import ChartFieldProposalDialog from "./chart-field-proposal-dialog";

/**
 * 채보 정보 한 줄 끝의 기여 자리(2026-09-23 S1) — 빈 칸은 「추가」, 값이 있으면 ⋯ → 「수정 제안」.
 * 내 제안이 대기 중이면 「검토 중」 태그. 로그아웃이면 「추가」 가 로그인으로 보내고 ⋯ 는 두지 않는다.
 */
export default function ChartFieldFactAction({
    chartId,
    field,
    fieldLabel,
    currentValue,
    pendingValue,
    signedIn,
    loginHref,
    queryKey,
    plus = false,
}: {
    chartId: number;
    field: ChartFieldProposalField;
    fieldLabel: string;
    currentValue: string | null;
    pendingValue?: string;
    signedIn: boolean;
    loginHref: string;
    queryKey: readonly unknown[];
    plus?: boolean;
}) {
    const t = useTranslations();
    const [open, setOpen] = useState(false);
    // 열 때마다 새 입력 — 지난번에 쓰다 만 값을 남기지 않는다
    const [session, setSession] = useState(0);
    const show = () => {
        setSession((value) => value + 1);
        setOpen(true);
    };
    const trigger = useRef<HTMLButtonElement>(null);
    const empty = currentValue === null;
    const addClass = plus
        ? "nl-facts__add"
        : "nl-link nl-text-link--underlined";

    return (
        <>
            {pendingValue !== undefined ? (
                <span className="nl-tag nl-tag--status" data-tone="warning">
                    {t("contribution.pending")}
                </span>
            ) : null}
            {empty && !signedIn ? (
                <IntentLink
                    href={loginHref}
                    className={addClass}
                    aria-label={t("contribution.addLabel", {
                        field: fieldLabel,
                    })}
                >
                    {plus ? <Plus aria-hidden /> : null}
                    {t("contribution.add")}
                </IntentLink>
            ) : empty ? (
                <button
                    ref={trigger}
                    type="button"
                    className={addClass}
                    aria-label={t("contribution.addLabel", {
                        field: fieldLabel,
                    })}
                    onClick={show}
                >
                    {plus ? <Plus aria-hidden /> : null}
                    {t("contribution.add")}
                </button>
            ) : signedIn ? (
                <span className="nl-facts__action">
                    <ActionMenu
                        label={t("contribution.more", { field: fieldLabel })}
                        triggerRef={trigger}
                        items={[
                            {
                                label: t("contribution.suggestEdit"),
                                onSelect: show,
                            },
                        ]}
                    />
                </span>
            ) : null}
            {session ? (
                <ChartFieldProposalDialog
                    key={session}
                    open={open}
                    onOpenChange={setOpen}
                    chartId={chartId}
                    field={field}
                    fieldLabel={fieldLabel}
                    currentValue={currentValue}
                    pendingValue={pendingValue}
                    queryKey={queryKey}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        trigger.current?.focus();
                    }}
                />
            ) : null}
        </>
    );
}
