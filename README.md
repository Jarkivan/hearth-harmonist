# Hearth Harmonist

**Bring a melody. The realm writes the accompaniment — and proves it couldn't
have done better.**

Most on-chain "generative music" is a hash picking notes from a list, or a
server composing off-chain and storing a receipt. Hearth Harmonist does the
actual musical work inside a Gno realm: you submit a tune, and the realm
searches *every* legal three-voice arrangement of it, prices each one with
published voice-leading rules, and stores the cheapest. Not a good
arrangement. The optimal one, under rules you can read in the source.

| | |
|---|---|
| Realm | `gno.land/r/g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l/hearth_harmonist` |
| Chain | Onyx testnet (`onyx-1`) |
| Realm page | https://onyx.testnets.gno.land/r/g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l/hearth_harmonist |
| Web player | https://jarkivan.github.io/hearth-harmonist/ |
| Deploy tx | `gU8DQqwDd5aPu2crCz+Cp+DK/OHOFPqWTwZHqk1Ope4=` (height 1784091) |
| Seed txs | #1 `mnPaQO2IUgjrBGNArE+efWKPqpz3dACAQYKoWyNX9Zo=` · #2 `ml8OFIvOdQ/8LyLdZflh06L/6cE9rf001C7ycJZSgfM=` · #3 `fss+4W38RZ4sM0Rt2S4xOkF8dj5Icm39G7T4vaaWCLo=` · #4 `M1hrKiE3XAQz4S2IBsVR24W1iL5vt/2jmKa1YUSNMh0=` |

## What you hear

A song is 2–8 bars of 4/4, one melody note per quarter (0 = rest), diatonic
to a chosen key. The realm returns a chord per bar plus bass, tenor and alto
lines. Four seeded examples, as computed by the realm code:

