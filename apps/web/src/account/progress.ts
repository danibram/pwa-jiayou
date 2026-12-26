import { batches, type Actions } from './actions';
import type { LearningEvent, StoredSchedulerConfig } from '@jiayou/learning/types';
import type { LearningStore } from '../stores/learningStore';
import type { SyncCheckpoint } from '../persistence/learning/types';

type RecordKind = 'event' | 'config';
export function progressSync(actions: Actions, account: string, store: LearningStore) {
  async function append(sent: SyncCheckpoint, kind: RecordKind, records: { id: string }[]) {
    for (const payload of batches(records)) {
      await actions.call('learning.append', { account, kind, payload });
    }
    for (const row of records) sent[kind].add(row.id);
  }

  return async () => {
    const { repo } = await store.init();
    const sent = await repo.loadSync() ?? { account, cursor: 0, event: new Set<string>(), config: new Set<string>() };
    if (sent.account !== account) throw new Error('El historial pertenece a otra cuenta.');
    const backup = await store.exportBackup();
    const events: LearningEvent[] = [];
    const configs: StoredSchedulerConfig[] = [];
    let after = sent.cursor;
    for (;;) {
      const rows = await actions.call('learning.read', { account, after });
      if (!Array.isArray(rows)) throw new Error('No se pudo leer el historial.');
      for (const row of rows) {
        if (!Number.isSafeInteger(row?.position) || row.position <= after ||
            (row.kind !== 'config' && row.kind !== 'event')) throw new Error('Registro de progreso inválido.');
        after = row.position;
        const record = JSON.parse(row.payload);
        if (row.kind === 'config') configs.push(record);
        else events.push(record);
      }
      if (rows.length < 50) break;
    }
    const received = after !== sent.cursor;
    if (received) {
      await store.mergeBackup({ ...backup, events, configs });
      sent.cursor = after;
      for (const row of configs) sent.config.add(row.id);
      for (const row of events) sent.event.add(row.id);
    }

    // A partial upload must still replay. Send configs before reviews and voids after their targets.
    const settings = backup.configs.filter(row => !sent.config.has(row.id));
    await append(sent, 'config', settings);
    const missing = backup.events.filter(row => !sent.event.has(row.id));
    await append(sent, 'event', missing.filter(row => row.type !== 'attempt-voided'));
    await append(sent, 'event', missing.filter(row => row.type === 'attempt-voided'));
    if (received || settings.length || missing.length) await repo.saveSync(sent);
  };
}
