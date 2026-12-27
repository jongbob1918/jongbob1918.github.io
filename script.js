const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');

const rokafLogo = document.querySelector('.rokaf-logo');
if (rokafLogo) rokafLogo.src = 'assets/images/rokaf-emblem.png';

const socialLinks = `
  <span class="header-social" aria-label="Social links">
    <a class="social-icon" href="https://github.com/jongbob1918" target="_blank" rel="noreferrer" aria-label="GitHub"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.87c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.64-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.58 9.58 0 0 1 12 6.82a9.6 9.6 0 0 1 2.5.34c1.9-1.29 2.74-1.02 2.74-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.86V21c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg></a>
    <a class="social-icon" href="https://www.linkedin.com/in/jongmyung-kim-370932341/" target="_blank" rel="noreferrer" aria-label="LinkedIn"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="9" width="4" height="12"/><circle cx="5" cy="5" r="2"/><path d="M11 21V9h4v2c1-1.5 2.5-2.3 4.2-2 1.8.3 2.8 1.8 2.8 4.5V21h-4v-6.5c0-1.4-.5-2.5-1.8-2.5-1.5 0-2.2 1.1-2.2 3V21h-3Z"/></svg></a>
  </span>`;


// Reuse the playing frame so the background needs no second video decoder.
function addHeroBackdrop(video) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return;
  canvas.className = 'hero-backdrop';
  canvas.setAttribute('aria-hidden', 'true');
  video.before(canvas);

  function paint() {
    if (video.readyState < 2 || !video.offsetWidth) return;
    const width = 96;
    const height = Math.round(width * video.videoHeight / video.videoWidth);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.drawImage(video, 0, 0, width, height);
  }

  let timer;
  const visibility = new IntersectionObserver(([entry]) => {
    clearInterval(timer);
    if (entry.isIntersecting) {
      paint();
      timer = setInterval(paint, 100);
    }
  });
  visibility.observe(video);
  video.addEventListener('loadeddata', paint);
}

const isProjectDetail = document.body.dataset.page === 'project-detail';
if (isProjectDetail) {
  const header = document.querySelector('.site-header');
  const heroes = document.querySelectorAll('.demo-hero video');
  for (const video of heroes) {
    if (video.autoplay) addHeroBackdrop(video);
    const portrait = video.querySelector('source[media]');
    if (!portrait) continue;
    const landscapePoster = video.poster;
    const layout = window.matchMedia(portrait.media);
    const updatePoster = () => { video.poster = layout.matches ? portrait.dataset.poster : landscapePoster; };
    updatePoster();
    layout.addEventListener('change', () => {
      updatePoster();
      const time = video.currentTime;
      video.load();
      video.addEventListener('loadedmetadata', () => { video.currentTime = time; }, { once: true });
    });
  }
  if (header) {
    let lastY = window.scrollY;
    let movement = 0;
    const showHeader = () => {
      header.classList.remove('is-hidden');
      document.body.classList.remove('header-hidden');
    };
    const hideHeader = () => {
      header.classList.add('is-hidden');
      document.body.classList.add('header-hidden');
    };
    const inHero = () => heroes.length > 0 && window.scrollY < window.innerHeight;
    if (heroes.length) hideHeader();
    window.addEventListener('scroll', () => {
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY;
      lastY = y;
      if ((!heroes.length && y <= header.offsetHeight) || document.body.classList.contains('menu-open') || header.querySelector(':focus-visible')) {
        movement = 0;
        showHeader();
        return;
      }
      if (inHero()) {
        movement = 0;
        hideHeader();
        return;
      }
      if (Math.sign(delta) !== Math.sign(movement)) movement = 0;
      movement += delta;
      if (movement > 6) { hideHeader(); movement = 0; }
      if (movement < -6) { showHeader(); movement = 0; }
    }, { passive: true });
    header.addEventListener('focusin', showHeader);
  }
}
const urlParameters = new URLSearchParams(window.location.search);
const utilityControls = `
  <span class="nav-utilities" aria-label="Display settings">
    <button class="language-toggle" type="button" aria-label="한국어로 전환"><span data-language="en">EN</span><span data-language="ko">한</span></button>
    <button class="theme-toggle" type="button" role="switch" aria-checked="false" aria-label="다크 모드" title="라이트 모드 / 다크 모드">
      <svg class="sun-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>
      <svg class="moon-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/></svg>
    </button>
  </span>`;

