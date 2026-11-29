const MB = 1024*1024;
export const backupLimits = {compressed:256*MB, expanded:768*MB, manifest:32*MB, attachment:20*MB, entries:60000};

export class BackupError extends Error {
  constructor(message:string,readonly status=400) { super(message); }
}

export function checkBackupLimit(kind:keyof typeof backupLimits,size:number) {
  if (size<=backupLimits[kind]) return;
  const messages = {
    compressed:"备份 ZIP 超过 256 MB。",
    expanded:"备份解压后的大小超过 768 MB。",
    manifest:"备份的数据清单超过 32 MB。",
    attachment:"备份中的单个附件超过 20 MB。",
    entries:"备份包含的文件过多。",
  };
  throw new BackupError(messages[kind],413);
}
