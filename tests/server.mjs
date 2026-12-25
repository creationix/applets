// Craft's Verso entries, run in memory: node tests/server.mjs
// Needs verso.mjs at the repository's root (it's ignored by git):
//   curl -fsSLO https://revision.studio/_revision/verso.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { load } from '../verso.mjs'

const T0 = Date.UTC(2026, 11, 25, 18)
const look = (name, more = {}) => ({ name, coat: 4, trim: 3, hat: 1, pack: 2, outfit: 0, skin: 1, hair: 2, dye: 20, ...more })
const refused = answer => answer.err?.message
const fails = (fn, pattern) => assert.throws(fn, error => pattern.test(error.message) || pattern.test(String(error.status)))

// Ann and Bob are friends. Ann's TV is a guest device of hers. Cy is a stranger.
function world (options = {}) {
  const app = load('_server', { now: T0, ...options })
  const as = (user, more = {}) => app.as({ user, ...more })
  const ann = as('ann', { friends: ['bob'], device: { id: 'd-phone', name: 'Ann’s phone', kind: 'full' } })
  const tv = as('ann', { friends: ['bob'], device: { id: 'd-tv', name: 'Living room TV', kind: 'guest' } })
  const bob = as('bob', { friends: ['ann'] })
  const cy = as('cy')
  return { app, ann, tv, bob, cy }
}

test('a new account starts with Pip, Sol and Kit, once', () => {
  const { ann, tv } = world()
  const first = tv.call('hello')
  assert.equal(first.guest, true)
  assert.equal(first.device, 'Living room TV')
  assert.deepEqual(first.players.map(p => p.name), ['Pip', 'Sol', 'Kit'])
  assert.ok(ann.call('customize', { slot: 1, look: look('Ada') }).ok)
  const again = ann.call('hello')
  assert.equal(again.guest, false)
  assert.deepEqual(again.players.map(p => p.name), ['Ada', 'Sol', 'Kit'])
})

test('signing in is needed for everything but plays', () => {
  const { app } = world()
  const nobody = app.as({})
  for (const [name, args] of [
    ['roster', {}], ['lobby', {}],
    ['customize', { slot: 1, look: look('X') }], ['add_player', { look: look('X') }],
    ['online', { slot: 1, instance: 'a'.repeat(24), code: 'BCDF', kind: 'Playground', xr: false }],
    ['resume_character', { slot: 1, world: 'w' }],
  ]) fails(() => nobody.call(name, args), /401|sign/i)
  // The lobby asks who's playing before it knows: signed out, nobody is.
  assert.equal(nobody.call('hello'), null)
})

test('a guest device plays and dresses its players, but only a full device adds one', () => {
  const { ann, tv } = world()
  ann.call('hello')
  const dressed = tv.call('customize', { slot: 2, look: look('Sunny', { outfit: 6, hat: 4 }) })
  assert.equal(dressed.ok.name, 'Sunny')
  assert.equal(dressed.ok.outfit, 6)
  fails(() => tv.call('add_player', { look: look('Zed') }), /403|guest/i)
  const added = ann.call('add_player', { look: look('  Zed  ') })
  assert.equal(added.ok.slot, 4)
  assert.equal(added.ok.name, 'Zed')
  assert.equal(tv.call('roster').players.length, 4)
})

