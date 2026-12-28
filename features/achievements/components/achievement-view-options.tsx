import { Grid3x3, LayoutGrid, List } from "lucide-react";

import type { useTranslations } from "@/components/i18n/locale-provider";

/** 업적 보기 전환의 선택지입니다. 업적 화면과 스켈레톤이 함께 씁니다. */
export function achievementViewOptions(
    phone: boolean,
    t: ReturnType<typeof useTranslations>
) {
    return phone
        ? [
              {
                  value: "small" as const,
                  label: t("discovery.list"),
                  icon: <List aria-hidden />,
              },
              {
                  value: "dense" as const,
                  label: t("discovery.denseGrid"),
                  icon: <Grid3x3 aria-hidden />,
              },
          ]
        : [
              {
                  value: "list" as const,
                  label: t("discovery.list"),
                  icon: <List aria-hidden />,
              },
              {
                  value: "small" as const,
                  label: t("discovery.grid"),
                  icon: <LayoutGrid aria-hidden />,
              },
              {
                  value: "dense" as const,
                  label: t("discovery.denseGrid"),
                  icon: <Grid3x3 aria-hidden />,
              },
          ];
}
