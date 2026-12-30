import { useEffect, useRef, type RefObject } from "react";

interface UseIntersectionObserverOptions {
    enabled?: boolean;
    rootMargin?: string;
    threshold?: number | number[];
    onIntersect: () => void;
}

export function useIntersectionObserver<T extends HTMLElement>({
    enabled = true,
    rootMargin = "0px",
    threshold = 0.1,
    onIntersect,
}: UseIntersectionObserverOptions): RefObject<T | null> {
    const targetRef = useRef<T | null>(null);
    const onIntersectRef = useRef(onIntersect);

    useEffect(() => {
        onIntersectRef.current = onIntersect;
    }, [onIntersect]);

    useEffect(() => {
        if (!enabled) return;
        const target = targetRef.current;
        if (!target || typeof IntersectionObserver === "undefined") return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    onIntersectRef.current();
                }
            },
            { rootMargin, threshold },
        );

        observer.observe(target);
        return () => observer.disconnect();
    }, [enabled, rootMargin, threshold]);

    return targetRef;
}
