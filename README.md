# Family Wall Board

A wall calendar for the family, built to run full screen on an Android tablet. It is a plain web page with no build step, installed on the tablet as a web app.

The calendar comes from the family's iPhone (iCloud) calendar, through a small Google Apps Script that acts as a go-between (see below). Dinners can also be set on the calendar (see "Changing a dinner"). Meals, groceries and Mom's status are typed into `data.js` for now and are blank until filled in.

## Connect the calendar (once, about five minutes)

A web page isn't allowed to read an iCloud calendar link directly, so a tiny Google Apps Script fetches it for the board and hands over the next week of events. Nothing moves into Google Calendar: Google only runs the script. The script's own link is kept on the tablet, never in this public code.

1. **Get the iCloud link.** On the iPhone, open Calendar, tap **Calendars**, tap the ⓘ next to the family calendar, make sure **Public Calendar** is on, tap **Share Link**, then **Copy**. Send it to yourself so you can paste it on a computer. It starts with `webcal://`.
2. **Make the script.** On a computer, go to [script.google.com](https://script.google.com), signed in to any Google account, and click **New project**.
3. Delete what's in the editor and paste in everything from [`calendar-script/Code.gs`](calendar-script/Code.gs).
4. Paste the iCloud link between the brackets near the top, in quotes: `const ICLOUD_LINKS = ['webcal://p…-caldav.icloud.com/published/2/…'];` For more than one calendar, separate the links with commas.
5. Click **Deploy → New deployment**. Click the gear next to "Select type" and choose **Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Click **Deploy**.
6. Google asks you to authorize the script. Click through. If it says "Google hasn't verified this app", click **Advanced → Go to (project name)**. It is your own script.
7. Copy the **Web app URL**. It looks like `https://script.google.com/macros/s/…/exec`. This is the link the board uses.

To check it, open the Web app URL in a browser. You should see your events as text. If something is wrong with the iCloud link, it shows up under `problems`.

If you change the script later, use **Deploy → Manage deployments → Edit → Version: New version** so the link stays the same.

The script handles repeating events, including ones that skip a date or had a single date moved. To include a Google calendar as well, put its name in `GOOGLE_CALENDAR_NAMES`.

## The private address

The board runs on Cloudflare (free plan) behind a lock, so only approved devices can open it. `worker/` holds the lock, and `wrangler.jsonc` its settings. Every push to `main` goes live by itself.

- **Approve a device:** on a device that can manage others, open `/devices`, type a name and tap **Get a setup code**. Open the board's address on the new device and type the code. It works once, for 15 minutes.
- **Cancel a device:** tap **Remove** next to it on `/devices`. It is locked out on its next request.
- **The owner key** approves a device that can manage others. It is the `OWNER_KEY` secret in the Worker's settings in Cloudflare, at least 20 characters. Changing it does not cancel devices already approved.
- An approved device stays approved as long as it opens the board at least once every 400 days.

A device without approval can still fetch the app icon and the name "Family Wall Board", which Android needs to install the board. It gets nothing else.

To run it on a computer: `npm install`, put `OWNER_KEY=` and a long test key in `.dev.vars`, then `npm run dev`. `npm test` checks the lock.

### Moving from the old address

What is saved on the tablet belongs to the address it was saved at. Put the new address in `newAddress` in `data.js`, and Setup on the old board shows **Move to the new address**, which takes everything across.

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
- **Setup** to change the calendar link or the Alexa song key, play a kid's song to test it, go full screen, or check that the calendar is connected.

## Things to tap

- Kid buttons on the Morning and Bedtime screens. Finish both sides for the celebration.
- **Any dinner** (in "Dinner this week", "Dinner tonight" or the Menu screen) to type in something else. It changes that day only, or tick "Every Saturday from now on" to change the usual dinner. Open it again to undo.
- **＋ next to Today's plan, or any day card**, to add something to that day. Leave the time blank for all day. Tap it later to change or delete it.
- **An event from the iPhone calendar** to hide it on the board (say it was cancelled). The board can't change the iPhone calendar itself. Setup has "Show them again".
- The Groceries button on the Planner. Type in the box to add, tap to tick off, ✕ to remove, and "Clear ticked items" after the shop.
- **Recipe Portal**, under Groceries on the Planner (and on the Menu screen). Scroll the Rolodex and tap a card: ingredients on the left, steps on the right. The Servings buttons (½, 1, 2, 3) scale the ingredient amounts; the board remembers the last choice for each recipe. Recipes are typed into `recipes` in `data.js`, with amounts for one batch.
- The red Vote chip next to a dinner, when a day has a vote set up in `data.js`.
- At 6 p.m. and later, the screen turns warmer and dimmer.
- The kids' breakfast and lunch box on Today slides away at 8:30 a.m.

## Songs on the Alexas

When a kid ticks the last button on their Morning or Bedtime list, the Alexas play that kid's song from Spotify, such as "Renegade" for Briggs. It plays every time a list becomes complete, so if a button gets un-ticked by accident, ticking it again plays the song again.

A web page can't talk to an Alexa directly, so the board uses [Voice Monkey](https://voicemonkey.io), an Alexa skill with a free plan that lets a link start an Alexa routine. The routine does the playing, so it can use any speaker or speaker group, and any song or playlist Alexa can play from Spotify.

Once, about ten minutes:

1. In the **Alexa app**, make sure Spotify is linked: **More → Settings → Music & Podcasts**.
2. In the Alexa app, search Skills for **Voice Monkey**, enable it and link your Amazon account.
3. Go to [voicemonkey.io](https://voicemonkey.io), sign in with the same Amazon account, and add a **Routine Trigger** device for each kid (for example "Briggs Song" and "Lark Song"). Voice Monkey gives each one an ID like `briggs-song-z4asm`. Copy those IDs and your **API token** from the dashboard.
4. Back in the Alexa app, if the two new devices haven't shown up, ask Alexa to "discover devices". Then make a routine for each kid: **More → Routines → +**. For **When this happens**, choose **Smart Home** and the kid's device. For **Add action**, choose **Music & Podcasts**, type the song (for example "Renegade"), pick **Spotify**, and under **From** pick a speaker or the "Everywhere" group.
5. On the tablet, open **Setup**, paste the token into **Alexa song key**, check each kid's **trigger ID**, and tap **▶ Play** to try it. The IDs start out as the ones in `song` in `data.js`. You can also add `&song=` and the token to the tablet link, next to `?cal=`.

To turn it off on Bedtime (or both lists), change `songAt` in `data.js`. To change a song, edit the routine in the Alexa app: nothing on the board changes.

## Changing a dinner

Dinners can be changed on the family calendar, with no code change. Add an all-day event to the family calendar titled **Dinner:** followed by the dish, for example `Dinner: Pasta with pesto`. Within five minutes the board shows it for that day, instead of the dinner in `data.js`, and leaves it off the day's event list. The next day goes back to the weekly plan.

- "Dinner - Tacos", "Dinner is tacos" and "Dinner tacos" work too, so a voice assistant can add them. A timed event counts on the day it starts.
- To move the whole weekly menu onto the calendar, make a repeating event for each night, such as `Dinner: Mushroom Barley Soup` every Friday. To change one night, either edit that one event ("This Event Only") or add a new `Dinner:` event on that day: a one-off event beats a repeating one. (That last rule needs the calendar script from this version: paste it in again and deploy a new version. Until then, two dinners on one day show as "A or B".)
- Or keep dinners in their own calendar named **Dinner**: every event in it counts as a dinner, with no "Dinner:" needed. The simplest is a Google calendar named Dinner in the same Google account as the script: put `'Dinner'` in `GOOGLE_CALENDAR_NAMES` and deploy a new version. Claude's Google Calendar connector can then change dinners from any chat, and the calendar can be shared with the family and shown in iPhone Calendar. An iPhone calendar named Dinner works too: make it public and add its link to `ICLOUD_LINKS`.
- A calendar dinner beats `data.js` and a tapped "Every Saturday" change. A one-night change tapped on the board beats the calendar for that day.
- Change or turn off the word with `dinnerWord` in `data.js`.

## Changing what it shows

Apart from the calendar, everything on screen comes from `data.js`: meals, Mom's status, the kid routines, the times each screen starts, the countdown dates and the photo list. Calendar events with "PARC" in the title are read as Mom's shifts: that day shows "Mom is at work" with the hours, and the day after a night shift shows "Mom is sleeping". Change or turn off the word with `momShiftWord`.

The Menu screen only comes on at dinner time when a dinner is filled in for that day.

To use real photos, put them in the `photos` folder and list their file names under `photos` in `data.js`.

## Not built yet

The voice connector, meals and groceries from a shared list, and sign-in come later. Taps and anything typed on the board are saved only on the device they were made on: a change typed on the tablet beats `data.js` for that day, and days that have passed are cleared away on their own.
