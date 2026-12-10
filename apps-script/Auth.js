/**
 * Shared-secret auth. The token is never committed to source — it's set once
 * via Script Properties (see Setup.js) and the frontend prompts the user for
 * it at runtime instead of baking it into the built JS bundle.
 */

function checkAuth(token) {
  var expected = PropertiesService.getScriptProperties().getProperty(PROP_KEYS.AUTH_TOKEN);
  if (!expected) {
    throw new Error('Server is not configured: missing AUTH_TOKEN script property.');
  }
  if (!token || token !== expected) {
    throw new AuthError('Invalid or missing token.');
  }
}

function AuthError(message) {
  this.name = 'AuthError';
  this.message = message;
}
AuthError.prototype = Object.create(Error.prototype);
