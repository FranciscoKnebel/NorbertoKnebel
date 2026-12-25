/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly NORBERTO_GA_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
