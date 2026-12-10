/**
 * Paychecks: Total Pay maintenance and the biweekly schedule used by the
 * yearly rollover.
 *
 * A "paycheck" is any Deposits row with the recurring (green) highlight -
 * the same convention the rest of the sheet uses. Total Pay (the summary
 * block's "Total Pay" cell) is rebuilt as a plain sum of those rows' amount
 * cells, e.g. =K11+K25, in the same style the sheet already uses.
 */

var DAY_MS = 24 * 60 * 60 * 1000;

/** Rebuilds Total Pay from the month's recurring (green) deposit rows. */
function refreshTotalPay(sheet) {
  var layout = getGridLayout(sheet);
  var section = layout.sections.Deposits;
  var summary = getSummaryBlockLayout(sheet);
  var numRows = layout.dataEndRow - layout.dataStartRow + 1;

  var amounts = sheet.getRange(layout.dataStartRow, section.amountCol, numRows, 1).getValues();
  var backgrounds = sheet.getRange(layout.dataStartRow, section.descriptionCol, numRows, 1).getBackgrounds();

  var refs = [];
  for (var i = 0; i < numRows; i++) {
    if (typeof amounts[i][0] === 'number' && amounts[i][0] !== 0 && isRecurringBackground(backgrounds[i][0])) {
      refs.push(sheet.getRange(layout.dataStartRow + i, section.amountCol).getA1Notation());
    }
  }
  sheet
    .getRange(summary.totalPayRow, summary.totalPayValueCol)
    .setFormula(refs.length ? '=' + refs.join('+') : '=0');
  return refs;
}

/** Returns the anchor paycheck date as UTC milliseconds, or null if none is set. */
function getPaycheckAnchor() {
  var value = PropertiesService.getScriptProperties().getProperty(PROP_KEYS.PAYCHECK_ANCHOR);
  if (!value) return null;
  return parseDateString(value);
}

function parseDateString(value) {
  var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!match) {
    throw new Error('Expected a date like 2026-12-25, got "' + value + '".');
  }
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/**
 * Sets the date of any one real paycheck. Every other paycheck is exactly
 * 14 days apart from it, so it can be a past or future one.
 */
function setPaycheckAnchor(dateString) {
  var anchor = parseDateString(dateString);
  PropertiesService.getScriptProperties().setProperty(PROP_KEYS.PAYCHECK_ANCHOR, dateString);
  Logger.log('Paycheck anchor set to ' + dateString + ' (' + weekdayName(anchor) + ').');
}

function weekdayName(utcMs) {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(utcMs).getUTCDay()];
}

/** Every-14-days paycheck days for a year, as 12 arrays (January first) of day numbers. */
function computePaycheckSchedule(anchorMs, fullYear) {
  var schedule = [];
  for (var m = 0; m < 12; m++) schedule.push([]);

  var jan1 = Date.UTC(fullYear, 0, 1);
  var cursor = anchorMs + Math.ceil((jan1 - anchorMs) / (14 * DAY_MS)) * 14 * DAY_MS;
  while (new Date(cursor).getUTCFullYear() === fullYear) {
    var d = new Date(cursor);
    schedule[d.getUTCMonth()].push(d.getUTCDate());
    cursor += 14 * DAY_MS;
  }
  return schedule;
}

/**
 * Reads BLANK's paycheck template: the description and amount of its green
 * deposit row(s), which rows hold them, and a plain (non-green) deposit row
 * to borrow formatting from when those rows are cleared.
 */
function getPaycheckTemplate(blank) {
  var layout = getGridLayout(blank);
  var section = layout.sections.Deposits;
  var numRows = layout.dataEndRow - layout.dataStartRow + 1;

  var amounts = blank.getRange(layout.dataStartRow, section.amountCol, numRows, 1).getValues();
  var descriptions = blank.getRange(layout.dataStartRow, section.descriptionCol, numRows, 1).getValues();
  var backgrounds = blank.getRange(layout.dataStartRow, section.descriptionCol, numRows, 1).getBackgrounds();

  var template = { description: null, amount: null, amountCell: null, rowOffsets: [], plainOffset: null };
  for (var i = 0; i < numRows; i++) {
    var green = isRecurringBackground(backgrounds[i][0]);
    if (green && typeof amounts[i][0] === 'number') {
      template.rowOffsets.push(i);
      if (template.description === null) {
        template.description = String(descriptions[i][0]);
        template.amount = amounts[i][0];
        template.amountCell = blank.getRange(layout.dataStartRow + i, section.amountCol).getA1Notation();
      }
    } else if (!green && !descriptions[i][0] && template.plainOffset === null) {
      template.plainOffset = i;
    }
  }
  if (!template.rowOffsets.length) {
    throw new Error('BLANK has no green Deposits row to use as the paycheck template.');
  }
  if (template.plainOffset === null) {
    throw new Error('BLANK has no empty, non-green Deposits row to borrow formatting from.');
  }
  return template;
}

/**
 * Replaces the paycheck rows copied from BLANK with this month's scheduled
 * paycheck days. Every grid has exactly one row per day at this point, so
 * the target row is simply the day's row - no row insertion needed.
 */
function populatePaychecks(sheet, blank, template, days, color) {
  var layout = getGridLayout(sheet);
  var blankLayout = getGridLayout(blank);
  var section = layout.sections.Deposits;
  var numRows = layout.dataEndRow - layout.dataStartRow + 1;
  var warnings = [];

  template.rowOffsets.forEach(function (offset) {
    if (offset >= numRows) return;
    var row = layout.dataStartRow + offset;
    sheet.getRange(row, section.amountCol, 1, 2).clearContent();
    blank
      .getRange(blankLayout.dataStartRow + template.plainOffset, section.amountCol, 1, 2)
      .copyTo(sheet.getRange(row, section.amountCol, 1, 2), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  });

  days.forEach(function (day) {
    if (day > numRows) {
      warnings.push('Paycheck day ' + day + ' is past the end of ' + sheet.getName() + '.');
      return;
    }
    var row = layout.dataStartRow + day - 1;
    if (sheet.getRange(row, section.descriptionCol).getValue()) {
      warnings.push(sheet.getName() + ' day ' + day + ' already has a deposit; paycheck skipped.');
      return;
    }
    var amountCell = sheet.getRange(row, section.amountCol);
    if (ROLLOVER.LINK_RECURRING_TO_BLANK) {
      amountCell.setFormula('=' + CONFIG.BLANK_SHEET_NAME + '!' + template.amountCell);
    } else {
      amountCell.setValue(template.amount);
    }
    sheet.getRange(row, section.descriptionCol).setValue(template.description).setBackground(color);
  });
  return warnings;
}
