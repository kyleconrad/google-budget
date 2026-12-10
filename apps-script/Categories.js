/**
 * Reads the category dropdown list directly from the sheet's own data
 * validation rule, so the frontend always matches whatever categories are
 * actually configured — no hardcoded list to keep in sync.
 */

function getCategories(ss) {
  var sheet = getBlankSheet(ss);
  var layout = getGridLayout(sheet);
  var result = {};

  ['Payments', 'Purchases'].forEach(function (sectionLabel) {
    var section = layout.sections[sectionLabel];
    if (!section || !section.categoryCol) {
      result[sectionLabel] = [];
      return;
    }
    var cell = sheet.getRange(layout.dataStartRow, section.categoryCol);
    var validation = cell.getDataValidation();
    if (!validation) {
      result[sectionLabel] = [];
      return;
    }
    var criteria = validation.getCriteriaValues();
    // getCriteriaValues() for a list returns [valuesArray, showDropdown] for
    // in-cell lists, or [sourceRange, showDropdown] for list-from-range.
    var values = criteria[0];
    if (values && typeof values.getValues === 'function') {
      // List comes from a named range: flatten to a simple string array.
      result[sectionLabel] = values
        .getValues()
        .reduce(function (flat, row) {
          return flat.concat(row);
        }, [])
        .filter(function (v) {
          return v !== '';
        });
    } else {
      result[sectionLabel] = values || [];
    }
  });

  return result;
}
