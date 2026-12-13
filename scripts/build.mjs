import { brandIcons } from './brand-icons.mjs';
import { readFile, writeFile, mkdir, readdir, rm, stat } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = async (name) => JSON.parse(await readFile(new URL(`data/${name}.json`, root), 'utf8'));
const readList = async (name) => (await read(name)).items ?? [];
const [site, researchData, members, alumni, publications, notice, gallery, facilities, funding, partners, slideSettings] =
  await Promise.all([
    read('site'),
    read('research'),
    ...['members', 'alumni', 'publications', 'notice', 'gallery', 'facilities',
      'funding', 'partners', 'slides'].map(readList)
  ]);
const { items: research = [], focus = [] } = researchData;
members.push(...alumni.map((person) => ({ ...person, category: 'alumni' })));
const posts = [
  ...notice.map((post) => ({ ...post, category: 'notice' })),
  ...gallery.map((post) => ({ ...post, category: 'gallery' }))
];

const menu = ['Home', 'About', 'Research', 'Members', 'Publications', 'Facilities', 'News', 'Contact'];
const groups = { professor: 'Professor', graduate: 'Graduate Students', undergraduate: 'Undergraduate Researchers', alumni: 'Alumni' };
const board = { notice: 'Notice & News', gallery: 'Photo Gallery' };

const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
);
const referencedImages = new Set();
function asset(file) {
  const relative = (file ?? '').replace(/^\/assets\/images\//, '');
  const segments = relative.split('/');
  if (segments.some((segment) => !segment || segment.startsWith('.') || segment.includes('\\'))) {
    throw new Error(`이미지 경로 오류: ${file}`);
  }
  const url = `/assets/images/${segments.map(encodeURIComponent).join('/')}`;
  referencedImages.add(url);
  return url;
}
const photo = (file, alt, className = '', eager = false) => file
  ? `<img class="${className}" src="${asset(file)}" alt="${escape(alt)}" decoding="async" ${eager ? '' : 'loading="lazy"'}>`
  : `<div class="media-placeholder ${className}" aria-hidden="true">이미지 준비 중</div>`;
const path = (name) => name === 'Home' ? '/' : `/${name.toLowerCase()}/`;
const link = (href, label, type = 'text-link') => `<a class="${type}" href="${escape(href)}">${escape(label)}</a>`;
const validExternal = (value) => {
  const url = new URL(value);
  if (url.protocol !== 'https:') throw new Error(`HTTPS URL 필요: ${value}`);
  return url.href;
};
const dateLabel = (date) => date ? `<time datetime="${escape(date)}">${escape(date)}</time>` : '<span>작성일 미확인</span>';
const recent = (a, b) => (b.date ?? '').localeCompare(a.date ?? '');
// Pages CMS adds new entries to the end of each list. Stable sort preserves latest-first ties.
const sortedPosts = [...posts].reverse().sort(recent);
const papers = [...publications].sort((a, b) => b.year - a.year || recent(a, b));
const featured = papers.filter((paper) => paper.featured);
const years = [...new Set(papers.map((paper) => paper.year))];
const yearOptions = (years) => ['', ...years].map((year) =>
  `<label class="year-option"><input type="radio" name="year" value="${year}"${year === '' ? ' checked' : ''}><span>${year || 'All'}</span></label>`
).join('');
const postPath = (post) => `/posts/${post.slug}/`;
const description = '국립공주대학교 NEXUS LAB.은 수소에너지, 전기화학, 에너지 소재 및 시스템을 연구합니다.';

for (const [label, entries, key, allowed] of [
  ['구성원', members, 'category', groups],
  ['게시글', posts, 'category', board]
]) {
  for (const entry of entries) if (!Object.hasOwn(allowed, entry[key])) throw new Error(`${label} 분류 오류: ${entry[key]}`);
}
const researchIds = new Set();
for (const item of research) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id) || researchIds.has(item.id)) {
    throw new Error(`연구 분야 주소 ID 오류: ${item.id}`);
  }
  researchIds.add(item.id);
}
for (const paper of publications) {
  if (!Number.isInteger(paper.year) || paper.year < 1900 || paper.year > 9999) {
    throw new Error(`논문 출판 연도 오류: ${paper.title}`);
  }
}
const slugs = new Set();
for (const post of posts) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug) || slugs.has(post.slug)) throw new Error(`게시글 slug 오류: ${post.slug}`);
  slugs.add(post.slug);
}

