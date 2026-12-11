import { ProfileActivityTabSkeleton } from "@/features/profile/components/profile-loading";

// 활동 탭 불러오기에서는 머리와 탭은 그대로 두고 내용 자리만 그립니다.
export default function Loading() {
    return <ProfileActivityTabSkeleton />;
}
