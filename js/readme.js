// The README page, project.html?repo=<name>. scripts/fetch-readmes.js saves
// each project's README, as GitHub renders it, to assets/readmes/<name>.js.
// This loads it, tidies GitHub's markup and lays it out: the title, a tagline
// and the badges as details at the top, a lead image when the README opens with
// one, a contents list beside the text, and Mermaid diagrams drawn in place.

(() => {
  const OWNER = 'atikulmunna';
  const RAW = 'https://raw.githubusercontent.com';
  const MERMAID_SRC = 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js';
  // Private research repos have publication pages instead of READMEs.
  const PUBLICATIONS = {
    chainattest: 'publications/chainattest.html',
    flightmight: 'publications/flightmight.html',
    resqswarm: 'publications/resqswarm.html',
  };

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const param = new URLSearchParams(location.search).get('repo') || '';
  const repo = /^[A-Za-z0-9._-]+$/.test(param) ? param : '';
  if (PUBLICATIONS[repo.toLowerCase()]) {
    location.replace(PUBLICATIONS[repo.toLowerCase()]);
    return;
  }

  const notch = $('.notch');
  const article = $('[data-readme]');
  const repoUrl = `https://github.com/${OWNER}/${repo}`;
  const prettify = (s) => s.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim();
  const slugify = (s) => s.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
  const isExternal = (url) => /^([a-z][a-z0-9+.-]*:)?\/\//i.test(url) || /^(data:|mailto:|#)/.test(url);
  const repoPath = (url) => url.replace(/^\.?\//, '');
  const hasMedia = (el) => !!el.querySelector('img, video, picture, pre, table, svg, iframe');

  function setTitle(title) {
    $('[data-title]').textContent = title;
    document.title = `${title} README - Atikul Islam Munna`;
    const label = $('.face-label', notch);
    label.textContent = title;
    label.dataset.idle = title;
  }

  function fail(message) {
    article.innerHTML = `<p class="readme-empty">${message}</p>`;
    window.setupNotch(notch);
  }

  function load() {
    return new Promise((resolve, reject) => {
      const ready = () => window.__READMES && typeof window.__READMES[repo] === 'string';
      if (ready()) return resolve(window.__READMES[repo]);
      const script = document.createElement('script');
      script.src = `assets/readmes/${repo}.js`;
      script.onload = () => (ready() ? resolve(window.__READMES[repo]) : reject(new Error('empty')));
      script.onerror = () => reject(new Error('missing'));
      document.head.appendChild(script);
    });
  }

  // Reads a badge for the details list. Static Shields badges give a label and
  // a value ("Platform: Android 10+"). Other badges, such as build status, have
  // nothing to show and are dropped. Returns null for an image that isn't a badge.
  function readBadge(img) {
    let src = img.getAttribute('src') || '';
    const camo = src.match(/^https:\/\/camo\.githubusercontent\.com\/[0-9a-f]+\/([0-9a-f]+)/);
    if (camo) src = camo[1].replace(/../g, (h) => String.fromCharCode(parseInt(h, 16)));
    if (!/shields\.io|badgen\.net|badge\.svg|\/badge\//i.test(src)) return null;
    const m = src.match(/img\.shields\.io\/badge\/([^?#]+)/);
    if (!m) return {};
    const parts = m[1].replace(/--/g, '\u0000').split('-').map((p) => {
      const text = p.replace(/\u0000/g, '-').replace(/__/g, '\u0001').replace(/_/g, ' ').replace(/\u0001/g, '_');
      try { return decodeURIComponent(text); } catch { return text; }
    });
    if (parts.length < 2) return {};
    const label = parts.length > 2 ? parts[0] : img.getAttribute('alt') || '';
    const value = parts.length > 2 ? parts.slice(1, -1).join('-') : parts[0];
    return label && value ? { label: label.charAt(0).toUpperCase() + label.slice(1), value } : {};
  }

  // Strips GitHub-only markup and points repo-relative links at the repo.
  function tidy(root) {
    const used = new Set();
    const unique = (id) => {
      let out = id || 'section';
      for (let n = 1; used.has(out); n += 1) out = `${id}-${n}`;
      used.add(out);
      return out;
    };
    // GitHub wraps each heading in a div and keeps its anchor id, prefixed with
    // user-content-, on a hidden link. Move the bare id onto the heading.
    $$('.markdown-heading', root).forEach((wrap) => {
      const heading = $('h1, h2, h3, h4, h5, h6', wrap);
      if (!heading) return;
      const anchor = $('a.anchor[id]', wrap);
      heading.id = unique(anchor ? anchor.id.replace(/^user-content-/, '') : slugify(heading.textContent));
      wrap.replaceWith(heading);
    });
    $$('.zeroclipboard-container, clipboard-copy, a.anchor, svg.octicon', root).forEach((el) => el.remove());
    // The site is light, so drop images meant for dark mode.
    $$('picture source[media*="dark"]', root).forEach((el) => el.remove());
    // Videos uploaded to GitHub come with a signed address that expires within
    // minutes, so the saved copy never plays here. Link to the README instead.
    $$('video', root).forEach((video) => {
      if (!/private-user-images|jwt=/.test(video.getAttribute('src') || '')) return;
      const p = document.createElement('p');
      const a = document.createElement('a');
      a.href = `${repoUrl}#readme`;
      a.textContent = 'Watch the demo video on GitHub';
      p.append(a);
      video.replaceWith(p);
    });

    $$('img[src]', root).forEach((img) => {
      const src = img.getAttribute('src') || '';
      if (src && !isExternal(src)) img.setAttribute('src', `${RAW}/${OWNER}/${repo}/HEAD/${repoPath(src)}`);
      img.loading = 'lazy';
    });
    $$('a[href]', root).forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (href.startsWith('#')) return;
      if (!isExternal(href)) a.setAttribute('href', `${repoUrl}/blob/HEAD/${repoPath(href)}`);
      a.target = '_blank';
      a.rel = 'noopener';
    });
    $$('table', root).forEach((table) => {
      const wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      table.before(wrap);
      wrap.append(table);
    });
    return unique;
  }

  // GitHub ships each Mermaid diagram as a placeholder with its source attached.
  // Turn them into nodes mermaid.js can draw; until then the source shows as code.
  function prepareMermaid(root) {
    return $$('section.js-render-needs-enrichment[data-type="mermaid"]', root).map((section) => {
      const target = $('.js-render-enrichment-target', section);
      const pre = $('pre', section);
      const code = ((target && target.getAttribute('data-plain')) || (pre && pre.textContent) || '').trim();
      if (!code) return null;
      const wrap = document.createElement('div');
      wrap.className = 'mermaid-wrap';
      const graph = document.createElement('div');
      graph.className = 'mermaid';
      graph.textContent = code;
      wrap.append(graph);
      section.replaceWith(wrap);
      return graph;
    }).filter(Boolean);
  }

  function drawMermaid(nodes) {
    if (!nodes.length) return;
    const ready = window.mermaid ? Promise.resolve() : new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = MERMAID_SRC;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
    ready.then(() => {
      // Diagrams that set their own theme or colours keep them. Each is drawn at
      // its full size; a wide one scrolls sideways rather than shrinking to fit.
      const full = { useMaxWidth: false };
      const dark = document.documentElement.dataset.theme === 'dark';
      const colours = dark
        ? { primaryColor: '#1b1c1f', primaryBorderColor: '#4a4d52', primaryTextColor: '#f4f4f6', secondaryColor: '#26282c', tertiaryColor: '#141416', lineColor: '#a3a7ae', clusterBkg: '#141416', clusterBorder: '#3a3d42' }
        : { primaryColor: '#fbfbfc', primaryBorderColor: '#b9bdc4', primaryTextColor: '#000000', secondaryColor: '#e4e6ea', tertiaryColor: '#f6f6f8', lineColor: '#5a5f66', clusterBkg: '#f6f6f8', clusterBorder: '#d4d7dc' };
      window.mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        flowchart: full,
        sequence: full,
        class: full,
        state: full,
        er: full,
        gantt: full,
        theme: 'base',
        themeVariables: { fontFamily: 'Gantari, system-ui, sans-serif', fontSize: '15px', ...colours },
      });
      return window.mermaid.run({ nodes });
    }).catch(() => { /* The source stays visible as code. */ });
  }

  // Moves the README's opening material into the page header: the title, a
  // short tagline, badges as details, and a lead image.
  function lift(root) {
    const firstSection = $('h2', root);
    const early = (el) => !firstSection || !!(el.compareDocumentPosition(firstSection) & Node.DOCUMENT_POSITION_FOLLOWING);

    const h1 = $('h1', root);
    let title = prettify(repo);
    if (h1 && early(h1) && h1.textContent.trim()) {
      title = h1.textContent.trim();
      h1.remove();
    }

    // Badges become details rows. A badge that was a link (a download, a store
    // page) keeps its link.
    const rows = [];
    $$('img', root).filter(early).forEach((img) => {
      const badge = readBadge(img);
      if (!badge) return;
      const link = img.parentElement && img.parentElement.tagName === 'A' && img.parentElement.children.length === 1 ? img.parentElement : null;
      // Badges that only jump to a heading in the README keep no link.
      const href = link ? link.getAttribute('href') || '' : '';
      if (badge.label && !rows.some((r) => r.label === badge.label)) rows.push({ ...badge, href: href.startsWith('#') ? '' : href });
      (link || img).remove();
    });
    if (rows.length) {
      const dl = $('[data-details]');
      rows.forEach(({ label, value, href }) => {
        const row = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = label;
        if (href) {
          const a = document.createElement('a');
          a.href = href;
          a.textContent = value;
          if (/^https?:\/\//i.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
          dd.append(a);
        } else {
          dd.textContent = value;
        }
        row.append(dt, dd);
        dl.append(row);
      });
      dl.hidden = false;
    }
    clearEmpty(root, early);

    // The tagline is the README's first paragraph, if it comes straight after
    // the title and is short. Anything longer stays in the text.
    let lead = root.firstElementChild;
    while (lead && /^(DIV|BLOCKQUOTE)$/.test(lead.tagName) && lead.firstElementChild) lead = lead.firstElementChild;
    const leadText = lead ? lead.textContent.trim() : '';
    if (lead && lead.tagName === 'P' && !hasMedia(lead) && leadText.length >= 12 && leadText.length <= 240) {
      const tagline = $('[data-tagline]');
      tagline.textContent = leadText;
      tagline.hidden = false;
      lead.remove();
    }

    const media = $$('picture, img, video', root).filter(early).find((el) => !el.closest('picture') || el.tagName === 'PICTURE');
    if (media) {
      const figure = $('[data-figure]');
      const img = media.tagName === 'IMG' ? media : $('img', media);
      const alt = img ? (img.getAttribute('alt') || '').trim() : '';
      figure.append(media);
      if (alt.length > 3 && !/\.(png|jpe?g|gif|webp|svg)$/i.test(alt) && !/^(image|screenshot|demo|banner|logo)$/i.test(alt)) {
        const caption = document.createElement('figcaption');
        caption.textContent = alt;
        figure.append(caption);
      }
      figure.hidden = false;
    }

    clearEmpty(root, early);
    return title;
  }

  // Drops the paragraphs and wrappers that moving things out of the opening left empty.
  function clearEmpty(root, early) {
    for (let pass = 0; pass < 3; pass += 1) {
      $$('p, div, a, details, blockquote', root).filter(early).forEach((el) => {
        if (!el.textContent.trim() && !hasMedia(el)) el.remove();
      });
    }
  }

  // Splits the README into one <section> per top-level heading, so the notch
  // can name the section being read and the contents list can mark it.
  function sectionise(root, unique) {
    const level = ['H2', 'H3'].find((tag) => [...root.children].some((el) => el.tagName === tag));
    const sections = [];
    let current = document.createElement('section');
    current.dataset.section = '';
    [...root.childNodes].forEach((node) => {
      if (level && node.nodeType === 1 && node.tagName === level) {
        if (current.textContent.trim() || hasMedia(current)) sections.push(current);
        current = document.createElement('section');
        current.id = node.id || unique(slugify(node.textContent));
        node.removeAttribute('id');
        current.dataset.section = node.textContent.trim();
      }
      current.append(node);
    });
    sections.push(current);
    return sections;
  }

  function contents(sections) {
    const named = sections.filter((s) => s.dataset.section);
    const list = $('[data-toc-list]');
    const links = $('[data-notch-links]', notch);
    named.forEach((s) => {
      const a = document.createElement('a');
      a.href = `#${s.id}`;
      a.textContent = s.dataset.section;
      const li = document.createElement('li');
      li.append(a);
      list.append(li);
      links.append(a.cloneNode(true));
    });
    if (named.length > 1) {
      $('[data-toc]').hidden = false;
      $('[data-readme-body]').classList.add('has-toc');
    }
  }

  async function init() {
    $$('[data-github]').forEach((a) => { a.href = repo ? repoUrl : `https://github.com/${OWNER}`; });
    if (!repo) {
      setTitle('README');
      fail('No project was picked. Head back to the <a href="index.html#projects">projects</a>.');
      return;
    }
    setTitle(prettify(repo));
    let html;
    try {
      html = await load();
    } catch {
      fail(`This README couldn’t be loaded. Read it <a href="${repoUrl}" target="_blank" rel="noopener">on GitHub</a> instead.`);
      return;
    }

    // A template's content is inert: nothing in it loads until it is on the page,
    // so videos and images can be fixed up before the browser fetches them.
    const template = document.createElement('template');
    template.innerHTML = html;
    const root = template.content;
    const unwrap = $('article.markdown-body', root) || $('.markdown-body', root);
    // Built in the template's own (inert) document: moving nodes into this
    // page's document would start their downloads straight away.
    const content = root.ownerDocument.createElement('div');
    content.append(...(unwrap || root).childNodes);

    const unique = tidy(content);
    const diagrams = prepareMermaid(content);
    setTitle(lift(content));
    const sections = sectionise(content, unique);
    article.replaceChildren(...sections);
    contents(sections);
    window.setupNotch(notch);
    drawMermaid(diagrams);

    const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) target.scrollIntoView();
  }

  init();
})();
