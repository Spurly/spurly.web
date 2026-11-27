import { useEffect, useRef, useState } from 'react';
import { ORG_BILLING_CONFIRM_MAX_MS, ORG_BILLING_CONFIRM_POLL_MS } from '../constants/constants.js';

/**
 * After the payment page sends the owner back (`?paid=<invoiceId>`), keep re-reading billing until the invoice
 * stops being open, for at most two minutes.
 *
 * The query string is only a hint to START looking: it is never trusted as proof. The answer comes from the
 * server's own reading (`stillOpen`), so a hand-typed `?paid=` shows "confirming" at worst and never "paid".
 *
 *   'idle'        no `?paid=` in the address
 *   'confirming'  looking, every 5 seconds
 *   'confirmed'   the server no longer lists the invoice as open
 *   'timeout'     two minutes passed without a change
 *
 * `loaded` is true once a first answer is in (before that the invoice cannot be called open or not).
 */
export function usePaymentConfirmation({ invoiceId, loaded, stillOpen, onPoll }) {
  const [timedOut, setTimedOut] = useState(false);
  const poll = useRef(onPoll);
  useEffect(() => { poll.current = onPoll; }, [onPoll]);

  let status = 'idle';
  if (invoiceId) {
    if (loaded && !stillOpen) status = 'confirmed';
    else if (timedOut) status = 'timeout';
    else status = 'confirming';
  }
  const watching = status === 'confirming';

  useEffect(() => {
    if (!watching) return undefined;
    const every = setInterval(() => poll.current?.(), ORG_BILLING_CONFIRM_POLL_MS);
    const stop = setTimeout(() => setTimedOut(true), ORG_BILLING_CONFIRM_MAX_MS);
    return () => { clearInterval(every); clearTimeout(stop); };
  }, [watching, invoiceId]);

  return status;
}
