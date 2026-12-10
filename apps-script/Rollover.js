/**
 * Yearly rollover. Run from the Apps Script editor (not exposed over the web
 * app), in this order:
 *
 *   1. previewRollover()            - read-only; shows exactly what will happen
 *   2. runRollover()                - copies the spreadsheet and resets the copy
 *   3. (inspect the new spreadsheet)
 *   4. activateRolloverSpreadsheet() - points the app at the new spreadsheet
 *
 * The current spreadsheet is only ever read. Every write goes to the copy,
 * and the app keeps using the old spreadsheet until step 4.
 */

function daysInMonth(fullYear, monthIndex) {
  return new Date(fullYear, monthIndex + 1, 0).getDate();
}

/** Replaces the old year in the file name, or appends the new one if it isn't there. */
function buildRolloverName(oldName, oldFullYear, newFullYear) {
  if (oldName.indexOf(String(oldFullYear)) !== -1) {
    return oldName.split(String(oldFullYear)).join(String(newFullYear));
  }
  return oldName + ' ' + newFullYear;
}

/** Counts grid rows whose Date cell isn't a number (rows added for same-day transactions). */
function countExtraGridRows(sheet) {
  var layout = getGridLayout(sheet);
  var numRows = layout.dataEndRow - layout.dataStartRow + 1;
  var dates = sheet.getRange(layout.dataStartRow, layout.dateCol, numRows, 1).getValues();
  return dates.filter(function (d) {
    return typeof d[0] !== 'number';
  }).length;
}

function planRollover(ss) {
  var blockers = [];
  var warnings = [];
  var blank = getBlankSheet(ss);

  var oldYY = Number(blank.getRange(ROLLOVER.YEAR_CELL).getValue());
  if (!oldYY) {
    blockers.push('BLANK!' + ROLLOVER.YEAR_CELL + ' does not hold a numeric year.');
  }
  var newYY = oldYY + 1;
  var oldFullYear = 2000 + oldYY;
  var newFullYear = 2000 + newYY;

  var months = MONTH_NAMES.map(function (name, index) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      blockers.push('Missing month tab "' + name + '".');
      return { name: name };
    }
    var layout = getGridLayout(sheet);
    var gridRows = layout.dataEndRow - layout.dataStartRow + 1;
    var extraRows = countExtraGridRows(sheet);
    var dayRows = gridRows - extraRows;
    var expectedDays = daysInMonth(newFullYear, index);
    if (dayRows !== expectedDays) {
      warnings.push(
        name + ' has ' + dayRows + ' day rows but ' + newFullYear + ' has ' + expectedDays +
          ' days (leap year?). The grid size will NOT be changed - fix this tab by hand.'
      );
    }
    return { name: name, gridRows: gridRows, extraRows: extraRows, dayRows: dayRows, expectedDays: expectedDays };
  });

  var decemberEnd = null;
  if (ss.getSheetByName('December')) {
    decemberEnd = findEndOfMonthBalance(ss.getSheetByName('December'));
  }

  var schedule = null;
  var anchor = getPaycheckAnchor();
  if (anchor === null) {
    warnings.push(
      'No paycheck anchor is set, so paychecks keep BLANK\'s days. Run setPaycheckAnchor("YYYY-MM-DD") with any real paycheck date to generate the biweekly schedule.'
    );
  } else {
    schedule = computePaycheckSchedule(anchor, newFullYear);
    try {
      getPaycheckTemplate(blank);
    } catch (err) {
      blockers.push(err.message);
    }
  }

  return {
    oldYY: oldYY,
    newYY: newYY,
    oldFullYear: oldFullYear,
    newFullYear: newFullYear,
    newName: buildRolloverName(ss.getName(), oldFullYear, newFullYear),
    decemberEnd: decemberEnd,
    months: months,
    schedule: schedule,
    blockers: blockers,
    warnings: warnings,
  };
}