const logo = await brandIcons(root, asset(site.labLogo || "nexus-symbol.svg"));
const brand = (src) => `<a class="brand" href="/" aria-label="${escape(site.university)} ${escape(site.name)} 홈">
  <img src="${src}" width="42" height="42" alt="">
  <span class="brand-rule"></span>
  <span>${site.name === 'NEXUS LAB.' ? '<strong>NE<b>X</b>US LAB.</strong>' : `<strong>${escape(site.name)}</strong>`}<small>KONGJU NATIONAL UNIVERSITY</small></span>
</a>`;

function header(active) {
  return `<a class="skip" href="#main">본문 바로가기</a>
  <header class="site-header"><div class="container header-inner">${brand(logo.source)}
    <button type="button" class="menu-toggle" aria-controls="navigation" aria-expanded="false" hidden>메뉴 <span aria-hidden="true">☰</span></button>
    <nav id="navigation" aria-label="주 메뉴">${menu.map((name) => `<a href="${path(name)}"${name === active ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</nav>
  </div></header>`;
}

const footer = `<footer class="site-footer"><div class="container footer-main">
  <div>${brand(logo.footer)}<p>${escape(site.fullName)}</p></div>
  <div><strong>국립공주대학교 천안캠퍼스</strong><p>${escape(site.contact.address)}</p>${link('/contact/', '연락처 및 오시는 길')}</div>
</div><div class="container footer-bottom">© ${escape(site.name)} · Kongju National University</div></footer>`;

function shell(title, desc, content, { active = title, url = path(title), image = 'hero.jpg', noindex = false } = {}) {
  const pageTitle = title === 'Home' ? `${site.name} | ${site.university}` : `${title} | ${site.name}`;
  const canonical = site.siteUrl + url;
  return `<!doctype html><!-- generated by scripts/build.mjs -->
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(pageTitle)}</title>
<meta name="description" content="${escape(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${escape(canonical)}">`}
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${escape(pageTitle)}">
<meta property="og:description" content="${escape(desc)}">
<meta property="og:url" content="${escape(canonical)}">
<meta property="og:image" content="${escape(site.siteUrl + asset(image))}">
${logo.tags}
<link rel="stylesheet" href="/assets/site.css">
<script type="module" src="/assets/site.js"></script>
</head>
<body>
${header(active)}
<main id="main" tabindex="-1">${content}</main>
${footer}
</body>
</html>
`;
}

const hero = (title, lead) => `<section class="page-hero"><div class="container">
  <p class="eyebrow"><span class="accent-line" aria-hidden="true"></span>${escape(site.name)}</p>
  <h1>${escape(title)}</h1><p class="page-lead">${escape(lead)}</p>
</div></section>`;
const heading = (title, href, label) => `<div class="section-head"><h2>${escape(title)}</h2>${href ? link(href, label) : ''}</div>`;
const empty = (message) => `<p class="empty">${escape(message)}</p>`;

function researchGrid(isHome = false) {
  return `<div class="research-grid ${isHome ? 'home-research' : ''}">${research.map((item) => {
    const text = `<div class="research-copy"><h3>${escape(item.name)}</h3><p>${escape(item.description)}</p></div>`;
    const image = photo(item.image, item.alt, 'research-image');
    return isHome
      ? `<a class="research-card" href="/research/#${escape(item.id)}">${image}${text}</a>`
      : `<article class="research-card" id="${escape(item.id)}">${text}${image}</article>`;
  }).join('')}</div>`;
}

