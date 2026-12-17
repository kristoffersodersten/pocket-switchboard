import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../src/components/switchboard.tsx", import.meta.url), "utf8");

test("the path window stays at five and the trial sentence is present", () => {
  assert.match(source, /slice\(windowStart, windowStart \+ 5\)/);
  assert.match(source, /Seven days, full function/);
  assert.match(source, /Leaves the phone/);
  assert.match(source, /Stays on the phone/);
});

test("no price amount is written into the product", () => {
  assert.equal(source.includes("$19"), false);
  assert.equal(source.includes("$49"), false);
  assert.match(source, /Price levels are not set/);
});