if (nav) {
  const links = nav.querySelector('.nav-links');
  if (links) links.insertAdjacentHTML('beforeend', socialLinks);
  else nav.insertAdjacentHTML('beforeend', `<span class="nav-links"><a class="blog-link" href="${isProjectDetail ? '../notes/' : 'notes/'}">Blog</a>${socialLinks}</span>`);
  document.querySelector('.header-inner')?.insertAdjacentHTML('beforeend', utilityControls);
}

const savedTheme = localStorage.getItem('portfolio-theme') || localStorage.getItem('notes-theme');
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
const requestedTheme = urlParameters.get('theme');
const initialTheme = ['light', 'dark'].includes(requestedTheme) ? requestedTheme : savedTheme || (prefersDark ? 'dark' : 'light');
document.documentElement.dataset.theme = initialTheme;

const themeToggle = document.querySelector('.theme-toggle');
const updateThemeButton = () => {
  const dark = document.documentElement.dataset.theme === 'dark';
  const korean = document.documentElement.lang === 'ko';
  if (!themeToggle) return;
  themeToggle.setAttribute('aria-checked', String(dark));
  themeToggle.setAttribute('aria-label', korean ? '다크 모드' : 'Dark mode');
  themeToggle.title = korean ? '라이트 모드 / 다크 모드' : 'Light mode / Dark mode';
};
updateThemeButton();
themeToggle?.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = nextTheme;
  localStorage.setItem('portfolio-theme', nextTheme);
  localStorage.setItem('notes-theme', nextTheme);
  updateThemeButton();
});

if (menuButton && nav) {
  menuButton.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    menuButton.setAttribute('aria-expanded', String(open));
  });
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) {
      document.body.classList.remove('menu-open');
      menuButton.setAttribute('aria-expanded', 'false');
    }
  });
}

const escapeHtml = value => String(value).replace(/[&<>"]/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
})[character]);

const bindMediaSequences = (root = document) => {
  root.querySelectorAll('img[data-media-sequence]').forEach(image => {
    if (image.dataset.mediaSequenceBound === 'true') return;

    let items;
    try {
      items = JSON.parse(image.dataset.mediaSequence);
    } catch {
      return;
    }
    if (!Array.isArray(items) || items.length < 2) return;

    image.dataset.mediaSequenceBound = 'true';
    let currentIndex = 0;

    const scheduleNext = () => {
      const duration = Number(items[currentIndex].duration) || 5000;
      window.setTimeout(() => {
        if (!image.isConnected) return;
        currentIndex = (currentIndex + 1) % items.length;
        const item = items[currentIndex];
        const onReady = () => scheduleNext();

        image.alt = item.alt || image.alt;
        image.addEventListener('load', onReady, { once: true });
        image.src = item.src;
        if (image.complete) {
          image.removeEventListener('load', onReady);
          onReady();
        }
      }, duration);
    };

    if (image.complete) scheduleNext();
    else image.addEventListener('load', scheduleNext, { once: true });
  });
};

const categoryRoot = document.querySelector('#project-categories');
let loadedCategories = [];

const copyByLanguage = {
  en: {
    keyProjects: 'Projects', sideProjects: 'Side', blog: 'Blog', about: 'Background',
    education: 'Education', career: 'Career', viewProject: 'View Project', loadError: 'Project data could not be loaded.',
  },
  ko: {
    keyProjects: '프로젝트', sideProjects: 'Side', blog: '블로그', about: '경력·교육',
    education: '학력', career: '경력', viewProject: '프로젝트 보기', loadError: '프로젝트 정보를 불러오지 못했습니다.',
  }
};

const requestedLanguage = urlParameters.get('lang');
let activeLanguage = ['en', 'ko'].includes(requestedLanguage) ? requestedLanguage : localStorage.getItem('portfolio-language') === 'ko' ? 'ko' : 'en';
let loadedProjects = [];

const setAllText = (selector, text) => document.querySelectorAll(selector).forEach(element => { element.textContent = text; });

