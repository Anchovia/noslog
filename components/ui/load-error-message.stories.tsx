import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import LoadErrorMessage from "./load-error-message";

const meta = {
    title: "UI/LoadErrorMessage",
    component: LoadErrorMessage,
    args: { title: "불러오지 못했습니다.", onRetry: () => {} },
} satisfies Meta<typeof LoadErrorMessage>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
