import type { Graphics } from "pixi.js";

import type { ChartNote } from "@/lib/chart-pattern/schema";
import { EDITOR_COLORS, hexToNumber } from "@/lib/chart-pattern/stageColors";

/** 격자 밖 노트 표시 색은 경고 표시색입니다. 선택(노랑)과 충돌(빨강)과 구분되는 점선입니다. */
const OFF_GRID_COLOR = hexToNumber(EDITOR_COLORS.warning);
const DASH = 4;
const GAP = 3;

/** 점선 다각형(닫힘)을 그립니다. Pixi에는 점선 획이 없어 변마다 잘라 그립니다. */
function dashedPolygon(graphics: Graphics, points: number[]) {
    for (let index = 0; index < points.length; index += 2) {
        const x1 = points[index];
        const y1 = points[index + 1];
        const x2 = points[(index + 2) % points.length];
        const y2 = points[(index + 3) % points.length];
        const length = Math.hypot(x2 - x1, y2 - y1);
        for (let start = 0; start < length; start += DASH + GAP) {
            const end = Math.min(start + DASH, length);
            graphics
                .moveTo(
                    x1 + ((x2 - x1) * start) / length,
                    y1 + ((y2 - y1) * start) / length
                )
                .lineTo(
                    x1 + ((x2 - x1) * end) / length,
                    y1 + ((y2 - y1) * end) / length
                );
        }
    }
    graphics.stroke({ color: OFF_GRID_COLOR, width: 2, alpha: 0.95 });
}

/** 시각 댓글 자리에는 캔버스 가로 전체에 같은 경고 표시색 점선 2px을 긋습니다. */
export function drawCommentLine(graphics: Graphics, width: number, y: number) {
    for (let start = 0; start < width; start += DASH + GAP) {
        graphics
            .moveTo(start, y + 0.5)
            .lineTo(Math.min(start + DASH, width), y + 0.5);
    }
    graphics.stroke({ color: OFF_GRID_COLOR, width: 2, alpha: 0.95 });
}

/** 스냅 확인에 걸린 노트 머리 바깥 2px 점선입니다(에디터 노트 머리와 같은 육각형입니다). */
export function drawOffGridMarker(
    graphics: Graphics,
    note: ChartNote,
    laneWidth: number,
    yForTick: (tick: number) => number
) {
    const centerY = yForTick(note.tick);
    const x = note.lane * laneWidth - 2;
    const width = note.width * laneWidth + 4;
    const height = 19;
    const y = centerY - height / 2;
    const bevel = Math.min(7, Math.max(2, height * 0.42, width * 0.05));
    dashedPolygon(graphics, [
        x,
        y,
        x + width,
        y,
        x + width + bevel,
        y + height / 2,
        x + width,
        y + height,
        x,
        y + height,
        x - bevel,
        y + height / 2,
    ]);
}
