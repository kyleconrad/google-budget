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
  sheet.getRange(row, section.descriptionCol).setNote(transaction.confirmed ? CONFIRMED_NOTE : null);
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

/**
 * Confirms a recurring item for the month. Day and amount can be overridden
 * (a shifted payday, a bill with a different amount), and the row is marked
 * confirmed with a cell note.
 *
 * An item already in the sheet (id "kind:row") is updated in place, or moved
 * if the day changed - never duplicated. A BLANK template item the month is
 * missing (any other id) is added as a new row.
 */
function confirmRecurringItem(ss, monthName, recurringId, overrides) {
  overrides = overrides || {};

  var inSheet = /^(payment|purchase|deposit):(\d+)$/.exec(recurringId);
  if (inSheet) {
    return confirmSheetRecurring(ss, monthName, inSheet[1], Number(inSheet[2]), overrides);
  }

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
    confirmed: true,
  });
}

function confirmSheetRecurring(ss, monthName, kind, row, overrides) {
  var sheet = getMonthSheet(ss, monthName);
  var layout = getGridLayout(sheet);
  var section = layout.sections[SECTION_BY_KIND[kind]];
  var staleMessage = 'The sheet changed since it was loaded. Refresh and try again.';

  if (row < layout.dataStartRow || row > layout.dataEndRow) throw new Error(staleMessage);

  var descCell = sheet.getRange(row, section.descriptionCol);
  var name = String(descCell.getValue() || '').trim();
  if (!name || !isRecurringBackground(descCell.getBackground())) throw new Error(staleMessage);
  if (overrides.name && String(overrides.name).trim() !== name) throw new Error(staleMessage);

  var amountCell = sheet.getRange(row, section.amountCol);
  var currentAmount = Math.abs(Number(amountCell.getValue()));
  var currentDay = getRowDays(sheet, layout)[row - layout.dataStartRow];
  var newDay = overrides.day || currentDay;
  var newAmount = overrides.amount || currentAmount;

  if (newDay === currentDay) {
    amountCell.setValue(kind === 'deposit' ? newAmount : -newAmount);
    descCell.setNote(CONFIRMED_NOTE);
    if (kind === 'deposit') refreshTotalPay(sheet);
    SpreadsheetApp.flush();
    return { day: currentDay, row: row, balanceAfter: sheet.getRange(row, layout.totalCol).getValue() };
  }

  // Moving to another day. Check the destination first, so a bad day can't
  // leave the original row already cleared.
  if (!getDayRows(sheet, layout)[newDay]) {
    throw new Error('Day ' + newDay + ' was not found in ' + monthName + '.');
  }
  var categoryCell = section.categoryCol ? sheet.getRange(row, section.categoryCol) : null;
  var category = categoryCell ? String(categoryCell.getValue() || '').trim() : '';

  amountCell.clearContent();
  descCell.clearContent();
  descCell.setNote(null);
  descCell.setBackground('#ffffff');
  if (categoryCell) categoryCell.clearContent();

  return addTransaction(ss, monthName, {
    day: newDay,
    kind: kind,
    amount: newAmount,
    description: name,
    category: category || undefined,
    isRecurring: true,
    confirmed: true,
  });
}

/**
 * Validates that a (kind, row, name) reference from the app still points at
 * the same entry, and returns what is needed to change it. The name check
 * stops a stale list from editing or removing whatever now sits in that row.
 */
