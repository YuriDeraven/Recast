# Recast

A file converter that runs entirely in the browser. No uploads, no accounts, no server code.

## Run it

    npm install
    npm run dev       # local development
    npm run build     # production build in dist/

## Deploy on Vercel

1. Create an empty GitHub repository and push this folder to it.
2. In Vercel choose **Add New > Project** and import the repository.
3. Keep the detected settings (Vite, `npm run build`, output `dist`) and press **Deploy**.

## Where things are

- `src/formats.ts`: every format and which conversions are offered
- `src/excluded.json`: conversions that failed testing and are hidden
- `src/engines/`: one file per converter
- `scripts/pages.mjs`: the search landing pages, one line per conversion
- `tests/`: browser test harness (`node tests/matrix.cjs image` with `npm run dev -- --port 5199`)

## Licence

GPL-3.0-or-later. FFmpeg's WebAssembly build and Pandoc are GPL, so keep the source public.
