/**
 * One-time setup and diagnostic functions. Run these manually from the Apps
 * Script editor (select the function in the toolbar dropdown, then Run) —
 * they are not exposed over the web app.
 */

function setup() {
  var props = PropertiesService.getScriptProperties();

  if (!props.getProperty(PROP_KEYS.SPREADSHEET_ID)) {
    Logger.log('SPREADSHEET_ID is not set. Run setSpreadsheetId("your-sheet-id") once.');
  }

  if (!props.getProperty(PROP_KEYS.AUTH_TOKEN)) {
    var token = Utilities.getUuid();
    props.setProperty(PROP_KEYS.AUTH_TOKEN, token);
    Logger.log('Generated AUTH_TOKEN (save this — it will not be shown again): ' + token);
  } else {
    Logger.log('AUTH_TOKEN already set.');
  }
}

function setSpreadsheetId(id) {
  PropertiesService.getScriptProperties().setProperty(PROP_KEYS.SPREADSHEET_ID, id);
  Logger.log('SPREADSHEET_ID set to ' + id);
}

function regenerateAuthToken() {
  var token = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty(PROP_KEYS.AUTH_TOKEN, token);
  Logger.log('New AUTH_TOKEN (save this — it will not be shown again): ' + token);
  return token;
}

/**
 * Diagnostic: run this against the real spreadsheet to confirm (or debug)
 * layout detection before relying on the web app. Check the Execution Log.
 */
function introspectLayout() {
  var ss = getSpreadsheet();
  var sheet = getBlankSheet(ss);

  Logger.log('--- Sheet name: ' + sheet.getName() + ' ---');

  try {
    var grid = getGridLayout(sheet);
    Logger.log('Grid layout: ' + JSON.stringify(grid));
  } catch (err) {
    Logger.log('getGridLayout() failed: ' + err.message);
  }

  try {
    var summaryBlock = getSummaryBlockLayout(sheet);
    Logger.log('Summary block layout: ' + JSON.stringify(summaryBlock));
    Logger.log(
      'Month value cell: ' +
        sheet.getRange(summaryBlock.monthLabelRow, summaryBlock.monthValueCol).getA1Notation() +
        ' = ' +
        sheet.getRange(summaryBlock.monthLabelRow, summaryBlock.monthValueCol).getValue()
    );
    Logger.log(
      'Total Pay value cell: ' +
        sheet.getRange(summaryBlock.totalPayRow, summaryBlock.totalPayValueCol).getA1Notation() +
        ' = ' +
        sheet.getRange(summaryBlock.totalPayRow, summaryBlock.totalPayValueCol).getValue()
    );
    Logger.log(
      'Account-as-of value cell: ' +
        sheet
          .getRange(summaryBlock.accountAsOfValueRow, summaryBlock.accountAsOfValueCol)
          .getA1Notation() +
        ' = ' +
        sheet
          .getRange(summaryBlock.accountAsOfValueRow, summaryBlock.accountAsOfValueCol)
          .getValue()
    );
  } catch (err) {
    Logger.log('getSummaryBlockLayout() failed: ' + err.message);
  }

  try {
    var recurring = getRecurringItems(ss);
    Logger.log('Detected recurring items (' + recurring.length + '): ' + JSON.stringify(recurring, null, 2));
  } catch (err) {
    Logger.log('getRecurringItems() failed: ' + err.message);
  }

  try {
    var categories = getCategories(ss);
    Logger.log('Detected categories: ' + JSON.stringify(categories));
  } catch (err) {
    Logger.log('getCategories() failed: ' + err.message);
  }
}

/** Run against an actual month tab (e.g. a tab with real data) to sanity-check End of Month detection. */
function introspectMonth(monthName) {
  var ss = getSpreadsheet();
  var sheet = getMonthSheet(ss, monthName);
  try {
    var endOfMonth = findEndOfMonthBalance(sheet);
    Logger.log('End of Month balance for "' + monthName + '": ' + endOfMonth);
  } catch (err) {
    Logger.log('findEndOfMonthBalance() failed: ' + err.message);
  }
  try {
    var summary = buildMonthSummary(ss, monthName, getCurrentDay());
    Logger.log('Summary for "' + monthName + '": ' + JSON.stringify(summary, null, 2));
  } catch (err) {
    Logger.log('buildMonthSummary() failed: ' + err.message);
  }
}

