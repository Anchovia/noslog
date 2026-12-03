import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import DirectionsIcon from "./directions-icon";
const meta = {
    title: "UI/DirectionsIcon",
    component: DirectionsIcon,
    args: { className: "nl-icon" },
    parameters: {
        docs: {
            description: {
                component:
                    "장식용 길찾기 아이콘. 의미는 함께 있는 글자나 버튼 label이 전달합니다.",
            },
        },
    },
    render: (args) => (
        <span className="nl-control">
            <DirectionsIcon {...args} /> 길찾기
        </span>
    ),
} satisfies Meta<typeof DirectionsIcon>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