function previewRollover() {
  var plan = planRollover(getSpreadsheet());
  Logger.log('Year: ' + plan.oldYY + ' -> ' + plan.newYY);
  Logger.log('New file name: "' + plan.newName + '"');
  Logger.log('December End of Month (carried into new January "Account as of"): ' + plan.decemberEnd);
  plan.months.forEach(function (m, index) {
    if (!m.gridRows) return;
    var paychecks = '';
    if (plan.schedule) {
      paychecks =
        ' | paychecks: ' +
        (plan.schedule[index]
          .map(function (day) {
            return day + ' (' + weekdayName(Date.UTC(plan.newFullYear, index, day)) + ')';
          })
          .join(', ') || 'none');
    }
    Logger.log(
      m.name + ': ' + m.dayRows + ' day rows' +
        (m.extraRows ? ', ' + m.extraRows + ' extra same-day row(s) will be removed' : '') +
        paychecks
    );
  });
  plan.warnings.forEach(function (w) {
    Logger.log('WARNING: ' + w);
  });
  plan.blockers.forEach(function (b) {
    Logger.log('BLOCKER: ' + b);
  });
  Logger.log(plan.blockers.length ? 'Not ready to run.' : 'Ready. Nothing has been changed.');
  return plan;
}

/**
 * Deletes rows whose Date cell is blank (extras added for same-day
 * transactions), bottom-up, re-reading the layout after each delete. The
 * delete is scoped to the day-grid's own columns, mirroring how those rows
 * were inserted, so the summary block in columns A-B is never touched.
 */
function removeExtraGridRows(sheet) {
  var removed = 0;
  while (removed < 200) {
    var layout = getGridLayout(sheet);
    var numRows = layout.dataEndRow - layout.dataStartRow + 1;
    var dates = sheet.getRange(layout.dataStartRow, layout.dateCol, numRows, 1).getValues();
    var target = -1;
    for (var i = numRows - 1; i >= 0; i--) {
      if (typeof dates[i][0] !== 'number') {
        target = i;
        break;
      }
    }
    if (target < 0) return removed;

    sheet
      .getRange(layout.dataStartRow + target, layout.dateCol, 1, layout.totalCol - layout.dateCol + 1)
      .deleteCells(SpreadsheetApp.Dimension.ROWS);
    SpreadsheetApp.flush();
    removed++;
  }
  throw new Error('Removed 200 extra rows from "' + sheet.getName() + '" and more remain - aborting.');
}

/** Resets one month tab in the copy to the BLANK template without touching its Total column, footer, or A-column summary labels. */
function resetMonthFromBlank(sheet, blank) {
  var layout = getGridLayout(sheet);
  var blankLayout = getGridLayout(blank);

  ['Payments', 'Purchases', 'Deposits'].forEach(function (label) {
    if (
      layout.sections[label].amountCol !== blankLayout.sections[label].amountCol ||
      layout.sections[label].descriptionCol !== blankLayout.sections[label].descriptionCol
    ) {
      throw new Error('"' + sheet.getName() + '" has a different ' + label + ' column layout than BLANK.');
    }
  });
  if (layout.dateCol !== blankLayout.dateCol || layout.totalCol !== blankLayout.totalCol) {
    throw new Error('"' + sheet.getName() + '" has a different Date/Total column than BLANK.');
  }

  var gridRows = layout.dataEndRow - layout.dataStartRow + 1;
  var blankRows = blankLayout.dataEndRow - blankLayout.dataStartRow + 1;
  var copyRows = Math.min(gridRows, blankRows);
  var lastCol = blankLayout.sections.Deposits.descriptionCol;
  var numCols = lastCol - layout.dateCol + 1;

  // Date through the last Deposits column (values, formats, dropdowns,
  // green highlights). The Total column stays, so its running-balance
  // formulas and the footer are left exactly as they are.
  blank
    .getRange(blankLayout.dataStartRow, layout.dateCol, copyRows, numCols)
    .copyTo(sheet.getRange(layout.dataStartRow, layout.dateCol, copyRows, numCols), SpreadsheetApp.CopyPasteType.PASTE_NORMAL, false);

  if (ROLLOVER.LINK_RECURRING_TO_BLANK) {
    Object.keys(blankLayout.sections).forEach(function (label) {
      var section = blankLayout.sections[label];
      var amounts = blank.getRange(blankLayout.dataStartRow, section.amountCol, copyRows, 1).getValues();
      for (var i = 0; i < copyRows; i++) {
        if (typeof amounts[i][0] === 'number' && amounts[i][0] !== 0) {
          var source = blank.getRange(blankLayout.dataStartRow + i, section.amountCol).getA1Notation();
          sheet.getRange(layout.dataStartRow + i, section.amountCol).setFormula('=' + CONFIG.BLANK_SHEET_NAME + '!' + source);
        }
      }
    });
  }

  // Total Pay is rebuilt by refreshTotalPay() after the paychecks are placed.
  return copyRows;
}

