import { ProfileRecordsTabSkeleton } from "@/features/profile/components/profile-loading";

// 기록 탭 불러오기에서는 머리와 탭은 그대로 두고 내용 자리만 스켈레톤으로 둡니다.
export default function Loading() {
    return <ProfileRecordsTabSkeleton />;
}
