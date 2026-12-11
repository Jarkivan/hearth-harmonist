"use strict";
/* Minimal gno.land read client: JSON-RPC abci_query -> vm/qeval.
   No wallet, no dependencies. Also loadable from Node for unit tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HearthRPC = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const CONFIG = {
    chainId: "onyx-1",
    realm: "gno.land/r/g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l/hearth_harmonist",
    rpcs: [
      "https://rpc.onyx.testnets.gno.land:443",
      "https://rpc.latest.testnets.gno.land:443",
    ],
    web: "https://onyx.testnets.gno.land/r/g1lue5dczsqpv4gw4quhr7klzwxnju88fv9u582l/hearth_harmonist",
  };

  function b64encode(s) {
    if (typeof Buffer !== "undefined") return Buffer.from(s, "utf8").toString("base64");
    return btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  }
  function b64decode(s) {
    if (typeof Buffer !== "undefined") return Buffer.from(s, "base64").toString("utf8");
    return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
  }

  /* vm/qeval prints Gno values, so a string result arrives Go-quoted and
     usually wrapped, e.g.  ("[{\"id\":1}]" string)
     Scan for the first quoted string and decode Go escapes properly --
     a regex over escaped JSON breaks the first time a title has a quote
     in a neighbouring field, and JSON.parse alone cannot read \xNN. */
  function parseQevalString(text) {
    const t = String(text).trim();
    if (t.startsWith("[") || t.startsWith("{")) return t; // already bare JSON
    const start = t.indexOf('"');
    if (start < 0) throw new Error("qeval result contains no string: " + t.slice(0, 120));
    let out = "";
    for (let i = start + 1; i < t.length; i++) {
      const c = t[i];
      if (c === '"') return out;
      if (c !== "\\") { out += c; continue; }
      const e = t[++i];
      if (e === "n") out += "\n";
      else if (e === "t") out += "\t";
      else if (e === "r") out += "\r";
      else if (e === '"' || e === "\\" || e === "'") out += e;
      else if (e === "x") { out += String.fromCharCode(parseInt(t.substr(i + 1, 2), 16)); i += 2; }
      else if (e === "u") { out += String.fromCharCode(parseInt(t.substr(i + 1, 4), 16)); i += 4; }
      else if (e === "U") { out += String.fromCodePoint(parseInt(t.substr(i + 1, 8), 16)); i += 8; }
      else throw new Error("unsupported Go escape \\" + e);
    }
    throw new Error("unterminated string in qeval result");
  }

  async function qevalOnce(rpc, expr, fetchFn) {
    const res = await fetchFn(rpc + "/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0", id: 1, method: "abci_query",
        params: { path: "vm/qeval", data: b64encode(CONFIG.realm + "." + expr) },
      }),
    });
    if (!res.ok) throw new Error(rpc + " HTTP " + res.status);
    const body = await res.json();
    if (body.error) throw new Error(rpc + ": " + JSON.stringify(body.error).slice(0, 200));
    // A failed module query is HTTP 200 with the error two levels down.
    const base = body && body.result && body.result.response && body.result.response.ResponseBase;
    if (!base) throw new Error(rpc + ": unexpected response shape");
    if (base.Error) throw new Error(JSON.stringify(base.Error).slice(0, 300));
    if (!base.Data) throw new Error(rpc + ": empty Data (realm deployed?)");
    return parseQevalString(b64decode(base.Data));
  }

  /* Try each RPC in turn; surface every failure, never invent data. */
  async function qevalJSON(expr, fetchFn) {
    fetchFn = fetchFn || fetch;
    const errors = [];
    for (const rpc of CONFIG.rpcs) {
      try { return { value: JSON.parse(await qevalOnce(rpc, expr, fetchFn)), rpc }; }
      catch (e) { errors.push(e.message); }
    }
    throw new Error(errors.join("  |  "));
  }

  return { CONFIG, parseQevalString, qevalJSON, b64encode, b64decode };
});