const renderProjects = () => {
  if (!categoryRoot) return;
  const copy = copyByLanguage[activeLanguage];
  categoryRoot.innerHTML = loadedCategories.filter(category => loadedProjects.some(project => project.category === category.id)).map(category => {
    const title = activeLanguage === 'ko' ? category.titleKo : category.titleEn;
    const colorStyle = category.color ? `--category-color:${category.color};` : '';
    const darkStyle = category.darkColor ? `--category-dark-color:${category.darkColor};` : '';
    return `<section class="project-subgroup" id="${escapeHtml(category.id)}-projects" aria-labelledby="category-${escapeHtml(category.id)}-title" style="${escapeHtml(colorStyle + darkStyle)}">
      <div class="wrap"><h3 class="organization-title" id="category-${escapeHtml(category.id)}-title">${escapeHtml(title)}</h3>
      <div class="project-list${category.layout === 'compact' ? ' side-project-list' : ''}" data-project-layout="${escapeHtml(category.layout)}" data-project-category="${escapeHtml(category.id)}"></div></div>
    </section>`;
  }).join('');
  const languageQuery = requestedLanguage ? `?lang=${activeLanguage}` : '';
  const projectContainers = [...categoryRoot.querySelectorAll('[data-project-category]')];
  projectContainers.forEach(container => {
    const compact = container.dataset.projectLayout === 'compact';
    const groupProjects = loadedProjects.filter(project => project.category === container.dataset.projectCategory);
    container.innerHTML = groupProjects.map((project, index) => {
      const url = project.detailUrl ? escapeHtml(project.detailUrl + languageQuery) : null;
      const title = escapeHtml(activeLanguage === 'ko' ? project.titleKo : project.titleEn);
      const korean = activeLanguage === 'ko';
      const overview = korean ? project.overviewKo : project.overviewEn;
      const imageAlt = korean ? project.imageAlt : (project.imageAltEn || project.imageAlt);
      const period = korean ? project.periodKo : project.periodEn;
      const team = korean ? project.teamKo : project.teamEn;
      const contribution = korean ? project.contributionKo : project.contributionEn;
      const meta = [period ? `${korean ? '기간' : 'Period'}: ${escapeHtml(period)}` : '', team ? `${korean ? '인원' : 'Team'}: ${escapeHtml(team)}` : ''].filter(Boolean).join(' · ');
      const cardTag = url ? 'a' : 'article';
      const sideClass = compact ? ' side-project' : '';
      const loading = !compact && index === 0 ? 'eager' : 'lazy';
      const openLabel = korean ? `${title} (새 탭에서 열기)` : `${title} (opens in a new tab)`;
      return `<${cardTag} id="project-${escapeHtml(project.slug)}" class="project-row${sideClass}${url ? '' : ' project-summary'}${project.image ? '' : ' project-text-only'}" ${url ? `href="${url}" target="_blank" rel="noopener" aria-label="${openLabel}"` : ''}>
        ${project.image ? `<div class="project-media" data-image-fit="${escapeHtml(project.imageFit)}">
          ${project.video ? `<video src="${escapeHtml(project.video)}" poster="${escapeHtml(project.image)}" aria-label="${escapeHtml(imageAlt)}" autoplay muted loop playsinline preload="${loading === 'eager' ? 'auto' : 'metadata'}"></video>` : `<img src="${escapeHtml(project.image)}" alt="${escapeHtml(imageAlt)}" loading="${loading}"${project.imageSequence?.length > 1 ? ` data-media-sequence="${escapeHtml(JSON.stringify(project.imageSequence))}"` : ''}>`}
          ${url ? `<span class="project-overlay"><span>${copy.viewProject}</span></span>` : ''}
        </div>` : ''}
        <div class="project-copy">
          <h3 class="project-title">${title}</h3>
          ${meta ? `<p class="card-meta">${meta}</p>` : ''}
          ${contribution ? `<p class="card-contribution"><span>${korean ? '담당' : 'Contribution'}:</span> ${escapeHtml(contribution)}</p>` : ''}
          ${project.keywords.length ? `<p class="keywords">${project.keywords.map(escapeHtml).join(' · ')}</p>` : ''}
          ${overview ? `<p class="card-overview">${escapeHtml(overview)}</p>` : ''}
        </div>
      </${cardTag}>`;
    }).join('');
  });
  projectContainers.forEach(container => bindMediaSequences(container));
};

