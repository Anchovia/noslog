"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { requestProfileAvatarUpload } from "@/app/(site)/profile/settings/actions";
import { saveProfile } from "@/app/(site)/settings/actions";
import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import Avatar from "@/components/ui/avatar";
import Button from "@/components/ui/button";
import CompactSelect from "@/components/ui/compact-select";
import { fieldDescription, FormField, Input } from "@/components/ui/form-field";
import ModalDialog from "@/components/ui/modal-dialog";
import { StatusMessage } from "@/components/ui/status-message";
import AchievementShowcasePicker from "@/features/achievements/components/achievement-showcase-picker";
import PinnedRecordsPicker from "@/features/profile/components/pinned-records-picker";
import type {
    SettingsProfileFormValues,
    SettingsProfileValues,
} from "@/features/settings/schemas/settings-schema";
import {
    createSettingsProfileSchema,
    settingsFormData,
} from "@/features/settings/schemas/settings-schema";
import type {
    SettingsPageData,
    SettingsUser,
} from "@/features/settings/server/settings-page-service";
import { applyFormFieldErrors, applyFormRootError } from "@/lib/forms/errors";
import {
    IMAGE_ACCEPT,
    imageFileValidationError,
} from "@/lib/image-upload-rules";
import { uploadGrantedImage } from "@/lib/uploads/client-image-upload";

import ArcadePicker from "./arcade-picker";
import AvatarCropDialog from "./avatar-crop-dialog";
import UnsavedChangesGuard from "./unsaved-changes-guard";

