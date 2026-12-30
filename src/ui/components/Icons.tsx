import type { SVGProps } from 'react';

export const DEFAULT_ICON_WEIGHT = 2.4;

export interface IconProps extends SVGProps<SVGSVGElement> {
  readonly size?: number;
  /** Stroke weight on the 24x24 grid (defaults to 2.4 for M3 Expressive rounded style) */
  readonly weight?: number;
  /** Expressive filled/tonal active state for selected navigation tabs & controls */
  readonly filled?: boolean;
}

function baseProps(
  size: number,
  weight: number,
  props: Omit<IconProps, 'size'>,
): SVGProps<SVGSVGElement> {
  const { weight: _weight, filled: _filled, ...svgProps } = props;
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: weight,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    ...svgProps,
  };
}

const SETTINGS_GEAR_PATH =
  'M10.1 3.5Q10.3 2.4 11.5 2.4L12.5 2.4Q13.7 2.4 13.9 3.5L13.9 3.8Q14.1 5.0 15.1 5.5L16.0 6.0Q17.0 6.6 18.1 6.2L18.4 6.1Q19.5 5.7 20.0 6.7L20.6 7.7Q21.2 8.7 20.3 9.4L20.0 9.6Q19.2 10.3 19.2 11.5L19.2 12.5Q19.2 13.7 20.0 14.4L20.3 14.6Q21.2 15.3 20.6 16.3L20.0 17.3Q19.5 18.3 18.4 17.9L18.1 17.8Q17.0 17.4 16.0 18.0L15.1 18.5Q14.1 19.0 13.9 20.2L13.9 20.5Q13.7 21.6 12.5 21.6L11.5 21.6Q10.3 21.6 10.1 20.5L10.1 20.2Q9.9 19.0 8.9 18.5L8.0 18.0Q7.0 17.4 5.9 17.8L5.6 17.9Q4.5 18.3 4.0 17.3L3.4 16.3Q2.8 15.3 3.7 14.6L4.0 14.4Q4.8 13.7 4.8 12.5L4.8 11.5Q4.8 10.3 4.0 9.6L3.7 9.4Q2.8 8.7 3.4 7.7L4.0 6.7Q4.5 5.7 5.6 6.1L5.9 6.2Q7.0 6.6 8.0 6.0L8.9 5.5Q9.9 5.0 10.1 3.8Z';

export function GlobeIcon({
  size = 22,
  weight = 2.25,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <circle
        cx="12"
        cy="12"
        r="9"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.18 : undefined}
        strokeWidth={filled ? weight + 0.2 : weight}
      />
      <ellipse cx="12" cy="12" rx="4.2" ry="9" />
      <path d="M3.5 9.2Q12 7.8 20.5 9.2M3.5 14.8Q12 16.2 20.5 14.8" />
    </svg>
  );
}

export function HourglassIcon({
  size = 22,
  weight = 2.35,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      {filled && (
        <>
          <path
            d="M7.2 3.2h9.6v2.1c0 2.9-2.3 4.8-4.8 6.7-2.5-1.9-4.8-3.8-4.8-6.7V3.2ZM7.2 20.8h9.6v-2.1c0-2.9-2.3-4.8-4.8-6.7-2.5 1.9-4.8 3.8-4.8 6.7v2.1Z"
            fill="currentColor"
            fillOpacity={0.2}
            stroke="none"
          />
          <path
            d="M8.5 19.8c.4-1.85 1.7-3.4 3.5-3.4s3.1 1.55 3.5 3.4Z"
            fill="currentColor"
            stroke="none"
          />
        </>
      )}
      <path d="M5.5 3.2h13M5.5 20.8h13" strokeWidth={weight + 0.2} />
      <path d="M7.2 3.2v2.1c0 2.9 2.3 4.8 4.8 6.7-2.5 1.9-4.8 3.8-4.8 6.7v2.1" />
      <path d="M16.8 3.2v2.1c0 2.9-2.3 4.8-4.8 6.7 2.5 1.9 4.8 3.8 4.8 6.7v2.1" />
    </svg>
  );
}

