/* Breakaway profiles: how a subject realm leaves its liege, keyed by
   government form id, with the default profile under the key default
   (today's independence war). docs/designs/war.md (Revolts and descent as
   data) gives the record shape; js/justice.js reads the table. */
window.FBDATA = window.FBDATA || {};

FBDATA.breakawayProfiles = {
  /* ----- Default breakaway profile ----- */
  /* The yearly breakaway at balance breakawayChance, with the feudal service
     charter multiplier. revoltEvent is the event a profile's own events stand
     in for when its systems gate it off. */
  'default':{ mode:'independence_war', chanceMultiplier:1, revoltEvent:'vassal_revolt' }
  /* ----- end default breakaway profile ----- */

  /* ----- Breakaway profiles by government form ----- */
  /* RD10. The row is chosen by the form of the realm that leaves. The feudal
     form, territorial, has no row and keeps the default war. These are
     game-scale readings of how each kind of subject usually broke away, not
     claims about any one case. */

  /* A provincial command raises its own claimant against the throne. A Muslim
     governor instead keeps the caliph's name, sends a fixed sum and passes the
     province to his own heirs. */
  , administrative_monarchy:{ mode:'usurpation', events:['subject_renounces'],
    conditions:{ legitimacy:{ maxSources:1, chanceMultiplier:1.5 },
      liegeWeakness:{ maxStrengthRatio:3, chanceMultiplier:1.5 } },
    overrides:[
      { faiths:['sunni','shia','ibadi'], mode:'tributary_secession', tribute:{ perCounty:3, years:20 },
        conditions:{ capitalDistance:{ min:4, chanceMultiplier:2 },
          liegeWeakness:{ maxStrengthRatio:4, chanceMultiplier:1.5 } } }
    ] },

  /* A kinsman of the overking takes his people's share and fights to keep
     it. No row uses the fission mode yet: a splinter lineage court gets no
     recognition record, and civic and mobile leaders have no family line to
     divide among. */
  lineage_kingship:{ mode:'independence_war', events:['subject_renounces'],
    conditions:{ dynasticTie:{ tied:true, chanceMultiplier:2 },
      liegeWeakness:{ maxStrengthRatio:3, chanceMultiplier:1.5 } } },

  /* A district assembly stops attending and buys its peace with a render. */
  assembly_polity:{ mode:'tributary_secession', tribute:{ perCounty:1, years:10 },
    events:['subject_renounces'],
    conditions:{ capitalDistance:{ min:3, chanceMultiplier:2 },
      mismatch:{ faith:true, culture:true, chanceMultiplier:1.5 } } },

  /* Great houses put forward one of their own for the crown. */
  aristocratic_monarchy:{ mode:'usurpation', chanceMultiplier:0.75, events:['subject_renounces'],
    conditions:{ legitimacy:{ maxSources:1, chanceMultiplier:2 },
      dynasticTie:{ tied:true, chanceMultiplier:1.5 } } },

  /* An elective crown is contested by an anti-king. */
  elective_monarchy:{ mode:'usurpation', events:['subject_renounces'],
    conditions:{ legitimacy:{ maxSources:2, chanceMultiplier:2 },
      liegeWeakness:{ maxStrengthRatio:2, chanceMultiplier:1.5 } } },

  /* Late Roman provincial power: a commander claims the purple. */
  roman_civic:{ mode:'usurpation', chanceMultiplier:0.75, events:['subject_renounces'],
    conditions:{ liegeWeakness:{ maxStrengthRatio:2, chanceMultiplier:2 },
      capitalDistance:{ min:4, chanceMultiplier:1.5 } } },

  /* A successor kingdom's outlying dukes drift off. Among Goths and Franks
     they more often set up a rival king. */
  regnum:{ mode:'independence_war', chanceMultiplier:1.25, events:['subject_renounces'],
    conditions:{ capitalDistance:{ min:3, chanceMultiplier:1.5 },
      liegeWeakness:{ maxStrengthRatio:2, chanceMultiplier:1.5 } },
    overrides:[ { cultures:['gothic','frankish'], mode:'usurpation', chanceMultiplier:1 } ] },

  /* Federates repudiate the treaty when the court that pays them weakens. */
  federate_polity:{ mode:'independence_war', events:['subject_renounces'],
    conditions:{ liegeWeakness:{ maxStrengthRatio:2, chanceMultiplier:2 },
      mismatch:{ culture:true, chanceMultiplier:1.5 } } },

  /* Mobile confederations and war bands ride off as soon as their overlord
     cannot hold them. */
  mobile_confederation:{ mode:'independence_war', chanceMultiplier:1.5,
    events:['subject_renounces'],
    conditions:{ liegeWeakness:{ maxStrengthRatio:2, chanceMultiplier:2 } } },
  hosted_following:{ mode:'independence_war', events:['subject_renounces'],
    conditions:{ liegeWeakness:{ maxStrengthRatio:2, chanceMultiplier:2 } } },
  expedition_command:{ mode:'independence_war', events:['subject_renounces'],
    conditions:{ capitalDistance:{ min:5, chanceMultiplier:2 } } },

  /* The faction in power throws off the city's lord, often with its exiles
     on the other side. From the year 1000 distance weighs on a commune too. */
  city_republic:{ mode:'independence_war', events:['subject_renounces'],
    conditions:{ liegeWeakness:{ maxStrengthRatio:3, chanceMultiplier:1.5 } },
    overrides:[
      { eras:['high_medieval'],
        conditions:{ capitalDistance:{ min:3, chanceMultiplier:2 },
          liegeWeakness:{ maxStrengthRatio:3, chanceMultiplier:1.5 } } }
    ] },

  /* A church principality buys exemption with a yearly census. */
  ecclesiastical_principality:{ mode:'tributary_secession', chanceMultiplier:0.5,
    tribute:{ perCounty:2, years:20 }, events:['subject_renounces'],
    conditions:{ mismatch:{ faith:true, chanceMultiplier:3 },
      capitalDistance:{ min:3, chanceMultiplier:1.5 } } }
  /* ----- end breakaway profiles by government form ----- */
};
