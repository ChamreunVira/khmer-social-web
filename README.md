# kh-social web

To install dependencies:

```bash
bun install
```

To start a development server:

```bash
bun dev
```

To run for production:

```bash
bun start
```

This project was created using `bun init` in bun v1.3.3. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.

## SEO

The app ships with:

- Default metadata in `index.html` (title, description, keywords, canonical, robots, Open Graph, Twitter Card, manifest, and JSON-LD).
- Per-route metadata via `useSeo` in `src/lib/seo.ts` — updates title, description, canonical URL, Open Graph/Twitter tags, robots (`noindex` for private/auth pages), and structured data for posts and profiles.
- Branded social preview image at `public/og-image.png`, PWA icons, and `public/site.webmanifest`.
- `public/robots.txt` and `public/sitemap.xml`.
- Branded `public/apple-touch-icon.png` and `public/icons/*` icons.

Configure the public production origin in `.env` (see `.env.example`):

```bash
VITE_SITE_URL=https://your-domain.com
```

`VITE_SITE_URL` is injected into `index.html` at build time and used for runtime canonical/Open Graph URLs. If the domain changes, also update the URLs in `public/robots.txt` and `public/sitemap.xml`.

> Note: this is a client-rendered Vite SPA. Metadata is updated at runtime for search engines that execute JavaScript; social crawlers that do not run JavaScript only see the static defaults in `index.html`. For rich per-post/profile social previews, add prerendering/SSR or an edge middleware that injects route metadata.

## Media uploads

- Upload requests (`FormData`) automatically use a longer timeout (`VITE_UPLOAD_TIMEOUT_MS`, default 10 minutes) instead of the 30 second API timeout.
- Post, story, and registration uploads display upload progress where applicable.
- Images are resized and recompressed in the browser before upload (`src/lib/mediaOptimizer.ts`): post images up to 1920px, story images up to 1080×1920, profile images up to 640px, encoded as WebP/JPEG where supported.
- Media is stored on Cloudinary behind the backend's `StorageService`. The server validates the actual file signature (not just the browser MIME type) and enforces limits: avatars 5 MB, post images 10 MB, story images 10 MB, videos 100 MB, story audio 10 MB, and up to 10 files / 100 MB total per post.
- Supported types: JPEG, PNG, WebP, GIF, AVIF for images; MP4, WebM, OGG, MOV for videos; MP3, WAV, OGG, M4A, AAC, FLAC, WebM for story audio.
- Large video uploads show a size warning; videos over 100 MB are rejected client-side and server-side. For actual video transcoding/compression, optimize on the backend with FFmpeg or a media service (browser-side video transcoding is slow and format-limited).

## YouTube story audio

Story background music is searched and selected from YouTube using the official YouTube Data API v3 and played with the official YouTube IFrame Player API (no audio extraction/downloading).

Configure `.env`:

```bash
VITE_YOUTUBE_API_KEY=your_youtube_data_api_key
```

1. Enable **YouTube Data API v3** in Google Cloud Console.
2. Restrict the API key to your website's HTTP referrers.
3. Backend contract: `POST /stories` should accept an optional `youtubeVideoId` form field, store it, and return `youtubeVideoId` on story responses. Existing uploaded `audio`/`audioUrl` stories remain supported.

If the API key is missing, the story creator shows a configuration message instead of search results. Autoplay can be blocked by the browser until the viewer taps the **Sound** button in the story header.
