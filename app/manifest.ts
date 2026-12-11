import type { MetadataRoute } from "next";

// 색은 바탕 토큰 surface/canvas(#000000)이고 아이콘은 192, 512와 maskable입니다.
// 로고 원은 지름 68%라 maskable 안전 영역(지름 80%) 안에 들어가므로 512를 그대로 maskable로도 씁니다.
export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "NosLog",
        short_name: "NosLog",
        description: "NOSTALGIA 플레이 기록·랭킹·서열 아카이브",
        start_url: "/",
        display: "standalone",
        background_color: "#000000",
        theme_color: "#000000",
        lang: "ko",
        icons: [
            {
                src: "/icon-192.png",
                sizes: "192x192",
                type: "image/png",
                purpose: "any",
            },
            {
                src: "/icon",
                sizes: "512x512",
                type: "image/png",
                purpose: "any",
            },
            {
                src: "/icon",
                sizes: "512x512",
                type: "image/png",
                purpose: "maskable",
            },
        ],
    };
}
