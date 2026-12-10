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
