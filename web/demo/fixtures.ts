import { timeInChina } from '../../shared/contract'
import type { Material, Stock, Snapshot } from '../../shared/contract'

// Synthetic records for the standalone UI. No live warehouse data.
const products: [string, string, string, string, string, Material['tracking']][] = [
  ['深沟球轴承', '6208-2RS1 / C3', '机械备件', '套', 'bearing', 'batch'],
  ['压力变送器', 'PT-100 · 0–10 MPa', '仪器仪表', '台', 'sensor', 'serial'],
  ['O 型密封圈', 'Φ50 × 3.55 mm · NBR', '密封材料', '个', 'seal', 'batch'],
  ['中间继电器', 'RX-2 · DC 24V', '电气备件', '只', 'relay', 'batch'],
  ['工业插头', 'IP67 · 3 芯 32A', '消耗型材料', '个', 'plug', 'batch'],
  ['电磁换向阀', 'V-06 · DC 24V', '液压备件', '件', 'valve', 'serial'],
  ['六角螺栓', 'M12 × 60 · 8.8 级', '机械备件', '个', 'bolt', 'batch'],
  ['绝缘胶带', '18 mm × 10 m', '消耗型材料', '卷', 'seal', 'batch'],
  ['温度传感器', 'Pt100 · WZP', '仪器仪表', '支', 'sensor', 'serial'],
  ['调速器控制模块', 'PLC · AI 8', '电气备件', '块', 'relay', 'serial'],
  ['液压油滤芯', '10 μm', '液压备件', '支', 'bolt', 'batch'],
  ['圆柱滚子轴承', 'NU 2208', '机械备件', '套', 'bearing', 'batch'],
  ['骨架油封', 'TC 65 × 90 × 12', '密封材料', '件', 'seal', 'batch'],
  ['接触器', 'AC 220V · 25A', '电气备件', '只', 'relay', 'batch'],
  ['球阀', 'DN 25 · PN 16', '液压备件', '件', 'valve', 'batch'],
  ['工业连接器', 'IP67 · 32A', '电气备件', '套', 'plug', 'batch'],
]
const locations = ['备件主仓', '厂房现场仓', '大坝现场仓']
const lots: [number, number, number, number | null, Stock['state']?, string?][] = [
  [0, 1, 24, null],
  [1, 2, 1, null],
  [2, 1, 86, 18],
  [3, 1, 6, null],
  [4, 2, 5, null],
  [5, 1, 1, null, 'pending'],
  [6, 3, 30, null],
  [7, 1, 12, 312],
  [8, 2, 1, null, 'ready'],
  [9, 1, 1, null],
  [10, 1, 18, 430],
  [11, 2, 5, null],
  [12, 3, 22, 27],
  [13, 2, 8, null, 'held'],
  [14, 1, 6, null],
  [15, 3, 2, null, 'transit', 'LW01'],
  [0, 3, 7, null],
  [1, 1, 1, null, 'pending'],
  [2, 2, 19, -3],
  [3, 3, 10, null],
  [5, 3, 1, null],
  [7, 2, 2, 258],
  [9, 2, 1, null, 'issued'],
  [11, 1, 3, null, 'ready'],
  [12, 1, 24, 357],
  [14, 2, 12, null, 'frozen'],
]
function bin(w: number, i: number) {
  return 'ABC'[w - 1] + '-0' + (Math.floor(i / 3) + 1) + '-0' + ((i % 3) + 1)
}
export function fixtures(): Snapshot {
  const now = Date.now()
  const day = (days: number) => timeInChina(new Date(now + days * 86400000)).slice(0, 10)
  const materials = products.map(([name, spec, category, unit, icon, tracking], i) => ({
    sku: 'DEMO-' + (101 + i),
    name,
    spec,
    category,
    unit,
    icon,
    tracking,
    brand: '演示品牌',
  }))
  const warehouses = locations.map((name, i) => ({ name, id: 'LW0' + (i + 1), station: '示范水电站' }))
  const stock = lots.map(([index, w, qty, days, state = 'available', dest], i): Stock => ({
    tag: 'LW-' + String(i + 1).padStart(6, '0'),
    sku: materials[index].sku,
    ref: (materials[index].tracking === 'serial' ? 'SN-' : 'B-') + (200001 + i),
    qty,
    state,
    expiry: days === null ? null : day(days),
    warehouse: warehouses[w - 1].id,
    dest: dest ?? null,
    version: 1,
    bin: ['available', 'frozen'].includes(state) ? bin(w, i % 18) : null,
    source: 'PO-' + (1001 + i),
  }))
  return {
    mode: 'demo',
    actor: '演示仓管员',
    today: day(0),
    updated: timeInChina(new Date(now)),
    materials,
    warehouses,
    stock,
    bins: warehouses.flatMap(({ id }, i) =>
      Array.from({ length: 18 }, (_, j) => ({ warehouse: id, code: bin(i + 1, j) })),
    ),
    policies: [
      [1, 0, 10],
      [1, 3, 10],
      [2, 2, 5],
      [2, 4, 8],
      [1, 7, 5],
      [3, 12, 12],
      [3, 0, 3],
    ].map(([w, i, minimum]) => ({ warehouse: warehouses[w - 1].id, sku: materials[i].sku, minimum })),
    events: stock.map((r, i) => ({
      id: crypto.randomUUID(),
      action: 'initial',
      actor: '演示数据',
      at: day(-60 - i) + ' 09:00:00',
      tag: r.tag,
      related: null,
      warehouse: r.warehouse,
      destination: r.dest,
      note: '演示期初库存登记',
      before_json: null,
      after_json: JSON.stringify(r),
    })),
  }
}
