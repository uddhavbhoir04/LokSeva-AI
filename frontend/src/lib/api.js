// Base URL of the Express backend API (configured via frontend/.env.local)
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

// Reusable fetch helper that automatically attaches the JWT Bearer token when provided
export async function apiFetch(path, { token, ...options } = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  let data = null;
  try {
    data = await response.json();
  } catch (_error) {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(
      (data && data.message) || `Request failed (HTTP ${response.status})`
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

// Health check
export async function checkApiHealth() {
  try {
    return await apiFetch("/health", { method: "GET" });
  } catch (error) {
    return {
      success: false,
      status: "offline",
      message: error.message || "Backend API unreachable",
    };
  }
}

// Auth APIs
export async function loginRequest(email, password) {
  return apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function getCurrentUser(token) {
  return apiFetch("/auth/me", { method: "GET", token });
}

// Dashboard API (real office-scoped metrics)
export async function fetchDashboard(token) {
  return apiFetch("/dashboard", { method: "GET", token });
}

// Applications APIs (office-scoped)
export async function fetchApplications(token, params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      query.set(key, String(value).trim());
    }
  });
  const qs = query.toString();
  return apiFetch(`/applications${qs ? `?${qs}` : ""}`, {
    method: "GET",
    token,
  });
}

export async function fetchApplicationById(token, id) {
  return apiFetch(`/applications/${id}`, { method: "GET", token });
}

export async function createApplication(token, payload) {
  return apiFetch("/applications", {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });
}

// POST /api/applications/:id/action — Execute transactional workflow action
export async function performWorkflowAction(token, id, payload) {
  return apiFetch(`/applications/${id}/action`, {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });
}

// Document Management & Verification APIs
export async function fetchApplicationDocuments(token, applicationId) {
  return apiFetch(`/applications/${applicationId}/documents`, {
    method: "GET",
    token,
  });
}

export async function uploadApplicationDocument(token, applicationId, formData) {
  const response = await fetch(
    `${API_BASE_URL}/applications/${applicationId}/documents`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
      cache: "no-store",
    }
  );
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((data && data.message) || `Upload failed (${response.status})`);
    err.status = response.status;
    throw err;
  }
  return data;
}

// Fetch protected document stream as Blob (never puts JWT in URL)
export async function fetchDocumentBlob(token, documentId) {
  const response = await fetch(`${API_BASE_URL}/documents/${documentId}/view`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Unable to preview document (HTTP ${response.status})`);
  }
  const blob = await response.blob();
  const contentType = response.headers.get("content-type") || blob.type;
  return { blob, contentType };
}

export async function saveDocumentVerification(token, documentId, payload) {
  return apiFetch(`/documents/${documentId}/verification`, {
    method: "PATCH",
    token,
    body: JSON.stringify(payload),
  });
}

// POST /api/documents/:id/extract — Run OCR / text extraction on a document
export async function extractDocumentApi(token, documentId, force = false) {
  return apiFetch(`/documents/${documentId}/extract`, {
    method: "POST",
    token,
    body: JSON.stringify({ force }),
  });
}

// PATCH /api/documents/:id/extracted — Save officer-corrected values separately
export async function saveCorrectedExtractionApi(token, documentId, correctedData) {
  return apiFetch(`/documents/${documentId}/extracted`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ correctedData }),
  });
}

// POST /api/applications/:id/ai-assist — Stage-aware Gemini AI analysis (with rule-based fallback)
export async function requestAiAssist(token, applicationId, payload = {}) {
  return apiFetch(`/applications/${applicationId}/ai-assist`, {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });
}

// GET /api/applications/:id/summary-pdf — Download demonstration decision summary PDF as Blob
export async function downloadSummaryPdfBlob(token, applicationId) {
  const response = await fetch(
    `${API_BASE_URL}/applications/${applicationId}/summary-pdf`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );
  if (!response.ok) {
    throw new Error(`Unable to generate PDF summary (HTTP ${response.status})`);
  }
  return await response.blob();
}

// GET /api/metrics — Real office-scoped impact metrics (SENIOR_CLERK & APPROVING_OFFICER)
export async function fetchImpactMetrics(token, days = "all") {
  return apiFetch(`/metrics?days=${encodeURIComponent(days)}`, {
    method: "GET",
    token,
  });
}

export { API_BASE_URL };
