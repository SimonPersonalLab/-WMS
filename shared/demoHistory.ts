import type { Command, Snapshot } from './contract.ts'

// One row per sample tag. Each pair is a checkout and return, in days before today.
// Replay through the normal commands so the trend, ledger and history stay in sync.
const loans: [number, ...[number, number][]][] = [
  [8, [29, 27], [21, 19], [14, 13], [7, 5], [3, 1]],
  [10, [26, 25], [18, 16], [10, 8], [6, 3], [2, 0]],
  [11, [28, 26], [20, 17], [9, 7], [5, 4], [3, 1]],
  [15, [24, 21], [15, 14], [8, 6], [3, 2], [1, 0]],
  [25, [24, 23], [17, 14], [10, 9], [6, 4], [3, 2]],
  [2, [28, 26], [16, 15], [11, 9], [7, 6], [5, 4]],
  [5, [29, 25], [20, 16], [12, 10], [6, 5], [3, 1]],
  [12, [22, 20], [18, 17], [14, 12], [6, 4], [1, 0]],
  [22, [27, 26], [19, 16], [10, 7], [5, 2]],
  [13, [29, 24], [21, 20], [15, 12], [8, 6], [3, 1]],
  [17, [27, 23], [17, 15], [13, 11], [7, 6], [4, 1]],
  [20, [28, 26], [22, 18], [11, 9], [6, 3], [2, 1]],
  [21, [25, 21], [13, 10], [9, 7], [4, 2], [0, 0]],
]
export function demoHistory({ stock, today, updated }: Snapshot) {
  const start = Date.parse(today + 'T00:00:00+08:00')
  const now = Date.parse(updated.replace(' ', 'T') + '+08:00')
  const commands: { at: Date; command: Command }[] = []
  for (const [id, ...periods] of loans) {
    const tag = 'LW-' + String(id).padStart(6, '0')
    const item = stock.find((s) => s.tag === tag)
    if (!item?.bin || item.state !== 'available') throw new Error('请检查演示标签 ' + tag)
    let version = item.version
    function schedule(days: number, hour: number, command: Command) {
      const time = start - days * 86400000 + (hour * 60 + id) * 60000
      commands.push({ at: new Date(Math.min(time, now)), command })
    }
    for (const [out, back] of periods) {
      const order = 'WO-DEMO-' + id + '-' + out
      schedule(out, 9, {
        action: 'issue',
        tag,
        scan: tag,
        version: version++,
        qty: item.qty,
        order,
        department: '检修班',
        person: '演示领用人',
        equipment: '机组',
        purpose: '检修备料',
      })
      schedule(back, 13, {
        action: 'return',
        tag,
        scan: tag,
        version: version++,
        reason: '检修未用，整件退回',
      })
      schedule(back, 14, {
        action: 'inspect',
        tag,
        version: version++,
        pass: true,
        report: 'QC-' + order,
      })
      schedule(back, 15, { action: 'putaway', tag, scan: tag, version: version++, bin: item.bin })
    }
  }
  for (const id of [3, 13, 26]) {
    const tag = 'LW-' + String(id).padStart(6, '0')
    const row = stock.find((s) => s.tag === tag)
    if (!row?.bin || row.state !== 'available') continue
    const version = row.version + commands.filter(({ command: c }) => 'tag' in c && c.tag === tag).length
    commands.push({
      at: new Date(start - 86400000 + (16 * 60 + id) * 60000),
      command: {
        action: 'count',
        tag,
        scan: tag,
        bin: row.bin,
        version,
        actual: id === 26 ? row.qty - 1 : row.qty,
        reason: id === 26 ? '缺少一件，待核对领料单' : '例行抽盘',
      },
    })
  }
  return commands.sort((a, b) => +a.at - +b.at)
}
