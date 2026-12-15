import { defineConfig, devices } from "@playwright/test";

// e2e는 운영 빌드(next start)를 3100 포트에서 검사합니다. 사용자가 켜 둔 localhost:3000 개발 서버로는 가지 않습니다.
// 로컬은 AGENTS.md 절차대로 리포 밖 복사본에서 3100 서버를 먼저 띄웁니다. CI는 아래 webServer가 띄웁니다.
const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
    testDir: "./e2e",
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    // 재시도로 통과하면 리포트에 flaky로 남습니다. 흔들림을 숨기는 장치로 쓰지 않습니다.
    retries: process.env.CI ? 1 : 0,
    workers: process.env.CI ? 3 : undefined,
    reporter: process.env.CI
        ? [["list"], ["github"], ["html", { open: "never" }]]
        : [["list"], ["html", { open: "never" }]],
    use: {
        baseURL: baseUrl,
        trace: "on-first-retry",
        screenshot: "only-on-failure",
        locale: "ko-KR",
        timezoneId: "Asia/Seoul",
    },
    expect: {
        timeout: 10_000,
    },
    // 모바일 한 폭을 씁니다. 다른 폭이 필요한 스펙은 setViewportSize로 폭을 스스로 바꿉니다.
    projects: [
        {
            name: "mobile-chromium",
            use: {
                ...devices["Desktop Chrome"],
                viewport: { width: 390, height: 844 },
            },
        },
    ],
    webServer: process.env.CI
        ? {
              command: "npm run start -- -p 3100",
              url: baseUrl,
              reuseExistingServer: false,
              timeout: 120_000,
          }
        : undefined,
});
