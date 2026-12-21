import { copyText } from './copy';

const CREDENTIAL =
  /(?:(?<![A-Za-z0-9-])(?:senha|password|passphrase|secret|chave|pin|token)|(?<![A-Za-z0-9])(?:x[-_])?api[\s_-]?key|(?<![A-Za-z0-9])(?:access|auth|refresh)[\s_-]?token|(?<![A-Za-z0-9])(?:secret|private)[\s_-]?key)\s*[:=]\s*\S+|\bbearer\s+[A-Za-z0-9._-]{8,}/i;
const CPF_CANDIDATE = /(?<!\d)\d{3}[.\s]?\d{3}[.\s]?\d{3}[-\s]?\d{2}(?!\d)/g;
const DIGIT_RUN = /\d+(?:[\s-]+\d+)*/g;

export function isValidCpf(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  for (const size of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < size; i++) sum += Number(digits[i]) * (size + 1 - i);
    const check = ((sum * 10) % 11) % 10;
    if (check !== Number(digits[size])) return false;
  }
  return true;
}

export function isValidLuhn(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  // Payment cards (ISO/IEC 7812) never start with 0 and 13-digit 978/979 prefixes are ISBN-13.
  if (
    digits.length < 13 ||
    digits.length > 19 ||
    digits.startsWith('0') ||
    /^97[89]\d{10}$/.test(digits)
  ) {
    return false;
  }
  let sum = 0;
  let alternate = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let value = Number(digits[i]);
    if (alternate) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

function containsValidCard(run: string): boolean {
  const groups = run.split(/[\s-]+/);
  for (let start = 0; start < groups.length; start++) {
    let digits = '';
    for (let end = start; end < groups.length; end++) {
      digits += groups[end];
      if (digits.length > 19) break;
      if (digits.length >= 13 && isValidLuhn(digits)) return true;
    }
  }
  return false;
}

export function hasSensitivePattern(text: string): boolean {
  if (CREDENTIAL.test(text)) return true;
  for (const match of text.matchAll(CPF_CANDIDATE)) {
    if (isValidCpf(match[0])) return true;
  }
  for (const match of text.matchAll(DIGIT_RUN)) {
    if (containsValidCard(match[0])) return true;
  }
  return false;
}

export function initContactTriage() {
  const section = document.querySelector<HTMLElement>('#contact-triage');
  if (!section) return;
  const form = section.querySelector<HTMLFormElement>('form')!;
  const radios = Array.from(form.querySelectorAll<HTMLInputElement>('input[name="triage-kind"]'));
  const org = form.querySelector<HTMLInputElement>('#triage-org')!;
  const timeline = form.querySelector<HTMLInputElement>('#triage-timeline')!;
  const summary = form.querySelector<HTMLTextAreaElement>('#triage-summary')!;
  const alertEl = section.querySelector<HTMLElement>('[role="alert"]')!;
  const preview = section.querySelector<HTMLElement>('#triage-preview')!;
  const copyBtn = section.querySelector<HTMLButtonElement>('[data-triage-copy]')!;
  const mailtoLink = section.querySelector<HTMLAnchorElement>('[data-triage-mailto]')!;
  const resetBtn = section.querySelector<HTMLButtonElement>('[data-triage-reset]')!;
  const status = section.querySelector<HTMLElement>('[role="status"]')!;

  const email = `${section.dataset.local!}@${section.dataset.domain!}`;
  const subjectPrefix = section.dataset.subjectPrefix!;
  const emptyNote = section.dataset.emptyNote!;
  const warningText = alertEl.dataset.warning!;
  const labels = {
    kind: section.dataset.labelKind!,
    org: section.dataset.labelOrg!,
    timeline: section.dataset.labelTimeline!,
    summary: section.dataset.labelSummary!,
  };

  function currentDraft() {
    const kind = radios.find((radio) => radio.checked)?.value ?? '';
    const values = [org.value.trim(), timeline.value.trim(), summary.value.trim()];
    if (!values.some(Boolean)) {
      return { subject: subjectPrefix, text: '', empty: true, sensitive: false };
    }
    const lines = [`${labels.kind}: ${kind}`];
    if (values[0]) lines.push(`${labels.org}: ${values[0]}`);
    if (values[1]) lines.push(`${labels.timeline}: ${values[1]}`);
    if (values[2]) lines.push(`${labels.summary}: ${values[2]}`);
    const text = lines.join('\n');
    const subject = `${subjectPrefix}: ${kind}`;
    return { subject, text, empty: false, sensitive: hasSensitivePattern(text) };
  }

  function update() {
    const { subject, text, empty, sensitive } = currentDraft();
    status.textContent = '';
    const nextWarning = sensitive ? warningText : '';
    if (alertEl.textContent !== nextWarning) alertEl.textContent = nextWarning;
    preview.textContent = empty ? emptyNote : text;
    const blocked = empty || sensitive;
    copyBtn.disabled = blocked;
    if (blocked) {
      mailtoLink.removeAttribute('href');
      mailtoLink.setAttribute('role', 'link');
      mailtoLink.setAttribute('aria-disabled', 'true');
    } else {
      mailtoLink.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
      mailtoLink.removeAttribute('role');
      mailtoLink.removeAttribute('aria-disabled');
    }
  }

  async function copyDraft() {
    const { text, empty, sensitive } = currentDraft();
    if (empty || sensitive) return;
    status.textContent = '';
    const ok = await copyText(text, preview);
    if (ok) {
      status.textContent = copyBtn.dataset.success!;
      document.dispatchEvent(
        new CustomEvent('contact-triage-action', { detail: { action: 'copy' } }),
      );
    } else {
      status.textContent = copyBtn.dataset.manual!;
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (event.submitter === copyBtn) void copyDraft();
  });
  form.addEventListener('input', update);
  form.addEventListener('change', update);

  mailtoLink.addEventListener('click', () => {
    if (mailtoLink.getAttribute('aria-disabled') === 'true') return;
    document.dispatchEvent(
      new CustomEvent('contact-triage-action', { detail: { action: 'mailto' } }),
    );
  });

  resetBtn.addEventListener('click', () => {
    form.reset();
    update();
  });

  update();
  section.hidden = false;
}
