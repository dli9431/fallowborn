Read-only institution queries

`institution_membership` and `institution_role` are registered event readers
under `religious_institutions`. The former observes active membership in an
available profile institution; the latter also requires the original role and
current qualifications. They never admit, appoint or repair a member. Shared
validation, selection lifetime and the none technology decision are in events.md.

Native explicit-state office-input validation resolves the campaign world once for both local institution definitions and office dependency comparison. Independent entries still validate independently. Null-state and missing-start fallbacks retain their original FB.state and activeBookmark distinction. Replaced local definition or campaign bookmark readers retain their original call order and separate calls. Explicit empty local tables, retained revision errors, authoring edits and detached catalogues retain their existing meaning. The helper shares definitions only, never a holder or eligibility answer.

The Religious Membership deed uses hasPlayerReligiousInstitution to stop at the first visible institution. It checks the protagonist first, then the remaining managed household; household-only opportunities remain visible and independent authorities remain excluded. The modal still receives the complete sorted playerReligiousInstitutions list. Both reads share the same membership, faith, residence and patron rules and retain no visibility cache. religiousInstitutionAvailable exposes the canonical availability predicate without building a detached snapshot.

Malformed opening diagnostics

Definition validation returns diagnostics for an absent date or a malformed jurisdiction list without dereferencing either value. Validation remains read-only. The 476 and 493 regional population composers do not generate Buddhist clergy or congregations from resident population shares alone; those shares remain present, while unaccepted institutional foundations stay absent.

Religious institutions and affiliation

Optional declarations

Central political_incumbent offices cannot be reused as local institution offices.
Their canonical political owner alone binds the recognized incumbent; local
membership, representatives, patron appointments and institutional selection
cannot create or repair that binding. Local office consumers continue to use
effective snapshots and existing authority issuer validation.

data/religious_institutions.js declares optional religiousAffiliations and religiousInstitutionProfiles catalogues. Complete bookmark localInstitutions tables place each institution. Profiles declare their own faith ids, date bounds, qualifications, household restrictions, allowed actions, fees, selection and recognition. None of these declarations changes a person's primary faith, community composition, doctrinal relations or government form.

arabian_local_congregation_711 declares voluntary lay participation for the retained sunni identity in 711, with no office, career grant, legal-school affiliation, marriage vow or recognition power. Its fresh Medina and Sanaa declarations use the existing town sites in the terrain revision and its government composition. They open without members or representatives and hold no property. Age 16 and free admission are simulation choices for lay participation, independent of imam qualification or sanctuary custody. They do not supply a county majority, court profession, temple footprint or later continuity. arabian_local_congregations_711 has technology impact none, because voluntary local membership depends on presence and consent rather than discovery.

arabian_local_congregation_800, arabian_local_congregation_867, arabian_local_congregation_1066 and arabian_local_congregation_1204 are independent one-year lay profiles. Explicit _arabian_v1 review worlds place Mecca/Medina in the first two openings and Mecca in the latter two. Each reuses Sunni compatibility membership and the same voluntary participant terms, with no school, selection, recognition, career, custodian or property. The city-level worship reconstructions and separate unresolved rights are documented in docs/designs/religions.md. No earlier institution is copied forward as proof of later continuity. arabian_dated_congregations has technology impact none.

Roles carry a minimum age, explicit permitted sexes (an empty list permits either), an unmarried requirement, permitted career professions (an empty list imposes none), skill floors and an optional affiliation prerequisite. A deceased spouse does not block an unmarried role. Eligible specialists need not be priests or monastics. On-map membership requires residence in the seat county. Off-map institutions declare offMap:true and explicit county jurisdiction. Opening records are vacant and create no fictional representative; actual admissions and selection are explicit transactions.

Membership and consent

The 64-member and 16-decision limits measure the live retention closure, not every past participant. Active living members and members still named as the canonical head or representative remain roots. A pending decision has at least one active living voter and no dead character target. Each retained vote keeps its original member. Temporary custody, lost qualification, occupation or changed control does not settle consent: living participants keep their recorded votes under the existing eligibility rules.

Settled rows remain within balance.ledgerRetentionDays (3600 by default). Withdrawal supplies changedTurn; death conservatively supplies the end of the recorded death year, since no exact death day is stored. Undated deaths remain retained. At a season's first day, before institutional AI, the shared ledger-retention helper folds older unreferenced rows on detached copies. Optional retired contains exactly nonnegative safe-integer members, withdrawn, assents and decisions totals; withdrawn cannot exceed members. Old empty decision containers can fold too. No person, affiliation, vow, canonical office, recognition, property or money changes. Remaining member and character-target references protect original people from court death compaction.

