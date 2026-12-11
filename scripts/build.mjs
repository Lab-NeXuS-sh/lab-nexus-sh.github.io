import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';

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
function asset(file) {
  const relative = (file ?? '').replace(/^\/assets\/images\//, '');
  const segments = relative.split('/');
  if (segments.some((segment) => !segment || segment.startsWith('.') || segment.includes('\\'))) {
    throw new Error(`이미지 경로 오류: ${file}`);
  }
  return `/assets/images/${segments.map(encodeURIComponent).join('/')}`;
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
const sortedPosts = [...posts].sort(recent);
const papers = [...publications].sort((a, b) => b.year - a.year || recent(a, b));
const featured = papers.filter((paper) => paper.featured);
const years = [...new Set(papers.map((paper) => paper.year))];
const yearFilter = years.map((year) => `<option value="${year}">${year}</option>`).join('');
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

const brand = `<a class="brand" href="/" aria-label="${escape(site.university)} ${escape(site.name)} 홈">
  <img src="${asset('mark.png')}" width="42" height="43" alt="">
  <span class="brand-rule"></span>
  <span>${site.labLogo ? photo(site.labLogo, site.name, 'lab-logo', true) : (site.name === 'NEXUS LAB.' ? '<strong>NE<b>X</b>US LAB.</strong>' : `<strong>${escape(site.name)}</strong>`)}<small>KONGJU NATIONAL UNIVERSITY</small></span>
</a>`;

function header(active) {
  return `<a class="skip" href="#main">본문 바로가기</a>
  <header class="site-header"><div class="container header-inner">${brand}
    <button type="button" class="menu-toggle" aria-controls="navigation" aria-expanded="false" hidden>메뉴 <span aria-hidden="true">☰</span></button>
    <nav id="navigation" aria-label="주 메뉴">${menu.map((name) => `<a href="${path(name)}"${name === active ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</nav>
  </div></header>`;
}

const footer = `<footer class="site-footer"><div class="container footer-main">
  <div>${brand}<p>${escape(site.fullName)}</p></div>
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
<link rel="icon" href="/assets/images/mark.png" type="image/png">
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
  <p class="eyebrow">${escape(site.name)} <span>·</span> ${escape(site.university)}</p><h1>${escape(title)}</h1><p>${escape(lead)}</p>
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

function paperCard(paper) {
  const external = paper.url || (paper.doi && `https://doi.org/${paper.doi}`);
  return `<article class="paper" data-paper data-year="${escape(paper.year)}">
    ${paper.cover || paper.preview ? `<figure>${paperImage(paper)}<figcaption>${paper.cover ? '학술지 표지' : '논문 첫 페이지'}</figcaption></figure>` : ''}
    <div><p class="meta">${escape(paper.journal)} · ${escape(paper.year)}</p>
    <h3 data-title>${escape(paper.title)}</h3>
    <p data-authors>${escape(paper.authors.join(', '))}</p>
    ${paper.doi ? `<p class="doi">DOI ${link(validExternal(`https://doi.org/${paper.doi}`), paper.doi)}</p>` : ''}
    <div class="button-group">${external ? link(validExternal(external), '논문 원문 보기', 'button outline') : ''}
    ${paper.coverUrl ? link(validExternal(paper.coverUrl), '학술지 표지 보기', 'button outline') : ''}</div></div>
  </article>`;
}

function postCard(post) {
  return `<article class="post-card"><a href="${postPath(post)}">
    ${photo(post.cover?.image, post.cover?.alt, 'post-image')}
    <div class="post-copy"><p class="meta">${dateLabel(post.date)}</p>
      <h3>${escape(post.title)}</h3><p>${escape(post.summary)}</p></div>
  </a></article>`;
}

function postList(category, limit = Infinity) {
  const items = sortedPosts.filter((post) => post.category === category).slice(0, limit);
  return items.length ? `<div class="post-grid">${items.map(postCard).join('')}</div>` :
    empty(category === 'notice' ? '등록된 공지사항이 없습니다.' : '등록된 갤러리 게시글이 없습니다.');
}

const lineBreaks = (value) => escape(value).replace(/\r?\n/g, '<br>');
function slideLink(slide) {
  if (!slide.buttonLabel || !slide.buttonUrl) return '';
  const href = /^\/(?![\/\\])/.test(slide.buttonUrl) && !slide.buttonUrl.includes('\\')
    ? slide.buttonUrl : validExternal(slide.buttonUrl);
  return link(href, slide.buttonLabel, 'button primary');
}
function slideMarkup(slide, index) {
  const eyebrow = slide.eyebrow ? `<p class="eyebrow">${escape(slide.eyebrow)}</p>` : '';
  const title = escape(slide.title);
  switch (slide.kind) {
    case 'intro':
    case 'custom': {
      const layout = slide.image ? 'slide-intro' : 'slide-content';
      const headingTag = index === 0 ? 'h1' : 'h2';
      const extra = slide.subtitle || slide.accent
        ? `<br>${escape(slide.subtitle)}${slide.accent ? `<em>${escape(slide.accent)}</em>` : ''}` : '';
      return `<div class="${layout}"><div class="slide-copy">
      ${eyebrow}
      <${headingTag}>${title}${extra}</${headingTag}>
      ${slide.body ? `<p class="hero-description">${lineBreaks(slide.body)}</p>` : ''}
      ${slideLink(slide)}
    </div>${slide.image ? photo(slide.image, slide.alt, 'hero-art', index === 0) : ''}</div>`;
    }
    case 'funding':
      return `<div class="slide-content">${eyebrow}<h2>${title}</h2>
      <div class="funding-grid${funding.length > 3 ? ' slide-item-overflow' : ''}">${funding.map((item) => `<div><strong>${escape(item.amount)}</strong><p>${escape(item.label)}</p></div>`).join('')}</div></div>`;
    case 'partners':
      return `<div class="slide-content">${eyebrow}<h2>${title}</h2>
      <div class="partner-grid${partners.length > 4 ? ' slide-item-overflow' : ''}">${partners.map((partner) => `<div>${partner.logo ? photo(partner.logo, partner.name, 'partner-logo') : escape(partner.name)}</div>`).join('')}</div></div>`;
    case 'publications': {
      const paper = featured[0];
      if (!paper) return `<div class="slide-content"><h2>${title}</h2>${slideLink(slide)}</div>`;
      return `<div class="slide-feature"><div class="slide-copy">${eyebrow}
          <h2>${title}</h2><p class="hero-description">${escape(paper.journal)} · ${escape(paper.year)}</p>
          <p class="featured-title">${escape(paper.title)}</p>${slideLink(slide)}
        </div><figure>${paperImage(paper)}<figcaption>${paper.cover ? '학술지 표지' : '논문 첫 페이지'}</figcaption></figure></div>`;
    }
    default:
      throw new Error(`슬라이드 유형 오류: ${slide.kind}`);
  }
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
<section class="muted-section"><div class="container section">
  ${heading('Featured Publications', '/publications/', '전체 논문')}
  ${featured.length ? featured.slice(0, 2).map(paperCard).join('') : empty('등록된 주요 논문이 없습니다.')}
</div></section>
<div class="container section home-updates">
  <section>${heading('Notice & News', '/news/#notice', '공지사항')}${postList('notice', 2)}</section>
  <section>${heading('Photo Gallery', '/news/#gallery', '갤러리')}${postList('gallery', 2)}</section>
</div>`;

const about = `${hero('About', site.fullName)}
<div class="container section about-grid"><section>
  <p class="eyebrow">ABOUT THE LAB</p><h2>${escape(site.about.title)}</h2>
  <p>${lineBreaks(site.about.body)}</p>
  <p class="button-group">${link('/research/', '연구 분야', 'button primary')}${link('/members/', '구성원', 'button outline')}</p>
</section>${photo(site.about.image, site.about.alt, 'about-image')}</div>`;

const researchPage = `${hero('Research', '소재와 계면에서 에너지 시스템까지')}
<section class="container section">${heading('Research Areas')}${researchGrid()}</section>
<div class="muted-section"><section class="container section">${heading('Scientific Focus')}
  <div class="focus-grid">${focus.map(({ title, detail }) => `<article><h3>${escape(title)}</h3><p>${escape(detail)}</p></article>`).join('')}</div>
</section></div>`;

const memberCard = (person) => `<article class="member-card">
  ${photo(person.image, `${person.name} 사진`, 'portrait')}
  <div><h3>${escape(person.name)}</h3>${person.affiliation ? `<p>${escape(person.affiliation)}</p>` : ''}
${person.research ? `<p>${escape(person.research)}</p>` : ''}
  ${person.email ? link(`mailto:${person.email}`, person.email) : ''}</div>
</article>`;
const membersPage = `${hero('Members', 'NEXUS LAB. 구성원')}
<div class="container section">
  <nav class="jump-links" aria-label="구성원 분류">${Object.entries(groups).map(([id, name]) => link(`#${id}`, name)).join('')}</nav>
  ${Object.entries(groups).map(([id, name]) => {
    const people = members.filter((person) => person.category === id);
    return `<section class="subsection" id="${id}">${heading(name)}${people.length ? `<div class="members-grid">${people.map(memberCard).join('')}</div>` : empty('등록된 구성원 정보가 없습니다.')}</section>`;
  }).join('')}
</div>`;

const publicationsPage = `${hero('Publications', '연도별 학술 논문 및 DOI')}
<section class="container section">${heading('Journal Articles')}
  <form class="filters" data-publication-filter hidden role="search" aria-label="논문 검색">
    <label>출판연도<select name="year"><option value="">전체 논문</option>${yearFilter}</select></label>
    <label>제목 및 저자 검색<input type="search" name="query" placeholder="논문 제목 또는 저자 이름"></label>
    <button type="reset" class="button outline">초기화</button>
  </form>
  <p class="filter-status" data-results role="status"></p>
  ${papers.map(paperCard).join('')}
  <p class="empty" data-no-results ${papers.length ? 'hidden' : ''}>${papers.length ? '검색 조건에 맞는 논문이 없습니다.' : '등록된 논문이 없습니다.'}</p>
</section>`;

const facilitiesPage = `${hero('Facilities', '연구 장비 및 실험 시설')}
<section class="container section">${heading('Research Equipment')}
  ${facilities.length ? `<div class="post-grid">${facilities.map((item) => `<article class="post-card">
    ${photo(item.image, item.alt || item.name, 'post-image')}
    <div class="post-copy"><h3>${escape(item.name)}</h3><p>${escape(item.description)}</p></div>
  </article>`).join('')}</div>` : `<div class="equipment-empty"><div class="media-placeholder" aria-hidden="true">장비 사진 준비 중</div>${empty('공개된 장비 정보가 아직 없습니다.')}</div>`}
</section>`;

const newsPage = `${hero('News', '연구실 공지 및 활동 사진')}
<div class="container section">
  <nav class="jump-links" aria-label="게시판 분류">${Object.entries(board).map(([id, name]) => link(`#${id}`, name)).join('')}</nav>
  ${Object.entries(board).map(([id, name]) => `<section class="subsection" id="${id}">${heading(name)}${postList(id)}</section>`).join('')}
</div>`;

const mapQuery = encodeURIComponent(site.contact.mapQuery);
const contact = `${hero('Contact', '국립공주대학교 NEXUS LAB. 연락처 및 오시는 길')}
<div class="container section contact-grid"><section>
  <h2>연구실 위치</h2><address><strong>${escape(site.contact.room)}</strong><br>${escape(site.contact.address)}</address>
  <h3>교수 연락처</h3><p>${escape(site.contact.name)}</p>
  <dl><dt>이메일</dt><dd>${link(`mailto:${site.contact.email}`, site.contact.email)}</dd>
  <dt>전화</dt><dd>${link(`tel:${site.contact.phone.replaceAll('-', '')}`, site.contact.phone)}</dd></dl>
  ${link(`https://www.google.com/maps/search/?api=1&query=${mapQuery}`, 'Google 지도에서 열기', 'button outline')}
</section><iframe class="map" title="국립공주대학교 천안캠퍼스 지도" src="https://maps.google.com/maps?q=${mapQuery}&amp;output=embed" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;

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
for (const [page, [desc, content]] of Object.entries(pages)) {
  await save(`.${path(page)}index.html`, shell(page, desc, content));
}
for (const post of sortedPosts) {
  const content = `<article class="container section article">
    ${link(`/news/#${post.category}`, `${board[post.category]} 목록`)}
    <header><p class="meta">${escape(board[post.category])} · ${dateLabel(post.date)}</p>
    <h1>${escape(post.title)}</h1><p>${escape(post.summary)}</p></header>
    ${(post.body ?? []).map((paragraph) => `<p>${escape(paragraph)}</p>`).join('')}
    ${post.images?.length ? `<div class="article-gallery">${post.images.map((image) =>
      `<figure><a href="${asset(image.image)}">${photo(image.image, image.alt)}</a>${image.caption ? `<figcaption>${escape(image.caption)}</figcaption>` : ''}</figure>`
    ).join('')}</div>` : ''}
  </article>`;
  await save(`.${postPath(post)}index.html`, shell(post.title, post.summary, content, {
    active: 'News', url: postPath(post), image: post.cover?.image
  }));
}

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

await save('404.html', shell('페이지를 찾을 수 없습니다', '요청하신 페이지를 찾을 수 없습니다.', `
  ${hero('페이지를 찾을 수 없습니다', '주소를 확인하거나 홈에서 다시 시작해 주세요.')}
  <div class="container section">${link('/', '홈으로 이동', 'button primary')}</div>
`, { url: '/404.html', noindex: true }));
await save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[
  ...menu.map(path), ...sortedPosts.map(postPath)
].map((page) => `\n  <url><loc>${escape(site.siteUrl + page)}</loc></url>`).join('')}\n</urlset>\n`);
await save('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.siteUrl}/sitemap.xml\n`);
console.log(`정적 메뉴 ${menu.length}개, 게시글 ${sortedPosts.length}개 생성 완료`);
