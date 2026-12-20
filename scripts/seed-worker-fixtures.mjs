import { spawnSync } from 'node:child_process'
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import fixtures from '../tests/worker/media-fixtures.json' with { type: 'json' }
import review from '../tests/worker/player-review-media.json' with { type: 'json' }
import identities from '../src/data/knowledge/team-review-identities.json' with { type: 'json' }
import teamKeys from '../worker/team-review-objects.json' with { type: 'json' }

const playerReview = process.argv[2] === '--player-review'
const state = playerReview ? process.argv[3] ?? '.wrangler/player-review' : process.argv[2] ?? '.wrangler/state'
const config = playerReview ? 'wrangler.player-review.local.jsonc' : 'wrangler.local.jsonc'
const bucket = playerReview ? 'muftaraq-player-review-local' : 'muftaraq-media-local-fixtures'
const root = fileURLToPath(new URL('../', import.meta.url))
const scratch = await mkdtemp(join(tmpdir(), 'muftaraq-media-fixture-'))
const generated = join(scratch, playerReview ? 'signal.wav' : 'sequence.bin')
const files = playerReview ? [review.origin, review.video, ...identities.map(identity => ({
  key: teamKeys[identity.mediaId], contentType: 'audio/mpeg', file: `public${identity.legacyPath}`,
}))] : [fixtures.bytes, fixtures.audio, fixtures.video]

function signal(durationMs) {
  const sampleRate = 8000
  const samples = sampleRate * durationMs / 1000
  const data = Buffer.alloc(44 + samples * 2)
  data.write('RIFF', 0)
  data.writeUInt32LE(data.length - 8, 4)
  data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(1, 22)
  data.writeUInt32LE(sampleRate, 24)
  data.writeUInt32LE(sampleRate * 2, 28)
  data.writeUInt16LE(2, 32)
  data.writeUInt16LE(16, 34)
  data.write('data', 36)
  data.writeUInt32LE(samples * 2, 40)
  for (let i = 0; i < samples; i++) data.writeInt16LE(Math.round(800 * Math.sin(2 * Math.PI * 440 * i / sampleRate)), 44 + i * 2)
  return data
}

try {
  await writeFile(generated, playerReview ? signal(review.origin.durationMs) : Uint8Array.from({ length: 256 }, (_, index) => index))
  for (const fixture of files) {
    if (!fixture.key) throw new Error('Missing local fixture object key')
    const file = fixture.file ? join(root, fixture.file) : generated
    const result = spawnSync(process.execPath, [
      'node_modules/wrangler/bin/wrangler.js', 'r2', 'object', 'put', `${bucket}/${fixture.key}`,
      '--config', config, '--local', '--persist-to', state, '--file', file, '--content-type', fixture.contentType,
    ], { cwd: root, stdio: 'inherit', windowsHide: true })
    if (result.error) throw result.error
    if (result.status !== 0) throw new Error(`Could not seed local fixture ${fixture.key}`)
  }
} finally {
  await unlink(generated).catch(error => { if (error.code !== 'ENOENT') throw error })
  await rmdir(scratch)
}
