import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

// Adresse publique du site : à régler (variable SITE_URL) quand le domaine officiel est connu.
const site = process.env.SITE_URL || 'https://scanlinkpay.com';

export default defineConfig({
  site,
  integrations: [react(), tailwind({ applyBaseStyles: false }), sitemap()],
  build: { inlineStylesheets: 'auto' },
});
