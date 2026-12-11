"use client";

import useMediaQuery from "@/lib/hooks/use-media-query";

// 셸 모드는 뷰포트를 따르고, 가운데 정렬된 내용은 1200px로 제한합니다.
export default function useWideLayout() {
    return useMediaQuery("(min-width: 1056px)");
}
