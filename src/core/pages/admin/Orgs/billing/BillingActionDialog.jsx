import { useState } from 'react';
import { Button, Dialog, Field } from 'src/core/primitives';

/**
 * Mount it with a `key` per opening so each starts empty.
 * One question, one answer, then an action: the reference for an offline payment, the reason for a void, the new
 * due date for an extension or a resume. It never calls the server; the section does, and passes back the
 * server's own words in `error` so a refusal is read where the person is looking.
 */
export function BillingActionDialog({
  open, title, description, label, type = 'text', placeholder = '', required = true, minDate = '',
  submitLabel, tone = 'primary', busy = false, error = '', onSubmit, onClose,
}) {
  const [value, setValue] = useState('');

  const trimmed = value.trim();
  const canSubmit = !required || trimmed !== '';

  function handleSubmit(event) {
    event.preventDefault();
    if (canSubmit && !busy) onSubmit(trimmed);
  }

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} loading={busy} disabled={!canSubmit} onClick={handleSubmit}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <Field
          label={label}
          aria-label={label}
          type={type}
          value={value}
          placeholder={placeholder}
          min={type === 'date' && minDate ? minDate : undefined}
          onChange={(event) => setValue(event.target.value)}
          autoFocus
        />
        {error && <p role="alert" className="text-[length:var(--ui-t-body)] text-[var(--ui-danger-fg)]">{error}</p>}
      </form>
    </Dialog>
  );
}
