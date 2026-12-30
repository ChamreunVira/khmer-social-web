import { useEffect } from "react";

export const SITE_NAME = "khsocial";
export const DEFAULT_TITLE = "khsocial — Share & Connect";
export const DEFAULT_DESCRIPTION =
    "khsocial is a modern social network for sharing posts, stories, photos, and connecting with friends and creators.";
export const DEFAULT_IMAGE_PATH = "/og-image.png";
export const DEFAULT_IMAGE_ALT = "khsocial — Share & Connect";
export const DEFAULT_ROBOTS =
    "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

const JSON_LD_ID = "seo-jsonld";

const getSiteUrl = (): string => {
    const configured = import.meta.env.VITE_SITE_URL as string | undefined;
    const fallback =
        typeof window !== "undefined" ? window.location.origin : "https://khmer-social.vercel.app";
    return (configured?.trim() || fallback).replace(/\/+$/, "");
};

export const SITE_URL = getSiteUrl();

export const absoluteUrl = (pathOrUrl?: string): string => {
    if (!pathOrUrl) return `${SITE_URL}${DEFAULT_IMAGE_PATH}`;
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
    if (pathOrUrl.startsWith("//")) return `https:${pathOrUrl}`;
    return `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
};

export const truncateText = (text: string | null | undefined, maxLength = 160): string => {
    const clean = (text ?? "").replace(/\s+/g, " ").trim();
    if (clean.length <= maxLength) return clean;
    return `${clean.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
};

export const stripNicknameAt = (nickname?: string): string =>
    (nickname ?? "").replace(/^@/, "").trim();

const ensureMeta = (attribute: "name" | "property", key: string): HTMLMetaElement => {
    let element = document.head.querySelector<HTMLMetaElement>(
        `meta[${attribute}="${key}"]`,
    );
    if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
    }
    return element;
};

const setMeta = (attribute: "name" | "property", key: string, content: string): void => {
    ensureMeta(attribute, key).content = content;
};

const setCanonical = (href: string): void => {
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
        link = document.createElement("link");
        link.rel = "canonical";
        document.head.appendChild(link);
    }
    link.href = href;
};

const setJsonLd = (json: string): void => {
    const existing = document.getElementById(JSON_LD_ID);
    if (!json) {
        existing?.remove();
        return;
    }
    const script =
        (existing as HTMLScriptElement | null) ??
        (() => {
            const element = document.createElement("script");
            element.id = JSON_LD_ID;
            element.type = "application/ld+json";
            document.head.appendChild(element);
            return element;
        })();
    script.textContent = json;
};

export interface SeoConfig {
    title: string;
    description?: string;
    /** Canonical path (for example "/posts/12"). Defaults to the current pathname. */
    path?: string;
    image?: string;
    imageAlt?: string;
    type?: "website" | "article" | "profile";
    noindex?: boolean;
    jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

/**
 * Keeps document title, description, canonical, Open Graph, Twitter Card,
 * robots, and JSON-LD metadata in sync with the active route.
 */
export const useSeo = ({
    title,
    description = DEFAULT_DESCRIPTION,
    path,
    image,
    imageAlt = DEFAULT_IMAGE_ALT,
    type = "website",
    noindex = false,
    jsonLd,
}: SeoConfig): void => {
    const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : "";

    useEffect(() => {
        const fullTitle = title.includes(SITE_NAME) ? title : `${title} · ${SITE_NAME}`;
        const currentPath =
            typeof window !== "undefined" ? window.location.pathname || "/" : "/";
        const canonicalUrl = absoluteUrl(path ?? currentPath);
        const imageUrl = absoluteUrl(image);
        const robots = noindex ? "noindex, nofollow" : DEFAULT_ROBOTS;

        document.title = fullTitle;

        setMeta("name", "description", description);
        setMeta("name", "robots", robots);
        setCanonical(canonicalUrl);

        setMeta("property", "og:site_name", SITE_NAME);
        setMeta("property", "og:title", fullTitle);
        setMeta("property", "og:description", description);
        setMeta("property", "og:url", canonicalUrl);
        setMeta("property", "og:type", type);
        setMeta("property", "og:image", imageUrl);
        setMeta("property", "og:image:alt", imageAlt);
        setMeta("property", "og:locale", "en_US");

        setMeta("name", "twitter:card", "summary_large_image");
        setMeta("name", "twitter:title", fullTitle);
        setMeta("name", "twitter:description", description);
        setMeta("name", "twitter:image", imageUrl);
        setMeta("name", "twitter:image:alt", imageAlt);

        setJsonLd(jsonLdString);

        return () => {
            document.getElementById(JSON_LD_ID)?.remove();
        };
    }, [title, description, path, image, imageAlt, type, noindex, jsonLdString]);
};

export const defaultWebsiteJsonLd = (): Record<string, unknown>[] => [
    {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: SITE_NAME,
        alternateName: "Khmer Social",
        url: SITE_URL,
        description: DEFAULT_DESCRIPTION,
        inLanguage: "en",
    },
    {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: SITE_NAME,
        url: SITE_URL,
        logo: absoluteUrl("/favicon.svg"),
    },
];
