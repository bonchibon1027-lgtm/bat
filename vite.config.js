import { defineConfig } from 'vite';

// GitHub Pages（https://<user>.github.io/<repo>/）のような下層の URL でも動くよう、参照を相対パスにする
export default defineConfig({
  base: './',
});
