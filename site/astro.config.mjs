// @ts-check
import { defineConfig } from 'astro/config';

// Keep local development out of the live data stream.
if (process.env.NODE_ENV === 'production') {
  process.env.PUBLIC_GA4_MEASUREMENT_ID ??= 'G-1VTT9RHCT3';
}

// https://astro.build/config
export default defineConfig({
  site: 'https://wallpaper.starrudder.cc',
  devToolbar: { enabled: false },
});
