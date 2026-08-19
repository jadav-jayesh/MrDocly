import { API_URL } from "./config.js";

/**
 * Thin fetch wrapper.
 *
 * Every failure mode — network down, non-JSON response, 4xx with field
 * errors, 5xx — comes back as the same shaped object so callers never have to
 * branch on `error instanceof TypeError`.
 *
 * @returns {Promise<{ ok: boolean, status: number, data: any, fields?: Record<string,string>, message?: string }>}
 */
async function request(path, { method = "GET", body, signal } = {}) {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      signal,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });

    // A proxy or a crashed server can return HTML with a 200. Parsing
    // defensively keeps that from throwing a SyntaxError at the call site.
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data,
        fields: data?.fields,
        message: data?.error?.message ?? `Request failed (${response.status}).`,
      };
    }

    return { ok: true, status: response.status, data };
  } catch (error) {
    if (error.name === "AbortError") throw error;
    return {
      ok: false,
      status: 0,
      data: null,
      message: "Couldn't reach the server. Check your connection and try again.",
    };
  }
}

export function submitLead(payload, options) {
  return request("/api/leads", { method: "POST", body: payload, ...options });
}

export function matchSpecialty(symptoms, options) {
  return request("/api/specialty/match", { method: "POST", body: { symptoms }, ...options });
}

/**
 * The verified-doctor listing, served by this site's own Express proxy at
 * `/api/doctors` (which forwards to the MrDocly product's public API).
 *
 * Same-origin on purpose: the product's URL is a server-side env var, so
 * nothing here — and nothing in the shipped bundle — knows where the product
 * actually lives. See `server/src/routes/doctors.routes.js`.
 *
 * @param {string} [specialty] exact specialty name; omitted or "all" = every specialty.
 */
/**
 * How doctors rate MrDocly, plus the verified-doctor count.
 *
 * Same endpoint as `listDoctors` — the product serves these aggregates on the
 * listing response rather than from a route of their own, because a new
 * public route costs an Nginx location block and a dev rewrite. `limit=1`
 * trims the doctor array this caller does not want; the aggregate is computed
 * across every verified doctor either way.
 */
export function platformStats(options) {
  return request("/api/doctors?limit=1", options);
}

export function listDoctors(specialty, options) {
  const query = specialty && specialty !== "all" ? `?specialty=${encodeURIComponent(specialty)}` : "";
  return request(`/api/doctors${query}`, options);
}