export function PomodoroIcon({
  size = 22,
  weight = 2.35,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path
        d="M12 7.1C15.8 5.9 20.8 8.3 20.8 13.4c0 4.8-3.9 7.4-8.8 7.4s-8.8-2.6-8.8-7.4C3.2 8.3 8.2 5.9 12 7.1Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.22 : undefined}
        strokeWidth={filled ? weight + 0.15 : weight}
      />
      <path d="M12 6.8c0-2.1.9-3.4 2.5-3.9" />
      <path d="M11.8 5.4c-.9-1.5-2.3-2.2-3.7-2" />
      <path d="M12 11v3.2l2.6 1.5" />
    </svg>
  );
}

export function StopwatchIcon({
  size = 22,
  weight = 2.35,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <circle
        cx="12"
        cy="13.5"
        r="7.5"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.22 : undefined}
        strokeWidth={filled ? weight + 0.15 : weight}
      />
      <path d="M9.5 2.8h5" strokeWidth={weight + 0.25} />
      <path d="M12 2.8V6" />
      <path d="M17.6 7.9l2-2" />
      <path d="M12 13.5 15 10.3" />
      <circle cx="12" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function AlarmIcon({
  size = 22,
  weight = 2.35,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <circle
        cx="12"
        cy="13"
        r="7.4"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.22 : undefined}
        strokeWidth={filled ? weight + 0.15 : weight}
      />
      <path d="M12 9.2V13l2.6 1.5" />
      <path
        d="M2.9 7.3A5.4 5.4 0 0 1 7.3 2.9M16.7 2.9a5.4 5.4 0 0 1 4.4 4.4"
        strokeWidth={filled ? weight + 0.5 : weight + 0.15}
      />
      <path d="M6.6 18.6 4.8 21M17.4 18.6 19.2 21" />
    </svg>
  );
}

export function SettingsIcon({
  size = 20,
  weight = 2.35,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      {filled && (
        <path
          d={`${SETTINGS_GEAR_PATH} M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 1 0 0-6.4Z`}
          fill="currentColor"
          fillOpacity={0.22}
          fillRule="evenodd"
          stroke="none"
        />
      )}
      <path d={SETTINGS_GEAR_PATH} />
      <circle cx="12" cy="12" r="3.2" />
    </svg>
  );
}

export function StatsIcon({
  size = 20,
  weight = 2.35,
  filled = false,
  ...props
}: IconProps) {
  const barStrokeWidth = filled ? 1.1 : 2.1;
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M3.5 20.5h17" />
      <rect
        x="3.8"
        y="11.4"
        width="3.4"
        height="5.6"
        rx="1.7"
        fill={filled ? 'currentColor' : 'none'}
        strokeWidth={barStrokeWidth}
      />
      <rect
        x="10.3"
        y="7.4"
        width="3.4"
        height="9.6"
        rx="1.7"
        fill={filled ? 'currentColor' : 'none'}
        strokeWidth={barStrokeWidth}
      />
      <rect
        x="16.8"
        y="4"
        width="3.4"
        height="13"
        rx="1.7"
        fill={filled ? 'currentColor' : 'none'}
        strokeWidth={barStrokeWidth}
      />
    </svg>
  );
}

export function TransferIcon({
  size = 20,
  weight = DEFAULT_ICON_WEIGHT,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M12 3.4v10.4m0 0-3.8-3.8m3.8 3.8 3.8-3.8" />
      <path d="M4.2 14.8v2.7a3.3 3.3 0 0 0 3.3 3.3h9a3.3 3.3 0 0 0 3.3-3.3v-2.7" />
    </svg>
  );
}

