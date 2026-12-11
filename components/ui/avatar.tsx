"use client";

import { User } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { cn } from "@/lib/cn";

/** next/image에 요청할 원본 크기입니다. 그리는 크기는 CSS 클래스(`nl-avatar--*`)가 정하고, 크기가 없으면 자리(부모)가 정합니다. */
const IMAGE_SIZE_HINT = {
    small: 24,
    compact: 32,
    medium: 40,
    large: 64,
    profile: 100,
} as const;
const DEFAULT_IMAGE_SIZE_HINT = 44;

export type AvatarSize = keyof typeof IMAGE_SIZE_HINT;

export default function Avatar({
    src,
    alt = "",
    size,
    className,
    fallbackName,
    loading,
}: {
    src?: string | null;
    alt?: string;
    /** 크기 단계입니다. 없으면 자리(부모)가 정합니다(헤더는 칸을 채웁니다) */
    size?: AvatarSize;
    className?: string;
    fallbackName?: string | null;
    loading?: "eager" | "lazy";
}) {
    const imageSize = size ? IMAGE_SIZE_HINT[size] : DEFAULT_IMAGE_SIZE_HINT;
    const initialClass =
        size === "small" ? "nl-caption nl-caption--medium" : "nl-metadata";
    const [failedSource, setFailedSource] = useState<string | null>(null);

    return (
        <span
            className={cn("nl-avatar", size && `nl-avatar--${size}`, className)}
            role={!src || failedSource === src ? "img" : undefined}
            aria-label={
                !src || failedSource === src ? alt || undefined : undefined
            }
            aria-hidden={!alt || undefined}
        >
            {src && failedSource !== src ? (
                <Image
                    src={src}
                    alt={alt}
                    width={imageSize}
                    height={imageSize}
                    loading={loading}
                    onError={() => setFailedSource(src)}
                />
            ) : size === "profile" ? (
                /* 프로필 머리는 첫 글자 대신 사람 그림을 씁니다(SEED IdentityPlaceholder person path 원본) */
                <svg
                    className="nl-avatar__placeholder"
                    viewBox="0 0 640 640"
                    aria-hidden
                >
                    <path d="M496 460q4 5 0 11c-42 52-97 81-176 81s-134-29-176-81q-3-5-1-10c33-50 104-74 177-74s144 23 176 73M222 251a98 98 0 0 1 196 0c0 54-44 97-98 97s-98-43-98-97" />
                </svg>
            ) : fallbackName?.trim() ? (
                <span className={initialClass} aria-hidden>
                    {Array.from(fallbackName.trim())[0].toLocaleUpperCase()}
                </span>
            ) : (
                <User aria-hidden />
            )}
        </span>
    );
}