/**
 * Read-only: summarizes the shape of every tab (grid size, header/summary
 * cells and their formulas, how many grid cells are formulas vs. literals,
 * how many rows are green) so the yearly rollover can be designed against
 * the sheet's real structure instead of assumptions. Changes nothing.
 */
function inspectRolloverShape() {
  var ss = getSpreadsheet();
  ss.getSheets().forEach(function (sheet) {
    var name = sheet.getName();
    try {
      var layout = getGridLayout(sheet);
      var numRows = layout.dataEndRow - layout.dataStartRow + 1;
      var cell = function (a1) {
        var r = sheet.getRange(a1);
        return a1 + '="' + r.getDisplayValue() + '"' + (r.getFormula() ? ' [' + r.getFormula() + ']' : '');
      };

      var blankLinks = 0;
      var otherFormulas = 0;
      var literals = 0;
      var greenRows = 0;
      Object.keys(layout.sections).forEach(function (label) {
        var s = layout.sections[label];
        var cols = [s.amountCol, s.descriptionCol].concat(s.categoryCol ? [s.categoryCol] : []);
        cols.forEach(function (col) {
          var formulas = sheet.getRange(layout.dataStartRow, col, numRows, 1).getFormulas();
          var values = sheet.getRange(layout.dataStartRow, col, numRows, 1).getValues();
          for (var i = 0; i < numRows; i++) {
            if (formulas[i][0]) {
              if (formulas[i][0].indexOf('BLANK!') !== -1) blankLinks++;
              else otherFormulas++;
            } else if (values[i][0] !== '') {
              literals++;
            }
          }
        });
        var bgs = sheet.getRange(layout.dataStartRow, s.descriptionCol, numRows, 1).getBackgrounds();
        bgs.forEach(function (bg) {
          if (isRecurringBackground(bg[0])) greenRows++;
        });
      });

      var dateFormulas = sheet
        .getRange(layout.dataStartRow, layout.dateCol, numRows, 1)
        .getFormulas()
        .filter(function (f) {
          return f[0];
        }).length;
      var dates = sheet
        .getRange(layout.dataStartRow, layout.dateCol, numRows, 1)
        .getValues()
        .map(function (v) {
          return v[0];
        });

      Logger.log(
        '[' + name + '] gridRows=' + numRows +
          ' | ' + cell('A1') + ' ' + cell('B1') + ' ' + cell('A5') + ' ' + cell('A6') + ' ' + cell('B3') +
          ' | grid: blankLinks=' + blankLinks + ' otherFormulas=' + otherFormulas + ' literals=' + literals +
          ' greenCells=' + greenRows + ' dateFormulas=' + dateFormulas +
          ' dates(first/last)=' + dates[0] + '/' + dates[dates.length - 1] +
          ' | sampleTotalFormula(row' + layout.dataStartRow + ')=' +
          sheet.getRange(layout.dataStartRow, layout.totalCol).getFormula()
      );
    } catch (err) {
      Logger.log('[' + name + '] not a month-shaped tab or failed: ' + err.message);
    }
  });
}

/** Dumps the actual formula text (not just computed values) for a row range — useful when debugging footer/Total column behavior. */
function dumpFormulas(monthName, startRow, endRow) {
  var ss = getSpreadsheet();
  var sheet = getMonthSheet(ss, monthName);
  var lastCol = sheet.getLastColumn();
  for (var r = startRow; r <= endRow; r++) {
    var rowValues = sheet.getRange(r, 1, 1, lastCol).getDisplayValues()[0];
    var rowFormulas = sheet.getRange(r, 1, 1, lastCol).getFormulas()[0];
    var cells = [];
    for (var c = 0; c < lastCol; c++) {
      if (rowValues[c] || rowFormulas[c]) {
        cells.push(
          String.fromCharCode(65 + c) + r + ': value="' + rowValues[c] + '" formula="' + rowFormulas[c] + '"'
        );
      }
    }
    Logger.log('Row ' + r + ': ' + cells.join(' | '));
  }
}

