# Shared seeded state

Fingerprints of one seeded journey that several specs prove from different
angles. Each value is recorded here once, so an intended movement is re-recorded
in one file instead of in every spec.

| File | Journey | Specs |
| --- | --- | --- |
| `farmer-passes.json` | `fresh-867-farmer` and `fresh-1066-farmer` (`support/game/parity.js`) with only the data-systems default rows, staged across a season and a year boundary | `court-life-setup`, `gatherings`, `gatherings-south`, `plot-kinds`, `plots-south` |
| `ruler-season.json` | the `ECONOMY-867` and `ECONOMY-1066` rulers with only the default rows, twelve days across the year boundary with three or more wars under way | `economy-setup`, `supply-traditions`, `typed-taxes` |

`stateBytes` and `sha256` cover the whole serialized state. `slices` are FNV-1a
hashes of single state fields, so a failure names the field that moved.

Values only one spec proves (the tournament hashes, the `institutions` rows, the
1066 year with the South plots) stay in that spec.

## Re-recording

The seeded drift canary (`../seed-drift/README.md`) says which starts moved and
which specs to look at. When the movement is intended:

1. Take the live values of the two farmer starts from the `867-fingerprints` and
   `1066-fingerprints` attachments of `court-life-setup`, and those of the two
   rulers from the `ECONOMY FINGERPRINTS` log lines of `economy-setup`.
2. Copy them into the files here, and run every spec in the table. They must
   agree with each other: a spec that differs from the others has found a fault
   in what it adds, not a moved seed.
