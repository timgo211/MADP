/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_OSRM_URL?: string;
  readonly VITE_TILES_URL?: string;
  readonly VITE_TILES_ATTRIBUTION?: string;
}
