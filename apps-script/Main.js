/**
 * Web app entry points. Apps Script always responds with HTTP 200 — callers
 * must check the `ok` field in the JSON body rather than the HTTP status.
 */

function getCurrentMonthName() {
  var tz = Session.getScriptTimeZone();
  return Utilities.formatDate(new Date(), tz, 'MMMM');
}

function getCurrentDay() {
  var tz = Session.getScriptTimeZone();
  return Number(Utilities.formatDate(new Date(), tz, 'd'));
}

function handle(fn) {
  try {
    return okResponse(fn());
  } catch (err) {
    if (err && err.name === 'AuthError') {
      return errorResponse(err.message, 401);
    }
    return errorResponse(err && err.message ? err.message : String(err), 400);
  }
}

function doGet(e) {
  var params = (e && e.parameter) || {};
  return handle(function () {
    checkAuth(params.token);
    var ss = getSpreadsheet();
    var month = params.month || getCurrentMonthName();

    switch (params.action) {
      case 'config':
        return { currentMonth: getCurrentMonthName(), currentDay: getCurrentDay() };
      case 'summary':
        return buildMonthSummary(ss, month, params.day ? Number(params.day) : getCurrentDay());
      case 'categories':
        return getCategories(ss);
      case 'recurring':
        return getRecurringForMonth(ss, month);
      default:
        throw new Error('Unknown action: ' + params.action);
    }
  });
}

function doPost(e) {
  return handle(function () {
    var body = parseJsonBody(e);
    checkAuth(body.token);
    var ss = getSpreadsheet();
    var month = body.month || getCurrentMonthName();

    switch (body.action) {
      case 'addTransaction':
        return addTransaction(ss, month, {
          day: Number(body.day),
          kind: body.kind,
          amount: Number(body.amount),
          description: body.description,
          category: body.category,
          isRecurring: false,
        });
      case 'confirmRecurring':
        return confirmRecurringItem(ss, month, body.recurringId, {
          day: body.day ? Number(body.day) : undefined,
          amount: body.amount ? Number(body.amount) : undefined,
          name: body.name,
        });
      case 'editTransaction':
        return editSheetRow(ss, month, body.kind, Number(body.row), body.name, {
          day: body.day ? Number(body.day) : undefined,
          amount: body.amount ? Number(body.amount) : undefined,
          newKind: body.newKind,
          description: body.description,
          category: body.category,
        });
      case 'deleteTransaction':
        return deleteSheetRow(ss, month, body.kind, Number(body.row), body.name);
      default:
        throw new Error('Unknown action: ' + body.action);
    }
  });
}