Load validates the same live limits and totals without folding, voting, reopening or initializing an absent ledger. Re-admission after a row has folded is a fresh membership; a retained membership keeps its original joinedTurn. Eight character affiliations remain current personal commitments removable by explicit withdrawal, and aiPeriod is a replaceable quarterly guard, so neither is a lifetime-history cap.

community-retention.spec.js stages native Ctesiphon participation and an independent ordinary JSON community beyond the former lifetime limits. It covers live bounds, window edges, conservative deaths, pending consent, stale confirmations, deterministic and idempotent folding, atomic invalid-save rejection and repeated current-content save/load/re-save without payment or RNG/UID changes.

The existing localInstitutions record owns status (active, suspended or closed), at most 64 live member references and at most 16 pending assent decisions. Each member retains roleId, active or withdrawn status, joinedTurn and changedTurn. Self-admission and qualified role changes require the profile's admit action. An affiliation is acquired by an active member under the profile's affiliate action. Each character retains at most eight unique religiousAffiliations references, with an id and institutionId (or null for an independently authored affiliation). Mutual exclusions are checked in either direction and produce a scoped blocker. No new institution, member or affiliation is added to an existing ledger by restoration or seasonal repair.

Selection declares the registered appointment strategy, patron or members policy, leader role, constituent roles and quorum. On-map patron selection belongs to the current county holder under ordinary possession. Off-map patron selection requires an explicitly declared patronRealmId. Members selection requires the acting person's current constituent role. Each constituent records their own assent using the same reviewed action contract. Submitted lists of alleged consenting people confer no consent. Votes are bounded and cease to count after loss of eligibility, county control, political generation or the vacancy they concerned.

Canonical offices and recognition

Each declared officeId shares religiousHeads and religiousHeadVacancies. The record's representativeId is a compatibility projection, never an independent incumbent. religiousOfficeSnapshot checks actual membership and profile eligibility. Death, withdrawal, lost qualification and occupation remove effective eligibility; explicit vacancy administration clears the canonical assignment without moving property. Selection does not allocate a replacement person, start a papal election or invent hereditary succession. A headless faith may have a local school office, while a leaderless profile declares selection:null and no officeId.

institution_support is an ordinary legitimacySources entry with institutional:true and succession:reaffirm. Typed religious-institution issuers live in the existing authority.recognitions ledger. Profiles declare permitted institutional sources, qualified constituent roles, quorum, whether a current leader is required and whether worship must be protected. Their generation includes current control, qualified constituency and canonical leader. A changed generation suspends support until a new explicit consenting action; disputed support revokes its existing record. Recognition grants no courts, receipts, county control or universal religious authority. Mediation is limited to declared county jurisdiction with protected worship. Neither recognition nor mediation converts the subject or the county.

Review and atomic application

FB.religiousInstitutionQuote(state, institutionId, actor, action, terms) reads eligibility, consent, vacancy, payer, cost, consequences and all dependent facts without repair, RNG, uid allocation or payment. Actors are typed character or realm references. Unsupported actions and fields fail closed. FB.religiousInstitutionApply(state, reviewed) recomputes the entire proposal before proceeding. Fallible canonical authority operations are staged on a detached state; only affected local records, affiliations, office references and authority records are adopted after payment succeeds. Costs use existing treasury counterparties and cannot spend a ruler's private household assets as an institutional purse. NPC characters without an authorized treasury counterparty cannot pay a fee.

The profile's existing abbeyId, when present on its local declaration, references abbeys.houses as the property authority. An unused property reference does not require a foundation before free membership or consent. Membership, selection, recognition, withdrawal and vacancy neither create, copy nor alter that property's capital, treasury or plots. Patronage and funded service independently require their actual property owner and balances. Withdrawal can remove one bound affiliation or the whole membership, preserving the character, followers, household and institution. No new purse or loyalty score is stored.

An optional abbeyId may name a receiving property that has not yet been explicitly founded. Its absence does not block otherwise qualified lay membership, withdrawal or consent, and these actions cannot create or spend property. Foundation and funded service still require their own exact property and restricted-account reviews. Spiritual eligibility never imposes landed patronage through an unrelated optional property reference.

