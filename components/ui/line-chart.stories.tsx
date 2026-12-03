import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";

import LineChart from "./line-chart";
const meta = {
    title: "UI/LineChart",
    component: LineChart,
    args: {
        label: "점수 추이",
        dimensionLabel: "날짜",
        valueLabel: "점수",
        points: [
            {
                id: "one",
                dimension: "10월 1일",
                shortDimension: "10/1",
                value: 70,
            },
            {
                id: "two",
                dimension: "10월 2일",
                shortDimension: "10/2",
                value: 90,
            },
        ],
        formatValue: (value: number) => String(value),
        formatAxis: (value: number) => String(value),
        domain: [0, 100],
        emptyMessage: "기록이 없습니다.",
    },
    parameters: {
        docs: {
            description: {
                component:
                    "빈 상태·한 점·두 계열과 정확한 값 표. 그래프 점의 키보드 탐색을 확인합니다.",
            },
        },
    },
} satisfies Meta<typeof LineChart>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole("table")).toBeVisible();
        const first = canvas.getByRole("button", {
            name: "10월 1일 · 점수 · 70",
        });
        first.focus();
        await userEvent.keyboard("{ArrowRight}");
        await expect(
            canvas.getByRole("button", { name: "10월 2일 · 점수 · 90" })
        ).toHaveFocus();
    },
};
export const Empty: Story = { args: { points: [] } };
export const Single: Story = {
    args: {
        points: [
            {
                id: "one",
                dimension: "10월 1일",
                shortDimension: "10/1",
                value: 70,
            },
        ],
    },
};
export const Comparison: Story = {
    args: {
        secondaryLabel: "평균",
        points: [
            {
                id: "one",
                dimension: "10월 1일",
                shortDimension: "10/1",
                value: 70,
                secondaryValue: 60,
            },
            {
                id: "two",
                dimension: "10월 2일",
                shortDimension: "10/2",
                value: 90,
                secondaryValue: 80,
            },
        ],
    },
};

export const Guides: Story = {
    args: {
        plotHeight: 212,
        showValueAxis: true,
        showPoints: false,
        domain: [880_000, 1_000_000],
        guides: [
            { value: 880_000, label: "880k" },
            { value: 920_000, label: "920k" },
            { value: 950_000, label: "950k", tone: "goal-s" },
            { value: 990_000, label: "990k", tone: "goal-990k" },
            { value: 1_000_000, label: "1000k", tone: "goal-pianist" },
        ],
        lineSplit: 950_000,
        points: [900_000, 930_000, 945_000, 960_000, 975_000].map(
            (value, index) => ({
                id: index,
                dimension: `10월 ${index + 1}일`,
                shortDimension: `10/${index + 1}`,
                value,
            })
        ),
        dimensionTickIndices: [0, 4],
        formatValue: (value: number) => `${value.toLocaleString()}점`,
    },
};
