import { ProjectStep } from '../models/project-step.model';

export interface StepIdentityOptions {
  /**
   * When true, two steps that both lack a persisted database ID are matched
   * by `(step_number, form_code)` — used for legacy pipeline steps without IDs.
   * Keep false for multi-entry form lists where multiple records share `step_number`.
   */
  matchLegacyWithoutId?: boolean;
}

export interface RemoveStepOptions extends StepIdentityOptions {
  /**
   * The exact step object currently being edited (when deletion is triggered from
   * a child dialog that only emits a numeric ID).
   */
  editingStep?: ProjectStep | null;
}

/**
 * Returns true if the step has a valid, persisted positive numeric ID.
 */
export function hasPersistedStepId(
  step: Pick<ProjectStep, 'id'> | null | undefined,
): step is Pick<ProjectStep, 'id'> & { id: number } {
  return (
    step?.id !== null &&
    step?.id !== undefined &&
    typeof step.id === 'number' &&
    !Number.isNaN(step.id) &&
    step.id > 0
  );
}

/**
 * Resolves the canonical numeric identifier to use for backend API calls.
 * Prefers the persisted primary `id`; falls back to a positive `step_number` only
 * when no `id` exists.
 */
export function resolveStepEntityId(
  step: Pick<ProjectStep, 'id' | 'step_number'> | null | undefined,
): number | null {
  if (!step) return null;
  if (hasPersistedStepId(step)) {
    return step.id;
  }
  if (
    typeof step.step_number === 'number' &&
    !Number.isNaN(step.step_number) &&
    step.step_number > 0
  ) {
    return step.step_number;
  }
  return null;
}

/**
 * Determines whether two `ProjectStep` references represent the same record.
 * Never equates two records with distinct persisted IDs merely because they
 * share the same `step_number`.
 */
export function isSameProjectStep(
  a: ProjectStep | null | undefined,
  b: ProjectStep | null | undefined,
  options?: StepIdentityOptions,
): boolean {
  if (!a || !b) return false;
  if (a === b) return true;

  const aHasId = hasPersistedStepId(a);
  const bHasId = hasPersistedStepId(b);
  if (aHasId && bHasId) {
    return a.id === b.id;
  }

  if (options?.matchLegacyWithoutId && !aHasId && !bHasId) {
    return a.step_number === b.step_number && a.form_code === b.form_code;
  }

  return false;
}

/**
 * Returns a new array with the targeted step/entry removed.
 * Supports removal by `ProjectStep` reference or by emitted numeric ID.
 */
export function removeStepFromList(
  list: readonly ProjectStep[],
  target: ProjectStep | number,
  options?: RemoveStepOptions,
): ProjectStep[] {
  if (typeof target !== 'number') {
    return list.filter((item) => !isSameProjectStep(item, target, options));
  }

  const editingStep = options?.editingStep ?? null;
  return list.filter((item) => {
    if (editingStep && isSameProjectStep(item, editingStep, options)) {
      return false;
    }
    if (hasPersistedStepId(item)) {
      return item.id !== target;
    }
    return editingStep ? true : item.step_number !== target;
  });
}

/**
 * Returns a collision-free Angular `@for` track key for a `ProjectStep`.
 * Uses the persisted `id` when present, falling back to object identity.
 */
export function getStepTrackKey(step: ProjectStep): number | ProjectStep {
  return hasPersistedStepId(step) ? step.id : step;
}
