/* Fallowborn — browser localization, catalog loading, and pure rendering.
   English remains authoritative in source and is always the final fallback. */
window.FB = window.FB || {};
window.FBDATA = window.FBDATA || {};

(function () {
  'use strict';

  const CATALOG_SCHEMA = 1;
  const HASH_SCHEMA = 1;
  const LANG_KEY = FB.storageKey('fb_lang');
  /* {name}, {money:name} or {money:12}, and {term:id}, {term:id.other},
     {term:id.title} or {Term:...} (a lexicon term, js/lexicon.js). */
  const TOKEN_RX = /\{((?:money:(?:[A-Za-z_][A-Za-z0-9_]*|[-+]?(?:\d+(?:\.\d+)?|\.\d+)))|(?:[Tt]erm:[a-z][a-z0-9_]*(?:\.(?:one|other|title))?)|(?:[A-Za-z_][A-Za-z0-9_]*))\}/g;
  const MONEY_LITERAL_RX = /^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/;
  const CURRENCY_DEF_FIELDS = {
    id: 1, label: 1, icon: 1, smallestPerGold: 1, units: 1,
    showZeroMinor: 1, maxUnits: 1
  };
  const CURRENCY_UNIT_FIELDS = {
    id: 1, value: 1, symbol: 1, singular: 1, plural: 1,
    position: 1, space: 1
  };
  const LOCALES = [
    { code: 'en', name: 'English', dir: 'ltr', status: 'supported', file: null },
    { code: 'fr', name: 'Français', dir: 'ltr', status: 'preview', file: 'data/lang_fr.js' },
    { code: 'de', name: 'Deutsch', dir: 'ltr', status: 'preview', file: 'data/lang_de.js' },
    { code: 'it', name: 'Italiano', dir: 'ltr', status: 'preview', file: 'data/lang_it.js' },
    { code: 'es', name: 'Español', dir: 'ltr', status: 'preview', file: 'data/lang_es.js' },
    { code: 'pt-BR', name: 'Português (Brasil)', dir: 'ltr', status: 'preview', file: 'data/lang_pt-BR.js' },
    { code: 'qps', name: 'Pseudo (development)', dir: 'ltr', status: 'development',
      file: 'data/lang_qps.js', development: true }
  ];
  const EN_WORDS = {
    child: { m: 'son', f: 'daughter', x: 'child' },
    parent: { m: 'father', f: 'mother', x: 'parent' },
    sibling: { m: 'brother', f: 'sister', x: 'sibling' },
    spouse: { m: 'husband', f: 'wife', x: 'spouse' },
    monarch: { m: 'king', f: 'queen', x: 'monarch' },
    noble: { m: 'lord', f: 'lady', x: 'noble' },
    pronoun: { m: 'he', f: 'she', x: 'they' },
    possess: { m: 'his', f: 'her', x: 'their' }
  };
  const diagnostics = [];
  let requested = 'en';
  let activeCatalog = null;
  let pendingCatalog = null;
  let englishCatalogLoadState = 0;
  let englishCatalogCallbacks = [];
  let lastKey = '';
  let activeCurrency = null;
  let currencyOverride = false;
  let legacyCurrencyIcon = null;

  FBDATA.lang = FBDATA.lang || {};
  FB.locale = 'en';
  FB.LOCALES = LOCALES.slice();
  FB.I18N_CATALOG_SCHEMA = CATALOG_SCHEMA;
  FB.I18N_HASH_SCHEMA = HASH_SCHEMA;

  function own(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
  function plainObject(value) {
    if (!value || Object.prototype.toString.call(value) !== '[object Object]') return false;
    const proto = Object.getPrototypeOf ? Object.getPrototypeOf(value) : Object.prototype;
    return proto === Object.prototype || proto === null;
  }
  function integer(value) {
    return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
  }
  function safeInteger(value) {
    return integer(value) && Math.abs(value) <= 9007199254740991;
  }
  function onlyFields(obj, allowed) {
    for (const key in obj) if (own(obj, key) && !own(allowed, key)) return false;
    return true;
  }
  function currencyText(value, max, allowEmpty) {
    if (typeof value !== 'string' || value.length > max ||
      (!allowEmpty && !value.trim()) || /[<>\u0000-\u001f\u007f]/.test(value) ||
      /(?:javascript|vbscript|data):/i.test(value)) return null;
    return value;
  }
  function normalizeCurrency(raw) {
    if (!plainObject(raw) || !onlyFields(raw, CURRENCY_DEF_FIELDS)) return null;
    const id = currencyText(raw.id, 48, false);
    const label = currencyText(raw.label, 80, false);
    const icon = currencyText(raw.icon, 16, false);
    if (!id || !/^[A-Za-z0-9_.-]+$/.test(id) || !label || !icon ||
      !safeInteger(raw.smallestPerGold) || raw.smallestPerGold <= 0 ||
      !Array.isArray(raw.units) || raw.units.length < 1 || raw.units.length > 4) return null;
    const units = [];
    const ids = {};
    const values = {};
    let previous = Infinity;
    for (let i = 0; i < raw.units.length; i++) {
      const source = raw.units[i];
      if (!plainObject(source) || !onlyFields(source, CURRENCY_UNIT_FIELDS)) return null;
      const unitId = currencyText(source.id, 48, false);
      const symbol = currencyText(source.symbol, 24, true);
      const singular = currencyText(source.singular, 80, false);
      const plural = currencyText(source.plural, 80, false);
      if (!unitId || !/^[A-Za-z0-9_.-]+$/.test(unitId) || own(ids, unitId) ||
        !safeInteger(source.value) || source.value <= 0 ||
        own(values, String(source.value)) || source.value >= previous ||
        symbol === null || !singular || !plural ||
        (source.position !== 'before' && source.position !== 'after') ||
        typeof source.space !== 'boolean') return null;
      ids[unitId] = 1;
      values[String(source.value)] = 1;
      previous = source.value;
      units.push({
        id: unitId,
        value: source.value,
        symbol: symbol,
        singular: singular,
        plural: plural,
        position: source.position,
        space: source.space
      });
    }
    if (units[units.length - 1].value !== 1 ||
      (raw.showZeroMinor !== undefined && typeof raw.showZeroMinor !== 'boolean') ||
      (raw.maxUnits !== undefined && (!integer(raw.maxUnits) || raw.maxUnits <= 0))) {
      return null;
    }
    return {
      id: id,
      label: label,
      icon: icon,
      smallestPerGold: raw.smallestPerGold,
      units: units,
      showZeroMinor: raw.showZeroMinor === true,
      maxUnits: Math.min(units.length,
        raw.maxUnits === undefined ? units.length : raw.maxUnits)
    };
  }
  function copyCurrency(def) {
    const out = {
      id: def.id,
      label: def.label,
      icon: def.icon,
      smallestPerGold: def.smallestPerGold,
      units: [],
      showZeroMinor: def.showZeroMinor,
      maxUnits: def.maxUnits
    };
    for (let i = 0; i < def.units.length; i++) {
      const unit = def.units[i];
      out.units.push({
        id: unit.id,
        value: unit.value,
        symbol: unit.symbol,
        singular: unit.singular,
        plural: unit.plural,
        position: unit.position,
        space: unit.space
      });
    }
    return out;
  }
  const DEFAULT_CURRENCY = normalizeCurrency(FBDATA.currency);
  activeCurrency = copyCurrency(DEFAULT_CURRENCY);
  FBDATA.currency = copyCurrency(activeCurrency);

  FB.configureCurrency = function (raw, supplied, legacyIcon) {
    const normalized = supplied ? normalizeCurrency(raw) : copyCurrency(DEFAULT_CURRENCY);
    const valid = !!normalized;
    activeCurrency = normalized || copyCurrency(DEFAULT_CURRENCY);
    // Even an invalid explicit mod keeps its established built-in fallback.
    currencyOverride = !!supplied;
    legacyCurrencyIcon = !supplied && typeof legacyIcon === 'string' && legacyIcon
      ? legacyIcon : null;
    if (!supplied && typeof legacyIcon === 'string' && legacyIcon) {
      activeCurrency.icon = legacyIcon;
    }
    FBDATA.currency = copyCurrency(activeCurrency);
    return valid;
  };
  function presentationCurrency(raw) {
    if (!plainObject(raw)) return null;
    if (onlyFields(raw, { label:1, icon:1 })) {
      if (!currencyText(raw.label, 80, false) || !currencyText(raw.icon, 16, false)) return null;
      const def = copyCurrency(DEFAULT_CURRENCY);
      def.label = raw.label; def.icon = raw.icon;
      return def;
    }
    return normalizeCurrency(raw);
  }
  FB.currencyPresentationFaults = function (raw) {
    return raw === null || raw === undefined || presentationCurrency(raw) ? [] :
      ['currency needs a valid label and icon, or a complete currency definition.'];
  };
  function currencyFor(state) {
    if (currencyOverride) return activeCurrency;
    if (state === undefined) state = FB.state;
    const start = state && state.start;
    const geography = start && start.geography && FB.geography
      ? FB.geography(start.geography) : FB.activeGeography;
    const eraId = FB.campaignEra ? FB.campaignEra(state) : null;
    const era = eraId && FBDATA.eras[eraId];
    const def = presentationCurrency(geography && geography.currency) ||
      presentationCurrency(era && era.currency);
    if (!def) return activeCurrency;
    if (legacyCurrencyIcon) def.icon = legacyCurrencyIcon;
    return def;
  }
  FB.currencyDef = function (state) { return copyCurrency(currencyFor(state)); };
  FB.currencyLabel = function (state) { return FB.L(currencyFor(state).label); };
  function moneyStyle(opts) {
    if (typeof opts === 'string') return opts;
    return opts && opts.style ? opts.style : 'compact';
  }
  function compactUnit(number, unit, omitSymbol) {
    if (omitSymbol || !unit.symbol) return String(number);
    const gap = unit.space ? ' ' : '';
    return unit.position === 'before'
      ? unit.symbol + gap + number
      : number + gap + unit.symbol;
  }
  FB.money = function (amount, opts) {
    const currency = currencyFor(opts && typeof opts === 'object' ? opts.state : undefined);
    const style = moneyStyle(opts);
    if (style === 'icon') return currency.icon;
    if (typeof amount !== 'number' || !isFinite(amount)) return '—';
    const total = Math.round(Math.abs(amount) * currency.smallestPerGold);
    if (opts && opts.exact && (total / currency.smallestPerGold !== Math.abs(amount) || total > 9007199254740991)) {
      return FB.T('{amount} {currency}', { amount:amount.toLocaleString(FB.locale, { maximumSignificantDigits:21 }),
        currency:FB.L(currency.label) });
    }
    if (!isFinite(total) || total > 9007199254740991) return '—';
    let terms = [];
    let remainder = total;
    let started = false;
    for (let i = 0; i < currency.units.length; i++) {
      const unit = currency.units[i];
      const count = Math.floor(remainder / unit.value);
      remainder -= count * unit.value;
      const largestZero = total === 0 && i === 0;
      const zeroMinor = currency.showZeroMinor && started;
      if (!count && !largestZero && !zeroMinor) continue;
      started = started || count > 0 || largestZero;
      terms.push({ index:i, count:count });
    }
    if (!terms.length) {
      terms.push({ index:currency.units.length - 1, count:0 });
    }
    if (terms.length > currency.maxUnits) {
      let represented = 0;
      for (let i = 0; i < currency.maxUnits; i++) {
        represented += terms[i].count * currency.units[terms[i].index].value;
      }
      if (represented === total) {
        terms = terms.slice(0, currency.maxUnits);
      } else {
        const exact = terms.slice(0, currency.maxUnits - 1);
        let consumed = 0;
        for (let i = 0; i < exact.length; i++) {
          consumed += exact[i].count * currency.units[exact[i].index].value;
        }
        exact.push({
          index:currency.units.length - 1,
          count:total - consumed
        });
        terms = exact;
      }
    }
    const parts = [];
    for (let i = 0; i < terms.length; i++) {
      const term = terms[i];
      const unit = currency.units[term.index];
      const count = term.count;
      if (style === 'long') {
        const name = FB.L(count === 1 ? unit.singular : unit.plural);
        parts.push(count + ' ' + name);
      } else {
        const omitPrimary = !!(opts && opts.omitPrimarySymbol && term.index === 0);
        parts.push(compactUnit(count, unit, omitPrimary));
      }
    }
    return (amount < 0 && total ? '−' : '') + parts.join(' ');
  };
  /* Players see one minus sign, −. minusSigns writes it before each negative
     amount of a finished text and leaves every other hyphen alone. */
  FB.minusSigns = function (text) {
    const value = String(text);
    return value.indexOf('-') < 0 ? value : value.replace(/(^|[\s(+])-(?=\d)/g, '$1−');
  };
  /* A change with its sign: +5, −5 or 0. Round the value before passing it. */
  FB.signedNumber = function (value) {
    const amount = Number(value) || 0;
    return (amount > 0 ? '+' : '') + FB.minusSigns(amount);
  };
  function localeDef(code) {
    for (let i = 0; i < LOCALES.length; i++) if (LOCALES[i].code === code) return LOCALES[i];
    return null;
  }
  function devMode() {
    return location && location.search && /(?:\?|&)i18nDev=1(?:&|$)/.test(location.search);
  }
  function note(kind, key, detail) {
    if (diagnostics.length >= 250) return;
    diagnostics.push({ kind: kind, key: key || '', detail: detail || '' });
  }
  function stable(value) {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) {
      const bits = [];
      for (let i = 0; i < value.length; i++) bits.push(stable(value[i]));
      return '[' + bits.join(',') + ']';
    }
    const keys = Object.keys(value).sort();
    const out = [];
    for (let j = 0; j < keys.length; j++) out.push(JSON.stringify(keys[j]) + ':' + stable(value[keys[j]]));
    return '{' + out.join(',') + '}';
  }
  function tokensOfRecord(record) {
    const found = {};
    function add(value) {
      if (typeof value === 'string') {
        let m;
        TOKEN_RX.lastIndex = 0;
        while ((m = TOKEN_RX.exec(value))) found[m[1]] = 1;
      } else if (value && typeof value === 'object') {
        for (const key in value) if (own(value, key)) add(value[key]);
      }
    }
    add(record);
    return Object.keys(found).sort();
  }
  function tokenInstancesOfRecord(record) {
    const found = [];
    function add(value) {
      if (typeof value === 'string') {
        let m;
        TOKEN_RX.lastIndex = 0;
        while ((m = TOKEN_RX.exec(value))) found.push(m[1]);
      } else if (value && typeof value === 'object') {
        for (const key in value) if (own(value, key)) add(value[key]);
      }
    }
    add(record);
    return found.sort();
  }
  function canonical(record) {
    return stable({
      schema: HASH_SCHEMA,
      record: record,
      tokens: tokensOfRecord(record)
    });
  }
  function hashString(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function sourceHash(record) {
    return 'h' + HASH_SCHEMA + '-' + hashString(canonical(plainRecord(record)));
  }
  function sourceKey(text) { return 'src.' + hashString(String(text)); }
  function plainRecord(source) {
    if (source && typeof source === 'object') {
      if (typeof source.text === 'string') return { text: source.text };
      if (source.forms) return { forms: source.forms };
    }
    return { text: String(source === undefined || source === null ? '' : source) };
  }
  function validLeaf(value, depth) {
    depth = depth || 0;
    if (depth > 1) return false;
    if (typeof value === 'string') return true;
    if (!value || typeof value !== 'object') return false;
    if (value.select !== 'plural' && value.select !== 'value') return false;
    if (typeof value.param !== 'string' || !value.param || !value.cases || typeof value.cases !== 'object') return false;
    if (!own(value.cases, 'other')) return false;
    for (const key in value.cases) {
      if (!own(value.cases, key)) continue;
      const child = value.cases[key];
      if (typeof child !== 'string') {
        if (!child || typeof child !== 'object' || child.select === undefined) return false;
        for (const nested in child.cases || {}) {
          if (own(child.cases, nested) && typeof child.cases[nested] !== 'string') return false;
        }
        if (!validLeaf(child, depth + 1)) return false;
      }
    }
    return true;
  }
  function validEntry(entry) {
    if (!entry || typeof entry !== 'object') return false;
    if (typeof entry.text === 'string') return entry.forms === undefined;
    return entry.text === undefined && validLeaf(entry.forms);
  }
  const PLURAL_CASES = {
    zero: 1, one: 1, two: 1, few: 1, many: 1, other: 1
  };
  function alignedRecords(source, translated, leafCheck) {
    const sourceRecord = plainRecord(source);
    const targetRecord = plainRecord(translated);
    if (typeof sourceRecord.text === 'string') {
      return typeof targetRecord.text === 'string' &&
        leafCheck(sourceRecord.text, targetRecord.text);
    }
    if (!sourceRecord.forms || !targetRecord.forms) return false;
    function alignedLeaf(sourceLeaf, targetLeaf, depth) {
      if (typeof sourceLeaf === 'string') {
        return typeof targetLeaf === 'string' && leafCheck(sourceLeaf, targetLeaf);
      }
      if (!sourceLeaf || !targetLeaf || typeof sourceLeaf !== 'object' ||
        typeof targetLeaf !== 'object' || depth > 1 ||
        sourceLeaf.select !== targetLeaf.select ||
        sourceLeaf.param !== targetLeaf.param ||
        !sourceLeaf.cases || !targetLeaf.cases) return false;
      const sourceCases = sourceLeaf.cases;
      const targetCases = targetLeaf.cases;
      for (const sourceCase in sourceCases) {
        if (!own(sourceCases, sourceCase)) continue;
        if (!own(targetCases, sourceCase) ||
          !alignedLeaf(sourceCases[sourceCase], targetCases[sourceCase], depth + 1)) {
          return false;
        }
      }
      for (const targetCase in targetCases) {
        if (!own(targetCases, targetCase) || own(sourceCases, targetCase)) continue;
        /* A target language may require CLDR plural categories that English
           does not select. Their source contract is English's `other` form.
           Exact-value selectors may not invent semantic cases. */
        if (sourceLeaf.select !== 'plural' || !own(PLURAL_CASES, targetCase) ||
          !alignedLeaf(sourceCases.other, targetCases[targetCase], depth + 1)) {
          return false;
        }
      }
      return true;
    }
    return alignedLeaf(sourceRecord.forms, targetRecord.forms, 0);
  }
  function leafShape(value) {
    if (typeof value === 'string') return 'text';
    if (!value || typeof value !== 'object') return 'invalid';
    const keys = Object.keys(value.cases || {}).sort();
    const cases = [];
    for (let i = 0; i < keys.length; i++) {
      cases.push([keys[i], leafShape(value.cases[keys[i]])]);
    }
    return [value.select, value.param, cases];
  }
  function recordShape(record) {
    const plain = plainRecord(record);
    return typeof plain.text === 'string'
      ? ['record-text']
      : ['record-forms', leafShape(plain.forms)];
  }
  function sameShape(source, translated) {
    return alignedRecords(source, translated, function () { return true; });
  }
  function pluralCategory(catalog, n) {
    if (catalog && typeof catalog.pluralCategory === 'function') {
      const result = catalog.pluralCategory(Math.abs(Number(n)));
      if (/^(?:zero|one|two|few|many|other)$/.test(result)) return result;
    }
    return Math.abs(Number(n)) === 1 ? 'one' : 'other';
  }
  function selectLeaf(leaf, params, catalog, depth) {
    if (typeof leaf === 'string') return leaf;
    if (!validLeaf(leaf) || depth > 1) return '';
    const value = params ? params[leaf.param] : undefined;
    const choice = leaf.select === 'plural'
      ? pluralCategory(catalog, value)
      : String(value === undefined || value === null ? 'other' : value);
    const next = own(leaf.cases, choice) ? leaf.cases[choice] : leaf.cases.other;
    return selectLeaf(next, params, catalog, depth + 1);
  }
  /* scope { state, viewer } resolves lexicon terms for that viewer; without
     it terms resolve for the live game's player. */
  function renderRecord(record, params, catalog, scope) {
    const text = record.forms ? selectLeaf(record.forms, params || {}, catalog, 0) : record.text;
    return FB.minusSigns(FB.tsub(text, params, scope));
  }
  function displayMessageParams(params, context) {
    const out = {};
    const state = context && context.state;
    const viewer = context && context.viewer;
    for (const key in (params || {})) {
      if (!own(params, key)) continue;
      const value = params[key];
      if (value && typeof value === 'object' && value.$realmName && FB.renderRealmNameSnapshot) {
        out[key] = FB.renderRealmNameSnapshot(value.$realmName);
      } else if (value && typeof value === 'object' && value.$item &&
        value.$item.defId && FB.itemNameFromSnapshot) {
        out[key] = state
          ? FB.itemNameFromSnapshot(state, viewer, value.$item)
          : value.$item.defId;
        const idef = FBDATA.items && FBDATA.items[value.$item.defId];
        if (idef && value.icon) {
          out[key] = (idef.icon || '') + (idef.icon ? ' ' : '') + out[key];
        }
      } else if (value && typeof value === 'object' && value.$data && value.id) {
        const tables = {
          item: FBDATA.items, building: FBDATA.buildings, fort:FBDATA.fortLevels,
          holding: FBDATA.holdings,
          plot: FBDATA.plots, tech: FBDATA.tech,
          justiceSentence:FBDATA.justiceSentences, legalTradition:FBDATA.legalTraditions,
          techDomain:FBDATA.techDomains, techTradition:FBDATA.techTraditions,
          trait: FBDATA.traits,
          modifier: FBDATA.modifiers,
          ailment: FBDATA.ailments, culture: FBDATA.cultures,
          cultureTradition:FBDATA.cultureTraditions, religion:FBDATA.religions,
          career: FBDATA.careers, position: FBDATA.positions, schooling: FBDATA.schooling,
          enterprise: FBDATA.enterprises, householdStandard:FBDATA.householdStandards,
          marketGood:FBDATA.marketGoods,
          marketEndowment:FBDATA.marketEndowmentTypes,
          localCouncilMotion:FBDATA.localCouncilMotions,
          feudalServiceCharter:FBDATA.feudalServiceCharters,
          travelPurpose: FBDATA.travelPurposes,
          election:FBDATA.elections, privilege:FBDATA.privileges,
          collectiveDemand:FBDATA.collectiveDemands,
          unitClass:FBDATA.unitClasses, policy:FBDATA.policies,
          tenureArchetype:FBDATA.tenureArchetypes, tenureDuty:FBDATA.tenureDuties,
          tenureRight:FBDATA.tenureRights
        };
        const def = value.$data === 'religion' && FB.religionOf
          ? FB.religionOf(value.id, state)
          : (tables[value.$data] && tables[value.$data][value.id]);
        out[key] = def && state
          ? (value.$data === 'religion' && FB.faithDataText
            ? FB.faithDataText(state, viewer, value.id, value.path || 'name', {})
            : FB.dataText(state, viewer, value.$data, value.id, def,
              value.path || 'name', {}))
          : value.id;
        if (value.transform === 'lower') out[key] = String(out[key]).toLowerCase();
        if (def && value.icon) out[key] = (def.icon || '') + (def.icon ? ' ' : '') + out[key];
      } else if (value && typeof value === 'object' && value.$message &&
        typeof value.$message.key === 'string') {
        out[key] = FB.renderMessage(value.$message, context || {});
      } else if (value && typeof value === 'object' && value.$title) {
        out[key] = FB.renderTitleSnapshot(value.$title);
      } else {
        out[key] = value;
      }
    }
    return out;
  }
  function sameTokens(source, translated) {
    return alignedRecords(source, translated, function (sourceLeaf, targetLeaf) {
      return stable(tokenInstancesOfRecord(sourceLeaf)) ===
        stable(tokenInstancesOfRecord(targetLeaf));
    });
  }
  function emojiList(record) {
    const text = stable(plainRecord(record));
    const base = '(?:[\\u2600-\\u27BF]|[\\uD83C-\\uDBFF][\\uDC00-\\uDFFF])';
    const found = text.match(new RegExp(base +
      '(?:[\\uFE0E\\uFE0F]|[\\uD83C][\\uDFFB-\\uDFFF]|\\u200D' + base + ')*', 'g')) || [];
    return found.sort().join('');
  }
  function sameEmoji(source, translated) {
    return alignedRecords(source, translated, function (sourceLeaf, targetLeaf) {
      return emojiList(sourceLeaf) === emojiList(targetLeaf);
    });
  }
  function pseudoText(text) {
    const map = {
      A: 'Å', B: 'Ɓ', C: 'Ç', D: 'Ð', E: 'Ë', F: 'Ƒ', G: 'Ğ', H: 'Ħ', I: 'Ï',
      J: 'Ĵ', K: 'Ķ', L: 'Ŀ', M: 'M', N: 'Ñ', O: 'Ö', P: 'Þ', Q: 'Q', R: 'Ŕ',
      S: 'Š', T: 'Ŧ', U: 'Ü', V: 'V', W: 'Ŵ', X: 'X', Y: 'Ÿ', Z: 'Ž',
      a: 'å', b: 'ƀ', c: 'ç', d: 'ð', e: 'ë', f: 'ƒ', g: 'ğ', h: 'ħ', i: 'ï',
      j: 'ĵ', k: 'ķ', l: 'ŀ', m: 'm', n: 'ñ', o: 'ö', p: 'þ', q: 'q', r: 'ŕ',
      s: 'š', t: 'ŧ', u: 'ü', v: 'v', w: 'ŵ', x: 'x', y: 'ÿ', z: 'ž'
    };
    const chunks = String(text).split(/(\{(?:(?:money:(?:[A-Za-z_][A-Za-z0-9_]*|[-+]?(?:\d+(?:\.\d+)?|\.\d+)))|(?:[Tt]erm:[a-z][a-z0-9_]*(?:\.(?:one|other|title))?)|(?:[A-Za-z_][A-Za-z0-9_]*))\})/g);
    for (let i = 0; i < chunks.length; i += 2) {
      chunks[i] = chunks[i].replace(/[A-Za-z]/g, function (c) { return map[c] || c; });
    }
    const joined = chunks.join('');
    const expansion = new Array(Math.max(2, Math.round(joined.length * 0.3) + 1)).join('~');
    return '⟦' + joined + ' ' + expansion + '⟧';
  }
  function pseudoRecord(source) {
    function walk(value, key) {
      if (typeof value === 'string') {
        return key === 'select' || key === 'param' ? value : pseudoText(value);
      }
      const out = {};
      for (const childKey in value) {
        if (own(value, childKey)) out[childKey] = walk(value[childKey], childKey);
      }
      return out;
    }
    return walk(source, '');
  }
  function translatedEntry(key, source) {
    lastKey = key;
    if (!activeCatalog || FB.locale === 'en') return null;
    if (activeCatalog.pseudo) return pseudoRecord(source);
    const entry = activeCatalog.entries && activeCatalog.entries[key];
    if (!entry) return null;
    if (!validEntry(entry)) { note('invalid', key, 'record shape'); return null; }
    if (!sameShape(source, entry)) { note('invalid', key, 'selector shape'); return null; }
    const expected = sourceHash(source);
    if (entry.hash !== expected) { note('stale', key, entry.hash || 'missing hash'); return null; }
    if (!sameTokens(source, entry)) { note('tokens', key, 'placeholder mismatch'); return null; }
    if (!sameEmoji(source, entry)) { note('emoji', key, 'emoji mismatch'); return null; }
    return entry;
  }
  function lookup(key, source) {
    const record = plainRecord(source);
    /* English: both translatedEntry calls and the missing-note are provably
       dead for this locale — skip the source-alias hash work entirely */
    if (FB.locale === 'en') { lastKey = key; return record; }
    const translated = translatedEntry(key, record);
    if (translated) return translated;
    /* Generated source aliases let repeated display text share one translation
       while owner-aware event/data keys remain the preferred stable identity. */
    const alias = sourceKey(record.text !== undefined ? record.text : stable(record.forms));
    if (alias !== key) {
      const viaSource = translatedEntry(alias, record);
      if (viaSource) return viaSource;
    }
    if (FB.locale !== 'en') note('missing', key, '');
    return record;
  }
  function viewerChar(state, viewer) {
    if (!state) return null;
    if (viewer && typeof viewer === 'object') return viewer;
    if (typeof viewer === 'string' && state.chars) return state.chars[viewer] || null;
    return null;
  }
  function branchOf(state, viewer, value) {
    if (!value || typeof value !== 'object' || value.text !== undefined || value.forms) {
      return { branch: 'default', value: value };
    }
    const c = viewerChar(state, viewer);
    if (c && FB.faithBranch) return FB.faithBranch(state, c.religion, value);
    const rel = c && FB.religionOf ? FB.religionOf(c.religion, state) : null;
    const group = rel ? rel.group : 'default';
    return {
      branch: own(value, group) ? group : 'default',
      value: own(value, group) ? value[group] : value.default
    };
  }
  function getPath(obj, path) {
    if (!path) return obj;
    const parts = path.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length && cur != null; i++) cur = cur[parts[i]];
    return cur;
  }
  function displayParams(state, viewer, source, ctx) {
    const params = FB.textParams
      ? FB.textParams(state, viewer, source, ctx, false) : (ctx || {});
    /* Event and data text are rendered directly as well as through durable
       messages. Resolve typed data parameters on this path too; otherwise a
       live event turns a descriptor such as {$data:'privilege',...} into
       "[object Object]" before the modal can display it. */
    return displayMessageParams(params, { state:state, viewer:viewer });
  }
  function renderSource(state, viewer, key, source, ctx) {
    if (source === undefined || source === null) return '';
    const record = plainRecord(source);
    const params = displayParams(state, viewer, source, ctx);
    return renderRecord(lookup(key, record), params, activeCatalog,
      { state:state, viewer:viewer });
  }

  FB.i18nHash = function (record) { return sourceHash(plainRecord(record)); };
  FB.i18nSourceKey = sourceKey;
  FB.i18nDiagnostics = function () { return diagnostics.slice(); };
  FB.pluralCategory = function (locale, n) {
    const cat = locale === FB.locale ? activeCatalog : FBDATA.lang[locale];
    return pluralCategory(cat, n);
  };
  FB.tsub = function (text, params, scope) {
    if (typeof text !== 'string' || text.indexOf('{') < 0) return text;
    params = params || {};
    return text.replace(TOKEN_RX, function (whole, key) {
      if (key.indexOf('erm:') === 1 && (key.charAt(0) === 't' || key.charAt(0) === 'T')) {
        return FB.lexicon ? FB.lexicon.token(key.slice(5), key.charAt(0) === 'T', scope) : whole;
      }
      if (key.indexOf('money:') === 0) {
        const source = key.slice(6);
        if (MONEY_LITERAL_RX.test(source)) return FB.money(Number(source));
        if (!own(params, source)) return whole;
        return FB.money(params[source]);
      }
      const value = params[key];
      return value === undefined || value === null ? whole : String(value);
    });
  };
  FB.T = function (english, params) {
    const source = { text: String(english) };
    return renderRecord(lookup('ui:' + english, source), params || {}, activeCatalog);
  };
  FB.TC = function (context, english, params) {
    const key = 'ui@' + encodeURIComponent(String(context)) + ':' + english;
    return renderRecord(lookup(key, { text: String(english) }), params || {}, activeCatalog);
  };
  FB.L = function (english, params) {
    const source = { text: String(english) };
    return renderRecord(lookup(sourceKey(source.text), source), params || {}, activeCatalog);
  };
  FB.renderKey = function (key, englishRecord, params) {
    const source = plainRecord(englishRecord);
    return renderRecord(lookup(key, source), params || {}, activeCatalog);
  };
  FB.renderMessage = function (message, context) {
    if (!message || typeof message.key !== 'string') return '';
    const source = FB.englishMessage(message.key) || (FBDATA.lang.en && FBDATA.lang.en.entries &&
      FBDATA.lang.en.entries[message.key]);
    if (!source) { note('unknown-message', message.key, ''); return message.key; }
    const params = displayMessageParams(message.params || {}, context || {});
    return renderRecord(lookup(message.key, source), params, activeCatalog, context || null);
  };
  FB.newsText = function (entry, state, viewer) {
    if (!entry) return '';
    return entry.msg ? FB.renderMessage(entry.msg, { state: state, viewer: viewer }) : (entry.t || '');
  };
  FB.word = function (concept, features) {
    const words = (activeCatalog && activeCatalog.words) || {};
    const set = words[concept] || EN_WORDS[concept];
    if (!set) return concept;
    const value = features && (features.sex || features.value);
    const word = set[value] || set.x || set.other || set.m || concept;
    return activeCatalog && activeCatalog.pseudo ? pseudoText(word) : word;
  };
  FB.eventText = function (state, viewer, ev, path, ctx) {
    const selected = branchOf(state, viewer, getPath(ev, path));
    return renderSource(state, viewer,
      'event.' + ev.id + '.' + path + '.' + selected.branch, selected.value, ctx);
  };
  FB.eventMessage = function (state, viewer, ev, path, ctx) {
    const selected = branchOf(state, viewer, getPath(ev, path));
    const key = 'event.' + ev.id + '.' + path + '.' + selected.branch;
    const params = FB.textParams
      ? FB.textParams(state, viewer, selected.value, ctx, true)
      : (ctx || {});
    FB.registerMessage(key, plainRecord(selected.value));
    return FB.message(key, params);
  };
  FB.dataText = function (state, viewer, kind, id, def, path, ctx) {
    const relabel = FB.lexicon && FB.lexicon.label(state, viewer, kind, id, path);
    if (relabel !== null && relabel !== undefined) return relabel;
    const selected = branchOf(state, viewer, path ? getPath(def, path) : def);
    const suffix = path ? '.' + path : '';
    return renderSource(state, viewer,
      kind + '.' + id + suffix + '.' + selected.branch, selected.value, ctx);
  };
  FB.formatSource = function (state, viewer, source, ctx) {
    const selected = branchOf(state, viewer, source);
    const raw = selected.value;
    const key = sourceKey(typeof raw === 'string' ? raw : stable(raw));
    return renderSource(state, viewer, key, raw, ctx);
  };

  function validateCatalog(catalog, code) {
    if (!catalog || catalog.schema !== CATALOG_SCHEMA || catalog.code !== code ||
      typeof catalog.name !== 'string' || !/^(?:ltr|rtl)$/.test(catalog.dir) ||
      !catalog.entries || typeof catalog.entries !== 'object' ||
      typeof catalog.pluralCategory !== 'function') return false;
    for (const key in catalog.entries) {
      if (own(catalog.entries, key) && !validEntry(catalog.entries[key])) return false;
    }
    return true;
  }
  function setDocumentMeta(code, dir) {
    document.documentElement.setAttribute('lang', code === 'qps' ? 'en-x-pseudo' : code);
    document.documentElement.setAttribute('dir', dir || 'ltr');
  }
  function useEnglish(reason) {
    if (reason) note('fallback', requested, reason);
    FB.locale = 'en';
    activeCatalog = FBDATA.lang.en || null;
    pendingCatalog = null;
    setDocumentMeta('en', 'ltr');
    try { localStorage.setItem(LANG_KEY, 'en'); } catch (e) { /* storage may be unavailable */ }
  }
  function applyStatic(root) {
    /* English is the committed source of truth: static index.html already holds
       correct English, using charset-safe HTML entities (&mdash;, &#9881;, …)
       for every non-ASCII glyph. Overwriting textContent with the raw data-i18n
       attribute value gains nothing for English, and when a host serves
       index.html as non-UTF-8 (itch.io does) it swaps that safe entity text for
       a mojibake raw literal — the em-dash/⚙ garble seen on the title screen.
       Skip English entirely, matching localizeTree/translateKnownText. */
    if (FB.locale === 'en') return;
    const scope = root || document;
    const nodes = scope.querySelectorAll('[data-i18n]');
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const source = el.getAttribute('data-i18n') || el.textContent;
      el.textContent = FB.T(source);
    }
    const attrs = [
      ['data-i18n-title', 'title'],
      ['data-i18n-placeholder', 'placeholder'],
      ['data-i18n-aria-label', 'aria-label']
    ];
    for (let a = 0; a < attrs.length; a++) {
      const list = scope.querySelectorAll('[' + attrs[a][0] + ']');
      for (let j = 0; j < list.length; j++) {
        const sourceAttr = list[j].getAttribute(attrs[a][0]) || list[j].getAttribute(attrs[a][1]);
        list[j].setAttribute(attrs[a][1], FB.T(sourceAttr));
      }
    }
  }
  FB.localizeDocument = applyStatic;

  const knownTranslationCache = Object.create ? Object.create(null) : {};
  let translatedExactValues = null;
  function isTranslatedOutput(source) {
    if (!activeCatalog || activeCatalog.pseudo) return false;
    if (!translatedExactValues) {
      translatedExactValues = Object.create ? Object.create(null) : {};
      function add(value, key) {
        if (typeof value === 'string') {
          if (key !== 'select' && key !== 'param') translatedExactValues[value] = 1;
        } else if (value && typeof value === 'object') {
          for (const child in value) {
            if (own(value, child) && child !== 'hash') add(value[child], child);
          }
        }
      }
      for (const key in activeCatalog.entries) {
        if (own(activeCatalog.entries, key)) add(activeCatalog.entries[key], '');
      }
    }
    return own(translatedExactValues, source);
  }
  function knownTranslation(source) {
    if (own(knownTranslationCache, source)) return knownTranslationCache[source];
    /* Explicitly localized output can share spelling with another English
       source. Do not feed it through the legacy exact-node pass a second time. */
    if (isTranslatedOutput(source)) return null;
    const entries = FBDATA.lang.en && FBDATA.lang.en.entries;
    const key = sourceKey(source);
    const record = entries && entries[key];
    if (!record || record.text !== source) return null;
    const translated = renderRecord(lookup(key, { text: source }), {}, activeCatalog);
    knownTranslationCache[source] = translated;
    return translated;
  }
  function translateKnownText(text) {
    if (FB.locale === 'en' || typeof text !== 'string' || !text) return text;
    const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
    const core = match ? match[2] : text;
    const exact = knownTranslation(core);
    if (exact !== null) return (match ? match[1] : '') + exact + (match ? match[3] : '');
    return text;
  }
  FB.translateKnown = function (text) { return translateKnownText(text); };
  FB.localizeTree = function (root) {
    if (!root || FB.locale === 'en') return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) textNodes.push(node);
    for (let i = 0; i < textNodes.length; i++) {
      const parent = textNodes[i].parentNode;
      if (!parent || /^(?:SCRIPT|STYLE|TEXTAREA)$/.test(parent.nodeName) ||
        (parent.closest && parent.closest('[data-i18n-ignore]'))) continue;
      textNodes[i].nodeValue = translateKnownText(textNodes[i].nodeValue);
    }
    const attrs = ['title', 'placeholder', 'aria-label'];
    const elements = root.querySelectorAll ? root.querySelectorAll('*') : [];
    for (let e = 0; e < elements.length; e++) {
      if (elements[e].closest && elements[e].closest('[data-i18n-ignore]')) continue;
      for (let a = 0; a < attrs.length; a++) {
        if (elements[e].hasAttribute(attrs[a])) {
          elements[e].setAttribute(attrs[a],
            translateKnownText(elements[e].getAttribute(attrs[a])));
        }
      }
    }
  };

  FB.availableLocales = function () {
    return LOCALES.filter(function (loc) { return !loc.development || devMode(); });
  };
  FB.localeName = function (code) {
    const def = localeDef(code);
    return def ? def.name : code;
  };
  FB.localeStatus = function (code) {
    const def = localeDef(code);
    return def ? def.status : 'unknown';
  };
  function catalogUrl(file) {
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      return file + '?v=' + encodeURIComponent(FB.VERSION);
    }
    return file;
  }
  function loadCatalog(file, done) {
    const script = document.createElement('script');
    script.src = catalogUrl(file);
    script.onload = function () { done(true); };
    script.onerror = function () { done(false); };
    document.head.appendChild(script);
  }
  /* English normally renders from authored calls and avoids the generated
     source manifest. A reloaded durable message may predate every call that
     registers its source in this page session, so Chronicle can request the
     manifest once, without adding it to ordinary English boot. */
  FB.ensureEnglishCatalog = function (done) {
    const ready = FBDATA.lang.en && validateCatalog(FBDATA.lang.en, 'en');
    if (ready) {
      englishCatalogLoadState = 2;
      if (done) done(true);
      return true;
    }
    if (done) englishCatalogCallbacks.push(done);
    if (englishCatalogLoadState === 1) return false;
    if (englishCatalogLoadState === -1) {
      const failed = englishCatalogCallbacks.slice();
      englishCatalogCallbacks = [];
      for (let i = 0; i < failed.length; i++) failed[i](false);
      return false;
    }
    englishCatalogLoadState = 1;
    loadCatalog('data/lang_en.js', function (loaded) {
      const valid = !!(loaded && FBDATA.lang.en &&
        validateCatalog(FBDATA.lang.en, 'en'));
      englishCatalogLoadState = valid ? 2 : -1;
      if (valid && FB.locale === 'en') activeCatalog = FBDATA.lang.en;
      const callbacks = englishCatalogCallbacks.slice();
      englishCatalogCallbacks = [];
      for (let i = 0; i < callbacks.length; i++) callbacks[i](valid);
    });
    return false;
  };
  FB.loadSelectedLocale = function (done) {
    try { requested = localStorage.getItem(LANG_KEY) || 'en'; } catch (e) { requested = 'en'; }
    const def = localeDef(requested);
    if (!def || (def.development && !devMode())) {
      requested = 'en';
      try { localStorage.setItem(LANG_KEY, 'en'); } catch (e) { /* storage may be unavailable */ }
    }
    /* English rendering reads the authored source directly and the durable
       message registry owns opaque English fallbacks. Keep the generated
       2 MB validation manifest off the ordinary English startup path. Other
       locales still need it for exact source aliases and coverage checks. */
    if (requested === 'en') { pendingCatalog = null; done(true); return; }
    function loadRequested() {
      loadCatalog(localeDef(requested).file, function (loaded) {
        pendingCatalog = loaded ? FBDATA.lang[requested] || null : null;
        done(!!pendingCatalog);
      });
    }
    if (FBDATA.lang.en) { loadRequested(); return; }
    loadCatalog('data/lang_en.js', function (loaded) {
      if (!loaded || !FBDATA.lang.en) {
        pendingCatalog = null;
        done(false);
        return;
      }
      loadRequested();
    });
  };
  FB.finalizeLocale = function (loaded) {
    diagnostics.length = 0;
    if (requested === 'en') {
      FB.locale = 'en';
      activeCatalog = FBDATA.lang.en || null;
      setDocumentMeta('en', 'ltr');
    } else if (!loaded || !validateCatalog(pendingCatalog, requested)) {
      useEnglish(loaded ? 'catalog validation failed' : 'catalog failed to load');
    } else {
      FB.locale = requested;
      activeCatalog = pendingCatalog;
      setDocumentMeta(requested, activeCatalog.dir);
    }
    FB.i18nReport = FB.validateLocaleCoverage(FB.locale);
    const activeDef = localeDef(FB.locale);
    /* Preview catalogs deliberately remain selectable between translation
       runs. Their missing or stale records fall back one entry at a time in
       lookup(); only a locale advertised as supported is all-or-nothing. */
    if (FB.locale !== 'en' && activeDef && activeDef.status === 'supported' &&
      !FB.i18nReport.supported) {
      useEnglish('catalog coverage validation failed');
      FB.i18nReport = FB.validateLocaleCoverage('en');
    }
    applyStatic(document);
    return FB.locale;
  };
  FB.setLocale = function (code) {
    const def = localeDef(code);
    if (!def || (def.development && !devMode())) return false;
    try { localStorage.setItem(LANG_KEY, code); } catch (e) { return false; }
    /* A language change deliberately reloads every cached display surface.
       Preserve an active life first; autosave already excludes observe mode
       and dead states. */
    if (FB.state && FB.save && FB.save.autosave) FB.save.autosave();
    location.reload();
    return true;
  };
  FB.validateLocaleCoverage = function (code) {
    const source = FBDATA.lang.en && FBDATA.lang.en.entries ? FBDATA.lang.en.entries : {};
    const catalog = code === 'en' ? FBDATA.lang.en : FBDATA.lang[code];
    const report = {
      locale: code, total: 0, translated: 0, missing: [], stale: [],
      invalid: [], tokens: [], emoji: [], coverage: 0, supported: false
    };
    for (const key in source) {
      if (!own(source, key) || key.indexOf('meta.') === 0) continue;
      report.total++;
      if (code === 'en') { report.translated++; continue; }
      if (catalog && catalog.pseudo) { report.translated++; continue; }
      const entry = catalog && catalog.entries && catalog.entries[key];
      if (!entry) { report.missing.push(key); continue; }
      if (!validEntry(entry)) { report.invalid.push(key); continue; }
      if (!sameShape(source[key], entry)) { report.invalid.push(key); continue; }
      if (entry.hash !== sourceHash(source[key])) { report.stale.push(key); continue; }
      if (!sameTokens(source[key], entry)) { report.tokens.push(key); continue; }
      if (!sameEmoji(source[key], entry)) { report.emoji.push(key); continue; }
      report.translated++;
    }
    report.coverage = report.total ? report.translated / report.total : 1;
    const def = localeDef(code);
    report.supported = !!def && def.status === 'supported' && report.coverage === 1 &&
      !report.invalid.length && !report.tokens.length && !report.emoji.length && !report.stale.length;
    return report;
  };

  document.addEventListener('keydown', function (ev) {
    if (!devMode() || !ev.altKey || !ev.shiftKey || ev.key.toLowerCase() !== 'i') return;
    const text = lastKey || '(no localization lookup yet)';
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text);
    note('copied-key', text, '');
  });
})();
