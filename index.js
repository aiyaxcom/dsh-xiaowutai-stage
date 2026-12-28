// 小舞台 · Host 入口：把同源 HTTP 服务挂到 DSH 的 webServer 上。
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createXiaowutaiServer } from './server.js'

export const name = 'xiaowutai'
export const inject = ['webServer']

export function apply(ctx, config = {}) {
  const pluginDir = path.dirname(fileURLToPath(import.meta.url))
  const web = typeof ctx.get === 'function' ? ctx.get('web') : (ctx.web || null)
  const llm = typeof ctx.get === 'function' ? ctx.get('llm') : (ctx.llm || null)
  const defaultModel = typeof ctx.get === 'function' ? ctx.get('agentDefaultModel') : null
  const modelController = typeof ctx.get === 'function' ? ctx.get('modelController') : null
  const server = createXiaowutaiServer({ pluginDir, config, web, llm, defaultModel, modelController })
  ctx.effect(() => {
    const off = ctx.webServer.register({
      kind: 'prefix',
      path: '/xiaowutai',
      handler: (req, res) => server.handle(req, res),
    })
    return () => {
      try {
        if (typeof off === 'function') off()
        else if (off && typeof off.dispose === 'function') off.dispose()
      } catch {}
      server.dispose()
    }
  }, 'xiaowutai.routes')
}
