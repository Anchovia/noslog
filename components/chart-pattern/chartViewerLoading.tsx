import PageContainer from "@/components/layout/page-container";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import { getServerI18n } from "@/lib/i18n/server";

// 채보 뷰어 불러오기에서 머리 글자 자리는 막대로 두고 모양을 모르는 무대 한 덩어리는 가운데 스피너 하나로 둡니다.
export default async function ChartViewerLoading() {
    const { t } = await getServerI18n();
    return (
        <PageContainer
            className="noslog-ui nl-chart-viewer nl-stack nl-stack--24"
            aria-busy="true"
        >
            <LoadingStatus label={t("common.loading")} />
            <header
                className="nl-chart-viewer__head nl-chart-viewer__head--wide"
                aria-hidden="true"
            >
                <div className="nl-chart-viewer__band" />
                <div className="nl-chart-viewer__headline">
                    <span className="nl-jacket nl-chart-viewer__jacket nl-skeleton" />
                    <div className="nl-chart-viewer__titles">
                        <div className="nl-chart-viewer__title-row">
                            <SkeletonText className="nl-page-title" width="l" />
                        </div>
                        <SkeletonText className="nl-body-secondary" width="m" />
                    </div>
                </div>
            </header>
            <div className="nl-chart-viewer__stage-group">
                <div className="nl-chart-viewer__stage nl-chart-viewer__placeholder">
                    <span
                        className="nl-spinner"
                        data-size="medium"
                        aria-hidden
                    />
                </div>
                <span
                    className="nl-skeleton"
                    style={{ display: "block", height: "var(--nl-spacing-16)" }}
                />
            </div>
        </PageContainer>
    );
}
