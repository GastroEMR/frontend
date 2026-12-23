import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FooterSlotContext } from './footer-slot-context';

let nextFormId = 0;

/**
 * Moves its buttons out of the scrolling body into the fixed footer bar of the CustomDialog / CustomDrawer
 * it sits in, so they never scroll or jump. Outside one it renders in place.
 *
 * In the footer a submit button is no longer inside the body's `<form>`; the render-function form hands it
 * that form's id for `form={formId}` (the form gets one if it has none), and Enter still submits.
 */
export default function DialogFooter({ children }: { children: ReactNode | ((formId: string | undefined) => ReactNode) }) {
  const slot = useContext(FooterSlotContext);
  const anchor = useRef<HTMLSpanElement>(null);
  const [formId, setFormId] = useState<string>();
  useLayoutEffect(() => {
    const form = anchor.current?.closest('form');
    if (!form) return;
    if (!form.id) form.id = `dialog-form-${++nextFormId}`;
    setFormId(form.id);
  }, []);
  const content = typeof children === 'function' ? children(formId) : children;
  return (
    <>
      <span ref={anchor} hidden />
      {slot ? createPortal(content, slot) : content}
    </>
  );
}
