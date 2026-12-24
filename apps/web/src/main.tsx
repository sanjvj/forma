import { Feedback, Menu, ask, message, toast } from './feedback.js';
import { createPortal } from 'react-dom';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { z } from 'zod';
import {
  type DB,
  type Quote,
  type Person,
  type Material,
  type Line,
  type Scope,
  paymentPlan,
  standardPayments,
  quotationTerms,
  initial,
  register,
  assignNumber,
  nextNumber,
  numberStart,
  stages,
  snapshot,
  rs,
  commit,
  copyScope,
  blank,
  changes,
  identify,
  round,
  move,
  discard,
  statuses,
  duplicateSpace,
  duplicateItem,
  newLine,
  convert,
  totals,
  balance,
  calculate,
} from '../../../packages/shared/src/domain.js';
import { download } from './pdf.js';
import './style.css';
import FuseButton from './FuseButton.jsx';
// Keep an archived row mounted during its undo window only.
function ArchiveAction({
  rowId,
  quote,
  pending,
  update,
  settle,
}: {
  rowId: string;
  quote: Quote;
  pending: Set<string>;
  settle: () => void;
  update: (text?: string) => void;
}) {
  useEffect(
    () => () => {
      pending.delete(rowId);
    },
    [pending, rowId],
  );
  return (
    <FuseButton
      background="var(--color-pine)"
      onCommit={() => {
        pending.add(rowId);
        quote.archived = true;
        update('Quotation archived');
      }}
      onUndo={() => {
        pending.delete(rowId);
        quote.archived = false;
        update('Archive undone');
      }}
      onFuseEnd={() => {
        pending.delete(rowId);
        settle();
      }}
    />
  );
}
// React Bits GlideSelect motion adapted for searchable, variable-height rows.
function glide(row: HTMLButtonElement) {
  const list = row.parentElement!;
  list.style.setProperty('--row-top', row.offsetTop + 'px');
  list.style.setProperty('--row-height', row.offsetHeight + 'px');
}

function Dropdown(props: React.ComponentPropsWithoutRef<'select'>) {
  const ref = React.useRef<HTMLSelectElement>(null),
    dlg = React.useRef<HTMLDialogElement>(null);
  const [query, set] = useState(''),
    [items, list] = useState<HTMLOptionElement[]>([]);
  const modal = props['aria-label'] === 'component';
  const [host, place] = useState<HTMLElement>(document.body);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const [expanded, expand] = useState(false);
  React.useLayoutEffect(() => {
    if (!expanded) return;
    const box = dlg.current!,
      control = trigger.current!;
    if (modal) {
      box.showModal();
      box.querySelector('input')?.focus();
      return;
    }
    const position = () => {
      const rect = control.getBoundingClientRect();
      const bottom = window.visualViewport
        ? window.visualViewport.height + window.visualViewport.offsetTop
        : innerHeight;
      const width = Math.min(innerWidth - 24, Math.max(276, rect.width));
      box.style.width = width + 'px';
      box.style.left = Math.max(12, Math.min(rect.left, innerWidth - width - 12)) + 'px';
      box.style.top = rect.bottom + 6 + 'px';
      box.style.maxHeight = Math.max(110, bottom - rect.bottom - 18) + 'px';
    };
    if (control.getBoundingClientRect().bottom > innerHeight - 300)
      control.scrollIntoView({ block: 'center' });
    position();
    box.showPopover();
    if (matchMedia('(pointer:fine)').matches)
      box.querySelector('input')?.focus({ preventScroll: true });
    window.addEventListener('scroll', position, true);
    window.addEventListener('resize', position);
    visualViewport?.addEventListener('resize', position);
    return () => {
      window.removeEventListener('scroll', position, true);
      window.removeEventListener('resize', position);
      visualViewport?.removeEventListener('resize', position);
    };
  }, [expanded, modal]);
  React.useLayoutEffect(() => {
    const list = dlg.current?.querySelector<HTMLElement>('.options');
    if (!list) return;
    list.style.removeProperty('--row-height');
    const selected = list.querySelector<HTMLButtonElement>('button[aria-pressed=true]');
    if (selected) glide(selected);
  }, [expanded, query]);
  function close() {
    const box = dlg.current;
    if (modal) box?.close();
    else if (box?.matches(':popover-open')) box.hidePopover();
    expand(false);
    trigger.current?.focus({ preventScroll: true });
  }
  function show() {
    if (expanded) {
      close();
      return;
    }
    place(ref.current?.closest('dialog') || document.body);
    const el = ref.current!;
    if (el.matches(':disabled')) return;
    set('');
    list(Array.from(el.options).filter((x) => !x.disabled));
    expand(true);
  }
  const filtered = items.filter(
    (x) => x.value === '__add' || x.text.toLowerCase().includes(query.trim().toLowerCase()),
  );
  function choose(o: HTMLOptionElement) {
    const el = ref.current!,
      prior = el.value;
    close();
    el.value = o.value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if (o.value === '__add') el.value = prior;
  }
  return (
    <>
      <span className="select-wrap">
        <select
          {...props}
          ref={ref}
          className="dropdown"
          tabIndex={'showPopover' in HTMLElement.prototype ? -1 : 0}
          onFocus={() => {
            if ('showPopover' in HTMLElement.prototype)
              trigger.current?.focus({ preventScroll: true });
          }}
        />
        <button
          type="button"
          ref={trigger}
          className="pick-trigger"
          aria-label={props['aria-label'] || props.name || 'Choose option'}
          aria-haspopup="dialog"
          aria-expanded={expanded}
          onClick={(e) => {
            e.preventDefault();
            show();
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              show();
            }
          }}
        />
      </span>
      {expanded &&
        createPortal(
          <dialog
            className={modal ? 'picker' : 'picker anchored'}
            aria-label="Search choices"
            ref={dlg}
            popover={modal ? undefined : 'auto'}
            onToggle={(e) => {
              if (!modal && e.newState === 'closed') expand(false);
            }}
            onClose={() => expand(false)}
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === dlg.current) close();
            }}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <div>
              <div className="between">
                <input
                  type="search"
                  placeholder="Search options…"
                  aria-label="Search options"
                  value={query}
                  onChange={(e) => set(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const o = filtered.find((x) => x.value !== '__add');
                      if (o) choose(o);
                    }
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      dlg.current?.querySelector<HTMLButtonElement>('.options button')?.focus();
                    }
                  }}
                />
                <button type="button" aria-label="Close choices" onClick={close}>
                  ×
                </button>
              </div>
              <div className="options">
                {filtered.map((x, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={x.selected}
                    onPointerEnter={(e) => glide(e.currentTarget)}
                    onFocus={(e) => glide(e.currentTarget)}
                    onKeyDown={(e) => {
                      if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
                        e.preventDefault();
                        const b =
                          e.key === 'ArrowDown'
                            ? e.currentTarget.nextElementSibling
                            : e.currentTarget.previousElementSibling;
                        if (b instanceof HTMLElement) b.focus();
                      }
                    }}
                    onClick={() => choose(x)}
                  >
                    {x.text}
                  </button>
                ))}
                {!filtered.some((x) => x.value !== '__add') && <p>No matching options</p>}
              </div>
            </div>
          </dialog>,
          host,
        )}
    </>
  );
}
function Order({
  index,
  length,
  run,
  label,
}: {
  index: number;
  length: number;
  run: (n: number) => void;
  label: string;
}) {
  return (
    <div className="order">
      {[-1, 1].map((step) => (
        <button
          type="button"
          key={step}
          aria-label={'Move ' + label + (step === 1 ? ' down' : ' up')}
          disabled={index + step < 0 || index + step >= length}
          onClick={() => run(step)}
        >
          {step === 1 ? '↓' : '↑'}
        </button>
      ))}
    </div>
  );
}
function Compare({ db, q }: { db: DB; q: Quote }) {
  const [a, A] = useState(0),
    [b, B] = useState(q.versions.length - 1);
  const sides = [a, b].map((k) => totals(q.versions[k], db).total),
    delta = round(sides[1] - sides[0]),
    rows = changes(q.versions[a], q.versions[b], db);
  const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + rs(Math.abs(n));
  return (
    <div className="review">
      <div className="compare">
        {sides.map((value, j) => (
          <div key={j}>
            <label>
              {j ? 'To' : 'From'}
              <Dropdown
                aria-label={j ? 'Second version' : 'First version'}
                value={j ? b : a}
                onChange={(e) => (j ? B : A)(+e.target.value)}
              >
                {q.versions.map((_, k) => (
                  <option key={k} value={k}>
                    V{k + 1}
                  </option>
                ))}
              </Dropdown>
            </label>
            <h3>{rs(value)}</h3>
          </div>
        ))}
      </div>
      <div className="delta between">
        Net change <b>{signed(delta)}</b>
      </div>
      {!rows.length && <p>No differences in scope or pricing.</p>}
      {['Added', 'Removed', 'Changed'].map((kind) => {
        const group = rows.filter((r) => r.kind === kind);
        return group.length ? (
          <div key={kind} className={'change ' + kind}>
            <h3>
              {kind === 'Added' ? '+ ' : kind === 'Removed' ? '− ' : '↔ '}
              {kind} ({group.length})
            </h3>
            {group.map(({ before, after }, i) => (
              <div key={i} className="diff-row">
                <div className="between">
                  <b>
                    {(after || before)?.group} / {(after || before)?.name}
                  </b>
                  <b>{signed(round((after?.amount ?? 0) - (before?.amount ?? 0)))}</b>
                </div>
                {[before, after].map(
                  (entry, j) =>
                    entry && (
                      <div key={j} className={j ? 'plus' : 'minus'}>
                        <b>
                          {j ? '+' : '−'} V{(j ? b : a) + 1}
                        </b>
                        <div>
                          {entry.group} · {entry.name} · {entry.detail}
                        </div>
                        <b>{rs(entry.amount)}</b>
                      </div>
                    ),
                )}
              </div>
            ))}
          </div>
        ) : null;
      })}
    </div>
  );
}
function ContactDialog({
  children,
  close,
  title,
}: {
  children: React.ReactNode;
  close: () => void;
  title: string;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector('input')?.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="contact-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog-body">
        <div className="between">
          <h2 id="contact-title">{title}</h2>
          <button aria-label="Close" onClick={close}>
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function SpaceTitle({
  name,
  change,
  locked,
}: {
  name: string;
  change: (name: string) => void;
  locked: boolean;
}) {
  const [editing, edit] = useState(!name),
    original = React.useRef(name);
  if (locked || !editing)
    return (
      <div className="room-title">
        <h2>{name}</h2>
        {!locked && (
          <button
            className="pencil"
            onClick={() => {
              original.current = name;
              edit(true);
            }}
            aria-label={'Edit ' + name}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4" />
            </svg>
            Edit
          </button>
        )}
      </div>
    );
  return (
    <div className="room-title">
      <input
        autoFocus
        className="space"
        aria-label="Space name"
        placeholder="Space name, e.g. Kitchen"
        value={name}
        onChange={(e) => change(e.target.value)}
        onBlur={() => {
          if (name.trim()) {
            change(name.trim());
            edit(false);
          } else if (original.current) {
            change(original.current);
            edit(false);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape' && original.current) {
            change(original.current);
            edit(false);
          }
        }}
      />
      <button
        className="pencil"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (name.trim()) {
            change(name.trim());
            edit(false);
          }
        }}
      >
        Done
      </button>
    </div>
  );
}

