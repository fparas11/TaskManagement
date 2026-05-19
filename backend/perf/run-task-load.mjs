#!/usr/bin/env node
// Mixed-workload load test for backend Task endpoints.
// Two registered users share one list, then autocannon hammers
// POST /api/tasks/list/:listId and PATCH /api/tasks/:taskId with current versions.
//
// Usage:
//   node perf/run-task-load.mjs
// Env:
//   PERF_BASE_URL   default http://127.0.0.1:4000
//   PERF_DURATION   seconds, default 30
//   PERF_CONNECTIONS default 10

import autocannon from "autocannon";

const BASE_URL = process.env.PERF_BASE_URL || "http://127.0.0.1:4000";
const DURATION = Number(process.env.PERF_DURATION || 30);
const CONNECTIONS = Number(process.env.PERF_CONNECTIONS || 10);
const ts = Date.now();

async function postJson(path, body, token) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(body)
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { _raw: text };
  }
  return { status: res.status, body: json };
}

async function loginOrRegister(email, password, displayName) {
  const login = await postJson("/api/auth/login", { email, password });
  if (login.status === 200) return login.body.token;
  const reg = await postJson("/api/auth/register", { email, password, displayName });
  if (reg.status !== 201) {
    throw new Error(`register failed for ${email}: ${reg.status} ${JSON.stringify(reg.body)}`);
  }
  return reg.body.token;
}

async function main() {
  console.log(`[perf] Base URL: ${BASE_URL}`);
  console.log(`[perf] Duration: ${DURATION}s, Connections: ${CONNECTIONS}`);

  const ownerEmail = `perf_owner_${ts}@example.test`;
  const collaboratorEmail = `perf_collab_${ts}@example.test`;
  const password = "PerfPass123!";

  const ownerToken = await loginOrRegister(ownerEmail, password, "Perf Owner");
  const collaboratorToken = await loginOrRegister(
    collaboratorEmail,
    password,
    "Perf Collab"
  );

  const listRes = await postJson(
    "/api/lists",
    { name: `Perf List ${ts}`, visibilityType: "private" },
    ownerToken
  );
  if (listRes.status !== 201) {
    throw new Error(`list create failed: ${listRes.status} ${JSON.stringify(listRes.body)}`);
  }
  const listId = listRes.body.list.id;

  await postJson(
    `/api/sharing/lists/${listId}/members`,
    { email: collaboratorEmail },
    ownerToken
  );

  const seed = await postJson(
    `/api/tasks/list/${listId}`,
    { title: "perf-seed" },
    ownerToken
  );
  if (seed.status !== 201) {
    throw new Error(`seed task failed: ${seed.status} ${JSON.stringify(seed.body)}`);
  }
  const seedTaskId = seed.body.task.id;

  let conflictCount = 0;

  const createRequest = {
    method: "POST",
    path: `/api/tasks/list/${listId}`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerToken}`
    },
    setupRequest(req, context) {
      req.body = JSON.stringify({
        title: `perf-${context.id || Math.random().toString(36).slice(2, 8)}`
      });
      return req;
    },
    onResponse(status, _body, _context) {
      if (status >= 500) conflictCount += 0;
    }
  };

  const patchRequest = {
    method: "PATCH",
    path: `/api/tasks/${seedTaskId}`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${collaboratorToken}`
    },
    setupRequest(req, context) {
      const version = context.taskVersion || 1;
      req.body = JSON.stringify({
        version,
        status: version % 2 === 0 ? "in_progress" : "todo"
      });
      return req;
    },
    onResponse(status, body, context) {
      if (status === 200) {
        try {
          const parsed = JSON.parse(body);
          if (parsed?.task?.version) context.taskVersion = parsed.task.version;
        } catch {
          /* ignore */
        }
      } else if (status === 409) {
        conflictCount += 1;
        try {
          const parsed = JSON.parse(body);
          if (parsed?.error?.details?.persistedVersion) {
            context.taskVersion = parsed.error.details.persistedVersion;
          }
        } catch {
          /* ignore */
        }
      }
    }
  };

  const instance = autocannon({
    url: BASE_URL,
    duration: DURATION,
    connections: CONNECTIONS,
    initialContext: { taskVersion: 1 },
    requests: [createRequest, patchRequest]
  });

  autocannon.track(instance, { renderProgressBar: true });

  const result = await new Promise((resolve, reject) => {
    instance.on("done", resolve);
    instance.on("error", reject);
  });

  console.log("\n=== Aggregated results ===");
  console.log(`Throughput: ${result.requests.average} req/s avg, ${result.requests.total} total`);
  console.log(
    `Latency (ms) -> p50: ${result.latency.p50}, p95: ${result.latency.p97_5}, p99: ${result.latency.p99}, max: ${result.latency.max}`
  );
  console.log(`Non-2xx (server-rejected) responses: ${result.non2xx}`);
  console.log(`Errors (transport): ${result.errors}`);
  console.log(`Observed 409 VERSION_CONFLICT count: ${conflictCount}`);
  console.log(`StatusCode distribution: ${JSON.stringify(result.statusCodeStats || {})}`);
}

main().catch((err) => {
  console.error("[perf] FAILED:", err);
  process.exit(1);
});
