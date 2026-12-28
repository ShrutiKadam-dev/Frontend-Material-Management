import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { getFormDefinition, resolveStepFormCode } from '../../../../../core/constants/form-catalog';
import { ProjectStep, StepStatus } from '../../../../../core/models/project-step.model';
import { FormApiService } from '../../../../../core/services/form-api';
import {
  buildProjectSummaryRows,
  parseDataRecord,
  ProjectSummaryTableRow,
} from '../project-summary.utils';

function hasValue(val: unknown): boolean {
  if (val === null || val === undefined) return false;
  if (typeof val === 'string') return val.trim().length > 0;
  if (Array.isArray(val)) return val.length > 0;
  return true;
}

function mergeNonEmptyData(
  base: Record<string, unknown>,
  incoming: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(incoming)) {
    if (hasValue(value) || !(key in merged)) {
      merged[key] = value;
    }
  }
  return merged;
}

function pickLatestEntry(entries: readonly ProjectStep[]): ProjectStep | null {
  if (!entries.length) return null;
  return [...entries].sort((a, b) => {
    const tA = new Date(a.updated_at || a.created_at || 0).getTime() || 0;
    const tB = new Date(b.updated_at || b.created_at || 0).getTime() || 0;
    if (tA !== tB) return tB - tA;
    return (Number(b.id) || 0) - (Number(a.id) || 0);
  })[0];
}

@Component({
  selector: 'app-project-summary-table',
  imports: [ButtonModule, TooltipModule],
  templateUrl: './project-summary-table.html',
  styleUrl: './project-summary-table.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectSummaryTable {
  private readonly formApiService = inject(FormApiService);

  readonly projectId = input<number>(0);
  readonly steps = input.required<readonly ProjectStep[]>();
  readonly stepSelected = output<ProjectStep>();
  readonly stepRemoved = output<ProjectStep>();

  private readonly entriesByFormCode = signal<ReadonlyMap<string, readonly ProjectStep[]>>(new Map());
  protected readonly loadingDetails = signal<boolean>(false);
  private lastFetchSignature = '';

  constructor() {
    effect((onCleanup) => {
      const pid = this.projectId();
      const stepList = this.steps();

      if (!pid || stepList.length === 0) {
        return;
      }

      const uniqueCodes = Array.from(
        new Set(
          stepList
            .map((s) => resolveStepFormCode(s))
            .filter((code): code is string => Boolean(code && getFormDefinition(code)?.apiEndpoint)),
        ),
      ).sort();

      if (uniqueCodes.length === 0) {
        return;
      }

      const signature = `${pid}:${uniqueCodes.join(',')}`;
      if (signature === this.lastFetchSignature) {
        return;
      }
      this.lastFetchSignature = signature;

      const requests: Record<string, ReturnType<FormApiService['getEntries']>> = {};
      for (const code of uniqueCodes) {
        const def = getFormDefinition(code);
        if (def?.apiEndpoint) {
          requests[code] = this.formApiService.getEntries(def, pid).pipe(
            catchError(() => of([] as ProjectStep[])),
          );
        }
      }

      this.loadingDetails.set(true);
      const sub = forkJoin(requests)
        .pipe(finalize(() => this.loadingDetails.set(false)))
        .subscribe((results) => {
          const nextMap = new Map<string, readonly ProjectStep[]>();
          for (const [code, entries] of Object.entries(results)) {
            if (entries.length > 0) {
              nextMap.set(code, entries);
            }
          }
          this.entriesByFormCode.set(nextMap);
        });

      onCleanup(() => sub.unsubscribe());
    });
  }

  protected readonly enrichedSteps = computed<readonly ProjectStep[]>(() => {
    const baseSteps = this.steps();
    const fetchedMap = this.entriesByFormCode();

    if (fetchedMap.size === 0) {
      return baseSteps;
    }

    return baseSteps.map((step) => {
      const code = resolveStepFormCode(step);
      if (!code) return step;

      const formEntries = fetchedMap.get(code);
      if (!formEntries?.length) return step;

      const matchedEntry =
        (step.id ? formEntries.find((e) => e.id === step.id) : undefined) ??
        pickLatestEntry(formEntries);

      if (!matchedEntry) return step;

      return {
        ...step,
        data: mergeNonEmptyData(parseDataRecord(step.data), parseDataRecord(matchedEntry.data)),
      };
    });
  });

  protected readonly rows = computed<ProjectSummaryTableRow[]>(() =>
    buildProjectSummaryRows(this.enrichedSteps()),
  );

  protected readonly maxFieldColumns = computed<number>(() => {
    const max = this.rows().reduce((acc, row) => Math.max(acc, row.fields.length), 0);
    return Math.min(5, Math.max(3, max || 3));
  });

  protected readonly amendedCount = computed(
    () => this.rows().filter((r) => r.hasAmendment).length,
  );

  protected onRowClick(row: ProjectSummaryTableRow): void {
    this.stepSelected.emit(row.step);
  }

  protected onOpenClick(row: ProjectSummaryTableRow, event: Event): void {
    event.stopPropagation();
    this.stepSelected.emit(row.step);
  }

  protected onDeleteClick(row: ProjectSummaryTableRow, event: Event): void {
    event.stopPropagation();
    this.stepRemoved.emit(row.step);
  }

  protected formatOrderNumber(num: number): string {
    return num < 10 ? `0${num}` : `${num}`;
  }

  protected statusLabel(status: StepStatus): string {
    switch (status) {
      case 'completed':
        return 'Completed';
      case 'in_progress':
        return 'In Progress';
      case 'skipped':
        return 'Skipped';
      default:
        return 'Pending';
    }
  }
}
