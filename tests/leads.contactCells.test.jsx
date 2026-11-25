import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { LeadActionsContext } from 'src/products/leads/LeadActionsContext.js';
import { EmailCell, PhoneCell, WebsiteCell } from 'src/products/pages/leads/components/ContactCells.jsx';

const wait = (ms) => act(() => new Promise((r) => setTimeout(r, ms)));
const base = { name: 'Asha Menon', enrichmentStatus: 'enriched' };

describe('contact cells', () => {
  test('one email is a mailto link', () => {
    render(<EmailCell row={{ ...base, connectionDegree: 1, emails: ['asha@acme.com'] }} />);
    expect(screen.getByRole('link', { name: 'asha@acme.com' }).getAttribute('href')).toBe('mailto:asha@acme.com');
  });

  test('several emails show the first with a +N pill', () => {
    render(<EmailCell row={{ ...base, connectionDegree: 1, emails: ['a@x.com', 'b@x.com', 'c@x.com'] }} />);
    expect(screen.getByText('a@x.com')).toBeTruthy();
    expect(screen.getByText('+2')).toBeTruthy();
  });

  test('a javascript: website is shown as text, never a link', () => {
    render(<WebsiteCell row={{ ...base, connectionDegree: 1, websites: ['javascript:alert(1)'] }} />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('javascript:alert(1)')).toBeTruthy();
  });

  test('2nd degree with no email says "Not a connection" and explains why on hover', async () => {
    render(<EmailCell row={{ ...base, connectionDegree: 2, emails: [] }} />);
    expect(screen.getByText('Not a connection')).toBeTruthy();
    fireEvent.mouseEnter(screen.getByRole('button'));
    await wait(200);
    expect(screen.getByText(/only gives out email addresses and phone numbers for people you're connected to/i)).toBeTruthy();
    expect(screen.getByText(/2nd-degree contact/i)).toBeTruthy();
  });

  test('1st degree with no phone says "Not shared"', () => {
    render(<PhoneCell row={{ ...base, connectionDegree: 1, phones: [] }} />);
    expect(screen.getByText('Not shared')).toBeTruthy();
  });

  test('unenriched lead says "Not enriched"', () => {
    render(<EmailCell row={{ name: 'X', enrichmentStatus: 'none', connectionDegree: 1 }} />);
    expect(screen.getByText('Not enriched')).toBeTruthy();
  });

  test('website with none listed', () => {
    render(<WebsiteCell row={{ ...base, connectionDegree: 3, websites: [] }} />);
    expect(screen.getByText('None listed')).toBeTruthy();
  });

  describe('re-enrich action in the popover', () => {
    const open = async () => {
      fireEvent.mouseEnter(screen.getByRole('button'));
      await wait(200);
    };

    test('a "Not a connection" popover offers "Enrich again" and calls reEnrich with the row', async () => {
      const reEnrich = vi.fn();
      const row = { _id: 'l1', ...base, connectionDegree: 2, emails: [] };
      render(
        <LeadActionsContext.Provider value={{ reEnrich, isReEnriching: () => false }}>
          <EmailCell row={row} />
        </LeadActionsContext.Provider>,
      );
      await open();
      fireEvent.click(screen.getByRole('button', { name: /enrich again/i }));
      expect(reEnrich).toHaveBeenCalledWith(row);
      expect(screen.getByText(/one linkedin lookup/i)).toBeTruthy();
    });

    test('shows no button without the Leads page context', async () => {
      render(<EmailCell row={{ _id: 'l1', ...base, connectionDegree: 2, emails: [] }} />);
      await open();
      expect(screen.queryByRole('button', { name: /enrich again/i })).toBeNull();
    });

    test('"Not shared" (already connected) offers no re-enrich', async () => {
      render(
        <LeadActionsContext.Provider value={{ reEnrich: vi.fn(), isReEnriching: () => false }}>
          <PhoneCell row={{ _id: 'l1', ...base, connectionDegree: 1, phones: [] }} />
        </LeadActionsContext.Provider>,
      );
      await open();
      expect(screen.queryByRole('button', { name: /enrich/i })).toBeNull();
    });

    test('a not-enriched lead offers "Enrich now"', async () => {
      render(
        <LeadActionsContext.Provider value={{ reEnrich: vi.fn(), isReEnriching: () => false }}>
          <EmailCell row={{ _id: 'l1', name: 'Asha Menon', enrichmentStatus: 'none' }} />
        </LeadActionsContext.Provider>,
      );
      await open();
      expect(screen.getByRole('button', { name: /enrich now/i })).toBeTruthy();
    });
  });
});
