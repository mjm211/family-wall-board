/*
  Family Wall Board: calendar link.

  This small Google Apps Script reads your Google Calendar and hands the
  next week of events to the wall board as JSON. It runs in your own
  Google account, so the calendar never has to be made public.

  Setup steps are in the README, under "Connect the calendar".
*/

// Which calendars to show, by their names as they appear in Google Calendar,
// for example ['Family', 'Matt']. Leave the list empty to show every
// calendar that is ticked in the left-hand list of Google Calendar.
const CALENDAR_NAMES = [];

// How many days to send, starting today.
const DAYS_AHEAD = 8;

function doGet() {
  const tz = Session.getScriptTimeZone();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + DAYS_AHEAD);

  const calendars = CALENDAR_NAMES.length
    ? CALENDAR_NAMES.flatMap((name) => CalendarApp.getCalendarsByName(name))
    : CalendarApp.getAllCalendars().filter((cal) => cal.isSelected());

  const day = (d) => Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  const events = [];
  calendars.forEach((cal) => {
    cal.getEvents(start, end).forEach((ev) => {
      const allDay = ev.isAllDayEvent();
      events.push({
        id: ev.getId() + '@' + ev.getStartTime().getTime(),
        title: ev.getTitle(),
        calendar: cal.getName(),
        color: cal.getColor(),
        allDay: allDay,
        // All-day events use plain dates (the end date is the day after the
        // last day). Timed events use exact times.
        start: allDay ? day(ev.getAllDayStartDate()) : ev.getStartTime().toISOString(),
        end: allDay ? day(ev.getAllDayEndDate()) : ev.getEndTime().toISOString(),
        location: ev.getLocation() || ''
      });
    });
  });

  const body = { updated: new Date().toISOString(), timeZone: tz, calendars: calendars.map((c) => c.getName()), events: events };
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
