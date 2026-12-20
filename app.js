const select = selector => document.querySelector(selector);
const dialog = select('#viewer');
const content = select('#content');
const theme = select('#theme');
const soundButtons = document.querySelectorAll('[data-sound]');
let soundEnabled = true;
let waitingForSoundGesture = false;
let soundRevision = 0;
const ambience = select('#ambience');
const title = document.title;
let projects = [];
let activeProject;
let opener;
let spokenIntro;
let copiedTimer;
const stage = select('.stage');
const strip = select('.filmstrip');
const slots = Array.from(strip.children);
const preview = select('#art-preview');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const skillsButton = select('.skills-toggle');
const skills = select('#skills');
const hello = select('#hello');
const greeting = select('#greeting');
const greetings = [greeting.textContent, 'I’m Ashil. Good to see you!', 'Thanks for stopping by.'];
let greetingIndex = 0;
let greetingTimer;
let previewTimer;

function setSkills(open) {
  skillsButton.setAttribute('aria-expanded', String(open));
  skills.hidden = !open;
}
skillsButton.addEventListener('click', () => {
  setSkills(skills.hidden);
  playCue('tap');
});

hello.addEventListener('click', () => {
  playCue('tap', 1.1);
  greetingIndex = (greetingIndex + 1) % greetings.length;
  greeting.textContent = greetings[greetingIndex];
  hello.classList.add('greeting-open');
  clearTimeout(greetingTimer);
  greetingTimer = setTimeout(() => hello.classList.remove('greeting-open'), 2300);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog.open && !skills.hidden) {
    setSkills(false);
    skillsButton.focus();
  }
});

function settle(element) {
  if (reducedMotion.matches) return;
  element.getAnimations().filter(animation => animation.id === 'refocus').forEach(animation => animation.cancel());
  element.animate([
    {opacity: .12, filter: 'blur(6px)', transform: 'translateY(4px)'},
    {opacity: 1, filter: 'blur(0)', transform: 'translateY(0)'}
  ], {id: 'refocus', duration: 330, easing: 'cubic-bezier(.2,.65,.25,1)'});
}

function clearPreview() {
  clearTimeout(previewTimer);
  stage.classList.remove('previewing');
}

function previewProject(link) {
  clearTimeout(previewTimer);
  if (!link || dialog.open) return;
  const project = projects.find(item => item.key === link.dataset.project);
  if (!project) return;
  previewTimer = setTimeout(() => {
    if (dialog.open) return;
    const image = select('#preview-image');
    const nextSource = artworkPath(project.key);
    const switching = stage.classList.contains('previewing') && image.getAttribute('src') !== nextSource;
    if (switching || !stage.classList.contains('previewing')) {
      playCue('dock', 1 + projects.indexOf(project) * .035);
    }
    image.src = nextSource;
    select('#preview-name').textContent = project.title;
    select('#preview-kind').textContent = project.kind;
    stage.classList.add('previewing');
    if (switching) settle(preview);
  }, 90);
}

function spreadDock(position) {
  // Open space around the pointer while keeping each artwork at its natural size.
  slots.forEach((slot, index) => {
    const distance = Math.abs(index - position);
    const spread = distance < 3 ? .24 * Math.exp(-.8 * distance * distance) : 0;
    slot.style.setProperty('--spread', spread.toFixed(3));
  });
}

strip.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
  const slot = event.target.closest('li');
  if (!slot) return;
  const bounds = slot.getBoundingClientRect();
  const offset = (event.clientX - bounds.left) / bounds.width - .5;
  spreadDock(slots.indexOf(slot) + offset);
});
strip.addEventListener('pointerover', event => {
  const link = event.target.closest('a[data-project]');
  if (event.pointerType === 'mouse' && link && !link.contains(event.relatedTarget)) previewProject(link);
});
strip.addEventListener('pointerleave', () => {
  const focused = strip.querySelector('a:focus-visible');
  if (focused) {
    spreadDock(slots.indexOf(focused.parentElement));
    previewProject(focused);
  } else {
    spreadDock(Infinity);
    clearPreview();
  }
});
strip.addEventListener('focusin', event => {
  const link = event.target.closest('a[data-project]');
  if (!link || !link.matches(':focus-visible')) return;
  spreadDock(slots.indexOf(link.parentElement));
  previewProject(link);
});
strip.addEventListener('focusout', event => {
  if (!strip.contains(event.relatedTarget)) {
    spreadDock(Infinity);
    clearPreview();
  }
});

function showTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  theme.setAttribute('aria-pressed', String(dark));
  select('meta[name="theme-color"]').content = dark ? '#1e201e' : '#f7f7f5';
}

showTheme();
theme.addEventListener('click', () => {
  playCue('tap');
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('ashil-theme', next); } catch {}
  showTheme();
});

ambience.volume = .48;
function playCue(name, pitch) {
  if (soundEnabled && !document.hidden && !spokenIntro) interfaceSounds.play(name, pitch);
}
function setSoundEnabled(enabled) {
  soundEnabled = enabled;
  for (const button of soundButtons) {
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Mute music and sound effects' : 'Turn on music and sound effects';
  }
}
function stopPlayback() {
  soundRevision++;
  waitingForSoundGesture = false;
  interfaceSounds.mute();
  ambience.pause();
}
async function startPlayback(confirm = false) {
  const revision = ++soundRevision;
  // A browser may leave AudioContext.resume() pending until a trusted gesture.
  // Allow that gesture to retry both paths even while this attempt is pending.
  waitingForSoundGesture = true;
  let blocked = false;
  function handleFailure(error) {
    if (error.name === 'NotAllowedError') blocked = true;
    return false;
  }
  select('#audio-status').textContent = '';
  const effects = interfaceSounds.enable().then(ready => {
    if (ready && confirm && revision === soundRevision) playCue('ready');
    return ready;
  }).catch(handleFailure);
  const music = ambience.play().then(() => true).catch(handleFailure);
  const [hasEffects, hasMusic] = await Promise.all([effects, music]);
  if (revision !== soundRevision) return;
  waitingForSoundGesture = blocked;
  if (!hasEffects && !hasMusic && !blocked) {
    setSoundEnabled(false);
    stopPlayback();
    select('#audio-status').textContent = 'Audio playback is unavailable in this browser.';
  }
}
function toggleSound() {
  setSoundEnabled(!soundEnabled);
  try { localStorage.setItem('ashil-sound', soundEnabled ? 'on' : 'muted'); } catch {}
  if (soundEnabled) startPlayback(true);
  else stopPlayback();
}
function retrySoundAfterInput(event) {
  if (!waitingForSoundGesture || !soundEnabled || !event.isTrusted || event.repeat) return;
  if (event.target.closest?.('[data-sound]')) return;
  if (event.type === 'keydown' && (event.metaKey || event.ctrlKey || event.altKey || event.key === 'Escape')) return;
  startPlayback();
}
for (const button of soundButtons) button.addEventListener('click', toggleSound);
document.addEventListener('click', retrySoundAfterInput, true);
document.addEventListener('keydown', retrySoundAfterInput, true);
try { setSoundEnabled(localStorage.getItem('ashil-sound') !== 'muted'); } catch {}
if (soundEnabled) startPlayback();

function stopIntro() {
  if (spokenIntro) {
    spokenIntro = null;
    window.speechSynthesis.cancel();
  }
  ambience.volume = .48;
}
function prepareIntro() {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
  const button = select('#listen');
  function updateVoices() {
    button.hidden = window.speechSynthesis.getVoices().length === 0;
  }
  updateVoices();
  window.speechSynthesis.addEventListener('voiceschanged', updateVoices, { once: true });
  button.addEventListener('click', () => {
    const label = button.querySelector('span');
    if (spokenIntro) {
      stopIntro();
      label.textContent = 'Listen to intro';
      return;
    }
    const speech = new SpeechSynthesisUtterance(select('#bio').textContent);
    speech.lang = 'en-IN';
    speech.rate = .96;
    speech.onend = speech.onerror = () => {
      if (spokenIntro !== speech) return;
      spokenIntro = null;
      ambience.volume = .48;
      label.textContent = 'Listen to intro';
    };
    spokenIntro = speech;
    label.textContent = 'Stop intro';
    ambience.volume = .1;
    window.speechSynthesis.speak(speech);
  });
}
window.addEventListener('pagehide', () => {
  stopIntro();
  stopPlayback();
});
window.addEventListener('pageshow', event => {
  if (event.persisted && soundEnabled) startPlayback();
});

