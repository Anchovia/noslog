import { getChartHeader } from "@/features/music/server/chart-pattern-data";
import { notFound } from "next/navigation";

import ChartTimingEditor from "@/components/admin/chart-pattern/chartTimingEditor";
import { getChartDraftForReview } from "@/features/contributions/server/chart-draft-review-service";
import { getNameLabels } from "@/features/contributions/server/contribution-point-service";
import { requireAdmin } from "@/lib/admin";

/**
 * 유저 채보 초안을 검토합니다. 같은 에디터를 읽기 전용 검토 모드로 보여 줍니다.
 * 시각 댓글을 남기고 수정 요청 또는 공개를 합니다.
 */
export default async function AdminChartDraftReviewPage({
    params,
}: {
    params: Promise<{ index: string; difficulty: string; draftId: string }>;
}) {
    await requireAdmin();
    const { draftId } = await params;
    const id = Number(draftId);
    if (!Number.isSafeInteger(id) || id < 1) notFound();
    const draft = await getChartDraftForReview(id);
    if (!draft) notFound();
    const [chart, labels] = await Promise.all([
        getChartHeader(draft.chartId),
        getNameLabels([draft.user.id], 1),
    ]);
    if (!chart) notFound();

    return (
        <ChartTimingEditor
            metadata={{
                chartId: chart.id,
                musicIndex: chart.music.index,
                title: chart.music.title,
                artist: chart.music.artist,
                difficulty: chart.difficulty,
                level: chart.level,
            }}
            initialDocument={draft.document}
            draftVersion={draft.version}
            savedRevision={0}
            publishedRevision={null}
            updatedAt={draft.updatedAt}
            mode={{
                kind: "review",
                draftId: draft.id,
                status: draft.status,
                author: {
                    name: draft.user.username ?? "이름 없음",
                    label: labels.get(draft.user.id) ?? null,
                },
                backHref: "/admin/contributions?kind=chart",
            }}
        />
    );
}
