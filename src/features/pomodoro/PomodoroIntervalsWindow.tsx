import {
  durationPartsToMs,
  splitDurationMs,
  type PomodoroConfig,
} from '../../application';
import { Barrel, Button, ModalWindow, Switch } from '../../ui';

export interface PomodoroIntervalsWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly config: PomodoroConfig;
  readonly barrelsActive: boolean;
  readonly onUpdateConfig: (patch: Partial<PomodoroConfig>) => void;
}

export function PomodoroIntervalsWindow({
  open,
  onClose,
  config,
  barrelsActive,
  onUpdateConfig,
}: PomodoroIntervalsWindowProps) {
  const workParts = splitDurationMs(config.workDurationMs);
  const breakParts = splitDurationMs(config.shortBreakDurationMs);
  const longBreakParts = splitDurationMs(config.longBreakDurationMs);

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title="Pomodoro Intervals"
      subtitle={
        barrelsActive
          ? 'Customize work and break durations'
          : 'Pause or reset the active session to adjust durations'
      }
      size="md"
      footer={
        <Button variant="filled" size="md" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Work Time */}
          <div className="md-barrel-tray flex flex-col items-center gap-3 p-5">
            <h3 className="md-title-medium m-0">Work Time</h3>
            <div className="flex items-center gap-2">
              <Barrel
                value={workParts.hours}
                min={0}
                max={99}
                active={barrelsActive}
                label="Hours"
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
                label="Minutes"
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
            <h3 className="md-title-medium m-0">Break Time</h3>
            <div className="flex items-center gap-2">
              <Barrel
                value={breakParts.hours}
                min={0}
                max={99}
                active={barrelsActive}
                label="Hours"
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
                label="Minutes"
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
            label="Enable long break"
            description="Automatically take a longer break after a set number of focus cycles."
          />

          {config.longBreakEnabled && (
            <div className="grid grid-cols-1 gap-5 pt-1 sm:grid-cols-2">
              <div className="flex flex-col items-center gap-3">
                <h3 className="md-title-medium m-0">Long Break</h3>
                <div className="flex items-center gap-2">
                  <Barrel
                    value={longBreakParts.hours}
                    min={0}
                    max={99}
                    active={barrelsActive}
                    label="Hours"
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
                    label="Minutes"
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
                <h3 className="md-title-medium m-0">Cycle Interval</h3>
                <div className="flex items-center gap-3">
                  <Barrel
                    value={config.longBreakInterval}
                    min={2}
                    max={12}
                    active={barrelsActive}
                    label="Cycles"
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
                    focus rounds before long break
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </ModalWindow>
  );
}
