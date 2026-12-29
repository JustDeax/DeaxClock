import type { ReactNode } from 'react';
import type { TabId, TranslationKey } from '../../application';
import {
  AlarmIcon,
  GlobeIcon,
  HourglassIcon,
  PomodoroIcon,
  StopwatchIcon,
} from '../../ui';

export interface StartPageOption {
  readonly id: TabId;
  readonly labelKey: TranslationKey;
  readonly descriptionKey: TranslationKey;
  readonly icon: ReactNode;
}

export const START_PAGE_OPTIONS: readonly StartPageOption[] = [
  {
    id: 'world-clock',
    labelKey: 'nav.worldClock',
    descriptionKey: 'settings.startPageDesc.worldClock',
    icon: <GlobeIcon size={20} />,
  },
  {
    id: 'timer',
    labelKey: 'nav.timer',
    descriptionKey: 'settings.startPageDesc.timer',
    icon: <HourglassIcon size={20} />,
  },
  {
    id: 'pomodoro',
    labelKey: 'nav.pomodoro',
    descriptionKey: 'settings.startPageDesc.pomodoro',
    icon: <PomodoroIcon size={20} />,
  },
  {
    id: 'stopwatch',
    labelKey: 'nav.stopwatch',
    descriptionKey: 'settings.startPageDesc.stopwatch',
    icon: <StopwatchIcon size={20} />,
  },
  {
    id: 'alarm',
    labelKey: 'nav.alarm',
    descriptionKey: 'settings.startPageDesc.alarm',
    icon: <AlarmIcon size={20} />,
  },
];
