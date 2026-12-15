# Planner timezone is browser-local

The planner uses one **Planner Timezone** for Today, Day boundaries, and time display. It is detected from the browser on the first visit to Events, stored in `localStorage`, and never auto-overwritten; the user can change it or reset it to the device timezone in Setting. Events remain UTC instants and all-day date spans, so the setting only chooses which local clock and calendar Day they render in. The trade-off is that the choice is device-local, is not synced across devices, and a saved override does not follow travel until the user resets it.
