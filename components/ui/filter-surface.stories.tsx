import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { useStoryState } from "@/.storybook/use-story-state";

import Button from "./button";
import FilterSurface from "./filter-surface";
const meta = {
    title: "UI/FilterSurface",
    component: FilterSurface,
    args: {
        open: false,
        onOpenChange: fn(),
        title: "필터 조건",
        trigger: null,
        children: <p className="nl-body">예제 조건</p>,
        footer: null,
        popover: true,
        onReset: fn(),
    },
    parameters: {
        docs: {
            description: {
                component:
                    "기존 레이어 그릇과 트리거·본문·발 슬롯. Escape·포커스 복귀를 검증하며 상태는 로컬에서만 바꿉니다.",
            },
        },
    },
    render: function Render(args) {
        const [open, setOpen, sync] = useStoryState(args.open);
        return (
            <FilterSurface
                {...args}
                open={open}
                onOpenChange={sync(args.onOpenChange)}
                trigger={<Button>조건 열기</Button>}
                footer={<Button onClick={() => setOpen(false)}>적용</Button>}
            />
        );
    },
} satisfies Meta<typeof FilterSurface>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {
    play: async ({ canvasElement }) => {
        const trigger = within(canvasElement).getByRole("button", {
            name: "조건 열기",
        });
        await userEvent.click(trigger);
        await waitFor(() =>
            expect(screen.getByText("예제 조건")).toBeVisible()
        );
        await userEvent.keyboard("{Escape}");
        await waitFor(() =>
            expect(screen.queryByText("예제 조건")).not.toBeInTheDocument()
        );
        await waitFor(() => expect(trigger).toHaveFocus());
    },
};
export const InitiallyOpen: Story = { args: { open: true } };
export const FullScreen: Story = { args: { popover: false, open: true } };
