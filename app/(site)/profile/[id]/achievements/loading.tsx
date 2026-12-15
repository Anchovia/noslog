import { ProfileAchievementsTabSkeleton } from "@/features/profile/components/profile-loading";

// 업적 탭 불러오기에서는 머리와 탭은 그대로 두고 내용 자리만 채웁니다.
export default function Loading() {
    return <ProfileAchievementsTabSkeleton />;
}
