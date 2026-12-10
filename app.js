const catalogSection = document.getElementById("content");
const filters = document.getElementById("filters");
const grid = document.getElementById("grid");
const pager = document.getElementById("pager");
const viewer = document.getElementById("viewer");
const slide = document.getElementById("slide");
const previous = document.getElementById("prev");
const next = document.getElementById("next");
const closeViewer = document.getElementById("close-viewer");
const thumbs = document.getElementById("thumbs");
const caption = document.getElementById("caption");
const copyCaption = document.getElementById("copy-caption");
const slideCount = document.getElementById("slide-count");
const copyStatus = document.getElementById("copy-status");
const archiveNote = document.getElementById("archive-note");
const galleryEditions = document.getElementById("gallery-editions");
const viewerEditions = document.getElementById("viewer-editions");
const editions = new Map([["creative", "Креатив"], ["worn", "WORN"], ["archive", "Архив"], ["track", "Спорт"]]);
const pageSize = 12;
let posts = [];
let picked = "all";
let galleryEdition = "creative";
let viewingEdition = "worn";
let page = 1;
let opened = null;
let openHash = "";
let slideIndex = 0;
let trigger = null;
let touchStart = null;

function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function coverImage(path, alt, loading = "lazy") {
  const image = node("img");
  image.src = path;
  image.alt = alt;
  image.width = 540;
  image.height = 675;
  image.loading = loading;
  image.decoding = "async";
  return image;
}

function formatTitle(post, index) {
  if (post.story) return post.story[index].title + " " + post.story[index].body;
  if (index === 0) return post.title;
  if (index === 4) return "На заметку. " + post.close;
  return post.steps[index - 1][0] + ". " + post.steps[index - 1][1];
}

function card(post) {
  const button = node("button", "deck");
  button.type = "button";
  button.dataset.deck = post.id;
  const picture = node("span", "deck__picture");
  picture.append(coverImage(post.editions[galleryEdition].thumb, "", "eager"));
  const meta = node("span", "deck__meta");
  const content = node("span");
  content.append(node("span", "deck__label", post.story ? "История в цифрах" : post.category), node("span", "deck__title", post.title));
  const arrow = node("span", "deck__arrow", "↗");
  arrow.setAttribute("aria-hidden", "true");
  meta.append(content, arrow);
  button.append(picture, meta);
  button.addEventListener("click", () => openPost(post, button));
  return button;
}

function updateGrid() {
  const matching = picked === "all" ? posts : posts.filter(post => post.group === picked);
  const pages = Math.ceil(matching.length / pageSize);
  const start = (page - 1) * pageSize;
  grid.replaceChildren(...matching.slice(start, start + pageSize).map(card));
  pager.hidden = pages < 2;
  const nodes = [];
  for (let i = 1; i <= pages; i++) {
    const button = node("button", null, String(i));
    button.type = "button";
    button.setAttribute("aria-label", "Страница " + i);
    if (i === page) button.setAttribute("aria-current", "page");
    button.addEventListener("click", () => {
      page = i;
      updateGrid();
      document.getElementById("catalog-title").focus({preventScroll:true});
      catalogSection.scrollIntoView();
    });
    nodes.push(button);
  }
  pager.replaceChildren(...nodes);
}

function buildFilters(groups) {
  for (const [group, label] of [["all", "Все темы"], ...groups]) {
    const filter = node("button", "filter", label);
    filter.type = "button";
    filter.dataset.group = group;
    filter.setAttribute("aria-pressed", String(group === picked));
    filter.addEventListener("click", () => {
      picked = group;
      page = 1;
      for (const item of filters.children) item.setAttribute("aria-pressed", String(item.dataset.group === picked));
      updateGrid();
    });
    filters.append(filter);
  }
}

function markEdition(container, value) {
  for (const button of container.children) button.setAttribute("aria-pressed", String(button.dataset.edition === value));
}

function buildEditions(container, select) {
  for (const [id, title] of editions) {
    const option = node("button", "edition");
    option.type = "button";
    option.dataset.edition = id;
    const swatch = node("span", "edition__swatch");
    swatch.setAttribute("aria-hidden", "true");
    option.append(swatch, node("span", null, title));
    option.addEventListener("click", () => select(id));
    container.append(option);
  }
  markEdition(container, "worn");
}

function selectGalleryEdition(id) {
  galleryEdition = id;
  markEdition(galleryEditions, id);
  const all = document.getElementById("download-all");
  all.href = id === "worn" ? "downloads/WORN-all.zip" : "downloads/WORN-" + id + "-all.zip";
  all.setAttribute("aria-label", "Скачать все в оформлении «" + editions.get(id) + "»");
  updateGrid();
}

function route() {
  const parts = /^#deck-(\d{2})(?:-(archive|track|creative))?$/.exec(location.hash);
  return parts ? {post: posts.find(post => post.id === parts[1]), edition: parts[2] || "worn"} : {};
}

