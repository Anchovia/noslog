"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import ButtonLink from "@/components/ui/button-link";
import { FormField, TextArea } from "@/components/ui/form-field";
import ModalDialog from "@/components/ui/modal-dialog";
import RadioGroup from "@/components/ui/radio-group";
import { StatusMessage } from "@/components/ui/status-message";
import useCommunityMutation from "@/features/music/hooks/use-community-mutation";
import { opinionReportSchema } from "@/features/music/schemas/community-schema";

type ReportFormValues = z.infer<typeof opinionReportSchema>;
/** 의견과 답글 신고입니다. 사유 4개는 라디오로 모두 보이게 하고(Carbon, Material 3), 기타일 때만 설명 칸을 보입니다. */
export default function ReportOpinionDialog({
    chartId,
    evaluationId,
    replyId,
    accountId,
    returnTo,
    onClose,
    onReported,
}: {
    chartId: number;
    /** 의견 신고면 의견 번호이고 답글 신고면 replyId입니다. 둘 중 하나만 옵니다. */
    evaluationId?: number;
    replyId?: number;
    accountId?: number;
    returnTo: string;
    onClose: () => void;
    onReported: () => void;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const id = useId();
    const mutation = useCommunityMutation(chartId);
    const form = useForm<ReportFormValues>({
        resolver: zodResolver(opinionReportSchema),
        defaultValues: { evaluationId, replyId, explanation: "" },
    });
    const reason = useWatch({ control: form.control, name: "reason" });
    const handleSubmit = async (input: ReportFormValues) => {
        try {
            await mutation.mutateAsync({ action: "report", input });
            onReported();
            onClose();
        } catch (error) {
            form.setError("root", {
                message:
                    error instanceof Error
                        ? error.message
                        : t("community.action.failed"),
            });
        }
    };
    return (
        <ModalDialog
            open
            onOpenChange={(next) => {
                if (!next && !mutation.isPending) onClose();
            }}
            title={t("community.report")}
            // 로그아웃이면 로그인 안내 한 덩이를 small로 보입니다.
            size={accountId ? undefined : "small"}
            footer={
                accountId ? (
                    <>
                        <ActionButton
                            variant="secondary"
                            disabled={mutation.isPending}
                            onClick={onClose}
                        >
                            {t("community.cancel")}
                        </ActionButton>
                        <ActionButton
                            variant="primary"
                            type="submit"
                            form={id}
                            busy={mutation.isPending}
                            busyLabel={t("community.reporting")}
                        >
                            {t("community.report")}
                        </ActionButton>
                    </>
                ) : (
                    // 로그아웃이면 본문은 로그인 안내이고 발은 취소와 로그인입니다.
                    <>
                        <ActionButton variant="secondary" onClick={onClose}>
                            {t("community.cancel")}
                        </ActionButton>
                        <ButtonLink
                            href={href(
                                `/login?returnTo=${encodeURIComponent(returnTo)}`
                            )}
                            variant="primary"
                        >
                            {t("common.login")}
                        </ButtonLink>
                    </>
                )
            }
        >
            {!accountId ? null : (
                <form
                    id={id}
                    className="nl-stack"
                    noValidate
                    onSubmit={form.handleSubmit(handleSubmit)}
                >
                    <Controller
                        control={form.control}
                        name="reason"
                        render={({ field }) => (
                            <RadioGroup
                                label={t("community.reportReason")}
                                labelStyle="field"
                                value={field.value}
                                // 신고 중에는 비활성 면으로 바꾸지 않고 고르기만 막습니다(바쁨은 비활성이 아닙니다)
                                onValueChange={(next) => {
                                    if (!mutation.isPending)
                                        field.onChange(next);
                                }}
                                error={
                                    form.formState.errors.reason
                                        ? t("community.action.invalid")
                                        : undefined
                                }
                                options={opinionReportSchema.shape.reason.options.map(
                                    (reason) => ({
                                        value: reason,
                                        label: t(`community.report.${reason}`),
                                    })
                                )}
                            />
                        )}
                    />
                    {reason === "other" ? (
                        <FormField
                            id={`${id}-explanation`}
                            label={t("community.reportExplanation")}
                            error={
                                form.formState.errors.explanation
                                    ? t("community.action.invalid")
                                    : undefined
                            }
                        >
                            <TextArea
                                id={`${id}-explanation`}
                                {...form.register("explanation")}
                                readOnly={mutation.isPending}
                                aria-invalid={Boolean(
                                    form.formState.errors.explanation
                                )}
                            />
                        </FormField>
                    ) : null}
                    {form.formState.errors.root?.message ? (
                        <StatusMessage
                            severity="danger"
                            role="alert"
                            title={form.formState.errors.root.message}
                        />
                    ) : null}
                </form>
            )}
        </ModalDialog>
    );
}
