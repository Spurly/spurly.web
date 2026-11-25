import { useEffect, useRef, useState } from 'react';
import { Bookmark, X } from 'lucide-react';
import { Button, Input } from 'src/core/primitives';
import { ChevronDownIcon } from 'src/core/icons';

/**
 * "Views ▾": save the current filters under a name and bring them back in one click ("Warm, emailable founders").
 * Views live in this browser (see controller/savedViews.js); a shared link carries the filters for anyone else.
 * `canSave` is false while nothing is filtering, so an empty view cannot be saved.
 */
export function SavedViews({ views = [], canSave, onApply, onSave, onDelete }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const save = () => {
    if (!name.trim() || !canSave) return;
    onSave(name.trim());
    setName('');
  };

  return (
    <div ref={ref} className="relative shrink-0">
      <Button
        size="sm"
        variant="secondary"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        leadingIcon={<Bookmark size={13} strokeWidth={2} />}
        trailingIcon={<ChevronDownIcon size={12} strokeWidth={2.2} />}
      >
        Views
        {views.length > 0 && <span className="ui-num text-[var(--ui-text-tertiary)]">{views.length}</span>}
      </Button>

      {open && (
        <div
          role="dialog"
          aria-label="Saved views"
          className="absolute right-0 top-[calc(100%+6px)] z-[var(--ui-z-popover)] w-[300px] rounded-[var(--ui-radius-md)] border border-[var(--ui-border)] bg-[var(--ui-surface-card)] shadow-[var(--ui-shadow-popover)] sp-pop"
        >
          <div className="p-3 border-b border-[var(--ui-border-hairline)] flex flex-col gap-2">
            <span className="text-[length:var(--ui-t-label)] font-medium text-[var(--ui-text-secondary)]">Save the current filters</span>
            <div className="flex items-center gap-1.5">
              <Input
                size="sm"
                fullWidth
                value={name}
                maxLength={60}
                placeholder={canSave ? 'Name this view' : 'Set a filter first'}
                aria-label="View name"
                disabled={!canSave}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && save()}
              />
              <Button size="sm" variant="primary" disabled={!canSave || !name.trim()} onClick={save}>Save</Button>
            </div>
          </div>
          <div className="max-h-[260px] overflow-y-auto p-1.5">
            {views.length === 0 ? (
              <p className="px-2 py-3 text-[length:var(--ui-t-label)] text-[var(--ui-text-tertiary)] leading-[1.45]">
                No saved views yet. Set some filters, name them above, and they will wait here.
              </p>
            ) : (
              views.map((v) => (
                <div key={v.id} className="group flex items-center gap-1 rounded-[var(--ui-radius-xs)] hover:bg-[var(--ui-surface-hover)]">
                  <button
                    type="button"
                    onClick={() => { onApply(v); setOpen(false); }}
                    className="flex-1 min-w-0 text-left px-2 py-2 truncate text-[length:var(--ui-t-control)] text-[var(--ui-text-primary)] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)] rounded-[var(--ui-radius-xs)]"
                  >
                    {v.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete view ${v.name}`}
                    onClick={() => onDelete(v.id)}
                    className="shrink-0 grid place-items-center w-6 h-6 mr-1 rounded-full text-[var(--ui-text-tertiary)] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-[var(--ui-danger-fg)] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)]"
                  >
                    <X size={13} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
