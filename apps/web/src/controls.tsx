import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
// React Bits GlideSelect motion adapted for searchable, variable-height rows.
function glide(row: HTMLButtonElement) {
  const list = row.parentElement!;
  list.style.setProperty('--row-top', row.offsetTop + 'px');
  list.style.setProperty('--row-height', row.offsetHeight + 'px');
}

export function Dropdown(props: React.ComponentPropsWithoutRef<'select'>) {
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
export function ContactDialog({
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