Local spiritual candidacy

The Bishoprics institution review accepts candidacy for a vacant local see
with a declared legacy congregation as its chapter. The existing
`localInstitutions` definitions provide seat, faith, `chapterId` and
`officeProfile`. A chapter has its own existing row and representative in
the same county and faith. The Carthage opening in 476 links its vacant
Nicene see to a separate chapter, a simulation abstraction for this review.
The fictional Lantern import uses a different minimum age and clerical role,
and binds the office to a public jurisdiction with an appointment fee and
separate lay recognition.

Filing and withdrawal are free. Filing reserves no authority or office and
leaves the bishopric vacant. Back from the pending review leaves the request
scheduled, and withdrawal closes it before the hearing. Both reviews and their
outcomes return to the same list, with focus, scroll and Details retained.

The next ordinary 90-day institution session processes the petition after
the chapter's existing consent procedure. The canonical appointment owner
rechecks the recorded vacancy, present residence, qualifications and
availability, the chapter representative and the appointing ruler's generation.
The chapter's consent is its effective bargain with that realm. The candidate
cannot act as the chapter representative or appointing ruler. The competent
realm uses its ordinary office appointment willingness policy after the
canonical gates pass. Refusal records the reason, and the candidate can
file again if eligible. An intervening appointment closes a pending petition
for the previous vacancy. No fee is due on refusal. Spiritual office and
temporal jurisdiction retain the separate rules in
[ecclesiastical-principality.md](ecclesiastical-principality.md).

Each see may retain one optional `officePetition` record in its existing
institution row. It records the exact office, chapter, candidate, representative,
appointing realm and generation, vacancy and filing turns, and decision status.
The filing serial distinguishes new requests from earlier reviews of the same
candidate and vacancy.
Detached restore validates those references and dates without reevaluating a
hearing. The older ledger shape remains valid, and a missing opening chapter
in a retained campaign is not created. The technology impact is none.

Public entry points

FB.religiousInstitutionSnapshot exposes the definition, profile, effective availability, bounded membership, canonical holder, vacancy, existing recognition records and referenced property. FB.religiousInstitutionRoleEligibility resolves declared qualifications. Existing episcopal appointment and civic bargain APIs reject profile institutions, ensuring that their legacy defaults cannot bypass declared qualification or consent. Legacy sees, patriarchates, congregations, papal elections and caliphal claims keep their original paths and ids.

Technology decisions

religious_institution_membership, religious_institution_selection and religious_institution_recognition have explicit none entries in FBDATA.techImpactReviews. Each depends on ordinary qualification, consent and existing authority or finance rather than discovery. They introduce no researched asset, military capability or production multiplier.

Regression coverage

tests/e2e/specs/religious-institutions.spec.js authors independent patron-selected and headless communal profiles and a fictional leaderless third. Its coverage includes repeated pure reads, affiliation exclusions, household qualifications, canonical office use, quorum, disputed recognition, protected mediation, stale rejection, death, vacancy, property continuity, detached validation and retained campaign absence. All example placements are test fixtures.

The local-office petition regressions cover the Carthage opening and a separate
Lantern JSON import, including filing, withdrawal, deferred review, refusal,
adjudication, costs and matching restores.

Household work and advancement

An optional role careerIds list grants access to declared existing careers after qualification, membership and current access resolve. It can override the career's generic faith-group or sex selector for this member; age, station, era and existing technology gates still apply. professions remains an admission prerequisite, not a grant. Admission alone never changes the current career. An optional pathId selects an existing religiousPaths route whose faith and profession filters must match the profile. A lay member can advance while keeping ordinary work; a specialist uses the declared vocation and role title. Existing rank ids and numeric rank records remain authoritative. No membership, spiritual office or head is inferred from a career or a generated character.

FB.religiousCareerReview, FB.religiousInstitutionCharacterPaths, FB.religiousHouseholdRule and FB.religiousCelibate are pure projections. A faith that explicitly declares religiousPaths:null blocks fresh generic clergy/cloister work unless a qualified role grants it. Existing saved careers and NPC role records remain usable. Active unmarried membership prevents marriage even during occupation or lost qualification, until explicit withdrawal ends the promise. FB.religiousMembershipUnmarried closes FB.canWed and FB.canWedSnapshot for that promise, and courtship names the vow rather than a full household. Released clergy and cloister vows keep their courtship gate and leave spouse capacity unchanged. Other roles can allow marriage without borrowing a Christian vow. Existing papal office and abbey vows retain their canonical rules. Fresh character creation applies the same career admission gate without adding membership. The East Syriac filters for the three existing late antique paths include east_syriac in place.

