import type { Row } from '../model'
import { states } from '../../shared/contract'
export function download(rows: Row[]) {
  const cell = (v: unknown) =>
    '"' +
    String(v ?? '')
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"'
  const data = [
    [
      '物资编码',
      '品名',
      '规格型号',
      '品牌',
      '分类',
      '来源单据',
      '追踪方式',
      '批次或序列号',
      '标签码',
      '仓库',
      '库位',
      '标签数量',
      '单位',
      '有效期',
      '业务状态',
      '安全库存',
      '同仓可用数',
      '低库存',
      '临期',
      '过期',
      '目的仓',
    ],
    ...rows.map((r) => [
      r.sku,
      r.item.name,
      r.item.spec,
      r.item.brand,
      r.item.category,
      r.source,
      r.item.tracking === 'serial' ? '序列号' : '批次',
      r.ref,
      r.tag,
      r.place,
      r.bin,
      r.qty,
      r.item.unit,
      r.expiry,
      states[r.state],
      r.min,
      r.left,
      ...[r.low, r.soon, r.expired].map((v) => (v ? '是' : '否')),
      r.target,
    ]),
  ]
  const url = URL.createObjectURL(
    new Blob(['\uFEFF' + data.map((row) => row.map(cell).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = '示范库存明细.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
