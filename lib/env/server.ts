import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

const postgresUrl = z.url().refine(
    (value) => {
        const protocol = new URL(value).protocol;
        return protocol === "postgres:" || protocol === "postgresql:";
    },
    { message: "DATABASE_URL must use the postgres or postgresql protocol" }
);

const optionalSecret = z.string().trim().min(1).optional();

export const serverEnv = createEnv({
    server: {
        DATABASE_URL: postgresUrl,
        DATABASE_EXPECTED_HOST: z.string().trim().min(1).optional(),
        COOKIE_PASSWORD: z.string().min(32),
        BOOKMARKLET_SECRET: z.string().min(32),
        APP_URL: z.url().optional(),
        DISCORD_CLIENT_ID: optionalSecret,
        DISCORD_CLIENT_SECRET: optionalSecret,
        DISCORD_REDIRECT_URI: z.url().optional(),
        BLOB_READ_WRITE_TOKEN: optionalSecret,
        PRIVATE_BLOB_READ_WRITE_TOKEN: optionalSecret,
        CRON_SECRET: z.string().min(32).optional(),
        GOOGLE_SITE_VERIFICATION: optionalSecret,
        X_BEARER_TOKEN: optionalSecret,
        OFFICIAL_X_SYNC_SECRET: z.string().min(32).optional(),
        GEMINI_API_KEY: optionalSecret,
        VERCEL_ENV: z.enum(["development", "preview", "production"]).optional(),
        // 뮤즈캣 연동 모드입니다. 비우면 기존 오락실 화면을 그대로 쓰고, mock은 흉내 데이터를, live는 실제 뮤즈캣을 씁니다.
        MUSECAT_MODE: z.enum(["mock", "live"]).optional(),
        MUSECAT_API_ORIGIN: z.url().optional(),
        MUSECAT_WEB_ORIGIN: z.url().optional(),
        // 뮤즈캣이 발급한 기록 무효화 키(PARTNER_TO_MUSECAT_KEY)입니다.
        MUSECAT_PARTNER_KEY: optionalSecret,
        // NosLog가 뮤즈캣 앱으로 등록돼 받은 값입니다(A 방향, live). 토큰 암호화 키는 32바이트 base64입니다.
        MUSECAT_CLIENT_ID: optionalSecret,
        MUSECAT_CLIENT_SECRET: optionalSecret,
        MUSECAT_REDIRECT_URI: z.url().optional(),
        MUSECAT_TOKEN_KEY: optionalSecret,
        // 공지, 이벤트, 공식 X 새 글을 자동으로 올릴 채널입니다. 비우면 그 채널에는 보내지 않습니다.
        DISCORD_WEBHOOK_URL: z
            .url()
            .refine(
                (value) =>
                    /^https:\/\/(?:discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(
                        value
                    ),
                { message: "DISCORD_WEBHOOK_URL must be a Discord webhook url" }
            )
            .optional(),
        // 운영자 전용 채널에 관리자가 처리할 일의 새 건을 알립니다. 형식은 위와 같고 비우면 보내지 않습니다.
        DISCORD_ADMIN_WEBHOOK_URL: z
            .url()
            .refine(
                (value) =>
                    /^https:\/\/(?:discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(
                        value
                    ),
                {
                    message:
                        "DISCORD_ADMIN_WEBHOOK_URL must be a Discord webhook url",
                }
            )
            .optional(),
        X_CLIENT_ID: optionalSecret,
        X_CLIENT_SECRET: optionalSecret,
        X_TOKEN_KEY: optionalSecret,
    },
    runtimeEnv: {
        DATABASE_URL: process.env.DATABASE_URL,
        DATABASE_EXPECTED_HOST: process.env.DATABASE_EXPECTED_HOST,
        COOKIE_PASSWORD: process.env.COOKIE_PASSWORD,
        BOOKMARKLET_SECRET: process.env.BOOKMARKLET_SECRET,
        APP_URL: process.env.APP_URL,
        DISCORD_CLIENT_ID: process.env.DISCORD_CLIENT_ID,
        DISCORD_CLIENT_SECRET: process.env.DISCORD_CLIENT_SECRET,
        DISCORD_REDIRECT_URI: process.env.DISCORD_REDIRECT_URI,
        BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
        PRIVATE_BLOB_READ_WRITE_TOKEN:
            process.env.PRIVATE_BLOB_READ_WRITE_TOKEN,
        CRON_SECRET: process.env.CRON_SECRET,
        GOOGLE_SITE_VERIFICATION: process.env.GOOGLE_SITE_VERIFICATION,
        X_BEARER_TOKEN: process.env.X_BEARER_TOKEN,
        OFFICIAL_X_SYNC_SECRET: process.env.OFFICIAL_X_SYNC_SECRET,
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        VERCEL_ENV: process.env.VERCEL_ENV,
        MUSECAT_MODE: process.env.MUSECAT_MODE,
        MUSECAT_API_ORIGIN: process.env.MUSECAT_API_ORIGIN,
        MUSECAT_WEB_ORIGIN: process.env.MUSECAT_WEB_ORIGIN,
        MUSECAT_PARTNER_KEY: process.env.MUSECAT_PARTNER_KEY,
        MUSECAT_CLIENT_ID: process.env.MUSECAT_CLIENT_ID,
        MUSECAT_CLIENT_SECRET: process.env.MUSECAT_CLIENT_SECRET,
        MUSECAT_REDIRECT_URI: process.env.MUSECAT_REDIRECT_URI,
        MUSECAT_TOKEN_KEY: process.env.MUSECAT_TOKEN_KEY,
        DISCORD_WEBHOOK_URL: process.env.DISCORD_WEBHOOK_URL,
        DISCORD_ADMIN_WEBHOOK_URL: process.env.DISCORD_ADMIN_WEBHOOK_URL,
        X_CLIENT_ID: process.env.X_CLIENT_ID,
        X_CLIENT_SECRET: process.env.X_CLIENT_SECRET,
        X_TOKEN_KEY: process.env.X_TOKEN_KEY,
    },
    emptyStringAsUndefined: true,
});

const discordValues = [
    serverEnv.DISCORD_CLIENT_ID,
    serverEnv.DISCORD_CLIENT_SECRET,
    serverEnv.DISCORD_REDIRECT_URI,
];

if (discordValues.some(Boolean) && !discordValues.every(Boolean)) {
    throw new Error(
        "DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, and DISCORD_REDIRECT_URI must be configured together"
    );
}

// 흉내 데이터가 운영 화면과 협업 기록에 섞이지 않도록 운영 배포에서는 시작하지 않습니다.
// 배포 주소(VERCEL_URL)가 있을 때만 봅니다. 로컬 빌드는 내려받은 .env.production.local의 VERCEL_ENV와
// 개발용 .env의 mock을 함께 읽어서 배포가 아닌데도 멈추게 됩니다.
if (
    process.env.VERCEL_URL &&
    serverEnv.VERCEL_ENV === "production" &&
    serverEnv.MUSECAT_MODE === "mock"
) {
    throw new Error(
        "MUSECAT_MODE=mock cannot be used when VERCEL_ENV is production"
    );
}

// 없으면 OAuth issuer를 요청 헤더에서 만들게 됩니다. 위와 같은 이유로 배포 주소가 있을 때만 봅니다.
if (
    process.env.VERCEL_URL &&
    serverEnv.VERCEL_ENV === "production" &&
    !serverEnv.APP_URL
) {
    throw new Error("APP_URL is required when VERCEL_ENV is production");
}

if (serverEnv.DATABASE_EXPECTED_HOST) {
    const actualHost = new URL(serverEnv.DATABASE_URL).hostname;
    if (actualHost !== serverEnv.DATABASE_EXPECTED_HOST) {
        throw new Error(
            `DATABASE_URL host mismatch: expected ${serverEnv.DATABASE_EXPECTED_HOST}, received ${actualHost}`
        );
    }
}