test('players keep their rules: names, colours, one name each, 32 at most, own account only', () => {
  const { ann, cy } = world()
  ann.call('hello')
  fails(() => ann.call('customize', { slot: 1, look: look('') }), /1 to 18/)
  fails(() => ann.call('customize', { slot: 1, look: look('x'.repeat(19)) }), /1 to 18/)
  fails(() => ann.call('customize', { slot: 1, look: look('A\u0000b') }), /1 to 18/)
  fails(() => ann.call('customize', { slot: 1, look: look('Ok', { coat: 24 }) }), /color/)
  fails(() => ann.call('customize', { slot: 1, look: look('Ok', { outfit: 8 }) }), /outfit/)
  assert.match(refused(ann.call('customize', { slot: 1, look: look('sol') })), /different name/)
  assert.match(refused(ann.call('add_player', { look: look('KIT') })), /different name/)
  assert.match(refused(ann.call('customize', { slot: 9, look: look('Nine') })), /player on this account/)
  // Cy can't change Ann's players: an entry only ever reaches the caller's own.
  cy.call('hello')
  assert.ok(cy.call('customize', { slot: 1, look: look('Cy') }).ok)
  assert.equal(ann.call('roster').players[0].name, 'Pip')
  for (let i = 4; i <= 32; i++) assert.ok(ann.call('add_player', { look: look('P' + i) }).ok)
  assert.match(refused(ann.call('add_player', { look: look('One more') })), /32 players/)
})

const instance = n => String(n).padStart(24, '0')

test('the lobby shows the account’s games on every device and friends’ games, not strangers’', () => {
  const { app, ann, tv, bob, cy } = world()
  for (const each of [ann, bob, cy]) each.call('hello')
  assert.ok(tv.call('online', { slot: 2, instance: instance(1), code: 'BCDF', kind: 'Playground', xr: false }).ok)
  assert.ok(bob.call('online', { slot: 1, instance: instance(2), code: 'GHJK', kind: 'Playground', xr: true }).ok)
  assert.ok(cy.call('online', { slot: 1, instance: instance(3), code: 'LMNP', kind: 'Playground', xr: false }).ok)
  const mine = ann.call('lobby')
  assert.deepEqual(mine.games, [{ slot: 2, name: 'Sol', kind: 'Playground', xr: false, code: 'BCDF', device: 'Living room TV' }])
  assert.deepEqual(mine.friends, [{ id: 'bob', name: 'Pip', games: [{ slot: 1, name: 'Pip', kind: 'Playground', xr: true, code: 'GHJK' }] }])
  // Bob sees Ann's game but not which of her devices hosts it.
  assert.deepEqual(bob.call('lobby').friends[0].games, [{ slot: 2, name: 'Sol', kind: 'Playground', xr: false, code: 'BCDF' }])
  // Cy's game reaches nobody, and Cy sees no one's.
  assert.equal(JSON.stringify(ann.call('lobby')).includes('LMNP'), false)
  assert.deepEqual(cy.call('lobby').friends, [])
  // A game is gone a minute after its last heartbeat, and when its page says so.
  const later = app.as({ user: 'ann', friends: ['bob'] }).at(T0 + 61000)
  assert.deepEqual(later.call('lobby').games, [])
  assert.equal(tv.call('offline', { instance: instance(1) }), true)
  assert.deepEqual(ann.call('lobby').games, [])
  // Only the caller's own listing can be taken down.
  assert.equal(cy.call('offline', { instance: instance(2) }), false)
  assert.equal(ann.call('lobby').friends[0].games.length, 1)
})

test('hosting checks the player, the room code and the instance', () => {
  const { ann } = world()
  ann.call('hello')
  const host = more => ann.call('online', { slot: 1, instance: instance(1), code: 'BCDF', kind: 'Playground', xr: false, ...more })
  assert.match(refused(host({ slot: 7 })), /player on this account/)
  fails(() => host({ code: 'bcdf' }), /Invalid room/)
  fails(() => host({ code: 'BCDFGHJKL' }), /Invalid room/)
  fails(() => host({ instance: 'x'.repeat(24) }), /Sign in again/)
  fails(() => host({ kind: 'Arena' }), /Unknown game/)
  assert.ok(host({ kind: 'Guest' }).ok)
})

const snapshot = (x = 1) => JSON.stringify({ feet: [x, 20, 3], velocity: 0, hearts: 5, pack: { items: [], equipped: [] } })

