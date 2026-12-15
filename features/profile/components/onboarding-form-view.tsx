"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";

import type {
    checkNickname,
    completeOnboarding,
} from "@/app/(auth)/onboarding/actions";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import BrandMark from "@/components/layout/brand-mark";
import ActionButton from "@/components/ui/action-button";
import Avatar from "@/components/ui/avatar";
import Button from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { fieldDescription, FormField, Input } from "@/components/ui/form-field";
import TermHelp from "@/components/ui/term-help";
import type {
    OnboardingFormValues,
    OnboardingValues,
} from "@/features/profile/schemas/profile-settings-schema";
import {
    createOnboardingFormData,
    createOnboardingSchema,
    ONBOARDING_PRIVACY_DEFAULTS,
    ONBOARDING_PRIVACY_KEYS,
    PROFILE_COUNTRIES,
} from "@/features/profile/schemas/profile-settings-schema";
import { PRIVACY_HELP } from "@/features/settings/schemas/settings-schema";
import { applyFormFieldErrors, applyFormRootError } from "@/lib/forms/errors";
import type { MessageKey } from "@/lib/i18n/messages";

/**
 * 가입 온보딩은 두 단계(e-amusement(KONAMI) 식)입니다. 1은 프로필(닉네임, 국가), 2는 공개 설정(항목별)입니다.
 * 닉네임은 칸을 떠날 때 쓸 수 있는지 미리 알려 줍니다(Discord 식). 국가는 미리 고르지 않습니다.
 * 저장은 마지막 단계의 계정 설정 완료 한 번에 합니다. 첫 단계 칸 오류가 돌아오면 첫 단계로 되돌아가 그 칸에 포커스를 줍니다.
 */
export interface OnboardingFormViewProps {
    /** 이미 인증된 계정의 표시 정보입니다. 인증 여부를 판단하거나 로그인하지 않습니다. */
    account: { avatar: string | null; displayName: string };
    /** 검증된 FormData를 저장합니다. 성공하면 실제 어댑터가 redirect하고 실패는 입력을 보존합니다. */
    submitAction: typeof completeOnboarding;
    /** 정규화 전 닉네임과 현재 언어를 확인합니다. 최종 고유성 검사는 저장 서버의 책임입니다. */
    checkAction: typeof checkNickname;
}

