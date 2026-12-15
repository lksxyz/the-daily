# Materialize recurring events

Recurring .ics events are expanded at import into one Event row per Occurrence, across a window from 12 months back to 12 months ahead, always bounded by the event's own DTSTART/UNTIL/COUNT; explicitly dated Events are stored regardless of age. Day queries and per-Occurrence edits stay simple; the series shape is lost, so extending the window requires another import and series-wide edits are not offered.
