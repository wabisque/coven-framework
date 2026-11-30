// What TypeScript makes of backups (H42): the service's methods and what a run and a dump on disk are. Checked by `tsc -p packages/backup/tests`, never run.
import { Backups } from "@coven-js/backup";
import type { BackupFile, BackupResult } from "@coven-js/backup";

export async function backups(service: Backups) {
  const result: BackupResult = await service.run();
  const files: BackupFile[] = await service.list();
  const removed: string[] = await service.clean(3);
  const latest: BackupResult | null = await service.latest();
  const newest: BackupFile = await service.find();

  await service.restore(newest);
  // @ts-expect-error: keep is a number.
  await service.clean("3");
  // @ts-expect-error: restore takes a dump found by find(), not its name.
  await service.restore("ledger-20261129-020000.sql.gz");

  return [result.ok, files.map(file => file.bytes), removed, latest?.finishedAt, service.config.keep];
}
