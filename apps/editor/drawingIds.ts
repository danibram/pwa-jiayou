import { readdirSync } from 'node:fs';

const forms = new URL('../web/src/components/origin/forms/', import.meta.url);

export const drawingIds = readdirSync(forms).filter(name => name.endsWith('.svg')).map(name => name.slice(0, -4)).sort();
