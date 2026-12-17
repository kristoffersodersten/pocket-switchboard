const REQUIRED = ["host", "user", "releaseRoot", "sha"];

function blank(value) {
  return typeof value !== "string" || value.trim() === "";
}

export function releasePlan(facts) {
  const missing = REQUIRED.filter((key) => blank(facts?.[key]));
  if (missing.length > 0) {
    return { ok: false, missing, deploy: null, rollback: null };
  }
  if (!/^[0-9a-f]{40}$/.test(facts.sha)) {
    return { ok: false, missing: ["sha"], deploy: null, rollback: null };
  }
  const root = facts.releaseRoot.replace(/\/+$/, "");
  const release = `${root}/releases/${facts.sha}`;
  const target = `${facts.user}@${facts.host}`;
  return {
    ok: true,
    missing: [],
    deploy: [
      `ssh ${target} mkdir -p ${root}/releases`,
      `upload the built tree to ${release} and write ${facts.sha} to ${release}/RELEASE_SHA`,
      `ssh ${target} 'if [ -L ${root}/current ]; then ln -sfn "$(readlink ${root}/current)" ${root}/previous; fi; ln -sfn ${release} ${root}/current'`,
      `ssh ${target} 'readlink -f ${root}/current; cat ${root}/current/RELEASE_SHA'`,
    ],
    rollback: [
      `ssh ${target} 'test -L ${root}/previous'`,
      `ssh ${target} 'ln -sfn "$(readlink -f ${root}/previous)" ${root}/current'`,
      `ssh ${target} 'readlink -f ${root}/current; cat ${root}/current/RELEASE_SHA'`,
    ],
  };
}
