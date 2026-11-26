# Stopping one core on a shared replication stream

Two peers replicate two Hypercores, X and Y, over one stream. One peer wants to stop X on that
stream and keep Y running.

With the published `hypercore` there is no public call for this. The public ways to stop are
closing the core, which stops it on every stream, and destroying the stream, which stops every
core and every other protocol on it. The replicator's internal `detachFrom(mux)` only unpairs: the
channel that is already open keeps serving.

The branch [`ok/hypercore#unreplicate`](https://github.com/ok/hypercore/tree/unreplicate) adds
`core.unreplicate(stream)`, the counterpart of `core.replicate(stream)`.

## Run it

```
npm install
npm run release   # hypercore 11.40.5 from npm
npm run fix       # the branch, pinned to commit 3811edd
```

`repro.js` appends a new block to X and Y after the stop and reports what reached the other peer.

## Output

Node 22, macOS. The same text is in `output.txt`.

```
hypercore-release (11.40.5)
  core.unreplicate is a function: false
  replicator.detachFrom(mux), the internal unpair
    X stopped on the stream:  false   (remote length 2, remote peers 1)
    Y still replicates:       true
    stream still open:        true
hypercore-fix (11.40.5)
  core.unreplicate is a function: true
  replicator.detachFrom(mux), the internal unpair
    X stopped on the stream:  false   (remote length 2, remote peers 1)
    Y still replicates:       true
    stream still open:        true
  core.unreplicate(stream)
    X stopped on the stream:  true   (remote length 1, remote peers 0)
    Y still replicates:       true
    stream still open:        true
```

Reading it:

- On the release, the only thing short of closing the core or the stream is the internal unpair,
  and it does not stop X: the remote still receives the new block.
- The branch leaves that internal call unchanged, so its first block is identical.
- `core.unreplicate(stream)` stops X, leaves Y replicating and leaves the stream open.

hypercore 11.40.5 is also the head of upstream `main` (`0729b33`) at the time of writing, so the
release column covers both.
