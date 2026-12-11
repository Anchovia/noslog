export type ExamGradeMode = "basic" | "recital";
export type ExamTier = "low" | "mid" | "high" | "top" | "peak";

export function isExamGrade(exam: number | null | undefined): exam is number {
    return typeof exam === "number" && exam >= 1 && exam <= 10;
}

// 검정 명판의 금속 사다리입니다. 10~8 은 흑연, 7~5 는 브론즈, 4~3 은 실버, 2 는 골드, 1 은 흑단과 금박입니다.
export function getExamTier(exam: number): ExamTier {
    return exam === 1
        ? "peak"
        : exam === 2
          ? "top"
          : exam <= 4
            ? "high"
            : exam <= 7
              ? "mid"
              : "low";
}

export interface ExamAchievementGrade {
    exam: { mode: string; grade: number | null };
}

// 합격 기록에서 급수를 읽을 때 쓰는 select 입니다. 프로필, 랭킹, 검정 자격 판정이 같은 모양을 받습니다.
export const examAchievementGradeSelect = {
    select: { exam: { select: { mode: true, grade: true } } },
} as const;

/**
 * 모드별 가장 좋은 합격 급수입니다. 급수는 10 에서 1 로 올라가므로 숫자가 가장 작은 값입니다.
 * 합격 기록(관리자가 승인한 검정 인증)이 유일한 출처이며, 없으면 null 입니다.
 */
export function getBestExamGrade(
    achievements: readonly ExamAchievementGrade[],
    mode: ExamGradeMode
): number | null {
    let best: number | null = null;
    for (const { exam } of achievements) {
        if (exam.mode !== mode || exam.grade === null) continue;
        if (!Number.isInteger(exam.grade) || exam.grade < 1 || exam.grade > 10)
            continue;
        if (best === null || exam.grade < best) best = exam.grade;
    }
    return best;
}

export function getBestExamGrades(
    achievements: readonly ExamAchievementGrade[]
) {
    return {
        exam_basic: getBestExamGrade(achievements, "basic"),
        exam_recital: getBestExamGrade(achievements, "recital"),
    };
}
