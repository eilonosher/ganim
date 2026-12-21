// DEV-only QA personas and presets for the multi-device manual testing screen (qa.html).
// Hard-blocked from ever running in production (gan-tiyulim-db).
import { resolveEnv, PROD_PROJECT_ID } from './env-config.js';

export const DEV_QA_ORGS = Object.freeze([
  { oid: 'devganalon01', name: 'מעון בדיקות אלון (DEV)', short: 'מעון אלון' },
  { oid: 'devganrimon2', name: 'מעון בדיקות רימון (DEV)', short: 'מעון רימון' },
]);

export const DEV_QA_PERSONAS = Object.freeze([
  {
    id: 'officer',
    kind: 'officer',
    roleLabel: 'קב"ט',
    label: 'קב"ט בדיקה (2 גנים)',
    group: 'קב"ט — מועצת דוגמה',
    email: 'kabat.dev@ganim-dev.test',
    password: 'DevPass123!',
  },
  {
    id: 'manager_alon',
    kind: 'manager',
    roleLabel: 'מנהלת',
    label: 'מנהלת — מעון אלון',
    group: 'מעון בדיקות אלון',
    oid: 'devganalon01',
    email: 'manager.dev@ganim-dev.test',
    password: 'DevPass123!',
  },
  {
    id: 'teacher_alon_1',
    kind: 'teacher',
    roleLabel: 'גננת',
    label: 'רינה — מעון אלון',
    group: 'מעון בדיקות אלון',
    oid: 'devganalon01',
    code: 'devrina1',
    name: 'רינה (בדיקה)',
  },
  {
    id: 'teacher_alon_2',
    kind: 'teacher',
    roleLabel: 'גננת',
    label: 'דנה — מעון אלון',
    group: 'מעון בדיקות אלון',
    oid: 'devganalon01',
    code: 'devdana2',
    name: 'דנה (בדיקה)',
  },
  {
    id: 'teacher_alon_3',
    kind: 'teacher',
    roleLabel: 'גננת',
    label: 'יעל — מעון אלון',
    group: 'מעון בדיקות אלון',
    oid: 'devganalon01',
    code: 'devyael3',
    name: 'יעל (בדיקה)',
  },
  {
    id: 'manager_rimon',
    kind: 'manager',
    roleLabel: 'מנהלת',
    label: 'מנהלת — מעון רימון',
    group: 'מעון בדיקות רימון',
    oid: 'devganrimon2',
    email: 'manager2.dev@ganim-dev.test',
    password: 'DevPass123!',
  },
  {
    id: 'teacher_rimon_1',
    kind: 'teacher',
    roleLabel: 'גננת',
    label: 'מיכל — מעון רימון',
    group: 'מעון בדיקות רימון',
    oid: 'devganrimon2',
    code: 'devmich4',
    name: 'מיכל (בדיקה)',
  },
  {
    id: 'teacher_rimon_2',
    kind: 'teacher',
    roleLabel: 'גננת',
    label: 'נועה — מעון רימון',
    group: 'מעון בדיקות רימון',
    oid: 'devganrimon2',
    code: 'devnoa05',
    name: 'נועה (בדיקה)',
  },
  {
    id: 'teacher_rimon_3',
    kind: 'teacher',
    roleLabel: 'גננת',
    label: 'טלי — מעון רימון',
    group: 'מעון בדיקות רימון',
    oid: 'devganrimon2',
    code: 'devtali6',
    name: 'טלי (בדיקה)',
  },
]);

export const DEV_QA_DEFAULT_SLOTS = Object.freeze(['officer', 'manager_alon', 'teacher_alon_1']);

export const DEV_QA_PRESETS = Object.freeze([
  { id: 'alon', label: 'אלון: קב"ט + מנהלת + רינה', slots: ['officer', 'manager_alon', 'teacher_alon_1'] },
  { id: 'rimon', label: 'רימון: קב"ט + מנהלת + מיכל', slots: ['officer', 'manager_rimon', 'teacher_rimon_1'] },
  { id: 'teachers_alon', label: '3 גננות באלון', slots: ['teacher_alon_1', 'teacher_alon_2', 'teacher_alon_3'] },
  { id: 'teachers_rimon', label: '3 גננות ברימון', slots: ['teacher_rimon_1', 'teacher_rimon_2', 'teacher_rimon_3'] },
  { id: 'boards', label: 'קב"ט + 2 מנהלות', slots: ['officer', 'manager_alon', 'manager_rimon'] },
]);

export function getPersona(id) {
  return DEV_QA_PERSONAS.find(p => p.id === id) || null;
}

export function isDevQaAllowed(hostname = (typeof location !== 'undefined' ? location.hostname : 'localhost')) {
  const env = resolveEnv(hostname);
  return !env.isProd && env.firebase?.projectId !== PROD_PROJECT_ID;
}
