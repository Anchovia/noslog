import { fileURLToPath, URL } from "node:url";

import { defineConfig } from "vitest/config";

// unit(노드)과 db(로컬 Postgres, TEST_DATABASE_URL이 있을 때만) 두 프로젝트입니다. npm test는 둘 다 돌립니다.
// 스토리북은 vitest.storybook.config.ts로 따로 둡니다. 그 플러그인이 Next의 .env를 프로세스에 읽어 들입니다.
const databaseTests = "tests/**/*-database.test.ts";

export default defineConfig({
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./", import.meta.url)),
        },
    },
    test: {
        environment: "node",
        setupFiles: ["./tests/setup.ts"],
        clearMocks: true,
        projects: [
            {
                extends: true,
                test: {
                    name: "unit",
                    include: ["tests/**/*.test.ts"],
                    exclude: [databaseTests],
                },
            },
            {
                extends: true,
                test: {
                    name: "db",
                    include: [databaseTests],
                    // 같은 DB를 나눠 쓰므로 파일을 차례로 돌립니다.
                    fileParallelism: false,
                },
            },
        ],
    },
});
