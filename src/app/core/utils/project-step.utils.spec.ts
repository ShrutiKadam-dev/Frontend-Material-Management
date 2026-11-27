import { describe, expect, it } from 'vitest';
import { ProjectStep } from '../models/project-step.model';
import {
  getStepTrackKey,
  hasPersistedStepId,
  isSameProjectStep,
  removeStepFromList,
  resolveStepEntityId,
} from './project-step.utils';

function makeStep(overrides: Partial<ProjectStep> = {}): ProjectStep {
  return {
    id: 1,
    project_id: 10,
    step_number: 9,
    step_name: 'Request for Quotation (RFQ)',
    description: 'RFQ',
    status: 'completed',
    progress_percentage: 100,
    completed_at: null,
    form_code: 'FORM_09_RFQ',
    data: null,
    remarks: [],
    ...overrides,
  };
}

describe('project-step.utils', () => {
  describe('hasPersistedStepId', () => {
    it('returns true only for positive finite numeric ids', () => {
      expect(hasPersistedStepId({ id: 1 })).toBe(true);
      expect(hasPersistedStepId({ id: 999 })).toBe(true);
      expect(hasPersistedStepId({ id: 0 })).toBe(false);
      expect(hasPersistedStepId({ id: -5 })).toBe(false);
      expect(hasPersistedStepId({ id: null })).toBe(false);
      expect(hasPersistedStepId(null)).toBe(false);
      expect(hasPersistedStepId(undefined)).toBe(false);
    });
  });

  describe('resolveStepEntityId', () => {
    it('prefers persisted id and falls back to positive step_number', () => {
      expect(resolveStepEntityId({ id: 42, step_number: 9 })).toBe(42);
      expect(resolveStepEntityId({ id: null, step_number: 9 })).toBe(9);
      expect(resolveStepEntityId({ id: 0, step_number: 5 })).toBe(5);
      expect(resolveStepEntityId({ id: null, step_number: 0 })).toBeNull();
      expect(resolveStepEntityId(null)).toBeNull();
    });
  });

  describe('isSameProjectStep', () => {
    it('matches by reference or persisted id, never by shared step_number', () => {
      const a = makeStep({ id: 101, step_number: 9 });
      const b = makeStep({ id: 102, step_number: 9 });
      const aClone = makeStep({ id: 101, step_number: 9 });

      expect(isSameProjectStep(a, a)).toBe(true);
      expect(isSameProjectStep(a, aClone)).toBe(true);
      expect(isSameProjectStep(a, b)).toBe(false);
    });

    it('matches legacy steps without ids only when matchLegacyWithoutId is enabled', () => {
      const a = makeStep({ id: null, step_number: 4, form_code: 'FORM_04_LTE' });
      const b = makeStep({ id: null, step_number: 4, form_code: 'FORM_04_LTE' });
      const c = makeStep({ id: null, step_number: 4, form_code: 'FORM_09_RFQ' });

      expect(isSameProjectStep(a, b)).toBe(false);
      expect(isSameProjectStep(a, b, { matchLegacyWithoutId: true })).toBe(true);
      expect(isSameProjectStep(a, c, { matchLegacyWithoutId: true })).toBe(false);
    });
  });

  describe('removeStepFromList', () => {
    it('removes only the targeted step object when multiple entries share step_number', () => {
      const rfq1 = makeStep({ id: 101, step_number: 9 });
      const rfq2 = makeStep({ id: 102, step_number: 9 });
      const rfq3 = makeStep({ id: 103, step_number: 9 });

      const afterFirst = removeStepFromList([rfq1, rfq2, rfq3], rfq1);
      expect(afterFirst).toEqual([rfq2, rfq3]);

      const afterSecond = removeStepFromList(afterFirst, rfq2);
      expect(afterSecond).toEqual([rfq3]);

      const afterThird = removeStepFromList(afterSecond, rfq3);
      expect(afterThird).toEqual([]);
    });

    it('removes only the matching id when target is numeric and does not match sibling step_number', () => {
      const rfqA = makeStep({ id: 9, step_number: 9 });
      const rfqB = makeStep({ id: 10, step_number: 9 });
      const rfqC = makeStep({ id: 11, step_number: 9 });

      const remaining = removeStepFromList([rfqA, rfqB, rfqC], 9, { editingStep: rfqA });
      expect(remaining).toEqual([rfqB, rfqC]);
    });

    it('removes only the edited unsaved card when multiple cards have null id and step_number 0', () => {
      const c1 = makeStep({ id: null, step_number: 0 });
      const c2 = makeStep({ id: null, step_number: 0 });
      const c3 = makeStep({ id: null, step_number: 0 });

      const remaining = removeStepFromList([c1, c2, c3], 0, { editingStep: c2 });
      expect(remaining).toEqual([c1, c3]);
    });
  });

  describe('getStepTrackKey', () => {
    it('returns numeric id when persisted and object reference otherwise', () => {
      const persisted = makeStep({ id: 55 });
      const unsaved = makeStep({ id: null });

      expect(getStepTrackKey(persisted)).toBe(55);
      expect(getStepTrackKey(unsaved)).toBe(unsaved);
    });
  });
});
