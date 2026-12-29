import React from "react";

interface VerifiedBadgeProps {
    size?: "xs" | "sm" | "md" | "lg";
    className?: string;
    title?: string;
}

const sizes = {
    xs: 13,
    sm: 15,
    md: 17,
    lg: 20,
};

/**
 * Facebook/Meta-style verified blue checkmark badge.
 */
const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
    size = "sm",
    className = "",
    title = "Verified account",
}) => {
    const px = sizes[size];
    return (
        <span
            title={title}
            aria-label={title}
            className={`inline-flex items-center justify-center shrink-0 align-middle ${className}`}
        >
            <svg
                width={px}
                height={px}
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
            >
                <path
                    d="M12 1.75l2.39 1.69 2.91-.19 1.24 2.64 2.64 1.24-.19 2.91L22.25 12l-1.26 2.96.19 2.91-2.64 1.24-1.24 2.64-2.91-.19L12 22.25l-2.39-1.69-2.91.19-1.24-2.64-2.64-1.24.19-2.91L1.75 12l1.26-2.96-.19-2.91 2.64-1.24 1.24-2.64 2.91.19L12 1.75z"
                    fill="#1877F2"
                />
                <path
                    d="M8.5 12.2l2.35 2.35L15.7 9.7"
                    stroke="#FFFFFF"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
        </span>
    );
};

export default VerifiedBadge;
