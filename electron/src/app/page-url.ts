import * as path from 'path';
import { config } from '../utils/config';

const devUrl = `http://127.0.0.1:3000`;
// The bundle and the page it serves sit in the same folder (dist-electron).
const prodUrl = `file://${path.join(__dirname, 'index.html')}`;

/** The one document Tockler's windows show. Routes are hash routes of this page. */
export const pageUrl = config.isDev ? devUrl : prodUrl;