| Tune | Key | Progression the realm chose | Optimal | Naive |
|---|---|---|---|---|
| Ember Reel | C major, 132 bpm | I – ii – V – I – iii – ii – V – I | **196** | 366 |
| Rain on the Shingles | A minor, 84 bpm | i – iv – VI – III – i – iv – VII – i | **222** | 324 |
| The Miller's Daughter | G major, 112 bpm | I – IV – I – IV – I – vi – iii – I | **310** | 634 |
| Ember Reel at Midnight (fork of #1) | C minor, 96 bpm | i – VII – v – i – III – VII – v – i | **176** | 482 |

Nobody wrote those progressions. They fall out of the objective: cadences
land on the tonic because the last bar is priced that way, and voices move by
step because semitones cost money.

## How it works

```
melody ──▶ validate ──▶ enumerate legal voicings ──▶ price bars & transitions
                                                              │
        stored score + SHA-256 + lineage ◀── Viterbi DP ◀────┘
                                                              │
                            naive baseline (same objective) ──┘
```

**1. Legal states only.** For each of the 7 diatonic triads, every voicing
with all three chord tones present, bass 38–50, tenor 50–60, alto 57–67 and
bass < tenor < alto. Depending on key that is 31–46 states (a test asserts
the bound for all 12 tonics × 2 modes). Illegal arrangements are never
generated, so they can never be chosen — correctness by construction rather
than by penalty.

**2. A published, integer objective.** Per bar (`localCost`):

- melody note that isn't a chord tone: 48 / 20 / 32 / 20 by beat — a passing
  tone on the downbeat costs more than one between beats;
- alto crossing above the tune: 10 + 4 per semitone;
- diminished triad (vii° / ii°): 25; first inversion 6, second 10;
- spacing wider than an octave between neighbours: 2 per semitone;
- not starting on the tonic: 12; not ending on it: 34.

Per bar change (`transitionCost`):

- 2 per semitone each voice travels, +5 per semitone beyond a comfortable
  leap (7 for the bass, 5 above);
- **42 for parallel fifths or octaves**, per pair of voices — the rule every
  harmony student is drilled on, checked with direction and held voices
  handled correctly;
- 16 for the V→IV retrogression; 10 for a frozen bar, 5 for repeating a chord.

**3. Exact dynamic programming.** Viterbi over bars × voicings, with
backpointers. Every state and every transition is examined, so the result is
the global minimum, and strict-improvement tie-breaking over a fixed state
order makes it deterministic on every node, forever. Transition costs don't
depend on the bar, so each ordered pair is priced once into a table and the
DP itself is lookups — that single change cut an 8-bar harmonization from
~7.5×10⁸ to ~1.9×10⁸ gas in local tests, which is the difference between a
song and a block.

**4. An honest baseline.** Each song also stores what a naive harmonizer
would have paid: cheapest bar in isolation, then the transitions it never
looked at, under the *same* objective. So `cost ≤ naiveCost` always, and the
gap you see in the player is exactly the value of looking ahead.

**5. Verifiable playback.** The realm stores a SHA-256 of the canonical score
(`hearth-harmonist/v1|tonic|mode|tempo|melody|chords|bass|tenor|alto`). The
web player recomputes it with WebCrypto before it plays a note, and says so.

**Forks.** `ForkSong` records lineage; a parent ID is always smaller than its
child's, so the family tree is acyclic by construction, no cycle check needed.

## Realm API

```gno
CreateSong(cur realm, title string, tonic int, mode string, tempo int, melody string) int
ForkSong(cur realm, parentID int, title string, tonic int, mode string, tempo int, melody string) int
Count() int
SongJSON(id int) string
SongsJSON(offset, limit int) string        // limit capped at 50
PreviewJSON(tonic int, mode string, tempo int, melody string) string
Render(path string) string                 // "" songbook, "song/<id>"
```

`PreviewJSON` is the same harmonizer with no state write, which means a
client can audition the exact arrangement a transaction would store through a
free read-only `vm/qeval` query — no wallet, no fee, no trust.

Input is bounded and validated before any state write: 8–32 steps in whole
bars, MIDI 60–84 or rest, diatonic, tempo 60–180, and titles restricted to a
markup-free charset because they are rendered into markdown and JSON.
`Render` never echoes its path argument.

## The web player

`docs/` is a zero-dependency static page (GitHub Pages ready). It reads the
songbook straight from public RPC — JSON-RPC `abci_query` → `vm/qeval`, with
a fallback endpoint — draws a piano roll, plays the exact on-chain notes with
WebAudio, shows optimal vs naive cost and lineage, verifies the score hash,
and includes a tune editor whose *Preview* button asks the realm itself to
harmonize. If the chain cannot be read it says so and shows nothing;
clearly-labelled offline samples are available only on request.

Two RPC details worth knowing, both handled and unit-tested in `docs/rpc.js`:
a failed module query returns HTTP 200 with the error at
`result.response.ResponseBase.Error`, and `vm/qeval` prints Gno values, so a
string arrives Go-quoted and wrapped — `("[{\"id\":1}]" string)` — which
needs a real Go-escape scanner, not a regex.

Writes are deliberately honest: a static page holds no keys and doesn't
pretend to sign. The editor generates the exact `gnokey` command; the same
function can be called from Adena or the realm's gnoweb page.

## Run it

```sh
# realm tests (needs the gno toolchain; GNOROOT = your gno source checkout)
export GNOROOT=$HOME/gno
cd realm && gno fmt -w . && gno lint . && gno test -v .

# RPC client unit tests, no network
node docs/rpc.test.js

# player
python3 -m http.server -d docs 8000
```

Tests cover: voicing legality for every tonic and mode, **DP equals brute
force** (every sequence of a 3-bar tune enumerated and compared),
determinism and preview/stored hash equality, fork lineage, 16 invalid inputs
changing no state, parallel-perfect detection including held voices and
contrary motion, rests, JSON paging and Render injection.

> Note: a panic across a realm boundary is unrecoverable in Gno, so rejection
> tests exercise the exact validators `create()` runs, in order, before any
> write — rather than pretending to catch `CreateSong`.

## Deploy and interact

```sh
KEY=<your gnokey name> SIMULATE=only sh scripts/deploy.sh   # price it first
KEY=<your gnokey name> sh scripts/deploy.sh
KEY=<your gnokey name> sh scripts/seed.sh                   # 3 songs + 1 fork
```

Read it back without a wallet:

```sh
gnokey query vm/qrender \
  -data "gno.land/r/g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l/hearth_harmonist:" \
  -remote https://rpc.onyx.testnets.gno.land:443
```

An 8-bar `CreateSong` is real computation — roughly 1.9×10⁸ gas measured
locally, against a 3×10⁹ block limit — so always `-simulate only` first and
use the figure it suggests. The scripts default to 3×10⁸ with headroom.

## Limitations, plainly

- One chord per bar, 4/4, quarter-note melody, major and natural minor only.
  Harmonic minor's raised leading tone, secondary dominants and seventh
  chords are all musically real and all absent; each would grow the state
  space, and the current bound is what keeps a song affordable.
- "Optimal" means optimal *under the published objective*. The weights are a
  musical opinion, encoded in integers where you can argue with them.
- Songs are stored in a slice and `SongsJSON` pages at 50; a songbook with
  tens of thousands of entries would want an AVL tree and an index by composer.
- No ownership, fees or deletion: anyone may add a song, nobody may remove
  one. Spam costs the spammer real gas, which is some defence but not a policy.
- The player cannot sign. See above; that is a choice, not an oversight.

## Why Gno

This only works because the realm is a deterministic program with its state
attached, not a contract calling out to a composer. The harmonizer, the rules,
the score and the proof-of-optimality test are one artifact that anyone can
read, re-run and fork — and `PreviewJSON` lets a stranger use the deployed
code as an instrument for free, without an account. A tavern, in other words:
the piano is in the room, and it belongs to whoever sits down.

## Layout

```
realm/    hearth_harmonist.gno · tests · gnomod.toml   (pure stdlib, no p/ deps)
docs/     index.html · style.css · app.js · rpc.js · rpc.test.js
scripts/  deploy.sh · seed.sh
```