export default function OnboardingFormView({
    account,
    submitAction,
    checkAction,
}: OnboardingFormViewProps) {
    const locale = useLocale();
    const t = useTranslations();
    const href = useLocalizedHref();
    const schema = useMemo(() => createOnboardingSchema(t), [t]);
    const [step, setStep] = useState<1 | 2>(1);
    const heading = useRef<HTMLHeadingElement>(null);
    const moved = useRef(false);
    // 첫 단계로 되돌아갈 때 포커스할 칸입니다(저장 때 돌아온 오류)
    const refocus = useRef<"username" | "country" | null>(null);
    // 닉네임 미리 확인의 확인한 값과 결과입니다. 값이 바뀌면 지웁니다.
    const [nickname, setNickname] = useState<{
        value: string;
        available: boolean;
    } | null>(null);
    // 값이 A, B, A로 돌아와도 이전 A 요청은 최신 요청이 아닙니다.
    const nicknameRevision = useRef(0);
    const submitLock = useRef(false);
    useEffect(
        () => () => {
            nicknameRevision.current += 1;
        },
        []
    );
    const checking = useRef<{
        value: string;
        revision: number;
        promise: Promise<boolean>;
    } | null>(null);
    const {
        register,
        handleSubmit,
        setError,
        setFocus,
        clearErrors,
        trigger,
        getValues,
        formState: { errors, isSubmitting },
    } = useForm<OnboardingFormValues, unknown, OnboardingValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            username: "",
            country: undefined,
            ageConfirmed: false,
            termsAccepted: false,
            ...ONBOARDING_PRIVACY_DEFAULTS,
        },
    });
    const labels: Record<
        (typeof PROFILE_COUNTRIES)[number]["value"],
        MessageKey
    > = {
        "ko-KR": "onboarding.country.kr",
        "ja-JP": "onboarding.country.jp",
        global: "onboarding.country.global",
    };
    // 단계를 옮기면 새 단계 제목으로 포커스하고(첫 화면은 그대로 둡니다), 오류로 돌아왔으면 그 칸으로 갑니다.
    useEffect(() => {
        if (!moved.current) return;
        if (refocus.current) {
            setFocus(refocus.current);
            refocus.current = null;
            return;
        }
        heading.current?.focus();
    }, [step, setFocus]);

    async function checkNicknameNow(): Promise<boolean> {
        const value = getValues("username").trim();
        if (!value || !(await trigger("username"))) return false;
        if (nickname?.value === value) {
            // 칸 검사(trigger)가 앞서 붙인 이미 사용 중 오류를 지웠으므로 다시 붙입니다.
            if (!nickname.available)
                setError("username", {
                    message: t("onboarding.error.nicknameTaken"),
                });
            return nickname.available;
        }
        const revision = nicknameRevision.current;
        if (
            checking.current?.value === value &&
            checking.current.revision === revision
        )
            return checking.current.promise;
        const promise = (async () => {
            try {
                const result = await checkAction(value, locale);
                if (
                    nicknameRevision.current !== revision ||
                    getValues("username").trim() !== value
                )
                    return false;
                setNickname({ value, available: result.available });
                if (!result.available)
                    setError("username", { message: result.message });
                return result.available;
            } catch {
                // 현재 값의 확인 실패만 저장 단계로 넘깁니다. 오래된 실패는 무시합니다.
                return (
                    nicknameRevision.current === revision &&
                    getValues("username").trim() === value
                );
            } finally {
                if (
                    checking.current?.revision === revision &&
                    checking.current.value === value
                )
                    checking.current = null;
            }
        })();
        checking.current = { value, revision, promise };
        return promise;
    }

    async function next() {
        clearErrors("root");
        const valid = await trigger([
            "username",
            "country",
            "ageConfirmed",
            "termsAccepted",
        ]);
        if (!valid) {
            setFocus(
                !getValues("username").trim()
                    ? "username"
                    : !getValues("country")
                      ? "country"
                      : !getValues("ageConfirmed")
                        ? "ageConfirmed"
                        : "termsAccepted"
            );
            return;
        }
        if (!(await checkNicknameNow())) {
            setFocus("username");
            return;
        }
        moved.current = true;
        setStep(2);
    }
    async function submit(values: OnboardingValues) {
        clearErrors("root");
        try {
            const result = await submitAction(
                createOnboardingFormData(values, locale)
            );
            applyFormFieldErrors(setError, result.fieldErrors);
            if (result.fieldErrors?.username || result.fieldErrors?.country) {
                moved.current = true;
                refocus.current = result.fieldErrors?.username
                    ? "username"
                    : "country";
                setStep(1);
                return;
            }
            applyFormRootError(setError, result.message);
        } catch (error) {
            // 저장에 성공하면 서버가 redirect하고 Next는 이 호출을 redirect 오류로 거절한 채 이동합니다.
            // 실패로 알리지 않고 이동이 끝나기를 기다립니다.
            if (isRedirectError(error)) return;
            applyFormRootError(setError, t("onboarding.error.generic"));
        }
    }
    const nicknameField = register("username");
    const termsConsent = t("onboarding.termsConsent").split("{terms}");
    const nicknameOk =
        nickname?.available &&
        !errors.username &&
        nickname.value === getValues("username").trim();

    return (
        <>
            <div className="nl-auth-head">
                <span className="nl-auth-mark">
                    <BrandMark />
                </span>
                <div className="nl-auth-title">
                    <span className="nl-page-title">NosLog</span>
                    <h1 ref={heading} tabIndex={-1} className="nl-page-title">
                        {t(
                            step === 1 ? "onboarding.title" : "settings.privacy"
                        )}
                    </h1>
                </div>
                <p className="nl-metadata nl-muted">
                    {t("onboarding.step", {
                        current: String(step),
                        total: "2",
                    })}
                </p>
            </div>
            {step === 1 ? (
                <section
                    className="nl-auth-account"
                    aria-label={t("onboarding.connectedAccount")}
                >
                    <p className="nl-control nl-muted">
                        {t("onboarding.connectedAccount")}
                    </p>
                    <div className="nl-auth-account-row">
                        <Avatar src={account.avatar} size="medium" />
                        <p className="nl-body">{account.displayName}</p>
                    </div>
                </section>
            ) : null}
            <form
                className="nl-auth-form"
                onSubmit={async (event) => {
                    event.preventDefault();
                    // RHF 상태가 렌더되기 전의 연속 Enter/클릭도 같은 요청으로 묶습니다.
                    if (submitLock.current) return;
                    submitLock.current = true;
                    try {
                        if (step === 1) await next();
                        else await handleSubmit(submit)(event);
                    } finally {
                        submitLock.current = false;
                    }
                }}
                noValidate
                aria-busy={isSubmitting}
            >
                {step === 1 ? (
                    <>
                        <div>
                            <FormField
                                id="onboarding-nickname"
                                label={t("onboarding.nickname")}
                                help={t("onboarding.nicknameHelp")}
                                labelHelp={
                                    <TermHelp
                                        plain
                                        help
                                        icon={false}
                                        ariaLabel={t(
                                            "onboarding.nicknameDescription"
                                        )}
                                        description={t(
                                            "onboarding.nicknameDescription"
                                        )}
                                    >
                                        <Info
                                            className="nl-icon-small"
                                            aria-hidden
                                        />
                                    </TermHelp>
                                }
                                error={errors.username?.message}
                                success={
                                    nicknameOk
                                        ? t("onboarding.nicknameAvailable")
                                        : null
                                }
                            >
                                <Input
                                    id="onboarding-nickname"
                                    autoComplete="nickname"
                                    maxLength={20}
                                    placeholder={t(
                                        "onboarding.nicknamePlaceholder"
                                    )}
                                    aria-invalid={Boolean(errors.username)}
                                    aria-describedby={[
                                        fieldDescription(
                                            "onboarding-nickname",
                                            {
                                                help: true,
                                                error: Boolean(errors.username),
                                            }
                                        ),
                                        nicknameOk
                                            ? "onboarding-nickname-success"
                                            : null,
                                    ]
                                        .filter(Boolean)
                                        .join(" ")}
                                    readOnly={isSubmitting}
                                    {...nicknameField}
                                    onChange={(event) => {
                                        nicknameRevision.current += 1;
                                        setNickname(null);
                                        void nicknameField.onChange(event);
                                    }}
                                    onBlur={(event) => {
                                        void nicknameField.onBlur(event);
                                        void checkNicknameNow();
                                    }}
                                />
                            </FormField>
                        </div>
                        {/* 묶음 제목은 칸 라벨 모양에 간격 8로 둡니다(닉네임 라벨과 같게 합니다) */}
                        <fieldset
                            className="nl-radio-group nl-radio-group--field"
                            disabled={isSubmitting}
                        >
                            <legend className="nl-field__label">
                                {t("onboarding.country")}
                            </legend>
                            <div>
                                {PROFILE_COUNTRIES.map((country) => (
                                    <label
                                        key={country.value}
                                        className="nl-radio-group__option nl-control"
                                    >
                                        <input
                                            type="radio"
                                            value={country.value}
                                            aria-describedby={
                                                errors.country
                                                    ? "onboarding-region-error"
                                                    : undefined
                                            }
                                            {...register("country")}
                                        />
                                        <span>{t(labels[country.value])}</span>
                                    </label>
                                ))}
                            </div>
                            {errors.country ? (
                                <p
                                    id="onboarding-region-error"
                                    className="nl-field__help nl-field__error"
                                    role="alert"
                                >
                                    {errors.country.message}
                                </p>
                            ) : null}
                        </fieldset>
                        <fieldset
                            className="nl-radio-group nl-radio-group--field"
                            disabled={isSubmitting}
                        >
                            <legend className="nl-field__label">
                                {t("onboarding.termsGroup")}
                            </legend>
                            <div className="nl-auth-privacy">
                                <div>
                                    <Checkbox
                                        label={t("onboarding.ageConfirm")}
                                        disabled={isSubmitting}
                                        aria-invalid={Boolean(
                                            errors.ageConfirmed
                                        )}
                                        aria-describedby={
                                            errors.ageConfirmed
                                                ? "onboarding-age-error"
                                                : undefined
                                        }
                                        {...register("ageConfirmed")}
                                    />
                                    {errors.ageConfirmed ? (
                                        <p
                                            id="onboarding-age-error"
                                            className="nl-field__help nl-field__error"
                                            role="alert"
                                        >
                                            {errors.ageConfirmed.message}
                                        </p>
                                    ) : null}
                                </div>
                                <div>
                                    <Checkbox
                                        label={
                                            <>
                                                {termsConsent[0]}
                                                {/* 온보딩 입력이 사라지지 않게 새 탭으로 엽니다. */}
                                                <a
                                                    className="nl-link nl-text-link--underlined"
                                                    href={href("/terms")}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    {t("auth.terms")}
                                                </a>
                                                {termsConsent[1]}
                                            </>
                                        }
                                        disabled={isSubmitting}
                                        aria-invalid={Boolean(
                                            errors.termsAccepted
                                        )}
                                        aria-describedby={
                                            errors.termsAccepted
                                                ? "onboarding-terms-error"
                                                : undefined
                                        }
                                        {...register("termsAccepted")}
                                    />
                                    {errors.termsAccepted ? (
                                        <p
                                            id="onboarding-terms-error"
                                            className="nl-field__help nl-field__error"
                                            role="alert"
                                        >
                                            {errors.termsAccepted.message}
                                        </p>
                                    ) : null}
                                </div>
                            </div>
                        </fieldset>
                    </>
                ) : (
                    <fieldset
                        className="nl-radio-group nl-radio-group--field"
                        disabled={isSubmitting}
                    >
                        <legend className="nl-field__label">
                            {t("onboarding.optionalTermsGroup")}
                        </legend>
                        <div className="nl-auth-privacy">
                            {ONBOARDING_PRIVACY_KEYS.map((key) => {
                                const help = PRIVACY_HELP[key];
                                return (
                                    <div
                                        key={key}
                                        className="nl-auth-privacy__row"
                                    >
                                        <Checkbox
                                            label={t(`settings.${key}`)}
                                            {...register(key)}
                                        />
                                        {help ? (
                                            <TermHelp
                                                plain
                                                help
                                                icon={false}
                                                ariaLabel={t(help)}
                                                description={t(help)}
                                            >
                                                <Info
                                                    className="nl-icon-small"
                                                    aria-hidden
                                                />
                                            </TermHelp>
                                        ) : null}
                                    </div>
                                );
                            })}
                        </div>
                    </fieldset>
                )}
                {errors.root?.server ? (
                    <p
                        className="nl-body-secondary nl-field__error"
                        role="alert"
                    >
                        {errors.root.server.message}
                    </p>
                ) : null}
                <div className="nl-auth-steps">
                    <ActionButton
                        type="submit"
                        size="lg"
                        busy={step === 2 && isSubmitting}
                        busyLabel={t("onboarding.setting")}
                        className="nl-auth-submit"
                    >
                        {t(step === 1 ? "onboarding.next" : "onboarding.start")}
                    </ActionButton>
                    {step === 2 ? (
                        <Button
                            variant="secondary"
                            disabled={isSubmitting}
                            className="nl-auth-submit"
                            onClick={() => {
                                moved.current = true;
                                setStep(1);
                            }}
                        >
                            {t("onboarding.back")}
                        </Button>
                    ) : null}
                </div>
                <span className="sr-only" role="status">
                    {isSubmitting ? t("onboarding.setting") : ""}
                </span>
            </form>
        </>
    );
}
