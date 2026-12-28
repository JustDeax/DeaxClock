import { IconButton } from './IconButton';
import { CloseIcon, SearchIcon } from './Icons';

export interface SearchInputProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly ariaLabel?: string;
  readonly clearLabel?: string;
  readonly autoFocus?: boolean;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  clearLabel = 'Clear search',
  autoFocus = false,
}: SearchInputProps) {
  return (
    <div className="md-search-bar flex items-center gap-2.5 px-4 py-2">
      <span
        className="inline-flex shrink-0"
        style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
      >
        <SearchIcon size={20} />
      </span>
      <input
        type="text"
        value={value}
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        placeholder={placeholder}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="md-body-large w-full min-w-0 border-none bg-transparent py-1.5 outline-none"
        style={{ color: 'var(--md-sys-color-on-surface)' }}
      />
      {value.length > 0 && (
        <IconButton
          icon={<CloseIcon size={18} />}
          label={clearLabel}
          variant="standard"
          size="sm"
          onClick={() => {
            onChange('');
          }}
        />
      )}
    </div>
  );
}