function resolveSheetRow(ss, monthName, kind, row, expectedName) {
  var sheet = getMonthSheet(ss, monthName);
  var layout = getGridLayout(sheet);
  var section = layout.sections[SECTION_BY_KIND[kind]];
  var staleMessage = 'The sheet changed since it was loaded. Refresh and try again.';

  if (!section || !row || row < layout.dataStartRow || row > layout.dataEndRow) throw new Error(staleMessage);

  var descCell = sheet.getRange(row, section.descriptionCol);
  var name = String(descCell.getValue() || '').trim();
  if (!name || String(expectedName || '').trim() !== name) throw new Error(staleMessage);

  var amountCell = sheet.getRange(row, section.amountCol);
  return {
    sheet: sheet,
    layout: layout,
    section: section,
    descCell: descCell,
    amountCell: amountCell,
    categoryCell: section.categoryCol ? sheet.getRange(row, section.categoryCol) : null,
    name: name,
    amount: Math.abs(Number(amountCell.getValue())),
    day: getRowDays(sheet, layout)[row - layout.dataStartRow],
    isRecurring: isRecurringBackground(descCell.getBackground()),
    confirmed: descCell.getNote() === CONFIRMED_NOTE,
  };
}

/** Empties one entry's cells. Formatting, dropdowns, the Date and Total columns are left alone. */
function clearSheetRowEntry(entry) {
  entry.amountCell.clearContent();
  entry.descCell.clearContent();
  entry.descCell.setNote(null);
  if (entry.isRecurring) entry.descCell.setBackground(null);
  if (entry.categoryCell) entry.categoryCell.clearContent();
}

/**
 * Changes an existing entry. Amount, description and category update it in
 * place; a different date or type moves it (a type change means a different
 * section of the sheet), keeping its recurring highlight and confirmed state,
 * and never duplicates it. changes: { day, amount, newKind, description,
 * category } - any may be omitted to leave that field as it is.
 */
function editSheetRow(ss, monthName, kind, row, expectedName, changes) {
  var entry = resolveSheetRow(ss, monthName, kind, row, expectedName);
  var newKind = changes.newKind || kind;
  var newDay = changes.day || entry.day;
  var newAmount = changes.amount || entry.amount;
  var newName = changes.description !== undefined ? String(changes.description).trim() : entry.name;
  var oldCategory = entry.categoryCell ? String(entry.categoryCell.getValue() || '').trim() : '';
  var newCategory = changes.category !== undefined ? String(changes.category || '').trim() : oldCategory;

  if (!SECTION_BY_KIND[newKind]) throw new Error('Unknown type: ' + newKind);
  if (!newName) throw new Error('Description is required.');
  if (!(newAmount > 0)) throw new Error('Amount must be greater than zero.');
  if (newDay < 1 || newDay > CONFIG.MAX_DAY) throw new Error('Date must be between 1 and ' + CONFIG.MAX_DAY + '.');

  if (newKind === kind && newDay === entry.day) {
    entry.amountCell.setValue(kind === 'deposit' ? newAmount : -newAmount);
    entry.descCell.setValue(newName);
    if (entry.categoryCell) entry.categoryCell.setValue(newCategory);
    if (kind === 'deposit') refreshTotalPay(entry.sheet);
    SpreadsheetApp.flush();
    return { day: entry.day, row: row, balanceAfter: entry.sheet.getRange(row, entry.layout.totalCol).getValue() };
  }

  // Check the destination before touching anything, so a bad date can't
  // leave the original entry already cleared.
  if (!getDayRows(entry.sheet, entry.layout)[newDay]) {
    throw new Error('Date ' + newDay + ' was not found in ' + monthName + '.');
  }
  clearSheetRowEntry(entry);
  if (kind === 'deposit') refreshTotalPay(entry.sheet);

  return addTransaction(ss, monthName, {
    day: newDay,
    kind: newKind,
    amount: newAmount,
    description: newName,
    category: newCategory || undefined,
    isRecurring: entry.isRecurring,
    confirmed: entry.confirmed,
  });
}

/** Removes an entry's values. The row itself stays, so the Total column and footer keep working. */
function deleteSheetRow(ss, monthName, kind, row, expectedName) {
  var entry = resolveSheetRow(ss, monthName, kind, row, expectedName);
  clearSheetRowEntry(entry);
  if (kind === 'deposit') refreshTotalPay(entry.sheet);
  SpreadsheetApp.flush();
  return { day: entry.day, row: row, balanceAfter: entry.sheet.getRange(row, entry.layout.totalCol).getValue() };
}
