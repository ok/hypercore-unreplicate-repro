// Two cores, X and Y, replicate from peer A to peer B over ONE stream.
// A then wants to stop X on that stream and keep Y running.
//
//   node repro.js hypercore-release   the published package
//   node repro.js hypercore-fix       the branch that adds core.unreplicate(stream)

const fs = require('fs')
const os = require('os')
const path = require('path')

const name = process.argv[2] || 'hypercore-release'
const Hypercore = require(name)
const version = require(name + '/package.json').version

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'unreplicate-repro-'))
let dirs = 0

main().then(
  () => fs.rmSync(tmp, { recursive: true, force: true }),
  (err) => {
    console.error(err)
    process.exit(1)
  }
)

async function main() {
  console.log(`${name} (${version})`)
  console.log(`  core.unreplicate is a function: ${typeof Hypercore.prototype.unreplicate === 'function'}`)

  await attempt('replicator.detachFrom(mux), the internal unpair', (x, stream) => {
    x.core.replicator.detachFrom(stream.noiseStream.userData)
  })

  if (typeof Hypercore.prototype.unreplicate === 'function') {
    await attempt('core.unreplicate(stream)', (x, stream) => {
      x.unreplicate(stream)
    })
  }
}

async function attempt(label, stop) {
  const xA = await create()
  const yA = await create()

  await xA.append('x0')
  await yA.append('y0')

  const xB = await create(xA.key)
  const yB = await create(yA.key)

  const sA = xA.replicate(true, { keepAlive: false })
  const sB = xB.replicate(false, { keepAlive: false })

  sA.on('error', noop)
  sB.on('error', noop)
  sA.pipe(sB).pipe(sA)

  yA.replicate(sA)
  yB.replicate(sB)

  await xB.get(0)
  await yB.get(0)

  stop(xA, sA)

  await xA.append('x1')
  await yA.append('y1')

  const y1 = await yB.get(1, { timeout: 2000 }).then(String, () => null)
  await sleep(500)

  console.log(`  ${label}`)
  console.log(`    X stopped on the stream:  ${xB.length === 1 && xB.peers.length === 0}   (remote length ${xB.length}, remote peers ${xB.peers.length})`)
  console.log(`    Y still replicates:       ${y1 === 'y1'}`)
  console.log(`    stream still open:        ${!sA.destroying && !sB.destroying}`)

  sA.destroy()
  sB.destroy()
  await Promise.all([xA.close(), yA.close(), xB.close(), yB.close()])
}

async function create(key) {
  const core = new Hypercore(path.join(tmp, String(dirs++)), key)
  await core.ready()
  return core
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function noop() {}
