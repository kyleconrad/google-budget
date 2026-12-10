/**
 * Writes a new transaction into a day row and section of a month tab. If
 * that day already has every row's slot in this section filled (e.g. a
 * second Purchase on the same date), a new row is inserted just before the
 * existing one(s) for that day. The insert is scoped to only the day-grid's
 * own columns (Date through Total) — not a full-row insert — so it never
 * touches the top-left summary block, which shares some of the same row
 * numbers in columns A-B. Formatting and the Total column's formula are
 * copied across so the running balance keeps working. Only the first
 * (topmost) row for a date ever shows its Date value — on a day's very
 * first duplication, that value moves up to the new row; later
 * duplications for the same day stay blank, since the top is already set.
 */

var SECTION_BY_KIND = {
  payment: 'Payments',
  purchase: 'Purchases',
  deposit: 'Deposits',
};

function findOrCreateRowForDay(sheet, layout, section, day) {
  var dayRows = getDayRows(sheet, layout)[day];
  if (!dayRows || dayRows.length === 0) {
    throw new Error('Day ' + day + ' was not found in the sheet.');
  }

  for (var i = 0; i < dayRows.length; i++) {
    var existing = sheet.getRange(dayRows[i], section.descriptionCol).getValue();
    if (!existing) {
      return dayRows[i];
    }
  }

  // Every existing row for this day already has this section filled — insert
  // a new row just before the existing one (not after), so it lands inside
  // any SUM/range-based footer formulas rather than past their boundary.
  var isFirstDuplication = dayRows.length === 1;
  var existingRow = dayRows[dayRows.length - 1];
  var newRow = existingRow;
  var sourceRow = existingRow + 1; // existingRow's content, after the shift
  var gridColCount = layout.totalCol - layout.dateCol + 1;

  sheet.getRange(existingRow, layout.dateCol, 1, gridColCount).insertCells(SpreadsheetApp.Dimension.ROWS);
  SpreadsheetApp.flush(); // let the shift's formula reference adjustments settle before copying

  // Copy formatting only (dropdowns, number formats, conditional formatting)
  // — not values, so we don't duplicate whatever was already on that row.
  sheet
    .getRange(sourceRow, layout.dateCol, 1, gridColCount)
    .copyTo(sheet.getRange(newRow, layout.dateCol, 1, gridColCount), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  // Copy the Total column's formula itself so the running balance keeps
  // working — Sheets auto-adjusts the relative reference on insert.
  sheet.getRange(sourceRow, layout.totalCol).copyTo(sheet.getRange(newRow, layout.totalCol));

  if (isFirstDuplication) {
    // The group is growing from 1 row to 2 — move the visible date up to
    // the new (now topmost) row and clear it from the shifted-down one.
    sheet.getRange(newRow, layout.dateCol).setValue(day);
    sheet.getRange(sourceRow, layout.dateCol).setValue('');
  }
  // Otherwise the group's top was already established by an earlier
  // duplication further up — leave this new row's Date blank.

  return newRow;
}

function addTransaction(ss, monthName, transaction) {
  var sheet = getMonthSheet(ss, monthName);
  var layout = getGridLayout(sheet);

  var sectionLabel = SECTION_BY_KIND[transaction.kind];
  var section = layout.sections[sectionLabel];
  if (!section) {
    throw new Error('Unknown transaction kind: ' + transaction.kind);
  }
  if (transaction.day < 1 || transaction.day > CONFIG.MAX_DAY) {
    throw new Error('Day must be between 1 and ' + CONFIG.MAX_DAY + '.');
  }

  var row = findOrCreateRowForDay(sheet, layout, section, transaction.day);

  // The sheet stores Payments/Purchases amounts as negative numbers and
  // Deposits as positive, and the Total column is a plain sum — so the sign
  // has to be applied here, not left to a formula.
  var signedAmount = transaction.kind === 'deposit' ? Math.abs(transaction.amount) : -Math.abs(transaction.amount);

  sheet.getRange(row, section.amountCol).setValue(signedAmount);
  sheet.getRange(row, section.descriptionCol).setValue(transaction.description);
  if (section.categoryCol && transaction.category) {
    sheet.getRange(row, section.categoryCol).setValue(transaction.category);
  }

  if (transaction.isRecurring) {
    var color = getRecurringColor(ss, sectionLabel);
    sheet.getRange(row, section.descriptionCol).setBackground(color);
  }

  // Total Pay sums the green deposit rows, so a new or moved paycheck has to
  // be reflected in it.
  if (transaction.kind === 'deposit') {
    refreshTotalPay(sheet);
  }

  SpreadsheetApp.flush();

  return {
    day: transaction.day,
    row: row,
    balanceAfter: sheet.getRange(row, layout.totalCol).getValue(),
  };
}

/** Looks up a recurring item by id (from getRecurringItems) and posts it into the given month. Day/amount can be overridden (e.g. a shifted payday or a bill with a varying amount). */
function confirmRecurringItem(ss, monthName, recurringId, overrides) {
  overrides = overrides || {};
  var items = getRecurringItems(ss);
  var match = items.filter(function (item) {
    return item.id === recurringId;
  })[0];
  if (!match) {
    throw new Error('Unknown recurring item id: ' + recurringId);
  }
  return addTransaction(ss, monthName, {
    day: overrides.day || match.dayOfMonth,
    kind: match.kind,
    amount: overrides.amount || match.amount,
    description: match.name,
    category: match.category,
    isRecurring: true,
  });
}
