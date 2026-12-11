"use client";

import {
    QueryClient,
    QueryClientProvider,
    isServer,
} from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { type ReactNode, useEffect } from "react";

import { onSessionEnded } from "@/lib/session-broadcast";

const ONE_HOUR_MS = 60 * 60 * 1000;

function createQueryClient() {
    return new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: ONE_HOUR_MS,
                // 서버는 요청마다 새 클라이언트를 만듭니다. 유한한 gcTime은 정리 타이머가 요청 객체를 그 시간만큼 붙잡게 합니다.
                gcTime: isServer ? Infinity : ONE_HOUR_MS,
                retry: 1,
                refetchOnWindowFocus: false,
            },
        },
    });
}

let browserQueryClient: QueryClient | undefined;

function getQueryClient() {
    if (isServer) return createQueryClient();

    browserQueryClient ??= createQueryClient();
    return browserQueryClient;
}

export function AppProviders({ children }: { children: ReactNode }) {
    const queryClient = getQueryClient();

    // 다른 탭에서 로그아웃하거나 탈퇴했으면 이 탭의 캐시를 버리고 새 문서로 다시 엽니다.
    useEffect(
        () =>
            onSessionEnded(() => {
                queryClient.clear();
                window.location.reload();
            }),
        [queryClient]
    );

    return (
        <QueryClientProvider client={queryClient}>
            {children}
            {process.env.NODE_ENV === "development" ? (
                <ReactQueryDevtools initialIsOpen={false} />
            ) : null}
        </QueryClientProvider>
    );
}
