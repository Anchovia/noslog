"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import type { ExamMode } from "@/features/exams/types/exam-dashboard";

// 로딩 화면이 목록 코드와 자켓 데이터를 받지 않게 스켈레톤을 따로 둡니다.
export const MODES: { mode: ExamMode; title: string }[] = [
    { mode: "basic", title: "BASIC" },
    { mode: "recital", title: "RECITAL" },
    { mode: "event", title: "EVENT" },
];

// 구역마다 지금 열린 검정 수는 어림입니다. 실제도 마지막 줄이 덜 차므로 열 수의 배수로 맞추지 않습니다.
const SKELETON_TILES: Record<ExamMode, number> = {
    basic: 10,
    recital: 10,
    event: 8,
};

export function ExamListSkeleton() {
    const t = useTranslations();
    return (
        <div className="nl-exam-list" aria-busy="true">
            <LoadingStatus label={t("common.loading")} />
            {MODES.map(({ mode, title }) => (
                <section key={mode} className="nl-exam-list__group">
                    <h2 className="nl-section-title">{title}</h2>
                    <ul className="nl-exam-list__grid" aria-hidden="true">
                        {Array.from(
                            { length: SKELETON_TILES[mode] },
                            (_, index) => (
                                <li key={index}>
                                    <div className="nl-exam-tile">
                                        <span className="nl-exam-tile__head">
                                            <SkeletonText
                                                className="nl-entity-title"
                                                width="l"
                                            />
                                        </span>
                                    </div>
                                </li>
                            )
                        )}
                    </ul>
                </section>
            ))}
        </div>
    );
}