Bounded institutional AI

AI is absent unless the profile explicitly declares ai with roles, affiliations, reserve, maxActions and recognize. Each quarter it visits at most 16 available institutions in deterministic rotation, considers at most 64 qualified or existing non-household members per institution, attempts at most 64 decisions and commits at most eight or the declared lower maxActions. The optional saved aiPeriod prevents repeated work in the same quarter. Every proposal uses religiousInstitutionQuote/Apply, including admission, assent, selection, scoped support and vacancy. Paid decisions require the actual authorized counterparty to retain reserve after payment. AI never uses the player's funds, creates a purse, converts a faith or county, grants a career automatically, or invokes household advancement with player money. Occupation suspends access while preserving membership, vows and property.

Constitutional adapters and review

An ecclesiasticalProfile may declare source:institution_profile with chapter:false and appointmentCost:0. Its binding names the existing profile institution and character-held canonical office. The generic institution transaction owns qualification, patron/member selection, consent, actual payer and its single fee. The temporal adapter reads that same incumbent, retains its explicitly declared county scope, and projects public rule only after a lawful canonical change. Player review acts as the actual player character or their proven realm; it cannot impersonate an NPC patron. Spiritual membership alone supplies no public powers. Existing occupation, temporal recognition, treasury reserve and explicit conversion gates remain in force. Administrative commissions and judicial mandates remain authority appointments, with public qualification, productive source and salary separate from membership, affiliation, work and primary faith.

The Religious communities deed lists eligible managed household participants and local or explicitly off-map institutions. Its shared review cards disclose faith, membership, spiritual leadership, local scope, access, recorded support, age, sex, skills, existing work, affiliation and household restrictions. Exact confirmation names payer, cost and current assent; application rechecks the quote. Back, Escape and Continue retain participant, expanded details, list/body scroll and semantic action focus. Chrome uses FB.T and profile, affiliation and role names use FB.dataText. Saved title snapshots retain source ids and raw fallback role words for later localization.

religious_institution_household_paths, religious_institution_ai and religious_institution_constitutional_binding each have technology impact none in FBDATA.techImpactReviews. Existing career technology requirements remain independent. The specification also covers household entry and progression, fresh-role rejection and saved-role retention, reverse spouse references, bounded AI funding and quorum, constitutional office reuse, administrative/judicial separation, narrow-screen retained review, and exact save replay after another bookmark.

493 Christian local service

The world_v2 opening adds independent service groups at Ctesiphon and Dvin through literal profiles. Both accept qualified resident households without ordaining them, assigning a bishop or granting temporal powers. The East Syriac cleric role requires an existing male priest, permits marriage and reuses late_antique_clerical; its household role retains late_antique_lay. Optional East Syriac Nicene affiliation records local participation without changing primary faith or universal allegiance. Dvin's helper role grants no clergy career or doctrinal identity. Its existing provisional primary faith is preserved.

These service groups and their support rules are explicit gameplay reconstructions. Ctesiphon needs one qualified local priest for county-scoped mediation; Dvin needs two qualified helpers with current individual assent. Neither rule attests an episcopal election law. Membership and support use the shared institution contract, while the independently seeded catholicos uses the existing canonical office ledger. East Syriac AI can admit at most two existing qualified priests per quarter through the same quote and apply, without creating a person or automatically issuing recognition. The christian_local_church_service technology review is none: ordinary service, consent and relief need no discovery.

Exact monastic houses, admission discipline, school foundations, corporate land and future catholicos appointment law remain undeclared. Existing Christian careers, paths, councils and appointments keep their own rules. No new abbey, endowed property, religious government, papal law or global relationship is inferred from these groups.

Dated independent offices

Legacy officeSystem defaults to episcopal_sees, accepts a declared registered system, or explicitly null for an independent office. This affects only the local institution and its canonical office; no central faith or era is enabled. Empty off-map jurisdiction denies county mediation. Explicit fresh communionWith references use the existing church_support ledger to recognize named counterpart incumbents without territorial scope. Ordinary issuer generations and living subjects govern effectiveness; repair and restore never repeat the opening correspondence.

