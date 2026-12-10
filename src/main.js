import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sans/latin-800.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import './ui/ui.css';
import './ui/ui-real.css';
import './ui/realms.css';
import './ui/surfaces.css';
import './ui/guides.css';
import './ui/library.css';
import './ui/profile-editor.css';
import gsap from 'gsap';
import { boot } from './app.js';
// scene builds can stall a frame; keep tweens on real time so fades never hang
gsap.ticker.lagSmoothing(0);
import { resetDatabase } from './services/mock/mock-database.js';
import { clearStored } from './services/browser-store.js';

const q = new URLSearchParams(location.search);
if (q.has('reset')) { clearStored(); resetDatabase(); history.replaceState(null, '', location.pathname); }
if (q.has('lineup')) import('./dev/lineup.js').then((m) => m.lineup(q.get('lineup')));
else document.fonts?.ready.then(() => boot());
