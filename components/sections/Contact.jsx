'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import emailjs from '@emailjs/browser';
import { SiGithub } from 'react-icons/si';
import { FaLinkedinIn } from 'react-icons/fa6';
import { PERSON } from '@/lib/content';
import SplitFlapText from '@/components/SplitFlapText';
import './sections.css';
import './contact.css';

const schema = z.object({
  name: z.string().trim().min(2, 'Please tell me your name.'),
  email: z.string().trim().email('That does not look like an email address.'),
  message: z.string().trim().min(10, 'A sentence or two more, please.'),
});

const EMAILJS = {
  service: process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
  template: process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
  key: process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY,
};

const handle = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

function CubeMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {[0, 1, 2].flatMap((r) => [0, 1, 2].map((q) => (
        <rect key={`${r}${q}`} x={1.5 + q * 7.2} y={1.5 + r * 7.2} width="6.2" height="6.2" rx="1.4" fill="currentColor" opacity={(r + q) % 2 ? 0.55 : 1} />
      )))}
    </svg>
  );
}

const LINKS = [
  { label: 'GitHub', href: PERSON.links.github, Icon: SiGithub },
  { label: 'LinkedIn', href: PERSON.links.linkedin, Icon: FaLinkedinIn },
  { label: 'CubePalm', href: PERSON.links.cubepalm, Icon: CubeMark },
];

// Mumbai time, ticking. Rendered only after mount so server and client agree.
function useMumbaiTime() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const tick = () => setNow(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function Field({ id, label, error, children }) {
  return (
    <div className="ct-field">
      <label htmlFor={id}>{label}</label>
      {children}
      <p className="ct-error" id={`${id}-error`} role={error ? 'alert' : undefined}>
        {error?.message}
      </p>
    </div>
  );
}

export default function Contact() {
  // idle | sending | sent | failed
  const [state, setState] = useState('idle');
  const [copied, setCopied] = useState(false);
  const [mailto, setMailto] = useState(`mailto:${PERSON.email}`);
  const time = useMumbaiTime();

  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
  });

  async function onSubmit(data) {
    setState('sending');
    // Keep what they wrote, so a failed send can be handed to their mail client.
    setMailto(
      `mailto:${PERSON.email}?subject=${encodeURIComponent(`Hello from ${data.name}`)}&body=${encodeURIComponent(data.message)}`,
    );
    try {
      if (!EMAILJS.service || !EMAILJS.template || !EMAILJS.key) throw new Error('EmailJS is not configured');
      await emailjs.send(
        EMAILJS.service,
        EMAILJS.template,
        { from_name: data.name, from_email: data.email, message: data.message },
        EMAILJS.key,
      );
      setState('sent');
      reset();
    } catch {
      setState('failed');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(PERSON.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${PERSON.email}`;
    }
  }

  const field = (name) => ({
    id: `ct-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `ct-${name}-error` : undefined,
    ...register(name),
  });

  return (
    <section id="contact" className="section contact ct">
      <div className="wrap ct-grid">
        <div className="ct-intro">
          <div className="ct-status-line">
            <span className="ct-live" aria-hidden="true" />
            <span>Mumbai</span>
            {time && (
              <div className="ct-flap" aria-label={`${time.slice(0, 5)} IST`}>
                <SplitFlapText text={time.slice(0, 5)} padTo={5} charset="0123456789:" flipsPerChar={3} flipDuration={0.09} stagger={0.05} fontSize={22} gap={3} tileRadius={4} tileColor="#221E1A" textColor="#EEE8DE" intro loop={false} />
              </div>
            )}
            <span>IST</span>
          </div>
          <h2 className="ct-title">Got a hard problem? Write to me.</h2>
          <p className="lede">
            Research, a product to build, or just a good cube scramble. The form lands in my inbox,
            or copy the address and use your own mail.
          </p>

          <div className="ct-mail">
            <a className="ct-mail__address" href={`mailto:${PERSON.email}`}>{PERSON.email}</a>
            <button type="button" className="ct-mail__copy" onClick={copy} aria-live="polite">
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <ul className="ct-links" role="list">
            {LINKS.map(({ label, href, Icon }) => (
              <li key={label}>
                <a className="ct-link" href={href} target="_blank" rel="noopener noreferrer">
                  <span className="ct-link__icon" aria-hidden="true"><Icon /></span>
                  <b>{label}</b>
                  <span className="ct-link__handle readout">{handle(href)}</span>
                  <svg className="ct-link__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" /></svg>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="ct-window">
          <div className="ct-window__bar" aria-hidden="true">
            <i /><i /><i />
            <span>new-message.txt</span>
          </div>
          <form className="ct-form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="ct-row">
              <Field id="ct-name" label="Your name" error={errors.name}>
                <input type="text" autoComplete="name" {...field('name')} />
              </Field>
              <Field id="ct-email" label="Your email" error={errors.email}>
                <input type="email" autoComplete="email" inputMode="email" {...field('email')} />
              </Field>
            </div>
            <Field id="ct-message" label="Message" error={errors.message}>
              <textarea rows={6} {...field('message')} />
            </Field>

            <div className="ct-submit">
              <button type="submit" className="btn btn-primary ct-send" disabled={state === 'sending'}>
                <span>{state === 'sending' ? 'Sending' : 'Send message'}</span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20 4l-6 16-3-7-7-1Z" /></svg>
              </button>
              <p className="ct-status" role="status" data-state={state}>
                {state === 'sent' && 'Sent. Thank you, I will reply by email.'}
                {state === 'failed' && (
                  <>
                    That did not send.{' '}
                    <a className="text-link" href={mailto}>Open it in your mail client instead</a>.
                  </>
                )}
              </p>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