The dated Christian declarations retain released faith ids and add no church principality, land, endowed purse or new election law. Only accepted revisions receive their fresh rows. Household, helper and existing vocation roles remain separate; unmarried membership is a local promise, not an automatic change to primary doctrine or an annulment. Sources and the simulation boundaries are recorded in docs/research/christian-institutions.md. Dated service extends the none technology review christian_local_church_service. The separate opening_office_communion review is none because ordinary personal recognition and correspondence need no discovery.

Dated communal placements

The Jewish and Samaritan opt-in opening revisions provide fourteen independently placed vacant lay groups across six dates. The 867 review adds no institution because local academy, Karaite and Samaritan bindings remain held. The later jewish_local_congregation_later and karaite_lay_congregation profiles provide only voluntary congregant admission and withdrawal, with adult eligibility for either sex and no profession, wealth or marriage restriction. These are simulation participation rules, not certification for rabbis, judges or priests.

Each on-map group binds an existing town or the separately authored Nablus town and only its seat county. No group seeds members, an incumbent, a canonical office or a treasury. Optional Sardis property references remain unfunded until an explicit voluntary transaction. Ordinary membership does not establish a property charter, protected sanctuary route, priestly descent or judicial consent. Exact chronology, reconstruction and numerical limits are documented in docs/designs/religions.md. Technology impact for these dated lay communities is none.

The dated Islamic study profiles demonstrate legal and theological affiliations independent of primary faith. Kufa permits hanafi_learning_800 at 800; Baghdad permits shafii_learning_1066 at 1066; Nishapur also permits ashari_learning_1066 at 1066, and a Sunni learner may acquire both explicitly. Each declares a lay learner with no unmarried promise, career grant, selection or recognition action. data/islamic_rollout.js selects the accepted 800/1066 city placements for fresh campaigns, seeding no people, property or office. Every predecessor remains separately resumable. Dates, reconstruction limits and specialist eligibility holds are documented in docs/designs/religions.md. These profiles reuse the membership and affiliation technology decision of none.

1096 local participation and vacancy

The complete 1096 table adds separate Cologne, Mainz, Worms and Speyer groups using jewish_local_congregation_later. Its existing free lay admission and withdrawal rules retain household faith, marriage and work. Town-locality anchors identify the groups without declaring synagogue buildings, specialist staff, communal courts or refuge. Worms and Speyer use separate sites and rows within one county; ordinary membership remains county-residence based and establishes no exact-site presence or protective permission. These dated placements reuse the none technology decision jewish_samaritan_dated_communities.

Durham's independently evidenced Spring vacancy uses the existing legacy see contract and the separate durham_bishop office with officeSystem:null. It grants no representative, protection, landed jurisdiction or resources. All five declarations are freshOnly, so missing old rows remain absent on restore and saved members and vacancies retain their canonical owners. Other unaccepted local heads, administrative appointments and staff remain unplaced. Sources, public-office boundaries and the full absence disposition are in docs/research/institutions-1096.md. This is content composition with no new capability, save schema or UI flow.

Religious office read tables

Office definitions share a transient read-only table for the current state and
turn. The cache also compares the compiled faith graph and faith revision,
FBDATA identity, resolved bookmark and local-definition identities, date, system
registry, era and default-government system layers, bookmark system overrides
and political-office faith references, relevant institution/profile fields and
the presence of fresh-only institution records. Nested definition inputs are
compared structurally because resolved worlds alias their authoring records. A changed input rebuilds the table immediately, including
within a daily or seasonal pass. Switching a detached catalogue or state cannot
reuse the installed table. Religion invalidation rebuilds the faith graph; direct
faith-record edits retain the existing invalidateFaithState contract.

Unchanged independent reads compare those ordered JSON inputs against a private detached dependency snapshot. They still inspect every relevant local definition, system layer and bookmark religion reference, but do not recreate the local-row arrays, concatenate/map the bookmark rows or serialize the complete key on a hit. A changed dependency uses the original key construction and table-build path. The snapshot preserves JSON null/omitted values and object insertion order, never aliases mutable source descendants, and lasts only with the existing single table cache. Non-JSON conversion objects fall back to the original serialization path. No mutation counters, global per-turn reuse or holder-result cache is introduced.

