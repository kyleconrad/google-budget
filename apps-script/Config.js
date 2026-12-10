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

var PROP_KEYS = {
  SPREADSHEET_ID: 'SPREADSHEET_ID',
  AUTH_TOKEN: 'AUTH_TOKEN',
};