const applyLanguage = () => {
  const copy = copyByLanguage[activeLanguage];
  document.documentElement.lang = activeLanguage;
  setAllText('.nav a[href$="#key-projects"]', copy.keyProjects);
  setAllText('.nav a[href$="notes/"]', copy.blog);
  setAllText('.nav a[href$="#about"]', copy.about);
  setAllText('#key-projects-title', copy.keyProjects);
  setAllText('#about-title', copy.about);
  document.querySelectorAll('[data-copy-ko][data-copy-en]').forEach(element => {
    element.textContent = element.dataset[activeLanguage === 'ko' ? 'copyKo' : 'copyEn'];
  });
  document.querySelectorAll('.language-toggle [data-language]').forEach(option => {
    option.classList.toggle('active', option.dataset.language === activeLanguage);
  });
  const languageToggle = document.querySelector('.language-toggle');
  if (languageToggle) languageToggle.setAttribute('aria-label', activeLanguage === 'en' ? '한국어로 전환' : 'Switch to English');
  const menuToggle = document.querySelector('.menu-toggle');
  if (menuToggle) menuToggle.setAttribute('aria-label', activeLanguage === 'ko' ? '메뉴 열기' : 'Open menu');
  document.querySelectorAll('[data-language-content]').forEach(element => {
    element.hidden = element.dataset.languageContent !== activeLanguage;
  });
  if (isProjectDetail) {
    const title = document.body.dataset[activeLanguage === 'ko' ? 'titleKo' : 'titleEn'];
    const description = document.body.dataset[activeLanguage === 'ko' ? 'descriptionKo' : 'descriptionEn'];
    if (title) document.title = title;
    const descriptionMeta = document.querySelector('meta[name="description"]');
    if (descriptionMeta && description) descriptionMeta.setAttribute('content', description);
  }
  updateThemeButton();
  renderProjects();
};

document.querySelector('.language-toggle')?.addEventListener('click', () => {
  activeLanguage = activeLanguage === 'en' ? 'ko' : 'en';
  localStorage.setItem('portfolio-language', activeLanguage);
  applyLanguage();
});

applyLanguage();

if (categoryRoot) {
  categoryRoot.addEventListener('keydown', event => {
    if (event.key !== ' ' || !event.target.matches('a.project-row')) return;
    event.preventDefault();
    if (!event.repeat) event.target.click();
  });
  fetch('projects.json', { cache: 'no-store' })
    .then(response => {
      if (!response.ok) throw new Error(`Project data request failed: ${response.status}`);
      return response.json();
    })
    .then(catalog => {
      loadedCategories = catalog.categories;
      loadedProjects = catalog.projects;
      renderProjects();
      // Category anchors are created after the catalog arrives.
      if (window.location.hash) {
        let targetId;
        try { targetId = decodeURIComponent(window.location.hash.slice(1)); } catch { targetId = ''; }
        requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView({ behavior: 'instant' }));
      }
    })
    .catch(error => {
      categoryRoot.innerHTML = `<p class="project-data-error">${copyByLanguage[activeLanguage].loadError}</p>`;
      console.error(error);
    });
}

bindMediaSequences();

document.querySelectorAll('.toc-toggle').forEach(button => {
  button.addEventListener('click', () => {
    button.setAttribute('aria-expanded', button.getAttribute('aria-expanded') !== 'true');
  });
});

const progress = document.querySelector('.reading-progress');
const tocs = [...document.querySelectorAll('.case-toc')].map(toc => {
  const links = [...toc.querySelectorAll('a[href^="#"]')];
  return { toc, links, targets: links.map(link => document.getElementById(decodeURIComponent(link.hash.slice(1)))) };
});

// Open every collapsed section around (and including) a target so it can be shown.
const revealTarget = target => {
  for (let element = target; element; element = element.parentElement?.closest('details')) {
    if (element.tagName === 'DETAILS') element.open = true;
  }
};

// Headings inside a closed section still report a layout position, so check the ancestors.
const isShown = target => {
  if (!target) return false;
  for (let details = target.parentElement?.closest('details'); details; details = details.parentElement?.closest('details')) {
    if (!details.open) return false;
  }
  return true;
};

