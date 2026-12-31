import { useEffect, useRef } from "react";
import { loadYouTubeIframeApi, type YouTubePlayer } from "../lib/youtubePlayer";

interface YouTubeAudioPlayerProps {
    videoId: string;
    paused: boolean;
    retryToken?: number;
    onBlockedChange?: (blocked: boolean) => void;
}

/**
 * Plays a selected YouTube video as story background audio using the
 * official YouTube IFrame Player API.
 */
const YouTubeAudioPlayer = ({
    videoId,
    paused,
    retryToken = 0,
    onBlockedChange,
}: YouTubeAudioPlayerProps) => {
    const hostRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<YouTubePlayer | null>(null);
    const readyRef = useRef(false);
    const pausedRef = useRef(paused);
    const blockedChangeRef = useRef(onBlockedChange);

    useEffect(() => {
        blockedChangeRef.current = onBlockedChange;
    }, [onBlockedChange]);

    useEffect(() => {
        let cancelled = false;
        let blockedTimer: number | undefined;

        readyRef.current = false;
        const container = hostRef.current;
        if (!container) return;
        container.replaceChildren();

        loadYouTubeIframeApi()
            .then((YT) => {
                if (cancelled || !hostRef.current) return;
                const host = document.createElement("div");
                hostRef.current.appendChild(host);

                new YT.Player(host, {
                    videoId,
                    playerVars: {
                        autoplay: 1,
                        controls: 0,
                        disablekb: 1,
                        fs: 0,
                        iv_load_policy: 3,
                        loop: 1,
                        modestbranding: 1,
                        playsinline: 1,
                        playlist: videoId,
                        rel: 0,
                        origin: window.location.origin,
                    },
                    events: {
                        onReady: (event) => {
                            if (cancelled) return;
                            playerRef.current = event.target;
                            readyRef.current = true;
                            if (!pausedRef.current) {
                                event.target.playVideo();
                                blockedTimer = window.setTimeout(() => {
                                    if (cancelled) return;
                                    const state = event.target.getPlayerState();
                                    if (state !== 1 && state !== 3) {
                                        blockedChangeRef.current?.(true);
                                    }
                                }, 1800);
                            }
                        },
                        onStateChange: (event) => {
                            if (cancelled) return;
                            if (event.data === 1) {
                                blockedChangeRef.current?.(false);
                                if (blockedTimer) window.clearTimeout(blockedTimer);
                            }
                        },
                    },
                });
            })
            .catch(() => {
                if (!cancelled) blockedChangeRef.current?.(true);
            });

        return () => {
            cancelled = true;
            if (blockedTimer) window.clearTimeout(blockedTimer);
            const player = playerRef.current;
            playerRef.current = null;
            readyRef.current = false;
            if (player) {
                try {
                    player.destroy();
                } catch {
                    // Player may already be removed by the iframe API.
                }
            }
        };
    }, [videoId]);

    useEffect(() => {
        pausedRef.current = paused;
        const player = playerRef.current;
        if (!player || !readyRef.current) return;
        if (paused) player.pauseVideo();
        else player.playVideo();
    }, [paused]);

    useEffect(() => {
        if (!retryToken) return;
        const player = playerRef.current;
        if (player && readyRef.current) player.playVideo();
    }, [retryToken]);

    return (
        <div
            ref={hostRef}
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-28 w-48 overflow-hidden opacity-0"
        />
    );
};

export default YouTubeAudioPlayer;
