// Deep provider dossiers: vocabulary, validation, and directory loader.
// Pure ESM, zero dependencies. Optional dossiers/{id}.json files are merged
// into /p/{id} at build time without bloating providers.json.

import fs from 'node:fs';
import path from 'node:path';

export const DOSSIER_VOCAB = {
  'sources.role': ['terms', 'privacy', 'dpa', 'retention', 'zdr', 'subprocessors', 'catalog', 'faq', 'other'],
  'sources.fetchMethod': ['native-md', 'keenable', 'firecrawl', 'browser', 'html'],
  'sources.status': ['active', 'dead', 'embedded'],
  'contractGaps.severity': ['conflict', 'gap', 'carve-out', 'undefined-term'],
  'subprocessors.listType': ['public', 'on-request', 'silent'],
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// keyPoints: 3-4 plain-English bullets for the brief page and the one-pager cards.
export const KEY_POINTS_MIN = 3;
export const KEY_POINTS_MAX = 4;
export const KEY_POINT_MAX_CHARS = 160;

function isHttpsUrl(value) {
  if (typeof value !== 'string' || !value) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && u.hostname.includes('.');
  } catch {
    return false;
  }
}

function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function checkKeys(obj, allowed, prefix, errors) {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) errors.push(`${prefix}: unexpected property "${key}"`);
  }
}

function checkOptionalStrings(obj, fields, prefix, errors) {
  for (const field of fields) {
    if (obj[field] !== undefined && typeof obj[field] !== 'string') {
      errors.push(`${prefix}.${field} must be a string`);
    }
  }
}

const ROOT_KEYS = new Set(['providerId', 'lastUpdated', 'summary', 'keyPoints', 'corporate', 'sources', 'matrix', 'contractGaps', 'subprocessors', 'relays', 'changelog']);
const CORPORATE_KEYS = new Set(['entity', 'jurisdiction', 'address', 'parentEntity', 'governingLaw', 'disputeResolution', 'euUkRep', 'privacyContact']);
const SOURCE_KEYS = new Set(['title', 'url', 'role', 'fetchMethod', 'effectiveDate', 'retrieved', 'status', 'notes']);
const MATRIX_KEYS = new Set(['label', 'processor', 'training', 'retention', 'zdr', 'hipaa', 'notes', 'sourceUrl']);
const GAP_KEYS = new Set(['topic', 'severity', 'summary', 'quote', 'contractSource', 'docSource']);
const SUBPROCESSOR_KEYS = new Set(['listType', 'url', 'noticeDays', 'count', 'summary', 'namedVendors']);
const RELAY_KEYS = new Set(['model', 'mode', 'operator', 'jurisdiction', 'notes', 'sourceUrl']);
const CHANGELOG_KEYS = new Set(['date', 'title', 'summary', 'sourceUrl', 'comparedTo', 'quotes']);
const QUOTE_KEYS = new Set(['label', 'text']);

