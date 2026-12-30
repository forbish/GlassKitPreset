const root = document.documentElement;
const alpine = document.querySelector('#alpine');
const examples = document.querySelector('#examples');
for (const section of document.querySelectorAll('.comparison > section')) {
  section.append(examples.content.cloneNode(true));
  section.querySelector('[data-open]').addEventListener('click', () => {
    section.querySelector('dialog').showModal();
  });
}

document.querySelector('#theme').addEventListener('click', (event) => {
  const dark = root.dataset.theme !== 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  event.currentTarget.setAttribute('aria-pressed', dark);
});
document.querySelector('#solid').addEventListener('change', (event) => {
  if (event.target.checked) root.dataset.surface = 'solid';
  else delete root.dataset.surface;
});
document.querySelector('#compact').addEventListener('change', (event) => {
  if (event.target.checked) root.dataset.density = 'compact';
  else delete root.dataset.density;
});
for (const [id, unit] of [['blur', 'px'], ['edge', '%']]) {
  const input = document.getElementById(id);
  input.addEventListener('input', () => {
    const value = input.value + unit;
    alpine.style.setProperty(`--alpine-${id}`, value);
    input.nextElementSibling.value = value;
  });
}
