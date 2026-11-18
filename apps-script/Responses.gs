// The answer every action gives: ok, data, errors and meta, and how issues are built and weighed.

function jsonResponse(ok, data, errors, meta) {
  const safeErrors = Array.isArray(errors) ? errors : [];
  const safeMeta = meta || {};
  const output = {
    ok: ok,
    data: data,
    errors: safeErrors,
    meta: Object.assign({}, safeMeta, {
      timestamp: new Date().toISOString(),
      hasWarnings: hasWarnings(safeErrors),
    }),
  };

  return ContentService
    .createTextOutput(JSON.stringify(output))
    .setMimeType(ContentService.MimeType.JSON);
}

function createIssue(options) {
  const issue = {
    severity: options.severity || 'error',
    code: options.code,
    message: options.message,
  };

  if (options.tab) issue.tab = options.tab;
  if (options.row) issue.row = options.row;
  if (options.id) issue.id = options.id;
  if (options.field) issue.field = options.field;

  return issue;
}

function hasBlockingErrors(errors) {
  return (errors || []).some(function (error) {
    return error.severity === 'error';
  });
}

// A badly written optional cell does not hide its row: the default is used and the problem becomes a warning.
function pushSoftIssues(target, issues) {
  issues.forEach(function (issue) {
    target.push(Object.assign({}, issue, {
      severity: 'warning',
      message: issue.message + ' Se usó el valor por defecto.',
    }));
  });
}

// What stops a save: a broken sheet, or an error in the rows the save touches. Problems elsewhere do not.
function blockingErrorsFor(errors, ids) {
  return (errors || []).filter(function (issue) {
    if (issue.severity !== 'error') return false;
    if (SHEET_LEVEL_ISSUE_CODES.indexOf(issue.code) !== -1) return true;
    const issueId = parseString(issue.id);
    return Boolean(issueId) && ids.some(function (id) {
      return Boolean(id) && (issueId === id || issueId.indexOf(id + ':') === 0);
    });
  });
}

function hasWarnings(errors) {
  return (errors || []).some(function (error) {
    return error.severity === 'warning';
  });
}
