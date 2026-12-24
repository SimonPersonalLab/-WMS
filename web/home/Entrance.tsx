import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  MapPin,
  UserRound,
  Warehouse,
  X,
} from 'lucide-react'
import { demoAccount, roleName } from '../../shared/access'
import type { Directory, Session } from '../../shared/access'
import { api } from '../api'
import { Logo } from '../ui/Artwork'

type Enter = (session: Session) => void
function SignIn({ close, enter }: { close: () => void; enter: Enter }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [directory, setDirectory] = useState<Directory>()
  const [retry, setRetry] = useState(0)
  const [warehouse, choose] = useState('')
  const [visible, reveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, warn] = useState('')
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    let active = true
    api
      .directory()
      .then((result) => {
        if (active) setDirectory(result)
      })
      .catch(() => {
        if (active) warn('暂时无法读取仓库列表，请检查服务后重试。')
      })
    return () => {
      active = false
    }
  }, [retry])
  function select(value: string) {
    if (warehouse === value) return
    choose(value)
    warn('')
    reveal(false)
  }
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!directory || busy) return
    const form = new FormData(e.currentTarget)
    setBusy(true)
    warn('')
    try {
      const result = await api.login({
        warehouse,
        account: String(form.get('account')).trim(),
        password: String(form.get('password')),
      })
      enter(result)
    } catch (err) {
      warn(
        err instanceof Error && !(err instanceof TypeError || err instanceof DOMException)
          ? err.message
          : '登录失败，请检查连接后重试。',
      )
      setBusy(false)
    }
  }
  const example = directory?.demo ? demoAccount(warehouse) : undefined
  return (
    <dialog
      ref={dialog}
      aria-labelledby="loginTitle"
      className="loginBox"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      onClick={(e) => {
        if (!busy && e.target === dialog.current) close()
      }}
    >
      <form onSubmit={login}>
        <header>
          <h2 id="loginTitle">登录澜仓</h2>
          <button type="button" aria-label="关闭" className="iconBtn" onClick={close} disabled={busy}>
            <X size={20} />
          </button>
        </header>
        {!directory ? (
          <div role="status">
            {error ? (
              <>
                <p role="alert">{error}</p>
                <button
                  type="button"
                  onClick={() => {
                    warn('')
                    setRetry(retry + 1)
                  }}
                >
                  重新连接
                </button>
              </>
            ) : (
              '正在读取仓库…'
            )}
          </div>
        ) : (
          <fieldset disabled={busy}>
            <legend>选择登录身份</legend>
            <div className="rolePicker">
              {(
                [
                  ['', Building2, '管理全部仓库'],
                  [warehouse || directory.warehouses[0]?.id, Warehouse, '仅管理指定仓库'],
                ] as const
              ).map(([id, Icon, hint]) => {
                const picked = id === warehouse
                return (
                  <button
                    type="button"
                    key={hint}
                    disabled={id === undefined}
                    aria-pressed={picked}
                    onClick={() => select(id)}
                  >
                    <Icon size={22} />
                    <b>{roleName(id ?? 'single')}</b>
                    <small>{hint}</small>
                    {picked && <CheckCircle2 className="picked" size={16} />}
                  </button>
                )
              })}
            </div>
            {warehouse && (
              <label className="field">
                管理仓库
                <select value={warehouse} onChange={(e) => select(e.target.value)}>
                  {directory.warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div key={warehouse}>
              <label className="field">
                账号
                <span className="withIcon">
                  <UserRound size={17} />
                  <input
                    name="account"
                    required
                    maxLength={48}
                    autoComplete="username"
                    placeholder="请输入账号"
                    defaultValue={example?.account}
                  />
                </span>
              </label>
              <div className="field">
                <label htmlFor="password">密码</label>
                <span className="withIcon">
                  <KeyRound size={17} />
                  <input
                    id="password"
                    name="password"
                    required
                    maxLength={128}
                    autoComplete="current-password"
                    type={visible ? 'text' : 'password'}
                    placeholder="请输入密码"
                    defaultValue={example?.password}
                  />
                  <button
                    type="button"
                    className="iconBtn"
                    aria-label={visible ? '隐藏密码' : '显示密码'}
                    onClick={() => reveal(!visible)}
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </div>
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="primary wide" type="submit">
              {busy ? '正在登录…' : '登录'}
            </button>
            {example && <p className="demoNote">已填入演示账号和密码，可直接登录</p>}
          </fieldset>
        )}
      </form>
    </dialog>
  )
}

export function Entrance({ enter, expired }: { enter: Enter; expired: boolean }) {
  const [open, toggle] = useState(expired)
  return (
    <div className="entrance">
      <header>
        <div className="brand">
          <Logo />
          <div>
            澜仓 <b>WMS</b>
          </div>
        </div>
        <span>水电站仓储管理系统</span>
        <div className="station">
          <MapPin size={17} />
          示范水电站
        </div>
      </header>
      <main>
        <h1>
          一站管多仓，
          <br />
          一码查去向。
        </h1>
        <p>
          从收货上架到领用调拨，随时掌握备件流向。
          <br className="copyBreak" />
          库存不足、即将到期，提前安排补货。
        </p>
        <button onClick={() => toggle(true)}>
          <LogIn size={21} />
          登录
        </button>
        {expired && <p role="status">登录已失效，请重新登录。</p>}
      </main>
      {open && <SignIn enter={enter} close={() => toggle(false)} />}
    </div>
  )
}
