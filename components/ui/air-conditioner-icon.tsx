import type { SVGProps } from "react";

export default function AirConditionerIcon(props: SVGProps<SVGSVGElement>) {
    return (
        <svg
            viewBox="0 0 30 30"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            focusable="false"
            {...props}
        >
            <path d="M15 2.5V27.5M5 7.5L25 22.5M25 7.5L5 22.5" />
        </svg>
    );
}
