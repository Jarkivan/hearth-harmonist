#!/bin/sh
# Deploy the realm to the Onyx testnet.
# Usage: KEY=<gnokey name> sh scripts/deploy.sh          (broadcast)
#        KEY=<gnokey name> SIMULATE=only sh scripts/deploy.sh   (price it)
# The realm path is under the deployer's own address, so KEY must be the key
# for g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l -- or change -pkgpath below
# and realm/gnomod.toml together. gnokey prompts for the password; none is here.
# Optional env: GNO_HOME=<gnokey home dir> if the key is not in gnokey's
# default home; REMOTE=<rpc url> (e.g. http://127.0.0.1:26657 for a local
# node or proxy); CHAIN, GAS_WANTED, GAS_FEE.
set -eu
KEY="${KEY:?set KEY to your gnokey key name}"
cd "$(dirname "$0")/.."
# Extra flags, kept as separate words so a home path with spaces survives.
set --
if [ -n "${GNO_HOME:-}" ]; then set -- -home "$GNO_HOME"; fi
gnokey maketx addpkg "$@" \
  -pkgdir ./realm \
  -pkgpath "gno.land/r/g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l/hearth_harmonist" \
  -gas-wanted "${GAS_WANTED:-60000000}" -gas-fee "${GAS_FEE:-60000ugnot}" \
  -chainid "${CHAIN:-onyx-1}" \
  -remote "${REMOTE:-https://rpc.onyx.testnets.gno.land:443}" \
  -simulate "${SIMULATE:-test}" \
  "$KEY"
