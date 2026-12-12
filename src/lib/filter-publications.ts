const form = document.querySelector<HTMLFormElement>('#filters')!;
const query = form.querySelector('input')!;
const topic = form.querySelector<HTMLSelectElement>('[name="topic"]')!;
const type = form.querySelector<HTMLSelectElement>('[name="type"]')!;
const year = form.querySelector<HTMLSelectElement>('[name="year"]')!;
const controls = [query, topic, type, year];
const status = form.querySelector<HTMLElement>('[role="status"]')!;
const empty = document.querySelector<HTMLElement>('#empty')!;
const normalize = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const items = Array.from(document.querySelectorAll<HTMLElement>('.publication'), (el) => ({
  el,
  text: normalize([el.textContent, el.dataset.label, el.dataset.identifier].join(' ')),
  type: el.dataset.type,
  year: el.dataset.year,
  topics: el.dataset.topics!.split(' '),
}));

function apply() {
  const terms = normalize(query.value).split(/\s+/);
  let count = 0;
  for (const item of items) {
    const matches =
      (!type.value || item.type === type.value) &&
      (!year.value || item.year === year.value) &&
      (!topic.value || item.topics.includes(topic.value)) &&
      terms.every((term) => item.text.includes(term));
    item.el.hidden = !matches;
    if (matches) count++;
  }
  empty.hidden = count > 0;
  status.textContent = count + ' ' + (count === 1 ? form.dataset.single : form.dataset.plural);
  const params = new URLSearchParams();
  for (const control of controls) if (control.value) params.set(control.name, control.value);
  const suffix = params.size ? '?' + params.toString() : '';
  history.replaceState(null, '', location.pathname + suffix + location.hash);
  for (const link of document.querySelectorAll<HTMLAnchorElement>('nav a[hreflang]'))
    link.search = suffix;
}
function restore() {
  const params = new URLSearchParams(location.search);
  for (const control of controls) {
    control.value = (params.get(control.name) ?? '').slice(0, query.maxLength);
    if (control instanceof HTMLSelectElement && control.selectedIndex === -1) control.value = '';
  }
  apply();
}
form.addEventListener('input', apply);
form.addEventListener('submit', (event) => {
  event.preventDefault();
  apply();
});
form.addEventListener('reset', (event) => {
  event.preventDefault();
  for (const control of controls) control.value = '';
  apply();
  query.focus();
});
window.addEventListener('pageshow', restore);
window.addEventListener('popstate', restore);
form.hidden = false;
restore();
export {};
