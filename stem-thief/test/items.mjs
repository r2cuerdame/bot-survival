import fs from 'node:fs';
import { useItems } from '../js/core.js';

useItems(JSON.parse(fs.readFileSync(new URL('../audio/items/items.json', import.meta.url), 'utf8')));
