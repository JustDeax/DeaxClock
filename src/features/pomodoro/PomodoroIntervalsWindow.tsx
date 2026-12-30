import {
  durationPartsToMs,
  splitDurationMs,
  t,
  type AppLocale,
  type PomodoroConfig,
} from '../../application';
import { Barrel, Button, ModalWindow, ResetIcon, Switch } from '../../ui';

export interface PomodoroIntervalsWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly config: PomodoroConfig;
  readonly barrelsActive: boolean;
  readonly hasTotals: boolean;
  readonly locale: AppLocale;
  readonly onUpdateConfig: (patch: Partial<PomodoroConfig>) => void;
  readonly onResetTotals: () => void;
}

export function PomodoroIntervalsWindow({
  open,
  onClose,
  config,
  barrelsActive,
  hasTotals,
  locale,
  onUpdateConfig,
  onResetTotals,
}: PomodoroIntervalsWindowProps) {
  const workParts = splitDurationMs(config.workDurationMs);
  const breakParts = splitDurationMs(config.shortBreakDurationMs);
  const longBreakParts = splitDurationMs(config.longBreakDurationMs);

  const modalTitle = t(locale, 'pomodoro.intervalsModalTitle');
  const hoursLabel = t(locale, 'common.hours');
  const minutesLabel = t(locale, 'common.minutes');
  const cyclesLabel = t(locale, 'common.cycles');

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title={modalTitle}
      subtitle={
        barrelsActive
          ? t(locale, 'pomodoro.intervalsSubtitleActive')
          : t(locale, 'pomodoro.intervalsSubtitleLocked')
      }
      closeLabel={t(locale, 'common.closeNamed', { title: modalTitle })}
      size="md"
      footer={
        <Button variant="filled" size="md" onClick={onClose}>
          {t(locale, 'common.done')}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Work Time */}
          <div className="md-barrel-tray flex flex-col items-center gap-3 p-5">
            <h3 className="md-title-medium m-0">
              {t(locale, 'pomodoro.phase.workTime')}
            </h3>
            <div className="flex items-center gap-2">
              <Barrel
                value={workParts.hours}
                min={0}
                max={99}
                active={barrelsActive}
                label={hoursLabel}
                decreaseLabel={t(locale, 'common.decreaseUnit', {
                  label: hoursLabel,
                })}
                increaseLabel={t(locale, 'common.increaseUnit', {
                  label: hoursLabel,
                })}
                size="md"
                onChange={(hours) => {
                  onUpdateConfig({
                    workDurationMs: durationPartsToMs({
                      hours,
                      minutes: workParts.minutes,
                    }),
                  });
                }}
              />
              <span className="md-time-sep pb-5" aria-hidden="true">
                :
              </span>
              <Barrel
                value={workParts.minutes}
                min={0}
                max={59}
                active={barrelsActive}
                label={minutesLabel}
                decreaseLabel={t(locale, 'common.decreaseUnit', {
                  label: minutesLabel,
                })}
                increaseLabel={t(locale, 'common.increaseUnit', {
                  label: minutesLabel,
                })}
                size="md"
                onChange={(minutes) => {
                  onUpdateConfig({
                    workDurationMs: durationPartsToMs({
                      hours: workParts.hours,
                      minutes,
                    }),
                  });
                }}
              />
            </div>
          </div>

          {/* Short Break Time */}
          <div className="md-barrel-tray flex flex-col items-center gap-3 p-5">
            <h3 className="md-title-medium m-0">
              {t(locale, 'pomodoro.phase.breakTime')}
            </h3>
            <div className="flex items-center gap-2">
              <Barrel
                value={breakParts.hours}
                min={0}
                max={99}
                active={barrelsActive}
                label={hoursLabel}
                decreaseLabel={t(locale, 'common.decreaseUnit', {
                  label: hoursLabel,
                })}
                increaseLabel={t(locale, 'common.increaseUnit', {
                  label: hoursLabel,
                })}
                size="md"
                onChange={(hours) => {
                  onUpdateConfig({
                    shortBreakDurationMs: durationPartsToMs({
                      hours,
                      minutes: breakParts.minutes,
                    }),
                  });
                }}
              />
              <span className="md-time-sep pb-5" aria-hidden="true">
                :
              </span>
              <Barrel
                value={breakParts.minutes}
                min={0}
                max={59}
                active={barrelsActive}
                label={minutesLabel}
                decreaseLabel={t(locale, 'common.decreaseUnit', {
                  label: minutesLabel,
                })}
                increaseLabel={t(locale, 'common.increaseUnit', {
                  label: minutesLabel,
                })}
                size="md"
                onChange={(minutes) => {
                  onUpdateConfig({
                    shortBreakDurationMs: durationPartsToMs({
                      hours: breakParts.hours,
                      minutes,
                    }),
                  });
                }}
              />
            </div>
          </div>
        </div>

        {/* Long Break Toggle & Configuration */}
        <div className="md-barrel-tray flex flex-col gap-5 p-5">
          <Switch
            checked={config.longBreakEnabled}
            onCheckedChange={(enabled) => {
              onUpdateConfig({ longBreakEnabled: enabled });
            }}
            label={t(locale, 'pomodoro.enableLongBreak')}
            description={t(locale, 'pomodoro.enableLongBreakDesc')}
          />

          {config.longBreakEnabled && (
            <div className="grid grid-cols-1 gap-5 pt-1 sm:grid-cols-2">
              <div className="flex flex-col items-center gap-3">
                <h3 className="md-title-medium m-0">
                  {t(locale, 'pomodoro.phase.longBreak')}
                </h3>
                <div className="flex items-center gap-2">
                  <Barrel
                    value={longBreakParts.hours}
                    min={0}
                    max={99}
                    active={barrelsActive}
                    label={hoursLabel}
                    decreaseLabel={t(locale, 'common.decreaseUnit', {
                      label: hoursLabel,
                    })}
                    increaseLabel={t(locale, 'common.increaseUnit', {
                      label: hoursLabel,
                    })}
                    size="md"
                    onChange={(hours) => {
                      onUpdateConfig({
                        longBreakDurationMs: durationPartsToMs({
                          hours,
                          minutes: longBreakParts.minutes,
                        }),
                      });
                    }}
                  />
                  <span className="md-time-sep pb-5" aria-hidden="true">
                    :
                  </span>
                  <Barrel
                    value={longBreakParts.minutes}
                    min={0}
                    max={59}
                    active={barrelsActive}
                    label={minutesLabel}
                    decreaseLabel={t(locale, 'common.decreaseUnit', {
                      label: minutesLabel,
                    })}
                    increaseLabel={t(locale, 'common.increaseUnit', {
                      label: minutesLabel,
                    })}
                    size="md"
                    onChange={(minutes) => {
                      onUpdateConfig({
                        longBreakDurationMs: durationPartsToMs({
                          hours: longBreakParts.hours,
                          minutes,
                        }),
                      });
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-col items-center justify-center gap-3">
                <h3 className="md-title-medium m-0">
                  {t(locale, 'pomodoro.cycleInterval')}
                </h3>
                <div className="flex items-center gap-3">
                  <Barrel
                    value={config.longBreakInterval}
                    min={2}
                    max={12}
                    active={barrelsActive}
                    label={cyclesLabel}
                    decreaseLabel={t(locale, 'common.decreaseUnit', {
                      label: cyclesLabel,
                    })}
                    increaseLabel={t(locale, 'common.increaseUnit', {
                      label: cyclesLabel,
                    })}
                    size="md"
                    formatValue={(val) => String(val)}
                    onChange={(interval) => {
                      onUpdateConfig({ longBreakInterval: interval });
                    }}
                  />
                  <span
                    className="md-body-small max-w-[8.5rem] pb-5"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    {t(locale, 'pomodoro.cyclesBeforeLongBreak')}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <Button
          variant="surface"
          size="lg"
          fullWidth
          leadingIcon={<ResetIcon size={19} />}
          disabled={!hasTotals}
          onClick={onResetTotals}
        >
          {t(locale, 'pomodoro.resetTotals')}
        </Button>
      </div>
    </ModalWindow>
  );
}
