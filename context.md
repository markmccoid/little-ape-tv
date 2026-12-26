# Lineups: design decisions

The main screen is now a set of user-defined shelves called **Lineups**. This file records what was decided and why. It is a first design to iterate on; see [Open questions](#open-questions).

Status: built on the `feature/lineups` branch. Terms are defined in [GLOSSARY.md](GLOSSARY.md).

## Name

**Lineup**, from a TV channel's programming lineup. The day and time rule is a Lineup's **Prime Time**.

| Rejected | Why |
| --- | --- |
| Bookshelf, Shelf | Belongs to books |
| Channel | Easily confused with a Watch Provider |
| Queue, Watchlist | Suggests "to watch"; a Lineup can hold anything |

## What the user sees

### Tabs

The app uses the system tab bar (`NativeTabs`), which gives Liquid Glass on iOS 26 and shrinks while scrolling.

| Tab | Purpose |
| --- | --- |
| **Lineups** (home) | The shelves |
| **Library** | Every Saved Show, with the existing filters, sort and name search |
| **Add Show** | The existing TMDB search |

The centre quick-filter button is gone, because a system tab bar can't hold a button that opens a menu. Pinned Saved Filters are now in a header menu on Lineups and on Library.

### Home

- One horizontal row per Lineup. The first row has larger posters.
- A row shows at most **15** shows (`HOME_LINEUP_LIMIT` in `src/data/query.lineups.ts`). If there are more, it ends in a "+N See All" card.
- Tapping the name and chevron opens the whole Lineup.
- Long-pressing a poster offers Episodes, Lineups… and Remove from this Lineup.
- A Lineup in Prime Time says when it ends, so the changed order explains itself.

### A whole Lineup

- Two-column grid. Hold a poster and drag to reorder (`react-native-sortables`).
- Because a long press means drag, there is no long-press menu here. A header button turns on remove badges instead.
- Remove only takes the show out of the Lineup. It never deletes it from the library.

### Seeing all shows and filling Lineups

The Library tab is the answer to "where are all my shows?" Four ways to assign them:

1. **Not in a Lineup**: a Library filter, also available in Saved Filters. Home links to it with a count ("6 shows aren't in a Lineup").
2. **Add Shows** in a Lineup: search by title, narrow to unassigned shows or to one or more tags, then tick many. These all combine. With several tags a show must have every one, as in the Library's tag filter. The tag button shows how many are on, and is a SwiftUI menu because a header menu closes each time its badge changes. "Add All" appears only on a narrowed list, so one tap can't add the whole library.
3. **Lineups…** on a poster's long-press menu: switches for every Lineup.
4. **The Lineups button on TV Detail**, for Saved Shows.

### Leaving Lineups to browse

The filter button on Home opens a menu: All Shows, Not in a Lineup, By Tag, and pinned Saved Filters. Each opens the Library already filtered, replacing its previous filter. The sort is kept, except that a Saved Filter brings its own.

### Settings

Settings > Home Screen > Lineups: drag to set the default order, switch a Lineup on or off for Home, add, edit, delete. The editor holds the name, Show on Home, shows, and Prime Times.

## Prime Time rules

- A Lineup can have any number of Prime Times. Each has days, a start and an end.
- During Prime Time a Lineup moves to the top. If several are in Prime Time, they keep their default order among themselves.
- Times are the device's local time. The end is exclusive: 11 AM – 1 PM stops at 1:00.
- An end at or before the start runs past midnight and belongs to the day it started on. Friday 10 PM – 1 AM covers early Saturday.
- Equal start and end means 24 hours.
- The order is worked out again at the next start or end, when the app returns to the foreground, and when Home regains focus.
- A hidden Lineup stays hidden during its Prime Time.

## Database

SQLite, following [ADR 0001](docs/adr/0001-sqlite-react-query-for-show-data.md). Migration: `drizzle/0002_lineups.sql`. It only adds tables; existing data is untouched.

```
lineups                      lineup_shows                     lineup_slots
  id            PK             lineup_id  PK, FK lineups        id            PK
  name                         show_id    PK, FK shows          lineup_id     FK lineups
  position      1-based        position   1-based               days          bitmask, bit 0 = Sunday
  show_on_home  boolean                                         start_minute  from midnight
                                                                end_minute    exclusive
```

- A show can be in many Lineups, once in each, with its own position in each.
- Deleting a Lineup deletes its memberships and Prime Times. Deleting a Saved Show removes it from every Lineup.
- New shows and new Lineups go at the end.
- Days are a bitmask so a rule like Mon–Fri is one row.
- The 15-show limit is applied when reading. It is a constant, not a column or a setting.

### Backups

Lineups are a new section in export and import. The file version stays 3, and older files still import. Importing shows without Lineups keeps memberships for shows that still exist.

## Code map

| Area | Where |
| --- | --- |
| Time rules, no database | `src/db/lineupSlots.ts` |
| Reads and writes | `src/db/lineups.ts` |
| Hooks and actions | `src/data/query.lineups.ts`, `src/data/actions.lineups.ts` |
| Home, grid, picker, per-show sheet | `src/components/lineups/` |
| Settings list and editor | `src/components/settings/lineups/` |
| Opening the Library with a filter | `src/utils/openLibrary.ts` |

- Putting a show in or out of a Lineup is optimistic (`changeMembership` in `src/data/actions.lineups.ts`): the switch, tick and TV Detail button change first, then SQLite is written, then only the queries that depend on membership are re-read. If the write fails, that re-read undoes the change on screen.
- The editor, picker and per-show sheet are routes in `(authed)`, not in a tab, so Home, TV Detail and Settings can all open them.
- **Expo SwiftUI (`@expo/ui`)** is used for the editor and the per-show sheet, where a native form fits. Poster rows, the grids and the settings list stay in React Native, because they need images, zoom transitions and drag to reorder. `@expo/ui` is a native module, so the app must be rebuilt.

## Changed behaviour

- **Library long press** opens a menu (Episodes, Lineups…). It used to open the episodes directly. The minutes pill still does that in one tap.
- The app opens on Lineups instead of the show list.

## Known limits

- `react-native-sortables` mounts every card, so a Lineup with hundreds of shows will open slowly.
- expo-router's zoom link hides its content from VoiceOver. Lineup posters work around it (`ShowLinkAccessibility.tsx`); Library posters still have the problem.

## Open questions

1. Should a Lineup be able to appear on Home **only** during its Prime Time?
2. Should new shows go to the front of a Lineup instead of the end?
3. Smart Lineups that fill themselves from a tag or Saved Filter?
4. Should saving a new show offer to put it in a Lineup right away?
5. Should each Lineup set its own Home limit or poster size?
6. Should the app start with a few ready-made Lineups, such as one per tag?
