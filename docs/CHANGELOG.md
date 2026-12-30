# Changelog

Records every `CHANGE:` detour completed during development (what changed, why, and which modules were affected).

| Date | Change | Why | Affected modules |
| --- | --- | --- | --- |
| 2026-12-30 | Replaced static `Other` reason option with a `Write your own...` inline manual text input (reusing `reason: 'other'` + existing `reasonNote`/`note` columns) and grouped repeated custom notes case-insensitively in `GET /api/insights/obstacles` and `HabitObstaclesCard` | Allow users to record and track specific real-life obstacles beyond the 3 preset shortlist options (`Sleep`, `Work`, `Travel`) without a database migration | Module 3 (`TrackerPage`), Module 7 (`insights`, `i18n`) |
