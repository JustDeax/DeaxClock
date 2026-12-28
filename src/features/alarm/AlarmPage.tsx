import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  formatAlarmTime,
  t,
  type AlarmController,
  type AlarmItem,
  type AlertService,
  type AppLocale,
} from '../../application';
import {
  AlarmIcon,
  BellIcon,
  Button,
  PlusIcon,
  VolumeIcon,
  useGridReorder,
} from '../../ui';
import { AlarmCard } from './AlarmCard';
import { AlarmEditorWindow } from './AlarmEditorWindow';

export interface AlarmPageProps {
  readonly controller: AlarmController;
  readonly alertService: AlertService;
  readonly locale: AppLocale;
}

export function AlarmPage({
  controller,
  alertService,
  locale,
}: AlarmPageProps) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const alertState = useSyncExternalStore(
    alertService.subscribe,
    alertService.getSnapshot,
  );

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingAlarm, setEditingAlarm] = useState<AlarmItem | null>(null);

  const alarmIds = useMemo(
    () => view.items.map(({ alarm }) => alarm.id),
    [view.items],
  );

  const reorder = useGridReorder({
    ids: alarmIds,
    onReorder: (orderedIds) => {
      controller.reorderAlarms(orderedIds);
    },
  });

  const hasArmedAlarms = view.items.some(({ alarm }) => alarm.status !== 'off');
  const needsAudioUnlock =
    hasArmedAlarms &&
    (!alertState.isAudioUnlocked || alertState.audioAutoplayBlocked);
  const canRequestNotifications =
    alertState.notificationPermission === 'default';

  const nextCountdownFormatted = useMemo(() => {
    let soonestMs = Number.POSITIVE_INFINITY;
    let formatted: string | null = null;
    for (const entry of view.items) {
      if (
        entry.countdown !== null &&
        entry.countdown.remainingMs < soonestMs
      ) {
        soonestMs = entry.countdown.remainingMs;
        formatted = entry.countdown.formatted;
      }
    }
    return formatted;
  }, [view.items]);

  const openAddWindow = (): void => {
    setEditingAlarm(null);
    setEditorOpen(true);
  };

  const openEditWindow = (alarm: AlarmItem): void => {
    setEditingAlarm(alarm);
    setEditorOpen(true);
  };

  return (
    <section
      aria-label={t(locale, 'alarm.sectionAria')}
      className="md-animate-page flex flex-1 flex-col gap-6 pt-2"
    >
      {/* Clean Summary & Actions Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="md-meta-card">
          <span
            className="inline-flex items-center"
            style={{ color: 'var(--md-sys-color-primary)' }}
          >
            <AlarmIcon size={18} />
          </span>
          {view.ringingAlarm !== null ? (
            <span>
              <strong style={{ color: 'var(--md-sys-color-primary)' }}>
                {t(locale, 'alarm.ringingNow')}
              </strong>
            </span>
          ) : nextCountdownFormatted !== null ? (
            <span>
              {t(locale, 'alarm.nextAlarmIn')}{' '}
              <strong
                className="md-tabular-nums"
                style={{ color: 'var(--md-sys-color-primary)' }}
              >
                {nextCountdownFormatted}
              </strong>
            </span>
          ) : (
            <span>{t(locale, 'alarm.noActiveAlarms')}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canRequestNotifications && (
            <Button
              variant="surface"
              size="md"
              leadingIcon={<BellIcon size={18} />}
              onClick={() => {
                void alertService.requestNotificationPermission();
              }}
            >
              {t(locale, 'alarm.notifications')}
            </Button>
          )}

          <Button
            variant="filled"
            size="md"
            leadingIcon={<PlusIcon size={20} />}
            onClick={openAddWindow}
          >
            {t(locale, 'alarm.addAlarm')}
          </Button>
        </div>
      </div>

      {/* Compact Borderless Audio Unlock Pill Banner (only when needed) */}
      {needsAudioUnlock && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] px-5 py-3.5"
          style={{
            backgroundColor: 'var(--md-sys-color-surface-container)',
          }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--md-sys-color-primary-container)',
                color: 'var(--md-sys-color-on-primary-container)',
              }}
            >
              <VolumeIcon size={18} />
            </span>
            <span className="md-body-medium">
              {t(locale, 'alarm.unlockAudioHint')}
            </span>
          </div>

          <Button
            variant="tonal"
            size="sm"
            leadingIcon={<VolumeIcon size={16} />}
            onClick={() => {
              void alertService.unlockAudio();
            }}
          >
            {t(locale, 'alarm.unlockSound')}
          </Button>
        </div>
      )}

      {/* Expressive Empty State or Seamless Reorderable Alarm Cards Grid */}
      {view.items.length === 0 ? (
        <div className="md-empty-state my-auto">
          <div className="md-empty-state-icon">
            <AlarmIcon size={32} />
          </div>
          <h2
            className="md-title-large m-0"
            style={{ color: 'var(--md-sys-color-on-surface)' }}
          >
            {t(locale, 'alarm.emptyTitle')}
          </h2>
          <Button
            variant="filled"
            size="md"
            leadingIcon={<PlusIcon size={20} />}
            onClick={openAddWindow}
            className="mt-2"
          >
            {t(locale, 'alarm.addAlarm')}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">
          {view.items.map(({ alarm, countdown }) => {
            const label =
              alarm.label.length > 0
                ? alarm.label
                : formatAlarmTime(alarm.hours, alarm.minutes);
            return (
              <AlarmCard
                key={alarm.id}
                alarm={alarm}
                countdown={countdown}
                isRinging={view.ringingAlarm?.id === alarm.id}
                locale={locale}
                itemProps={reorder.getItemProps(alarm.id)}
                handleProps={
                  reorder.canReorder
                    ? reorder.getHandleProps(alarm.id, label, {
                        ariaLabel: t(locale, 'common.reorderAria', {
                          item: label,
                        }),
                        title: t(locale, 'common.reorderTitle'),
                      })
                    : undefined
                }
                onChangeStatus={(id, status) => {
                  controller.setAlarmStatus(id, status);
                }}
                onEdit={openEditWindow}
                onDelete={(id) => {
                  controller.deleteAlarm(id);
                }}
                onSnooze={() => {
                  controller.snoozeRinging(10);
                }}
                onDismiss={() => {
                  controller.dismissRinging();
                }}
              />
            );
          })}
        </div>
      )}

      <AlarmEditorWindow
        open={editorOpen}
        editingAlarm={editingAlarm}
        locale={locale}
        onClose={() => {
          setEditorOpen(false);
        }}
        onApply={({ id, hours, minutes, label, status, isEdit }) => {
          if (isEdit) {
            controller.updateAlarm({ id, hours, minutes, label, status });
          } else {
            controller.addAlarm({ id, hours, minutes, label, status });
          }
        }}
      />
    </section>
  );
}
