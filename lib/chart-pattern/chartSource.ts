/**
 * 공개 채보가 영상에서 추출됐는지 판정합니다. 공개 버전까지 이어진 채보 줄기에 영상 추출 버전이 있는지 봅니다.
 *
 * 관리자 에디터는 공개 뒤에도 공개본을 이어 고치므로 한 줄기지만, 유저 기여 채보(kind contribution)는
 * 초안을 연 순간의 공개본(기준 버전)에서 갈라져 나옵니다. 그 사이 관리자 초안에만 있던 영상 추출 버전은
 * 공개 채보의 조상이 아니고, 빈 채보에서 시작한 기여 채보는 영상 추출과 관계없습니다.
 */
export interface ChartSourceRevision {
    number: number;
    kind: string;
    /** 기여 채보의 기준 공개 버전입니다. 빈 채보에서 시작했으면 null입니다. */
    baseRevision?: number | null;
}

/** 기여 버전 메시지 끝에 가운뎃점과 기준 v18 또는 새 채보를 붙입니다. 공개할 때 남기는 형식입니다. */
export function contributionRevisionMessage(
    draftId: number,
    baseRevision: number | null
) {
    return `기여 초안 #${draftId} · ${
        baseRevision === null ? "새 채보" : `기준 v${baseRevision}`
    }`;
}

export function contributionBaseRevision(message: string | null) {
    const match = message?.match(/ · 기준 v(\d+)$/);
    return match ? Number(match[1]) : null;
}

export function isExtractedChart(
    publishedRevision: number,
    revisions: readonly ChartSourceRevision[]
): boolean {
    const sorted = [...revisions].sort((a, b) => b.number - a.number);
    let upper: number | null = publishedRevision;
    while (upper !== null) {
        const top: number = upper;
        const contribution = sorted.find(
            (revision) =>
                revision.kind === "contribution" && revision.number <= top
        );
        const floor = contribution?.number ?? 0;
        if (
            sorted.some(
                (revision) =>
                    revision.kind === "vid2bmap" &&
                    revision.number > floor &&
                    revision.number <= top
            )
        )
            return true;
        if (!contribution) return false;
        const base = contribution.baseRevision ?? null;
        // 기준 버전은 기여 버전보다 앞섭니다. 잘못된 값이면 멈춥니다.
        upper = base !== null && base < contribution.number ? base : null;
    }
    return false;
}
