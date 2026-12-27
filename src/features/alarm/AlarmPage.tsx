import { useState, useSyncExternalStore } from 'react';
import type {
  AlarmController,
  AlarmItem,
  AlertService,
} from '../../application';
import {
  AlarmIcon,
  BellIcon,
  Button,
  Card,
  PlusIcon,
  VolumeIcon,
} from '../../ui';
import { AlarmCard } from './AlarmCard';
import { AlarmEditorWindow } from './AlarmEditorWindow';

export interface AlarmPageProps {
  readonly controller: AlarmController;
  readonly alertService: AlertService;
}

export function AlarmPage({ controller, alertService }: AlarmPageProps) {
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

  const hasArmedAlarms = view.items.some(({ alarm }) => alarm.status !== 'off');
  const needsAudioUnlock =
    hasArmedAlarms &&
    (!alertState.isAudioUnlocked || alertState.audioAutoplayBlocked);
  const canRequestNotifications =
    alertState.notificationPermission === 'default';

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
      aria-labelledby="alarm-heading"
      className="md-animate-page flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 id="alarm-heading" className="md-headline-medium m-0">
            Alarm
          </h1>
          <p
            className="md-body-medium m-0"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Alarms stay armed across all tabs with synthesized Web Audio chimes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canRequestNotifications && (
            <Button
              variant="tonal"
              size="md"
              leadingIcon={<BellIcon size={18} />}
              onClick={() => {
                void alertService.requestNotificationPermission();
              }}
            >
              Enable Notifications
            </Button>
          )}

          <Button
            variant="filled"
            size="xl"
            leadingIcon={<PlusIcon size={22} />}
            onClick={openAddWindow}
          >
            Add Alarm
          </Button>
        </div>
      </div>

      {/* Browser Audio Autoplay Unlock Helper Banner */}
      {needsAudioUnlock && (
        <Card
          variant="outlined"
          padding="sm"
          className="flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--md-sys-color-primary)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--md-sys-color-primary-container)',
                color: 'var(--md-sys-color-on-primary-container)',
              }}
            >
              <VolumeIcon size={20} />
            </span>
            <div className="min-w-0">
              <div className="md-title-small">Browser audio is currently locked</div>
              <div
                className="md-body-small"
                style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
              >
                Click once to unlock Web Audio so alarms can play automatically on time.
              </div>
            </div>
          </div>

          <Button
            variant="tonal"
            size="sm"
            leadingIcon={<VolumeIcon size={16} />}
            onClick={() => {
              void alertService.unlockAudio();
            }}
          >
            Unlock Sound
          </Button>
        </Card>
      )}

      {/* Alarm Cards Grid */}
      {view.items.length === 0 ? (
        <Card
          variant="filled"
          padding="lg"
          className="flex flex-col items-center gap-4 py-12 text-center"
        >
          <div
            className="flex h-16 w-16 items-center justify-center rounded-full"
            style={{
              backgroundColor: 'var(--md-sys-color-primary-container)',
              color: 'var(--md-sys-color-on-primary-container)',
            }}
          >
            <AlarmIcon size={30} />
          </div>
          <div className="flex max-w-sm flex-col gap-1">
            <h2 className="md-title-large m-0">No alarms yet</h2>
            <p
              className="md-body-medium m-0"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Add a one-time or recurring daily alarm using the button below.
            </p>
          </div>
          <Button
            variant="filled"
            size="lg"
            leadingIcon={<PlusIcon size={20} />}
            onClick={openAddWindow}
          >
            Add Alarm
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {view.items.map(({ alarm, countdown }) => (
            <AlarmCard
              key={alarm.id}
              alarm={alarm}
              countdown={countdown}
              isRinging={view.ringingAlarm?.id === alarm.id}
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
          ))}
        </div>
      )}

      <AlarmEditorWindow
        open={editorOpen}
        editingAlarm={editingAlarm}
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
