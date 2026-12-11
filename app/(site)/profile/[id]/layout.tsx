import { notFound } from "next/navigation";
import { Suspense } from "react";

import PageContainer from "@/components/layout/page-container";
import { ProfileHeaderSkeleton } from "@/features/profile/components/profile-loading";
import ProfileShell from "@/features/profile/components/profile-shell";
import { profileIdSchema } from "@/features/profile/schemas/public-profile-schema";

/**
 * 프로필 틀에서 머리와 구역 탭은 여기서 한 번만 그리고 탭 내용(개요, 업적 ...)은 각 페이지가 그립니다.
 * 탭을 옮겨도 머리는 그대로 두고 내용 자리만 그 탭의 스켈레톤으로 바뀝니다.
 */
export default async function ProfileIdLayout({
    params,
    children,
}: {
    params: Promise<{ id: string }>;
    children: React.ReactNode;
}) {
    const { id: rawId } = await params;
    const id = profileIdSchema.safeParse(rawId);
    if (!id.success) notFound();
    return (
        <PageContainer className="nl-profile">
            <Suspense fallback={<ProfileHeaderSkeleton />}>
                <ProfileShell id={id.data} />
            </Suspense>
            {children}
        </PageContainer>
    );
}
