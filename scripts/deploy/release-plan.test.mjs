import assert from "node:assert/strict";
import test from "node:test";
import { releasePlan } from "./release-plan.mjs";

const sha = "876851c7c78e542da73e0406874a94c993b43683";

test("a missing host, user, root, or sha refuses the plan", () => {
  const plan = releasePlan({ user: "deploy", releaseRoot: "/opt/pocket-switchboard", sha });
  assert.equal(plan.ok, false);
  assert.deepEqual(plan.missing, ["host"]);
  assert.equal(plan.deploy, null);
  assert.equal(plan.rollback, null);
});

test("blank strings are missing facts", () => {
  const plan = releasePlan({ host: " ", user: "", releaseRoot: "", sha: "" });
  assert.equal(plan.ok, false);
  assert.deepEqual(plan.missing, ["host", "user", "releaseRoot", "sha"]);
});

test("a non-sha is not a release", () => {
  const plan = releasePlan({
    host: "example.invalid",
    user: "deploy",
    releaseRoot: "/opt/pocket-switchboard",
    sha: "master",
  });
  assert.equal(plan.ok, false);
  assert.deepEqual(plan.missing, ["sha"]);
});

test("complete facts name deploy and rollback without choosing a host", () => {
  const plan = releasePlan({
    host: "example.invalid",
    user: "deploy",
    releaseRoot: "/opt/pocket-switchboard/",
    sha,
  });
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.missing, []);
  assert.match(plan.deploy[2], new RegExp(sha));
  assert.match(plan.rollback[1], /previous/);
  assert.equal(plan.deploy.join("\n").includes("hetzner"), false);
});
