const githubIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.87c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.64-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.58 9.58 0 0 1 12 6.82a9.6 9.6 0 0 1 2.5.34c1.9-1.29 2.74-1.02 2.74-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.86V21c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>';

export const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

export const renderDisclosureAction = language => `<span class="case-disclosure-action" aria-hidden="true"><span class="when-closed">${language === 'ko' ? '상세 보기' : 'Show details'}</span><span class="when-open">${language === 'ko' ? '접기' : 'Hide details'}</span></span>`;

const renderSections = (sections, language, collapsible = false) => sections.map(section => collapsible ? `
        <details class="case-section case-disclosure" id="${escapeHtml(`${language}-${section.id}`)}">
          <summary class="case-heading"><h2>${escapeHtml(section.title)}</h2>${renderDisclosureAction(language)}</summary>
          <div class="case-disclosure-body">${section.body}</div>
        </details>` : `
        <section class="case-section" id="${escapeHtml(`${language}-${section.id}`)}">
          <div class="case-heading"><h2>${escapeHtml(section.title)}</h2></div>
          ${section.body}
        </section>`).join('\n');

const hasHero = project => project.demo?.type === 'video' && project.demo.hero === true;

const renderDemo = (demo, language, { hero = false, letterbox = false } = {}) => {
  if (!demo?.src) return '';

  const type = demo.type || 'image';
  const sequence = Array.isArray(demo.sequence) ? demo.sequence : [];
  const sequenceAttribute = sequence.length > 1
    ? ` data-media-sequence="${escapeHtml(JSON.stringify(sequence))}"`
    : '';
  let media;

  if (type === 'video') {
    const poster = demo.poster ? ` poster="${escapeHtml(demo.poster)}"` : '';
    const label = demo.alt ? ` aria-label="${escapeHtml(demo.alt)}"` : '';
    const playback = demo.autoplay ? ' autoplay muted loop playsinline' : '';
    const portrait = demo.portraitSrc
      ? `<source media="(max-aspect-ratio: 1/1)" src="${escapeHtml(demo.portraitSrc)}" data-poster="${escapeHtml(demo.portraitPoster || demo.poster || '')}">`
      : '';
    media = `<video${demo.autoplay ? '' : ' controls'} preload="metadata"${playback}${poster}${label}>${portrait}<source src="${escapeHtml(demo.src)}">${language === 'ko' ? '이 브라우저는 동영상 재생을 지원하지 않습니다.' : 'Your browser does not support video playback.'}</video>`;
  } else if (type === 'youtube') {
    media = `<div class="video-embed"><iframe src="${escapeHtml(demo.src)}" title="${escapeHtml(demo.title || demo.alt || (language === 'ko' ? '프로젝트 시연 영상' : 'Project demonstration video'))}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
  } else {
    media = `<img src="${escapeHtml(demo.src)}" alt="${escapeHtml(demo.alt || '')}"${sequenceAttribute}>`;
    if (demo.href) {
      const isYouTube = /^https:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\//i.test(demo.href);
      const label = language === 'ko' ? 'YouTube에서 보기' : 'Watch on YouTube';
      const overlay = isYouTube ? `<span class="demo-play" aria-hidden="true"><svg viewBox="0 0 68 48"><rect width="68" height="48" rx="12" fill="#ff0000"/><path d="M27 14v20l18-10Z" fill="#fff"/></svg></span>` : '';
      const attributes = isYouTube ? ` class="demo-video-link" aria-label="${label} (${language === 'ko' ? '새 탭에서 열기' : 'opens in a new tab'})"` : '';
      media = `<a href="${escapeHtml(demo.href)}" target="_blank" rel="noopener noreferrer"${attributes}>${media}${overlay}</a>`;
    }
  }

  if (hero && demo.autoplay) {
    media += `<a class="hero-scroll" href="#title-${language}" lang="en">Scroll to explore</a>`;
  }
  const locale = hero ? ` data-language-content="${language}"${language === 'en' ? ' hidden' : ''}` : '';
  return `<section${locale} class="demo-section ${hero ? 'demo-hero' : 'demo-inline'}${letterbox ? ' demo-letterbox' : ''}" id="demo-${language}"><figure class="feature-media">${media}</figure></section>`;
};

const renderOverview = overview => overview.split(/\n\s*\n/).map(paragraph => {
  const text = escapeHtml(paragraph).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return `<p class="lead">${text}</p>`;
}).join('\n');

const renderOverviewNote = note => {
  if (!note?.title || !Array.isArray(note.paragraphs) || !note.paragraphs.length) return '';
  return `<div class="overview-note"><h3>${escapeHtml(note.title)}</h3>${note.paragraphs.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('')}</div>`;
};

const renderToc = (project, language) => {
  const items = [];
  if (project.overview) items.push(`<li><a href="#overview-${language}">${language === 'ko' ? '개요' : 'Overview'}</a></li>`);
  for (const section of project.sections) {
    const children = section.subsections?.length
      ? `<ol>${section.subsections.map(subsection => `<li><a href="#${escapeHtml(subsection.id)}">${escapeHtml(subsection.title)}</a></li>`).join('')}</ol>`
      : '';
    items.push(`<li><a href="#${escapeHtml(`${language}-${section.id}`)}">${escapeHtml(section.title)}</a>${children}</li>`);
  }
  if (items.length < 2) return '';
  items.unshift(`<li><a href="#title-${language}">${language === 'ko' ? '제목' : 'Title'}</a></li>`);
  const label = language === 'ko' ? '목차' : 'Contents';
  return `<button class="toc-toggle" type="button" aria-controls="toc-${language}" aria-expanded="false">${label}</button>
      <nav id="toc-${language}" class="case-toc" aria-label="${label}"><ol>${items.join('')}</ol></nav>`;
};

const renderLocalizedProject = (project, sharedProject, language) => {
  const teamLabel = language === 'ko' ? '팀' : 'Team';
  const periodLabel = language === 'ko' ? '기간' : 'Period';
  const roleLabel = language === 'ko' ? '담당' : 'Role';
  const contextLabel = language === 'ko' ? '과정' : 'Program';
  const repositoryLabel = language === 'ko' ? `${sharedProject.shortName} GitHub 저장소 열기` : `Open the ${sharedProject.shortName} GitHub repository`;
  const modelLabel = language === 'ko' ? 'Hugging Face에서 모델 열기' : 'Open model on Hugging Face';
  const repository = sharedProject.repository ? `<a class="project-repository" href="${escapeHtml(sharedProject.repository)}" target="_blank" rel="noreferrer" aria-label="${escapeHtml(repositoryLabel)}">${githubIcon}</a>` : '';
  const model = sharedProject.huggingFaceModel;
  const resources = model ? `
          <div class="project-resources">
            ${repository}
            <a class="project-repository" href="https://huggingface.co/${escapeHtml(model)}" target="_blank" rel="noopener noreferrer" aria-label="${modelLabel}" title="${modelLabel}"><img src="../assets/images/huggingface.svg" alt="" width="22" height="21"></a>
          </div>` : repository ? `
          ${repository}` : '';
  const demo = project.demo ?? sharedProject.demo;
  return `<div class="project-language" data-language-content="${language}"${language === 'en' ? ' hidden' : ''}>
    <div class="wrap project-body">
      ${renderToc(project, language)}
      <div class="project-main">
        <header class="project-header" id="title-${language}">
          <h1>${escapeHtml(project.title)}</h1>
          <div class="meta">${project.context ? `<span><strong>${contextLabel}:</strong> ${escapeHtml(project.context)}</span>` : ''}${project.team ? `<span><strong>${teamLabel}:</strong> ${escapeHtml(project.team)}</span>` : ''}${project.period ? `<span><strong>${periodLabel}:</strong> ${escapeHtml(project.period)}</span>` : ''}${project.role ? `<span><strong>${roleLabel}:</strong> ${escapeHtml(project.role)}</span>` : ''}</div>
          ${sharedProject.skills.length ? `<p class="project-skills">${sharedProject.skills.map(escapeHtml).join(' · ')}</p>` : ''}${resources}${project.links?.length ? `
          <p class="project-links">${project.links.map(link => `<a href="${escapeHtml(link.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}</a>`).join(' · ')}</p>` : ''}
        </header>
${hasHero(sharedProject) ? '' : `        ${renderDemo(demo, language, sharedProject.demo)}`}
        ${project.overview ? `<section class="project-overview" id="overview-${language}">
          <div class="case-heading"><h2>${language === 'ko' ? '개요' : 'Overview'}</h2></div>
          ${renderOverview(project.overview)}${renderOverviewNote(project.overviewNote)}
        </section>` : ''}

        <div class="case-layout">
          <article class="case-study">${renderSections(project.sections, language, sharedProject.collapsibleSections)}
          </article>
        </div>
      </div>
    </div>
  </div>`;
};

export const renderProjectDetail = (project, translations, sourceFile = `${project.slug}.md`) => `<!doctype html>
<!-- Generated from project-data/${sourceFile} by templates/project-detail.mjs. -->
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(project.description)}">
  <title>${escapeHtml(project.shortName)} — Jongmyung Kim</title>
  <link rel="icon" type="image/png" href="../favicon.png?v=4">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../styles.css?v=20261227-2">
</head>
<body data-page="project-detail" data-title-ko="${escapeHtml(translations.ko.title)} — Jongmyung Kim" data-title-en="${escapeHtml(translations.en.title)} — Jongmyung Kim" data-description-ko="${escapeHtml(translations.ko.description)}" data-description-en="${escapeHtml(translations.en.description)}">
  <div class="reading-progress" aria-hidden="true"></div>
  ${hasHero(project) ? ['ko', 'en'].map(language => {
    const demo = translations[language].demo ?? project.demo;
    return `${renderDemo(demo, language, project.demo)}\n  `;
  }).join('') : ''}<header class="site-header${hasHero(project) ? ' is-hidden' : ''}"><div class="wrap header-inner"><a class="name" href="../index.html">Jongmyung Kim</a><button class="menu-toggle" type="button" aria-label="메뉴 열기" aria-expanded="false"><span></span></button><nav class="nav" aria-label="주요 메뉴"><a href="../index.html#profile" data-copy-ko="소개" data-copy-en="About">About</a><a href="../index.html#key-projects">Projects</a><a href="../index.html#about">Background</a></nav></div></header>

  <main class="case-page">
    ${renderLocalizedProject(translations.ko, project, 'ko')}
    ${renderLocalizedProject(translations.en, project, 'en')}
  </main>
  <script src="../script.js?v=20261227-2"></script>
</body>
</html>
`;