/** Dumps raw amount/description/background values for every section on BLANK, row by row — useful when debugging recurring-item detection. */
function debugRecurringDetection() {
  var ss = getSpreadsheet();
  var sheet = getBlankSheet(ss);
  var layout = getGridLayout(sheet);
  var numRows = layout.dataEndRow - layout.dataStartRow + 1;

  Object.keys(layout.sections).forEach(function (sectionLabel) {
    var section = layout.sections[sectionLabel];
    var amounts = sheet.getRange(layout.dataStartRow, section.amountCol, numRows, 1).getValues();
    var descriptions = sheet
      .getRange(layout.dataStartRow, section.descriptionCol, numRows, 1)
      .getValues();
    var amountBg = sheet
      .getRange(layout.dataStartRow, section.amountCol, numRows, 1)
      .getBackgrounds();
    var descBg = sheet
      .getRange(layout.dataStartRow, section.descriptionCol, numRows, 1)
      .getBackgrounds();

    Logger.log('--- ' + sectionLabel + ' (cols ' + section.amountCol + '-' + section.descriptionCol + ') ---');
    for (var i = 0; i < numRows; i++) {
      var description = String(descriptions[i][0] || '').trim();
      if (!description) continue;
      Logger.log(
        'Day ' +
          (i + 1) +
          ': amount=' +
          amounts[i][0] +
          ' desc="' +
          description +
          '" amountBg=' +
          amountBg[i][0] +
          ' descBg=' +
          descBg[i][0]
      );
    }
  });
}

/** Read-only: logs the recurring list the app will show for a month. */
function previewRecurring(monthName) {
  var ss = getSpreadsheet();
  var items = getRecurringForMonth(ss, monthName || getCurrentMonthName());
  items.forEach(function (item) {
    Logger.log(
      'day ' + item.dayOfMonth + ' | ' + item.kind + ' | ' + item.name + ' | ' + item.amount +
        ' | ' + (item.inSheet ? 'in sheet' : 'MISSING from month') + ' | ' + (item.confirmed ? 'confirmed' : 'pending') +
        ' | ' + item.id
    );
  });
}

function previewRecurringDecember() {
  previewRecurring('December');
}

/**
 * Exercises confirmRecurringItem (in place, move, and a paycheck move that
 * must re-sum Total Pay) on a throwaway copy of the spreadsheet, checks the
 * results, and trashes the copy. Your real spreadsheet is only read.
 */
