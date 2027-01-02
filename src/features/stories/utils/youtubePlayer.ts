export interface YouTubePlayer {
    playVideo: () => void;
    pauseVideo: () => void;
    destroy: () => void;
    getPlayerState: () => number;
}

interface YouTubePlayerEvent {
    target: YouTubePlayer;
    data: number;
}

export interface YouTubePlayerOptions {
    videoId: string;
    playerVars?: Record<string, string | number>;
    events?: {
        onReady?: (event: YouTubePlayerEvent) => void;
        onStateChange?: (event: YouTubePlayerEvent) => void;
    };
}

export interface YouTubeApi {
    Player: new (element: HTMLElement | string, options: YouTubePlayerOptions) => YouTubePlayer;
}

type YouTubeWindow = Window & {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
};

let apiPromise: Promise<YouTubeApi> | null = null;

export const loadYouTubeIframeApi = (): Promise<YouTubeApi> => {
    if (typeof window === "undefined") {
        return Promise.reject(new Error("YouTube player is only available in the browser."));
    }

    const ytWindow = window as YouTubeWindow;
    if (ytWindow.YT?.Player) return Promise.resolve(ytWindow.YT);
    if (apiPromise) return apiPromise;

    apiPromise = new Promise<YouTubeApi>((resolve, reject) => {
        const previousReady = ytWindow.onYouTubeIframeAPIReady;
        ytWindow.onYouTubeIframeAPIReady = () => {
            previousReady?.();
            if (ytWindow.YT?.Player) resolve(ytWindow.YT);
            else reject(new Error("YouTube player failed to initialize."));
        };

        const existingScript = document.querySelector<HTMLScriptElement>(
            'script[src="https://www.youtube.com/iframe_api"]',
        );
        // If a script exists but the API/loader promise is not available, the
        // previous load failed or was blocked; remove it so retries work.
        existingScript?.remove();

        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        script.onerror = () => {
            script.remove();
            apiPromise = null;
            reject(new Error("Unable to load the YouTube player."));
        };
        document.head.appendChild(script);
    });

    return apiPromise;
};