test('a guest device saves its character, and only the latest session may', () => {
  const { ann, tv, cy } = world()
  ann.call('hello')
  const first = tv.call('resume_character', { slot: 2, world: 'w1' }).ok
  assert.deepEqual(first, { generation: 1 })
  assert.deepEqual(tv.call('save_character', { slot: 2, world: 'w1', generation: 1, sequence: 1, snapshot: snapshot(1) }).ok, { generation: 1, sequence: 1 })
  // An older sequence changes nothing.
  tv.call('save_character', { slot: 2, world: 'w1', generation: 1, sequence: 1, snapshot: snapshot(9) })
  // Another device takes the character over: the TV's next save is ignored and told so.
  const second = ann.call('resume_character', { slot: 2, world: 'w1' }).ok
  assert.equal(second.generation, 2)
  assert.equal(JSON.parse(second.snapshot).feet[0], 1)
  assert.deepEqual(tv.call('save_character', { slot: 2, world: 'w1', generation: 1, sequence: 2, snapshot: snapshot(5) }).ok, { generation: 2, sequence: 0 })
  assert.equal(JSON.parse(ann.call('character', { slot: 2, world: 'w1' }).snapshot).feet[0], 1)
  // Limits and ownership.
  assert.match(refused(tv.call('save_character', { slot: 2, world: 'w1', generation: 2, sequence: 1, snapshot: '{"feet":[1,2,3]}' })), /Invalid character save/)
  assert.match(refused(tv.call('save_character', { slot: 2, world: 'w1', generation: 2, sequence: 1, snapshot: snapshot().padEnd(32769, ' ') })), /Invalid character save/)
  assert.match(refused(tv.call('save_character', { slot: 2, world: 'w1', generation: 2, sequence: 0, snapshot: snapshot() })), /Invalid checkpoint/)
  fails(() => tv.call('resume_character', { slot: 2, world: 'w'.repeat(129) }), /Invalid world/)
  cy.call('hello')
  assert.equal(cy.call('character', { slot: 2, world: 'w1' }), null)
  assert.match(refused(cy.call('resume_character', { slot: 7, world: 'w1' })), /player on your account/)
})

const play = (seed = 'craft', more = {}) => JSON.stringify({ v: 1, world: { seed, role: 'solo' }, secs: 30, ...more })

