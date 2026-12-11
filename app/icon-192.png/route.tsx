import { createBrandIcon } from "@/lib/metadata/brand-image";

export const dynamic = "force-static";

// 설치 아이콘 192 입니다(web.dev 설치 기준은 192 와 512 필수입니다). 512 는 app/icon에 있습니다.
export function GET() {
    return createBrandIcon(192);
}
