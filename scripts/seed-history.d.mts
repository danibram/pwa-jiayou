import type { ContentRegistry } from './content-publish.mjs';

export function readHistory(path?: string): ContentRegistry;
export function storeHistory(path: string, registry: ContentRegistry): void;
