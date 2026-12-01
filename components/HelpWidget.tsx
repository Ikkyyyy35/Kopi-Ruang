'use client';

import { useEffect, useRef, useState } from 'react';

export interface HelpItem {
  prefix?: string;
  label: string;
  text: string;
}

interface HelpWidgetProps {
  title: string;
  items: HelpItem[];
}

export default function HelpWidget({ title, items }: HelpWidgetProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (open && rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, [open]);

  return (
    <div className="help-widget" ref={rootRef}>
      {open && (
        <div className="help-popover" role="dialog" aria-label={title}>
          <div className="help-popover-header">
            <strong>{title}</strong>
            <button
              type="button"
              className="help-close"
              aria-label="Tutup"
              onClick={() => setOpen(false)}
            >
              &times;
            </button>
          </div>
          <ul className="help-list">
            {items.map((item) => (
              <li key={item.label}>
                {item.prefix || ''}
                <strong>{item.label}</strong>
                {item.text}
              </li>
            ))}
          </ul>
        </div>
      )}
      <button
        type="button"
        className="help-btn"
        aria-label="Bantuan"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
      >
        ?
      </button>
    </div>
  );
}
