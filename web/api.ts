import { demoAccount, permitted, restrict, roleName } from '../shared/access'
import { http, invalidAccount } from './http'

export const api: typeof http =
  import.meta.env.VITE_USE_API === 'true'
    ? http
    : {
        async directory() {
          return { demo: true, warehouses: (await import('./demo')).loadDemo().warehouses }
        },
        async login(input) {
          const expected = demoAccount(input.warehouse)
          if (expected.account !== input.account || expected.password !== input.password)
            throw new Error(invalidAccount)
          return { token: crypto.randomUUID(), warehouse: input.warehouse }
        },
        async logout() {},
        async load({ warehouse }) {
          const data = (await import('./demo')).loadDemo()
          data.actor = roleName(warehouse)
          return restrict(data, warehouse)
        },
        async submit({ warehouse }, input, key) {
          const { loadDemo, submitDemo } = await import('./demo')
          const row = 'tag' in input ? loadDemo().stock.find((s) => s.tag === input.tag) : undefined
          if (!permitted(warehouse, input, row)) throw new Error('当前账号无权操作此仓库的物资')
          return submitDemo(input, key, roleName(warehouse) + ' / ' + demoAccount(warehouse).account)
        },
      }