export function CloseIcon({ size = 20, weight = 2.5, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function PlusIcon({ size = 22, weight = 2.5, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function CheckIcon({ size = 16, weight = 2.8, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M4.8 12.6 9.6 17.4 19.2 7.2" />
    </svg>
  );
}

export function ChevronUpIcon({ size = 20, weight = 2.5, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="m6 14.8 6-6 6 6" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 20, weight = 2.5, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="m6 9.2 6 6 6-6" />
    </svg>
  );
}

export function SunIcon({
  size = 18,
  weight = DEFAULT_ICON_WEIGHT,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <circle
        cx="12"
        cy="12"
        r="4.2"
        fill="currentColor"
        fillOpacity={filled ? 0.34 : 0.2}
      />
      <path d="M12 2.5v1.4M12 20.1v1.4M2.5 12h1.4M20.1 12h1.4M5.3 5.3l1 1M17.7 17.7l1 1M5.3 18.7l1-1M17.7 6.3l1-1" />
    </svg>
  );
}

export function MoonIcon({
  size = 18,
  weight = DEFAULT_ICON_WEIGHT,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path
        d="M20.2 14.8A8.3 8.3 0 0 1 9.2 3.8a8.3 8.3 0 1 0 11 11Z"
        fill="currentColor"
        fillOpacity={filled ? 0.34 : 0.18}
      />
    </svg>
  );
}

export function MonitorIcon({ size = 18, weight = 2.35, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <rect x="3.2" y="4" width="17.6" height="12" rx="3.2" />
      <path d="M8.5 20h7M12 16v4" />
    </svg>
  );
}

export function ExternalLinkIcon({
  size = 14,
  weight = DEFAULT_ICON_WEIGHT,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M14.5 4.2h5.3v5.3M11.2 12.8l8.6-8.6" />
      <path d="M18.8 13.5v3.3a3 3 0 0 1-3 3H7.2a3 3 0 0 1-3-3V8.2a3 3 0 0 1 3-3h3.3" />
    </svg>
  );
}

export function ClockLogoIcon({
  size = 24,
  weight = DEFAULT_ICON_WEIGHT,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)} fill="none" stroke="none">
      <path
        d="M11.4824 1.1387C11.8215 1.04784 12.1785 1.04784 12.5176 1.1387L16.9824 2.33502C17.3215 2.42588 17.6307 2.60441 17.8789 2.85266L21.1473 6.12106C21.3956 6.36931 21.5741 6.67853 21.665 7.01764L22.8613 11.4824C22.9522 11.8215 22.9522 12.1785 22.8613 12.5176L21.665 16.9824C21.5741 17.3215 21.3956 17.6307 21.1473 17.8789L17.8789 21.1473C17.6307 21.3956 17.3215 21.5741 16.9824 21.665L12.5176 22.8613C12.1785 22.9522 11.8215 22.9522 11.4824 22.8613L7.01764 21.665C6.67853 21.5741 6.36931 21.3956 6.12106 21.1473L2.85266 17.8789C2.60441 17.6307 2.42588 17.3215 2.33502 16.9824L1.1387 12.5176C1.04784 12.1785 1.04784 11.8215 1.1387 11.4824L2.33502 7.01764C2.42588 6.67853 2.60441 6.36931 2.85266 6.12106L6.12106 2.85266C6.36931 2.60441 6.67853 2.42588 7.01764 2.33502L11.4824 1.1387Z"
        fill="var(--md-sys-color-primary-container)"
      />
      <path
        d="M2.78903 11.6025C3.07491 10.5355 4.17159 9.90238 5.23852 10.1883L12 12L11.7412 12.9659C11.4553 14.0329 10.3586 14.666 9.29169 14.3801L2.53021 12.5684L2.78903 11.6025Z"
        fill="var(--md-sys-color-primary)"
      />
      <path
        d="M12 12C12.2859 10.9331 13.3826 10.2999 14.4495 10.5858L21.211 12.3975V12.3975C20.9251 13.4645 19.8284 14.0976 18.7615 13.8117L12 12V12Z"
        fill="var(--md-sys-color-on-primary-container)"
      />
      <rect
        x="11.5517"
        y="9.80942"
        width="8"
        height="2"
        rx="1"
        transform="rotate(-75 11.5517 9.80942)"
        fill="var(--md-sys-color-on-primary-container)"
      />
      <rect
        x="12.8272"
        y="20.5039"
        width="2"
        height="2"
        rx="1"
        transform="rotate(-75 12.8272 20.5039)"
        fill="var(--md-sys-color-primary)"
      />
    </svg>
  );
}

export function PlayIcon({ size = 20, weight = 2.2, ...props }: IconProps) {
  return (
    <svg
      {...baseProps(size, weight, props)}
      fill="currentColor"
      stroke="currentColor"
      strokeLinejoin="round"
    >
      <path d="M7.4 5.6 18.4 12l-11 6.4V5.6Z" />
    </svg>
  );
}

export function PauseIcon({
  size = 20,
  weight = DEFAULT_ICON_WEIGHT,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)} fill="currentColor" stroke="none">
      <rect x="5.5" y="4.5" width="5" height="15" rx="2.5" />
      <rect x="13.5" y="4.5" width="5" height="15" rx="2.5" />
    </svg>
  );
}

