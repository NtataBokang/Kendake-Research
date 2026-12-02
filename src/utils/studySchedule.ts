import type { PublicStudy, Study } from '../types/research';

export interface ScheduleStatus {
  isOpen: boolean;
  state: 'open' | 'scheduled' | 'ended' | 'draft' | 'closed' | 'capped';
  label: string;
}

export function evaluateStudySchedule(
  study: Pick<Study | PublicStudy, 'status' | 'startDate' | 'endDate'>,
  options?: { responseCount?: number; targetN?: number }
): ScheduleStatus {
  if (study.status === 'draft') {
    return { isOpen: false, state: 'draft', label: 'Draft (unpublished)' };
  }
  if (study.status === 'closed') {
    return { isOpen: false, state: 'closed', label: 'Manually closed' };
  }

  if (
    options &&
    typeof options.responseCount === 'number' &&
    typeof options.targetN === 'number' &&
    options.targetN > 0 &&
    options.responseCount >= options.targetN
  ) {
    return {
      isOpen: false,
      state: 'capped',
      label: `Target reached (${options.responseCount} / ${options.targetN})`,
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  const start = study.startDate?.trim() || '';
  const end = study.endDate?.trim() || '';

  if (start && today < start) {
    return {
      isOpen: false,
      state: 'scheduled',
      label: `Scheduled (${start})`,
    };
  }
  if (end && today > end) {
    return {
      isOpen: false,
      state: 'ended',
      label: `Window ended (${end})`,
    };
  }

  if (start && end) {
    return { isOpen: true, state: 'open', label: `Open (${start} to ${end})` };
  }
  if (start) {
    return { isOpen: true, state: 'open', label: `Open (since ${start})` };
  }
  if (end) {
    return { isOpen: true, state: 'open', label: `Open (until ${end})` };
  }

  return { isOpen: true, state: 'open', label: 'Open (no end date set)' };
}