const schema = snapshot.extend({
  verified: z.boolean().optional(),
  email: z.email(),
  account: z.uuid(),
});
type Session = z.infer<typeof schema>;
async function api(path: string, data?: unknown) {
  const res = await fetch('/api/' + path, {
    method: data ? (path === 'workspace' ? 'PUT' : 'POST') : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Forma': '1' },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (res.status === 409 && path === 'workspace')
    throw Error('Conflict: another tab saved a newer workspace.');
  if ((res.status === 401 || res.status === 403) && path === 'workspace' && data)
    window.dispatchEvent(new Event('forma-lock'));
  const json: unknown = await res.json();
  if (!res.ok) throw Error(z.object({ error: z.string() }).parse(json).error);
  return json;
}
const fields = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(
    [...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v).trim()]),
  );
};
const uid = () => crypto.randomUUID();
function notifyAccountChange() {
  try {
    localStorage.setItem('forma-session-change', crypto.randomUUID());
  } catch {
    /* session checks also run on focus */
  }
}
type Mode = 'login' | 'signup' | 'forgot' | 'reset' | 'verify' | 'activate';
const link =
  location.pathname === '/account'
    ? location.hash.match(/^#(signup|reset|verify)=([a-f0-9]{64})$/)
    : null;
if (location.pathname === '/account') {
  if (location.hash) history.replaceState(null, '', '/account');
  // Following a second email link in this tab changes only the fragment.
  window.addEventListener('hashchange', () => {
    if (location.hash) location.reload();
  });
}

function Delivery({ local }: { local: boolean }) {
  return local ? (
    <p className="mail-preview">
      Local testing · No email was sent. Eligible links are saved in the private .local/outbox
      folder.
    </p>
  ) : null;
}
function Login() {
  const [mode, change] = useState<Mode>(
    link?.[1] === 'reset'
      ? 'reset'
      : link?.[1] === 'verify'
        ? 'verify'
        : link
          ? 'activate'
          : 'login',
  );
  const [email, setEmail] = useState('');
  const [error, err] = useState(
    location.pathname === '/account' && !link
      ? 'This link is incomplete. Open the link in your latest email.'
      : '',
  );
  const [pending, busy] = useState(false);
  const [sent, setSent] = useState(false);
  const [local, setLocal] = useState(false);
  const [success, setSuccess] = useState('');
  const [remaining, count] = useState(0);
  useEffect(() => {
    if (!remaining) return;
    const timer = setTimeout(() => count(remaining - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);
  const request = mode === 'signup' || mode === 'forgot';
  const newPassword = mode === 'activate' || mode === 'reset';
  function go(next: Mode) {
    change(next);
    err('');
    setSent(false);
    setSuccess('');
    count(0);
  }
  const title = {
    login: 'Welcome back',
    signup: 'Create your studio',
    forgot: 'Forgot password?',
    reset: 'Choose a new password',
    activate: 'Set your password',
    verify: 'Verify your email',
  }[mode];
  const action = {
    login: 'Sign in',
    signup: 'Send verification link',
    forgot: 'Send reset link',
    reset: 'Reset password',
    activate: 'Verify and create account',
    verify: 'Verify email',
  }[mode];
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const data = new FormData(e.currentTarget);
    const password = data.get('password');
    if (newPassword && password !== data.get('confirm')) {
      err('Passwords do not match. Re-enter the same password in both fields.');
      return;
    }
    err('');
    busy(true);
    try {
      if (request) {
        const response = await api(mode, { email: email.trim() });
        setLocal(z.object({ mode: z.string() }).parse(response).mode === 'local');
        setSent(true);
        count(60);
      } else if (mode === 'login') {
        await api('login', { email: email.trim(), password });
        notifyAccountChange();
        if (location.pathname === '/account') location.replace('/dashboard');
        else location.reload();
      } else {
        await api('complete', { token: link?.[2], purpose: link?.[1], password });
        if (mode === 'verify') {
          location.replace('/settings');
          return;
        }
        if (mode === 'reset') {
          try {
            localStorage.setItem('forma-recheck', crypto.randomUUID());
          } catch {
            /* Recheck on focus. */
          }
        }
        go('login');
        setSuccess(
          mode === 'reset'
            ? 'Password updated. All previous sessions have ended. Sign in again.'
            : 'Email verified. Your studio is ready. Sign in to continue.',
        );
      }
    } catch (x) {
      err(message(x));
    } finally {
      busy(false);
    }
  }
  return (
    <main className="login">
      <div className="hero">
        <small>FORMA　 /　 INTERIOR STUDIO</small>
        <h1>Room by room.</h1>
        <p>One place for your clients and quotations.</p>
      </div>
      <form key={mode} className="account-form" onSubmit={submit}>
        <h2>{sent ? 'Check your email' : title}</h2>
        {success && (
          <p role="status" className="account-success">
            {success}
          </p>
        )}
        {sent ? (
          <div role="status">
            <p>
              {mode === 'signup'
                ? 'If this address is available, a verification link will arrive at '
                : 'If this address belongs to a verified account, a reset link will arrive at '}
              <b>{email}</b>. The link expires in {mode === 'signup' ? 30 : 15} minutes.
            </p>
            <Delivery local={local} />
          </div>
        ) : (
          <>
            {mode === 'forgot' && (
              <p>
                Enter your verified studio email. We’ll send you a single-use password reset link.
              </p>
            )}
            {mode === 'signup' && (
              <p>Verify your email first, then choose a password to open your studio.</p>
            )}
            {mode === 'verify' && (
              <p>Confirm your existing studio password to enable email recovery.</p>
            )}
            {(request || mode === 'login') && (
              <label>
                Email
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            )}
            {!request && (
              <label>
                {newPassword ? 'New password' : 'Password'}
                <input
                  required
                  name="password"
                  type="password"
                  autoComplete={newPassword ? 'new-password' : 'current-password'}
                  minLength={10}
                  maxLength={128}
                  placeholder="At least 10 characters"
                />
              </label>
            )}
            {newPassword && (
              <label>
                Confirm password
                <input
                  required
                  name="confirm"
                  autoComplete="new-password"
                  type="password"
                  minLength={10}
                  maxLength={128}
                />
              </label>
            )}
          </>
        )}
        {error && (
          <div className="problem" role="alert">
            {error}
          </div>
        )}
        <button className="primary" disabled={pending || !!remaining} aria-busy={pending}>
          {pending
            ? 'Working…'
            : sent
              ? remaining
                ? 'Resend in ' + remaining + 's'
                : 'Resend email'
              : action}
        </button>
        <div className="between">
          {mode === 'login' ? (
            <>
              <button type="button" disabled={pending} onClick={() => go('forgot')}>
                Forgot password?
              </button>
              <button type="button" disabled={pending} onClick={() => go('signup')}>
                Create account
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={pending} onClick={() => go('login')}>
                Back to sign in
              </button>
              {sent && (
                <button type="button" disabled={pending} onClick={() => go(mode)}>
                  Change email
                </button>
              )}
              {newPassword && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => go(mode === 'reset' ? 'forgot' : 'signup')}
                >
                  Request new link
                </button>
              )}
            </>
          )}
        </div>
      </form>
    </main>
  );
}
function Verification({ session }: { session: Session }) {
  const [state, set] = useState<'idle' | 'working' | 'smtp' | 'local'>('idle');
  const [error, err] = useState('');
  async function send() {
    set('working');
    err('');
    try {
      const response = await api('verify', {});
      set(z.object({ mode: z.enum(['local', 'smtp']) }).parse(response).mode);
    } catch (x) {
      set('idle');
      err(message(x));
    }
  }
  const sent = state === 'local' || state === 'smtp';
  useEffect(() => {
    if (!sent) return;
    const id = setTimeout(() => set('idle'), 60000);
    return () => clearTimeout(id);
  }, [sent]);
  return (
    <section className="verification">
      <div className="between">
        <div>
          <h2>Account email</h2>
          <p>{session.email}</p>
        </div>
        {session.verified ? (
          <strong className="account-success">✓ Verified</strong>
        ) : (
          <button className="primary" disabled={state !== 'idle'} onClick={send}>
            {sent ? 'Link requested' : state === 'working' ? 'Sending…' : 'Verify email'}
          </button>
        )}
      </div>
      {!session.verified && (
        <p role="status">
          {sent
            ? 'Open the verification link within 30 minutes, then return here and refresh.'
            : 'Verify this email to enable password recovery.'}
        </p>
      )}
      <Delivery local={state === 'local'} />
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
function Start() {
  const [s, set] = useState<Session>(),
    [error, err] = useState('');
  useEffect(() => {
    api('workspace')
      .then((x) => set(schema.parse(x)))
      .catch((x) => err(message(x)));
  }, []);
  useEffect(() => {
    if (!s) return;
    let alive = true;
    let timer = 0;
    function lock() {
      if (!alive) return;
      alive = false;
      set(undefined);
      err('Sign in again.');
    }
    async function check() {
      try {
        const active = z
          .object({ account: z.uuid(), expires: z.string() })
          .parse(await api('session'));
        if (!alive) return;
        if (active.account !== s?.account) return lock();
        clearTimeout(timer);
        timer = window.setTimeout(lock, Math.max(0, Date.parse(active.expires) - Date.now()));
      } catch (x) {
        if (!(x instanceof TypeError)) lock();
      }
    }
    function changed(e: StorageEvent) {
      if (e.key === 'forma-session-change') lock();
      if (e.key === 'forma-recheck') void check();
    }
    window.addEventListener('storage', changed);
    window.addEventListener('forma-lock', lock);
    window.addEventListener('pageshow', check);
    window.addEventListener('focus', check);
    void check();
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener('storage', changed);
      window.removeEventListener('forma-lock', lock);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('focus', check);
    };
  }, [s]);
  if (error)
    return error.includes('Sign in') ? (
      <>
        <Feedback key="signed-out" />
        <Login />
      </>
    ) : (
      <main>
        {error}
        <button onClick={() => location.reload()}>Retry</button>
      </main>
    );
  return s ? (
    <>
      <Feedback />
      <Studio s={s} />
    </>
  ) : (
    <main className="waiting" aria-busy="true">
      <strong>◫ Forma</strong>
      <p>
        <i className="spin" /> Opening your studio…
      </p>
      <div />
      <div />
    </main>
  );
}
function Num({
  v,
  set,
  label,
  max = 1e10,
}: {
  v: number;
  set: (n: number) => void;
  label: string;
  max?: number;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        inputMode="decimal"
        min={0}
        max={max}
        step="any"
        value={v || ''}
        placeholder="0"
        onChange={(e) => set(Math.min(max, Math.max(0, +e.target.value)))}
      />
    </label>
  );
}
function Studio({ s }: { s: Session }) {
  const db = s.workspace,
    [page, go] = useState('Dashboard'),
    [status, setStatus] = useState('Saved'),
    [error, err] = useState(''),
    [active, select] = useState<Quote>(),
    [version, ver] = useState(0),
    [target, setTarget] = useState(''),
    [source, copy] = useState<Scope>(),
    [person, setPerson] = useState<Person>(),
    [filterStatus, setFilterStatus] = useState(''),
    [search, find] = useState(''),
    [from, start] = useState(''),
    [to, end] = useState(''),
    [lo, min] = useState<number>(),
    [hi, max] = useState<number>(),
    [, refresh] = useState(0);
  const backupKey = 'forma.pending.' + s.account;
  const [conflict, block] = useState(false);
  function backup() {
    try {
      sessionStorage.setItem(backupKey, JSON.stringify(s));
    } catch {
      err('Browser recovery storage unavailable. Keep this tab open until saved.');
    }
  }
  const [syncError, syncFail] = useState('');
  const notice = React.useRef('');
  const queue = React.useRef({ running: false, blocked: false, dirty: false, timer: 0 });
  const persist = async () => {
    const state = queue.current;
    if (state.running || !state.dirty || state.blocked) return;
    state.running = true;
    setStatus('Saving…');
    state.dirty = false;
    try {
      await api('workspace', s);
      s.revision++;
      state.running = false;
      if (state.dirty) {
        backup();
        void persist();
      } else {
        try {
          sessionStorage.removeItem(backupKey);
        } catch {
          /* storage unavailable */
        }
        setStatus('Saved');
        syncFail('');
        if (notice.current) {
          toast(notice.current);
          notice.current = '';
        }
      }
    } catch (x) {
      if (state.blocked) return;
      state.dirty = true;
      state.running = false;
      if (message(x).includes('Conflict:')) {
        block(true);
        state.blocked = true;
        document.querySelectorAll('dialog[open]').forEach((d) => {
          if (d instanceof HTMLDialogElement) d.close();
        });
        window.scrollTo(0, 0);
        setStatus('Conflict');
      } else {
        setStatus('Retry');
        notice.current = 'Changes synced';
        if (x instanceof TypeError) {
          clearTimeout(state.timer);
          state.timer = window.setTimeout(persist, 5000);
        }
      }
      syncFail(message(x));
    }
  };
  const update = (text?: string) => {
    if (typeof text === 'string') notice.current = text;
    refresh((x) => x + 1);
    const state = queue.current;
    state.dirty = true;
    backup();
    if (state.blocked) return;
    setStatus('Saving…');
    clearTimeout(state.timer);
    state.timer = window.setTimeout(persist, 260);
  };
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (queue.current.dirty || queue.current.running) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    try {
      const raw = sessionStorage.getItem(backupKey);
      if (raw) {
        const recovery = schema.parse(JSON.parse(raw));
        if (recovery.account === s.account) {
          if (JSON.stringify(db) === JSON.stringify(recovery.workspace))
            sessionStorage.removeItem(backupKey);
          else if (recovery.revision === s.revision) {
            Object.assign(db, recovery.workspace);
            update();
          } else {
            queue.current.blocked = true;
            block(true);
            setStatus('Conflict');
            err('Earlier unsaved work differs from the server. Export it before reloading.');
          }
        }
      }
    } catch {
      err('Unable to read recovery storage.');
    }
    function flush() {
      void persist();
    }
    window.addEventListener('online', flush);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', warn);
    return () => {
      queue.current.blocked = true;
      clearTimeout(queue.current.timer);
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('online', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, []);
  const pending = React.useMemo(() => new Set<string>(), [page]);
  const draftVisible = (q: Quote) => q.draft && (!q.archived || pending.has('draft-' + q.id));
  const visible = (q: Quote) => !q.archived || pending.has(q.id);
  const people = db.people,
    personOf = (q: Quote) => people.find((p) => p.id === q.person)!,
    records = register(db, visible),
    amounts = records.map((x) => x.total),
    lower = Math.min(...amounts),
    upper = Math.max(...amounts);
  const routes: Record<string, string> = {
    Dashboard: '/dashboard',
    Leads: '/leads',
    Customers: '/customers',
    Quotation: '/quotations',
    Archive: '/quotations/archive',
    'Studio settings': '/settings',
    'New quotation': '/quotations/new',
  };
  function route() {
    const url = new URL(location.href),
      path = url.pathname;
    let name = Object.keys(routes).find((k) => routes[k] === path) || 'Dashboard';
    const match = path.match(/^\/quotations\/([a-f0-9-]+)\/(draft|v[0-9]+)$/);
    if (match) {
      const q = db.quotes.find((x) => x.id === match[1] && !x.archived);
      const n = match[2] === 'draft' ? 0 : Number(match[2].slice(1));
      if (q && (n ? q.versions[n - 1] : q.draft)) {
        select(q);
        ver(n);
        name = 'Editor';
      } else {
        name = 'Quotation';
        history.replaceState(history.state, '', '/quotations');
      }
    }
    if (name === 'New quotation') {
      const id = url.searchParams.get('contact') || '';
      setTarget(db.people.some((p) => p.id === id) ? id : '');
      copy(
        db.quotes.find((q) => q.id === url.searchParams.get('copy'))?.versions[
          Number(url.searchParams.get('v')) - 1
        ],
      );
    }
    go(name);
    setPerson(undefined);
    find('');
    err('');
    window.scrollTo(0, 0);
  }
  function visit(url: string, replace = false) {
    if (location.pathname + location.search !== url) {
      if (replace) history.replaceState(history.state, '', url);
      else history.pushState({ forma: true }, '', url);
    }
    route();
  }
  React.useLayoutEffect(() => {
    if (['/', '/index.html'].includes(location.pathname))
      history.replaceState(null, '', '/dashboard');
    route();
    window.addEventListener('popstate', route);
    return () => window.removeEventListener('popstate', route);
  }, []);
  function nav(name: string) {
    visit(routes[name]);
  }
  function open(q: Quote, n = 0) {
    visit(
      '/quotations/' + q.id + '/' + (n ? 'v' + n : 'draft'),
      page === 'New quotation' || (page === 'Editor' && active === q && !q.draft && !version),
    );
  }
  function create(id = '', v?: Scope) {
    visit(
      routes['New quotation'] +
        (id ? '?contact=' + id : v && active ? '?copy=' + active.id + '&v=' + version : ''),
    );
  }
  const preset = lo === 500000 && hi === 1000000;
  function make(e: React.FormEvent<HTMLFormElement>) {
    const a = fields(e);
    const q: Quote = {
      person: a.person,
      name: a.name,
      property: a.property,
      budget: +a.budget,
      id: uid(),
      draft: source ? copyScope(source, !!a.discount, !!a.tax) : blank(db),
      versions: [],
      base: 0,
    };
    if (!q.name || !q.property) return err('Enter the project name and property type.');
    db.quotes.unshift(q);
    update();
    open(q);
  }
  function stagesForm(e: React.FormEvent<HTMLFormElement>) {
    const a = fields(e),
      stage = stages.find((x) => x === a.stage)!;
    if (!a.name || !a.mobile || !a.location) return err('Complete the contact fields.');
    const p = {
      name: a.name,
      email: a.email,
      location: a.location,
      mobile: a.mobile,
      stage,
      customer: page === 'Customers' || stage === 'Converted',
      id: person?.id || uid(),
    };
    if (person?.id) Object.assign(person, p);
    else people.unshift(p);
    setPerson(undefined);
    update(person?.id ? 'Contact updated' : 'Contact added');
  }
  function card(q: Quote, saved = false) {
    return (
      <article key={q.id}>
        <div>
          <b>{q.name}</b>
          {q.number && <strong className="quote-ref"> · {q.number}</strong>} ·{' '}
          {q.versions.length ? q.status || 'Saved' : 'Draft'}
          <p>
            {personOf(q).name} · {q.property}
          </p>
        </div>
        <div className="actions">
          {page === 'Archive' ? (
            <button
              onClick={() => {
                q.archived = false;
                update('Quotation restored');
              }}
            >
              Restore
            </button>
          ) : (
            <ArchiveAction
              rowId={saved ? q.id : 'draft-' + q.id}
              quote={q}
              pending={pending}
              update={update}
              settle={() => refresh((x) => x + 1)}
            />
          )}
          {!q.archived && q.draft && (
            <button
              onClick={async () => {
                if (
                  await ask(
                    'Discard draft?',
                    q.versions.length
                      ? 'Your saved versions will stay available. Unsaved changes will be lost.'
                      : 'This is the only draft of ' +
                          q.name +
                          '. Discarding it removes the quotation.',
                    'Discard changes',
                  )
                ) {
                  discard(db, q);
                  update('Draft discarded');
                }
              }}
            >
              Discard draft
            </button>
          )}
          {!q.archived && q.draft && <button onClick={() => open(q)}>Resume draft</button>}
          {!q.archived && q.versions.length > 0 && (
            <button onClick={() => open(q, q.versions.length)}>
              V{q.versions.length} · {rs(totals(q.versions.at(-1)!, db).total)}
            </button>
          )}
        </div>
      </article>
    );
  }
  const contactList = people.filter(
    (x) =>
      x.customer === (page === 'Customers') &&
      [x.name, x.mobile, x.email, x.location]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const filter = (
    <input
      aria-label="Search"
      placeholder="Search…"
      value={search}
      onChange={(e) => find(e.target.value)}
    />
  );
  const shown = records.filter(
    ({ date, q, total }) =>
      (!filterStatus || filterStatus === (q.status || 'Saved')) &&
      (!from || date >= from) &&
      (!to || date <= to) &&
      total >= (lo ?? lower) &&
      total <= (hi ?? upper) &&
      [q.number, q.name, personOf(q).name].join(' ').toLowerCase().includes(search.toLowerCase()),
  );
  const pages = ['Dashboard', 'Leads', 'Customers', 'Quotation'];
  return (
    <>
      <Menu page={page} nav={nav} pages={pages} />
      <main>
        <div className="between">
          <small>{s.email}</small>
          <span className="save-state" role="status">
            {status === 'Saving…' && <i className="spin" />}
            {status}
          </span>
        </div>
        {conflict && (
          <section role="alert">
            A different revision is saved. Changes are paused.{' '}
            <button
              onClick={() => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(
                  new Blob([sessionStorage.getItem(backupKey) || JSON.stringify(s)], {
                    type: 'application/json',
                  }),
                );
                a.download = 'forma-unsaved-private.json';
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 2000);
              }}
            >
              Download private backup
            </button>
            <button
              onClick={async () => {
                if (
                  await ask(
                    'Reload server copy?',
                    'Local changes will be lost. Download a private backup first if you need them.',
                    'Reload copy',
                  )
                ) {
                  sessionStorage.removeItem(backupKey);
                  queue.current.dirty = false;
                  location.reload();
                }
              }}
            >
              Reload server copy
            </button>
          </section>
        )}
        {(syncError || error) && !conflict && (
          <section className="problem" role="alert">
            <div>
              <b>{syncError ? 'Changes haven’t synced' : 'Please check this entry'}</b>
              <p>{syncError || error}</p>
            </div>{' '}
            <button
              onClick={() => {
                err('');
                void persist();
              }}
            >
              {status === 'Retry' ? 'Retry save' : 'Dismiss'}
            </button>
          </section>
        )}
        <div inert={conflict}>
          {page !== 'Dashboard' && (
            <button
              className="go-back"
              onClick={() => {
                if (history.state?.forma) history.back();
                else
                  nav(
                    ['Editor', 'Archive', 'New quotation'].includes(page)
                      ? 'Quotation'
                      : 'Dashboard',
                  );
              }}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="19"
                height="19"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 12H4m7-7-7 7 7 7" />
              </svg>{' '}
              Back
            </button>
          )}
          {page === 'Dashboard' && (
            <>
              <div className="hero">
                <small>YOUR WORKSPACE</small>
                <h1>Studio overview</h1>
                <button className="primary" onClick={() => create()}>
                  ＋ New quotation
                </button>
              </div>
              <div className="bento">
                {pages.slice(1).map((p, i) => (
                  <button key={p} onClick={() => nav(p)}>
                    <small>{p} ↗</small>
                    <h2>
                      {i === 2
                        ? records.length
                        : people.filter((x) => x.customer === (i === 1)).length}
                    </h2>
                  </button>
                ))}
                <section className="chart">
                  <small>Saved quotations · latest version</small>
                  <h2>{rs(amounts.reduce((a, b) => a + b, 0))}</h2>
                  {records.slice(0, 5).map(({ q, total }) => (
                    <button key={q.id} onClick={() => open(q, q.versions.length)}>
                      <div className="between">
                        {q.number && q.number + ' · '}
                        {q.name}
                        <b>{rs(total)}</b>
                      </div>
                      <progress max={upper || 1} value={total} />
                    </button>
                  ))}
                  {!records.length && <p>Save your first quotation to compare project values.</p>}
                </section>
                <section>
                  <h2>Drafts</h2>
                  {db.quotes
                    .filter((q) => draftVisible(q))
                    .slice(0, 4)
                    .map((q) => card(q))}
                  {!db.quotes.some((q) => draftVisible(q)) && <p>No drafts yet.</p>}
                </section>
              </div>
            </>
          )}
          {['Leads', 'Customers'].includes(page) && (
            <>
              <div className="between">
                <h1>{page}</h1>
                <button
                  className="primary"
                  onClick={() =>
                    setPerson({
                      id: '',
                      name: '',
                      email: '',
                      mobile: '',
                      location: '',
                      stage: page === 'Leads' ? 'New enquiry' : 'Converted',
                      customer: page === 'Customers',
                    })
                  }
                >
                  ＋ Add {page === 'Leads' ? 'lead' : 'customer'}
                </button>
              </div>
              {person && (
                <ContactDialog
                  close={() => setPerson(undefined)}
                  title={(person.id ? 'Edit ' : 'New ') + (page === 'Leads' ? 'lead' : 'customer')}
                >
                  <form key={person.id} onSubmit={stagesForm}>
                    <div className="grid">
                      {(['name', 'mobile', 'location', 'email'] as const).map((k) => (
                        <label key={k}>
                          {k}
                          <input
                            required
                            name={k}
                            type={k === 'email' ? 'email' : k === 'mobile' ? 'tel' : 'text'}
                            pattern={k === 'email' ? undefined : '.*\\S.*'}
                            defaultValue={person[k]}
                          />
                        </label>
                      ))}
                      <label>
                        Stage
                        <Dropdown name="stage" defaultValue={person.stage}>
                          {stages.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </Dropdown>
                      </label>
                    </div>
                    <div className="actions">
                      <button className="primary">Save contact</button>
                      <button type="button" onClick={() => setPerson(undefined)}>
                        Cancel
                      </button>
                    </div>
                  </form>
                </ContactDialog>
              )}
              <section>
                {filter}
                {contactList.map((x) => (
                  <article key={x.id}>
                    <div>
                      <b>{x.name}</b> · {x.stage}
                      <p>
                        {x.mobile} · {x.location} · {x.email}
                      </p>
                    </div>
                    <div className="actions">
                      <button onClick={() => setPerson(x)}>Edit</button>
                      {!x.customer && (
                        <button
                          onClick={() => {
                            convert(x);
                            update('Lead converted to customer');
                          }}
                        >
                          Convert to customer
                        </button>
                      )}
                      <button className="primary" onClick={() => create(x.id)}>
                        Make quotation
                      </button>
                    </div>
                  </article>
                ))}
                {!contactList.length && <p>No matching contacts. Add a contact to get started.</p>}
              </section>
            </>
          )}
          {page === 'New quotation' && (
            <>
              <h1>{source ? 'Copy quotation' : 'New quotation'}</h1>
              <form onSubmit={make}>
                <label>
                  Customer or lead
                  <Dropdown
                    name="person"
                    value={target}
                    required
                    onChange={(e) => {
                      setTarget(e.target.value);
                      const u = new URL(location.href);
                      u.searchParams.set('contact', e.target.value);
                      history.replaceState(history.state, '', u);
                    }}
                  >
                    <option value="">Choose a contact</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.location} · {p.customer ? 'Customer' : 'Lead'}
                      </option>
                    ))}
                  </Dropdown>
                </label>
                {people
                  .filter((x) => x.id === target)
                  .map((x) => (
                    <p key={x.id}>
                      {x.mobile} · {x.email} · {x.location}
                      {!x.customer ? ' · Converts on first save' : ''}
                    </p>
                  ))}
                <button type="button" onClick={() => nav('Customers')}>
                  Add customer
                </button>
                <div className="grid">
                  <label>
                    Project name
                    <input name="name" required />
                  </label>
                  <label>
                    Property type
                    <input name="property" placeholder="2BHK" required />
                  </label>
                  <label>
                    Budget ₹<input type="number" min="0" step="any" name="budget" required />
                  </label>
                </div>
                {source &&
                  ['discount', 'tax'].map((k) => (
                    <label key={k}>
                      <input type="checkbox" name={k} /> Copy {k}
                    </label>
                  ))}
                <button className="primary">Create draft</button>
              </form>
            </>
          )}
          {page === 'Quotation' && (
            <>
              <div className="between">
                <h1>Quotations</h1>
                <button className="archive-link" onClick={() => nav('Archive')}>
                  Archived ({db.quotes.filter((q) => q.archived).length})
                </button>
                <button className="primary" onClick={() => create()}>
                  ＋ New quotation
                </button>
              </div>
              <section>
                <h2>Drafts</h2>
                {db.quotes.filter((q) => draftVisible(q)).map((q) => card(q))}
                {!db.quotes.some((q) => draftVisible(q)) && <p>No unfinished quotations.</p>}
              </section>
              <section>
                <h2>Saved quotations</h2>
                <label>
                  Status
                  <Dropdown value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                    <option value="">All statuses</option>
                    {statuses.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </Dropdown>
                </label>
                <div className="grid">
                  {filter}
                  <label>
                    From
                    <input type="date" value={from} onChange={(e) => start(e.target.value)} />
                  </label>
                  <label>
                    To
                    <input type="date" value={to} onChange={(e) => end(e.target.value)} />
                  </label>
                  {records.length > 0 && (
                    <>
                      <label>
                        Min {rs(lo ?? lower)}
                        <input
                          type="range"
                          step="any"
                          min={lower}
                          max={upper}
                          value={lo ?? lower}
                          onChange={(e) => min(+e.target.value)}
                        />
                      </label>
                      <label>
                        Max {rs(hi ?? upper)}
                        <input
                          type="range"
                          step="any"
                          min={lower}
                          max={upper}
                          value={hi ?? upper}
                          onChange={(e) => max(+e.target.value)}
                        />
                      </label>
                    </>
                  )}
                </div>
                <button
                  className="preset"
                  aria-pressed={preset}
                  onClick={() => {
                    min(preset ? undefined : 500000);
                    max(preset ? undefined : 1000000);
                  }}
                >
                  ₹5–10 lakh
                </button>
                <button
                  onClick={() => {
                    setFilterStatus('');
                    min(undefined);
                    max(undefined);
                    start('');
                    end('');
                    find('');
                  }}
                >
                  Clear filters
                </button>
                {shown.map(({ q }) => card(q, true))}
                {!shown.length && <p>No matching quotations.</p>}
              </section>
            </>
          )}
          {page === 'Archive' && (
            <>
              <h1>Archived quotations</h1>
              <section>
                {filter}
                {db.quotes
                  .filter(
                    (q) =>
                      q.archived &&
                      [q.number, q.name, personOf(q).name]
                        .join(' ')
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                  )
                  .map((q) => card(q))}
                {!db.quotes.some(
                  (q) =>
                    q.archived &&
                    [q.number, q.name, personOf(q).name]
                      .join(' ')
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                ) && <p>No archived quotations found.</p>}
              </section>
            </>
          )}
          {page === 'Editor' && active && (
            <Editor
              key={active.id + ':' + version}
              db={db}
              q={active}
              n={version}
              update={update}
              open={open}
              create={create}
              error={err}
            />
          )}
          {page === 'Studio settings' && (
            <Settings
              status={status}
              session={s}
              db={db}
              update={update}
              logout={async () => {
                if (status !== 'Saved') return err('Finish saving before signing out.');
                try {
                  await api('logout', {});
                  notifyAccountChange();
                  location.reload();
                } catch (x) {
                  err(message(x));
                }
              }}
            />
          )}
        </div>
      </main>
    </>
  );
}
type Change = () => void;
function Materials({ items, update }: { items: Material[]; update: Change }) {
  return (
    <section>
      <div className="between">
        <h2>Materials & specifications</h2>
        <button
          onClick={() => {
            items.push({ name: '', details: '', direction: 'Upgrade', price: 0 });
            update();
          }}
        >
          ＋ Material
        </button>
      </div>
      {items.map((m, k) => (
        <div className="grid material" key={k}>
          <label>
            Material
            <input
              value={m.name}
              onChange={(e) => {
                m.name = e.target.value;
                update();
              }}
            />
          </label>
          <label>
            Specification
            <input
              value={m.details}
              onChange={(e) => {
                m.details = e.target.value;
                update();
              }}
            />
          </label>
          <label>
            Adjustment
            <Dropdown
              value={m.direction}
              onChange={(e) => {
                m.direction = e.target.value === 'Upgrade' ? 'Upgrade' : 'Cost reduction';
                update();
              }}
            >
              <option>Upgrade</option>
              <option>Cost reduction</option>
            </Dropdown>
          </label>
          <Num
            label="Amount ₹"
            v={m.price}
            set={(v) => {
              m.price = v;
              update();
            }}
          />
          <button
            aria-label="Remove material"
            onClick={async () => {
              if (
                !(await ask(
                  'Remove material?',
                  (m.name || 'This material') + ' and its price adjustment will be removed.',
                  'Remove material',
                ))
              )
                return;
              items.splice(k, 1);
              update();
            }}
          >
            ×
          </button>
        </div>
      ))}
    </section>
  );
}
type Kind = 'component' | 'measure' | 'unit' | 'type';
function ChoiceForm({
  kind: k,
  db,
  l,
  close,
  update,
}: {
  kind: Kind;
  db: DB;
  l?: Line;
  close: Change;
  update: Change;
}) {
  const [issue, err] = useState('');
  return (
    <form
      className="choice"
      onSubmit={(e) => {
        const f = fields(e),
          name = f.name;
        if (!name || name === '__add') return err('Enter a name.');
        const labels = {
          component: db.products.map((p) => p.name),
          type: db.types,
          unit: db.units.map((x) => x.name),
          measure: db.measures.map((x) => x.name),
        };
        if (labels[k].some((s) => s.toLowerCase() === name.toLowerCase()))
          return err('Already available. Choose it from the list.');
        if (k === 'component') {
          const product = { name, type: f.type, description: f.description, rate: Number(f.rate) };
          db.products.push(product);
          if (l) Object.assign(l, product);
        }
        if (k === 'type') {
          db.types.push(name);
          const product = db.products.find((x) => x.name === f.parent);
          if (product) product.type = name;
          if (l) l.type = name;
        }
        if (k === 'measure') {
          db.measures.push({ name, perFoot: Number(f.perFoot) });
          if (l) l.measure = name;
        }
        if (k === 'unit') {
          const basis = f.basis;
          if (basis !== 'area' && basis !== 'width' && basis !== 'fixed' && basis !== 'count')
            return;
          db.units.push({ name, basis });
          if (l) l.unit = { name, basis };
        }
        close();
        update();
      }}
    >
      <b>New {k === 'measure' ? 'size unit' : k}</b>
      <div className="grid">
        <label>
          Name
          <input name="name" required maxLength={120} />
        </label>
        {k === 'component' && (
          <>
            <label>
              Description
              <input name="description" />
            </label>
            <label>
              Default type
              <Dropdown name="type">
                <option value="">None</option>
                {db.types.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Dropdown>
            </label>
            <label>
              Default unit price ₹
              <input required type="number" name="rate" min="0" max="10000000000" step="0.01" />
            </label>
          </>
        )}
        {k === 'type' && (
          <label>
            Set as default for
            <Dropdown name="parent">
              <option value="">No component</option>
              {db.products.map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </Dropdown>
          </label>
        )}
        {k === 'measure' && (
          <label>
            Units per foot
            <input type="number" required name="perFoot" min="0.000001" step="any" />
          </label>
        )}
        {k === 'unit' && (
          <label>
            Pricing basis
            <Dropdown name="basis">
              <option value="count">Count</option>
              <option value="area">Area</option>
              <option value="width">Running width</option>
              <option value="fixed">Fixed price</option>
            </Dropdown>
          </label>
        )}
      </div>
      {issue && (
        <p className="problem" role="alert">
          {issue}
        </p>
      )}
      <button className="primary">Add to studio</button>
      <button type="button" onClick={close}>
        Cancel
      </button>
    </form>
  );
}
type StudioSettingProps = { db: DB; status: string; update: (text?: string) => void };
function NumberSettings({ db, update, status }: StudioSettingProps) {
  const [applying, setApplying] = useState(false);
  useEffect(() => {
    if (status !== 'Saving…') setApplying(false);
  }, [status]);
  const [value, setValue] = useState(numberStart(db));
  const start = value.trim();
  const next = nextNumber(db, start);
  return (
    <section className="number-settings">
      <h2>Quotation numbering</h2>
      <p>
        Enter the first number in your series. Only the final digits increase. Change the year here
        when starting a new series.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!next || applying) return;
          setValue(start);
          if (db.numberStart === start && status === 'Saved') {
            toast('Numbering already applied. Next quotation · ' + next);
            return;
          }
          db.numberStart = start;
          setApplying(true);
          update('Numbering saved. Next quotation · ' + next);
        }}
      >
        <label>
          Starting number
          <input
            name="numberStart"
            maxLength={64}
            value={value}
            placeholder="FRM-2026-001"
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={!next || undefined}
          />
        </label>
        <div aria-live="polite">
          {next ? (
            <>
              <small>
                {start === numberStart(db) ? 'Next quotation' : 'Preview · next quotation'}
              </small>
              <strong>{next}</strong>
            </>
          ) : (
            <p className="field-error">
              End with digits, for example STUDIO-001. Use letters, spaces, dots, underscores,
              slashes or hyphens in the prefix.
            </p>
          )}
        </div>
        <button disabled={!next || applying} aria-busy={applying} className="primary">
          {applying ? 'Applying…' : 'Apply numbering'}
        </button>
      </form>
      {next && start !== next && (
        <p>This series already has issued numbers. The next available number is {next}.</p>
      )}
      {status === 'Retry' && (
        <p className="field-error">Changes are not synced. Apply again to retry.</p>
      )}
      <small>
        Assigned at V1. Revisions keep their number. Used numbers, including archived ones, are
        skipped.
      </small>
    </section>
  );
}
function TermsPreview({ db }: { db: DB }) {
  const clauses = quotationTerms(db.terms);
  return (
    <details className="terms-preview">
      <summary>
        Terms &amp; conditions · {clauses.length} {clauses.length === 1 ? 'clause' : 'clauses'}
      </summary>
      <ol>
        {clauses.map((entry, i) => (
          <li key={i}>{entry}</li>
        ))}
      </ol>
    </details>
  );
}
function TermsSettings({ db, update, status }: StudioSettingProps) {
  const [draft, edit] = useState<string>();
  const [saving, setSaving] = useState(false);
  const saved = quotationTerms(db.terms).join('\n');
  const clean = quotationTerms(draft ?? '').join('\n');
  useEffect(() => {
    if (!saving || status === 'Saving…') return;
    if (status === 'Saved') edit(undefined);
    setSaving(false);
  }, [saving, status]);
  return (
    <section className="pdf-options terms-settings">
      <div className="between">
        <h2>Terms &amp; conditions</h2>
        {draft === undefined && <button onClick={() => edit(saved)}>Edit terms</button>}
      </div>
      <p>
        These terms apply to every quotation, including older versions when you export them again.
      </p>
      {db.terms === undefined && (
        <p>Review the sample advance, cancellation and warranty clauses before sending.</p>
      )}
      {draft === undefined ? (
        <TermsPreview db={db} />
      ) : (
        <>
          <label>
            One clause per line. Numbering is automatic.
            <textarea
              autoFocus
              rows={9}
              maxLength={12000}
              aria-label="PDF terms"
              readOnly={saving}
              value={draft}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          {!clean && <p className="field-error">Enter at least one clause before saving.</p>}
          {status === 'Retry' && (
            <p className="field-error">Terms are not synced. Save again to retry.</p>
          )}
          <div className="between">
            <small>{draft.length.toLocaleString('en-IN')} / 12,000 characters</small>
            <div className="actions">
              <button disabled={saving} onClick={() => edit(undefined)}>
                Cancel
              </button>
              <button
                className="primary"
                aria-busy={saving}
                disabled={saving || !clean}
                onClick={() => {
                  db.terms = clean;
                  setSaving(true);
                  update('Terms saved for all quotations');
                }}
              >
                {saving ? 'Saving…' : 'Save terms'}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
function Settings({
  status,
  db,
  update,
  logout,
  session,
}: {
  status: string;
  session: Session;
  db: DB;
  update: (text?: string) => void;
  logout: () => void;
}) {
  const [kind, setKind] = useState<Kind>();
  return (
    <>
      <div className="between">
        <h1>Studio settings</h1>
        <button onClick={logout}>Sign out</button>
      </div>
      <Verification session={session} />
      <NumberSettings db={db} update={update} status={status} />
      <PaymentSettings db={db} update={update} status={status} />
      <TermsSettings db={db} update={update} status={status} />
      <section className="pdf-options">
        <details>
          <summary>Sample materials and components</summary>
          <p>
            Add missing examples to studio defaults. Existing entries and quotations stay unchanged.
            Set sample component rates before use.
          </p>
          <button
            onClick={() => {
              const sample = initial();
              for (const m of sample.materials)
                if (!db.materials.some((x) => x.name.toLowerCase() === m.name.toLowerCase()))
                  db.materials.push(m);
              for (const name of [
                'Shoe Rack Unit',
                'TV Base Unit',
                'TV Wall Panel',
                'Swing Wardrobe Unit',
                'Loft Frame & Shutter',
                'Study Table Top',
                'Hob Side Base Unit',
                'Sink Side Base Unit',
              ])
                if (!db.products.some((x) => x.name.toLowerCase() === name.toLowerCase()))
                  db.products.push({
                    name,
                    type: 'Cabinet',
                    description: name.includes('Side Base')
                      ? 'High Gloss Finish (BWP)'
                      : 'Smooth Finish (MR)',
                    rate: 0,
                  });
              update();
            }}
          >
            Add missing examples
          </button>
        </details>
      </section>
      <p>Illustrative rates and materials. Changes apply to future selections only.</p>
      <section>
        <h2>Component defaults</h2>
        {db.products.map((p, k) => (
          <div key={k} className="grid">
            <label>
              Component
              <input
                value={p.name}
                onChange={(e) => {
                  p.name = e.target.value;
                  update();
                }}
              />
            </label>
            <label>
              Description
              <input
                value={p.description}
                onChange={(e) => {
                  p.description = e.target.value;
                  update();
                }}
              />
            </label>
            <label>
              Default type
              <Dropdown
                value={p.type}
                onChange={(e) => {
                  p.type = e.target.value;
                  update();
                }}
              >
                <option value="">None</option>
                {db.types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Dropdown>
            </label>
            <Num
              label="Unit price ₹"
              v={p.rate}
              set={(n) => {
                p.rate = n;
                update();
              }}
            />
          </div>
        ))}
        {(['component', 'type', 'measure', 'unit'] as const).map((k) => (
          <button
            key={k}
            onClick={() => {
              setKind(k);
              update();
            }}
          >
            ＋ {k}
          </button>
        ))}
        {kind && (
          <ChoiceForm
            key={kind}
            kind={kind}
            db={db}
            close={() => setKind(undefined)}
            update={update}
          />
        )}
        <p>
          Billing units · {db.units.map((u) => u.name).join(', ')}　 Dimensions ·{' '}
          {db.measures.map((m) => m.name).join(', ')}
        </p>
      </section>
      <Materials items={db.materials} update={update} />
    </>
  );
}
function Item({
  l,
  db,
  update,
  remove,
  duplicate,
  order,
}: {
  order: React.ReactNode;
  duplicate: Change;
  l: Line;
  db: DB;
  update: Change;
  remove: Change;
}) {
  const [kind, setKind] = useState<Kind>();
  const c = calculate(l, db);
  function choice(k: 'component' | 'type' | 'unit' | 'measure', value: string, a: string[]) {
    return (
      <Dropdown
        aria-label={k}
        value={value}
        onChange={(e) => {
          const x = e.target.value;
          if (x === '__add') return setKind(k);
          else if (k === 'component')
            Object.assign(
              l,
              db.products.find((p) => p.name === x),
            );
          else if (k === 'unit') l.unit = { ...db.units.find((u) => u.name === x)! };
          else l[k] = x;
          update();
        }}
      >
        <option value="__add">＋ Add new</option>
        <option value="" disabled={k !== 'type'}>
          Select
        </option>
        {Array.from(new Set([...a, value]))
          .filter(Boolean)
          .map((x) => (
            <option key={x}>{x}</option>
          ))}
      </Dropdown>
    );
  }
  return (
    <div className="line">
      <label>
        Component
        {choice(
          'component',
          l.name,
          db.products.map((p) => p.name),
        )}
        <input
          aria-label="Description"
          placeholder="Description"
          value={l.description}
          onChange={(e) => {
            l.description = e.target.value;
            update();
          }}
        />
      </label>
      <label>Type{choice('type', l.type, db.types)}</label>
      <label>
        Height × width
        <input
          placeholder="2400 × 600"
          value={l.size}
          onChange={(e) => {
            l.size = e.target.value;
            update();
          }}
        />
      </label>
      <label>
        Size unit
        {choice(
          'measure',
          l.measure,
          db.measures.map((m) => m.name),
        )}
      </label>
      <label>
        Value<output>{Number(c.value.toFixed(3)) || '—'}</output>
      </label>
      {l.unit.basis === 'fixed' ? (
        <label>
          Qty<output>1</output>
        </label>
      ) : (
        <Num
          label="Qty"
          v={l.qty}
          set={(x) => {
            l.qty = x;
            update();
          }}
        />
      )}
      <label>
        Unit
        {choice(
          'unit',
          l.unit.name,
          db.units.map((u) => u.name),
        )}
      </label>
      <Num
        label="Unit price ₹"
        v={l.rate}
        set={(x) => {
          l.rate = x;
          update();
        }}
      />
      <label>
        Amount<output>{c.valid ? rs(c.amount) : 'Incomplete'}</output>
      </label>
      <div className="line-actions">
        {order}
        <button title="Duplicate component" aria-label="Duplicate component" onClick={duplicate}>
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="1.7"
            fill="none"
          >
            <rect x="8" y="8" width="13" height="13" rx="3" />
            <path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" />
          </svg>
        </button>
        <button aria-label="Remove component" onClick={remove}>
          ×
        </button>
      </div>
      {kind && (
        <ChoiceForm
          key={kind}
          kind={kind}
          db={db}
          l={l}
          close={() => setKind(undefined)}
          update={update}
        />
      )}
    </div>
  );
}
function PaymentSettings({ db, update, status }: StudioSettingProps) {
  const [submitted, setSubmitted] = useState(false);
  const saving = submitted && status === 'Saving…';
  useEffect(() => {
    if (status === 'Saved') setSubmitted(false);
  }, [status]);

  const [rows, setRows] = useState<NonNullable<DB['payments']>>(() =>
    structuredClone(db.payments ?? standardPayments()),
  );
  const refresh = () => setRows([...rows]);
  const plan = paymentPlan(rows, 0);
  const dirty = JSON.stringify(rows) !== JSON.stringify(db.payments ?? standardPayments());
  return (
    <section id="payments">
      <div className="between">
        <h2>Payment schedule</h2>
        <button
          onClick={() => {
            rows.push({ name: '', due: '', percent: 0 });
            refresh();
          }}
        >
          ＋ Milestone
        </button>
      </div>
      <p>
        Shown only on quotation PDFs. Amounts are calculated from the final total including GST.
        Changes apply to all future exports, including older versions.
      </p>
      <div className="payment-row payment-head">
        <b>Milestone</b>
        <b>%</b>
        <b>Due</b>
      </div>
      {rows.map((m, i) => (
        <div className="payment-row" key={i}>
          <label>
            <span>Milestone</span>
            <input
              aria-label={'Milestone ' + (i + 1)}
              maxLength={500}
              value={m.name}
              onChange={(e) => {
                m.name = e.target.value;
                refresh();
              }}
            />
          </label>
          <label>
            <span>%</span>
            <input
              aria-label={'Percentage ' + (i + 1)}
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={m.percent ?? ''}
              onChange={(e) => {
                m.percent =
                  e.target.value === '' ? null : Math.min(100, Math.max(0, +e.target.value));
                refresh();
              }}
            />
          </label>
          <label>
            <span>Due</span>
            <input
              aria-label={'Due ' + (i + 1)}
              maxLength={500}
              value={m.due}
              onChange={(e) => {
                m.due = e.target.value;
                refresh();
              }}
            />
          </label>

          <button
            aria-label={'Remove milestone ' + (i + 1)}
            onClick={async () => {
              if (
                await ask(
                  'Remove milestone?',
                  m.name || 'This payment row will be removed.',
                  'Remove milestone',
                )
              ) {
                rows.splice(i, 1);
                refresh();
              }
            }}
          >
            ×
          </button>
        </div>
      ))}
      <div className="between">
        <strong>
          {plan.percent}% allocated {dirty ? '· Unsaved changes' : ''}
        </strong>
        <div className="actions">
          {dirty && (
            <button onClick={() => setRows(structuredClone(db.payments ?? standardPayments()))}>
              Cancel changes
            </button>
          )}
          <button
            className="primary"
            aria-busy={saving}
            disabled={!plan.valid || saving}
            onClick={() => {
              if (!dirty && status === 'Saved' && db.payments) {
                toast('Payment schedule already saved');
                return;
              }
              db.payments = structuredClone(rows);
              setSubmitted(true);
              update('Payment schedule saved for all quotation PDFs');
            }}
          >
            {saving ? 'Saving…' : 'Save payment terms'}
          </button>
        </div>
      </div>
      {!plan.valid && (
        <p role="alert" className="field-error">
          Enter a milestone, due condition and percentage (up to two decimals) for each row.
          Percentages must total 100%.
        </p>
      )}
      {submitted && status === 'Retry' && (
        <p role="alert" className="field-error">
          Payment terms haven’t synced. Save again to retry.
        </p>
      )}
    </section>
  );
}
function Editor({
  db,
  q,
  n,
  update,
  open,
  create,
  error,
}: {
  db: DB;
  q: Quote;
  n: number;
  update: (text?: string) => void;
  open: (q: Quote, n?: number) => void;
  create: (id: string, v: Scope) => void;
  error: (s: string) => void;
}) {
  const v = n ? q.versions[n - 1] : q.draft!,
    p = db.people.find((x) => x.id === q.person)!,
    t = totals(v, db);
  const [generating, generate] = useState(false);
  const [panel, panelSet] = useState('');
  const [show, set] = useState(true);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => set(!entry.isIntersecting));
    observer.observe(document.getElementById('summary')!);
    return () => observer.disconnect();
  }, []);
  async function start(empty: boolean) {
    if (
      q.draft &&
      !(await ask(
        'Replace current draft?',
        'Your unfinished edits will be lost. All saved versions will remain available.',
        'Replace draft',
      ))
    )
      return;
    if (!empty) identify(v);
    q.draft = empty ? blank(db) : structuredClone(v);
    q.base = empty ? 0 : n;
    update();
    open(q);
  }
  function store(same: boolean) {
    error('');
    if (!t.valid) {
      let reason = 'The discount or material reduction exceeds the subtotal.';
      if (!v.spaces.length) reason = 'Add a space and at least one component.';
      for (const [i, space] of v.spaces.entries()) {
        if (!space.name.trim()) {
          reason = 'Enter a name for space ' + (i + 1) + '.';
          break;
        }
        if (!space.items.length) {
          reason = 'Add a component to ' + space.name + '.';
          break;
        }
        const j = space.items.findIndex((l) => !calculate(l, db).valid);
        if (j >= 0) {
          const l = space.items[j];
          reason =
            space.name +
            ' · Item ' +
            (j + 1) +
            ' — ' +
            (!l.name
              ? 'Select a component.'
              : !l.qty
                ? 'Enter a quantity above zero.'
                : 'Check height × width (for example 2400 × 600) and unit price.');
          break;
        }
      }
      error(reason);
      window.scrollTo(0, 0);
      return;
    }

    try {
      identify(v);
      commit(db, q, same);
      update('Quotation V' + (q.versions.indexOf(v) + 1) + ' saved');
      open(q, q.versions.indexOf(v) + 1);
    } catch (x) {
      error(message(x));
    }
  }
  return (
    <>
      <div className="hero">
        <small>
          {q.number && q.number + ' / '}
          {q.property} / {n ? 'VERSION ' + n : q.base ? 'DRAFT FROM V' + q.base : 'DRAFT'}
        </small>
        <h1>{q.name}</h1>
        <p>
          {p.name} · {p.location} · {p.mobile} · {p.email}
        </p>
        <b>
          Budget {rs(q.budget)} · {balance(q.budget, t.total)}
        </b>
      </div>
      <div className="actions tools">
        {!q.number && q.versions.length > 0 && (
          <button
            onClick={async () => {
              if (
                await ask(
                  'Assign quotation number?',
                  'Use ' +
                    nextNumber(db) +
                    ' for every version of this quotation? Previously downloaded files stay unchanged.',
                  'Assign number',
                )
              ) {
                try {
                  assignNumber(db, q);
                  update('Quotation numbered');
                } catch (e) {
                  error(message(e));
                }
              }
            }}
          >
            Assign {nextNumber(db)}
          </button>
        )}
        <button onClick={() => panelSet('Project details')}>Edit project</button>
        {q.versions.length > 0 && (
          <label>
            Status
            <Dropdown
              value={q.status || 'Saved'}
              onChange={(e) => {
                q.status = statuses.find((x) => x === e.target.value);
                update('Quotation marked ' + q.status);
              }}
            >
              {statuses.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Dropdown>
          </label>
        )}
        {q.versions.length > 1 && (
          <button onClick={() => panelSet('Compare versions')}>Compare versions</button>
        )}
      </div>
      {panel && (
        <ContactDialog title={panel} close={() => panelSet('')}>
          {panel === 'Project details' ? (
            <form
              onSubmit={(e) => {
                const f = fields(e);
                if (!f.name || !f.property) return;
                q.name = f.name;
                q.property = f.property;
                q.budget = +f.budget;
                update('Project details updated');
                panelSet('');
              }}
            >
              <p>Applies to all versions of this quotation.</p>
              <label>
                Project name
                <input required pattern=".*\S.*" name="name" defaultValue={q.name} />
              </label>
              <label>
                Property type
                <input required pattern=".*\S.*" name="property" defaultValue={q.property} />
              </label>
              <label>
                Budget ₹
                <input
                  type="number"
                  name="budget"
                  required
                  min="0"
                  max="10000000000"
                  step="0.01"
                  defaultValue={q.budget}
                />
              </label>
              <button className="primary">Save details</button>
            </form>
          ) : (
            <Compare q={q} db={db} />
          )}
        </ContactDialog>
      )}
      <div className="between">
        <div className="versions" role="group" aria-label="Quotation versions">
          {q.draft &&
            (!n ? (
              <span className="draft-status">Draft</span>
            ) : (
              <button className="resume" onClick={() => open(q)}>
                Resume draft
              </button>
            ))}
          {q.versions.map((_, k) => (
            <button aria-pressed={k + 1 === n} key={k} onClick={() => open(q, k + 1)}>
              V{k + 1}
            </button>
          ))}
        </div>
        {!n ? (
          <button
            className="primary"
            onClick={() => {
              v.spaces.push({ name: '', items: [newLine(db)] });
              update();
              requestAnimationFrame(() => {
                const a = document.querySelectorAll<HTMLInputElement>('.space');
                a[a.length - 1]?.focus();
              });
            }}
          >
            ＋ Add space
          </button>
        ) : (
          <div className="actions">
            <button onClick={() => start(false)}>Edit V{n}</button>
            <button onClick={() => start(true)}>Blank version</button>
            <button onClick={() => create('', v)}>Copy quotation</button>
            <button
              className="primary"
              aria-busy={generating}
              disabled={generating}
              onClick={async () => {
                generate(true);
                try {
                  await download(db, q, v, n);
                  toast('PDF download started');
                } catch (x) {
                  error(message(x));
                } finally {
                  generate(false);
                }
              }}
            >
              {generating ? 'Preparing PDF…' : 'Save as PDF'}
            </button>
          </div>
        )}
      </div>
      {show && (
        <button
          className="floating primary"
          onClick={() => document.getElementById('summary')?.scrollIntoView({ behavior: 'smooth' })}
        >
          {t.valid ? 'Total' : 'Partial total'}　{rs(t.total)} ↓
        </button>
      )}
      <details className="private-notes" key={q.id}>
        <summary>Internal notes {q.internalNotes?.trim() ? '· Added' : ''}</summary>
        <p id="note-hint">
          Private to your studio. Shared across versions and excluded from PDFs and copies.
        </p>
        <textarea
          aria-label="Internal notes"
          aria-describedby="note-hint"
          rows={3}
          maxLength={5000}
          placeholder="Add a reminder, supplier price or negotiation detail…"
          value={q.internalNotes || ''}
          onChange={(e) => {
            q.internalNotes = e.target.value;
            update();
          }}
        />
      </details>
      <fieldset disabled={!!n}>
        {!v.spaces.length && (
          <section>
            Start with <b>＋ Add space</b> to enter your first room.
          </section>
        )}
        {v.spaces.map((space, i) => (
          <section key={i}>
            <div className="between">
              <SpaceTitle
                name={space.name}
                change={(value) => {
                  space.name = value;
                  update();
                }}
                locked={!!n}
              />
              {!n && (
                <div className="actions">
                  <Order
                    index={i}
                    length={v.spaces.length}
                    label="space"
                    run={(step) => {
                      move(v.spaces, i, step);
                      update();
                    }}
                  />
                  <button
                    onClick={() => {
                      duplicateSpace(v, i);
                      update();
                    }}
                  >
                    Duplicate space
                  </button>
                  <button
                    className="remove-space"
                    onClick={async () => {
                      if (
                        await ask(
                          'Remove ' + (space.name || 'this space') + '?',
                          'This removes the space and all its components from your draft. Other spaces stay unchanged.',
                          'Remove space',
                        )
                      ) {
                        v.spaces.splice(i, 1);
                        update();
                      }
                    }}
                  >
                    Remove space
                  </button>
                </div>
              )}
            </div>
            {space.items.map((l, j) => (
              <Item
                order={
                  <Order
                    index={j}
                    length={space.items.length}
                    label="component"
                    run={(step) => {
                      move(space.items, j, step);
                      update();
                    }}
                  />
                }
                key={j}
                l={l}
                db={db}
                update={update}
                duplicate={() => {
                  duplicateItem(space, j);
                  update();
                }}
                remove={async () => {
                  if (
                    !(await ask(
                      'Remove component?',
                      (l.name || 'This line') +
                        ' will be removed from ' +
                        (space.name || 'this room') +
                        '.',
                      'Remove item',
                    ))
                  )
                    return;
                  space.items.splice(j, 1);
                  update();
                }}
              />
            ))}
            <div className="between">
              {!n && (
                <button
                  onClick={(e) => {
                    const box = e.currentTarget.closest('section');
                    space.items.push(newLine(db));
                    update();
                    requestAnimationFrame(() => {
                      const a = box?.querySelectorAll<HTMLSelectElement>('[aria-label=component]');
                      a?.[a.length - 1]?.focus();
                    });
                  }}
                >
                  ＋ Add item
                </button>
              )}
              <div className="space-total">
                Space subtotal <b>{rs(t.rooms[i])}</b>
              </div>
            </div>
          </section>
        ))}
        <Materials items={v.materials} update={update} />
        <div id="summary">
          <section className="adjust">
            <h2>Discount &amp; tax</h2>
            <div className="adjust-inputs">
              <label>
                Discount method
                <Dropdown
                  value={v.mode}
                  onChange={(e) => {
                    v.mode = e.target.value === '%' ? '%' : '₹';
                    v.discount = 0;
                    update();
                  }}
                >
                  <option value="%">Percentage</option>
                  <option value="₹">Fixed amount</option>
                </Dropdown>
              </label>
              <Num
                label={'Discount ' + v.mode}
                v={v.discount}
                max={v.mode === '%' ? 100 : 1e10}
                set={(x) => {
                  v.discount = x;
                  update();
                }}
              />
              <Num
                label="Tax %"
                max={100}
                v={v.tax}
                set={(x) => {
                  v.tax = x;
                  update();
                }}
              />
            </div>
            <div className="adjust-note">
              <small>Project budget</small>
              <div className="between">
                <b>{q.budget ? rs(q.budget) : 'Unset'}</b>
                <span className={q.budget && t.total > q.budget ? 'over' : ''}>
                  {balance(q.budget, t.total)}
                </span>
              </div>
              {q.budget > 0 && <progress max={q.budget} value={Math.max(0, t.total)} />}
            </div>
          </section>
          <section className="bill">
            <h2>Quotation total</h2>
            <div className="ledger">
              {[
                'Base price',
                'Materials & specifications',
                'Subtotal',
                v.mode === '%' ? 'Discount (' + v.discount + '%)' : 'Discount',
                'After discount',
                'Tax (' + v.tax + '%)',
              ].map((label, i) => (
                <div className="between" key={label}>
                  {label}
                  <b className={i === 3 ? 'deduction' : ''}>
                    {i === 3
                      ? (t.discount > 0 ? '−' : '') + rs(Math.abs(t.discount))
                      : rs([t.base, t.materials, t.subtotal, 0, t.taxable, t.tax][i])}
                  </b>
                </div>
              ))}
            </div>
            <div className="payable">
              <small>{t.valid ? 'Grand total' : 'Partial total'}</small>
              <div aria-live="polite">{rs(t.total)}</div>
            </div>
          </section>
        </div>
      </fieldset>
      {!n && (
        <div className="actions">
          {q.base > 0 && <button onClick={() => store(true)}>Save changes to V{q.base}</button>}
          <button className="primary" onClick={() => store(false)}>
            {q.versions.length ? 'Save as V' + (q.versions.length + 1) : 'Save quotation · V1'}
          </button>
          {!t.valid && <p>Complete each space and check the amounts before saving.</p>}
        </div>
      )}
      <TermsPreview db={db} />
    </>
  );
}
createRoot(document.getElementById('root')!).render(
  location.pathname === '/account' ? (
    <>
      <Feedback />
      <Login />
    </>
  ) : (
    <Start />
  ),
);
