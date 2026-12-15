// 클리어 마크 판정 한 곳입니다. 화면, 서버, 내보내기 이미지가 같은 식을 씁니다.
// fc_type은 공식 램프입니다. 0은 없음, 1은 NEAR 섞인 풀콤보(노란 F이며 FC로 세지 않습니다), 2는 풀콤보, 3은 Perfect입니다.
// SQL로 세는 곳(업적 집계, 탐색 필터)은 같은 식을 SQL로 씁니다.

/** Pianist는 Perfect 램프이거나 100만 점입니다. */
export function isPianist(fcType: number, score: number) {
    return fcType === 3 || score >= 1_000_000;
}

/** 풀콤보 램프(무지개 F 이상)입니다. NEAR 섞인 풀콤보(1)는 세지 않습니다. */
export function hasFullComboLamp(fcType: number) {
    return fcType >= 2;
}
