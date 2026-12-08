import http from "k6/http";
import { check, fail } from "k6";

import { config } from "./config.js";

const JSON_HEADERS = { "Content-Type": "application/json" };

export function authHeaders(session, extra = {}) {
  return Object.assign(
    {
      Cookie: `session_id=${session.id}`,
      "X-CSRF-TOKEN": session.csrfToken,
    },
    extra,
  );
}

function url(path) {
  return `${config.apiUrl}${path}`;
}

function expectStatus(response, status, name) {
  const ok = check(response, {
    [`${name} status is ${status}`]: (r) => r.status === status,
  });
  return ok;
}

function requireStatus(response, status, name) {
  if (!expectStatus(response, status, name)) {
    fail(`${name} failed with status ${response.status}: ${response.body}`);
  }
  return response;
}

function sessionFrom(response) {
  const body = response.json();
  return { id: body.id, csrfToken: body.csrfToken };
}

export function rootSignIn() {
  const response = http.post(
    url("/v1/root:sign-in"),
    JSON.stringify({ password: config.rootPassword }),
    { headers: JSON_HEADERS, tags: { name: "root_sign_in" } },
  );
  requireStatus(response, 200, "root sign-in");
  return sessionFrom(response);
}

export function contestSignInRequest(contestId, login, password) {
  return {
    method: "POST",
    url: url(`/v1/contests/${contestId}:sign-in`),
    body: JSON.stringify({ login, password }),
    params: { headers: JSON_HEADERS, tags: { name: "contest_sign_in" } },
  };
}

export function contestSignIn(contestId, login, password) {
  const request = contestSignInRequest(contestId, login, password);
  const response = http.post(request.url, request.body, request.params);
  if (!expectStatus(response, 200, "contest sign-in")) {
    return null;
  }
  return sessionFrom(response);
}

export function batchContestSignIn(
  contestId,
  logins,
  password,
  chunkSize = 25,
) {
  const sessions = [];
  for (let start = 0; start < logins.length; start += chunkSize) {
    const chunk = logins.slice(start, start + chunkSize);
    const responses = http.batch(
      chunk.map((login) => contestSignInRequest(contestId, login, password)),
    );
    responses.forEach((response, index) => {
      requireStatus(response, 200, `sign-in of ${chunk[index]}`);
      sessions.push(sessionFrom(response));
    });
  }
  return sessions;
}

export function createContest(session, contest) {
  const response = http.post(url("/v1/contests"), JSON.stringify(contest), {
    headers: authHeaders(session, JSON_HEADERS),
    tags: { name: "create_contest" },
  });
  requireStatus(response, 200, "create contest");
  return response.json();
}

export function updateContest(session, contestId, contest) {
  const response = http.put(
    url(`/v1/contests/${contestId}`),
    JSON.stringify(contest),
    {
      headers: authHeaders(session, JSON_HEADERS),
      tags: { name: "update_contest" },
      timeout: "300s",
    },
  );
  requireStatus(response, 200, "update contest");
  return response.json();
}

export function forceStartContest(session, contestId) {
  const response = http.patch(
    url(`/v1/contests/${contestId}:force-start`),
    null,
    {
      headers: authHeaders(session),
      tags: { name: "force_start_contest" },
    },
  );
  requireStatus(response, 200, "force start contest");
}

export function forceEndContest(session, contestId) {
  const response = http.patch(
    url(`/v1/contests/${contestId}:force-end`),
    null,
    {
      headers: authHeaders(session),
      tags: { name: "force_end_contest" },
    },
  );
  expectStatus(response, 200, "force end contest");
}

export function deleteContest(session, contestId) {
  const response = http.del(url(`/v1/contests/${contestId}`), null, {
    headers: authHeaders(session),
    tags: { name: "delete_contest" },
  });
  expectStatus(response, 204, "delete contest");
}

export function uploadAttachment(
  session,
  contestId,
  file,
  { strict = true } = {},
) {
  const signResponse = http.post(
    url(`/v1/contests/${contestId}/attachments`),
    JSON.stringify({
      filename: file.filename,
      context: file.context,
      contentType: file.contentType,
      size: file.content.byteLength,
    }),
    {
      headers: authHeaders(session, JSON_HEADERS),
      tags: { name: "sign_upload_attachment" },
    },
  );
  const check200 = strict ? requireStatus : expectStatus;
  if (!check200(signResponse, 200, "sign upload attachment")) {
    return null;
  }
  const signed = signResponse.json();

  const uploadResponse = http.put(signed.uploadUrl, file.content, {
    headers: { "Content-Type": file.contentType },
    tags: { name: "upload_attachment" },
  });
  if (!check200(uploadResponse, 200, "upload attachment")) {
    return null;
  }
  return signed.attachment.id;
}

export function createSubmission(
  session,
  contestId,
  problemId,
  language,
  codeAttachmentId,
) {
  const response = http.post(
    url(`/v1/contests/${contestId}/submissions`),
    JSON.stringify({ problemId, language, code: { id: codeAttachmentId } }),
    {
      headers: authHeaders(session, JSON_HEADERS),
      tags: { name: "create_submission" },
    },
  );
  expectStatus(response, 200, "create submission");
  return response;
}

export function createClarification(session, contestId, problemId, text) {
  const response = http.post(
    url(`/v1/contests/${contestId}/clarifications`),
    JSON.stringify({ problemId, text }),
    {
      headers: authHeaders(session, JSON_HEADERS),
      tags: { name: "create_clarification" },
    },
  );
  expectStatus(response, 200, "create clarification");
  return response;
}

export function getDashboard(session, contestId, role) {
  const params = { tags: { name: `dashboard_${role}` } };
  if (session) {
    params.headers = authHeaders(session);
  }
  const response = http.get(
    url(`/v1/contests/${contestId}/dashboard/${role}`),
    params,
  );
  expectStatus(response, 200, `${role} dashboard`);
  return response;
}
