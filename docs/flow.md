# Daily Flow

Behavioral contract. UI is out of scope; every component comes from shadcn/ui.

## Day page

Today has three regions:

| Region        | Contains                                 | Writable                    |
| ------------- | ---------------------------------------- | --------------------------- |
| Untimed strip | all-day Events, Todos, Habit Occurrences | Todos and Ticks, today only |
| Hour grid     | timed Events, clipped to the Day         | Events, today only          |
| Tomorrow      | tomorrow's Events                        | Events                      |

- Busy hours come only from timed Events. Todos and Habits never occupy an hour.
- A Past Day shows the strip and grid read-only, without Tomorrow.
- Tomorrow shows Events only, never Todos or Habits.

```mermaid
flowchart TD
  subgraph Today["Today (local date)"]
    Strip["Untimed strip<br/>all-day events · todos · habits"]
    Grid["Hour grid<br/>timed events, clipped"]
    Tomorrow["Tomorrow<br/>events only, editable"]
  end
  Midnight{{"Local midnight"}} --> Close["Close the Day"]
  Close --> Miss["Unfinished todos and habit occurrences become Missed"]
  Miss --> Next["Tomorrow becomes Today; new Tomorrow loads"]
```

## Time

- A Day is a local calendar date, midnight to midnight in the Planner Timezone.
- The client sends the Planner Timezone with each request; the server derives Today from it.
- Timed Events are instants, rendered in the Planner Timezone.
- All-day Events are date spans.
- Changing the Planner Timezone can move a timed Event to another Day; Todos and Habit Ticks stay on their date.
- Day rollover is automatic at local midnight.

## Todo

- Bound to one Day; created only for Today.
- Fields: title (required), note (optional).
- Complete, uncomplete, edit, and delete only while the Day is Today.
- An unfinished Todo becomes Missed at midnight, derived from `day < today` and no completion.
- Past Todos are read-only.
- No priority, tags, projects, or recurrence.

## Pomodoro

- A 25-minute focus interval attached to one Todo in Today; one timer is active at a time.
- Start, pause, resume, reset, and cancel are available; finishing focus plays a short chime and offers a manual 5-minute break.
- Finishing focus offers to mark the Todo done; the timer stops when its Todo is completed or deleted.
- Timer state is device-local and is not stored on the server.

## Habit

- Fields: name; effective-dated versions of a weekday set and an archived flag.
- The creation version is effective from the creation Day; the Habit occurs today if today is in its set.
- A schedule edit creates or updates a version effective tomorrow; today keeps the old set.
- Archive and restore also take effect tomorrow.
- A Habit occurs only on scheduled Days while active.
- One Tick per Occurrence; a Tick can be undone only on Today.
- A Habit Occurrence is Missed when it was scheduled and active, its Day has ended, and it has no Tick.
- Streak counts consecutive ticked scheduled Occurrences ending at the latest ended one; an unticked Today is neutral.
- An archive gap ends the Streak; a restored Habit starts a new one.
- Past Days show Ticks and Misses; each Habit shows its current streak. An archived Habit shows its final streak.
- Hard delete is immediate, requires confirmation, and removes the Habit and all its Ticks; Past Days change.
- No pause.
- A management list shows active and archived Habits; an archived Habit can be restored.

## Event

- App-owned after import.
- Fields: title, start and end (timed) or start and end dates (all-day), location, notes.
- Per-Occurrence edit and delete; new Events can be created. No series edits.
- Create on Today (today's date) or from Tomorrow (date prefilled tomorrow).
- In-app creation starts an Event on Today or Tomorrow; an edit cannot move its start into a Past Day.
- Events that ended before Today are read-only.
- A multi-day Event is one row, clipped on every Day it touches; all-day spans sit in the strip, timed parts in the grid.
- Display uses the Planner Timezone.
- No calendars, colors, reminders, or live sync.

## Import

- Manual .ics file, merged into existing Events.
- For each VEVENT:
  - Identity is the stable app key from a prior export when present; otherwise UID plus RECURRENCE-ID.
  - If the identity exists, including a soft-deleted Event, skip it.
  - A non-recurring Event is stored as one row.
  - A recurring master is expanded from 12 months back to 12 months ahead, bounded by DTSTART, UNTIL, and COUNT; each Occurrence becomes one row.
  - A RECURRENCE-ID override replaces the generated Occurrence with its own times.
  - Explicitly dated Events outside the window are stored as-is.
- Past explicit Events are kept.
- Re-import never updates or resurrects an Event; import only adds.
- VEVENTs without a UID are skipped and counted; unsupported components are ignored.
- TZID is respected; floating times use the import-time Planner Timezone; UTC is converted.
- Common RRULEs are expanded; unsupported rules are skipped and counted.
- The import reports how many Events were added, skipped, and failed; structurally unreadable VEVENTs count as failed.

## Export

- Writes every non-deleted Event as a flat .ics.
- All-day and timed fields, location, and notes are preserved.
- Each row carries a stable identity, so re-importing the export into this app is a no-op.
- A materialized series exports as separate Events; the original RRULE is not reconstructed.
- Todos and Habits are not part of .ics.

## Derived rules

- `today` is the local date in the Planner Timezone.
- Todo is Missed when `day < today` and `completed_at` is null.
- Habit version on a date is the latest version with `effective_from <= date`.
- Habit Occurrence exists when the version is not archived and the date's weekday is in its set.
- Habit Occurrence is Missed when it exists, `date < today`, and no Tick exists.
- Streak walks scheduled Occurrences backward from the latest ended one, counting Ticks until the first Miss; an unticked Today is skipped.
- An Event is on a Day when its timed span overlaps the Day's span, or its all-day span contains the date.
- An hour is busy when any timed Event overlaps it.

## Data model

- `todos`: id, user_id, day (date), title, note, completed_at, created_at, updated_at.
- `habits`: id, user_id, name, created_at, updated_at.
- `habit_versions`: id, habit_id, effective_from (date), weekdays (bitmask), archived, created_at; unique on `(habit_id, effective_from)`.
- `habit_ticks`: id, habit_id, occurrence_date (date), created_at; unique on `(habit_id, occurrence_date)`.
- `events`: id, user_id, source_uid, source_recurrence_id, title, is_all_day, starts_at, ends_at, start_date, end_date, location, notes, deleted_at, created_at, updated_at.
- `events` is unique on `(user_id, source_uid, source_recurrence_id)` with nulls not distinct; `end_date` is exclusive.
- Existing Better Auth tables stay as they are; data is private per account.
- The Planner Timezone is sent per request and is not stored on the user.

## Invariants

- A Todo cannot be dated outside Today.
- Past Days expose no in-app mutations; imports may add historical Events, and hard delete of a Habit removes its Ticks.
- A Habit Occurrence has at most one Tick.
- A Habit's state on a date comes from the latest version effective on or before that date.
- An Event Occurrence is edited individually.
- Import only adds; it never updates or resurrects.
- Import never deletes.

## Out of scope

- Reminders and notifications.
- Sharing, teams, or collaboration.
- Calendar colors, selection, or multiple calendars.
- Recurring Todos or scheduling Todos to another Day.
- Habit intervals such as every N days.
- Series-wide Event edits.
- Offline mode and native apps.

## Defaults

- A timed Event created in the app requires an end and defaults to one hour; an imported Event without an end gets end equal to start.
- Todos and Habits are ordered by creation.
- A Tick can be undone only on Today.
- Each account has one private planner.
