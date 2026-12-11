# Submission package — Hearth Harmonist

## Checklist (fill before submitting)

- [x] Realm deployed on Onyx; tx hash: `gU8DQqwDd5aPu2crCz+Cp+DK/OHOFPqWTwZHqk1Ope4=` (height 1784091, verified live)
- [x] Seed songs #1–#4 broadcast; `Count()` = 4 verified on public RPC, progressions/costs match README (196/366, 222/324, 310/634, 176/482). Txs: #1 `mnPaQO2IUgjrBGNArE+efWKPqpz3dACAQYKoWyNX9Zo=` (1784106), #2 `ml8OFIvOdQ/8LyLdZflh06L/6cE9rf001C7ycJZSgfM=` (1784108), #3 `fss+4W38RZ4sM0Rt2S4xOkF8dj5Icm39G7T4vaaWCLo=` (1784110), #4 `M1hrKiE3XAQz4S2IBsVR24W1iL5vt/2jmKa1YUSNMh0=` (1784112)
- [x] Public repo: https://github.com/Jarkivan/hearth-harmonist (Pages from `docs/`)
- [x] Live player: https://jarkivan.github.io/hearth-harmonist/ (HTTP 200; frontend RPC read verified: 4 songs from rpc.latest.testnets.gno.land)
- [ ] Demo video URL (≤3 min): `TODO — record/upload using the script below`
- [x] README table updated with player URL + tx hashes (add video URL after upload)
- [ ] DoraHacks form submitted before **18 Dec 2026 01:00 UTC**

Realm: `gno.land/r/g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l/hearth_harmonist`
Realm page: https://onyx.testnets.gno.land/r/g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l/hearth_harmonist

---

## DoraHacks form copy

**Project name:** Hearth Harmonist

**One-liner:** Submit a melody to a Gno realm and it composes the accompaniment
itself — the provably optimal three-voice harmonization under published
voice-leading rules, computed on-chain by dynamic programming.

**Description:**

Hearth Harmonist is a tavern piano that lives in a realm. You bring a tune —
2 to 8 bars, any key, major or minor — and the realm writes the bass, tenor
and alto lines for it.

The interesting part is *how*, and that it happens on-chain at all. The realm
enumerates every legal voicing of every diatonic triad (all chord tones
present, voices in register, no crossing — illegal arrangements are never even
generated), then prices every bar and every bar-to-bar transition with an
integer objective published in the source: passing tones weighted by beat,
two points per semitone a voice travels, extra for leaps, 42 for parallel
fifths or octaves, a penalty for diminished triads and for the V→IV
retrogression, and cadence pressure in the final bar. Viterbi dynamic
programming over bars × voicings then finds the global minimum. The stored
arrangement is not a plausible harmonization; it is the cheapest legal one,
and the test suite proves it by brute-forcing every possible sequence of a
three-bar tune and checking the DP found the same minimum.

Each song also stores what a naive bar-by-bar harmonizer would have paid under
the identical objective, so the value of looking ahead is visible in the data:
our seeded G-major tune costs 310 optimally against 634 naive, and the
minor-key fork 176 against 482. A SHA-256 of the canonical score is stored
too, and the web player recomputes it in your browser before playing, so you
know the notes you hear are the notes the realm wrote. Forks record lineage,
acyclic by construction because a parent ID is always smaller than its child's.

The player is a zero-dependency static page that reads the songbook directly
from public RPC (`abci_query` → `vm/qeval`, with a fallback endpoint), draws
a piano roll, plays the exact on-chain score with WebAudio, and needs no
wallet to listen. Its tune editor is the part we like most: *Preview* calls
the realm's own `PreviewJSON` through a free read-only query, so a stranger
with no account can use the deployed code as an instrument and hear precisely
what a transaction would store, before deciding to sign one. If the chain
can't be read, the page says so rather than showing invented data.