function paperImage(paper) {
  if (paper.cover) return photo(paper.cover, `${paper.journal} 학술지 표지`, 'paper-image');
  return photo(paper.preview, `${paper.journal} 논문 첫 페이지`, 'paper-image');
}

function paperCard(paper, { showCaption = true } = {}) {
  const external = paper.url || (paper.doi && `https://doi.org/${paper.doi}`);
  return `<article class="paper" data-paper data-year="${escape(paper.year)}">
    ${paper.cover || paper.preview ? `<figure>${paperImage(paper)}${showCaption ? `<figcaption>${paper.cover ? '학술지 표지' : '논문 첫 페이지'}</figcaption>` : ''}</figure>` : ''}
    <div><p class="meta">${escape(paper.journal)} · ${escape(paper.year)}</p>
    <h3 data-title>${escape(paper.title)}</h3>
    <p data-authors>${escape(paper.authors.join(', '))}</p>
    ${paper.doi ? `<p class="doi">DOI ${link(validExternal(`https://doi.org/${paper.doi}`), paper.doi)}</p>` : ''}
    <div class="button-group">${external ? link(validExternal(external), '논문 원문 보기', 'button outline') : ''}
    ${paper.coverUrl ? link(validExternal(paper.coverUrl), '학술지 표지 보기', 'button outline') : ''}</div></div>
  </article>`;
}

function journalArticle(paper) {
  const external = paper.url || (paper.doi && `https://doi.org/${paper.doi}`);
  const authors = paper.authors.map((author) => {
    const name = escape(author);
    return author.trim().toLowerCase() === 'sang-hoon you' ? `<strong>${name}</strong>` : name;
  }).join(', ');
  const articleLink = (url, label) => `<a class="text-link journal-link" href="${escape(validExternal(url))}">${label} <span aria-hidden="true">↗</span></a>`;
  const links = [
    external ? articleLink(external, 'View Publication') : '',
    paper.coverUrl ? articleLink(paper.coverUrl, '학술지 표지 보기') : ''
  ].filter(Boolean);
  const hasImage = paper.cover || paper.preview;
  return `<article class="journal-row${hasImage ? ' journal-with-image' : ''}" data-paper data-year="${escape(paper.year)}">
    <div class="journal-info">
      <p class="journal-meta"><span>${escape(paper.journal)}</span><span class="journal-year">${escape(paper.year)}</span></p>
      <h3 data-title>${escape(paper.title)}</h3>
      <p class="journal-authors" data-authors>${authors}</p>
${paper.doi ? `<p class="journal-doi">DOI ${link(validExternal(`https://doi.org/${paper.doi}`), paper.doi)}</p>` : ''}
${links.length ? `<div class="journal-links">${links.join('')}</div>` : ''}
    </div>
${hasImage ? `<figure class="journal-figure">${paperImage(paper)}</figure>` : ''}
  </article>`;
}

function newsRow(post) {
  const cover = post.cover?.image;
  return `<article class="news-row" data-news-year="${escape(post.date?.slice(0, 4))}">
    <a class="news-story${cover ? ' with-photo' : ''}" href="${postPath(post)}">
      ${cover ? photo(cover, post.cover.alt, 'news-thumb') : ''}
      <div><div class="news-date">${dateLabel(post.date)}</div><h3>${escape(post.title)}</h3>
      ${post.summary ? `<p>${escape(post.summary)}</p>` : ''}
      <span class="news-more">Read more <span aria-hidden="true">→</span></span></div>
    </a></article>`;
}

