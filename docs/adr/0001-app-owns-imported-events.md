# App owns imported events

The .ics integration is a manual snapshot, not a live mirror: importing copies events into app-owned rows that can be edited and exported. Re-importing adds unknown identities only and leaves existing events untouched, so in-app edits survive at the cost of never refreshing a changed source event. Deleted events are remembered, so a re-import cannot resurrect them.