export function validateDossier(dossier, { providerIds = null, filenameId = null } = {}) {
  const errors = [];
  if (!dossier || typeof dossier !== 'object' || Array.isArray(dossier)) {
    return ['dossier must be a JSON object'];
  }
  const id = typeof dossier.providerId === 'string' && dossier.providerId ? dossier.providerId : filenameId || '?';
  checkKeys(dossier, ROOT_KEYS, id, errors);

  if (!nonEmpty(dossier.providerId)) {
    errors.push(`${id}: missing providerId`);
  } else {
    if (filenameId && dossier.providerId !== filenameId) {
      errors.push(`${filenameId}: providerId (${dossier.providerId}) must match filename`);
    }
    if (providerIds && !providerIds.has(dossier.providerId)) {
      errors.push(`${id}: providerId does not exist in providers.json`);
    }
  }

  if (!ISO_DATE.test(dossier.lastUpdated ?? '')) {
    errors.push(`${id}: lastUpdated must be YYYY-MM-DD`);
  }
  if (!nonEmpty(dossier.summary)) {
    errors.push(`${id}: missing summary`);
  }

  if (dossier.keyPoints !== undefined) {
    const points = dossier.keyPoints;
    if (!Array.isArray(points)) {
      errors.push(`${id}: keyPoints must be an array`);
    } else {
      if (points.length < KEY_POINTS_MIN || points.length > KEY_POINTS_MAX) {
        errors.push(`${id}: keyPoints must have ${KEY_POINTS_MIN}-${KEY_POINTS_MAX} entries (has ${points.length})`);
      }
      points.forEach((p, i) => {
        if (!nonEmpty(p)) {
          errors.push(`${id}: keyPoints[${i}] must be a non-empty string`);
        } else if (p.trim().length > KEY_POINT_MAX_CHARS) {
          errors.push(`${id}: keyPoints[${i}] is ${p.trim().length} characters (max ${KEY_POINT_MAX_CHARS})`);
        }
      });
    }
  }

  if (!dossier.corporate || typeof dossier.corporate !== 'object' || Array.isArray(dossier.corporate)) {
    errors.push(`${id}: missing corporate object`);
  } else {
    checkKeys(dossier.corporate, CORPORATE_KEYS, `${id}: corporate`, errors);
    if (!nonEmpty(dossier.corporate.entity)) errors.push(`${id}: corporate.entity is required`);
    if (!nonEmpty(dossier.corporate.jurisdiction)) errors.push(`${id}: corporate.jurisdiction is required`);
    checkOptionalStrings(
      dossier.corporate,
      ['address', 'parentEntity', 'governingLaw', 'disputeResolution', 'euUkRep', 'privacyContact'],
      `${id}: corporate`,
      errors,
    );
  }

  if (!Array.isArray(dossier.sources) || dossier.sources.length === 0) {
    errors.push(`${id}: sources must be a non-empty array`);
  } else {
    dossier.sources.forEach((s, i) => {
      if (!s || typeof s !== 'object' || Array.isArray(s)) {
        errors.push(`${id}: sources[${i}] must be an object`);
        return;
      }
      checkKeys(s, SOURCE_KEYS, `${id}: sources[${i}]`, errors);
      if (!nonEmpty(s.title)) errors.push(`${id}: sources[${i}].title is required`);
      if (!isHttpsUrl(s.url)) errors.push(`${id}: sources[${i}].url must be an https URL`);
      if (!DOSSIER_VOCAB['sources.role'].includes(s.role)) {
        errors.push(`${id}: sources[${i}].role invalid (${s.role})`);
      }
      if (!DOSSIER_VOCAB['sources.fetchMethod'].includes(s.fetchMethod)) {
        errors.push(`${id}: sources[${i}].fetchMethod invalid (${s.fetchMethod})`);
      }
      if (!ISO_DATE.test(s.retrieved ?? '')) {
        errors.push(`${id}: sources[${i}].retrieved must be YYYY-MM-DD`);
      }
      if (s.status !== undefined && !DOSSIER_VOCAB['sources.status'].includes(s.status)) {
        errors.push(`${id}: sources[${i}].status invalid (${s.status})`);
      }
      checkOptionalStrings(s, ['effectiveDate', 'notes'], `${id}: sources[${i}]`, errors);
    });
  }

  if (!Array.isArray(dossier.matrix) || dossier.matrix.length === 0) {
    errors.push(`${id}: matrix must be a non-empty array`);
  } else {
    dossier.matrix.forEach((m, i) => {
      if (!m || typeof m !== 'object' || Array.isArray(m)) {
        errors.push(`${id}: matrix[${i}] must be an object`);
        return;
      }
      checkKeys(m, MATRIX_KEYS, `${id}: matrix[${i}]`, errors);
      if (!nonEmpty(m.label)) errors.push(`${id}: matrix[${i}].label is required`);
      if (!nonEmpty(m.training)) errors.push(`${id}: matrix[${i}].training is required`);
      if (!nonEmpty(m.retention)) errors.push(`${id}: matrix[${i}].retention is required`);
      checkOptionalStrings(m, ['processor', 'zdr', 'hipaa', 'notes'], `${id}: matrix[${i}]`, errors);
      if (m.sourceUrl !== undefined && !isHttpsUrl(m.sourceUrl)) {
        errors.push(`${id}: matrix[${i}].sourceUrl must be an https URL`);
      }
    });
  }

  if (dossier.contractGaps !== undefined) {
    if (!Array.isArray(dossier.contractGaps)) {
      errors.push(`${id}: contractGaps must be an array`);
    } else {
      dossier.contractGaps.forEach((g, i) => {
        if (!g || typeof g !== 'object' || Array.isArray(g)) {
          errors.push(`${id}: contractGaps[${i}] must be an object`);
          return;
        }
        checkKeys(g, GAP_KEYS, `${id}: contractGaps[${i}]`, errors);
        if (!nonEmpty(g.topic)) errors.push(`${id}: contractGaps[${i}].topic is required`);
        if (!DOSSIER_VOCAB['contractGaps.severity'].includes(g.severity)) {
          errors.push(`${id}: contractGaps[${i}].severity invalid (${g.severity})`);
        }
        if (!nonEmpty(g.summary)) errors.push(`${id}: contractGaps[${i}].summary is required`);
        checkOptionalStrings(g, ['quote'], `${id}: contractGaps[${i}]`, errors);
        if (g.contractSource !== undefined && !isHttpsUrl(g.contractSource)) {
          errors.push(`${id}: contractGaps[${i}].contractSource must be an https URL`);
        }
        if (g.docSource !== undefined && !isHttpsUrl(g.docSource)) {
          errors.push(`${id}: contractGaps[${i}].docSource must be an https URL`);
        }
      });
    }
  }

  if (dossier.subprocessors !== undefined) {
    const sp = dossier.subprocessors;
    if (!sp || typeof sp !== 'object' || Array.isArray(sp)) {
      errors.push(`${id}: subprocessors must be an object`);
    } else {
      checkKeys(sp, SUBPROCESSOR_KEYS, `${id}: subprocessors`, errors);
      if (!DOSSIER_VOCAB['subprocessors.listType'].includes(sp.listType)) {
        errors.push(`${id}: subprocessors.listType invalid (${sp.listType})`);
      }
      if (!nonEmpty(sp.summary)) errors.push(`${id}: subprocessors.summary is required`);
      if (sp.url !== undefined && !isHttpsUrl(sp.url)) errors.push(`${id}: subprocessors.url must be an https URL`);
      if (sp.noticeDays !== undefined && (!Number.isInteger(sp.noticeDays) || sp.noticeDays < 0)) {
        errors.push(`${id}: subprocessors.noticeDays must be a non-negative integer`);
      }
      if (sp.count !== undefined && (!Number.isInteger(sp.count) || sp.count < 0)) {
        errors.push(`${id}: subprocessors.count must be a non-negative integer`);
      }
      if (sp.namedVendors !== undefined && (!Array.isArray(sp.namedVendors) || sp.namedVendors.some((v) => !nonEmpty(v)))) {
        errors.push(`${id}: subprocessors.namedVendors must be an array of non-empty strings`);
      }
    }
  }

  if (dossier.relays !== undefined) {
    if (!Array.isArray(dossier.relays)) {
      errors.push(`${id}: relays must be an array`);
    } else {
      dossier.relays.forEach((r, i) => {
        if (!r || typeof r !== 'object' || Array.isArray(r)) {
          errors.push(`${id}: relays[${i}] must be an object`);
          return;
        }
        checkKeys(r, RELAY_KEYS, `${id}: relays[${i}]`, errors);
        if (!nonEmpty(r.model)) errors.push(`${id}: relays[${i}].model is required`);
        if (!nonEmpty(r.operator)) errors.push(`${id}: relays[${i}].operator is required`);
        if (!nonEmpty(r.jurisdiction)) errors.push(`${id}: relays[${i}].jurisdiction is required`);
        checkOptionalStrings(r, ['mode', 'notes'], `${id}: relays[${i}]`, errors);
        if (r.sourceUrl !== undefined && !isHttpsUrl(r.sourceUrl)) {
          errors.push(`${id}: relays[${i}].sourceUrl must be an https URL`);
        }
      });
    }
  }

  if (dossier.changelog !== undefined) {
    if (!Array.isArray(dossier.changelog)) {
      errors.push(`${id}: changelog must be an array`);
    } else {
      dossier.changelog.forEach((c, i) => {
        if (!c || typeof c !== 'object' || Array.isArray(c)) {
          errors.push(`${id}: changelog[${i}] must be an object`);
          return;
        }
        checkKeys(c, CHANGELOG_KEYS, `${id}: changelog[${i}]`, errors);
        if (!ISO_DATE.test(c.date ?? '')) errors.push(`${id}: changelog[${i}].date must be YYYY-MM-DD`);
        if (!nonEmpty(c.title)) errors.push(`${id}: changelog[${i}].title is required`);
        if (!nonEmpty(c.summary)) errors.push(`${id}: changelog[${i}].summary is required`);
        if (!isHttpsUrl(c.sourceUrl)) errors.push(`${id}: changelog[${i}].sourceUrl must be an https URL`);
        checkOptionalStrings(c, ['comparedTo'], `${id}: changelog[${i}]`, errors);
        if (c.quotes !== undefined) {
          if (!Array.isArray(c.quotes)) {
            errors.push(`${id}: changelog[${i}].quotes must be an array`);
          } else {
            c.quotes.forEach((q, qi) => {
              if (!q || typeof q !== 'object' || Array.isArray(q)) {
                errors.push(`${id}: changelog[${i}].quotes[${qi}] must be an object`);
                return;
              }
              checkKeys(q, QUOTE_KEYS, `${id}: changelog[${i}].quotes[${qi}]`, errors);
              if (!nonEmpty(q.text)) errors.push(`${id}: changelog[${i}].quotes[${qi}].text is required`);
              checkOptionalStrings(q, ['label'], `${id}: changelog[${i}].quotes[${qi}]`, errors);
            });
          }
        }
      });
    }
  }

  return errors;
}

export function loadDossiers(rootDir) {
  const dir = path.join(rootDir, 'dossiers');
  const map = new Map();
  if (!fs.existsSync(dir)) return map;
  const entries = fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.json'))
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const filenameId = entry.name.slice(0, -'.json'.length);
    const full = path.join(dir, entry.name);
    const data = JSON.parse(fs.readFileSync(full, 'utf-8'));
    map.set(filenameId, data);
  }
  return map;
}
