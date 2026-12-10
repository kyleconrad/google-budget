/**
 * Recurring items are not stored separately — they're literally the rows
 * already filled in on the BLANK template tab, flagged by the same manual
 * green highlight you use today. We detect them by background color rather
 * than any extra metadata, and derive a stable id from their position so the
 * frontend can reference the same item across requests.
 */

var KIND_BY_SECTION = {
  Payments: 'payment',
  Purchases: 'purchase',
  Deposits: 'deposit',
};

function recurringItemId(kind, day, description) {
  var slug = String(description)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return kind + '-' + day + '-' + slug;
}

function getRecurringItems(ss) {
  var sheet = getBlankSheet(ss);
  var layout = getGridLayout(sheet);
  var items = [];

  Object.keys(layout.sections).forEach(function (sectionLabel) {
    var section = layout.sections[sectionLabel];
    var kind = KIND_BY_SECTION[sectionLabel];
    var numRows = layout.dataEndRow - layout.dataStartRow + 1;

    var amounts = sheet
      .getRange(layout.dataStartRow, section.amountCol, numRows, 1)
      .getValues();
    var descriptions = sheet
      .getRange(layout.dataStartRow, section.descriptionCol, numRows, 1)
      .getValues();
    var backgrounds = sheet
      .getRange(layout.dataStartRow, section.descriptionCol, numRows, 1)
      .getBackgrounds();
    var categories = section.categoryCol
      ? sheet.getRange(layout.dataStartRow, section.categoryCol, numRows, 1).getValues()
      : null;

    for (var i = 0; i < numRows; i++) {
      var description = String(descriptions[i][0] || '').trim();
      var amount = amounts[i][0];
      if (!description || !amount || !isRecurringBackground(backgrounds[i][0])) {
        continue;
      }
      var day = layout.dataStartRow + i - layout.dataStartRow + 1;
      items.push({
        id: recurringItemId(kind, day, description),
        name: description,
        amount: Math.abs(amount),
        kind: kind,
        category: categories ? String(categories[i][0] || '').trim() || undefined : undefined,
        dayOfMonth: day,
      });
    }
  });

  return items.sort(function (a, b) {
    return a.dayOfMonth - b.dayOfMonth;
  });
}

/** Samples the recurring-row background color for a section, to reuse exactly when posting new recurring rows. */
function getRecurringColor(ss, sectionLabel) {
  var sheet = getBlankSheet(ss);
  var layout = getGridLayout(sheet);
  var section = layout.sections[sectionLabel];
  var numRows = layout.dataEndRow - layout.dataStartRow + 1;
  var backgrounds = sheet
    .getRange(layout.dataStartRow, section.descriptionCol, numRows, 1)
    .getBackgrounds();
  for (var i = 0; i < backgrounds.length; i++) {
    if (isRecurringBackground(backgrounds[i][0])) {
      return backgrounds[i][0];
    }
  }
  return '#99ffaf'; // Observed fallback matching this sheet's existing recurring highlight.
}
