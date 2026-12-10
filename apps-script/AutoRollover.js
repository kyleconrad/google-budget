/**
 * Automatic January rollover.
 *
 * installRolloverTrigger() creates a daily trigger (run it once from the
 * editor). autoRollover() does nothing except in January, and only if the
 * spreadsheet is still on last year - so it is safe to run repeatedly, and if
 * something fails on January 1 it simply tries again the next day.
 *
 * On success it switches the app to the new spreadsheet (when
 * ROLLOVER.AUTO_ACTIVATE is true) and emails you. If verification finds a
 * problem it leaves the copy pending, does NOT switch, and emails you.
 */

var AUTO_ROLLOVER_HANDLER = 'autoRollover';

function installRolloverTrigger() {
  removeRolloverTrigger();
  ScriptApp.newTrigger(AUTO_ROLLOVER_HANDLER).timeBased().everyDays(1).atHour(1).create();
  Logger.log('Installed: ' + AUTO_ROLLOVER_HANDLER + ' runs daily around 1am; it only acts in January.');
}

function removeRolloverTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === AUTO_ROLLOVER_HANDLER) {
      ScriptApp.deleteTrigger(trigger);
    }
  });
}

function notifyOwner(subject, body) {
  var to = Session.getEffectiveUser().getEmail();
  MailApp.sendEmail(to, 'Budget rollover: ' + subject, body);
  Logger.log('Emailed ' + to + ': ' + subject);
}

/** Confirms the email path works before you rely on it on January 1. */
function sendTestRolloverEmail() {
  notifyOwner('test', 'This is a test. If you can read this, rollover emails will reach you.');
}

function autoRollover() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    Logger.log('Another execution holds the lock; skipping this run.');
    return;
  }

  try {
    var tz = Session.getScriptTimeZone();
    var now = new Date();
    if (Number(Utilities.formatDate(now, tz, 'M')) !== 1) return;
    var currentYear = Number(Utilities.formatDate(now, tz, 'yyyy'));

    var props = PropertiesService.getScriptProperties();
    var ss = getSpreadsheet();
    var sheetYear = 2000 + Number(getBlankSheet(ss).getRange(ROLLOVER.YEAR_CELL).getValue());

    if (sheetYear >= currentYear) return; // already rolled over
    if (sheetYear !== currentYear - 1) {
      notifyOwner(
        'needs attention',
        'The spreadsheet is on ' + sheetYear + ' but it is ' + currentYear +
          '. It is more than a year behind, so I did not roll it over automatically. Run previewRollover() and runRollover() by hand.'
      );
      return;
    }
    if (props.getProperty(PROP_KEYS.NEXT_SPREADSHEET_ID)) {
      notifyOwner(
        'needs attention',
        'A rolled-over copy is already waiting (' + props.getProperty(PROP_KEYS.NEXT_SPREADSHEET_ID) +
          '). Review it and run activateRolloverSpreadsheet(), or clearPendingRollover() to discard it.'
      );
      return;
    }

    var result = runRollover();
    var summary =
      'New spreadsheet: ' + result.url + '\n' +
      'December ending balance carried into January: ' + result.plan.decemberEnd + '\n';

    if (result.problems.length) {
      notifyOwner(
        'copy created, NOT activated',
        summary + '\nVerification found problems, so the app is still using last year\'s spreadsheet:\n- ' +
          result.problems.join('\n- ') + '\n\nReview the copy, then run activateRolloverSpreadsheet().'
      );
      return;
    }

    if (!ROLLOVER.AUTO_ACTIVATE) {
      notifyOwner('copy ready', summary + '\nReview it, then run activateRolloverSpreadsheet().');
      return;
    }

    activateRolloverSpreadsheet();
    notifyOwner(
      'done',
      summary + '\nThe app is now using the new spreadsheet. If you edit December in the old file after this, ' +
        'update January\'s "Account as of" in the new one to match.'
    );
  } catch (err) {
    try {
      notifyOwner('FAILED', 'The automatic rollover failed: ' + err.message + '\n\nIt will retry tomorrow. Nothing was switched.');
    } catch (mailErr) {
      Logger.log('Rollover failed and the email also failed: ' + err.message + ' / ' + mailErr.message);
    }
  } finally {
    lock.releaseLock();
  }
}
