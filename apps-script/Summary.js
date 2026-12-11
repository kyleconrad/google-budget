/**
 * Builds the full JSON summary for a month tab: the top balance block plus
 * every transaction row, each annotated with its real running balance read
 * straight from the sheet's own Total column (never recomputed locally).
 * Reads each row's actual Date value rather than assuming row N = day N,
 * since a day can have more than one row when it holds multiple
 * transactions in the same section.
 */

function buildMonthSummary(ss, monthName, asOfDay) {
  var sheet = getMonthSheet(ss, monthName);
  var layout = getGridLayout(sheet);
  var summaryBlock = getSummaryBlockLayout(sheet);

  var monthLabel = sheet
    .getRange(summaryBlock.monthLabelRow, summaryBlock.monthValueCol)
    .getValue();
  var totalPay = sheet.getRange(summaryBlock.totalPayRow, summaryBlock.totalPayValueCol).getValue();
  var startingBalance = sheet
    .getRange(summaryBlock.accountAsOfValueRow, summaryBlock.accountAsOfValueCol)
    .getValue();
  var endOfMonthBalance = findEndOfMonthBalance(sheet);

  var numRows = layout.dataEndRow - layout.dataStartRow + 1;
  var rowDays = getRowDays(sheet, layout);
  var totals = sheet.getRange(layout.dataStartRow, layout.totalCol, numRows, 1).getValues();

  var transactions = [];
  Object.keys(layout.sections).forEach(function (sectionLabel) {
    var section = layout.sections[sectionLabel];
    var kind = KIND_BY_SECTION[sectionLabel];
    var amounts = sheet.getRange(layout.dataStartRow, section.amountCol, numRows, 1).getValues();
    var descriptions = sheet
      .getRange(layout.dataStartRow, section.descriptionCol, numRows, 1)
      .getValues();
    var backgrounds = sheet
      .getRange(layout.dataStartRow, section.descriptionCol, numRows, 1)
      .getBackgrounds();
    var notes = sheet
      .getRange(layout.dataStartRow, section.descriptionCol, numRows, 1)
      .getNotes();
    var categories = section.categoryCol
      ? sheet.getRange(layout.dataStartRow, section.categoryCol, numRows, 1).getValues()
      : null;

    for (var i = 0; i < numRows; i++) {
      var description = String(descriptions[i][0] || '').trim();
      var amount = amounts[i][0];
      if (!description || !amount) continue;
      var day = rowDays[i];
      transactions.push({
        id: kind + '-' + day + '-' + i,
        row: layout.dataStartRow + i,
        day: day,
        kind: kind,
        amount: Math.abs(amount),
        description: description,
        category: categories ? String(categories[i][0] || '').trim() || undefined : undefined,
        isRecurring: isRecurringBackground(backgrounds[i][0]),
        confirmed: notes[i][0] === CONFIRMED_NOTE,
        balanceAfter: totals[i][0],
      });
    }
  });

  transactions.sort(function (a, b) {
    return a.day - b.day;
  });

  var currentBalance = endOfMonthBalance;
  if (asOfDay) {
    for (var r = 0; r < numRows; r++) {
      if (rowDays[r] !== null && rowDays[r] <= asOfDay) {
        currentBalance = totals[r][0];
      }
    }
  }

  return {
    month: monthLabel,
    totalPay: totalPay,
    startingBalance: startingBalance,
    endOfMonthBalance: endOfMonthBalance,
    currentBalance: currentBalance,
    transactions: transactions,
  };
}
