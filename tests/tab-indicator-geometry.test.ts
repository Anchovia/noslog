import { describe, expect, it } from "vitest";

import { indicatorGeometry } from "@/lib/hooks/use-tab-indicator";

describe("tab indicator geometry", () => {
    it("keeps measured values when the row is not scaled", () => {
        expect(
            indicatorGeometry(
                { left: 20, width: 300 },
                { left: 20, width: 150 },
                300,
                0
            )
        ).toEqual({ x: 0, width: 150 });
    });

    it("converts back to layout values while the dialog is scaled up", () => {
        // 대화상자가 1.3 배로 나타나는 동안 상자 값이 1.3 배로 잰다
        const scale = 1.3;
        const result = indicatorGeometry(
            { left: 10, width: 300 * scale },
            { left: 10 + 150 * scale, width: 150 * scale },
            300,
            0
        );
        expect(result.x).toBeCloseTo(150, 5);
        expect(result.width).toBeCloseTo(150, 5);
    });

    it("adds the row scroll offset", () => {
        expect(
            indicatorGeometry(
                { left: 0, width: 200 },
                { left: 120, width: 100 },
                200,
                40
            )
        ).toEqual({ x: 160, width: 100 });
    });
});
