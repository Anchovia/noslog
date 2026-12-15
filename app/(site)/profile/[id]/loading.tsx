import { ProfileLoadingForTab } from "@/features/profile/components/profile-loading";

// 프로필을 불러오는 동안은 개요나 탭 주소를 바로 열어도 그 탭에 맞는 스켈레톤을 보여 줍니다(features/profile/components/profile-loading.tsx)
export default function Loading() {
    return <ProfileLoadingForTab />;
}
