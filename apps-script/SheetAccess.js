/**
 * Low-level access to the budget spreadsheet: locating sheets, detecting the
 * day-grid column layout, and finding the top summary block.
 */

function getSpreadsheet() {
  var id = PropertiesService.getScriptProperties().getProperty(PROP_KEYS.SPREADSHEET_ID);
  if (!id) {
    throw new Error('Server is not configured: missing SPREADSHEET_ID script property.');
  }
  return SpreadsheetApp.openById(id);
}

function getMonthSheet(ss, monthName) {
  var sheet = ss.getSheetByName(monthName);
  if (!sheet) {
    throw new Error('No sheet tab named "' + monthName + '".');
  }
  return sheet;
}

function getBlankSheet(ss) {
  return getMonthSheet(ss, CONFIG.BLANK_SHEET_NAME);
}

/** Finds the row containing an exact label, searching the sheet's first few columns. */
function findLabelRow(sheet, label, fromRow, numRows) {
  var values = sheet.getRange(fromRow, 1, numRows, CONFIG.LABEL_SEARCH_COLS).getValues();
  for (var r = 0; r < values.length; r++) {
    for (var c = 0; c < values[r].length; c++) {
      if (String(values[r][c] || '').trim() === label) {
        return fromRow + r;
      }
    }
  }
  return null;
}

/**
 * Finds the row containing the "Date / Payments / Purchases / Deposits /
 * Total" headers (it isn't necessarily row 1 — the top-left summary block
 * can share rows with it), then maps out every column involved using
 * merged-range spans to know how many sub-columns each section owns.
 */
function findGridHeaderRow(sheet) {
  var lastCol = sheet.getLastColumn();
  var searchRows = Math.min(CONFIG.LABEL_SEARCH_ROWS, sheet.getLastRow());
  var values = sheet.getRange(1, 1, searchRows, lastCol).getValues();
  for (var r = 0; r < values.length; r++) {
    if (
      values[r].indexOf(CONFIG.SECTION_LABELS.PAYMENTS) !== -1 &&
      values[r].indexOf(CONFIG.SECTION_LABELS.DATE) !== -1
    ) {
      return r + 1;
    }
  }
  throw new Error(
    'Could not find a row containing both "Date" and "Payments" headers on sheet "' +
      sheet.getName() +
      '".'
  );
}

function getGridLayout(sheet) {
  var lastCol = sheet.getLastColumn();
  var headerRow = findGridHeaderRow(sheet);
  var headerValues = sheet.getRange(headerRow, 1, 1, lastCol).getValues()[0];
  var merges = sheet.getRange(headerRow, 1, 1, lastCol).getMergedRanges();

  function spanFor(colIndex1Based) {
    for (var i = 0; i < merges.length; i++) {
      var m = merges[i];
      if (m.getRow() === headerRow && m.getColumn() === colIndex1Based) {
        return m.getNumColumns();
      }
    }
    return 1;
  }

  var layout = { headerRow: headerRow, dateCol: null, sections: {} };
  for (var c = 0; c < headerValues.length; c++) {
    var label = String(headerValues[c] || '').trim();
    var col = c + 1;
    if (label === CONFIG.SECTION_LABELS.DATE) {
      layout.dateCol = col;
    } else if (
      label === CONFIG.SECTION_LABELS.PAYMENTS ||
      label === CONFIG.SECTION_LABELS.PURCHASES ||
      label === CONFIG.SECTION_LABELS.DEPOSITS
    ) {
      var span = spanFor(col);
      layout.sections[label] = {
        amountCol: col,
        descriptionCol: col + 1,
        categoryCol: span >= 3 ? col + 2 : null,
      };
    } else if (label === CONFIG.SECTION_LABELS.TOTAL) {
      layout.totalCol = col;
    }
  }

  if (!layout.dateCol || !layout.sections.Payments || !layout.sections.Purchases ||
      !layout.sections.Deposits || !layout.totalCol) {
    throw new Error(
      'Could not detect the Date/Payments/Purchases/Deposits/Total header row on sheet "' +
        sheet.getName() +
        '". Run introspectLayout() and check the header row.'
    );
  }

  // The day-grid runs from directly below the header down to just above the
  // footer's raw totals row. We anchor on "Total Monthly Activity" (two rows
  // below that totals row) rather than scanning the Date column for numbers,
  // since a duplicated row's Date cell is deliberately left blank.
  layout.dataStartRow = headerRow + 1;
  var activityRow = findLabelRow(
    sheet,
    CONFIG.BOTTOM_LABELS.TOTAL_MONTHLY_ACTIVITY,
    layout.dataStartRow,
    CONFIG.LABEL_SEARCH_ROWS * 3
  );
  if (!activityRow) {
    throw new Error(
      'Could not find "' + CONFIG.BOTTOM_LABELS.TOTAL_MONTHLY_ACTIVITY + '" on sheet "' + sheet.getName() + '".'
    );
  }
  layout.dataEndRow = activityRow - 2;

  return layout;
}

