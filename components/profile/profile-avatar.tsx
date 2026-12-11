"use client";

import { cn } from "@/lib/cn";
import { useTranslations } from "@/components/i18n/locale-provider";

interface ProfileAvatarProps {
    avatar: string | null;
    username: string | null;
    className?: string;
}

// 등록된 이미지가 없으면 NosLog의 원형 N 로고를 공통 기본 아바타로 사용합니다.
export default function ProfileAvatar({
    avatar,
    username,
    className,
}: ProfileAvatarProps) {
    const t = useTranslations();

    return (
        <span
            className={cn(
                "nl-metadata flex size-nl-32 shrink-0 items-center justify-center overflow-hidden rounded-nl-full border-nl-stroke bg-cover bg-center",
                avatar
                    ? "border-nl-divider bg-nl-surface"
                    : "border-nl-content bg-nl-canvas text-nl-content",
                className
            )}
            style={{
                backgroundImage: avatar ? `url(${avatar})` : undefined,
            }}
            aria-label={t("common.profileImage", {
                name: username || t("common.unnamedUser"),
            })}
        >
            {!avatar ? "N" : null}
        </span>
    );
}