function testRecurringOnScratchCopy() {
  var live = getSpreadsheet();
  var file = DriveApp.getFileById(live.getId()).makeCopy('SCRATCH - safe to delete');
  var failures = [];
  function check(label, ok, detail) {
    Logger.log((ok ? 'PASS ' : 'FAIL ') + label + (detail ? ' - ' + detail : ''));
    if (!ok) failures.push(label);
  }

  try {
    var ss = SpreadsheetApp.openById(file.getId());
    var month = 'December';
    var sheet = getMonthSheet(ss, month);
    var summary = getSummaryBlockLayout(sheet);
    var eom = function () { return findEndOfMonthBalance(sheet); };
    var find = function (list, name, kind) {
      return list.filter(function (i) { return i.name === name && i.kind === kind; })[0];
    };
    var round = function (n) { return Math.round(n * 100) / 100; };

    var list = getRecurringForMonth(ss, month);
    var startEom = eom();
    var startA6 = sheet.getRange(summary.accountAsOfValueRow, summary.accountAsOfValueCol).getValue();
    // Items you already confirmed in the app come along with the copy, so
    // remember each one's starting state instead of assuming all are pending.
    var startState = {};
    list.forEach(function (i) {
      startState[i.kind + '|' + i.name + '|' + i.dayOfMonth] = i.confirmed;
    });
    Logger.log('Already confirmed in the sheet: ' + list.filter(function (i) { return i.confirmed; }).length + ' of ' + list.length);

    // 1. In place: new amount, same day.
    var mortgage = find(list, 'Mortgage', 'payment');
    confirmRecurringItem(ss, month, mortgage.id, { name: 'Mortgage', amount: mortgage.amount + 10 });
    var afterInPlace = getRecurringForMonth(ss, month);
    var m2 = find(afterInPlace, 'Mortgage', 'payment');
    check('in place: confirmed', m2.confirmed === true);
    var summaryRows = buildMonthSummary(ss, month, getCurrentDay()).transactions;
    var mortgageRow = summaryRows.filter(function (t) { return t.description === 'Mortgage'; })[0];
    var otherRecurring = summaryRows.filter(function (t) { return t.isRecurring && t.description !== 'Mortgage'; });
    var othersKeepState = otherRecurring.every(function (t) {
      return t.confirmed === (startState[t.kind + '|' + t.description + '|' + t.day] === true);
    });
    check('summary: confirmed row is flagged', mortgageRow && mortgageRow.confirmed === true);
    check('summary: other recurring rows keep their state', otherRecurring.length > 0 && othersKeepState);
    check('in place: same day', m2.dayOfMonth === mortgage.dayOfMonth, m2.dayOfMonth);
    check('in place: amount updated', round(m2.amount) === round(mortgage.amount + 10), m2.amount);
    check('in place: no duplicate row', afterInPlace.length === list.length, afterInPlace.length + ' vs ' + list.length);
    check('in place: balance moved by the difference', round(eom()) === round(startEom - 10), eom() + ' vs ' + (startEom - 10));

    // 2. Move a payment to another day.
    var car = find(afterInPlace, 'Car Payment', 'payment');
    confirmRecurringItem(ss, month, car.id, { name: 'Car Payment', day: 6 });
    var afterMove = getRecurringForMonth(ss, month);
    var c2 = find(afterMove, 'Car Payment', 'payment');
    check('move: now on day 6', c2.dayOfMonth === 6, c2.dayOfMonth);
    check('move: confirmed', c2.confirmed === true);
    check('move: only one Car Payment', afterMove.filter(function (i) { return i.name === 'Car Payment'; }).length === 1);
    check('move: balance unchanged', round(eom()) === round(startEom - 10), eom());

    // 3. Move a paycheck: Total Pay must follow it.
    var pay = afterMove.filter(function (i) { return i.kind === 'deposit'; }).pop();
    var targetDay = pay.dayOfMonth - 1;
    confirmRecurringItem(ss, month, pay.id, { name: pay.name, day: targetDay });
    var afterPay = getRecurringForMonth(ss, month);
    var movedPay = afterPay.filter(function (i) { return i.kind === 'deposit' && i.dayOfMonth === targetDay; })[0];
    check('paycheck: moved to day ' + targetDay, !!movedPay && movedPay.confirmed);
    var totalPayCell = sheet.getRange(summary.totalPayRow, summary.totalPayValueCol);
    var expectedPay = afterPay
      .filter(function (i) { return i.kind === 'deposit'; })
      .reduce(function (sum, i) { return sum + i.amount; }, 0);
    check('paycheck: Total Pay re-summed', round(totalPayCell.getValue()) === round(expectedPay), totalPayCell.getFormula() + ' = ' + totalPayCell.getValue());
    check('paycheck: balance unchanged', round(eom()) === round(startEom - 10), eom());

    // 4. A stale id must fail without touching anything.
    var threw = false;
    try {
      confirmRecurringItem(ss, month, 'payment:' + mortgage.id.split(':')[1], { name: 'Not The Mortgage' });
    } catch (err) {
      threw = true;
    }
    check('stale name is rejected', threw);

    var a6 = sheet.getRange(summary.accountAsOfValueRow, summary.accountAsOfValueCol).getValue();
    check('Account as of untouched', round(a6) === round(startA6), a6);
  } finally {
    file.setTrashed(true);
    Logger.log('Scratch copy trashed.');
  }
  Logger.log(failures.length ? 'FAILED: ' + failures.join('; ') : 'ALL CHECKS PASSED');
}
