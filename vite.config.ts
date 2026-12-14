import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// mashqapp.github.io is a user site, so it is served from the domain root.
export default defineConfig({
  base: '/',
  plugins: [preact()],
});
