const preview = document.querySelector('#preview');
const picture = preview.querySelector('.picture');
document.querySelector('.collection').addEventListener('click', event => {
  const link = event.target.closest('.item a');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  const image = link.firstElementChild.cloneNode(true);
  image.removeAttribute('loading');
  picture.replaceChildren(image);
  preview.showModal();
});
preview.addEventListener('click', event => {
  if (event.target === preview || event.target.closest('button')) preview.close();
});
preview.addEventListener('close', () => picture.replaceChildren());