function latestUpdate(category) {
  const post = sortedPosts.find((item) => item.category === category);
  const title = board[category];
  const arrow = '<span aria-hidden="true">→</span>';
  const emptyLabel = category === 'notice' ? '등록된 공지사항이 없습니다.' : '등록된 갤러리 게시글이 없습니다.';
  const body = post ? `<a class="update-story" href="${postPath(post)}">
    ${post.cover?.image ? photo(post.cover.image, post.cover.alt, 'update-image') : ''}
    <span class="update-date">${dateLabel(post.date)}</span>
    <h4>${escape(post.title)}</h4>
    ${post.summary ? `<p>${escape(post.summary)}</p>` : ''}
    <span class="update-more">Read more ${arrow}</span></a>` :
    `<p class="update-empty"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>${emptyLabel}</p>`;
  return `<section><header><h3>${title}</h3><a href="/news/#${category}" aria-label="${title} 전체 보기">View all ${arrow}</a></header>${body}</section>`;
}

const lineBreaks = (value) => escape(value).replace(/\r?\n/g, '<br>');
function slideLink(slide) {
  if (!slide.buttonLabel || !slide.buttonUrl) return '';
  const href = /^\/(?![\/\\])/.test(slide.buttonUrl) && !slide.buttonUrl.includes('\\')
    ? slide.buttonUrl : validExternal(slide.buttonUrl);
  return link(href, slide.buttonLabel, 'button primary');
}
function slideMarkup(slide, index) {
  const headingTag = index === 0 ? 'h1' : 'h2';
  const eyebrow = slide.eyebrow && slide.eyebrow.toLowerCase() !== slide.label.toLowerCase()
    ? `<p class="eyebrow">${escape(slide.eyebrow)}</p>` : '';
  const title = slide.kind === 'custom' ? slide.title : slide.label;
  const subtitle = slide.kind === 'intro' ? '차세대 에너지 시스템 연구실' : slide.title;
  const heading = `<header class="slide-heading">${eyebrow}
    <${headingTag}>${escape(title)}</${headingTag}>
    ${slide.kind !== 'custom' ? `<p class="slide-subtitle" lang="ko">${escape(subtitle)}</p>` : ''}
  </header>`;
  if (index === 0 && slide.kind === 'intro') {
    const tagline = `${escape(slide.title)}${slide.subtitle || slide.accent ? '<br>' : ''}${escape(slide.subtitle)}${slide.accent ? `<em>${escape(slide.accent)}</em>` : ''}`;
    return `<div class="intro-layout${slide.image ? ' intro-with-image' : ''}">
      <div class="intro-copy">
        ${heading}
        ${tagline ? `<p class="slide-tagline">${tagline}</p>` : ''}
        ${slide.body ? `<p class="hero-description">${lineBreaks(slide.body)}</p>` : ''}
        ${slideLink(slide)}
      </div>
      ${slide.image ? photo(slide.image, slide.alt, 'intro-image', true) : ''}
    </div>`;
  }

  let content;
  switch (slide.kind) {
    case 'intro':
    case 'custom': {
      const lead = slide.kind === 'intro' ? `${escape(slide.title)} ` : '';
      const tagline = `${lead}${escape(slide.subtitle)}${slide.accent ? `<em>${escape(slide.accent)}</em>` : ''}`;
      content = `<div class="slide-content${slide.image ? ' slide-split' : ''}"><div class="slide-copy">
        ${tagline ? `<p class="slide-tagline">${tagline}</p>` : ''}
        ${slide.body ? `<p class="hero-description">${lineBreaks(slide.body)}</p>` : ''}
        ${slideLink(slide)}
      </div>${slide.image ? photo(slide.image, slide.alt, 'hero-art', index === 0) : ''}</div>`;
      break;
    }
    case 'funding':
      content = `<div class="slide-content"><div class="funding-grid${funding.length > 3 ? ' slide-item-overflow' : ''}">${funding.map((item) => `<div><strong>${escape(item.amount)}</strong><p>${escape(item.label)}</p></div>`).join('')}</div></div>`;
      break;
    case 'partners':
      content = `<div class="slide-content"><div class="partner-grid${partners.length > 4 ? ' slide-item-overflow' : ''}">${partners.map((partner) => `<div>${partner.logo ? photo(partner.logo, partner.name, 'partner-logo') : escape(partner.name)}</div>`).join('')}</div></div>`;
      break;
    case 'publications': {
      const paper = featured[0];
      const hasImage = paper?.cover || paper?.preview;
      return `<div class="featured-layout${hasImage ? ' featured-with-image' : ''}">
        <div class="featured-copy">${heading}
          ${paper ? `<p class="hero-description">${escape(paper.journal)} · ${escape(paper.year)}</p>
          <p class="featured-title">${escape(paper.title)}</p>` : ''}
          ${slideLink(slide)}
        </div>
        ${hasImage ? `<figure>${paperImage(paper)}</figure>` : ''}
      </div>`;
    }
    default:
      throw new Error(`슬라이드 유형 오류: ${slide.kind}`);
  }
  return `${heading}${content}`;
}
const slides = slideSettings.map((slide, index) => ({ label: slide.label, markup: slideMarkup(slide, index) }));
const homeHero = slides.length ? `<section class="home-hero" aria-label="연구실 주요 소식" aria-roledescription="슬라이드 모음" data-carousel>
  <div class="container carousel-inner">
    <div class="slide-stage" id="slides" aria-live="off">${slides.map((slide, index) =>
      `<div class="slide" role="group" aria-roledescription="슬라이드" aria-label="${escape(slide.label)} (${index + 1}/${slides.length})" ${index ? 'hidden' : ''}>${slide.markup}</div>`
    ).join('')}</div>
    <div class="slide-controls" hidden>
      <div class="slide-pager${slides.length > 4 ? ' slide-pager-overflow' : ''}" aria-label="슬라이드 선택">${slides.map((slide, index) =>
        `<button type="button" data-slide="${index}" aria-controls="slides" aria-current="${index === 0}" aria-label="${escape(slide.label)}"><span aria-hidden="true">${escape(slide.label)}</span></button>`
      ).join('')}</div>
      <div class="slide-arrows">
        <button type="button" data-step="-1" aria-label="이전 슬라이드">‹</button>
        <button type="button" data-play aria-label="자동 전환 일시정지" aria-pressed="false">Ⅱ</button>
        <button type="button" data-step="1" aria-label="다음 슬라이드">›</button>
      </div>
    </div>
    <p class="sr-only" data-slide-status aria-live="polite"></p>
  </div>
</section>` : `<section class="page-hero"><div class="container"><h1>${escape(site.name)}</h1></div></section>`;
const home = `${homeHero}
<section class="container section">
  <p class="eyebrow"><span class="accent-line"></span> OUR RESEARCH</p>
  ${heading('Research Areas', '/research/', '전체 연구 분야')}
  <p class="section-lead">소재와 계면에서 시스템까지, 전기화학 에너지 변환을 연구합니다.</p>
  ${researchGrid(true)}
</section>
<section class="muted-section home-featured"><div class="container section">
  ${heading('Featured Publications', '/publications/', '전체 논문')}
  ${featured.length ? featured.slice(0, 2).map((paper) => paperCard(paper, { showCaption: false })).join('') : empty('등록된 주요 논문이 없습니다.')}
</div></section>
<section class="container section latest-updates" aria-labelledby="updates-title">
  <p class="eyebrow">INSIDE NEXUS LAB.</p><h2 id="updates-title">Latest Updates</h2>
  <div class="home-updates">${latestUpdate('notice')}${latestUpdate('gallery')}</div>
</section>`;

