# Focus and deed list baseline

`tests/e2e/specs/action-lists-parity.spec.js` compares the live Daily Focus and
Deeds lists with these files.

## Baseline

`baseline-<date>.json` holds the lists of every start that date's current
world offers, and `baseline-roles.json` the staged roles. They were recorded
from the code before focuses and deeds moved into data and are never edited.

```json
{ "schema": 1, "lists": { "start:1241:batu_1241": {
  "meta": { "bookmark": "1241", "scenario": "batu_1241", "county": "...", "role": "start, tier 1 soldier" },
  "defaultFocus": "drill",
  "sections": ["..."],
  "focuses": { "rest": { "label": "...", "can": true, "reason": "", "preview": { } } },
  "deeds": { "hold_court": { "label": "...", "section": "...", "typeSection": "...", "can": false, "reason": "..." } }
} } }
```

A start list is keyed `start:<date>:<start id>`, a staged role `role:<role id>`.
`meta` names the list in a report and is not compared. Focus previews are the
seasonal preview the Deeds panel shows, with numbers rounded to nine decimals
and object keys sorted. Order within a list is not compared.

The specs read every list without a weather forecast. The deeds that answer a
forecast hard season, and a prayer for rain, follow the seeded weather of each
start, so they are not recorded here; `weather-actions.spec.js` covers them.

The spec begins each start from its own start code: the start's fixed county,
else a county its story is bound to, else the first allowed of London,
Winchester, Lewes, Paris, Aachen and Barcelona for an ordinary start, else the
first allowed county. The child (age ten) and the adult heir (a later
generation of the household) begin their own 867 and 1066 Free Farmer starts
and change the begun player directly. Every other staged role is a named start
as begun and has that start's list: serf and freeholder (the 867 and 1066 Serf
and Free Farmer starts), gentry (1066 Hedge Knight), count (Rodrigo Diaz, 1096),
king (Harold, 1066), bishop (Konrad of Cologne, 1241), abbey member (Judenta,
abbess of the Fraumünster, 1241), leader of a following (Batu, 1241) and
landless court figure (Aetius, 451).

Each case begins up to eight starts in turn, each a fresh campaign from its own
code. A start a date newly offers runs in the date's last case, is printed and
annotated, and does not fail; a recorded start a date no longer offers fails.

## Changes

A change that alters lists on purpose adds its own `changes-<card>.json` here.
The spec applies every such file on top of the baseline in card order (FD9
before FD10); a later card wins where two change the same record.

```json
{ "schema": 1, "card": "FD11", "lists": {
  "start:1241:batu_1241": {
    "focuses": { "market": null, "lead_host": { "label": "...", "can": true, "reason": "", "preview": null } },
    "deeds": { "some_deed": { "label": "...", "section": "...", "typeSection": "...", "can": true, "reason": "" } },
    "defaultFocus": "lead_host",
    "sections": ["..."]
  }
} }
```

In `focuses` and `deeds`, `null` removes a listed id and a record replaces or
adds the whole record. `defaultFocus` and `sections` replace the recorded value.
A changes file may name only recorded lists. When the spec finds a difference it
prints the live list on a line beginning `ACTION_LISTS_LIVE`, from which the
intended records can be copied.

The 867 and 1066 Western serf and freeholder lists (`start:867:serf`,
`start:867:farmer`, `start:1066:serf`, `start:1066:farmer`, `role:serf_867`,
`role:freeholder_867`, `role:serf_1066`, `role:freeholder_1066`) are pinned. A
changes file naming one is rejected unless its card is an approved revision in
the specs' `PINNED_REVISIONS` list, and they are compared with the baseline as
recorded plus those revisions:

- `FR16` moves shared ruler-grouped deeds to Personal decisions for unlanded and
  unfree characters.
- `FX06` records the Free Farmer's seasonal market gold at the stewardship rolled
  after the declared 867 and 1066 royal courts. It changes no other record of a
  pinned list.
- `SD03` records the same market gold at the stewardship rolled since each
  creation step draws on its own seeded stream. It changes no other record of a
  pinned list.
- `UP05` records the prestige the closed deed Adopt a new culture lacks, in place
  of one culture's maternal custom. It changes no other record of a pinned list.

In every list `SD03` records only amounts that follow re-rolled skills. It adds
and removes no focus or deed.

`selftest/` holds test-only changes files the spec uses to check its own
reporting; they are never applied to the live comparison.