export function ResetIcon({ size = 20, weight = 2.45, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M4.3 13.3a8 8 0 1 0 2.25-6.75L4.2 8.8" />
      <path d="M4.2 4.2v4.6h4.6" />
    </svg>
  );
}

export function FlagIcon({
  size = 20,
  weight = DEFAULT_ICON_WEIGHT,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M5.2 20.8V4.4" />
      <path
        d="M5.2 5.4c2.4-1.5 5-1.5 7.2 0s4.6 1.5 6.4.1v8.4c-1.8 1.4-4.2 1.4-6.4-.1s-4.8-1.5-7.2 0"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.2 : undefined}
      />
    </svg>
  );
}

export function TrashIcon({ size = 18, weight = 2.35, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M4.2 7h15.6" />
      <path d="M10 11.2v5.4M14 11.2v5.4" />
      <path d="M6.2 7l.9 11.4A2.8 2.8 0 0 0 9.9 21h4.2a2.8 2.8 0 0 0 2.8-2.6L17.8 7" />
      <path d="M9.2 7V4.8a1.6 1.6 0 0 1 1.6-1.6h2.4a1.6 1.6 0 0 1 1.6 1.6V7" />
    </svg>
  );
}

export function SearchIcon({ size = 20, weight = 2.45, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m19.8 19.8-4-4" />
    </svg>
  );
}

export function EditIcon({ size = 16, weight = 2.35, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M13 20.2h7.5" />
      <path d="M16.2 4.1a2.3 2.3 0 0 1 3.25 3.25L8.3 18.5a2 2 0 0 1-.95.52l-3.45.88.88-3.45a2 2 0 0 1 .52-.95L16.2 4.1Z" />
    </svg>
  );
}

