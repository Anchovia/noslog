// 패턴 경향 원점수를 채웁니다. 공개 채보마다 chart_pattern_metrics 한 줄을 지금 계산식으로 다시 씁니다.
// 공개 화면 저장과 기여 반영은 그때그때 계산하지만, SQL로 한꺼번에 공개한 채보와 계산식 버전이나 곡별 변박 기록(lib/chart-pattern/meterRecord.json)이 바뀐 코드는 이 스크립트로 채웁니다.
// 배포 빌드(vercel-build)가 마이그레이션 뒤에 돌립니다. 개발 DB는 npm run db:backfill:pattern-metrics(.env의 DB)로 돌리고 다른 DB는 --env-file=<파일>로 지정합니다.
import { songMeterLevel } from "../lib/chart-pattern/meterRecord";
import {
    computePatternMetrics,
    PATTERN_METRICS_VERSION,
} from "../lib/chart-pattern/patternMetrics";
import { chartDocumentSchema } from "../lib/chart-pattern/schema";
import {
    createScriptPrismaClient,
    loadScriptDatabaseEnv,
} from "../prisma/script-env.mjs";

loadScriptDatabaseEnv();
const db = createScriptPrismaClient();

async function main() {
    const patterns = await db.chartPattern.findMany({
        where: { publishedRevision: { not: null } },
        select: {
            chartId: true,
            publishedRevision: true,
            publishedContent: true,
            chart: { select: { musicIdx: true } },
        },
    });
    let written = 0;
    const invalid: number[] = [];
    for (const pattern of patterns) {
        const publishedRevision = pattern.publishedRevision!;
        const document = chartDocumentSchema.safeParse(
            pattern.publishedContent
        );
        if (!document.success) {
            invalid.push(pattern.chartId);
            continue;
        }
        const data = {
            version: PATTERN_METRICS_VERSION,
            publishedRevision,
            ...computePatternMetrics(document.data, {
                songMeter: songMeterLevel(pattern.chart.musicIdx),
            }),
        };
        await db.chartPatternMetric.upsert({
            where: { chartId: pattern.chartId },
            create: { chartId: pattern.chartId, ...data },
            update: data,
        });
        written++;
    }
    console.log(
        `공개 채보 ${patterns.length}개 중 ${written}개 원점수를 썼습니다(계산식 v${PATTERN_METRICS_VERSION}).`
    );
    // 배포 빌드에서 돌므로 채보 하나 때문에 배포를 막지 않고 빌드 로그에 남깁니다.
    if (invalid.length) {
        console.error(
            `형식이 맞지 않아 건너뛴 채보 ${invalid.length}개: chart_id ${invalid.join(", ")}`
        );
    }
}

main().finally(() => db.$disconnect());