function cloneTemplate(name) {
  return select('#' + name + '-template').content.cloneNode(true);
}
function artworkPath(key) {
  return 'assets/' + key + '.webp';
}
function imageFor(key, alt) {
  const image = document.createElement('img');
  image.src = artworkPath(key);
  image.alt = alt;
  return image;
}
function renderProject(project) {
  const page = cloneTemplate('project');
  page.querySelector('#viewer-title').textContent = project.title;
  page.querySelector('#kind').textContent = project.kind;
  page.querySelector('#description').textContent = project.copy;
  const credit = page.querySelector('#credit');
  credit.textContent = project.credit;
  credit.hidden = !project.credit;
  page.querySelector('#source').href = project.url;
  const images = page.querySelector('#images');
  images.append(imageFor(project.key, project.alt));
  if (project.extra) images.append(imageFor(project.extra.file, project.extra.alt));
  return page;
}
async function copyEmail() {
  const link = select('.email');
  const button = select('#copy');
  const status = select('#copy-status');
  try {
    await navigator.clipboard.writeText(link.textContent.trim());
    button.textContent = 'Copied';
    status.textContent = 'Email address copied.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(link);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    button.textContent = 'Email selected';
    status.textContent = 'Email address selected for copying.';
  }
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => { button.textContent = 'Copy email'; }, 2200);
}

function renderRoute() {
  if (typeof dialog.showModal !== 'function') return;
  stopIntro();
  clearPreview();
  clearTimeout(copiedTimer);
  const route = window.location.hash.slice(1);
  activeProject = projects.find(project => route === 'project/' + project.key);
  const textPage = route === 'about' || route === 'contact';
  if (!textPage && !activeProject) {
    if (dialog.open) {
      dialog.close();
      playCue('back');
      settle(select('.identity'));
      settle(select('#home-title'));
      opener?.focus({preventScroll:true});
    }
    opener = null;
    content.replaceChildren();
    document.body.classList.remove('viewing');
    document.title = title;
    return;
  }
  setSkills(false);
  content.replaceChildren(textPage ? cloneTemplate(route) : renderProject(activeProject));
  select('#browse').hidden = !activeProject;
  if (route === 'about') prepareIntro();
  if (route === 'contact') select('#copy').addEventListener('click', copyEmail);
  const pageName = activeProject?.title || (route === 'about' ? 'About' : 'Contact');
  document.title = pageName + ' — Ashil Edakkodan';
  document.body.classList.add('viewing');
  const opening = !dialog.open;
  if (opening) {
    dialog.showModal();
    playCue('open');
  }
  dialog.scrollTop = 0;
  if (opening) select('#back').focus({preventScroll:true});
  settle(content.firstElementChild);
}
function openRoute(route, link) {
  opener = link;
  history.pushState({portfolioView:true}, '', '#' + route);
  renderRoute();
}
function goBack() {
  if (history.state?.portfolioView) {
    history.back();
  } else {
    history.replaceState(null, '', location.pathname + location.search);
    renderRoute();
    select('.name').focus({preventScroll:true});
  }
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-page], a[data-project]');
  if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (typeof dialog.showModal !== 'function') return;
  if (link.dataset.project && !projects.some(project => project.key === link.dataset.project)) return;
  event.preventDefault();
  openRoute(link.dataset.page || 'project/' + link.dataset.project, link);
});
select('#back').addEventListener('click', goBack);
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  goBack();
});
function stepProject(direction) {
  if (!activeProject || !dialog.open) return;
  playCue('step', direction === 1 ? 1.07 : .93);
  const index = (projects.indexOf(activeProject) + direction + projects.length) % projects.length;
  history.replaceState(history.state, '', '#project/' + projects[index].key);
  renderRoute();
}
select('#previous').addEventListener('click', () => stepProject(-1));
select('#next').addEventListener('click', () => stepProject(1));
dialog.addEventListener('keydown', event => {
  if (!activeProject || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    stepProject(event.key === 'ArrowRight' ? 1 : -1);
  }
});
window.addEventListener('hashchange', renderRoute);
async function loadProjects() {
  try {
    const response = await fetch('projects.json');
    if (response.ok) projects = await response.json();
  } catch {
    // The thumbnails still link directly to the original Behance projects.
  }
  if (location.hash.startsWith('#project/')) renderRoute();
}
renderRoute();
loadProjects();
