// Railway skips every folder named node_modules when it uploads, and the web build
// keeps its icon fonts in backend/public/assets/node_modules. This moves them to
// backend/public/assets/vendor (a copy) and updates the links to them, so the icons show online.
import { cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const publicDir = join('backend', 'public');
const from = join(publicDir, 'assets', 'node_modules');
const to = join(publicDir, 'assets', 'vendor');

if (existsSync(from)) {
  cpSync(from, to, { recursive: true });
}

let changed = 0;
function fixLinks(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      fixLinks(path);
    } else if (['.js', '.html', '.json', '.css'].includes(extname(name))) {
      const text = readFileSync(path, 'utf8');
      if (text.includes('assets/node_modules/')) {
        writeFileSync(path, text.split('assets/node_modules/').join('assets/vendor/'));
        changed += 1;
      }
    }
  }
}
fixLinks(publicDir);
console.log(`Web assets ready: fonts moved to assets/vendor, ${changed} files updated.`);
