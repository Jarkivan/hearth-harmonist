#!/bin/sh
# Seed the songbook: three originals in three keys, then a minor-key fork of
# the first. Usage:  KEY=<gnokey name> sh scripts/seed.sh
# Add SIMULATE=only to price every transaction without broadcasting.
# No passwords here: gnokey prompts for the key's password itself.
# Optional env: GNO_HOME=<gnokey home dir> if the key is not in gnokey's
# default home; REMOTE=<rpc url> (e.g. http://127.0.0.1:26657 for a local
# node or proxy); CHAIN, GAS_WANTED, GAS_FEE.
set -eu
KEY="${KEY:?set KEY to your gnokey key name}"
PKG="gno.land/r/g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l/hearth_harmonist"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
CHAIN="${CHAIN:-onyx-1}"
# An 8-bar harmonization measured ~1.9e8 gas in local `gno test`; 3e8 leaves
# headroom. Prefer the figure `-simulate only` suggests on the day.
GAS_WANTED="${GAS_WANTED:-300000000}"
GAS_FEE="${GAS_FEE:-300000ugnot}"
SIM="${SIMULATE:-test}"

call() {
  func="$1"; shift
  # Prepend -home as separate words so a home path with spaces survives.
  if [ -n "${GNO_HOME:-}" ]; then set -- -home "$GNO_HOME" "$@"; fi
  gnokey maketx call -pkgpath "$PKG" -func "$func" "$@" \
    -gas-wanted "$GAS_WANTED" -gas-fee "$GAS_FEE" \
    -chainid "$CHAIN" -remote "$REMOTE" -simulate "$SIM" "$KEY"
}

# 1 · C major reel -> I ii V I iii ii V I (cost 196 vs naive 366, local test)
call CreateSong -args "Ember Reel" -args 0 -args major -args 132 \
  -args "72,76,79,76,77,76,74,72,74,79,74,71,72,0,76,0,79,81,79,76,77,76,74,72,74,71,74,79,76,72,0,0"

# 2 · A minor, slow -> i iv VI III i iv VII i (222 vs 324)
call CreateSong -args "Rain on the Shingles" -args 9 -args minor -args 84 \
  -args "69,72,76,72,74,72,71,69,65,69,72,69,64,67,64,0,69,72,76,79,77,76,74,72,74,71,74,76,69,0,0,0"

# 3 · G major, brighter and higher -> I IV I IV I vi iii I (310 vs 634)
call CreateSong -args "The Miller's Daughter" -args 7 -args major -args 112 \
  -args "74,78,79,78,76,74,72,74,71,74,79,74,72,0,74,0,79,81,83,81,79,78,76,74,72,74,78,74,79,0,0,0"

# 4 · Fork of #1, same contour dragged into C minor -> i VII v i III VII v i (176 vs 482)
#     Assumes the three songs above are #1-#3; check Count() first if not.
call ForkSong -args 1 -args "Ember Reel at Midnight" -args 0 -args minor -args 96 \
  -args "72,75,79,75,77,75,74,72,74,79,74,70,72,0,75,0,79,80,79,75,77,75,74,72,74,70,74,79,75,72,0,0"
