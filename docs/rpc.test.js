"use strict";
/* Run: node docs/rpc.test.js   (no network; fetch is mocked) */
const assert = require("assert");
const { parseQevalString, qevalJSON, b64encode } = require("./rpc.js");

// The real vm/qeval shape: a Go-quoted string wrapped with its type.
assert.strictEqual(parseQevalString('("[{\\"id\\":1,\\"title\\":\\"Ember Reel\\"}]" string)'),
  '[{"id":1,"title":"Ember Reel"}]');
assert.strictEqual(parseQevalString('"a\\nb\\t\\\\c"'), "a\nb\t\\c");
assert.strictEqual(parseQevalString('("\\x41\\u00e9\\U0001f525" string)'), "Aé\u{1f525}");
assert.strictEqual(parseQevalString('[{"id":2}]'), '[{"id":2}]'); // bare JSON tolerated
assert.throws(() => parseQevalString("(3 int)"), /no string/);
assert.throws(() => parseQevalString('("unterminated'), /unterminated/);

const envelope = (data, error) => ({ ok: true, json: async () => ({
  jsonrpc: "2.0", id: 1,
  result: { response: { ResponseBase: { Error: error || null, Data: data }, Height: "0" } },
})});

(async () => {
  let sent;
  const ok = async (url, opts) => {
    sent = JSON.parse(opts.body);
    return envelope(b64encode('("[{\\"id\\":1,\\"cost\\":196}]" string)'));
  };
  const { value } = await qevalJSON("SongsJSON(0,50)", ok);
  assert.deepStrictEqual(value, [{ id: 1, cost: 196 }]);
  assert.strictEqual(sent.method, "abci_query");
  assert.strictEqual(sent.params.path, "vm/qeval");
  assert.match(Buffer.from(sent.params.data, "base64").toString(), /hearth_harmonist\.SongsJSON\(0,50\)$/);

  // First RPC down -> second answers.
  let n = 0;
  const flaky = async () => (++n === 1 ? { ok: false, status: 503 } : envelope(b64encode('("[]" string)')));
  assert.deepStrictEqual((await qevalJSON("SongsJSON(0,50)", flaky)).value, []);

  // A module error inside HTTP 200 must not read as empty success.
  await assert.rejects(() => qevalJSON("SongsJSON(0,50)", async () => envelope(null, { msg: "no such package" })),
    /no such package/);
  console.log("rpc.test.js: all assertions passed");
})();
