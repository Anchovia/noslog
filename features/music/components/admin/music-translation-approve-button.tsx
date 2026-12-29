"use client";

import { useRouter } from "next/navigation";

import { approveMusicTranslation } from "@/app/admin/music/actions";
import { foundationButtonClass } from "@/components/ui/button";
import {
    createMusicTranslationApproveFormData,
    type MusicTranslationLocale,
} from "@/features/music/schemas/music-translation-admin-schema";
import { cn } from "@/lib/cn";
import useActionToast from "@/lib/hooks/use-action-toast";

interface MusicTranslationApproveButtonProps {
    locale: MusicTranslationLocale;
    musicIndex: string;
}

export default function MusicTranslationApproveButton({
    locale,
    musicIndex,
}: MusicTranslationApproveButtonProps) {
    const router = useRouter();
    const { isPending, run } = useActionToast();

    function approve() {
        run(
            () =>
                approveMusicTranslation(
                    createMusicTranslationApproveFormData(musicIndex, locale)
                ),
            {
                errorMessage: "악곡 번역을 승인하지 못했습니다.",
                onSuccess: () => router.refresh(),
            }
        );
    }

    return (
        <button
            type="button"
            disabled={isPending}
            onClick={approve}
            className={cn(
                foundationButtonClass({ variant: "secondary", size: "sm" }),
                "shrink-0"
            )}
        >
            {isPending ? "승인 중" : "승인"}
        </button>
    );
}
