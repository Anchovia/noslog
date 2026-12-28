import { logout } from "@/app/(site)/profile/[id]/actions";
import { getOnboardingPageData } from "@/features/auth/server/onboarding-page-service";
import OnboardingForm from "@/features/profile/components/onboarding-form";
import { getServerI18n } from "@/lib/i18n/server";

import AuthShell from "./auth-shell";

export default async function OnboardingPage() {
    const data = await getOnboardingPageData();
    const { t, locale } = await getServerI18n();
    return (
        <AuthShell onboarding>
            {/* 머리와 연결된 계정은 단계마다 바뀌므로 폼이 그립니다. */}
            <OnboardingForm
                account={{
                    avatar: data.avatar,
                    displayName: data.displayName,
                }}
            />
            <form action={logout.bind(null, locale)} className="nl-auth-logout">
                <button type="submit" className="nl-control nl-link">
                    {t("onboarding.logoutBrowse")}
                </button>
            </form>
        </AuthShell>
    );
}
