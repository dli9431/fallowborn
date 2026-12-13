'use strict';
const {registerRuntime,registerGroup} = require('../support/game/retained-catalogue-compatibility');

registerRuntime(__filename);
// Mutation rows also prove a failed predecessor proof is reused by nested load checks.
registerGroup(0,'mutations');
