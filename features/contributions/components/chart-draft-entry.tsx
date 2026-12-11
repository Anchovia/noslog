"use client";

import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";

import { getMyChartDraftStatus } from "@/app/(site)/music/[index]/[difficulty]/draft-actions";
import { useTranslations } from "@/components/i18n/locale-provider";
import Button from "@/components/ui/button";
import IntentLink from "@/components/ui/intent-link";
import ModalDialog from "@/components/ui/modal-dialog";
import { contributionKeys } from "@/features/contributions/api/contribution-query-keys";

import ChartDraftCopyButton from "./chart-draft-copy-button";

/** 에디터는 넓은 화면 도구라서 이 폭 아래에서는 들어가는 대신 안내를 보여 줍니다. */
const EDITOR_MIN_WIDTH = 1056;

function myChartDraftOptions(chartId: number, signedIn: boolean) {
    return {
        queryKey: contributionKeys.myChartDraft(chartId),
        queryFn: () => getMyChartDraftStatus(chartId),
        enabled: signedIn,
        staleTime: 60_000,
        retry: false,
    } as const;
}

/** 내 초안 상태가 있으면 글자가 상태를 말하고 없으면 기본 글자를 씁니다. */
export function useChartDraftText(
    chartId: number,
    signedIn: boolean,
    label: string
) {
    const t = useTranslations();
    // 공개까지 끝난 초안은 다시 열면 지금 공개본으로 새로 시작하므로 상태 대신 원래 글(고치기)을 씁니다.
    const found = useQuery(myChartDraftOptions(chartId, signedIn)).data;
    const draft = found?.status === "approved" ? null : found;
    const text = draft
        ? t("contribution.entry.myDraft", {
              status: t(`contribution.draftStatus.${draft.status}`),
          })
        : label;
    return { draft, text };
}

/** 좁은 화면에서 에디터 대신 보이는, 넓은 화면에서 열라는 안내 창(주소 복사)입니다. */
export function ChartDraftNarrowDialog({
    open,
    onOpenChange,
    href,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    href: string;
}) {
    const t = useTranslations();
    return (
        <ModalDialog
            open={open}
            onOpenChange={onOpenChange}
            title={t("contribution.entry.wideTitle")}
            description={t("contribution.entry.wideBody")}
            footer={
                <>
                    <Button
                        variant="secondary"
                        onClick={() => onOpenChange(false)}
                    >
                        {t("common.close")}
                    </Button>
                    <ChartDraftCopyButton href={href} />
                </>
            }
        />
    );
}

/**
 * 채보 초안으로 들어가는 링크입니다. 곡 상세의 채보 만들기와 뷰어 머리의 고치기에서 씁니다.
 * 내 초안이 있으면 글자가 상태를 말하고(내 초안, 수정 요청) 로그아웃이면 로그인으로 보냅니다.
 * 좁은 화면이면 에디터 대신 넓은 화면에서 열라는 안내 창(주소 복사)을 보여 줍니다.
 */
export default function ChartDraftEntry({
    chartId,
    draftHref,
    loginHref,
    signedIn,
    label,
    className,
    icon,
    chevron,
}: {
    chartId: number;
    draftHref: string;
    loginHref: string;
    signedIn: boolean;
    /** 초안이 없을 때 쓰는 글자입니다(채보 만들기, 고치기) */
    label: string;
    className: string;
    /** 글자 앞 아이콘입니다. 채보 뷰어 동작 버튼에서 씁니다. */
    icon?: ReactNode;
    chevron?: ReactNode;
}) {
    const [narrow, setNarrow] = useState(false);
    // 공개까지 끝난 초안은 다시 열면 지금 공개본으로 새로 시작하므로 상태 대신 원래 글(고치기)을 씁니다.
    const { draft, text } = useChartDraftText(chartId, signedIn, label);
    if (!signedIn)
        return (
            <IntentLink href={loginHref} className={className}>
                {icon}
                {label}
                {chevron}
            </IntentLink>
        );
    return (
        <>
            <IntentLink
                href={draftHref}
                className={className}
                data-status={draft?.status}
                onClick={(event) => {
                    if (window.innerWidth >= EDITOR_MIN_WIDTH) return;
                    event.preventDefault();
                    setNarrow(true);
                }}
            >
                {icon}
                {text}
                {chevron}
            </IntentLink>
            <ChartDraftNarrowDialog
                open={narrow}
                onOpenChange={setNarrow}
                href={draftHref}
            />
        </>
    );
}
