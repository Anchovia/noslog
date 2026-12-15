import PublicProfilePage from "@/features/profile/components/public-profile-page";
import { hideProfileScores } from "@/features/profile/server/score-visibility";
import type { ProfileUser } from "@/features/profile/types/profile";

/** 점수가 비공개인 프로필을 남이 볼 때 탭 주소마다 같이 보여 주는 잠금 화면입니다. */
export default function ProfileScoresLocked({ user }: { user: ProfileUser }) {
    return (
        <PublicProfilePage
            user={hideProfileScores(user)}
            isOwner={false}
            scoresHidden
            overview={null}
            initialBest={null}
            initialRecent={null}
            initialProgress={null}
        />
    );
}