const about = `${hero('About', '연구실 소개 및 연구 목표')}
<div class="container section">
  <section class="about-grid" aria-labelledby="about-intro">
    <div><h2 id="about-intro">${escape(site.about.title)}</h2>
    <p class="about-name" lang="en">${escape(site.fullName)}</p>
    <p>${lineBreaks(site.about.body)}</p>
    <p class="button-group">${link('/research/', '연구 분야', 'button primary')}${link('/members/', '구성원', 'button outline')}</p></div>
    ${photo(site.about.image, site.about.alt, 'about-image')}
  </section>
  ${research.length ? `<section class="subsection about-goals">${heading('연구 목표')}
    <p class="section-lead">소재와 계면의 기초 특성이 에너지 장치와 시스템의 성능에 미치는 영향을 살핍니다.</p>
    <ul class="goal-grid">${research.map((item) => `<li>${link(`/research/#${item.id}`, item.name)}<p>${escape(item.description)}</p></li>`).join('')}</ul>
  </section>` : ''}
</div>`;

const researchPage = `${hero('Research', '소재와 계면에서 에너지 시스템까지')}
<section class="container section research-section">${heading('Research Areas')}${researchGrid()}</section>
<div class="muted-section"><section class="container section">${heading('Scientific Focus')}
  <div class="focus-grid">${focus.map(({ title, detail }) => `<article><h3>${escape(title)}</h3><p>${escape(detail)}</p></article>`).join('')}</div>
</section></div>`;

const profileText = (value) => typeof value === 'string' ? value.trim() : '';

function profileDetails(person) {
  const email = profileText(person.email);
  const phone = profileText(person.phone);
  const dial = phone.replace(/[\s()-]/g, '');
  const items = [
    ['E-mail', /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? link(`mailto:${email}`, email) : ''],
    ['Tel', /^\+?[0-9]+$/.test(dial) ? link(`tel:${dial}`, phone) : escape(phone)],
    ['Office', escape(profileText(person.office))]
  ].filter(([, value]) => value);
  return items.length
    ? `<dl class="profile-contacts">${items.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`
    : '';
}

function profileSections(person) {
  const research = profileText(person.research);
  const career = profileText(person.career);
  const lists = [
    ['Education', person.education],
    ['Professional Experience', person.experience],
    ['Selected Research Achievements', person.researchHighlights]
  ];
  const sections = [
    research ? ['Research Interests', `<p>${lineBreaks(research)}</p>`] : null,
    ...lists.map(([label, entries]) => {
      const items = (entries ?? []).map(profileText).filter(Boolean);
      return items.length ? [label, `<ul>${items.map((item) => `<li>${escape(item)}</li>`).join('')}</ul>`] : null;
    }),
    career ? ['졸업 후 진로', `<p>${lineBreaks(career)}</p>`] : null
  ].filter(Boolean);
  return sections.map(([label, body]) => `<section class="profile-section"><h4>${label}</h4>${body}</section>`).join('');
}

function profileAffiliation(person) {
  return [person.affiliation, person.department, person.position, person.period]
    .map(profileText).filter(Boolean).map((value) => `<p>${escape(value)}</p>`).join('');
}

const memberCard = (person) => {
  const isStudent = person.category === 'graduate' || person.category === 'undergraduate';
  const meta = isStudent
    ? [person.affiliation, person.department, person.position, person.period].map(profileText).filter(Boolean).join(', ')
    : '';
  return `<article class="member-card">
  ${photo(person.image, `${person.name} 사진`, 'portrait')}
  <div class="member-info">
    <h3>${escape(person.name)}</h3>
${isStudent ? (meta ? `<p class="student-meta">${escape(meta)}</p>` : '') : profileAffiliation(person)}
${profileDetails(person)}
${profileSections(person)}
  </div>
</article>`;
};
const professorProfile = (person) => {
  const affiliation = profileAffiliation(person);
  return `<article class="professor-profile">
  ${photo(person.image, `${person.name} 사진`, 'professor-portrait')}
  <div class="professor-info">
    <p class="eyebrow" lang="en">PRINCIPAL INVESTIGATOR</p>
    <h3>${escape(person.name)}</h3>
${affiliation ? `<div class="professor-affiliation">${affiliation}</div>` : ''}
${profileDetails(person)}
${profileSections(person)}
  </div>
</article>`;
};
const groupLabels = { professor: '교수', graduate: '대학원생', undergraduate: '학부연구생', alumni: '졸업생' };
const membersPage = `${hero('Members', 'NEXUS LAB. 구성원')}
<div class="container section members-content">
  ${Object.entries(groups).map(([id, name]) => {
    const people = members.filter((person) => person.category === id);
    return `<section class="subsection member-group" id="${id}"><div class="section-head"><h2>${escape(name)}</h2><p class="group-label">${groupLabels[id]}</p></div>${people.length ? `<div class="members-grid">${people.map(id === 'professor' ? professorProfile : memberCard).join('')}</div>` : empty('등록된 구성원 정보가 없습니다.')}</section>`;
  }).join('')}
</div>`;

const publicationsPage = `${hero('Publications', '연도별 학술 논문 및 DOI')}
<section class="container section publication-section">${heading('Journal Articles')}
  <form class="filters" data-publication-filter hidden role="search" aria-label="논문 검색">
    <fieldset class="year-filter"><legend class="sr-only">출판연도</legend><div>${yearOptions(years)}</div></fieldset>
    <div class="journal-query">
      <label><span class="sr-only">제목 및 저자 검색</span><input type="search" name="query" placeholder="논문 제목 또는 저자 이름"></label>
      <button type="reset" class="journal-reset">초기화</button>
    </div>
  </form>
  <p class="filter-status" data-results role="status"></p>
  ${papers.map(journalArticle).join('')}
  <p class="empty" data-no-results ${papers.length ? 'hidden' : ''}>${papers.length ? '검색 조건에 맞는 논문이 없습니다.' : '등록된 논문이 없습니다.'}</p>
</section>`;

const facilitiesPage = `${hero('Facilities', '연구 장비 및 실험 시설')}
<section class="container section facilities-section">${heading('Research Equipment')}
  ${facilities.length ? `<div class="post-grid equipment-grid">${facilities.map((item) => `<article class="post-card equipment-card">
    ${photo(item.image, item.alt || item.name, 'post-image')}
    <div class="post-copy"><h3>${escape(item.name)}</h3><p>${escape(item.description)}</p></div>
  </article>`).join('')}</div>` : `${empty('공개된 장비 정보가 아직 없습니다.')}`}
</section>`;

const newsYears = [...new Set(["2027", ...sortedPosts.filter(post => post.date).map(post => post.date.slice(0, 4))])].sort().reverse();
const newsPage = `${hero('News', '연구실 공지 및 활동 사진')}
<section class="container section lab-news" id="notice" aria-labelledby="news-heading">
  <header id="gallery"><h2 id="news-heading">Lab News &amp; Activities</h2>
    <fieldset class="year-filter" data-news-filter hidden><legend class="sr-only">게시글 작성 연도</legend><div>${yearOptions(newsYears)}</div></fieldset></header>
  ${sortedPosts.map(newsRow).join('')}
  <p class="empty" data-news-empty role="status"${sortedPosts.length ? ' hidden' : ''}>등록된 게시글이 없습니다.</p>
</section>`;

const mapQuery = encodeURIComponent(site.contact.mapQuery);
const contact = `${hero('Contact', '국립공주대학교 NEXUS LAB. 연락처 및 오시는 길')}
<div class="container section contact-grid"><section class="contact-details">
  <h2>연구실 위치</h2><address>${escape(site.contact.room)}<br>${escape(site.contact.address)}</address>
  <h3>Contact Information</h3><p>${escape(site.contact.name)}</p>
  <dl><dt>E-mail</dt><dd>${link(`mailto:${site.contact.email}`, site.contact.email)}</dd>
  <dt>Tel.</dt><dd>${link(`tel:${site.contact.phone.replaceAll('-', '')}`, site.contact.phone)}</dd></dl>
  <a class="text-link map-link" href="https://www.google.com/maps/search/?api=1&amp;query=${mapQuery}"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/></svg>View on Google Maps <span aria-hidden="true">↗</span></a>
</section><div class="contact-map"><iframe class="map" title="국립공주대학교 천안캠퍼스 지도" src="https://maps.google.com/maps?q=${mapQuery}&amp;output=embed" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div></div>`;

const pages = {
  Home: [description, home],
  About: ['국립공주대학교 NEXUS LAB. 연구실 소개와 연구 방향', about],
  Research: ['수소에너지, 에너지 소재, 전기화학 전극, 에너지 시스템 설계 연구', researchPage],
  Members: ['교수와 대학원생, 학부연구생 및 졸업생', membersPage],
  Publications: ['NEXUS LAB. 논문 목록, 저자, 출판연도와 DOI', publicationsPage],
  Facilities: ['NEXUS LAB. 연구 장비 및 실험 시설', facilitiesPage],
  News: ['연구실 공지사항과 사진 갤러리', newsPage],
  Contact: ['연구실 주소, 교수 연락처 및 천안캠퍼스 지도', contact]
};

async function save(relative, content) {
  const file = new URL(relative, root);
  await mkdir(new URL('.', file), { recursive: true });
  await writeFile(file, content);
}
const documents = Object.entries(pages).map(([page, [desc, content]]) =>
  [`.${path(page)}index.html`, shell(page, desc, content)]
);
for (const post of sortedPosts) {
  const content = `<article class="container section article">
    ${link(`/news/#${post.category}`, `${board[post.category]} 목록`)}
    <header class="article-header"><p class="meta">${escape(board[post.category])} · ${dateLabel(post.date)}</p>
    <h1>${escape(post.title)}</h1><p>${escape(post.summary)}</p></header>
    ${(post.body ?? []).map((paragraph) => `<p>${escape(paragraph)}</p>`).join('')}
    ${post.images?.length ? `<div class="article-gallery">${post.images.map((image) =>
      `<figure><a href="${asset(image.image)}">${photo(image.image, image.alt)}</a>${image.caption ? `<figcaption>${escape(image.caption)}</figcaption>` : ''}</figure>`
    ).join('')}</div>` : ''}
  </article>`;
  documents.push([`.${postPath(post)}index.html`, shell(post.title, post.summary, content, {
    active: 'News', url: postPath(post), image: post.cover?.image || undefined
  })]);
}

documents.push(['404.html', shell('페이지를 찾을 수 없습니다', '요청하신 페이지를 찾을 수 없습니다.', `
  ${hero('페이지를 찾을 수 없습니다', '주소를 확인하거나 홈에서 다시 시작해 주세요.')}
  <div class="container section">${link('/', '홈으로 이동', 'button primary')}</div>
`, { url: '/404.html', noindex: true })]);

const missingImages = await Promise.all([...referencedImages].map(async (image) => {
  try {
    if ((await stat(new URL(`.${image}`, root))).isFile()) return null;
  } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
  }
  return decodeURIComponent(image);
}));
const missing = missingImages.filter(Boolean);
if (missing.length) throw new Error(`홈페이지에서 참조 중인 이미지가 없습니다: ${missing.join(', ')}`);

for (const [relative, content] of documents) await save(relative, content);

const postsDir = new URL('posts/', root);
for (const entry of await readdir(postsDir, { withFileTypes: true }).catch((error) => {
  if (error.code === 'ENOENT') return [];
  throw error;
})) {
  if (entry.isDirectory() && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.name) && !slugs.has(entry.name)) {
    const stalePage = new URL(`${entry.name}/index.html`, postsDir);
    const html = await readFile(stalePage, 'utf8').catch((error) => {
      if (error.code === 'ENOENT') return '';
      throw error;
    });
    if (html.includes('<!-- generated by scripts/build.mjs -->')) await rm(stalePage);
  }
}

await save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[
  ...menu.map(path), ...sortedPosts.map(postPath)
].map((page) => `\n  <url><loc>${escape(site.siteUrl + page)}</loc></url>`).join('')}\n</urlset>\n`);
await save('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.siteUrl}/sitemap.xml\n`);
console.log(`정적 메뉴 ${menu.length}개, 게시글 ${sortedPosts.length}개 생성 완료`);
