import HoldButton from './HoldButton.jsx';
import { useState, useEffect, useRef } from 'react';
type Prompt = { title: string; detail: string; action: string; resolve: (answer: boolean) => void };
const events = new EventTarget();
export function ask(title: string, detail: string, action: string) {
  return new Promise<boolean>((resolve) =>
    events.dispatchEvent(
      new CustomEvent<Prompt>('ask', { detail: { title, detail, action, resolve } }),
    ),
  );
}
export function toast(text: string) {
  events.dispatchEvent(new CustomEvent('toast', { detail: text }));
}
export function message(x: unknown) {
  if (x instanceof TypeError) return 'Could not reach Forma. Check your connection and try again.';
  if (x instanceof Error && x.name === 'Error') return x.message;
  return 'The server returned an unexpected response. Please try again.';
}
export function Feedback() {
  const [seq, restart] = useState(0);
  const [prompt, set] = useState<Prompt>(),
    [note, notify] = useState('');
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let timer = 0;
    function show(e: Event) {
      set((e as CustomEvent<Prompt>).detail);
    }
    function announce(e: Event) {
      restart((n) => n + 1);
      notify((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = window.setTimeout(() => notify(''), 3400);
    }
    function invalid(e: Event) {
      const el = e.target;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) return;
      e.preventDefault();
      const form = el.form;
      if (form?.querySelector(':invalid') !== el) return;
      const title = el.labels?.[0]?.firstChild?.textContent?.trim() || el.name || 'this field';
      const label = title.charAt(0).toUpperCase() + title.slice(1);
      const detail = el.validity.valueMissing
        ? label + ' is required.'
        : el.type === 'email'
          ? 'Enter an email address like name@example.com.'
          : el.type === 'password'
            ? 'Use a password with 10 to 128 characters.'
            : label + ' — ' + el.validationMessage;
      el.setAttribute('aria-invalid', 'true');
      const msg = document.createElement('div');
      msg.className = 'field-error';
      msg.setAttribute('role', 'alert');
      msg.textContent = detail;
      form.querySelectorAll('.field-error').forEach((n) => n.remove());
      el.after(msg);
      el.focus();
      el.addEventListener(
        'input',
        () => {
          msg.remove();
          el.removeAttribute('aria-invalid');
        },
        { once: true },
      );
    }
    document.addEventListener('invalid', invalid, true);
    events.addEventListener('ask', show);
    events.addEventListener('toast', announce);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('invalid', invalid, true);
      events.removeEventListener('ask', show);
      events.removeEventListener('toast', announce);
    };
  }, []);
  useEffect(() => {
    if (prompt) ref.current?.showModal();
  }, [prompt]);
  function finish(ok: boolean) {
    ref.current?.close();
    prompt?.resolve(ok);
    set(undefined);
  }
  return (
    <>
      {prompt && (
        <dialog
          className="confirm-box"
          role="alertdialog"
          aria-labelledby="question"
          aria-describedby="explain"
          ref={ref}
          onCancel={(e) => {
            e.preventDefault();
            finish(false);
          }}
        >
          <div className="emblem">!</div>
          <h2 id="question">{prompt.title}</h2>
          <p id="explain">{prompt.detail}</p>
          <div className="actions">
            <button autoFocus onClick={() => finish(false)}>
              Cancel
            </button>
            {/^(Remove|Discard|Replace) /.test(prompt.action) ? (
              <HoldButton
                backgroundColor="var(--color-pine)"
                doneLabel="Done"
                onHold={() => finish(true)}
              >
                {'Hold to ' + prompt.action.toLowerCase()}
              </HoldButton>
            ) : (
              <button className="danger" onClick={() => finish(true)}>
                {prompt.action}
              </button>
            )}
          </div>
        </dialog>
      )}
      {note && (
        <div key={seq} className="toast" role="status">
          <i>✓</i>
          {note}
          <button aria-label="Dismiss notification" onClick={() => notify('')}>
            ×
          </button>
        </div>
      )}
    </>
  );
}
export function Menu({
  pages,
  page,
  nav,
}: {
  pages: string[];
  page: string;
  nav: (p: string) => void;
}) {
  const index = pages.indexOf(
    ['Editor', 'New quotation', 'Archive'].includes(page) ? 'Quotation' : page,
  );
  const paths = [
    'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    'M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2q0-5 8-5 3 0 4 1M19 14v7m-3.5-3.5h7',
    'M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2q0-5 6-5t7 5v2M16 4q6 3 0 7m1 4q5 0 5 6',
    'M5 2h10l4 4v16H5zM14 2v5h5M9 11h6M9 15h5',
  ];
  return (
    <header className="studio-header">
      <strong>◫ Forma</strong>
      <nav aria-label="Main navigation">
        {index >= 0 && <i style={{ transform: 'translateX(' + index * 100 + '%)' }} />}
        {pages.map((p, k) => (
          <button key={p} aria-current={index === k ? 'page' : undefined} onClick={() => nav(p)}>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="21"
              height="21"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={paths[k]} />
            </svg>
            {p}
          </button>
        ))}
      </nav>
      <button className="settings" onClick={() => nav('Studio settings')}>
        ⚙ Studio settings
      </button>
    </header>
  );
}
