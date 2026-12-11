"use client";

import {
    checkNickname,
    completeOnboarding,
} from "@/app/(auth)/onboarding/actions";

import type { OnboardingFormViewProps } from "./onboarding-form-view";
import OnboardingFormView from "./onboarding-form-view";

export type OnboardingFormProps = Omit<
    OnboardingFormViewProps,
    "submitAction" | "checkAction"
> & {
    submitAction?: OnboardingFormViewProps["submitAction"];
    checkAction?: OnboardingFormViewProps["checkAction"];
};

/** 실제 Server Action을 연결하는 입구입니다. 화면과 검증은 View와 Storybook에서 같은 부품을 씁니다. */
export default function OnboardingForm({
    submitAction = completeOnboarding,
    checkAction = checkNickname,
    ...props
}: OnboardingFormProps) {
    return (
        <OnboardingFormView
            {...props}
            submitAction={submitAction}
            checkAction={checkAction}
        />
    );
}
