/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Origin backend untuk deployment lintas-origin, tanpa `/api` dan tanpa slash akhir. */
  readonly VITE_API_BASE_URL?: string;
  /** Origin Socket.IO; default mengikuti VITE_API_BASE_URL. */
  readonly VITE_SOCKET_URL?: string;
}