function verifyRolloverCopy(newSs, plan) {
  var problems = [];
  SpreadsheetApp.flush();

  var january = newSs.getSheetByName('January');
  var janSummary = getSummaryBlockLayout(january);
  var janStart = january.getRange(janSummary.accountAsOfValueRow, janSummary.accountAsOfValueCol).getValue();
  if (Math.abs(janStart - plan.decemberEnd) > 0.005) {
    problems.push('January "Account as of" is ' + janStart + ', expected ' + plan.decemberEnd + '.');
  }

  MONTH_NAMES.forEach(function (name) {
    var sheet = newSs.getSheetByName(name);
    var layout = getGridLayout(sheet);
    var summary = getSummaryBlockLayout(sheet);
    var gridRows = layout.dataEndRow - layout.dataStartRow + 1;
    var startCell = sheet.getRange(summary.accountAsOfValueRow, summary.accountAsOfValueCol);
    var end = findEndOfMonthBalance(sheet);
    var year = sheet.getRange('B1').getDisplayValue();

    var errorCells = [];
    var totals = sheet.getRange(layout.dataStartRow, layout.totalCol, gridRows, 1).getDisplayValues();
    totals.forEach(function (row, i) {
      if (String(row[0]).charAt(0) === '#') errorCells.push('M' + (layout.dataStartRow + i));
    });
    if (String(startCell.getDisplayValue()).charAt(0) === '#') errorCells.push(startCell.getA1Notation());
    if (errorCells.length) {
      problems.push(name + ' has formula errors at ' + errorCells.join(', '));
    }

    Logger.log(
      name + ': year=' + year + ' rows=' + gridRows + ' accountAsOf=' + startCell.getDisplayValue().trim() +
        ' totalPay=' + sheet.getRange(summary.totalPayRow, summary.totalPayValueCol).getDisplayValue().trim() +
        ' [' + sheet.getRange(summary.totalPayRow, summary.totalPayValueCol).getFormula() + ']' +
        ' endOfMonth=' + end
    );
  });
  return problems;
}

