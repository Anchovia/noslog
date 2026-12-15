import IntentLink from "@/components/ui/intent-link";
import {
    privacyHistoryCopy,
    privacyVersionPeriod,
} from "@/features/privacy/content/privacy-content";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";

/** 약관과 처리방침의 지난 버전 목록 화면입니다. `basePath`는 `/terms/history`처럼 버전 상세 앞까지의 경로입니다. */
export default async function PolicyHistoryList({
    versions,
    basePath,
}: {
    versions: readonly { id: string; effective: string; until: string }[];
    basePath: string;
}) {
    const { locale } = await getServerI18n();
    const copy = privacyHistoryCopy[locale];
    return (
        <div className="nl-privacy-history">
            <h1 className="nl-page-title">{copy.title}</h1>
            {versions.length > 0 ? (
                <ul className="nl-privacy-history__list nl-body">
                    {versions.map((version) => (
                        <li key={version.id}>
                            <IntentLink
                                className="nl-link nl-text-link--underlined"
                                href={localizePath(
                                    `${basePath}/${version.id}`,
                                    locale
                                )}
                            >
                                {privacyVersionPeriod(version, locale)}
                            </IntentLink>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="nl-body nl-muted">{copy.empty}</p>
            )}
        </div>
    );
}
