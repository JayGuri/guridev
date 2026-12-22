'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { track } from '@vercel/analytics';
import { SiGithub, SiOrcid } from 'react-icons/si';
import { FaLinkedinIn } from 'react-icons/fa6';
import { PERSON } from '@/lib/content';
import SplitFlapText from '@/components/SplitFlapText';
import { BigCube } from '@/components/ui/Cube';
import './sections.css';
import './contact.css';

// Three checks, so react-hook-form's own rules instead of a schema library.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// What the message is about; it leads the email so it can be sorted at a glance.
const TOPICS = ['Research', 'A product to build', 'An opportunity', 'Something else'];

const RULES = {
  name: { validate: (v) => v.trim().length >= 2 || 'Please tell me your name.' },
  email: { validate: (v) => EMAIL_RE.test(v.trim()) || 'That does not look like an email address.' },
  message: { validate: (v) => v.trim().length >= 10 || 'A sentence or two more, please.' },
};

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
  { label: 'ORCID', href: PERSON.links.orcid, Icon: SiOrcid },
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
    mode: 'onTouched',
    defaultValues: { name: '', email: '', message: '', topic: TOPICS[0], website: '' },
  });

  async function onSubmit(data) {
    // A filled honeypot is a bot: act as if it sent, send nothing.
    if (data.website) { setState('sent'); reset(); return; }
    setState('sending');
    // Keep what they wrote, so a failed send can be handed to their mail client.
    setMailto(
      `mailto:${PERSON.email}?subject=${encodeURIComponent(`Hello from ${data.name}`)}&body=${encodeURIComponent(data.message)}`,
    );
    try {
      if (!EMAILJS.service || !EMAILJS.template || !EMAILJS.key) throw new Error('EmailJS is not configured');
      // Loaded on send, not with the page.
      const { default: emailjs } = await import('@emailjs/browser');
      await emailjs.send(
        EMAILJS.service,
        EMAILJS.template,
        { from_name: data.name.trim(), from_email: data.email.trim(), message: `[${data.topic}] ${data.message.trim()}` },
        EMAILJS.key,
      );
      setState('sent');
      reset();
      track('contact', { result: 'sent', topic: data.topic });
    } catch (err) {
      setState('failed');
      // Why it failed, as a code (EmailJS's HTTP status, missing keys or the
      // network). Nothing the visitor typed.
      track('contact', { result: 'failed', reason: err?.status ? String(err.status) : err?.message?.includes('configured') ? 'config' : 'network' });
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
    ...register(name, RULES[name]),
  });

  return (
    <section id="contact" className="section contact ct" data-band="light">
      <div className="wrap ct-top">
        <div>
          <h2 className="ct-title">Write to me.</h2>
          <p className="ct-point">
            The cube in the corner took twenty turns to solve itself while you read, and you can
            check it by looking. Most machines don’t let you. That’s what I work on.
          </p>
        </div>
        <BigCube />
      </div>

      <div className="wrap ct-grid">
        <div className="ct-intro">
          <p className="lede">
            About research, or a product you want built. The form lands in my inbox,
            or copy the address and use your own mail. {PERSON.replies}
          </p>
          <div className="ct-status-line">
            <span>It is</span>
            {time && (
              <div className="ct-flap">
                <SplitFlapText text={time.slice(0, 5)} padTo={5} charset="0123456789:" flipsPerChar={3} flipDuration={0.09} stagger={0.05} fontSize={22} gap={3} tileRadius={4} tileColor="#16130A" textColor="#FFE08A" intro loop={false} />
              </div>
            )}
            <span>in Mumbai</span>
          </div>

          <div className="ct-mail">
            <a className="ct-mail__address" href={`mailto:${PERSON.email}`}>{PERSON.email}</a>
            <button type="button" className="ct-mail__copy" onClick={copy} aria-live="polite">
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="ct-resume">
            <a className="text-link" href={PERSON.resume} target="_blank" rel="noopener">Read my resume (PDF)</a>
          </p>

          <ul className="ct-links" role="list">
            {LINKS.map(({ label, href, Icon }) => (
              <li key={label}>
                <a className="ct-link" href={href} target="_blank" rel="noopener noreferrer">
                  <span className="ct-link__icon" aria-hidden="true"><Icon /></span>
                  <b>{label}</b>
                  <span className="ct-link__handle readout">{handle(href)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="ct-window">
          <form className="ct-form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <p className="ct-to"><span>To</span> {PERSON.fullName}, {PERSON.location}</p>
            <fieldset className="ct-topics">
              <legend>About</legend>
              <div className="ct-chips">
                {TOPICS.map((t) => (
                  <label key={t} className="ct-chip">
                    <input type="radio" value={t} {...register('topic')} />
                    <span>{t}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {/* Hidden from people and screen readers; bots fill every field. */}
            <div className="ct-hp" aria-hidden="true">
              <label htmlFor="ct-website">Leave this empty</label>
              <input id="ct-website" type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
            </div>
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
                {state === 'sending' ? 'Sending' : 'Send message'}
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
