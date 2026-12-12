const form = document.querySelector('form[role="search"]');
const input = form.querySelector('input');
const searchStatus = document.querySelector('main [role="status"]');
const results = document.getElementById('search-results');
const more = document.getElementById('more');
const labels = JSON.parse(form.dataset.labels);
const portuguese = document.documentElement.lang === 'pt';

let generation = 0;
let timer;
let engine;
let pending = [];
const batchSize = 10;

function clear() {
  window.clearTimeout(timer);
  generation++;
  pending = [];
  more.hidden = true;
  more.disabled = false;
  results.replaceChildren();
  searchStatus.textContent = '';
}

function render(hit) {
  const url = new URL(hit.url, location.origin);
  if (url.origin !== location.origin || url.pathname.startsWith('/en/') === portuguese) return;
  // The nearest preceding anchor belongs to the item containing the first match.
  const anchor = hit.anchors?.findLast((item) => item.location <= hit.locations?.[0]);
  if (anchor && ['section', 'details', 'li'].includes(anchor.element)) url.hash = anchor.id;
  const row = document.createElement('li');
  const link = document.createElement('a');
  link.href = url.pathname + url.hash;
  const title = document.createElement('h2');
  title.textContent = hit.meta.title || url.pathname;
  const excerpt = document.createElement('p');
  excerpt.className = 'copy';
  const parsed = new DOMParser().parseFromString(hit.excerpt, 'text/html');
  excerpt.append('… ');
  for (const node of parsed.body.childNodes) {
    if (node.nodeName === 'MARK') {
      const mark = document.createElement('mark');
      mark.textContent = node.textContent;
      excerpt.append(mark);
    } else {
      excerpt.append(node.textContent);
    }
  }
  excerpt.append(' …');
  if (hit.meta.kind) {
    const kind = document.createElement('p');
    kind.className = 'kind';
    kind.textContent = hit.meta.kind;
    link.append(kind);
  }
  link.append(title, excerpt);
  row.append(link);
  results.append(row);
}

async function nextBatch(focus = false) {
  const current = generation;
  const start = results.childElementCount;
  more.disabled = true;
  try {
    const hits = await Promise.all(pending.slice(0, batchSize).map((hit) => hit.data()));
    if (current !== generation) return;
    hits.forEach(render);
    pending = pending.slice(batchSize);
    more.hidden = !pending.length;
    if (focus) results.children[start]?.querySelector('a')?.focus();
    const count = results.childElementCount + pending.length;
    searchStatus.textContent = count
      ? count + ' ' + (count === 1 ? labels.single : labels.plural)
      : labels.none;
  } catch {
    if (current === generation) searchStatus.textContent = labels.error;
  } finally {
    if (current === generation) more.disabled = false;
  }
}
more.addEventListener('click', () => void nextBatch(true));
async function search() {
  clear();
  const query = input.value.trim();
  if (!query) return;
  const current = generation;
  searchStatus.textContent = labels.loading;
  try {
    // Pagefind emits one index per HTML language and selects the current page's language.
    engine ??= import('/pagefind/pagefind.js');
    const response = await (await engine).search(query);
    if (current !== generation) return;
    pending = response.results;
    await nextBatch();
  } catch {
    if (current !== generation) return;
    engine = undefined;
    searchStatus.textContent = labels.error;
  }
}

input.addEventListener('input', () => {
  clear();
  timer = window.setTimeout(search, 200);
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  void search();
});
form.addEventListener('reset', () => {
  clear();
  input.focus();
});
form.hidden = false;
if (input.value) void search();
