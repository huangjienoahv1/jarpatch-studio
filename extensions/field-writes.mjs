export const name = 'field_writes';
export const description = '列出快照中写入字段的位置';
export function analyze(snapshot) {
  return snapshot.references.filter(row => row.includes('→ 写 '));
}
