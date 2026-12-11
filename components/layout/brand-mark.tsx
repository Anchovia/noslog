import {
    BRAND_MARK_CAT_PATH,
    BRAND_MARK_CIRCLE,
    BRAND_MARK_SIZE,
} from "@/lib/metadata/brand-mark";

/**
 * NosLog 아이콘은 채운 원 안에 앉은 고양이입니다. 앱 아이콘과 탭 아이콘과 같은 마크입니다.
 * 크기는 감싼 칸이 정하고, 원은 로고 색, 고양이는 바탕색입니다(layout.css `nl-brand-mark`). 이름은 곁의 글자 NosLog가 맡으므로 장식으로 둡니다.
 */
export default function BrandMark() {
    return (
        <svg
            className="nl-brand-mark"
            viewBox={`0 0 ${BRAND_MARK_SIZE} ${BRAND_MARK_SIZE}`}
            aria-hidden="true"
            focusable="false"
        >
            <circle
                className="nl-brand-mark__circle"
                cx={BRAND_MARK_CIRCLE.cx}
                cy={BRAND_MARK_CIRCLE.cy}
                r={BRAND_MARK_CIRCLE.r}
            />
            <path
                className="nl-brand-mark__cat"
                fillRule="evenodd"
                d={BRAND_MARK_CAT_PATH}
            />
        </svg>
    );
}
