"use client";

import { Toaster } from "sonner";

import { useTranslations } from "@/components/i18n/locale-provider";

export default function AppToaster() {
    const t = useTranslations();

    // 알림은 떠 있는 창 규격이고 글자만 둡니다(상태 메시지와 같이 색 아이콘이 없습니다). app/styles/components/toast.css의 `nl-toast`를 씁니다.
    // 토큰이 걸리게 noslog-ui 안에 둡니다(포털과 같은 방식). 가장자리 거리도 그래서 토큰 이름으로 줍니다.
    return (
        <div className="noslog-ui">
            <Toaster
                position="bottom-center"
                duration={4000}
                visibleToasts={3}
                offset="var(--nl-spacing-16)"
                mobileOffset="var(--nl-spacing-16)"
                containerAriaLabel={t("common.notifications")}
                icons={{
                    success: null,
                    info: null,
                    warning: null,
                    error: null,
                }}
                toastOptions={{
                    unstyled: true,
                    classNames: {
                        toast: "nl-toast",
                        title: "nl-emphasis-label",
                        content: "nl-toast__content",
                    },
                }}
            />
        </div>
    );
}
