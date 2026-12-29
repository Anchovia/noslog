import { z } from "zod";

import { positiveIntId } from "@/lib/forms/positive-int-id";

const USER_ROLES = ["user", "admin"] as const;
const USER_ADMIN_STATES = ["all", "attention"] as const;

const userRoleSchema = z.enum(USER_ROLES, {
    error: "사용자 권한을 확인해주세요.",
});

const userAdminFilterSchema = z.object({
    q: z.string().trim(),
    state: z.enum(USER_ADMIN_STATES).catch("all"),
});

const userIdSchema = positiveIntId("잘못된 사용자입니다.");

export const userRoleUpdateSchema = z.object({
    userId: userIdSchema,
    role: userRoleSchema,
});

export const userSyncTokenResetSchema = z.object({
    userId: userIdSchema,
});

export type UserRole = z.infer<typeof userRoleSchema>;
export type UserAdminFilters = z.output<typeof userAdminFilterSchema>;

export function normalizeUserAdminFilters(
    q: string | undefined,
    state: string | undefined
): UserAdminFilters {
    return userAdminFilterSchema.parse({ q: q ?? "", state });
}

export function userRoleUpdateInputFromFormData(formData: FormData) {
    return {
        userId: formData.get("userId"),
        role: String(formData.get("role") ?? ""),
    };
}

export function userSyncTokenResetInputFromFormData(formData: FormData) {
    return { userId: formData.get("userId") };
}

export function createUserRoleUpdateFormData(userId: number, role: UserRole) {
    const formData = new FormData();
    formData.set("userId", String(userId));
    formData.set("role", role);
    return formData;
}

export function createUserSyncTokenResetFormData(userId: number) {
    const formData = new FormData();
    formData.set("userId", String(userId));
    return formData;
}
