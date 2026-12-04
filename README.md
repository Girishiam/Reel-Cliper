# Reel Clipper

Make "ranking" shorts: add clips (or one long video and cut it into moments), give each a rank and a label,
add a title, and export a **1080×1920 MP4**. Everything runs in the browser — there is no backend and no database.

- **Saved on your device only:** settings and the clip list are kept in `localStorage`; the video files are kept in
  the browser's IndexedDB. Nothing is uploaded anywhere.
- **Mobile friendly:** the preview stays on top, controls are in tabs underneath.
- **Export:** rendered in the browser with WebCodecs + `mp4-muxer` (H.264 + AAC when the browser supports it).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

## Build

```bash
npm run build      # outputs to dist/
npm run preview
```

## Publish on Vercel

Option A – CLI (no GitHub needed):

```bash
npm i -g vercel
vercel login
vercel            # first deploy (answer the prompts; defaults are fine)
vercel --prod     # production deploy
```

Option B – GitHub: push this folder to a repo, then on vercel.com choose **Add New → Project → Import**.
Vercel detects Vite automatically (`vercel.json` is included: build `npm run build`, output `dist`).

## Browser support

Video encoding needs WebCodecs: use **Chrome or Edge** (desktop or Android). Recent Safari may not be able to export.
Editing and preview work in any modern browser.

## Using clips legally

Only use footage you own or have permission/licence to use. No app setting can make someone else's clip "copyright free".

## Project layout

```
src/App.jsx              main screen (tabs, clip list, export)
src/components/          ClipCard, CutModal, small form fields
src/lib/draw.js          draws one frame (title, video, rank list)
src/lib/exporter.js      renders the MP4
src/lib/usePlayer.js     live preview player
src/lib/db.js            IndexedDB storage for video files
src/lib/storage.js       localStorage for settings + project
```
