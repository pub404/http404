import test from "node:test";
import assert from "node:assert/strict";
import { emptyDraft } from "../web/draft.js";
import { buildRequest } from "../web/request.js";
import { curlCommand } from "../web/curl.js";

function exampleDraft() {
  return {
    ...emptyDraft(),
    url: "https://example.org/items?tag=one",
    method: "POST",
    bodyType: "json",
    body: "{}",
  };
}

test("repeated parameters keep order and disabled rows are skipped", () => {
  const draft = exampleDraft();
  draft.rows.params = [
    { enabled: true, key: "tag", value: "two words" },
    { enabled: false, key: "hidden", value: "no" },
  ];
  assert.equal(buildRequest(draft).url, draft.url + "&tag=two+words");
});

test("authorization wins over a duplicate header and custom content types survive", () => {
  const draft = exampleDraft();
  draft.authType = "bearer";
  draft.auth.bearer = "sample";
  draft.rows.headers = [
    { enabled: true, key: "authorization", value: "ignore" },
    { enabled: true, key: "content-type", value: "custom" },
  ];
  assert.deepEqual(buildRequest(draft).headers, {
    Authorization: "Bearer sample",
    "content-type": "custom",
  });
});

test("JSON validation applies only when a body will be sent", () => {
  const draft = exampleDraft();
  draft.body = "{";
  assert.throws(() => buildRequest(draft), /JSON/);
  for (const method of ["GET", "HEAD"]) {
    assert.equal(buildRequest({ ...draft, method }).body, undefined);
  }
});

test("cURL handles apostrophes and form bodies", () => {
  const request = buildRequest({ ...exampleDraft(), bodyType: "form", body: "name=O'Brian" });
  assert.equal(request.headers["Content-Type"], "application/x-www-form-urlencoded");
  assert.ok(curlCommand(request).includes("O'\\''Brian"));
});
