/// <reference types="vite/client" />

// Types of the build-time variables read through import.meta.env.
interface ImportMetaEnv {
  readonly VITE_GOOGLE_BOOKS_API_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
