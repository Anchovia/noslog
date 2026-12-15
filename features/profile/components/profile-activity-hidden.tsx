"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import { StatusMessage } from "@/components/ui/status-message";

/** 플레이 활동 비공개 프로필의 활동 탭 주소입니다. 탭은 없고 들어오면 잠금 한 줄을 보여 줍니다(점수 비공개 잠금과 같은 모양) */
export default function ProfileActivityHidden() {
    const t = useTranslations();
    return (
        <div className="nl-profile-empty">
            <StatusMessage title={t("profile.activity.hidden")} />
        </div>
    );
}
