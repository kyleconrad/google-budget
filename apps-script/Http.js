/**
 * HTTP helpers: JSON responses and request parsing.
 *
 * POST bodies are sent by the frontend as Content-Type: text/plain (not
 * application/json) specifically to avoid triggering a CORS preflight
 * request, which Apps Script web apps cannot handle (no doOptions support).
 * We still parse the body as JSON on this side.
 */

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function okResponse(data) {
  return jsonResponse({ ok: true, data: data });
}

function errorResponse(message, status) {
  return jsonResponse({ ok: false, error: message, status: status || 400 });
}

function parseJsonBody(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return {};
  }
  try {
    return JSON.parse(e.postData.contents);
  } catch (err) {
    throw new Error('Invalid JSON request body');
  }
}
