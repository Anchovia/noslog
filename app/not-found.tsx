import NavigationLayout from "@/app/(site)/layout";
import LegacyNotFound from "@/features/recovery/components/legacy-not-found";
import RecoveryBoundary from "@/features/recovery/components/recovery-boundary";
import RecoveryContent from "@/features/recovery/components/recovery-content";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata, SITE_NAME } from "@/lib/metadata/site";

// 설명, 공유 문구, og:locale을 요청 언어로 냅니다. 없는 주소라서 canonical, 언어별 주소, og:url은 내보내지 않습니다.
export async function generateMetadata() {
    const { locale, t } = await getServerI18n();
    const title = `${t("common.notFoundTitle")} | ${SITE_NAME}`;
    const base = createPageMetadata({
        path: localizePath("/", locale),
        noIndex: true,
    });
    return {
        ...base,
        title: { absolute: title },
        alternates: undefined,
        openGraph: { ...base.openGraph, url: undefined, title },
        twitter: { ...base.twitter, title },
    };
}

export default function NotFound() {
    return (
        <RecoveryBoundary
            ordinary={
                <NavigationLayout>
                    <RecoveryContent />
                </NavigationLayout>
            }
            legacy={<LegacyNotFound />}
        />
    );
}
