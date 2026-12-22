import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ProjectStep } from '../../../../../core/models/project-step.model';
import { TimelineStatusFilter } from '../project-timeline';
import { buildProjectExecutiveSummary } from '../project-summary.utils';

@Component({
  selector: 'app-project-summary-panel',
  templateUrl: './project-summary-panel.html',
  styleUrl: './project-summary-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectSummaryPanel {
  readonly steps = input.required<ProjectStep[]>();
  readonly activeStatusFilter = input<TimelineStatusFilter>('all');

  readonly statusFilterChanged = output<TimelineStatusFilter>();
  readonly stepSelected = output<ProjectStep>();

  protected readonly summary = computed(() => buildProjectExecutiveSummary(this.steps()));

  protected onStepClick(step: ProjectStep | null): void {
    if (step) {
      this.stepSelected.emit(step);
    }
  }
}
