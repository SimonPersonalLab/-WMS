import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { states } from '../../shared/contract'
import type { Snapshot } from '../../shared/contract'
import type { Row, Task } from '../model'
export function Tag({ row: r, bin }: { row?: Row; bin?: string }) {
  return (
    <div className="paper">
      <div className={r && r.ref.length > 20 ? 'label longRef' : 'label'}>
        <QRCodeSVG value={r?.tag ?? bin!} level="Q" size={108} marginSize={4} />
        <div>
          {r ? (
            <>
              <strong>{r.item.name}</strong>
              <span>{r.item.spec}</span>
              <span>{r.sku}</span>
              <span>
                {r.item.tracking === 'serial' ? 'SN' : '批'} {r.ref}
              </span>
              <span>
                {r.bin ?? '未上架'}　{r.expiry ?? ''}
              </span>
            </>
          ) : (
            <>
              <strong>示范水电站</strong>
              <span>仓储库位</span>
            </>
          )}
          <b>{r?.tag ?? bin}</b>
        </div>
      </div>
    </div>
  )
}
function Field({
  label,
  name,
  placeholder,
  type = 'text',
  value,
  max,
  min,
  scan = false,
}: {
  label: string
  name: string
  placeholder?: string
  type?: string
  value?: string | number
  max?: number
  min?: number
  scan?: boolean
}) {
  return (
    <label className="field">
      {label}
      <input
        type={type}
        required={type !== 'date'}
        name={name}
        defaultValue={value}
        placeholder={placeholder}
        autoComplete="off"
        min={min}
        max={max}
        maxLength={scan ? 40 : 60}
        autoFocus={scan && name === 'scan'}
      />
    </label>
  )
}
export function Fields({
  data,
  task,
  scope,
  r,
}: {
  data: Snapshot
  task: Task
  scope: string
  r?: Row
}) {
  const [sku, setSku] = useState(data.materials[0]?.sku)
  const serial = data.materials.find((m) => m.sku === sku)?.tracking === 'serial'
  const wh = r?.dest ?? r?.warehouse
  const bins = data.bins.filter((b) => b.warehouse === wh)
  if (task === 'receive')
    return (
      <>
        <label className="field">
          收货仓库
          <select required name="warehouse" defaultValue={scope || data.warehouses[0]?.id}>
            {data.warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          物资
          <select required name="sku" value={sku} onChange={(e) => setSku(e.target.value)}>
            {data.materials.map((m) => (
              <option key={m.sku} value={m.sku}>
                {m.name}　{m.sku}
              </option>
            ))}
          </select>
        </label>
        <Field name="source" label="采购单 / 到货单号" placeholder="例如 PO-2401" />
        <Field
          key={sku}
          name="ref"
          label={serial ? '制造序列号' : '供应商批次'}
          placeholder="扫描或输入英文、数字、短横线等"
          scan
        />
        <div className="two">
          <Field
            key={sku}
            name="qty"
            label={serial ? '数量（逐件登记）' : '收货数量'}
            type="number"
            value={1}
            min={1}
            max={serial ? 1 : 9999999}
          />
          <Field name="expiry" type="date" label="有效期（选填）" />
        </div>
        <p className="hint">登记后生成实物码，验收通过并上架后方可领用。</p>
      </>
    )
  if (!r) return null
  return (
    <>
      {task === 'print' ? (
        <>
          <Tag row={r} />
          <p className="hint">
            60 × 40 mm 热转印标签。补打沿用原码，移库后请核实纸面库位。系统只记录打印申请。
          </p>
          <label className="field">
            打印原因
            <select name="reason">
              <option>首次制标</option>
              <option>原标污损</option>
              <option>库位变更</option>
              <option>测试校准</option>
            </select>
          </label>
        </>
      ) : task === 'inspect' ? (
        <>
          <label className="field">
            质量结论
            <select name="pass" required defaultValue="">
              <option value="" disabled>
                请选择验收结论
              </option>
              <option value="yes">合格，转待上架</option>
              <option value="no">不合格，转隔离</option>
            </select>
          </label>
          <Field label="检验单号 / 结论依据" name="report" />
        </>
      ) : (
        <>
          <p className="hint">
            {r.place}　{r.bin || states[r.state]}　{r.qty} {r.item.unit}　{r.ref}
          </p>
          <Field label={'实物复核　' + r.tag} name="scan" scan placeholder="请扫描实物标签" />
          {task === 'issue' && (
            <>
              <div className="two">
                <Field label="工单号" name="order" />
                <Field label="领用数量" name="qty" min={1} max={r.qty} type="number" value={1} />
              </div>
              <div className="two">
                <Field label="领用部门" name="department" />
                <Field label="领用人" name="person" />
              </div>
              <Field label="设备 / 部位" name="equipment" />
              <Field label="用途" name="purpose" />
              {r.qty > 1 && <p className="hint">部分领用会生成分包标签，请在交接前贴好新标。</p>}
            </>
          )}
          {task === 'return' && (
            <Field label="退库原因及包装状态" name="reason" placeholder="整标退库，退回后重新验收" />
          )}
          {task === 'transfer' && (
            <>
              <Field label="调拨单号" name="order" />
              <label className="field">
                调入仓库
                <select name="dest" required defaultValue="">
                  <option value="" disabled>
                    选择调入仓库
                  </option>
                  {data.warehouses
                    .filter((w) => w.id !== r.warehouse)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                </select>
              </label>
              <p className="hint">按整张标签发运，签收前两仓均不可领用。</p>
            </>
          )}
          {['accept', 'count', 'putaway'].includes(task) && (
            <>
              {task === 'accept' && (
                <label className="field">
                  签收仓库
                  <select name="warehouse" defaultValue={scope || r.dest!}>
                    {data.warehouses.map((w) => (
                      <option value={w.id} key={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <Field
                label={task === 'count' ? '盘点库位码' : '目标库位码'}
                name="bin"
                scan
                placeholder={task === 'count' ? '请扫描货架标签' : '扫描库位，例如 ' + bins[0]?.code}
              />
            </>
          )}
          {task === 'count' && (
            <>
              <Field type="number" name="actual" min={0} label="实盘数量" />
              <Field name="reason" label="盘点结论 / 差异原因" />
              <p className="hint">有差异时冻结该标签，等待复核，不改账面数量。</p>
            </>
          )}
        </>
      )}
    </>
  )
}
