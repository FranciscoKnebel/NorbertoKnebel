if (navigator.clipboard) {
  for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-copy]')) {
    const target = document.getElementById(button.dataset.copy!)!;
    const status = button.parentElement!.querySelector<HTMLElement>('[role="status"]')!;
    let reset: number;
    button.hidden = false;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(target.textContent!.trim());
        button.classList.add('success');
        status.textContent = button.dataset.success!;
      } catch {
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
export {};
