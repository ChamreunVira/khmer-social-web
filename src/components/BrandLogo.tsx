import React from "react";

interface BrandLogoProps {
    size?: "sm" | "md" | "lg";
    showText?: boolean;
    className?: string;
}

const iconSizes = {
    sm: 26,
    md: 32,
    lg: 40,
};

const textSizes = {
    sm: "text-[16px]",
    md: "text-[19px]",
    lg: "text-[24px]",
};

/**
 * Custom KH Social geometric emblem:
 * Rounded indigo tile with a stylized Khmer-inspired diamond frame,
 * interlocking K-spark strokes, and an emerald connection node.
 */
export const BrandMark: React.FC<{ size?: number; className?: string }> = ({
    size = 32,
    className = "",
}) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
    >
        <rect width="40" height="40" rx="10" fill="#4F46E5" />
        <path
            d="M20 7.5L31.5 20L20 32.5L8.5 20L20 7.5Z"
            stroke="#FFFFFF"
            strokeWidth="2.3"
            strokeLinejoin="round"
        />
        <path
            d="M16.2 14.5V25.5M23.8 14.5L17.6 20L23.8 25.5"
            stroke="#FFFFFF"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <circle cx="20" cy="7.5" r="2.4" fill="#34D399" />
    </svg>
);

const BrandLogo: React.FC<BrandLogoProps> = ({
    size = "md",
    showText = true,
    className = "",
}) => (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
        <BrandMark size={iconSizes[size]} className="shrink-0" />
        {showText && (
            <span
                className={`font-bold tracking-tight text-slate-900 dark:text-white leading-none ${textSizes[size]}`}
            >
                kh<span className="text-indigo-600 dark:text-indigo-400">social</span>
            </span>
        )}
    </span>
);

export default BrandLogo;
