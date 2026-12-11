import { Globe } from "lucide-react";
import Image from "next/image";

import { useTranslations } from "@/components/i18n/locale-provider";

/** 국기 칸은 16(기본)과 24(large, 프로필 이름 옆)입니다. 그림 높이는 칸의 3/4입니다. */
export default function CountryMarker({
    country,
    size,
}: {
    country: string;
    size?: "large";
}) {
    const t = useTranslations();
    const flag = country === "ko-KR" ? "kr" : country === "ja-JP" ? "jp" : null;
    const label = t(
        flag === "kr"
            ? "country.korea"
            : flag === "jp"
              ? "country.japan"
              : "rankings.region.other"
    );
    return (
        <span className="nl-country-marker" data-size={size}>
            {flag ? (
                <Image
                    src={`/flags/${flag}.png`}
                    alt={label}
                    width={size === "large" ? 24 : 16}
                    height={size === "large" ? 18 : 12}
                />
            ) : (
                <Globe role="img" aria-label={label} />
            )}
        </span>
    );
}
