# Family Wall Board

A wall calendar for the family, built to run full screen on an Android tablet. It is a plain web page with no build step, installed on the tablet as a web app.

The calendar comes from Google Calendar through a small script in your own Google account (see below). Meals, groceries and Mom's status are typed into `data.js` for now and are blank until filled in.

## Connect the calendar (once, about five minutes)

The board can't read Google Calendar directly, so a tiny Google Apps Script reads it for you and hands the board the next week of events. Your calendar stays private: only someone with the script's link can read it, and that link is kept on the tablet, never in this public code.

1. On a computer, go to [script.google.com](https://script.google.com) signed in to the Google account that has the family calendar, and click **New project**.
2. Delete what's in the editor and paste in everything from [`calendar-script/Code.gs`](calendar-script/Code.gs).
3. Optional: to show only some calendars, put their names in `CALENDAR_NAMES`, for example `['Family']`. Left empty, it shows every calendar that is ticked in Google Calendar.
4. Click **Deploy → New deployment**. Click the gear next to "Select type" and choose **Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Click **Deploy**.
5. Google asks you to authorize the script. Click through; if it says "Google hasn't verified this app", click **Advanced → Go to (project name)**. It is your own script, reading your own calendar.
6. Copy the **Web app URL**. It looks like `https://script.google.com/macros/s/…/exec`.

To check it, open that link in a browser: you should see your events as text.

If you change the script later, use **Deploy → Manage deployments → Edit → Version: New version** so the link stays the same.

## Set up the tablet

1. On the tablet, open Chrome and go to `https://mjm211.github.io/family-wall-board/?cal=` followed by the Web app URL from step 6. The easiest way is to email or text yourself the whole link. The board saves the calendar link on the tablet. You can also paste it into the setup box the board shows on first open.
2. In Chrome's ⋮ menu, tap **Add to home screen → Install** (or **Install app**).
3. Open **Wall Board** from the home screen. It opens full screen, sideways, with no browser bars.
4. In Android's settings, set the screen timeout to the longest option and, if the tablet has it, turn on "Stay awake while charging" under Developer options. The board also asks Android to keep the screen on while it is showing.

The board checks the calendar every five minutes. If it can't, it keeps showing the last copy and puts a small red note at the top.

## The test bar and setup

Long-press any clock for about a second to show or hide the test bar along the bottom. It has:

- **Screen buttons** to jump straight to a screen: Planner, Morning, Menu, Bedtime, Sleep.
- **By the clock** to let the board pick the screen from the time of day.
- **Pretend it's** to change the time, so you can watch the board switch on its own.
- **Reset taps** to clear the kid buttons, dinner votes and grocery ticks.
- **Notes** for feedback on each screen.
- **Setup** to change the calendar link, go full screen, or check that the calendar is connected.

## Things to tap

- Kid buttons on the Morning and Bedtime screens. Finish both sides for the celebration.
- The Groceries button on the Planner.
- The red Vote chip next to a dinner, when a day has a vote set up in `data.js`.
- At 6 p.m. and later, the screen turns warmer and dimmer.
- The kids' breakfast and lunch box on Today slides away at 8:30 a.m.

## Changing what it shows

Apart from the calendar, everything on screen comes from `data.js`: meals, Mom's status, the kid routines, the times each screen starts, the countdown dates and the photo list. Calendar events with "PARC" in the title are read as Mom's shifts: that day shows "Mom is at work" with the hours, and the day after a night shift shows "Mom is sleeping". Change or turn off the word with `momShiftWord`.

The Menu screen only comes on at dinner time when a dinner is filled in for that day.

To use real photos, put them in the `photos` folder and list their file names under `photos` in `data.js`.

## Not built yet

The voice connector, meals and groceries from a shared list, and sign-in come later. Taps are saved only on the device they were made on.