function showSlide(index) {
  if (!opened) return;
  const version = opened.editions[viewingEdition];
  if (index < 0 || index >= version.files.length) return;
  slideIndex = index;
  slide.src = version.files[index];
  slide.alt = formatTitle(opened, index);
  slideCount.value = (index + 1) + " из " + version.files.length;
  previous.disabled = index === 0;
  next.disabled = index === version.files.length - 1;
  document.getElementById("one-slide").href = version.files[index];
  const editionPart = viewingEdition === "worn" ? "" : viewingEdition + "-";
  document.getElementById("one-slide").download = "WORN-" + editionPart + opened.id + "-" + String(index + 1).padStart(2, "0") + ".jpg";
  Array.from(thumbs.children).forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
}

function selectViewerEdition(id) {
  if (!opened) return;
  viewingEdition = id;
  markEdition(viewerEditions, id);
  document.getElementById("edition-note").hidden = id !== "creative";
  const version = opened.editions[id];
  const download = document.getElementById("download");
  download.href = version.download;
  download.setAttribute("aria-label", "Скачать серию в оформлении «" + editions.get(id) + "»");
  thumbs.replaceChildren(...(version.previews || version.files).map((file, i) => {
    const button = node("button");
    button.type = "button";
    button.setAttribute("aria-label", "Слайд " + (i + 1));
    button.append(coverImage(i === 0 ? version.thumb : file, "", "eager"));
    button.addEventListener("click", () => showSlide(i));
    return button;
  }));
  showSlide(slideIndex);
  openHash = "#deck-" + opened.id + (id === "worn" ? "" : "-" + id);
  history.replaceState(null, "", openHash);
}

function openPost(post, source, edition = galleryEdition) {
  opened = post;
  slideIndex = 0;
  trigger = source;
  document.getElementById("viewer-title").textContent = post.title;
  document.getElementById("viewer-category").textContent = post.story ? "История в цифрах" : post.category;
  caption.textContent = post.caption;
  copyCaption.textContent = "Скопировать";
  copyStatus.textContent = "";
  archiveNote.hidden = post.sources.length === 0;
  archiveNote.replaceChildren();
  if (post.sources.length) {
    archiveNote.append(node("span", null, "Фотографии из архива WORN. "));
    for (const [i, url] of post.sources.entries()) {
      const link = node("a", null, post.sources.length > 1 ? "Пост " + (i + 1) + " ↗" : "Пост ↗");
      link.href = url;
      archiveNote.append(link);
    }
  }
  selectViewerEdition(edition);
  if (!viewer.open) viewer.showModal();
  viewer.scrollTop = 0;
  closeViewer.focus();
  document.body.style.overflow = "hidden";
}

previous.addEventListener("click", () => showSlide(slideIndex - 1));
next.addEventListener("click", () => showSlide(slideIndex + 1));
closeViewer.addEventListener("click", () => viewer.close());
viewer.addEventListener("click", event => { if (event.target === viewer) viewer.close(); });
viewer.addEventListener("close", () => {
  if (viewer.open) return;
  document.body.style.overflow = "";
  if (location.hash === openHash) history.replaceState(null, "", location.pathname + location.search + "#content");
  trigger?.focus();
  opened = null;
  openHash = "";
  trigger = null;
});
window.addEventListener("hashchange", () => {
  const direct = route();
  if (direct.post && direct.post !== opened) openPost(direct.post, null, direct.edition);
  else if (direct.post && direct.edition !== viewingEdition) selectViewerEdition(direct.edition);
  else if (!direct.post && viewer.open) viewer.close();
});
viewer.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") { event.preventDefault(); showSlide(slideIndex - 1); }
  if (event.key === "ArrowRight") { event.preventDefault(); showSlide(slideIndex + 1); }
});
slide.addEventListener("touchstart", event => {
  const touch = event.changedTouches[0];
  touchStart = [touch.clientX, touch.clientY];
}, {passive:true});
slide.addEventListener("touchend", event => {
  if (!touchStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart[0];
  const dy = touch.clientY - touchStart[1];
  touchStart = null;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) showSlide(slideIndex + (dx < 0 ? 1 : -1));
}, {passive:true});
slide.addEventListener("touchcancel", () => { touchStart = null; });
copyCaption.addEventListener("click", async () => {
  if (!opened) return;
  try {
    await navigator.clipboard.writeText(opened.caption);
    copyStatus.textContent = "Подпись скопирована";
    copyCaption.textContent = "Скопировано";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(caption);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyStatus.textContent = "Подпись выделена для копирования";
    copyCaption.textContent = "Текст выделен";
  }
});

try {
  const response = await fetch("./catalog.json?v=2");
  if (!response.ok) throw new Error(response.statusText);
  const records = await response.json();
  const groups = new Map(records.map(post => [post.group, post.category]));
  const keys = [...groups.keys()];
  const rank = post => post.story ? -1 : ((Number(post.id) - 1) % 5) * keys.length + keys.indexOf(post.group);
  posts = [...records].sort((a, b) => rank(a) - rank(b));
  buildFilters(groups);
  buildEditions(galleryEditions, selectGalleryEdition);
  buildEditions(viewerEditions, selectViewerEdition);
  const direct = route();
  selectGalleryEdition(direct.edition || "creative");
  if (direct.post) openPost(direct.post, null, direct.edition);
} catch (error) {
  const message = document.getElementById("catalog-error");
  message.textContent = "Не удалось открыть список. Обнови страницу или скачай общий архив.";
  message.hidden = false;
  console.error(error);
}
