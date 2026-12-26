import type { konaeRuntime } from '@jiayou/content';

export type Actions = NonNullable<ReturnType<typeof konaeRuntime>>['actions'];
const encoder = new TextEncoder();

export function* batches(records: readonly object[]) {
  let batch: string[] = [];
  let size = 2;
  for (const record of records) {
    const json = JSON.stringify(record);
    const bytes = encoder.encode(json).length + 1;
    if (size + bytes > 48000 && batch.length) {
      yield '[' + batch.join(',') + ']';
      size = 2;
      batch = [];
    }
    batch.push(json);
    size += bytes;
  }
  if (batch.length) yield '[' + batch.join(',') + ']';
}