export function SkipNextIcon({ size = 20, weight = 2, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path
        d="M5.6 6.2 13.8 12l-8.2 5.8V6.2Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={weight}
        strokeLinejoin="round"
      />
      <rect
        x="16.5"
        y="4.8"
        width="3.1"
        height="14.4"
        rx="1.55"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

export function BellIcon({
  size = 18,
  weight = 2.35,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path
        d="M18.2 9.4a6.2 6.2 0 1 0-12.4 0c0 4.6-1.4 6.4-2.2 7.2a1 1 0 0 0 .7 1.7h15.4a1 1 0 0 0 .7-1.7c-.8-.8-2.2-2.6-2.2-7.2Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.2 : undefined}
      />
      <path d="M10.2 21a2.1 2.1 0 0 0 3.6 0" />
    </svg>
  );
}

export function VolumeIcon({
  size = 18,
  weight = 2.35,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path
        d="M10.8 5.4a1 1 0 0 1 1.6.8v11.6a1 1 0 0 1-1.6.8L6.5 15H4.4A1.6 1.6 0 0 1 2.8 13.4v-2.8A1.6 1.6 0 0 1 4.4 9h2.1l4.3-3.6Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.2 : undefined}
      />
      <path d="M15.8 8.8a4.6 4.6 0 0 1 0 6.4" />
      <path d="M18.8 6.2a8.2 8.2 0 0 1 0 11.6" />
    </svg>
  );
}

export function SnoozeIcon({
  size = 18,
  weight = DEFAULT_ICON_WEIGHT,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M4.2 5.2h6.4l-6.4 7.2h6.4" />
      <path d="M13.8 11.8h6l-6 6.8h6" />
    </svg>
  );
}

export function PaletteIcon({ size = 20, weight = 2.3, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M12 3.2a8.8 8.8 0 1 0 0 17.6h1.3a2.4 2.4 0 0 0 0-4.8h-.5a1.5 1.5 0 0 1 0-3h3.6a4.4 4.4 0 0 0 4.4-4.4c0-3-3.9-5.4-8.8-5.4Z" />
      <circle cx="7.6" cy="10.8" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="10.4" cy="7.6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="7.8" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ImageIcon({ size = 18, weight = 2.35, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <rect x="3.2" y="4.2" width="17.6" height="15.6" rx="3.5" />
      <circle cx="8.6" cy="9.4" r="1.5" fill="currentColor" stroke="none" />
      <path d="M5.4 19.4l7.8-7.6a2.2 2.2 0 0 1 3.1 0l4.2 4.1" />
    </svg>
  );
}

export function ChevronRightIcon({ size = 18, weight = 2.5, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="m9.2 6 6 6-6 6" />
    </svg>
  );
}

export function DownloadIcon({
  size = 18,
  weight = DEFAULT_ICON_WEIGHT,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M12 3.4v11m0 0-4-4m4 4 4-4" />
      <path d="M4.2 16.5v1.3a3 3 0 0 0 3 3h9.6a3 3 0 0 0 3-3v-1.3" />
    </svg>
  );
}

export function UploadIcon({
  size = 18,
  weight = DEFAULT_ICON_WEIGHT,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M12 14.6v-11m0 0-4 4m4-4 4 4" />
      <path d="M4.2 16.5v1.3a3 3 0 0 0 3 3h9.6a3 3 0 0 0 3-3v-1.3" />
    </svg>
  );
}

export function FlameIcon({
  size = 18,
  weight = 2.35,
  filled = false,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path
        d="M12.2 3.2c.5 3.3-2.4 5-2.4 7.8a3.2 3.2 0 0 0 6.4 0c0-1.6-.7-2.8-1.2-3.7 2.2 1.4 3.8 3.8 3.8 6.5a6.8 6.8 0 1 1-13.6 0c0-4.3 3.5-7.4 7-10.6Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.22 : undefined}
      />
    </svg>
  );
}

export function SlidersIcon({ size = 18, weight = 2.3, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M5.2 20.5v-4.5M5.2 12V3.5M12 20.5v-10M12 6.5V3.5M18.8 20.5v-3M18.8 13.5V3.5" />
      <circle cx="5.2" cy="14" r="2" />
      <circle cx="12" cy="8.5" r="2" />
      <circle cx="18.8" cy="15.5" r="2" />
    </svg>
  );
}

export function GripIcon({
  size = 18,
  weight = DEFAULT_ICON_WEIGHT,
  ...props
}: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)} fill="currentColor" stroke="none">
      <circle cx="8.8" cy="5.6" r="1.65" />
      <circle cx="15.2" cy="5.6" r="1.65" />
      <circle cx="8.8" cy="12" r="1.65" />
      <circle cx="15.2" cy="12" r="1.65" />
      <circle cx="8.8" cy="18.4" r="1.65" />
      <circle cx="15.2" cy="18.4" r="1.65" />
    </svg>
  );
}

export function SmartphoneIcon({ size = 20, weight = 2.35, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <rect x="6" y="2.6" width="12" height="18.8" rx="3.5" />
      <path d="M10.5 17.8h3" />
    </svg>
  );
}

export function SnowflakeIcon({ size = 20, weight = 2.3, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M12 3v18M19.8 7.5l-15.6 9M19.8 16.5l-15.6-9" />
      <path d="M9.8 3.9 12 6.2l2.2-2.3M14.2 20.1 12 17.8l-2.2 2.3" />
      <path d="M17.9 6 17 9.1l3.1.8M6.1 18 7 14.9l-3.1-.8" />
      <path d="M20.1 14.1 17 14.9l.9 3.1M3.9 9.9 7 9.1 6.1 6" />
    </svg>
  );
}

export function GitHubIcon({ size = 20, weight = 2.25, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, weight, props)}>
      <path d="M14.8 21v-3.5a4.5 4.5 0 0 0-1-3.2c2.9 0 5.7-1.8 5.7-5.2 0-1.2-.35-2.35-.95-3.3.25-1.1.25-2.2 0-3.2 0 0-1 0-2.85 1.4-2.45-.5-4.95-.5-7.4 0C6.45 2.6 5.45 2.6 5.45 2.6c-.25 1-.25 2.1 0 3.2a5.1 5.1 0 0 0-.95 3.3c0 3.4 2.8 5.2 5.7 5.2a4.5 4.5 0 0 0-1 3.2V21" />
      <path d="M9.2 18.2c-4.2 1.6-4.7-1.9-6.5-2.1" />
    </svg>
  );
}
