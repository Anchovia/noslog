export const DIFFICULTIES = ["Normal", "Hard", "Expert", "Real"] as const;
export const DIFFICULTY_KEYS = ["normal", "hard", "expert", "real"] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];
export type DifficultyKey = (typeof DIFFICULTY_KEYS)[number];

export const DIFFICULTY_ORDER: Record<Difficulty, number> = {
    Normal: 0,
    Hard: 1,
    Expert: 2,
    Real: 3,
};

/** 난이도 이름(소문자)별 글자색 클래스입니다. 클래스 이름은 Tailwind가 소스 글자로 읽으니 글자 그대로 둡니다. */
export const DIFFICULTY_TEXT_COLORS: Record<string, string> = {
    normal: "text-nl-difficulty-normal",
    hard: "text-nl-difficulty-hard",
    expert: "text-nl-difficulty-expert",
    real: "text-nl-difficulty-real",
};

export function difficultyKey(difficulty: Difficulty): DifficultyKey {
    return difficulty.toLowerCase() as DifficultyKey;
}

// 주소의 난이도(소문자 등)를 채보 난이도 값으로 바꿉니다. 난이도는 enum이라 대소문자 무시 조회를 못 합니다.
export function parseChartDifficulty(value: string): Difficulty | undefined {
    const lower = value.toLowerCase();
    return DIFFICULTIES.find(
        (difficulty) => difficulty.toLowerCase() === lower
    );
}
