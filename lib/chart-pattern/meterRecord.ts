/**
 * 곡별 변박 기록이며 키는 악곡 index 입니다. 단계는 ノスしるべ, BEMANI wiki, 나무위키 공략 글에서 박자표 변화를 말한 문장으로 정했습니다.
 * 한 구간만(一部, 一瞬, 〜地帯)이면 적음, 여러 번이나 홀수 박자 구간이나 用語集 変拍子 収録曲이면 보통, 곡 내내 자주면 많음입니다.
 * 박자를 확인한 곡만 적고, 나머지는 채보의 BPM과 박자표로 계산합니다.
 * sources는 단계를 정한 글이나 확인한 사람입니다.
 */
import record from "./meterRecord.json";
import type { MeterLevel } from "./patternMetrics";

const levels: Record<string, { level: number }> = record;

export function songMeterLevel(musicIndex: string): MeterLevel | null {
    return (levels[musicIndex]?.level as MeterLevel | undefined) ?? null;
}
