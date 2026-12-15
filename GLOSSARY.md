# The Daily Mi

A personal daily planner: one day, one timeline, three kinds of commitment.

## Language

**Day**:
The calendar day in the Planner Timezone, from one local midnight to the next; it owns its Todos and bounds the Timeline.
_Avoid_: Date, schedule

**Planner Timezone**:
The IANA timezone that defines Today and renders times across the planner; detected from the browser on the first Events visit, stored locally, and editable in Setting.
_Avoid_: Local timezone, timezone setting

**Today**:
The actual current calendar Day in the Planner Timezone; the only Day whose Todos are writable.
_Avoid_: Current day, now

**Selected Day**:
The Day the planner is currently showing, either Today or a Past Day.
_Avoid_: Current day, active date

**Tomorrow**:
The Day after Today; its Events are previewed and edited inline.
_Avoid_: Next day

**Past Day**:
A Day before Today; readable but not writable.
_Avoid_: History, archive

**Todo**:
A commitment bound to one Day; unfinished at day end means Missed, never rescheduled.
_Avoid_: Task, to-do item, backlog item

**Pomodoro**:
A 25-minute focus interval attached to one Todo in Today, optionally followed by a 5-minute break; one is active at a time.
_Avoid_: Focus timer, timer session

**Habit**:
A commitment recurring on a weekly schedule; it occurs only on scheduled Days, and each Occurrence is ticked or missed.
_Avoid_: Routine, chore, recurring task

**Schedule**:
The weekday set on which a Habit occurs; a change is effective-dated and never alters earlier Days.
_Avoid_: Frequency, recurrence, cadence

**Archive**:
Retiring a Habit from tomorrow while keeping its Ticks and Misses.
_Avoid_: Pause, delete

**Restore**:
Returning an archived Habit to occurrence from tomorrow.
_Avoid_: Unarchive, resume

**Hard delete**:
Purging a Habit and its Ticks, which removes them from Past Days too.
_Avoid_: Remove, archive

**Occurrence**:
One dated instance of a Habit (the unit that is ticked) or of a recurring Event (the unit stored and edited).
_Avoid_: Instance, repetition, entry

**Tick**:
The completion record of a Habit Occurrence.
_Avoid_: Check, check-in, log

**Missed**:
A commitment that ended without completion: a Todo at its Day's end, or a Habit Occurrence on a scheduled Day without a Tick.
_Avoid_: Overdue, skipped, failed

**Streak**:
Consecutive scheduled Habit Occurrences that were ticked, ending at the latest scheduled Occurrence that has ended; an unticked Today is neutral until the Day ends.
_Avoid_: Run, chain

**Event**:
A calendar entry with a start and end instant (or an all-day date span), owned by the app; it may be imported from .ics or created in the app.
_Avoid_: Appointment, meeting, calendar item

**Google Calendar handoff**:
A prefilled Google Calendar draft mirroring an Event; the user still saves it in Google Calendar, and the two copies remain independent.
_Avoid_: Google sync, calendar mirror

**Timeline**:
The Day's single view: timed Events in an hour grid; all-day Events, Todos, and Habits in an untimed strip.
_Avoid_: Agenda, schedule, calendar view
