import { useRef, useState } from 'react';
import { CornerDownLeft } from 'lucide-react';
import { Tag } from 'src/core/primitives';
import { MAX_MULTI_VALUES, toValueList } from 'src/products/leads/constants/constants.js';

/** A comma or semicolon ends a value, so a pasted "Germany, Austria" becomes two chips. */
const SEPARATORS = /[,;\n]+/;

/**
 * A text box that holds several typed values as removable chips, for the filters that match "any of" a list (Title, Location).
 *
 * How a value gets in: Enter, a comma, leaving the box, or the "Add" button that appears while there is text. Backspace on an
 * empty box removes the last chip. Repeats (any casing) and blanks are ignored, and the list stops at `max`.
 *
 * Controlled: `values` is the applied list and `onChange(nextList)` is called with the new one. The text being typed is the only
 * local state, and it is never applied half-typed: a filter changes only when a chip is added or removed.
 */
export function MultiTextInput({ values, onChange, label, icon = null, placeholder, addPlaceholder, limitPlaceholder, inputRef, max = MAX_MULTI_VALUES }) {
  const [text, setText] = useState('');
  const ownRef = useRef(null);
  const ref = inputRef ?? ownRef;
  const full = values.length >= max;

  const addFrom = (raw) => {
    const next = toValueList([...values, ...String(raw).split(SEPARATORS)]);
    if (next.length !== values.length) onChange(next);
  };
  const commit = () => {
    if (text.trim()) addFrom(text);
    setText('');
  };
  const handleChange = (e) => {
    const next = e.target.value;
    if (SEPARATORS.test(next)) {
      addFrom(next);
      setText('');
    } else {
      setText(next);
    }
  };
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      // Enter adds a chip; it must not also submit a form or close the panel around this box.
      e.preventDefault();
      commit();
    } else if (e.key === 'Backspace' && !text && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  };

  const hasText = text.trim().length > 0;
  const hint = full ? limitPlaceholder : values.length > 0 ? addPlaceholder : placeholder;

  return (
    <div
      onClick={() => ref.current?.focus()}
      className={[
        'flex flex-wrap items-center gap-1.5 min-h-[var(--ui-ctl-h)] px-2 py-1 cursor-text',
        'rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-card)]',
        'transition-[border-color,box-shadow] duration-[var(--ui-dur-fast)]',
        'hover:border-[var(--ui-border-strong)] focus-within:border-[var(--ui-accent)] focus-within:shadow-[var(--ui-focus-ring)]',
      ].join(' ')}
    >
      {icon && <span className="grid place-items-center text-[var(--ui-neutral-400)]" aria-hidden="true">{icon}</span>}
      {values.map((v) => (
        <Tag key={v} tone="accent" removable className="max-w-full" onRemove={() => onChange(values.filter((x) => x !== v))}>
          {v}
        </Tag>
      ))}
      <input
        ref={ref}
        type="text"
        aria-label={label}
        value={text}
        placeholder={hint}
        disabled={full}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={commit}
        className="flex-1 min-w-[110px] h-6 bg-transparent border-0 p-0 text-[length:var(--ui-t-control)] text-[var(--ui-text-primary)] placeholder:text-[var(--ui-text-quaternary)] focus:outline-none disabled:cursor-not-allowed"
      />
      {hasText && (
        <button
          type="button"
          // Keeps the box focused, so clicking Add does not first blur (and commit) it.
          onMouseDown={(e) => e.preventDefault()}
          onClick={commit}
          aria-label={`Add ${text.trim()}`}
          className="shrink-0 inline-flex items-center gap-1 h-6 px-2 rounded-[var(--ui-radius-pill)] text-[length:var(--ui-t-meta)] text-[var(--ui-accent-fg)] bg-[var(--ui-accent-tint)] hover:bg-[var(--ui-accent-tint-strong)] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)]"
        >
          Add
          <CornerDownLeft size={11} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