// A clicked item stays highlighted until the reader scrolls on their own,
// because a short last section can never reach the top of the window.
let pinnedTarget = null;
['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(type => window.addEventListener(type, () => { pinnedTarget = null; }, { passive: true }));

const updateToc = () => {
  const entry = tocs.find(({ toc }) => !toc.closest('[hidden]'));
  if (!entry || !entry.toc.offsetParent) return;
  const threshold = 120;
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  let current = pinnedTarget ? entry.targets.indexOf(pinnedTarget) : -1;
  if (current < 0) {
    entry.targets.forEach((target, index) => {
      if (!isShown(target)) return;
      if (atBottom || target.getBoundingClientRect().top <= threshold) current = index;
    });
  }
  if (current < 0) current = entry.targets.findIndex(isShown);
  entry.links.forEach((link, index) => {
    const active = index === current;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  entry.toc.querySelectorAll('li').forEach(item => item.classList.toggle('is-current', item.contains(entry.links[current] ?? null)));
  const activeLink = entry.links[current];
  if (activeLink) {
    const box = entry.toc.getBoundingClientRect();
    const link = activeLink.getBoundingClientRect();
    if (link.top < box.top + 24) entry.toc.scrollTop -= box.top + 24 - link.top;
    else if (link.bottom > box.bottom - 24) entry.toc.scrollTop += link.bottom - box.bottom + 24;
  }
};

tocs.forEach(({ toc, links, targets }) => links.forEach((link, index) => link.addEventListener('click', event => {
  const target = targets[index];
  if (!target) return;
  event.preventDefault();
  toc.previousElementSibling.setAttribute('aria-expanded', 'false');
  revealTarget(target);
  pinnedTarget = target;
  target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  history.replaceState(null, '', link.hash);
})));

if (tocs.length && window.location.hash) {
  let target;
  try { target = document.getElementById(decodeURIComponent(window.location.hash.slice(1))); } catch { target = null; }
  if (target) {
    revealTarget(target);
    if (tocs.some(({ targets }) => targets.includes(target))) pinnedTarget = target;
    requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
  }
}

if (progress || tocs.length) {
  let frame = 0;
  const updateReadingState = () => {
    frame = 0;
    if (progress) {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = `${scrollable > 0 ? Math.min(100, window.scrollY / scrollable * 100) : 0}%`;
    }
    updateToc();
  };
  const scheduleUpdate = () => { if (!frame) frame = requestAnimationFrame(updateReadingState); };
  updateReadingState();
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  // Opening or closing a section and switching languages change which headings are visible.
  document.addEventListener('toggle', scheduleUpdate, true);
  document.querySelector('.language-toggle')?.addEventListener('click', scheduleUpdate);
}

if (!document.querySelector('.site-footer')) {
  document.body.insertAdjacentHTML('beforeend', `
    <footer class="site-footer">
      <div class="wrap footer-inner"><span data-copy-ko="© 2026 김종명" data-copy-en="© 2026 Jongmyung Kim">© 2026 Jongmyung Kim</span></div>
    </footer>`);
}

// 상세 페이지 본문 이미지를 클릭하면 화면 위에 크게 띄운다. 링크 안의 이미지는 제외한다.
if (isProjectDetail) {
  const zoomables = [...document.querySelectorAll('.case-section img, .demo-section img')].filter(img => !img.closest('a'));
  if (zoomables.length) {
    const box = document.createElement('dialog');
    box.className = 'image-lightbox';
    box.innerHTML = '<button type="button" class="image-lightbox-close" aria-label="Close">×</button><div class="image-lightbox-frame"><img alt=""></div>';
    document.body.append(box);
    const frame = box.querySelector('.image-lightbox-frame');
    const big = box.querySelector('img');

    const setZoom = (on, event) => {
      if (!on) {
        box.classList.remove('is-zoomed');
        big.style.width = '';
        box.scrollTo(0, 0);
        return;
      }
      const before = big.getBoundingClientRect();
      const x = event ? event.clientX : before.left + before.width / 2;
      const y = event ? event.clientY : before.top + before.height / 2;
      const rx = (x - before.left) / before.width;
      const ry = (y - before.top) / before.height;
      box.classList.add('is-zoomed');
      big.style.width = `${Math.max(big.naturalWidth, before.width * 1.6)}px`;
      const after = big.getBoundingClientRect();
      box.scrollLeft += after.left + rx * after.width - x;
      box.scrollTop += after.top + ry * after.height - y;
    };

    const open = img => {
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      setZoom(false);
      box.showModal();
    };

    zoomables.forEach(img => {
      img.classList.add('zoomable');
      img.tabIndex = 0;
      img.addEventListener('click', () => open(img));
      img.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(img); }
      });
    });
    big.addEventListener('click', event => setZoom(!box.classList.contains('is-zoomed'), event));
    box.addEventListener('click', event => { if (event.target === box || event.target === frame) box.close(); });
    box.querySelector('.image-lightbox-close').addEventListener('click', () => box.close());
    box.addEventListener('close', () => setZoom(false));
  }
}