Making this affordable was real work. A first version cost about 7.5×10⁸ gas
for eight bars; noticing that transition costs don't depend on the bar and
pricing each pair of voicings once brought it to roughly 1.9×10⁸, with the
state space bounded at 46 voicings and asserted by test for all twelve tonics
in both modes. The realm is pure standard library — no external packages — and
validates everything before any state write.

We checked what was already on Onyx before choosing this: quests, escrow,
agents, bounties and DAOs are crowded; music was empty. Hearth Harmonist is
something a person can play with in ten seconds, and something a musician or
an algorithms person can take apart for an hour.

**Tech:** Gno realm (pure stdlib: `chain`, `chain/runtime`, `crypto/sha256`),
Viterbi DP, zero-dependency HTML/CSS/JS, WebAudio, WebCrypto, public JSON-RPC.

**Links:**
- Realm (live, Onyx): https://onyx.testnets.gno.land/r/g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l/hearth_harmonist
- Repo: https://github.com/Jarkivan/hearth-harmonist
- Player: https://jarkivan.github.io/hearth-harmonist/
- Video: TODO (paste after upload)

---

## Demo video script (2:45, screen + voice)

Record the player at 1280×720 or larger, audio on. Let the music be heard;
do not talk over the first play.

| Time | Screen | Say |
|---|---|---|
| 0:00–0:12 | Player, status pill visible. Click **Ember Reel**, play. | "I wrote only the top line of this. A Gno realm wrote the rest." *(then silence, let 4 bars play)* |
| 0:12–0:35 | Piano roll, cursor over progression and cost bars. | "I–ii–V–I. Nobody chose that progression. The realm enumerated every legal three-voice voicing of every diatonic chord, priced them with voice-leading rules — parallel fifths cost 42, a semitone of travel costs 2 — and dynamic programming found the cheapest arrangement that exists. 196, against 366 for harmonizing bar by bar." |
| 0:35–0:55 | Realm page on gnoweb; then `hearth_harmonist.gno`, `localCost` → `transitionCost` → `harmonize`. | "It's all here, in the realm, pure standard library. Illegal voicings are never generated. The objective is integers you can argue with. And transition costs don't depend on the bar, so each pair is priced once — that took eight bars from 750 million gas to 190." |
| 0:55–1:15 | Terminal: `gno test -v .` passing, highlight `TestDPEqualsBruteForce`. | "Optimal is a claim, so there's a test that brute-forces every sequence of a three-bar tune and checks the DP found the minimum. Plus legality for all twelve keys, determinism, and sixteen invalid inputs that change no state." |
| 1:15–1:50 | Back to player. Tap out a new melody in the editor, hit **Preview from the realm**, let it play. | "This is my favourite part. Preview is a free read-only query to the deployed realm — no wallet, no account. You're playing an instrument that lives on-chain, and hearing exactly what a transaction would store." |
| 1:50–2:10 | Show the generated `gnokey` command; cut to the fork, *Ember Reel at Midnight*, play a few bars. | "To keep it, you sign one call — the page holds no keys and doesn't pretend to. Songs can be forked: same tune, dragged into C minor, and the realm re-harmonizes it from scratch." |
| 2:10–2:30 | Hash line with the green tick; status pill. | "The realm stores a SHA-256 of the score, and your browser recomputes it before playing. Everything on this page comes from public RPC. If the chain is unreachable it says so — it never invents a songbook." |
| 2:30–2:45 | Songbook, one more play. | "Quests and escrow were crowded on Onyx. Music was empty. Hearth Harmonist: the piano is in the room, and it belongs to whoever sits down." |

**If time is tight,** cut 0:35–0:55 to one sentence; never cut the brute-force
test or the live preview — those are the two claims judges will check.

## Honest limitations (if asked)

One chord per bar, 4/4, major and natural minor, no sevenths or secondary
dominants; "optimal" is optimal under the published weights; songs live in a
slice paged at 50; anyone may add, nobody may delete; the static player cannot
sign, by design. All of this is in the README.
