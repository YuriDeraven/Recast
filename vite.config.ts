import {defineConfig} from 'vite';
export default defineConfig({optimizeDeps:{exclude:['@ffmpeg/ffmpeg','@ffmpeg/util','@imagemagick/magick-wasm','pandoc-wasm']},worker:{format:'es'},build:{target:'es2022',chunkSizeWarningLimit:3000}});
