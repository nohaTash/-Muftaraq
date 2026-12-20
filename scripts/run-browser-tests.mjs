import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { fixturePort } from '../tests/local-r2/port.ts'

// Start Vite as a direct child. On Windows, a shell/npm grandchild can outlive Playwright.
const processes = []
const args = process.argv.slice(2)
const videoFixture = args[0] === '--video-fixture'
const localR2 = args[0] === '--local-r2-fixture' || videoFixture
const env = { ...process.env, MUFTARAQ_E2E: '1', MUFTARAQ_VIDEO_FIXTURE: videoFixture ? '1' : '0' }
const modes = localR2
  ? [[fixturePort, 'local-r2-review', 'tests/local-r2/vite.config.ts']]
  : [[5173], [5174, 'real-audio-review']]
if (!localR2 && existsSync('public/video/ingested/FNJAN-KAYF-TAFHAM-NAFSAK.mp4')) modes.push([5175, 'local-media-review'])

function launch(args) {
  const child = spawn(process.execPath, args, { env, stdio: 'inherit', windowsHide: true })
  const done = new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', (code) => resolve(code ?? 1))
  })
  // Awaited by the caller and during cleanup, including if startup fails before readiness.
  void done.catch(() => {})
  const processInfo = { child, done }
  processes.push(processInfo)
  return processInfo
}

async function responds(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(750) })
    await response.body?.cancel()
    return response.ok
  } catch {
    return false
  }
}

async function start(port, mode, config) {
  const url = `http://127.0.0.1:${port}/@vite/client`
  if (await responds(url)) throw new Error(`Port ${port} is already serving Vite. Stop that server before running the suite.`)
  const args = ['node_modules/vite/bin/vite.js']
  if (mode) args.push('--mode', mode)
  if (config) args.push('--config', config)
  const server = launch(args)
  const expires = Date.now() + 30_000
  while (Date.now() < expires) {
    if (server.child.exitCode !== null) throw new Error(`Vite exited on port ${port}.`)
    if (await responds(url)) return
    await delay(200)
  }
  throw new Error(`Vite did not become ready on port ${port}.`)
}

function stopChildren() {
  for (const { child } of [...processes].reverse()) if (child.exitCode === null) child.kill()
}

process.once('SIGINT', stopChildren)
process.once('SIGTERM', stopChildren)
try {
  for (const [port, mode, config] of modes) await start(port, mode, config)
  const testArgs = localR2 ? ['--config', 'playwright.local-r2.config.ts', ...args.slice(1)] : args
  const runner = launch(['node_modules/@playwright/test/cli.js', 'test', ...testArgs])
  process.exitCode = await runner.done
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  stopChildren()
  await Promise.allSettled(processes.map(({ done }) => done))
}