test('anyone can send a play, within its limits; only the owner reads them', () => {
  const { app, ann } = world()
  const send = (id, log = play(), more = {}) => app.call('submit_play', { id, build: 'b1', channel: 'web', log, ...more })
  assert.deepEqual(send('play-0001'), { ok: true })
  assert.deepEqual(send('play-0001', play('craft', { secs: 90 })), { ok: true })
  for (const seed of ['custom', '0a1b2c3d']) assert.ok(send('play-' + seed, play(seed)).ok)
  assert.ok(send('play-noseed', JSON.stringify({ v: 1, secs: 0, errors: [] })).ok)
  assert.match(refused(send('play-typed', play('Alice'))), /isn't a play/)
  assert.match(refused(send('play-ABCDEF12', play('ABCDEF12'))), /isn't a play/)
  assert.match(refused(send('play-sneak', JSON.stringify({ world: { seed: 'craft' }, other: { seed: 'Alice' } }))), /isn't a play/)
  fails(() => send('short'), /isn't a play/)
  fails(() => send('play-0002', play(), { channel: 'tv' }), /isn't a play/)
  fails(() => send('play-0003', play('craft', { pad: 'x'.repeat(12000) })), /too long/)
  const owner = app.as({ user: 'tim', owner: true })
  const rows = owner.call('plays', { after: 0 })
  assert.equal(rows.length, 4)
  assert.equal(JSON.parse(rows.find(r => r.id === 'play-0001').log).secs, 90)
  fails(() => ann.call('plays', { after: 0 }), /403|owner/i)
  // A play can be replaced only for a day after it began; old ones go after 60 days.
  const tomorrow = app.as({}).at(T0 + 86400001)
  assert.deepEqual(tomorrow.call('submit_play', { id: 'play-0001', build: 'b1', channel: 'web', log: play() }), { ok: false })
  app.as({}).at(T0 + 61 * 86400000).call('submit_play', { id: 'play-late', build: 'b1', channel: 'store', log: play() })
  assert.deepEqual(owner.call('plays', { after: 0 }).map(r => r.id), ['play-late'])
})

test('500 new plays a day at most', () => {
  const { app } = world()
  for (let i = 0; i < 500; i++) app.call('submit_play', { id: 'play-' + String(i).padStart(4, '0'), build: 'b', channel: 'web', log: play() })
  assert.match(refused(app.call('submit_play', { id: 'play-more', build: 'b', channel: 'web', log: play() })), /enough for today/)
  // A session already sending may still replace its own.
  assert.ok(app.call('submit_play', { id: 'play-0007', build: 'b', channel: 'web', log: play() }).ok)
})

// What the SQL database held, in its own column names and types.
const legacy = {
  profiles: [
    { owner: 'ann', slot: 1, name: 'Ada', coat: 5, trim: 3, hat: 2, pack: 0, outfit: 6, skin: 4, hair: 3, dye: 20 },
    { owner: 'ann', slot: 2, name: 'Sol', coat: 2, trim: 3, hat: 1, pack: 1, outfit: 0, skin: 0, hair: 0, dye: 20 },
    { owner: 'bob', slot: 1, name: 'Bo', coat: 9, trim: 7, hat: 0, pack: 3, outfit: 2, skin: 2, hair: 7, dye: 21 },
  ],
  guide_rosters: [{ owner: 'ann', migrated: 1 }, { owner: 'bob', migrated: 1 }, { owner: 'dee', migrated: 1 }],
  character_saves: [
    { owner: 'ann', slot: 2, world: 'a1b2', generation: 3, sequence: 41, snapshot: snapshot(7) },
    { owner: 'bob', slot: 1, world: 'a1b2', generation: 1, sequence: 0, snapshot: null },
  ],
  plays: [
    { id: 'p-1111-old', at: '2026-12-22 22:58:12', updated: '2026-12-22 23:07:49', build: 'b0', channel: 'test', log: play() },
  ],
  friends: [{ a: 'ann', b: 'bob' }],
  craft_devices: [{ visitor: 'v', device: 'd', owner: 'ann', label: 'TV', guest: 1, seen: 1, expires: 2 }],
  login_codes: [], invitations: [], games: [],
}

test('the first Verso deploy carries players, rosters, character saves and plays over', () => {
  const { app, ann, bob } = world({ legacy })
  const owner = app.as({ user: 'tim', owner: true })
  // Ann keeps her players and their looks, and isn't given the starters again.
  const roster = ann.call('hello')
  assert.deepEqual(roster.players.map(p => [p.slot, p.name, p.coat, p.outfit, p.skin, p.hair]), [[1, 'Ada', 5, 6, 4, 3], [2, 'Sol', 2, 0, 0, 0]])
  assert.equal(bob.call('hello').players[0].pack, 3)
  // Dee changed every starter away once: she's had hers.
  assert.deepEqual(app.as({ user: 'dee' }).call('hello').players, [])
  // Saves carry on from their generation.
  assert.equal(JSON.parse(ann.call('character', { slot: 2, world: 'a1b2' }).snapshot).feet[0], 7)
  assert.equal(ann.call('resume_character', { slot: 2, world: 'a1b2' }).ok.generation, 4)
  assert.deepEqual(bob.call('character', { slot: 1, world: 'a1b2' }), { owner: 'bob', slot: 1, world: 'a1b2', generation: 1, sequence: 0 })
  // Plays keep their times, read as UTC.
  const [old] = owner.call('plays', { after: 0 })
  assert.equal(old.at, Date.UTC(2026, 11, 22, 22, 58, 12))
  assert.equal(old.updated, Date.UTC(2026, 11, 22, 23, 7, 49))
  assert.equal(old.channel, 'test')
  // Friends aren't carried: revision says who they are.
  assert.deepEqual(app.as({ user: 'ann' }).call('lobby').friends, [])
})
