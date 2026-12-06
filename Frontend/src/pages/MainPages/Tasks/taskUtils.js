export function validSmartDate(year, month, day) {
  var date = new Date(year, month, day);
  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
    ? date
    : null;
}
function dateWithoutPastYear(month, day, suppliedYear) {
  var now = new Date();
  var year = suppliedYear || now.getFullYear();
  var date = validSmartDate(year, month, day);
  if (!suppliedYear && date && date < new Date(now.getFullYear(), now.getMonth(), now.getDate()))
    date = validSmartDate(year + 1, month, day);
  return date;
}
export function smartDueDate(value) {
  var text = value.toLocaleLowerCase();
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  if (/\btomorrow\b/i.test(text)) {
    var tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow;
  }
  if (/\btoday\b/i.test(text)) return today;
  var weekdayMatch = text.match(
    /\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i
  );
  if (weekdayMatch) {
    var weekday = [
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
    ].indexOf(weekdayMatch[1].toLocaleLowerCase());
    var nextDay = new Date(today);
    var distance = (7 + weekday - today.getDay()) % 7 || 7;
    nextDay.setDate(today.getDate() + distance);
    return nextDay;
  }
  var isoMatch = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch)
    return validSmartDate(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  var numericMatch = text.match(/\b(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?\b/);
  if (numericMatch) {
    var numericYear = numericMatch[3] ? Number(numericMatch[3]) : 0;
    if (numericYear > 0 && numericYear < 100) numericYear += 2000;
    return dateWithoutPastYear(Number(numericMatch[2]) - 1, Number(numericMatch[1]), numericYear);
  }
  var months = {
    jan: 0,
    january: 0,
    feb: 1,
    february: 1,
    mar: 2,
    march: 2,
    apr: 3,
    april: 3,
    may: 4,
    jun: 5,
    june: 5,
    jul: 6,
    july: 6,
    aug: 7,
    august: 7,
    sep: 8,
    september: 8,
    oct: 9,
    october: 9,
    nov: 10,
    november: 10,
    dec: 11,
    december: 11,
  };
  var monthNames = Object.keys(months).join('|');
  var dayFirst = text.match(
    new RegExp('\\b(\\d{1,2})\\s+(' + monthNames + ')(?:\\s+(\\d{2,4}))?\\b', 'i')
  );
  var monthFirst = text.match(
    new RegExp('\\b(' + monthNames + ')\\s+(\\d{1,2})(?:,?\\s+(\\d{2,4}))?\\b', 'i')
  );
  var textDay, textMonth, textYear;
  if (dayFirst) {
    textDay = Number(dayFirst[1]);
    textMonth = months[dayFirst[2].toLocaleLowerCase()];
    textYear = dayFirst[3] ? Number(dayFirst[3]) : 0;
  } else if (monthFirst) {
    textDay = Number(monthFirst[2]);
    textMonth = months[monthFirst[1].toLocaleLowerCase()];
    textYear = monthFirst[3] ? Number(monthFirst[3]) : 0;
  } else return null;
  if (textYear > 0 && textYear < 100) textYear += 2000;
  return dateWithoutPastYear(textMonth, textDay, textYear);
}
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function offsetDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDate(date);
}
export function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}
export function dateLabel(value) {
  return value
    ? new Date(value + 'T00:00:00').toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'No due date';
}
export function duration(minutes) {
  return (
    [
      Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}h` : '',
      minutes % 60 ? `${minutes % 60}m` : '',
    ]
      .filter(Boolean)
      .join(' ') || 'No estimate'
  );
}
export function taskState(task) {
  return (
    { completed: 'done', waiting_approval: 'waiting', not_done: 'notdone', closed: 'closed' }[
      task.status
    ] || (task.isOverdue ? 'overdue' : 'pending')
  );
}
export function statusLabel(task) {
  return (
    {
      completed: 'Completed',
      waiting_approval: 'Pending approval',
      not_done: 'Not done',
      closed: 'Closed',
    }[task.status] || 'Pending'
  );
}
export function givenAge(task) {
  const days = Math.round(
    (new Date(localDate() + 'T00:00:00') - new Date(task.taskDate + 'T00:00:00')) / 86400000
  );
  return days === 0
    ? 'Given today'
    : days === 1
      ? 'Given yesterday'
      : days < 0
        ? `Given ${dateLabel(task.taskDate)}`
        : `Given ${days} days ago`;
}
