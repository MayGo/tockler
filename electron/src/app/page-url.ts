import { config } from '../utils/config';

/** Packaged pages are served by page-protocol.ts under this scheme and host. */
export const PAGE_SCHEME = 'app';
export const PAGE_HOST = 'tockler';

const devUrl = `http://127.0.0.1:3000`;
const prodUrl = `${PAGE_SCHEME}://${PAGE_HOST}/index.html`;

/** The one document Tockler's windows show. Routes are hash routes of this page. */
export const pageUrl = config.isDev ? devUrl : prodUrl;