/**
 * Returns the day number for every row in the grid, carrying a blank Date
 * cell forward from the most recent numeric value above it. Only the first
 * (topmost) row for a date ever keeps an explicit Date value — duplicate
 * rows added below it for the same day leave Date blank, so a normal
 * top-down carry-forward correctly attributes them.
 */
function getRowDays(sheet, layout) {
  var numRows = layout.dataEndRow - layout.dataStartRow + 1;
  var dateValues = sheet.getRange(layout.dataStartRow, layout.dateCol, numRows, 1).getValues();
  var rowDays = new Array(numRows);
  var currentDay = null;
  for (var i = 0; i < numRows; i++) {
    if (typeof dateValues[i][0] === 'number') {
      currentDay = dateValues[i][0];
    }
    rowDays[i] = currentDay;
  }
  return rowDays;
}

/** Maps each day number to every row currently holding that date, in sheet order. */
function getDayRows(sheet, layout) {
  var rowDays = getRowDays(sheet, layout);
  var dayRows = {};
  for (var i = 0; i < rowDays.length; i++) {
    var day = rowDays[i];
    if (day === null) continue;
    var row = layout.dataStartRow + i;
    if (!dayRows[day]) dayRows[day] = [];
    dayRows[day].push(row);
  }
  return dayRows;
}

/**
 * Finds the "Total Pay" label cell in the top-left summary block and returns
 * positions for Month, Total Pay, and Account-as-of relative to it. These
 * offsets assume every month tab was duplicated from the same template as
 * BLANK; run introspectLayout() once to confirm/correct them if this throws.
 */
function getSummaryBlockLayout(sheet) {
  var row = findLabelRow(sheet, CONFIG.TOP_LABELS.TOTAL_PAY, 1, CONFIG.LABEL_SEARCH_ROWS);
  if (!row) {
    throw new Error(
      'Could not find the "Total Pay" label on sheet "' + sheet.getName() + '". Run introspectLayout().'
    );
  }
  var values = sheet.getRange(row, 1, 1, CONFIG.LABEL_SEARCH_COLS).getValues()[0];
  var col = values.indexOf(CONFIG.TOP_LABELS.TOTAL_PAY) + 1;
  return {
    monthLabelRow: row - 2,
    monthLabelCol: col,
    monthValueCol: col,
    totalPayRow: row,
    totalPayValueCol: col + 1,
    accountAsOfHeaderRow: row + 2,
    accountAsOfValueRow: row + 3,
    accountAsOfValueCol: col,
  };
}

/** Finds the "End of Month" label near the bottom of the sheet and returns its value cell. */
function findEndOfMonthBalance(sheet) {
  var lastRow = sheet.getLastRow();
  var searchRows = Math.min(CONFIG.LABEL_SEARCH_ROWS, lastRow);
  var startRow = Math.max(1, lastRow - searchRows + 1);
  var row = findLabelRow(sheet, CONFIG.BOTTOM_LABELS.END_OF_MONTH, startRow, lastRow - startRow + 1);
  if (!row) {
    throw new Error(
      'Could not find "' + CONFIG.BOTTOM_LABELS.END_OF_MONTH + '" on sheet "' + sheet.getName() + '".'
    );
  }
  var rowValues = sheet.getRange(row, 1, 1, sheet.getLastColumn()).getValues()[0];
  for (var i = rowValues.length - 1; i >= 0; i--) {
    if (typeof rowValues[i] === 'number') {
      return rowValues[i];
    }
  }
  throw new Error('Found "' + CONFIG.BOTTOM_LABELS.END_OF_MONTH + '" but no numeric value on that row.');
}

/** A cell's background counts as a "recurring" marker if it isn't white/blank. */
function isRecurringBackground(color) {
  if (!color) return false;
  var normalized = color.toLowerCase();
  return normalized !== '#ffffff' && normalized !== '' && normalized !== 'none';
}