export default function ProfileSettings({
    user,
    arcades,
    submitAction = saveProfile,
}: {
    user: SettingsUser;
    arcades: SettingsPageData["arcades"];
    submitAction?: typeof saveProfile;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const schema = useMemo(() => createSettingsProfileSchema(t), [t]);
    const {
        register,
        control,
        setValue,
        getValues,
        setError,
        clearErrors,
        reset,
        resetField,
        trigger,
        setFocus,
        formState: { errors },
    } = useForm<SettingsProfileFormValues, unknown, SettingsProfileValues>({
        resolver: zodResolver(schema),
        mode: "onChange",
        defaultValues: user.profile,
    });
    const avatar = useWatch({ control, name: "avatar" });
    const arcadeId = useWatch({ control, name: "preferredArcadeId" });
    const achievementShowcase = useWatch({
        control,
        name: "achievementShowcase",
    });
    const pinnedRecordsBasic = useWatch({
        control,
        name: "pinnedRecordsBasic",
    });
    const pinnedRecordsRecital = useWatch({
        control,
        name: "pinnedRecordsRecital",
    });
    const username = useWatch({ control, name: "username" });
    // 칸마다 바로 저장하는 방식(Misskey 식)이고, 마지막으로 저장된 값입니다. 한 칸을 저장할 때 나머지는 이 값 그대로 보냅니다.
    const [savedProfile, setSavedProfile] = useState<SettingsProfileFormValues>(
        user.profile
    );
    const [busy, setBusy] = useState(false);
    // 닉네임만 명시 저장합니다. 바꿨을 때만 칸 옆 저장 단추가 보입니다(Enter는 저장, Esc는 되돌림)
    const usernameChanged = username !== savedProfile.username;
    const [saved, setSaved] = useState("");
    // 네트워크나 서버 문제로 실패한 한 칸 저장입니다. 다시 시도 단추가 같은 값을 다시 보냅니다.
    const [retry, setRetry] = useState<{
        field: keyof SettingsProfileFormValues;
        change: Partial<SettingsProfileFormValues>;
    } | null>(null);
    const [crop, setCrop] = useState<File | null>(null);
    const [staged, setStaged] = useState<{ file: File; url: string } | null>(
        null
    );
    const uploaded = useRef<{ file: File; url: string } | null>(null);
    const [arcadeOpen, setArcadeOpen] = useState(false);
    const [country, setCountry] = useState<
        SettingsProfileValues["country"] | null
    >(null);
    // 닉네임 저장 단추만 바쁨 상태(스피너와 진행형 라벨)를 보이고, 다른 칸을 저장하는 동안은 비활성입니다.
    const [savingUsername, setSavingUsername] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const photoButton = useRef<HTMLButtonElement>(null);
    const arcadeButton = useRef<HTMLButtonElement>(null);
    const countryCancel = useRef<HTMLButtonElement>(null);
    const countryOrigin = useRef<HTMLElement | null>(null);
    const [removeOpen, setRemoveOpen] = useState(false);
    const removeCancel = useRef<HTMLButtonElement>(null);
    const selectedArcade =
        arcades.find((item) => String(item.id) === arcadeId) ??
        (String(user.preferredArcade?.id) === arcadeId
            ? user.preferredArcade
            : null);
    useEffect(
        () => () => {
            if (staged) URL.revokeObjectURL(staged.url);
        },
        [staged]
    );
    function chooseFile(file?: File) {
        clearErrors("avatar");
        if (!file) return;
        const validationError = imageFileValidationError(file);
        if (validationError === "type") {
            setError("avatar", { message: t("settings.invalidImage") });
            return;
        }
        if (validationError === "size") {
            setError("avatar", { message: t("settings.imageTooLarge") });
            return;
        }
        setCrop(file);
    }
    /**
     * 한 칸을 저장합니다. 저장된 값에 이 칸만 바꿔 보냅니다. 실패하면 그 칸을 되돌리고(닉네임은 쓴 글자를 남깁니다) 알립니다(공개 설정과 같은 규칙)
     */
    async function commit(
        field: keyof SettingsProfileFormValues,
        change: Partial<SettingsProfileFormValues>
    ) {
        setSaved("");
        setRetry(null);
        clearErrors("root");
        clearErrors(field);
        const revert = () => {
            if (field !== "username")
                setValue(field, savedProfile[field] ?? "");
        };
        if (!navigator.onLine) {
            revert();
            setRetry({ field, change });
            applyFormRootError(
                setError,
                field === "username"
                    ? `${t("settings.offline")} ${t("settings.offlineRetained")}`
                    : t("settings.offline")
            );
            return false;
        }
        setBusy(true);
        try {
            // 업적 진열과 고정 기록은 그 칸을 바꿀 때만 보냅니다. 안 보내면 서버가 그대로 두어 다시 쓰지 않습니다.
            const base = Object.fromEntries(
                Object.entries(savedProfile).filter(
                    ([key]) =>
                        key !== "achievementShowcase" &&
                        key !== "pinnedRecordsBasic" &&
                        key !== "pinnedRecordsRecital"
                )
            );
            const result = await submitAction(
                settingsFormData({
                    ...base,
                    ...change,
                } as SettingsProfileValues)
            );
            if (!result.success) {
                applyFormFieldErrors(setError, result.fieldErrors);
                if (field === "username") setFocus("username");
                else revert();
                applyFormRootError(setError, result.message);
                if (!result.fieldErrors) setRetry({ field, change });
                return false;
            }
            // 다른 칸을 저장해도 고치던 닉네임은 그대로 둡니다.
            const pendingName = getValues("username");
            const nextProfile = { ...savedProfile, ...result.values };
            setSavedProfile(nextProfile);
            reset(nextProfile);
            if (field !== "username" && pendingName !== nextProfile.username)
                setValue("username", pendingName);
            setSaved(result.message);
            return true;
        } catch {
            revert();
            applyFormRootError(setError, t("settings.saveError"));
            setRetry({ field, change });
            return false;
        } finally {
            setBusy(false);
        }
    }
    function change(
        field:
            | "avatar"
            | "preferredArcadeId"
            | "achievementShowcase"
            | "pinnedRecordsBasic"
            | "pinnedRecordsRecital",
        value: string
    ) {
        setValue(field, value);
        void commit(field, { [field]: value });
    }
    async function saveUsername() {
        if (!(await trigger("username"))) return;
        setSavingUsername(true);
        try {
            await commit("username", { username: getValues("username") });
        } finally {
            setSavingUsername(false);
        }
    }
    // 사진은 자르기를 적용하면 바로 올리고 저장합니다(GitHub, Figma, osu! 식)
    async function saveAvatar(file: File) {
        clearErrors("root");
        clearErrors("avatar");
        if (!navigator.onLine) {
            applyFormRootError(setError, t("settings.offline"));
            return;
        }
        const preview = URL.createObjectURL(file);
        setStaged({ file, url: preview });
        setValue("avatar", preview);
        setBusy(true);
        try {
            if (uploaded.current?.file !== file) {
                const grant = await requestProfileAvatarUpload(
                    file.type,
                    locale
                );
                if (!grant.success) {
                    setValue("avatar", savedProfile.avatar);
                    setError("avatar", { message: grant.message });
                    return;
                }
                uploaded.current = {
                    file,
                    url: await uploadGrantedImage(file, grant, "public"),
                };
            }
            if (await commit("avatar", { avatar: uploaded.current.url }))
                uploaded.current = null;
        } catch {
            setValue("avatar", savedProfile.avatar);
            setError("avatar", { message: t("settings.saveError") });
        } finally {
            setStaged(null);
            setBusy(false);
        }
    }
    return (
        <>
            <form
                className="nl-settings__form nl-stack nl-stack--24"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (usernameChanged && !busy) void saveUsername();
                }}
                noValidate
                aria-busy={busy}
            >
                {/* 줄 목록은 Canva, Discord, 넥슨 식입니다. 라벨과 값은 왼쪽, 버튼은 오른쪽에 두고 입력칸만 라벨 위에 둡니다. */}
                <div className="nl-settings__rows">
                    <div className="nl-settings__row nl-settings__row--stack nl-focus-inset nl-forced-press">
                        <div className="nl-settings__row-lead">
                            <Avatar
                                src={avatar || null}
                                alt={t("settings.avatar")}
                                size="medium"
                            />
                            <div className="nl-settings__row-copy">
                                <div className="nl-field">
                                    <p className="nl-field__label">
                                        {t("settings.avatar")}
                                    </p>
                                    <p className="nl-field__help">
                                        {t("settings.avatarFormat")}
                                    </p>
                                    {errors.avatar ? (
                                        <p
                                            role="alert"
                                            className="nl-field__help nl-field__error"
                                        >
                                            {errors.avatar.message}
                                        </p>
                                    ) : null}
                                </div>
                            </div>
                        </div>
                        <div className="nl-settings__actions">
                            <Button
                                ref={photoButton}
                                variant="secondary"
                                disabled={busy}
                                onClick={() => fileInput.current?.click()}
                            >
                                {t("settings.changePhoto")}
                            </Button>
                            {avatar ? (
                                <Button
                                    variant="ghost"
                                    disabled={busy}
                                    onClick={() => setRemoveOpen(true)}
                                >
                                    {t("settings.removePhoto")}
                                </Button>
                            ) : null}
                        </div>
                        <input
                            ref={fileInput}
                            type="file"
                            hidden
                            accept={IMAGE_ACCEPT}
                            onChange={(event) => {
                                chooseFile(event.target.files?.[0]);
                                event.target.value = "";
                            }}
                        />
                    </div>
                    <FormField
                        id="settings-nickname"
                        label={t("onboarding.nickname")}
                        help={t("onboarding.nicknameHelp")}
                        error={errors.username?.message}
                    >
                        <div className="nl-settings__inline-save">
                            <Input
                                id="settings-nickname"
                                autoComplete="nickname"
                                readOnly={busy}
                                aria-invalid={Boolean(errors.username)}
                                aria-describedby={fieldDescription(
                                    "settings-nickname",
                                    {
                                        help: true,
                                        error: Boolean(errors.username),
                                    }
                                )}
                                {...register("username")}
                                onKeyDown={(event) => {
                                    if (
                                        event.key !== "Escape" ||
                                        !usernameChanged
                                    )
                                        return;
                                    event.preventDefault();
                                    resetField("username");
                                    clearErrors("username");
                                }}
                            />
                            {usernameChanged ? (
                                <ActionButton
                                    type="submit"
                                    variant="secondary"
                                    disabled={busy && !savingUsername}
                                    busy={savingUsername}
                                    busyLabel={t("settings.saving")}
                                >
                                    {t("settings.save")}
                                </ActionButton>
                            ) : null}
                        </div>
                    </FormField>
                    <div className="nl-settings__row nl-focus-inset nl-forced-press">
                        <p className="nl-control">
                            {t("settings.nostalgiaName")}
                        </p>
                        <p className="nl-control nl-muted">
                            {user.nostalgiaName || "—"}
                        </p>
                    </div>
                    <Controller
                        control={control}
                        name="country"
                        render={({ field }) => (
                            <div className="nl-settings__row nl-focus-inset nl-forced-press">
                                <label
                                    htmlFor="settings-country"
                                    className="nl-control"
                                >
                                    {t("onboarding.country")}
                                </label>
                                <CompactSelect
                                    id="settings-country"
                                    outlined
                                    label={t("onboarding.country")}
                                    value={field.value}
                                    disabled={busy}
                                    options={[
                                        {
                                            value: "ko-KR",
                                            label: t("onboarding.country.kr"),
                                        },
                                        {
                                            value: "ja-JP",
                                            label: t("onboarding.country.jp"),
                                        },
                                        {
                                            value: "global",
                                            label: t(
                                                "onboarding.country.global"
                                            ),
                                        },
                                    ]}
                                    onValueChange={(value) => {
                                        if (value !== field.value) {
                                            // 확인 창을 닫으면 국가 드롭다운으로 돌아갑니다.
                                            countryOrigin.current =
                                                document.getElementById(
                                                    "settings-country"
                                                );
                                            setCountry(value);
                                        }
                                    }}
                                />
                            </div>
                        )}
                    />
                    <div className="nl-settings__zone">
                        <p className="nl-control">
                            {t("settings.preferredArcade")}
                        </p>
                        <div className="nl-settings__arcade-row">
                            <p className="nl-control nl-muted">
                                {selectedArcade
                                    ? `${selectedArcade.name}${selectedArcade.region ? ` · ${selectedArcade.region}` : ""}`
                                    : t("settings.none")}
                            </p>
                            <div className="nl-settings__actions">
                                <Button
                                    ref={arcadeButton}
                                    variant="secondary"
                                    disabled={busy}
                                    onClick={() => setArcadeOpen(true)}
                                >
                                    {t("settings.changeArcade")}
                                </Button>
                                {arcadeId ? (
                                    <Button
                                        variant="ghost"
                                        disabled={busy}
                                        onClick={() =>
                                            change("preferredArcadeId", "")
                                        }
                                    >
                                        {t("settings.clearArcade")}
                                    </Button>
                                ) : null}
                            </div>
                        </div>
                        {selectedArcade &&
                        "is_active" in selectedArcade &&
                        !selectedArcade.is_active ? (
                            <p className="nl-metadata nl-muted">
                                {t("settings.arcadeUnavailable")}
                            </p>
                        ) : null}
                        {errors.preferredArcadeId ? (
                            <p
                                role="alert"
                                className="nl-field__help nl-field__error"
                            >
                                {errors.preferredArcadeId.message}
                            </p>
                        ) : null}
                    </div>
                    {/* 프로필 업적은 선호 오락실 칸과 같은 모양이고, 저장 단추를 누를 때 함께 저장합니다. */}
                    <AchievementShowcasePicker
                        records={user.achievements}
                        value={achievementShowcase ?? ""}
                        onChange={(value) =>
                            change("achievementShowcase", value)
                        }
                        disabled={busy}
                        error={errors.achievementShowcase?.message}
                    />
                    {/* 고정 기록은 프로필 업적 칸과 같은 모양이고, 저장 단추를 누를 때 함께 저장합니다. */}
                    <PinnedRecordsPicker
                        mode="basic"
                        records={user.pinnableRecords}
                        value={pinnedRecordsBasic ?? ""}
                        onChange={(value) =>
                            change("pinnedRecordsBasic", value)
                        }
                        disabled={busy}
                        error={errors.pinnedRecordsBasic?.message}
                    />
                    <PinnedRecordsPicker
                        mode="recital"
                        records={user.pinnableRecords}
                        value={pinnedRecordsRecital ?? ""}
                        onChange={(value) =>
                            change("pinnedRecordsRecital", value)
                        }
                        disabled={busy}
                        error={errors.pinnedRecordsRecital?.message}
                    />
                </div>
                {/* 맨 아래에는 저장 단추를 두지 않습니다. 칸마다 바로 저장하고, 저장 상태(저장 중, 저장됨, 실패와 다시 시도)는 이 한 곳에 보입니다. */}
                <div className="nl-settings__save">
                    {errors.root?.server ? (
                        <StatusMessage
                            tone="quiet"
                            severity="danger"
                            role="alert"
                            title={errors.root.server.message}
                            action={
                                retry ? (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        disabled={busy}
                                        onClick={() => {
                                            const { field, change: next } =
                                                retry;
                                            if (field !== "username")
                                                setValue(
                                                    field,
                                                    next[field] ?? ""
                                                );
                                            void commit(field, next);
                                        }}
                                    >
                                        {t("common.retry")}
                                    </Button>
                                ) : null
                            }
                        />
                    ) : (
                        <p
                            role="status"
                            className={
                                busy || saved
                                    ? "nl-control nl-muted"
                                    : "sr-only"
                            }
                        >
                            {busy ? t("settings.saving") : saved}
                        </p>
                    )}
                    <div className="nl-settings__foot">
                        <a
                            href={href(`/profile/${user.id}`)}
                            className="nl-control nl-link"
                        >
                            {t("settings.viewProfile")}
                        </a>
                    </div>
                </div>
            </form>
            <ArcadePicker
                open={arcadeOpen}
                onOpenChange={setArcadeOpen}
                arcades={arcades}
                selectedId={arcadeId}
                onSelect={(id) => change("preferredArcadeId", id)}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    arcadeButton.current?.focus();
                }}
            />
            {crop ? (
                <AvatarCropDialog
                    file={crop}
                    onCancel={() => setCrop(null)}
                    onConfirm={(file) => {
                        setCrop(null);
                        void saveAvatar(file);
                    }}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        photoButton.current?.focus();
                    }}
                />
            ) : null}
            <ModalDialog
                className="nl-settings-dialog"
                open={country !== null}
                onOpenChange={(open) => {
                    if (!open) setCountry(null);
                }}
                title={t("settings.changeCountry")}
                description={t("settings.countryConsequence")}
                variant="confirm"
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    countryCancel.current?.focus();
                }}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    countryOrigin.current?.focus();
                }}
                footer={
                    <>
                        <Button
                            ref={countryCancel}
                            variant="secondary"
                            onClick={() => setCountry(null)}
                        >
                            {t("settings.cancel")}
                        </Button>
                        <Button
                            onClick={() => {
                                if (country) {
                                    setValue("country", country);
                                    void commit("country", { country });
                                }
                                setCountry(null);
                            }}
                        >
                            {t("settings.changeCountry")}
                        </Button>
                    </>
                }
            />
            <ModalDialog
                className="nl-settings-dialog"
                open={removeOpen}
                onOpenChange={setRemoveOpen}
                title={t("settings.removePhotoTitle")}
                description={t("settings.removePhotoBody")}
                variant="confirm"
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    removeCancel.current?.focus();
                }}
                footer={
                    <>
                        <Button
                            ref={removeCancel}
                            variant="secondary"
                            onClick={() => setRemoveOpen(false)}
                        >
                            {t("settings.cancel")}
                        </Button>
                        <Button
                            variant="danger"
                            onClick={() => {
                                setStaged(null);
                                uploaded.current = null;
                                change("avatar", "");
                                setRemoveOpen(false);
                            }}
                        >
                            {t("settings.removePhotoConfirm")}
                        </Button>
                    </>
                }
            />
            <UnsavedChangesGuard dirty={usernameChanged} busy={busy} />
        </>
    );
}
