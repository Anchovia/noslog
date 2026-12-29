import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

const eslint = new ESLint();
const rule = "noslog/boundaries";
const ruleId = "@typescript-eslint/consistent-type-imports";
async function violations(source: string, filePath: string) {
    const [result] = await eslint.lintText(source, { filePath });
    return result.messages.filter(({ ruleId }) => ruleId === rule);
}

beforeAll(async () => {
    // 규칙별 검사 밖에서 실제 설정과 플러그인을 먼저 불러옵니다.
    await eslint.calculateConfigForFile("lib/boundary-example.ts");
}, 30_000);

describe("architecture boundaries", () => {
    it("rejects upward imports and re-exports from infrastructure", async () => {
        for (const source of [
            'export { default as Button } from "@/components/ui/button";',
            'export * from "@/features/music/api/music-detail";',
            'export const load = () => import("@/components/ui/button");',
            'export { default as Button } from "../components/ui/button";',
        ]) {
            expect(
                await violations(source, "lib/boundary-example.ts")
            ).toHaveLength(1);
        }
    });
    it("rejects feature imports of route implementations and private folders", async () => {
        for (const source of [
            'export { default as Page } from "@/app/(site)/profile/[id]/page";',
            'export { Thing } from "@/app/music/_components/thing";',
        ]) {
            expect(
                await violations(
                    source,
                    "features/music/components/boundary-example.tsx"
                )
            ).toHaveLength(1);
        }
    });
    it("keeps database access in domain server modules", async () => {
        for (const filePath of [
            "app/admin/example/page.tsx",
            "features/music/components/boundary-example.tsx",
        ]) {
            expect(
                await violations(
                    'import db from "@/lib/db"; export default db;',
                    filePath
                )
            ).toHaveLength(1);
        }
        for (const filePath of [
            "features/music/server/boundary-example.ts",
            "lib/services/boundary-example.ts",
        ]) {
            expect(
                await violations(
                    'import db from "@/lib/db"; export default db;',
                    filePath
                )
            ).toEqual([]);
        }
    });
    it("allows private helpers inside their owning route", async () => {
        expect(
            await violations(
                'export { Thing } from "@/app/music/_components/thing";',
                "app/music/page.tsx"
            )
        ).toEqual([]);
    });
    it("allows real Server Action modules as Next.js client entry points", async () => {
        expect(
            await violations(
                '"use client"; export { saveProfile } from "@/app/(site)/settings/actions";',
                "features/settings/components/boundary-example.tsx"
            )
        ).toEqual([]);
    });
    it("rejects direct server code in clients but permits erased types", async () => {
        expect(
            await violations(
                '"use client"; export { getCachedProfileData } from "@/features/profile/server/public-profile-data";',
                "features/profile/components/boundary-example.tsx"
            )
        ).toHaveLength(1);
        expect(
            await violations(
                '"use client"; export type { getCachedProfileData } from "@/features/profile/server/public-profile-data";',
                "features/profile/components/boundary-example.tsx"
            )
        ).toEqual([]);
    });
    it("does not impose shared-UI import sorting on preserved editors", async () => {
        const config = await eslint.calculateConfigForFile(
            "components/admin/chart-pattern/chartEditor.tsx"
        );
        expect(config.rules["simple-import-sort/imports"]).toBeUndefined();
        expect(config.rules[rule]).toBeUndefined();
    });
});

describe("feature code-style enforcement", () => {
    it("rejects value imports that are only used as types", async () => {
        const [result] = await eslint.lintText(
            'import { Locale } from "@/lib/i18n/routing"; export type ExampleLocale = Locale;',
            { filePath: "features/profile/types/style-check.ts" }
        );

        expect(
            result.messages.some((message) => message.ruleId === ruleId)
        ).toBe(true);
    });

    it("accepts explicit type imports and real runtime imports", async () => {
        const [result] = await eslint.lintText(
            'import { z, type ZodType } from "zod"; export const exampleSchema = z.string(); export type ExampleSchema = ZodType;',
            { filePath: "features/profile/schemas/style-check.ts" }
        );

        expect(result.messages).toEqual([]);
    });

    it("does not extend the migration rule into the preserved viewer", async () => {
        const config = await eslint.calculateConfigForFile(
            "components/chart-pattern/style-check.tsx"
        );

        expect(config.rules[ruleId]).toBeUndefined();
    });

    it("enforces feature import sorting", async () => {
        const [result] = await eslint.lintText(
            'import { z } from "zod"; import { clsx } from "clsx"; export const example = clsx(z.string().parse("value"));',
            { filePath: "features/profile/schemas/style-check.ts" }
        );
        expect(
            result.messages.some(
                (message) => message.ruleId === "simple-import-sort/imports"
            )
        ).toBe(true);
    });

    it("rejects camelCase filenames and internal folders", async () => {
        for (const filePath of [
            "features/profile/components/ProfileCard.tsx",
            "features/profile/profileCards/card.tsx",
            "app/(publicSite)/layout.tsx",
        ]) {
            const [result] = await eslint.lintText("export {};", { filePath });
            expect(
                result.messages.filter(
                    (message) => message.ruleId === "noslog/filenames"
                )
            ).toHaveLength(1);
        }
    });

    it("accepts kebab names and preserves public routes and viewer names", async () => {
        for (const filePath of [
            "features/profile/components/profile-card.stories.tsx",
            "app/(site)/layout.tsx",
            "app/api/receivePlayerData/route.ts",
            "app/admin/drafts/[draftId]/page.tsx",
            "components/chart-pattern/ChartViewer.tsx",
        ]) {
            const [result] = await eslint.lintText("export {};", { filePath });
            expect(
                result.messages.filter(
                    (message) => message.ruleId === "noslog/filenames"
                )
            ).toEqual([]);
        }
    });
});
