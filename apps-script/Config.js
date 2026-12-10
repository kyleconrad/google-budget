/**
 * Shared constants. Keep this file dependency-free since Apps Script
 * concatenates all files into one global scope.
 */

var CONFIG = {
  BLANK_SHEET_NAME: 'BLANK',
  SECTION_LABELS: {
    DATE: 'Date',
    PAYMENTS: 'Payments',
    PURCHASES: 'Purchases',
    DEPOSITS: 'Deposits',
    TOTAL: 'Total',
  },
  TOP_LABELS: {
    MONTH: 'Month',
    TOTAL_PAY: 'Total Pay',
    ACCOUNT_AS_OF: 'Account as of',
  },
  BOTTOM_LABELS: {
    END_OF_MONTH: 'End of Month',
    TOTAL_MONTHLY_ACTIVITY: 'Total Monthly Activity',
  },
  MAX_DAY: 31,
  // How far to search for the small top-left "Month / Total Pay / Account as
  // of" block and the bottom "End of Month" label, in rows/columns.
  LABEL_SEARCH_ROWS: 40,
  LABEL_SEARCH_COLS: 6,
};

// Cell note the app puts on a recurring row's description once you confirm it.
var CONFIRMED_NOTE = 'Confirmed in the budget app';

var PROP_KEYS = {
  SPREADSHEET_ID: 'SPREADSHEET_ID',
  AUTH_TOKEN: 'AUTH_TOKEN',
  NEXT_SPREADSHEET_ID: 'NEXT_SPREADSHEET_ID',
  PREVIOUS_SPREADSHEET_ID: 'PREVIOUS_SPREADSHEET_ID',
  PAYCHECK_ANCHOR: 'PAYCHECK_ANCHOR',
};

var MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

var ROLLOVER = {
  // Cell on BLANK holding the 2-digit year; every month tab's B1 is =BLANK!B1.
  YEAR_CELL: 'B1',
  // Recreate the "=BLANK!<amount cell>" links your month tabs use for fixed
  // recurring bills, instead of pasting plain numbers.
  LINK_RECURRING_TO_BLANK: true,
  // The January 1 trigger switches the app to the new spreadsheet itself when
  // verification passes. If false, it only prepares the copy and emails you.
  AUTO_ACTIVATE: true,
};
