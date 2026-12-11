"use client";

import { useQuery } from "@tanstack/react-query";
import { Share } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import Button from "@/components/ui/button";
import ModalDialog from "@/components/ui/modal-dialog";
import { LoadingStatus } from "@/components/ui/skeleton";
import { StatusMessage } from "@/components/ui/status-message";
import { profileCardOptions } from "@/features/profile/api/profile-card";
import { getProfileCardMode } from "@/features/profile/profile-card-model";
import { formatProfileDate } from "@/features/profile/profile-utils";
import type {
    ProfileMode,
    ProfileUser,
} from "@/features/profile/types/profile";
import { cn } from "@/lib/cn";
import useImageShare from "@/lib/hooks/use-image-share";

function ProfileCardPreview({
    user,
    mode,
}: {
    user: ProfileUser;
    mode: ProfileMode;
}) {
    const href = useLocalizedHref();
    const t = useTranslations();
    const result = useQuery(
        profileCardOptions(href(`/profile/${user.id}/card?mode=${mode}`))
    );
    const [preview, setPreview] = useState<string | null>(null);
    const [previewFailed, setPreviewFailed] = useState(false);
    const [status, setStatus] = useState<
        "idle" | "copying" | "sharing" | "copied" | "error"
    >("idle");
    // 체크 표시가 붙은 복사됨 글자는 2초 뒤 원래 글자로 돌아옵니다.
    useEffect(() => {
        if (status !== "copied") return;
        const timer = window.setTimeout(() => setStatus("idle"), 2000);
        return () => window.clearTimeout(timer);
    }, [status]);
    const username = user.username || t("profile.shareUser");
    const locale = useLocale();
    const card = getProfileCardMode(user, mode);
    const fileName = `${(user.username || "noslog-user").replaceAll(/[^\p{L}\p{N}_-]/gu, "-")}-${mode}-profile.png`;
    const file = result.data
        ? new File([result.data], fileName, { type: "image/png" })
        : null;
    const payload = file
        ? {
              files: [file],
              title: t("profile.shareCardTitle", { name: username }),
              text: t("profile.shareText", { name: username }),
              url: new URL(
                  href(`/profile/${user.id}?mode=${mode}`),
                  window.location.origin
              ).href,
          }
        : null;
    const { canCopy, canShare, ...imageShare } = useImageShare(payload);

    useEffect(() => {
        if (!result.data) return;
        const objectUrl = URL.createObjectURL(result.data);
        // This effect owns an external browser URL and revokes it on replacement
        // or close. Expose that acquired resource to the preview after commit.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPreview(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [result.data]);

    const failed = result.isError || previewFailed;
    const preparing = result.isPending || !preview;
    // 준비 전에만 비활성입니다. 복사와 공유 중에는 누른 버튼이 바쁨(스피너)을 보입니다(가이드에서 바쁨은 비활성이 아닙니다)
    const disabled = preparing || result.isFetching;
    function download() {
        if (!preview) return;
        imageShare.download(preview, fileName);
    }
    async function copy() {
        const png = result.data;
        if (!png || !canCopy) return;
        setStatus("copying");
        setStatus(await imageShare.copy(() => png));
    }
    async function share() {
        const next = await imageShare.share(() => setStatus("sharing"));
        if (next) setStatus(next);
    }
    return (
        <div className="nl-image-share__body">
            {failed ? (
                <StatusMessage
                    severity="danger"
                    role="alert"
                    title={t("profile.cardError")}
                />
            ) : (
                <>
                    {/* 카드 묶음은 1055 이하에서 화면 세로 가운데에 놓고, 아래 한 줄에 카드에 담긴 모드와 기준일을 보입니다. */}
                    <div className="nl-profile-share__stage">
                        <div
                            className={cn(
                                "nl-image-share__preview nl-profile-card-preview",
                                preparing && "nl-skeleton"
                            )}
                            aria-busy={preparing}
                        >
                            {preview ? (
                                <Image
                                    src={preview}
                                    width={1200}
                                    height={630}
                                    unoptimized
                                    alt={t("profile.cardPreview", {
                                        name: username,
                                    })}
                                    onError={() => setPreviewFailed(true)}
                                />
                            ) : null}
                        </div>
                        <p className="nl-metadata nl-muted nl-profile-share__caption">
                            {`1200 × 630 · ${card.label} · ${t("profile.asOf", {
                                date: formatProfileDate(
                                    user.hide_play_activity
                                        ? null
                                        : user.last_played_at,
                                    locale,
                                    t("profile.noRecord")
                                ),
                            })}`}
                        </p>
                        {preparing ? (
                            <LoadingStatus
                                label={t("profile.preparingImage")}
                            />
                        ) : null}
                    </div>
                    {/* 복사 성공은 상자 대신 버튼 글자가 잠깐 체크 표시가 붙은 복사됨으로 바뀝니다(GitHub 복사 버튼). 알림은 화면 읽기로만 합니다. */}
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
                </>
            )}
            <div className="nl-image-share__actions">
                {failed ? (
                    <ActionButton
                        variant="primary"
                        busy={result.isFetching}
                        busyLabel={t("recovery.retrying")}
                        onClick={() => {
                            setPreview(null);
                            setPreviewFailed(false);
                            void result.refetch();
                        }}
                    >
                        {t("common.retry")}
                    </ActionButton>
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
                            <ActionButton
                                variant="secondary"
                                busy={status === "copying"}
                                busyLabel={t("profile.copyingImage")}
                                disabled={disabled || !canCopy}
                                onClick={() => void copy()}
                            >
                                {status === "copied"
                                    ? t("common.copied")
                                    : t("profile.copyImage")}
                            </ActionButton>
                            <ActionButton
                                variant="secondary"
                                busy={status === "sharing"}
                                busyLabel={t("profile.sharing")}
                                disabled={disabled}
                                onClick={() => void share()}
                            >
                                {t(
                                    canShare
                                        ? "profile.shareAction"
                                        : "profile.shareX"
                                )}
                            </ActionButton>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

export default function ProfileShareDialog({
    user,
    mode,
    triggerClassName,
    open: controlledOpen,
    onOpenChange,
}: {
    user: ProfileUser;
    mode: ProfileMode;
    triggerClassName?: string;
    /** 메뉴 항목이 여는 쓰임입니다. 주면 열림을 바깥이 쥐고 트리거 단추는 그리지 않습니다. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}) {
    const t = useTranslations();
    const [innerOpen, setInnerOpen] = useState(false);
    const controlled = controlledOpen !== undefined;
    const open = controlled ? controlledOpen : innerOpen;
    const setOpen = controlled && onOpenChange ? onOpenChange : setInnerOpen;
    return (
        <ModalDialog
            open={open}
            onOpenChange={setOpen}
            title={t("profile.shareTitle")}
            className="nl-image-share"
            trigger={
                controlled ? undefined : (
                    <button
                        type="button"
                        className={triggerClassName}
                        aria-label={t("profile.share")}
                    >
                        <Share className="nl-icon" aria-hidden />
                    </button>
                )
            }
        >
            {open ? (
                <ProfileCardPreview key={mode} user={user} mode={mode} />
            ) : null}
        </ModalDialog>
    );
}