After a successful comparison, validation returns the existing private dependency record when it is still current and its catalogue and system reader identities still match. This avoids a replacement record and the caller's repeated identity/key guard within that same read. Reentrant validation or identity changes during comparison retain the original record-construction and table checks. Every independent entry still resolves and compares all inputs. Office lookup diagnostics count record allocations and repeated table guards separately from validations, while office-validation.spec.js covers reentry, reader/catalogue changes during comparison and exception recovery.

The turn and the date advance in the middle of a simulated day. The first read after that rebuilds the table, since dated systems and profiles may begin or end, but it does not read and serialize the definitions again when FB.dayRead shows that they were compared earlier in the same day and the faith revision, era, government form and seeded fresh-only institutions still match. The record then keeps the rest of its key and snapshot and replaces only the turn and the date. Outside a simulated day, and on the first read of the next one, every definition is compared as before.

Within that comparison, native opening-head keys are compared in their own enumerable order during enumeration. This avoids a temporary key array and its separate traversal; every local definition and opening realm/province faith reference is still checked. Numeric key order, string reinsertion, inherited and nonenumerable exclusion, accessor reads and reentry retain their existing meaning. A replaced Object.keys reader uses the original array comparison with its original receiver and evaluation order. The serialized rebuild path and live holder reads remain independent of this loop.

Each build evaluates a distinct system/faith pair and profile/faith pair once.
The optional checks argument of religiousInstitutionOffice shares those pure
availability queries with the table builder. Holders, deaths, political incumbent
eligibility, memberships and qualifications remain live reads, never cached.
Opening correspondence builds after fresh institution seeding; political office
scans and institution facts pass their table to holder snapshots. Callers must
copy a definition before editing it. No cache fields enter saves or fingerprints.
Focused coverage in religious-office-tables.spec.js compares the prior table
builder with 476, 1096 and 1204 seeded snapshots and daily saves, and exercises
same-day invalidation and live holder changes.

Within one ecclesiastical incumbent read, the papal personal snapshot borrows
the already validated office table. Standalone papal snapshots still validate
definitions. One active recognition evaluation acquires definitions lazily and
shares them between issuer validity, generation and their political holder
snapshots. Within one political legitimacy-list read, its reached recognition
rows share that lazy definition getter. Every row still checks current issuer,
subject, expiry, holder and generation at its original point. Early guards,
empty lists and lists without reached religious-office issuers acquire nothing.
Standalone recognition entries and independent or nested list queries validate
afresh, including nested incumbent queries. The list never retains a holder,
eligibility answer, recognition result or returned record. Its private getter
ends on return or throw and does not cross a writer, restore or catalogue change.
The same-realm recursion guard and its exception cleanup remain in force.

Only definitions are shared for these synchronous reads. Papal canonical
obedience and living claimant, political qualification and recognition, and
current holder/generation are checked at their original points. Ordinary office
recognition retains its life-only issuer check rather than adopting political
holder qualification. Borrowed tables and heads are never edited or exposed by
these reads; legitimacy results remain detached copies. No query context
survives return, restore or a catalogue change. Focused reference and structural
validation-count coverage lives in religious-office-tables.spec.js.

Committed event observation

The institution owner prepares fallible changes on a detached copy and publishes office_appointed, office_lost and recognition-band changes only after its successful live-ledger adoption. Discarded staging queues never become live notifications. Failed or repeated reviews, read projections and restore publish nothing. The same rule covers eligibility-driven vacancy following a membership change. Event subscriptions remain pure, availability-gated observers; see events.md and MODDING.md.

Presentation

The Bishoprics and mediation deed appears only when the protagonist's current religion has an enabled episcopal office in the campaign and an institution within the player's own realm (council.md defines that reach). Its sheet lists only institutions of that exact religion in that realm, including vacant sees and same-faith congregations. Related denominations, the court's official faith and local residents' faith do not broaden the list. Both Deeds layouts and direct sheet openings use the same current-faith selection; changing personal religion updates availability and the next list opening.

Religious communities review

The Religious communities deed selects a managed household participant, then shows declared local or off-map communities, primary faith, membership, canonical leadership, access, scope and recorded recognition. Shared action cards disclose current/minimum age, permitted sex, skills, required existing work, affiliation, residence and marriage promises, plus cost and actionable blockers. Separate confirmation names payer, exact decision, cost and assent. Back, Escape and Continue retain participant, expanded disclosures, list/body scroll and semantic action focus. Stale acceptance spends nothing. Headless and leaderless communities share the same i18n-routed review.
