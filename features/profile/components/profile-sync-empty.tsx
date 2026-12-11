"use client";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ButtonLink from "@/components/ui/button-link";
import { StatusMessage } from "@/components/ui/status-message";

/** 동기화된 기록이 없는 프로필의 빈 상태입니다. 모든 탭 맨 위가 같은 상자이고 단추는 본인에게만 보입니다. */
export default function ProfileSyncEmpty({ isOwner }: { isOwner: boolean }) {
    const t = useTranslations();
    const href = useLocalizedHref();
    return (
        <section className="nl-profile-section nl-profile-empty">
            <StatusMessage title={t("profile.noSyncedRecords")} />
            {isOwner ? (
                <ButtonLink href={href("/bookmarklet")} variant="primary">
                    {t("sync.title")}
                </ButtonLink>
            ) : null}
        </section>
    );
}