function buildRolloverCopy(newSs, plan) {
  var blank = getBlankSheet(newSs);
  blank.getRange(ROLLOVER.YEAR_CELL).setValue(plan.newYY);

  var template = plan.schedule ? getPaycheckTemplate(blank) : null;
  var paycheckColor = plan.schedule ? getRecurringColor(newSs, 'Deposits') : null;
  var paycheckWarnings = [];

  MONTH_NAMES.forEach(function (name, index) {
    var sheet = newSs.getSheetByName(name);
    var removed = removeExtraGridRows(sheet);
    var copied = resetMonthFromBlank(sheet, blank);
    if (plan.schedule) {
      paycheckWarnings = paycheckWarnings.concat(
        populatePaychecks(sheet, blank, template, plan.schedule[index], paycheckColor)
      );
    }
    var paycheckRefs = refreshTotalPay(sheet);
    Logger.log(
      name + ': removed ' + removed + ' extra row(s), reset ' + copied + ' day rows from BLANK, ' +
        paycheckRefs.length + ' paycheck(s) in Total Pay'
    );
  });

  // January's starting balance can't be a formula across files, so it's the
  // one value carried over explicitly.
  var january = newSs.getSheetByName('January');
  var janSummary = getSummaryBlockLayout(january);
  january.getRange(janSummary.accountAsOfValueRow, janSummary.accountAsOfValueCol).setValue(plan.decemberEnd);

  var problems = verifyRolloverCopy(newSs, plan).concat(paycheckWarnings);
  if (problems.length) {
    problems.forEach(function (p) {
      Logger.log('PROBLEM: ' + p);
    });
    Logger.log('The copy was created but has problems - inspect it before activating: ' + newSs.getUrl());
  } else {
    Logger.log('Verification passed.');
  }
  return problems;
}

function runRollover() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty(PROP_KEYS.NEXT_SPREADSHEET_ID)) {
    throw new Error(
      'A rolled-over copy is already pending (' + props.getProperty(PROP_KEYS.NEXT_SPREADSHEET_ID) +
        '). Run activateRolloverSpreadsheet() to use it, or clearPendingRollover() to discard it first.'
    );
  }

  var oldSs = getSpreadsheet();
  var plan = planRollover(oldSs);
  if (plan.blockers.length) {
    throw new Error('Cannot roll over: ' + plan.blockers.join(' '));
  }
  plan.warnings.forEach(function (w) {
    Logger.log('WARNING: ' + w);
  });

  var oldFile = DriveApp.getFileById(oldSs.getId());
  var parents = oldFile.getParents();
  var copyFile = parents.hasNext() ? oldFile.makeCopy(plan.newName, parents.next()) : oldFile.makeCopy(plan.newName);
  var newSs = SpreadsheetApp.openById(copyFile.getId());
  Logger.log('Created copy "' + plan.newName + '": ' + newSs.getUrl());

  var problems;
  try {
    problems = buildRolloverCopy(newSs, plan);
  } catch (err) {
    // Don't leave a half-built copy behind for the next attempt to trip over.
    copyFile.setTrashed(true);
    Logger.log('Rollover failed; trashed the partial copy. ' + err.message);
    throw err;
  }

  props.setProperty(PROP_KEYS.NEXT_SPREADSHEET_ID, newSs.getId());
  Logger.log('Pending. The app is STILL using the old spreadsheet. Review the copy, then run activateRolloverSpreadsheet().');
  return { url: newSs.getUrl(), problems: problems, plan: plan };
}

function activateRolloverSpreadsheet() {
  var props = PropertiesService.getScriptProperties();
  var nextId = props.getProperty(PROP_KEYS.NEXT_SPREADSHEET_ID);
  if (!nextId) {
    throw new Error('No pending rollover. Run runRollover() first.');
  }
  var nextSs = SpreadsheetApp.openById(nextId);
  getMonthSheet(nextSs, CONFIG.BLANK_SHEET_NAME);

  props.setProperty(PROP_KEYS.PREVIOUS_SPREADSHEET_ID, props.getProperty(PROP_KEYS.SPREADSHEET_ID));
  props.setProperty(PROP_KEYS.SPREADSHEET_ID, nextId);
  props.deleteProperty(PROP_KEYS.NEXT_SPREADSHEET_ID);
  Logger.log('Now using "' + nextSs.getName() + '". The previous spreadsheet id is saved as PREVIOUS_SPREADSHEET_ID.');
}

/** Forgets a pending copy (does not delete the file - trash it in Drive yourself). */
function clearPendingRollover() {
  PropertiesService.getScriptProperties().deleteProperty(PROP_KEYS.NEXT_SPREADSHEET_ID);
  Logger.log('Pending rollover cleared.');
}
