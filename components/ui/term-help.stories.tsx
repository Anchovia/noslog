import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import TermHelp from "./term-help";
const meta = {
    title: "UI/TermHelp",
    component: TermHelp,
    args: {
        children: "Pianist",
        title: "Pianist",
        description: "악곡의 기존 성취 설명",
        ariaLabel: "Pianist 도움말",
    },
    parameters: {
        docs: {
            description: {
                component:
                    "용어 도움말. 포커스 열기와 Escape 닫기를 확인합니다. 한 번에 하나만 열리는 기존 규칙을 유지합니다.",
            },
        },
    },
} satisfies Meta<typeof TermHelp>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {
    play: async ({ canvasElement }) => {
        const trigger = within(canvasElement).getByRole("button", {
            name: "Pianist 도움말",
        });
        trigger.focus();
        // 툴팁은 불투명 0에서 나타나므로 페이드가 끝날 때까지 기다립니다.
        await waitFor(() =>
            expect(screen.getByText("악곡의 기존 성취 설명")).toBeVisible()
        );
        await userEvent.keyboard("{Escape}");
        await waitFor(() =>
            expect(
                screen.queryByText("악곡의 기존 성취 설명")
            ).not.toBeInTheDocument()
        );
        // 다시 열기 막음(200ms)은 누름 닫기에만 적용합니다. Escape 뒤 곧바로 Enter로 다시 엽니다.
        await userEvent.keyboard("{Enter}");
        // 툴팁은 불투명 0에서 나타나므로 페이드가 끝날 때까지 기다립니다.
        await waitFor(() =>
            expect(screen.getByText("악곡의 기존 성취 설명")).toBeVisible()
        );
        // 창 제목은 상자 제목 18/24, 700입니다.
        const title = screen.getByText("Pianist", { selector: "strong" });
        await expect(title).toHaveClass("nl-component-title");
        const style = getComputedStyle(title);
        await expect([
            style.fontSize,
            style.lineHeight,
            style.fontWeight,
        ]).toEqual(["18px", "24px", "700"]);
        await userEvent.keyboard("{Escape}");
        await waitFor(() =>
            expect(
                screen.queryByText("악곡의 기존 성취 설명")
            ).not.toBeInTheDocument()
        );
    },
};
export const Plain: Story = { args: { plain: true } };
export const NoIcon: Story = { args: { icon: false } };
