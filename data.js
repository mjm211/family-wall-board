/*
  Family Wall Board: settings and the parts that are not on the calendar yet.

  Calendar events come from the calendar link (see the README). Meals,
  groceries and Mom's status are typed in here, and can also be changed by
  tapping them on the board (that change is kept on the tablet and wins).
*/
window.BOARD_DATA = {
  settings: {
    // When each screen starts (24-hour clock). Change them here.
    times: {
      morningStart: "07:20", // kid morning mode begins
      morningEnd: "08:30",   // back to the planner
      kidFoodAway: "08:30",  // today's breakfast and lunch box slides away
      menuStart: "17:00",    // menu mode begins
      bedtimeStart: "19:00", // kid bedtime mode begins
      bedtimeEnd: "20:00",   // back to the planner
      eveningStart: "18:00", // screen turns warmer and dimmer
      sleepStart: "23:00",   // screen goes dark
      sleepEnd: "06:00"
    },
    photoSeconds: 15,
    // How often to check the calendar for changes, in minutes.
    calendarRefreshMinutes: 5,
    // A calendar event whose title contains this word counts as one of Mom's
    // shifts: the board then shows "Mom is at work" with the shift's hours.
    // Set to "" to turn this off.
    momShiftWord: "PARC",
    // Dinners can be changed on the calendar: an event titled "Dinner: Pasta
    // with pesto" (or any event in a calendar named "Dinner") sets that day's
    // dinner and wins over the weekly plan below. Set to "" to turn this off.
    dinnerWord: "Dinner",
    // When a kid finishes their list, the Alexas play that kid's song (see
    // "Songs on the Alexas" in the README). List the screens it happens on:
    // ["morning", "bedtime"], ["morning"], or [] to turn it off.
    songAt: ["morning", "bedtime"]
  },

  kids: [
    { id: "briggs", name: "Briggs", character: "dragon", song: "briggs-song-z4asm", color: "#2b7de9", soft: "#e3efff", dark: "#174a94" },
    { id: "lark",   name: "Lark",   character: "unicorn", song: "lark-song-9e8m4", color: "#e8458f", soft: "#ffe6f1", dark: "#a3245e" }
  ],

  routines: {
    morning: [
      { id: "potty",     pic: "🚽", word: "Potty" },
      { id: "teeth",     pic: "🪥", word: "Teeth" },
      { id: "dressed",   pic: "👕", word: "Dressed" },
      { id: "breakfast", pic: "🥣", word: "Breakfast" },
      { id: "shoes",     pic: "👟", word: "Shoes" }
    ],
    bedtime: [
      { id: "pjs",        pic: "👚", word: "PJs" },
      { id: "toothbrush", pic: "🪥", word: "Toothbrush" },
      { id: "floss",      pic: "🦷", word: "Floss" }
    ]
  },

  // Meals and Mom's status, one entry per weekday, Sunday first. A "Dinner:"
  // event on the calendar wins over the dinner here (see dinnerWord above).
  // Leave a field out (or empty) and the board leaves that spot blank.
  //   breakfast: "Oatmeal", lunch: "PB&J",
  //   dinner: { dish: "Tofu tacos", note: "", recipe: "https://..." },
  //   dinner: { vote: [{ name: "Pasta", pic: "🍝" }, { name: "Rice + tofu", pic: "🍚" }] },
  //   mom: { status: "work", shift: "7a-5p" }   (status: "home", "work" or "sleep")
  //   star: "Library book"
  // Calendar events come from the calendar link, not from here.
  week: [
    { dinner: { dish: "Chinese" } },                         // Sunday
    { dinner: { dish: "Nuggy / Salads" } },                  // Monday
    { dinner: { dish: "TVP Tacos" } },                       // Tuesday
    { dinner: { dish: "🌶 Thai Night" } },                   // Wednesday
    { dinner: { dish: "MYO Pizza" } },                       // Thursday
    { dinner: { dish: "Mushroom Barley Soup" } },            // Friday
    { dinner: { dish: "Matt's famous chili; salad" } }        // Saturday
  ],

  // One-off changes for a single date. They win over the weekly plan above
  // for that day only, then the week goes back to normal. Same fields as above.
  dates: {
    "2026-12-18": { dinner: { dish: "Pasta with pesto" } }  // instead of the soup
  },

  groceries: [],

  // The board counts down to the next one, then moves on. Add birthdays here.
  // song: a Voice Monkey trigger ID. Tapping that countdown plays it on the Alexas
  // (Christmas = the "Miracle on 2nd Street" playlist). The real ID is set in Setup.
  countdowns: [
    { name: "Thanksgiving", pic: "🦃", date: "2026-11-26" },
    { id: "christmas", name: "Christmas", pic: "🎄", date: "2026-12-25", song: "christmas-playlist" },
    { name: "New Year's Day", pic: "🎉", date: "2027-01-01" },
    { name: "Valentine's Day", pic: "💌", date: "2027-02-14" },
    { name: "Easter", pic: "🐣", date: "2027-03-28" }
  ],

  // Drop real photos in the photos folder and list them here.
  // Wide (landscape) photos fit the frame best.
  photos: ["photos/family-1.jpg"]
};
