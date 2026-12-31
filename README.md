# KH Social Web

Frontend for KH Social, built with React, Vite, and Bun.

## Getting Started

```bash
bun install
cp .env.example .env
bun run dev
```

## Build

```bash
bun run build
bun run preview
```

## Environment Variables

```bash
VITE_API_URL=https://khmer-social-api.onrender.com/api/v1
VITE_SITE_URL=https://your-domain.com
VITE_YOUTUBE_API_KEY=your_youtube_data_api_key
```

## Features

- **SEO:** page titles, social previews, sitemap, and PWA icons.
- **Media uploads:** images are compressed in the browser and stored on Cloudinary.
- **Story music:** search and play YouTube music in stories.

## Upload Limits

| File        | Max size |
| ----------- | -------- |
| Avatar      | 5 MB     |
| Post image  | 10 MB    |
| Story image | 10 MB    |
| Story audio | 10 MB    |
| Video       | 100 MB   |

Each post allows up to 10 files and 100 MB in total.

## Notes

- Enable **YouTube Data API v3** and restrict the key to your domain.
- If you change the domain, update `public/robots.txt` and `public/sitemap.xml`.
- Social apps only show the default preview, because the app is rendered in the browser.
