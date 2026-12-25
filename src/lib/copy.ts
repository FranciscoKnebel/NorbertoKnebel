const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fallbackCopy(text: string): boolean {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let area: HTMLTextAreaElement | undefined;
  try {
    area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    area.style.pointerEvents = 'none';
    document.body.append(area);
    area.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area?.remove();
    previous?.focus({ preventScroll: true });
  }
}

export async function copyText(text: string, fallbackNode?: HTMLElement | null): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand and manual selection fallback.
    }
  }
  if (fallbackCopy(text)) return true;
  if (fallbackNode) {
    try {
      window.getSelection()?.selectAllChildren(fallbackNode);
    } catch {
      // Ignore selection errors in restricted contexts.
    }
  }
  return false;
}

function resolveTargetText(button: HTMLButtonElement, target: HTMLElement): string {
  const local = button.dataset.copyLocal;
  const domain = button.dataset.copyDomain;
  const visible = target.textContent?.trim() ?? '';
  if (local && domain) {
    const assembled = `${local}@${domain}`;
    if (!EMAIL_PATTERN.test(visible)) {
      if (target instanceof HTMLAnchorElement) {
        target.href = 'mailto:' + assembled;
        target.textContent = assembled;
      }
      return assembled;
    }
    return visible;
  }
  return visible;
}

function initCopyButtons() {
  for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-copy]')) {
    const target = document.getElementById(button.dataset.copy!);
    const status = button.parentElement?.querySelector<HTMLElement>('[role="status"]');
    if (!target || !status) continue;
    resolveTargetText(button, target);
    let reset: number | undefined;
    button.hidden = false;
    button.addEventListener('click', async () => {
      const text = resolveTargetText(button, target);
      const ok = await copyText(text, target);
      if (ok) {
        button.classList.add('success');
        status.textContent = button.dataset.success!;
        if (button.id === 'copy-address') {
          document.dispatchEvent(new Event('email-copied'));
        } else if (button.dataset.copy === 'reference') {
          document.dispatchEvent(new Event('citation-copied'));
        }
      } else {
        button.classList.remove('success');
        status.textContent = button.dataset.failed!;
      }
      window.clearTimeout(reset);
      reset = window.setTimeout(() => {
        button.classList.remove('success');
        status.textContent = '';
      }, 3000);
    });
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCopyButtons, { once: true });
  } else {
    initCopyButtons();
  }
}
