/* ==========================================================================
   كتاب الماء — تطبيق القراءة والبحث والتصنيف
   الجزء الأول: النواة، الأدوات، الصفحة الرئيسية، التصفح
   ========================================================================== */
(function () {
  'use strict';

  var D = window.KITAB_DATA;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var viewEl = $('#view');

  /* ---------- اللغة (عربي/فرنسي) ---------- */
  var I18N = window.KM_I18N || { map: {}, tpl: {}, catFr: {}, catDescFr: {}, groupFr: {}, skip: '' };
  var LANG_KEY = 'kitabAlMa.lang';
  var LANG = (function () {
    try { return localStorage.getItem(LANG_KEY) === 'fr' ? 'fr' : 'ar'; } catch (e) { return 'ar'; }
  })();
  var NF_AR = new Intl.NumberFormat('ar-EG');
  var NF_FR = new Intl.NumberFormat('fr-FR');
  var LOOKUP = {};
  Object.keys(I18N.map || {}).forEach(function (k) { LOOKUP[k.trim()] = String(I18N.map[k]).trim(); });
  function isFr() { return LANG === 'fr'; }
  function num(n) {
    var s = (isFr() ? NF_FR : NF_AR).format(n || 0);
    return isFr() ? s.replace(/[\u202f\u00a0]/g, '\u00a0') : s;
  }
  function t(s) {
    var k = String(s == null ? '' : s);
    var key = k.trim();
    if (isFr() && LOOKUP[key] != null) {
      var lead = (k.match(/^\s*/) || [''])[0];
      var trail = (k.match(/\s*$/) || [''])[0];
      return lead + LOOKUP[key] + trail;
    }
    return k;
  }
  function tf(key, vars) {
    var pair = I18N.tpl && I18N.tpl[key];
    if (!pair) return '';
    var s = pair[isFr() ? 1 : 0];
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function ico(name, cls) {
    return '<svg class="ico ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }

  if (!D) {
    viewEl.innerHTML = '<div class="empty"><div class="empty-ico">' + ico('info') + '</div><h3>تعذّر تحميل بيانات الكتاب</h3><p>تأكد من وجود الملف data.js إلى جانب التطبيق.</p></div>';
    return;
  }

  /* ---------- أدوات النص والعربية ---------- */
  var DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(DIAC, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .toLowerCase();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var ATTR_I18N = ['title', 'aria-label', 'placeholder', 'alt'];
  function localize(root) {
    if (!isFr() || !root || !document.createTreeWalker) return;
    var skip = I18N.skip || '';
    function skipped(el) { return !!(skip && el && el.closest && el.closest(skip)); }
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = node.parentElement;
        if (!p || p.closest('script,style,svg')) return NodeFilter.FILTER_REJECT;
        if (skipped(p)) return NodeFilter.FILTER_REJECT;
        if (LOOKUP[node.nodeValue.trim()] == null) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (node) { node.nodeValue = t(node.nodeValue); });
    var els = root.querySelectorAll ? root.querySelectorAll('[title],[aria-label],[placeholder],[alt]') : [];
    Array.prototype.forEach.call(els, function (el) {
      if (skipped(el)) return;
      ATTR_I18N.forEach(function (a) {
        var v = el.getAttribute(a);
        if (v && LOOKUP[v.trim()] != null) el.setAttribute(a, t(v));
      });
    });
  }
  function excerpt(text, max) {
    max = max || 190;
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    if (t.length <= max) return t;
    var cut = t.slice(0, max);
    var sp = cut.lastIndexOf(' ');
    if (sp > max * 0.62) cut = cut.slice(0, sp);
    return cut.replace(/[،؛.,\s]+$/, '') + '…';
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function countOcc(hay, needle) {
    if (!needle) return 0;
    var c = 0, i = 0;
    while ((i = hay.indexOf(needle, i)) !== -1 && c < 12) { c++; i += needle.length; }
    return c;
  }
  function arPattern(q) {
    var groups = {
      'ا': '[اأإآٱ]', 'أ': '[اأإآٱ]', 'إ': '[اأإآٱ]', 'آ': '[اأإآٱ]',
      'ي': '[يىئ]', 'ى': '[يى]', 'ئ': '[ئي]', 'ة': '[ةه]', 'ه': '[هة]', 'و': '[وؤ]'
    };
    var diac = '[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]*';
    var out = '';
    for (var i = 0; i < q.length; i++) {
      var ch = q[i];
      if (/\s/.test(ch)) { out += '\\s+'; continue; }
      if (/[.*+?^${}()|[\]\\]/.test(ch)) { out += '\\' + ch; continue; }
      out += (groups[ch] || ch) + diac;
    }
    return new RegExp(out, 'gi');
  }
  function highlight(text, q) {
    var safe = esc(text);
    var nq = norm(q).trim();
    if (!nq) return safe;
    try { return safe.replace(arPattern(nq), function (m) { return '<mark>' + m + '</mark>'; }); }
    catch (e) { return safe; }
  }
  function snippetAround(text, q, max) {
    max = max || 220;
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    var nq = norm(q).trim().split(/\s+/)[0] || '';
    if (!nq) return excerpt(t, max);
    var at = -1;
    try { var m = arPattern(nq).exec(t); if (m) at = m.index; } catch (e) {}
    if (at < 0) return excerpt(t, max);
    var start = Math.max(0, at - Math.floor(max * 0.35));
    var s = t.slice(start, start + max);
    if (start > 0) s = '…' + s;
    if (start + max < t.length) s += '…';
    return s;
  }

  /* ---------- الفهارس المشتقة ---------- */
  var catMap = {}, disMap = {}, groupMap = {}, entryMap = {}, letterMap = {};
  D.categories.forEach(function (c) { catMap[c.id] = c; });
  D.diseases.forEach(function (d) { disMap[d.id] = d; });
  D.diseaseGroups.forEach(function (g) { groupMap[g.id] = g; });
  D.letters.forEach(function (l) { letterMap[l.id] = l; });
  D.entries.forEach(function (e) { entryMap[e.id] = e; });
  var NIDX = {};
  D.entries.forEach(function (e) {
    NIDX[e.id] = { h: norm(e.head), t: norm(e.term), x: norm(e.text) };
  });
  var catPrimary = {}, catAll = {}, groupCount = {};
  D.entries.forEach(function (e) {
    catPrimary[e.primary] = (catPrimary[e.primary] || 0) + 1;
    (e.cats || []).forEach(function (c) { catAll[c] = (catAll[c] || 0) + 1; });
  });
  D.diseases.forEach(function (d) { groupCount[d.group] = (groupCount[d.group] || 0) + 1; });

  function cat(id) { return catMap[id] || { id: id, name: id, color: '#a97c35', icon: 'dot', desc: '' }; }
  function dis(id) { return disMap[id] || { id: id, name: id, groupColor: '#9c3a2a', groupName: '' }; }
  function group(id) { return groupMap[id] || { id: id, name: id, color: '#a97c35', icon: 'dot' }; }
  function catName(id) { if (isFr() && I18N.catFr && I18N.catFr[id]) return I18N.catFr[id]; return cat(id).name; }
  function catDesc(id) { if (isFr() && I18N.catDescFr && I18N.catDescFr[id]) return I18N.catDescFr[id]; return cat(id).desc; }
  function groupName(id, fallback) {
    if (isFr() && I18N.groupFr && I18N.groupFr[id]) return I18N.groupFr[id];
    var g = groupMap[id];
    return g ? g.name : (fallback || id || '');
  }

  /* ---------- المفضلة والإعدادات ---------- */
  var FAV_KEY = 'kitabAlMa.favs';
  var THEME_KEY = 'kitabAlMa.theme';
  var SIZE_KEY = 'kitabAlMa.readerSize';
  function getFavs() {
    try { var a = JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function isFav(id) { return getFavs().indexOf(id) >= 0; }
  function setFavs(a) { try { localStorage.setItem(FAV_KEY, JSON.stringify(a)); } catch (e) {} }
  function toggleFav(id) {
    var a = getFavs(), i = a.indexOf(id);
    if (i >= 0) a.splice(i, 1); else a.unshift(id);
    setFavs(a);
    return i < 0;
  }
  function toast(msg) {
    var t2 = $('#toast');
    if (!t2) return;
    t2.textContent = t(msg);
    t2.classList.add('is-on');
    clearTimeout(t2._timer);
    t2._timer = setTimeout(function () { t2.classList.remove('is-on'); }, 2600);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('تم النسخ إلى الحافظة'); }, function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('تم النسخ إلى الحافظة'); }
    catch (e) { toast('تعذّر النسخ'); }
    document.body.removeChild(ta);
  }

  /* ---------- أدوات العرض المشتركة ---------- */
  function catChip(id, small) {
    var c = cat(id);
    return '<span class="chip chip-cat' + (small ? ' chip-sm' : '') + '" style="--c:' + c.color + '"><span class="dot"></span>' + esc(catName(id)) + '</span>';
  }
  function disChip(id) {
    var d = dis(id);
    return '<a class="chip chip-disease" style="--c:' + d.groupColor + '" href="#/disease/' + d.id + '"><span class="dot"></span>' + esc(d.name) + '</a>';
  }
  function groupChip(g) {
    return '<span class="chip" style="--c:' + g.color + '"><span class="dot"></span>' + esc(g.name) + '</span>';
  }
  function entryChips(e, max) {
    var ids = (e.cats || []).slice(0, max || 3);
    return ids.map(function (id) { return catChip(id, true); }).join('');
  }
  function entryCard(e, q) {
    var c = cat(e.primary);
    var diseases = (e.diseases || []).slice(0, 2).map(function (id) {
      var d = dis(id);
      return '<span class="chip chip-disease" style="--c:' + d.groupColor + '"><span class="dot"></span>' + esc(d.name) + '</span>';
    }).join('');
    var body = q ? highlight(snippetAround(e.text, q, 210), q) : esc(excerpt(e.text, 200));
    return '<a class="entry-card" href="#/entry/' + e.id + '" style="--c:' + c.color + '">' +
      '<div class="entry-head"><span class="entry-term">' + (q ? highlight(e.term, q) : esc(e.term)) + '</span>' +
      (norm(e.head) !== norm(e.term) ? '<span class="entry-root">' + esc(e.head) + '</span>' : '') +
      '<span class="entry-num">' + esc(tf('entry.ref', { v: num(e.v), n: num(e.n) })) + '</span></div>' +
      '<div class="entry-snippet">' + body + '</div>' +
      '<div class="entry-foot">' + entryChips(e, 2) + diseases +
      '<span class="spacer"></span><span class="small muted">' + esc(tf('entry.words', { n: num(e.words) })) + '</span></div>' +
      '</a>';
  }
  function sectionHead(title, sub, link, linkText) {
    return '<div class="section-head"><div><h2 class="section-title">' + title + '</h2>' +
      (sub ? '<p class="section-sub">' + sub + '</p>' : '') + '</div>' +
      (link ? '<a class="section-link" href="' + link + '">' + (linkText || 'الكل') + ' ' + ico('next') + '</a>' : '') + '</div>';
  }
  function emptyState(title, text, iconName) {
    return '<div class="empty"><div class="empty-ico">' + ico(iconName || 'search') + '</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></div>';
  }

  /* ---------- قائمة تدريجية ---------- */
  var LIST = null;
  function setupList(items, opts) {
    opts = opts || {};
    LIST = {
      items: items,
      shown: Math.min(opts.shown || 36, items.length),
      step: opts.step || 36,
      q: opts.q || '',
      el: document.getElementById(opts.el),
      more: document.getElementById(opts.more),
      count: document.getElementById(opts.count),
      empty: opts.empty
    };
    drawList();
  }
  function drawList() {
    if (!LIST || !LIST.el) return;
    if (!LIST.items.length) {
      LIST.el.innerHTML = emptyState('لا توجد مواد مطابقة', 'جرّب تغيير الحرف أو الجزء أو كلمة البحث.', 'book');
      if (LIST.more) LIST.more.hidden = true;
      if (LIST.count) LIST.count.innerHTML = '<b>' + num(0) + '</b> ' + esc(t('مادة'));
      localize(viewEl);
      return;
    }
    LIST.el.innerHTML = LIST.items.slice(0, LIST.shown).map(function (e) { return entryCard(e, LIST.q); }).join('');
    if (LIST.count) LIST.count.innerHTML = '<b>' + num(LIST.items.length) + '</b> ' + esc(t('مادة'));
    if (LIST.more) {
      LIST.more.hidden = LIST.shown >= LIST.items.length;
      LIST.more.innerHTML = esc(t('عرض المزيد')) + ' ' + ico('chevron') + ' <span class="small">(' + num(LIST.items.length - LIST.shown) + ')</span>';
    }
    localize(viewEl);
  }

  /* ---------- الصفحة الرئيسية ---------- */
  function dailyEntry() {
    var pool = D.entries.filter(function (e) { return e.text.length > 260 && e.term.length > 2; });
    var day = Math.floor(Date.now() / 86400000);
    return pool[day % pool.length] || D.entries[0];
  }
  function paintHome() {
    var stats = D.stats, meta = D.meta;
    var today = dailyEntry();
    var cats = D.categories.filter(function (c) { return ['plant', 'food', 'anatomy', 'disease', 'water', 'mineral'].indexOf(c.id) >= 0; });
    var topDis = D.diseases.slice(0, 6);
    var heroOrn = '<svg class="hero-ornament" viewBox="0 0 340 24" fill="none" aria-hidden="true">' +
      '<path d="M0 12h112" stroke="currentColor" stroke-opacity=".45"/><path d="M228 12h112" stroke="currentColor" stroke-opacity=".45"/>' +
      '<path d="M170 3l9 9-9 9-9-9z" stroke="currentColor"/><path d="M158 12h-16M182 12h16" stroke="currentColor"/>' +
      '<circle cx="170" cy="12" r="2" fill="currentColor"/><circle cx="136" cy="12" r="1.6" fill="currentColor"/><circle cx="204" cy="12" r="1.6" fill="currentColor"/></svg>';

    var html = '<div class="container">' +
      '<section class="hero">' +
      '<div class="hero-pattern"></div><div class="hero-frame"></div>' +
      '<div class="hero-inner">' +
      '<div class="hero-kicker">' + t('معجم طبي عربي · القرن الخامس الهجري') + '</div>' +
      '<h1 class="hero-title">كتاب الماء</h1>' + heroOrn +
      '<p class="hero-sub">' + (isFr() ? esc(tf('home.heroSub')) : esc(meta.subtitle) + tf('home.heroSubTail')) + '</p>' +
      '<div class="hero-author"><span>' + t('تأليف') + ' <a class="hero-author-link" href="#/author"><b>' + esc(meta.authorShort) + '</b></a></span><span class="sep">•</span><span>' + tf('home.died', { d: isFr() ? num(parseInt(meta.died, 10) || 0) + ' H' : esc(meta.died) }) + '</span><span class="sep">•</span><span>' + t('تحقيق') + ' ' + esc(meta.editor) + '</span></div>' +
      '<div class="hero-actions"><a class="btn btn-gold" href="#/browse">' + ico('book') + ' ' + t('ابدأ التصفح') + '</a>' +
      '<a class="btn btn-light" href="#/diseases">' + ico('pulse') + ' ' + t('استكشف الأمراض') + '</a></div>' +
      '<div class="hero-vols">' + meta.volumes.map(function (v) {
        return '<a class="hero-vol" href="#/browse?vol=' + v.v + '"><span>' + num(v.v) + '</span> ' + esc(t(v.label)) + ' · <bdi>' + esc(v.range) + '</bdi></a>';
      }).join('') + '</div>' +
      '</div></section>' +

      '<div class="stats">' +
      '<div class="stat"><div class="stat-value">' + num(stats.entries) + '</div><div class="stat-label">مادة معجمية</div></div>' +
      '<div class="stat"><div class="stat-value">' + num(stats.diseases) + '</div><div class="stat-label">مرضًا وعارضًا</div></div>' +
      '<div class="stat"><div class="stat-value">' + num(stats.treatments) + '</div><div class="stat-label">علاجًا مرصودًا</div></div>' +
      '<div class="stat"><div class="stat-value">' + num(stats.words) + '</div><div class="stat-label">كلمة محقّقة</div></div>' +
      '</div>' +

      '<section class="section">' +
      sectionHead('مداخل التطبيق', 'أربع طرق للغوص في المعجم والتصنيف') +
      '<div class="quick-grid">' +
      '<a class="quick-card" href="#/browse"><span class="quick-ico">' + ico('book') + '</span><h3>تصفّح المعجم</h3><p>المواد مرتبة على حروف المعجم، من الهمزة إلى الياء، مع فلاتر للجزء والتصنيف.</p><span class="quick-arrow">' + ico('next') + '</span></a>' +
      '<a class="quick-card" href="#/categories"><span class="quick-ico">' + ico('grid') + '</span><h3>التصنيف العلمي</h3><p>ثلاثة عشر بابًا موضوعيًا: نبات، غذاء، تشريح، مياه، معادن، ألفاظ وغيرها.</p><span class="quick-arrow">' + ico('next') + '</span></a>' +
      '<a class="quick-card" href="#/diseases"><span class="quick-ico">' + ico('pulse') + '</span><h3>الأمراض والعلاجات</h3><p>الأمراض المذكورة في الكتاب، وموادها، والعلاجات المستخرجة من نصوصها.</p><span class="quick-arrow">' + ico('next') + '</span></a>' +
      '<a class="quick-card" href="#/cards"><span class="quick-ico">' + ico('cards') + '</span><h3>بطاقات المراجعة</h3><p>راجع المصطلحات والأمراض ببطاقات تفاعلية، ثم اختبر نفسك في اختبار سريع.</p><span class="quick-arrow">' + ico('next') + '</span></a>' +
      '</div></section>' +

      '<section class="section">' +
      sectionHead('حروف المعجم', 'اختر حرفًا للانتقال إلى مواده', '#/browse', 'كل المواد') +
      '<div class="letters">' + D.letters.map(function (l) {
        return '<a class="letter-btn' + (l.count ? '' : ' is-zero') + '" href="#/browse?letter=' + encodeURIComponent(l.id) + '" title="' + esc(l.name) + '">' +
          '<span class="letter-char">' + esc(l.id) + '</span><span class="letter-count">' + num(l.count) + '</span></a>';
      }).join('') + '</div></section>' +

      '<section class="section">' +
      sectionHead('التصنيف الموضوعي', 'قراءة منهجية لمحتوى المعجم ومصطلحاته', '#/categories', 'كل التصنيفات') +
      '<div class="cat-grid">' + cats.map(catCard).join('') + '</div></section>' +

      '<section class="section">' +
      sectionHead('أبرز أمراض الكتاب', 'المرض وذكره ومواده وعلاجه', '#/diseases', 'كل الأمراض') +
      '<div class="disease-grid">' + topDis.map(diseaseCard).join('') + '</div></section>' +

      '<section class="section">' +
      sectionHead('أجزاء الكتاب', tf('home.volumesSub', { n: num(D.stats.pages) }), '#/about', 'عن النسخة') +
      '<div class="volumes">' + D.meta.volumes.map(function (v) {
        var n = D.entries.filter(function (e) { return e.v === v.v; }).length;
        return '<a class="volume-card" href="#/browse?vol=' + v.v + '"><div class="volume-num">' + num(v.v) + '</div>' +
          '<h3>' + esc(t(v.label)) + '</h3><div class="volume-range"><bdi>' + esc(v.range) + '</bdi></div>' +
          '<div class="volume-meta">' + esc(tf('home.volumeMeta', { n: num(n), p: num(v.pages) })) + '</div></a>';
      }).join('') + '</div></section>' +

      '<section class="section">' +
      sectionHead('مادة اليوم', 'مختار من كنوز المعجم', '#/entry/' + today.id, 'افتح المادة') +
      '<div class="entry-list">' + entryCard(today) + '</div>' +
      '<div style="text-align:center;margin-top:14px"><button class="btn btn-ghost btn-sm" data-action="random-entry">' + ico('shuffle') + ' مادة أخرى عشوائية</button></div>' +
      '</section>' +

      '<blockquote class="quote-band"><div class="mark">”</div>' +
      '<p>' + esc(excerpt(D.entries[0].text, 260)) + '</p>' +
      '<cite>كتاب الماء — مادة «الماء»</cite></blockquote>' +
      '</div>';

    paint(html, 'home');
  }

  function catCard(c) {
    var n = catAll[c.id] || 0;
    var max = Math.max.apply(null, D.categories.map(function (x) { return catAll[x.id] || 0; })) || 1;
    return '<a class="cat-card" href="#/category/' + c.id + '" style="--c:' + c.color + '">' +
      '<div class="cat-top"><span class="cat-ico">' + ico(c.icon) + '</span><div><div class="cat-name">' + esc(catName(c.id)) + '</div><div class="cat-en">' + esc(c.en) + '</div></div></div>' +
      '<p class="cat-desc">' + esc(catDesc(c.id)) + '</p>' +
      '<div class="cat-foot"><span class="cat-count">' + esc(tf('cat.count', { n: num(n) })) + '</span><span class="cat-bar"><i style="width:' + Math.max(4, Math.round(n / max * 100)) + '%"></i></span></div></a>';
  }

  function diseaseCard(d) {
    var summ = d.summary && d.summary.text ? excerpt(d.summary.text, 110) : t('مادة مرضية في المعجم، انظر موادها وعلاجاتها.');
    return '<a class="disease-card" href="#/disease/' + d.id + '" style="--gc:' + d.groupColor + '">' +
      '<div class="disease-top"><div><div class="disease-name">' + esc(d.name) + '</div><div class="disease-en">' + esc(d.en || '') + '</div></div>' +
      '<div class="disease-count">' + num(d.count) + '<small>' + t('ذكرًا') + '</small></div></div>' +
      '<p class="disease-summ">' + esc(summ) + '</p>' +
      '<div class="disease-stats"><span>' + num(d.entryCount) + ' ' + t('مادة') + '</span><span class="dotsep"></span><span>' + num((d.treatments || []).length) + ' ' + t('علاجًا') + '</span>' +
      '<span class="spacer"></span><span class="chip chip-disease" style="--c:' + d.groupColor + '">' + esc(groupName(d.group, d.groupName)) + '</span></div></a>';
  }

  /* ---------- التصفح ---------- */
  var bstate = { letter: '', vol: '', cat: '', q: '' };
  function browseFiltered() {
    var arr = D.entries;
    if (bstate.letter) arr = arr.filter(function (e) { return e.letter === bstate.letter; });
    if (bstate.vol) arr = arr.filter(function (e) { return e.v === +bstate.vol; });
    if (bstate.cat) arr = arr.filter(function (e) { return (e.cats || []).indexOf(bstate.cat) >= 0; });
    if (bstate.q) {
      var nq = norm(bstate.q).trim();
      arr = arr.filter(function (e) {
        var r = NIDX[e.id];
        return r.t.indexOf(nq) >= 0 || r.h.indexOf(nq) >= 0 || r.x.indexOf(nq) >= 0;
      });
    }
    return arr;
  }
  function paintBrowse(q) {
    bstate = {
      letter: q.get('letter') || '',
      vol: q.get('vol') || '',
      cat: q.get('cat') || '',
      q: q.get('q') || ''
    };
    var lname = bstate.letter && letterMap[bstate.letter] ? letterMap[bstate.letter].name : '';
    var html = '<div class="container">' +
      '<div class="page-head"><span class="eyebrow">المعجم كاملًا</span><h1>تصفّح الكتاب</h1>' +
      '<p>' + esc(tf('browse.intro', { n: num(D.stats.entries) })) + '</p></div>' +

      '<div class="letters" style="margin-bottom:18px">' +
      '<a class="letter-btn' + (!bstate.letter ? ' is-active' : '') + '" href="#/browse' + browseQuery({ letter: '' }) + '"><span class="letter-char">كل</span><span class="letter-count">' + num(D.stats.entries) + '</span></a>' +
      D.letters.map(function (l) {
        return '<a class="letter-btn' + (bstate.letter === l.id ? ' is-active' : '') + '" href="#/browse' + browseQuery({ letter: l.id }) + '" title="' + esc(l.name) + '">' +
          '<span class="letter-char">' + esc(l.id) + '</span><span class="letter-count">' + num(l.count) + '</span></a>';
      }).join('') + '</div>' +

      '<div class="toolbar"><div class="toolbar-row">' +
      '<div class="field">' + ico('search') + '<input class="input" id="browseQ" type="search" placeholder="ابحث داخل المواد…" value="' + esc(bstate.q) + '" aria-label="بحث داخل المواد"></div>' +
      '<select class="select" id="browseVol" aria-label="تصفية بالجزء"><option value="">كل الأجزاء</option>' +
      D.meta.volumes.map(function (v) { return '<option value="' + v.v + '"' + (String(bstate.vol) === String(v.v) ? ' selected' : '') + '>' + esc(v.label) + '</option>'; }).join('') + '</select>' +
      '<select class="select" id="browseCat" aria-label="تصفية بالتصنيف"><option value="">كل التصنيفات</option>' +
      D.categories.map(function (c) { return '<option value="' + c.id + '"' + (bstate.cat === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>' +
      '</div>' +
      '<div class="result-count" id="browseCount"></div></div>' +

      (lname ? '<div class="search-filters"><span class="badge">' + esc(tf('browse.letter', { l: lname })) + '</span>' + (bstate.q ? '' : '') + '</div>' : '') +
      '<div class="entry-list" id="browseList"></div>' +
      '<div style="text-align:center;margin-top:18px"><button class="btn btn-ghost" id="browseMore" data-action="loadmore">عرض المزيد</button></div>' +
      '</div>';

    paint(html, 'browse', function () {
      var qi = $('#browseQ');
      if (qi) qi.addEventListener('input', debounce(function () {
        bstate.q = qi.value;
        syncBrowseUrl();
        setupList(browseFiltered(), { el: 'browseList', more: 'browseMore', count: 'browseCount', q: bstate.q, shown: LIST ? LIST.shown : 36, step: 36 });
      }, 220));
      var sv = $('#browseVol');
      if (sv) sv.addEventListener('change', function () {
        bstate.vol = sv.value; syncBrowseUrl();
        setupList(browseFiltered(), { el: 'browseList', more: 'browseMore', count: 'browseCount', q: bstate.q });
      });
      var sc = $('#browseCat');
      if (sc) sc.addEventListener('change', function () {
        bstate.cat = sc.value; syncBrowseUrl();
        setupList(browseFiltered(), { el: 'browseList', more: 'browseMore', count: 'browseCount', q: bstate.q });
      });
      setupList(browseFiltered(), { el: 'browseList', more: 'browseMore', count: 'browseCount', q: bstate.q, shown: 40, step: 40 });
    });
  }
  function browseQuery(patch) {
    var p = { letter: bstate.letter, vol: bstate.vol, cat: bstate.cat, q: bstate.q };
    Object.keys(patch || {}).forEach(function (k) { p[k] = patch[k]; });
    var parts = [];
    if (p.letter) parts.push('letter=' + encodeURIComponent(p.letter));
    if (p.vol) parts.push('vol=' + encodeURIComponent(p.vol));
    if (p.cat) parts.push('cat=' + encodeURIComponent(p.cat));
    if (p.q) parts.push('q=' + encodeURIComponent(p.q));
    return parts.length ? '?' + parts.join('&') : '';
  }
  function syncBrowseUrl() {
    try { history.replaceState(null, '', '#/browse' + browseQuery({})); } catch (e) {}
  }
  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }

  /* ---------- البحث ---------- */
  var sstate = { q: '', vol: '', cat: '' };
  var SEARCH_TERMS = ['الماء', 'العسل', 'الخل', 'الجرح', 'الحمّى', 'السعال', 'اليرقان', 'الجرب', 'الصداع', 'الورم', 'القيء', 'الإسهال'];

  function searchEntries(q, opts) {
    opts = opts || {};
    var nq = norm(q).trim();
    if (!nq) return [];
    var toks = nq.split(/\s+/).filter(Boolean);
    var short = nq.length < 2;
    var out = [];
    for (var i = 0; i < D.entries.length; i++) {
      var e = D.entries[i];
      if (opts.vol && e.v !== +opts.vol) continue;
      if (opts.cat && (e.cats || []).indexOf(opts.cat) < 0) continue;
      var r = NIDX[e.id];
      var score = 0, ok = true;
      for (var j = 0; j < toks.length; j++) {
        var tk = toks[j], s = 0;
        if (r.t === tk || r.h === tk) s = 90;
        else if (r.t.indexOf(tk) === 0 || r.h.indexOf(tk) === 0) s = 55;
        else if (r.t.indexOf(tk) >= 0 || r.h.indexOf(tk) >= 0) s = 32;
        var c = countOcc(r.x, tk);
        if (c) s += Math.min(c, 10) * 4;
        if (!s) { ok = false; break; }
        score += s;
      }
      if (!ok) continue;
      if (short && !(r.t.indexOf(nq) === 0 || r.h.indexOf(nq) === 0)) continue;
      if (r.t.indexOf(nq) >= 0 || r.h.indexOf(nq) >= 0) score += 40;
      if (r.x.indexOf(nq) >= 0) score += 12;
      out.push({ e: e, s: score });
    }
    out.sort(function (a, b) { return b.s - a.s || a.e.v - b.e.v || a.e.n - b.e.n; });
    return out.slice(0, 400).map(function (x) { return x.e; });
  }

  function searchDiseases(q) {
    var nq = norm(q).trim();
    if (!nq) return [];
    return D.diseases.filter(function (d) {
      return norm(d.name + ' ' + (d.en || '')).indexOf(nq) >= 0;
    }).sort(function (a, b) { return b.count - a.count; }).slice(0, 8);
  }

  function paintSearch(q) {
    sstate = { q: q.get('q') || '', vol: q.get('vol') || '', cat: q.get('cat') || '' };
    var html = '<div class="container">' +
      '<section class="search-hero"><span class="eyebrow">بحث ذكي في النص</span>' +
      '<h1>ابحث في كتاب الماء</h1>' +
      '<p>ابحث بالكلمة أو بجذرها، مع تجاهل التشكيل وصيغ الهمزة، ضمن المواد أو العلاجات.</p>' +
      '<div class="searchbox">' + ico('search') +
      '<input id="searchInput" type="search" autocomplete="off" placeholder="مثال: الحمّى، عسل، جرح، ماء…" value="' + esc(sstate.q) + '" aria-label="كلمة البحث">' +
      '<button class="btn btn-gold" data-action="do-search">' + ico('search') + '<span>بحث</span></button></div>' +
      '<div class="search-tips">' + SEARCH_TERMS.map(function (t) {
        return '<button class="chip" data-q="' + esc(t) + '">' + esc(t) + '</button>';
      }).join('') + '</div></section>' +

      '<div class="search-body">' +
      '<div class="search-filters">' +
      '<select class="select" id="searchVol" aria-label="تصفية بالجزء"><option value="">كل الأجزاء</option>' +
      D.meta.volumes.map(function (v) { return '<option value="' + v.v + '"' + (String(sstate.vol) === String(v.v) ? ' selected' : '') + '>' + esc(v.label) + '</option>'; }).join('') + '</select>' +
      '<select class="select" id="searchCat" aria-label="تصفية بالتصنيف"><option value="">كل التصنيفات</option>' +
      D.categories.map(function (c) { return '<option value="' + c.id + '"' + (sstate.cat === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>' +
      '</div>' +
      '<div id="searchResults" style="margin-top:20px"></div>' +
      '</div></div>';

    paint(html, 'search', function () {
      var inp = $('#searchInput');
      if (inp) {
        inp.addEventListener('input', debounce(function () {
          sstate.q = inp.value;
          syncSearchUrl();
          drawSearch();
        }, 220));
        inp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); sstate.q = inp.value; drawSearch(); }
        });
        if (!sstate.q) setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 250);
      }
      var sv = $('#searchVol');
      if (sv) sv.addEventListener('change', function () { sstate.vol = sv.value; syncSearchUrl(); drawSearch(); });
      var sc = $('#searchCat');
      if (sc) sc.addEventListener('change', function () { sstate.cat = sc.value; syncSearchUrl(); drawSearch(); });
      drawSearch();
    });
  }

  function syncSearchUrl() {
    var p = [];
    if (sstate.q.trim()) p.push('q=' + encodeURIComponent(sstate.q.trim()));
    if (sstate.vol) p.push('vol=' + encodeURIComponent(sstate.vol));
    if (sstate.cat) p.push('cat=' + encodeURIComponent(sstate.cat));
    try { history.replaceState(null, '', '#/search' + (p.length ? '?' + p.join('&') : '')); } catch (e) {}
  }

  function drawSearch() {
    var host = $('#searchResults');
    if (!host) return;
    var q = sstate.q.trim();
    if (!q) {
      host.innerHTML = '<div class="suggest-card"><h3>ماذا تبحث عنه؟</h3>' +
        '<p>جرّب اسم مادة، أو مرضًا، أو لفظًا طبيًا. البحث يتجاهل التشكيل ويوحّد الألف والياء والتاء المربوطة، ويمكنه مطابقة أكثر من كلمة.</p>' +
        '<div class="chip-row" style="margin-top:12px">' + SEARCH_TERMS.map(function (t) {
          return '<button class="chip" data-q="' + esc(t) + '">' + ico('search') + esc(t) + '</button>';
        }).join('') + '</div></div>' +
        '<div class="section"><h2 class="section-title" style="font-size:1.25rem">أمراض يكثر ذكرها</h2>' +
        '<div class="chip-row" style="margin-top:10px">' + D.diseases.slice(0, 12).map(function (d) {
          return '<a class="chip chip-disease" style="--c:' + d.groupColor + '" href="#/disease/' + d.id + '"><span class="dot"></span>' + esc(d.name) + ' · ' + num(d.count) + '</a>';
        }).join('') + '</div></div>';
      return;
    }
    var entries = searchEntries(q, { vol: sstate.vol, cat: sstate.cat });
    var ds = searchDiseases(q);
    if (!entries.length && !ds.length) {
      host.innerHTML = emptyState(tf('search.none', { q: q }), 'جرّب كلمة أقصر أو جذرًا آخر، أو أزل فلاتر الجزء والتصنيف.', 'search') +
        '<div class="chip-row" style="justify-content:center">' + SEARCH_TERMS.slice(0, 6).map(function (t2) {
          return '<button class="chip" data-q="' + esc(t2) + '">' + esc(t2) + '</button>';
        }).join('') + '</div>';
      localize(host);
      return;
    }
    var html = '<div class="result-count">' +
      (entries.length ? tf('search.resultE', { e: num(entries.length) }) : tf('search.resultNone')) +
      (ds.length ? tf('search.resultD', { d: num(ds.length) }) : '') +
      tf('search.resultFor', { q: esc(q) }) + '</div>';

    if (ds.length) {
      html += '<div class="section" style="margin-top:22px"><h2 class="section-title" style="font-size:1.2rem">أمراض مطابقة</h2>' +
        '<div class="disease-grid" style="margin-top:12px">' + ds.map(diseaseCard).join('') + '</div></div>';
    }
    html += '<div class="section" style="margin-top:26px"><h2 class="section-title" style="font-size:1.2rem">المواد المطابقة</h2>' +
      '<div class="entry-list" id="searchList" style="margin-top:12px"></div>' +
      '<div style="text-align:center;margin-top:16px"><button class="btn btn-ghost" id="searchMore" data-action="loadmore">عرض المزيد</button></div></div>';
    host.innerHTML = html;
    setupList(entries, { el: 'searchList', more: 'searchMore', q: q, shown: 40, step: 40 });
    localize(host);
  }

  /* ---------- التصنيفات ---------- */
  function paintCategories() {
    var html = '<div class="container">' +
      '<div class="page-head"><span class="eyebrow">قراءة منهجية</span><h1>التصنيف الموضوعي للمعجم</h1>' +
      '<p>تصنيف اجتهادي متعدد العلامات لمحتوى «كتاب الماء»: لكل مادة تصنيف أساسي، وقد تُسند إليها تصنيفات مساندة. الهدف تسهيل القراءة والبحث، لا فرض تقسيم حديث على نص تراثي.</p></div>' +
      '<div class="cat-grid">' + D.categories.map(function (c) {
        var n = catAll[c.id] || 0, p = catPrimary[c.id] || 0;
        var max = Math.max.apply(null, D.categories.map(function (x) { return catAll[x.id] || 0; })) || 1;
        return '<a class="cat-card" href="#/category/' + c.id + '" style="--c:' + c.color + '">' +
          '<div class="cat-top"><span class="cat-ico">' + ico(c.icon) + '</span><div><div class="cat-name">' + esc(catName(c.id)) + '</div><div class="cat-en">' + esc(c.en) + '</div></div></div>' +
          '<p class="cat-desc">' + esc(catDesc(c.id)) + '</p>' +
          '<div class="cat-foot"><span class="cat-count">' + esc(tf('cat.count', { n: num(n) })) + '</span><span class="cat-bar"><i style="width:' + Math.max(4, Math.round(n / max * 100)) + '%"></i></span></div>' +
          '<div class="small muted">' + esc(tf('cat.primary', { n: num(p) })) + '</div></a>';
      }).join('') + '</div>' +
      '<div class="disclaimer" style="margin-top:28px">' + ico('info') +
      '<div>التصنيفات مستخرجة آليًا من معجم الكلمات والسياقات، ثم رُوجعت عيّنات منها. قد تتداخل الأبواب (نبات دوائي في باب الغذاء مثلًا)، ولهذا اعتُمد التصنيف المتعدد بدل الحصر في باب واحد.</div></div>' +
      '</div>';
    paint(html, 'categories');
  }

  function paintCategory(id) {
    var c = catMap[id];
    if (!c) return paintNotFound('هذا التصنيف غير موجود.');
    var arr = D.entries.filter(function (e) { return (e.cats || []).indexOf(id) >= 0; });
    arr.sort(function (a, b) {
      return (b.primary === id) - (a.primary === id) || a.v - b.v || a.n - b.n;
    });
    var html = '<div class="container">' +
      '<div class="page-head"><div class="detail-crumb"><a href="#/">الرئيسية</a><span class="sep">/</span><a href="#/categories">التصنيف</a><span class="sep">/</span><span>' + esc(catName(c.id)) + '</span></div>' +
      '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><span class="cat-ico" style="width:58px;height:58px;color:' + c.color + ';background:color-mix(in srgb,' + c.color + ' 10%,var(--paper));border-color:color-mix(in srgb,' + c.color + ' 32%,transparent)">' + ico(c.icon) + '</span>' +
      '<div><h1 style="margin:0">' + esc(catName(c.id)) + '</h1><div class="cat-en" style="text-align:start">' + esc(c.en) + '</div></div></div>' +
      '<p>' + esc(catDesc(c.id)) + '</p></div>' +
      '<div class="result-count" id="catCount"></div>' +
      '<div class="entry-list" id="catList" style="margin-top:12px"></div>' +
      '<div style="text-align:center;margin-top:18px"><button class="btn btn-ghost" id="catMore" data-action="loadmore">عرض المزيد</button></div>' +
      '</div>';
    paint(html, 'categories', function () {
      setupList(arr, { el: 'catList', more: 'catMore', count: 'catCount', shown: 40, step: 40 });
    });
  }

  /* ---------- الأمراض ---------- */
  var dstate = { group: 'all', q: '', sort: 'count' };
  function paintDiseases(q) {
    dstate = { group: q.get('group') || 'all', q: q.get('q') || '', sort: q.get('sort') || 'count' };
    var html = '<div class="container">' +
      '<div class="page-head"><span class="eyebrow">المرض وعلاجه</span><h1>الأمراض والعلاجات</h1>' +
      '<p>' + esc(tf('diseases.intro', { n: num(D.stats.diseases) })) + '</p></div>' +
      '<div class="group-chips" id="groupChips">' + groupChipsHtml() + '</div>' +
      '<div class="toolbar"><div class="toolbar-row">' +
      '<div class="field">' + ico('search') + '<input class="input" id="diseaseQ" type="search" placeholder="ابحث باسم المرض…" value="' + esc(dstate.q) + '" aria-label="بحث في الأمراض"></div>' +
      '<select class="select" id="diseaseSort" aria-label="ترتيب الأمراض">' +
      '<option value="count"' + (dstate.sort === 'count' ? ' selected' : '') + '>الأكثر ذكرًا</option>' +
      '<option value="name"' + (dstate.sort === 'name' ? ' selected' : '') + '>أبجديًا</option>' +
      '<option value="treat"' + (dstate.sort === 'treat' ? ' selected' : '') + '>الأكثر علاجًا</option>' +
      '</select>' +
      '<span class="result-count" id="diseaseCount"></span></div></div>' +
      '<div class="disease-grid" id="diseaseResults"></div>' +
      '</div>';
    paint(html, 'diseases', function () {
      var qi = $('#diseaseQ');
      if (qi) qi.addEventListener('input', debounce(function () {
        dstate.q = qi.value; syncDiseaseUrl(); drawDiseases();
      }, 180));
      var so = $('#diseaseSort');
      if (so) so.addEventListener('change', function () { dstate.sort = so.value; syncDiseaseUrl(); drawDiseases(); });
      var gc = $('#groupChips');
      if (gc) gc.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-group]');
        if (!b) return;
        dstate.group = b.getAttribute('data-group');
        gc.innerHTML = groupChipsHtml();
        syncDiseaseUrl();
        drawDiseases();
      });
      drawDiseases();
    });
  }
  function groupChipsHtml() {
    var total = D.diseases.length;
    var html = '<button class="group-chip' + (dstate.group === 'all' ? ' is-active' : '') + '" data-group="all" style="--c:var(--gold)">' + ico('grid') + ' ' + t('كل الأمراض') + ' <span class="n">' + num(total) + '</span></button>';
    html += D.diseaseGroups.map(function (g) {
      return '<button class="group-chip' + (dstate.group === g.id ? ' is-active' : '') + '" data-group="' + g.id + '" style="--c:' + g.color + '">' + ico(g.icon) + ' ' + esc(groupName(g.id, g.name)) + ' <span class="n">' + num(groupCount[g.id] || 0) + '</span></button>';
    }).join('');
    return html;
  }
  function syncDiseaseUrl() {
    var p = [];
    if (dstate.group !== 'all') p.push('group=' + encodeURIComponent(dstate.group));
    if (dstate.q.trim()) p.push('q=' + encodeURIComponent(dstate.q.trim()));
    if (dstate.sort !== 'count') p.push('sort=' + encodeURIComponent(dstate.sort));
    try { history.replaceState(null, '', '#/diseases' + (p.length ? '?' + p.join('&') : '')); } catch (e) {}
  }
  function drawDiseases() {
    var host = $('#diseaseResults');
    if (!host) return;
    var nq = norm(dstate.q).trim();
    var arr = D.diseases.filter(function (d) {
      if (dstate.group !== 'all' && d.group !== dstate.group) return false;
      if (nq && norm(d.name + ' ' + (d.en || '')).indexOf(nq) < 0) return false;
      return true;
    });
    if (dstate.sort === 'name') arr.sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); });
    else if (dstate.sort === 'treat') arr.sort(function (a, b) { return (b.treatments || []).length - (a.treatments || []).length || b.count - a.count; });
    else arr.sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name, 'ar'); });
    var cnt = $('#diseaseCount');
    if (cnt) cnt.innerHTML = '<b>' + num(arr.length) + '</b> ' + esc(t('مرضًا'));
    host.innerHTML = arr.length ? arr.map(diseaseCard).join('') :
      emptyState('لا أمراض مطابقة', 'جرّب اسمًا آخر أو أعد التصفية إلى كل الأجهزة.', 'pulse');
    localize(host);
  }

  function paintDisease(id) {
    var d = disMap[id];
    if (!d) return paintNotFound('هذا المرض غير موجود في فهرس التطبيق.');
    var g = groupMap[d.group] || { name: d.groupName, color: d.groupColor, icon: 'pulse' };
    var ents = (d.entries || []).map(function (x) { return entryMap[x.e]; }).filter(Boolean);
    var related = D.diseases.filter(function (x) { return x.group === d.group && x.id !== d.id; })
      .sort(function (a, b) { return b.count - a.count; }).slice(0, 8);
    var summ = d.summary && d.summary.text ? d.summary.text : '';
    var summSrc = d.summary && d.summary.e ? entryMap[d.summary.e] : null;
    var html = '<div class="container">' +
      '<div class="page-head" style="padding-bottom:0"><div class="detail-crumb"><a href="#/">' + t('الرئيسية') + '</a><span class="sep">/</span><a href="#/diseases">' + t('الأمراض') + '</a><span class="sep">/</span><a href="#/diseases?group=' + d.group + '">' + esc(groupName(d.group, d.groupName)) + '</a><span class="sep">/</span><span>' + esc(d.name) + '</span></div></div>' +
      '<div class="detail-hero" style="--accent:' + d.groupColor + '">' +
      '<div class="detail-title">' + esc(d.name) + '</div>' +
      '<div class="detail-en">' + esc(d.en || '') + ' · ' + esc(groupName(d.group, d.groupName)) + '</div>' +
      '<div class="stat-pills">' +
      '<span class="stat-pill"><b>' + num(d.count) + '</b> ' + t('ذكرًا في النص') + '</span>' +
      '<span class="stat-pill"><b>' + num(d.entryCount) + '</b> ' + t('مادة مرتبطة') + '</span>' +
      '<span class="stat-pill"><b>' + num((d.treatments || []).length) + '</b> ' + t('علاجًا مرصودًا') + '</span>' +
      '<a class="stat-pill" href="#/diseases?group=' + d.group + '">' + ico(g.icon) + ' ' + esc(groupName(d.group, d.groupName)) + '</a>' +
      '</div>' +
      (summ ? '<div class="quote-band" style="margin-top:18px;text-align:right;background:var(--paper-2)"><div class="mark" style="font-size:1.6rem">”</div><p style="font-size:1rem;margin:0">' + esc(summ) + '</p>' +
        (summSrc ? '<cite>' + t('من مادة') + ' <a href="#/entry/' + summSrc.id + '">«' + esc(summSrc.term) + '»</a></cite>' : '') + '</div>' : '') +
      '</div>' +

      '<div class="reader-layout" style="margin-top:22px">' +
      '<div>' +
      '<div class="treatment-panel">' +
      '<div class="treatment-panel-head">' + ico('flask') + ' ' + t('العلاجات المذكورة في الكتاب') + ' <span class="n">' + num((d.treatments || []).length) + '</span></div>' +
      ((d.treatments || []).length ? '<div class="treatment-list">' + d.treatments.map(function (tr, i) {
        var src = entryMap[tr.e];
        return '<div class="treatment"><span class="treatment-num">' + num(i + 1) + '</span><div class="treatment-body">' +
          '<div class="treatment-text">' + esc(tr.text) + '</div>' +
          '<div class="treatment-foot">' + (src ? '<a href="#/entry/' + src.id + '">' + ico('book') + ' ' + t('المصدر: ') + esc(src.term) + '</a>' : '') +
          '<button class="linklike" data-action="copy-text" data-text="' + esc(tr.text) + '">' + t('نسخ العلاج') + '</button></div></div></div>';
      }).join('') + '</div>' : '<div class="empty" style="padding:30px 20px"><div class="empty-ico">' + ico('flask') + '</div><h3>' + t('لا توجد جمل علاجية صريحة') + '</h3><p>' + t('ذُكر المرض في الكتاب، لكن لم تُرصد له جملة علاجية بمؤشرات الاستخراج الحالية.') + '</p></div>') +
      '</div>' +

      '<div class="section" style="margin-top:26px"><h2 class="section-title" style="font-size:1.3rem">' + t('المواد المرتبطة بالمرض') + '</h2>' +
      '<p class="section-sub">' + t('مرتبة بحسب صلة رأس المادة بالمرض، ثم بموضعها في المعجم.') + '</p>' +
      '<div class="entry-list" style="margin-top:12px">' + (ents.length ? ents.map(function (e) { return entryCard(e); }).join('') : emptyState(t('لا مواد مرتبطة'), t('لم تُطابق مواد لهذا المرض.'), 'book')) + '</div></div>' +
      '</div>' +

      '<aside class="reader-side">' +
      '<div class="side-card"><h3>' + ico('info') + ' ' + t('بطاقة المرض') + '</h3>' +
      '<table class="info-table"><tr><th>' + t('الاسم') + '</th><td>' + esc(d.name) + '</td></tr>' +
      '<tr><th>' + t('بالإنجليزية') + '</th><td dir="ltr" style="text-align:right">' + esc(d.en || '—') + '</td></tr>' +
      '<tr><th>' + t('الجهاز') + '</th><td>' + esc(groupName(d.group, d.groupName)) + '</td></tr>' +
      '<tr><th>' + t('مرات الذكر') + '</th><td>' + num(d.count) + '</td></tr>' +
      '<tr><th>' + t('المواد') + '</th><td>' + num(d.entryCount) + '</td></tr>' +
      '<tr><th>' + t('العلاجات') + '</th><td>' + num((d.treatments || []).length) + '</td></tr></table></div>' +
      (related.length ? '<div class="side-card"><h3>' + ico('pulse') + ' ' + t('أمراض من الجهاز نفسه') + '</h3><div class="side-links">' +
        related.map(function (x) { return '<a class="side-link" href="#/disease/' + x.id + '">' + esc(x.name) + '<span class="n">' + num(x.count) + '</span></a>'; }).join('') + '</div></div>' : '') +
      '<div class="side-card"><h3>' + ico('info') + ' ' + t('تنبيه') + '</h3><p class="small muted" style="line-height:1.9">' + t('هذه العلاجات تاريخية، وردت في نص تراثي من القرن الخامس الهجري. لا تُستعمل بوصفها وصفة طبية حديثة، ويلزم التحقق العلمي واستشارة المختص.') + '</p></div>' +
      '</aside></div></div>';
    paint(html, 'diseases');
  }

  /* ---------- مادة المعجم ---------- */
  function fmtReader(text) {
    return String(text || '').split(/\n+/).filter(function (p) { return p.trim(); }).map(function (p) {
      var s = esc(p).replace(/\((\d+)\)/g, '<sup class="fn">$1</sup>');
      return '<p>' + s + '</p>';
    }).join('');
  }
  function groupTreatments(list) {
    var out = [], idx = {};
    (list || []).forEach(function (t) {
      var key = norm(t.text);
      if (!idx[key]) {
        idx[key] = { text: t.text, ds: [] };
        out.push(idx[key]);
      }
      if (t.d && idx[key].ds.indexOf(t.d) < 0) idx[key].ds.push(t.d);
    });
    return out;
  }
  function relatedEntries(e) {
    var out = [];
    for (var i = 0; i < D.entries.length; i++) {
      var x = D.entries[i];
      if (x.id === e.id) continue;
      var shared = (x.diseases || []).filter(function (idd) { return (e.diseases || []).indexOf(idd) >= 0; }).length;
      var s = shared * 3 + (x.primary === e.primary ? 2 : 0);
      if (s > 0) out.push({ e: x, s: s });
    }
    out.sort(function (a, b) { return b.s - a.s || a.e.v - b.e.v || a.e.n - b.e.n; });
    return out.slice(0, 6).map(function (o) { return o.e; });
  }
  function paintEntry(id) {
    var e = entryMap[id];
    if (!e) return paintNotFound('هذه المادة غير موجودة. ربما تغيّر رابطها أو حُذفت من البيانات.');
    var c = cat(e.primary);
    var i = D.entries.indexOf(e);
    var prev = D.entries[i - 1], next = D.entries[i + 1];
    var fav = isFav(e.id);
    var cats = (e.cats || []).map(function (x) { return catChip(x); }).join('');
    var diseases = (e.diseases || []).map(function (x) { return disChip(x); }).join('');
    var treatments = groupTreatments(e.treatments || []);
    var related = relatedEntries(e);
    var letter = letterMap[e.letter] ? letterMap[e.letter].name : e.letter;

    var html = '<div class="container">' +
      '<div class="page-head" style="padding-bottom:0"><div class="detail-crumb"><a href="#/">' + t('الرئيسية') + '</a><span class="sep">/</span><a href="#/browse">' + t('المعجم') + '</a><span class="sep">/</span><a href="#/browse?letter=' + encodeURIComponent(e.letter) + '">' + t('حرف') + ' ' + esc(e.letter) + '</a><span class="sep">/</span><span>' + esc(e.term) + '</span></div></div>' +
      '<div class="detail-hero" style="--accent:' + c.color + '">' +
      '<div class="detail-title">' + esc(e.term) + '</div>' +
      (norm(e.head) !== norm(e.term) ? '<div class="detail-sub">' + t('رأس المادة: ') + esc(e.head) + '</div>' : '') +
      '<div class="detail-en">' + esc(tf('doc.book')) + ' · ' + esc(e.id) + '</div>' +
      '<div class="detail-meta"><span class="badge">' + t('الجزء') + ' ' + num(e.v) + '</span><span class="badge">' + t('المادة') + ' ' + num(e.n) + '</span><span class="badge badge-teal">' + t('حرف') + ' ' + esc(letter) + '</span><span class="badge">' + num(e.words) + ' ' + t('كلمة') + '</span></div>' +
      '<div class="chip-row" style="margin-top:14px">' + cats + diseases + '</div>' +
      '<div class="detail-actions">' +
      '<button class="btn btn-gold' + (fav ? ' is-on' : '') + '" data-action="favorite" data-id="' + e.id + '">' + ico(fav ? 'check' : 'bookmark') + '<span>' + t(fav ? 'في المفضلة' : 'احفظ المادة') + '</span></button>' +
      '<button class="btn btn-ghost" data-action="copy-text" data-text="' + esc(e.term + '\n' + e.text + '\n— ' + D.meta.title) + '">' + ico('copy') + ' ' + t('نسخ النص') + '</button>' +
      '<button class="btn btn-ghost" data-action="share-entry" data-id="' + e.id + '">' + ico('share') + ' ' + t('مشاركة') + '</button>' +
      '<button class="btn btn-ghost" data-action="print">' + ico('scroll') + ' ' + t('طباعة') + '</button>' +
      '</div></div>' +

      '<div class="reader-layout" style="margin-top:18px"><div>' +
      '<div class="reader-tools"><span class="label">' + ico('book') + ' ' + t('حجم الخط') + ' <kbd>+</kbd> <kbd>−</kbd></span>' +
      '<button class="icon-btn" data-action="font-dec" title="' + t('تصغير الخط') + '" aria-label="' + t('تصغير الخط') + '">−</button>' +
      '<button class="icon-btn" data-action="font-inc" title="' + t('تكبير الخط') + '" aria-label="' + t('تكبير الخط') + '">+</button></div>' +
      '<article class="reader-card"><div class="reader" id="readerBody">' + fmtReader(e.text) + '</div></article>' +

      (treatments.length ? '<div class="treatment-panel" style="margin-top:18px"><div class="treatment-panel-head">' + ico('flask') + ' ' + t('في هذه المادة من العلاجات') + ' <span class="n">' + num(treatments.length) + '</span></div><div class="treatment-list">' +
        treatments.map(function (tr, k) {
          var chips = (tr.ds || []).map(function (did) {
            var dd = disMap[did];
            return dd ? '<a class="chip chip-disease" style="--c:' + dd.groupColor + '" href="#/disease/' + dd.id + '"><span class="dot"></span>' + esc(dd.name) + '</a>' : '';
          }).join('');
          return '<div class="treatment"><span class="treatment-num">' + num(k + 1) + '</span><div class="treatment-body"><div class="treatment-text">' + esc(tr.text) + '</div>' +
            '<div class="treatment-foot">' + chips + '</div></div></div>';
        }).join('') + '</div></div>' : '') +

      '<div class="prevnext" style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">' +
      (prev ? '<a class="btn btn-ghost btn-sm" href="#/entry/' + prev.id + '" style="flex:1;justify-content:flex-start">' + ico('prev') + ' ' + t('السابق: ') + esc(prev.term) + '</a>' : '') +
      (next ? '<a class="btn btn-ghost btn-sm" href="#/entry/' + next.id + '" style="flex:1;justify-content:flex-end;text-align:left">' + t('التالي: ') + esc(next.term) + ' ' + ico('next') + '</a>' : '') +
      '</div></div>' +

      '<aside class="reader-side">' +
      '<div class="side-card"><h3>' + ico('info') + ' ' + t('بطاقة المادة') + '</h3><table class="info-table">' +
      '<tr><th>' + t('رأس المادة') + '</th><td>' + esc(e.head) + '</td></tr>' +
      '<tr><th>' + t('الجزء') + '</th><td>' + t('الجزء') + ' ' + num(e.v) + ' — <bdi>' + esc(D.meta.volumes[e.v - 1].range) + '</bdi></td></tr>' +
      '<tr><th>' + t('رقم المادة') + '</th><td>' + num(e.n) + ' ' + t('من') + ' ' + num(D.entries.filter(function (x) { return x.v === e.v; }).length) + '</td></tr>' +
      '<tr><th>' + t('الحرف') + '</th><td>' + esc(letter) + '</td></tr>' +
      '<tr><th>' + t('عدد الكلمات') + '</th><td>' + num(e.words) + '</td></tr>' +
      '<tr><th>' + t('التصنيف الأساسي') + '</th><td>' + esc(catName(e.primary)) + '</td></tr>' +
      '</table></div>' +
      '<div class="side-card"><h3>' + ico('grid') + ' ' + t('تصنيفات المادة') + '</h3><div class="chip-row">' + cats + '</div></div>' +
      (diseases ? '<div class="side-card"><h3>' + ico('pulse') + ' ' + t('أمراض مذكورة') + '</h3><div class="chip-row">' + diseases + '</div></div>' : '') +
      (related.length ? '<div class="side-card"><h3>' + ico('book') + ' ' + t('مواد ذات صلة') + '</h3><div class="side-links">' +
        related.map(function (x) { return '<a class="side-link" href="#/entry/' + x.id + '">' + esc(x.term) + '<span class="n">' + t('ج') + ' ' + num(x.v) + '</span></a>'; }).join('') + '</div></div>' : '') +
      '</aside></div></div>';
    paint(html, 'browse');
  }

  /* ---------- المفضلة ---------- */
  function paintFavorites() {
    var ids = getFavs();
    var items = ids.map(function (id) { return entryMap[id]; }).filter(Boolean);
    var html = '<div class="container">' +
      '<div class="page-head"><span class="eyebrow">مكتبتك الخاصة</span><h1>المواد المحفوظة</h1>' +
      '<p>' + esc(tf('fav.intro', { n: num(items.length) })) + '</p></div>' +
      (items.length ? '<div class="fav-head"><div class="result-count"><b>' + num(items.length) + '</b> ' + esc(tf(items.length === 1 ? 'fav.one' : 'fav.many')) + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<button class="btn btn-ghost btn-sm" data-action="copy-favs">' + ico('copy') + ' نسخ القائمة</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="export-favs">' + ico('install') + ' تصدير</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="clear-favs">' + ico('trash') + ' مسح الكل</button>' +
        '</div></div>' +
        '<div class="entry-list">' + items.map(function (e) {
          return '<div class="fav-row" id="fav-' + e.id + '"><div class="fav-entry">' + entryCard(e) + '</div>' +
            '<button class="icon-btn fav-del" data-action="unfav" data-id="' + e.id + '" title="إزالة من المفضلة" aria-label="إزالة من المفضلة">' + ico('trash') + '</button></div>';
        }).join('') + '</div>' :
        emptyState('لا مواد محفوظة بعد', 'افتح أي مادة واضغط «احفظ المادة» لتجدها هنا. تعمل المفضلة دون اتصال.', 'bookmark') +
        '<div style="text-align:center"><a class="btn btn-gold" href="#/browse">' + ico('book') + ' ابدأ التصفح</a></div>') +
      '</div>';
    paint(html, 'favorites');
  }
  function downloadFile(name, blob) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.parentNode.removeChild(a); }, 1200);
  }
  function favsText() {
    return getFavs().map(function (id) { return entryMap[id]; }).filter(Boolean).map(function (e) {
      return '### ' + e.term + '\n' + 'الجزء ' + e.v + ' — المادة ' + e.n + '\n\n' + e.text + '\n';
    }).join('\n---\n\n');
  }

  /* ---------- البطاقات التعليمية ---------- */
  var cardState = { deck: 'terms', items: [], i: 0, flipped: false, known: {}, review: {}, done: false };
  function initDeck(deck) {
    cardState.deck = deck;
    cardState.i = 0;
    cardState.flipped = false;
    cardState.known = {};
    cardState.review = {};
    cardState.done = false;
    if (deck === 'diseases') {
      cardState.items = shuffle(D.diseases.filter(function (d) { return d.summary && d.summary.text; })).slice(0, 40);
    } else {
      cardState.items = shuffle(D.entries.filter(function (e) { return e.text.length > 150 && e.term.length > 2; })).slice(0, 40);
    }
  }
  function paintCards() {
    if (!cardState.items.length) initDeck('terms');
    var html = '<div class="container">' +
      '<div class="page-head" style="text-align:center"><span class="eyebrow">مراجعة تفاعلية</span><h1>بطاقات المراجعة</h1>' +
      '<p style="margin-inline:auto">اقلب البطاقة لترى التعريف أو الملخّص، ثم علّم ما تعرفه وراجع ما التبس عليك. بطاقات المصطلحات من المعجم، وبطاقات الأمراض من فهرس الأمراض.</p></div>' +
      '<div class="deck-tabs"><div class="segmented">' +
      '<button class="seg' + (cardState.deck === 'terms' ? ' is-active' : '') + '" data-action="deck" data-deck="terms">' + ico('book') + ' مصطلحات</button>' +
      '<button class="seg' + (cardState.deck === 'diseases' ? ' is-active' : '') + '" data-action="deck" data-deck="diseases">' + ico('pulse') + ' أمراض</button>' +
      '</div></div>' +
      '<div class="flash-layout"><div id="cardsWrap">' + cardsHtml() + '</div></div></div>';
    paint(html, 'cards');
  }
  function cardsHtml() {
    var total = cardState.items.length;
    if (!total) return emptyState('لا بطاقات', 'لا توجد بيانات كافية لبناء البطاقات.', 'cards');
    if (cardState.done) {
      return '<div class="quiz-result"><div class="score">' + num(cardState.i) + ' / ' + num(total) + '</div>' +
        '<h2>أتممت المجموعة</h2><p>' + esc(tf('cards.done', { total: num(total), known: num(Object.keys(cardState.known).length) })) + '</p>' +
        '<div class="flash-actions"><button class="btn btn-gold" data-action="card-restart">' + ico('refresh') + ' ' + t('مجموعة جديدة') + '</button>' +
        '<a class="btn btn-ghost" href="#/quiz">' + ico('play') + ' ' + t('اختبر نفسك') + '</a></div></div>';
    }
    var it = cardState.items[cardState.i];
    var pct = Math.round(cardState.i / total * 100);
    var front, back, link;
    if (cardState.deck === 'diseases') {
      var g = groupMap[it.group] || { name: it.groupName, color: it.groupColor, icon: 'pulse' };
      front = '<div class="flash-kicker">' + t('بطاقة مرض') + '</div><div class="flash-term">' + esc(it.name) + '</div>' +
        '<div class="flash-meta"><span class="chip chip-disease" style="--c:' + it.groupColor + '"><span class="dot"></span>' + esc(groupName(it.group, g.name)) + '</span>' +
        '<span>' + num(it.count) + ' ' + t('ذكرًا') + '</span><span>·</span><span>' + num(it.entryCount) + ' ' + t('مادة') + '</span></div>';
      back = '<div class="flash-back-term">' + esc(it.name) + '</div>' +
        '<div class="flash-back-text"><p>' + esc(it.summary.text) + '</p></div>' +
        '<div class="flash-meta"><span>' + num((it.treatments || []).length) + ' ' + t('علاجًا مرصودًا') + '</span>' +
        '<a class="section-link" href="#/disease/' + it.id + '">' + t('افتح صفحة المرض') + ' ' + ico('next') + '</a></div>';
      link = '#/disease/' + it.id;
    } else {
      var c = cat(it.primary);
      front = '<div class="flash-kicker">' + t('بطاقة مصطلح') + '</div><div class="flash-term">' + esc(it.term) + '</div>' +
        '<div class="flash-meta"><span class="chip chip-cat" style="--c:' + c.color + '"><span class="dot"></span>' + esc(catName(it.primary)) + '</span>' +
        '<span>' + t('الجزء') + ' ' + num(it.v) + '</span><span>·</span><span>' + num(it.words) + ' ' + t('كلمة') + '</span></div>';
      back = '<div class="flash-back-term">' + esc(it.term) + '</div>' +
        '<div class="flash-back-text">' + String(it.text).split(/\n+/).slice(0, 3).map(function (p) {
          return '<p>' + esc(excerpt(p, 330)) + '</p>';
        }).join('') + '</div>' +
        '<div class="flash-meta"><a class="section-link" href="#/entry/' + it.id + '">' + t('افتح المادة كاملة') + ' ' + ico('next') + '</a></div>';
      link = '#/entry/' + it.id;
    }
    return '<div class="flash-progress"><span>' + num(cardState.i + 1) + ' / ' + num(total) + '</span><span class="progress"><i style="width:' + pct + '%"></i></span>' +
      '<span>' + num(Object.keys(cardState.known).length) + ' ' + t('متقَن') + '</span></div>' +
      '<div class="flash' + (cardState.flipped ? ' is-flipped' : '') + '" data-action="flip">' +
      '<div class="flash-inner"><div class="flash-face flash-front">' + front + '<span class="flash-hint">' + t('اضغط لقلب البطاقة') + '</span></div>' +
      '<div class="flash-face flash-back">' + back + '</div></div></div>' +
      '<div class="flash-actions">' +
      '<button class="btn btn-ghost btn-sm" data-action="card-prev"' + (cardState.i === 0 ? ' disabled' : '') + '>' + ico('prev') + ' ' + t('السابق') + '</button>' +
      '<button class="btn btn-teal" data-action="flip">' + ico('refresh') + ' ' + t('اقلب البطاقة') + '</button>' +
      '<button class="btn btn-ghost btn-sm" data-action="card-next">' + t('التالي') + ' ' + ico('next') + '</button></div>' +
      '<div class="flash-actions" style="margin-top:10px">' +
      '<button class="btn btn-gold btn-sm" data-action="card-known">' + ico('check') + ' ' + t('أعرفها') + '</button>' +
      '<button class="btn btn-ghost btn-sm" data-action="card-review">' + ico('bookmark') + ' ' + t('أراجعها') + '</button>' +
      '<button class="btn btn-quiet btn-sm" data-action="card-shuffle">' + ico('shuffle') + ' ' + t('خلط') + '</button></div>' +
      '<div class="flash-counts"><span>' + t('أتقنت: ') + '<b>' + num(Object.keys(cardState.known).length) + '</b></span><span>' + t('للمراجعة: ') + '<span class="bad">' + num(Object.keys(cardState.review).length) + '</span></span></div>';
  }
  function drawCards() {
    var w = $('#cardsWrap');
    if (w) { w.innerHTML = cardsHtml(); localize(w); }
  }

  /* ---------- الاختبار ---------- */
  var quizState = { qs: [], i: 0, score: 0, answered: false, chosen: -1 };
  function blankTerm(text, term) {
    var nq = norm(term).trim();
    if (!nq) return text;
    try { return String(text).replace(arPattern(nq), '▭▭▭'); } catch (e) { return text; }
  }
  function initQuiz() {
    quizState = { qs: [], i: 0, score: 0, answered: false, chosen: -1 };
    var pool = shuffle(D.entries.filter(function (e) {
      return e.text.length > 90 && e.term.length >= 3 && e.term.length <= 28 && norm(e.text).length > 70;
    }));
    for (var p = 0; p < pool.length && quizState.qs.length < 10; p++) {
      var e = pool[p];
      var opts = [], used = {};
      function addOpt(t) {
        var n = norm(t || '').trim();
        if (!n || used[n] || opts.length >= 4) return;
        used[n] = 1;
        opts.push(String(t).trim());
      }
      addOpt(e.term);
      var same = shuffle(D.entries.filter(function (x) { return x.letter === e.letter && norm(x.term) !== norm(e.term); }));
      for (var s = 0; s < same.length && opts.length < 4; s++) addOpt(same[s].term);
      while (opts.length < 4) addOpt(D.entries[Math.floor(Math.random() * D.entries.length)].term);
      if (opts.length < 4) continue;
      var correct = opts[0];
      for (var k = 1; k < opts.length; k++) { if (norm(opts[k]) === norm(e.term)) { correct = opts[k]; } }
      var shuffled = shuffle(opts);
      quizState.qs.push({
        e: e,
        options: shuffled,
        correct: shuffled.findIndex(function (t) { return norm(t) === norm(e.term); })
      });
    }
  }
  function paintQuiz() {
    if (!quizState.qs.length) initQuiz();
    var html = '<div class="container">' +
      '<div class="page-head" style="text-align:center"><span class="eyebrow">اختبر معرفتك</span><h1>اختبار المعجم</h1>' +
      '<p style="margin-inline:auto">عشر أسئلة: أمامك تعريف من الكتاب، فاختر المصطلح الصحيح. التشكيل لا يؤثر في المطابقة.</p></div>' +
      '<div class="quiz-card" id="quizWrap">' + quizHtml() + '</div>' +
      '<div style="text-align:center;margin-top:18px"><a class="section-link" href="#/cards">' + ico('cards') + ' راجع البطاقات أولًا</a></div></div>';
    paint(html, 'cards');
  }
  function quizHtml() {
    var total = quizState.qs.length;
    if (!total) return emptyState('تعذّر بناء الاختبار', 'لا توجد مواد كافية.', 'pulse');
    if (quizState.i >= total) {
      var pct = quizState.score / total;
      var msg = pct >= 0.9 ? 'ممتاز! معرفة دقيقة بالمعجم ومصطلحاته.' :
        pct >= 0.7 ? 'جيد جدًا، بقيت بعض المصطلحات تحتاج مراجعة.' :
        pct >= 0.5 ? 'مقبول، راجع بطاقات المصطلحات ثم أعد المحاولة.' :
        'تحتاج مراجعة؛ ابدأ ببطاقات المصطلحات ثم عُد للاختبار.';
      return '<div class="quiz-result"><div class="score">' + num(quizState.score) + ' / ' + num(total) + '</div>' +
        '<h2>نتيجة الاختبار</h2><p>' + t(msg) + '</p>' +
        '<div class="flash-actions"><button class="btn btn-gold" data-action="quiz-restart">' + ico('refresh') + ' ' + t('اختبار جديد') + '</button>' +
        '<a class="btn btn-ghost" href="#/cards">' + ico('cards') + ' ' + t('البطاقات') + '</a></div></div>';
    }
    var q = quizState.qs[quizState.i];
    var letters = ['أ', 'ب', 'ج', 'د'];
    var options = q.options.map(function (t, i) {
      var cls = 'quiz-option';
      if (quizState.answered) {
        if (i === q.correct) cls += ' is-correct';
        else if (i === quizState.chosen) cls += ' is-wrong';
      }
      return '<button class="' + cls + '" data-action="quiz-answer" data-i="' + i + '"' + (quizState.answered ? ' disabled' : '') + '>' +
        '<span class="key">' + letters[i] + '</span><span>' + esc(t) + '</span>' +
        (quizState.answered && i === q.correct ? ico('check') : '') + '</button>';
    }).join('');
    var qtext = esc(excerpt(blankTerm(q.e.text, q.e.term), 260)).replace(/▭▭▭/g, '<span class="blank" role="img" aria-label="فراغ"></span>');
    var feedback = '';
    if (quizState.answered) {
      var ok = quizState.chosen === q.correct;
      feedback = '<div class="quiz-feedback ' + (ok ? 'ok' : 'no') + '">' + ico(ok ? 'check' : 'info') +
        (ok ? t('إجابة صحيحة — أحسنت.') : esc(tf('quiz.correct', { a: q.options[q.correct] }))) + '</div>';
    }
    return '<div class="quiz-top"><span class="quiz-step">' + esc(tf('quiz.step', { i: num(quizState.i + 1), total: num(total) })) + '</span>' +
      '<span class="progress"><i style="width:' + Math.round(quizState.i / total * 100) + '%"></i></span>' +
      '<span class="quiz-score">' + num(quizState.score) + ' ' + t('نقطة') + '</span></div>' +
      '<div class="quiz-q"><span class="q-label">أي مادة يطابق هذا التعريف؟</span>' + qtext + '</div>' +
      '<div class="quiz-options">' + options + '</div>' + feedback +
      '<div class="quiz-foot">' + (quizState.answered ? '<button class="btn btn-gold" data-action="quiz-next">' + t(quizState.i + 1 >= total ? 'عرض النتيجة' : 'السؤال التالي') + ' ' + ico('next') + '</button>' : '') + '</div>';
  }
  function drawQuiz() {
    var w = $('#quizWrap');
    if (w) { w.innerHTML = quizHtml(); localize(w); }
  }

  /* ---------- المؤلف ---------- */
  function paintAuthor() {
    var AU = window.KITAB_AUTHOR || {};
    var a = isFr() ? AU.fr : AU.ar;
    if (!a || !a.title) { paintNotFound(isFr() ? 'Le contenu de la page auteur est indisponible.' : 'محتوى صفحة المؤلف غير متاح.'); return; }
    var s = D.stats;
    var facts = a.facts.map(function (r) {
      return '<tr><th>' + esc(r.k) + '</th><td>' + esc(r.v) + '</td></tr>';
    }).join('');
    var intro = a.intro.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
    var timeline = a.timeline.map(function (st) {
      return '<div class="author-stop">' +
        '<div class="author-when">' + esc(st.when) + '</div>' +
        '<h3>' + esc(st.title) + ' <span class="author-place">· ' + esc(st.place) + '</span></h3>' +
        '<p>' + esc(st.text) + '</p></div>';
    }).join('');
    var book = a.bookParagraphs.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
    var features = a.bookFeatures.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('');
    var quotes = a.quotes.map(function (q) {
      return '<figure class="author-quote">' +
        '<blockquote' + (q.original ? '' : ' class="ar"') + '>' + esc(q.text) + '</blockquote>' +
        (q.original ? '<p class="author-quote-orig ar" lang="ar" dir="rtl">' + esc(q.original) + '</p>' : '') +
        '<figcaption>' + esc(q.source) + '</figcaption></figure>';
    }).join('');
    var works = a.works.map(function (w) {
      return '<div class="author-work"><h3>' + esc(w.title) + '</h3><p>' + esc(w.note) + '</p></div>';
    }).join('');
    var note = a.noteParagraphs.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
    var sources = a.sources.map(function (src) {
      return '<a class="source-item" href="' + esc(src.url) + '" target="_blank" rel="noopener">' + ico('external') +
        '<span>' + esc(src.label) + '</span><span class="meta">' + esc(src.meta) + '</span></a>';
    }).join('');
    var bookStats = '<div class="author-book-stats">' +
      '<div><b>' + num(s.entries) + '</b><span>' + esc(a.bookStats.entries) + '</span></div>' +
      '<div><b>' + num(s.volumes) + '</b><span>' + esc(a.bookStats.volumes) + '</span></div>' +
      '<div><b>' + num(s.pages) + '</b><span>' + esc(a.bookStats.pages) + '</span></div>' +
      '<div><b>' + num(s.diseases) + '</b><span>' + esc(a.bookStats.diseases) + '</span></div>' +
      '</div>';

    var html = '<div class="container author-page">' +
      '<section class="author-hero">' +
        '<div class="author-medallion" aria-hidden="true">' + esc(a.monogram) + '</div>' +
        '<div class="author-hero-body">' +
          '<span class="eyebrow">' + esc(a.eyebrow) + '</span>' +
          '<h1>' + esc(a.title) + '</h1>' +
          '<p class="author-sub">' + esc(a.subtitle) + '</p>' +
          '<p class="author-lead">' + esc(a.lead) + '</p>' +
          '<div class="author-roles">' + a.roles.map(function (r) { return '<span class="author-role">' + esc(r) + '</span>'; }).join('') + '</div>' +
        '</div>' +
      '</section>' +

      '<div class="author-cols">' +
        '<section class="about-card author-intro"><h2>' + esc(a.introTitle) + '</h2>' + intro + '</section>' +
        '<aside class="about-card author-facts"><h2>' + esc(a.factsTitle) + '</h2><table class="info-table">' + facts + '</table></aside>' +
      '</div>' +

      '<section class="about-card author-section"><h2>' + esc(a.timelineTitle) + '</h2>' +
        '<p class="author-note-line">' + ico('info') + ' ' + esc(a.timelineNote) + '</p>' +
        '<div class="author-timeline">' + timeline + '</div></section>' +

      '<section class="about-card author-section"><h2>' + esc(a.bookTitle) + '</h2>' +
        '<p class="author-book-lead">' + esc(a.bookLead) + '</p>' +
        '<div class="author-book-grid">' +
          '<div class="author-book-text">' + book + '</div>' +
          '<div class="author-book-side">' +
            '<ul class="author-features">' + features + '</ul>' + bookStats +
            '<div class="author-cta">' +
              '<a class="btn btn-gold btn-sm" href="#/browse">' + ico('book') + ' ' + esc(a.browseCta) + '</a>' +
              '<a class="btn btn-ghost btn-sm" href="#/about">' + ico('info') + ' ' + esc(a.aboutCta) + '</a>' +
            '</div>' +
          '</div>' +
        '</div></section>' +

      '<section class="about-card author-section"><h2>' + esc(a.quotesTitle) + '</h2>' +
        '<div class="author-quotes">' + quotes + '</div></section>' +

      '<div class="author-cols author-cols-even">' +
        '<section class="about-card"><h2>' + esc(a.legacyTitle) + '</h2><p>' + esc(a.legacyText) + '</p></section>' +
        '<section class="about-card"><h2>' + esc(a.worksTitle) + '</h2>' + works +
          '<p class="small muted" style="margin-top:10px">' + esc(a.worksNote) + '</p></section>' +
      '</div>' +

      '<section class="about-card author-section author-doc-note"><h2>' + ico('info') + ' ' + esc(a.noteTitle) + '</h2>' + note + '</section>' +

      '<section class="about-card author-section"><h2>' + esc(a.sourcesTitle) + '</h2>' +
        '<p>' + esc(a.sourcesIntro) + '</p><div class="source-list author-sources">' + sources + '</div></section>' +
      '</div>';
    paint(html, 'author');
  }

  /* ---------- حول التطبيق ---------- */
  function paintAbout() {
    var m = D.meta, s = D.stats;
    var html = '<div class="container">' +
      '<div class="page-head"><span class="eyebrow">عن التطبيق</span><h1>كتاب الماء — قراءة منهجية</h1>' +
      '<p>تطبيق تفاعلي لمعجم «كتاب الماء» في الأدوية والأمراض والعلل، مع تصنيف موضوعي للمحتوى والمصطلحات، واستخراج الأمراض وعلاجاتها، وبحث عربي ذكي، وعمل كامل دون اتصال.</p></div>' +
      '<div class="about-grid">' +
      '<div class="about-card"><h2>الكتاب</h2><table class="info-table">' +
      '<tr><th>العنوان</th><td>' + esc(m.title) + '</td></tr>' +
      '<tr><th>الوصف</th><td>' + esc(m.subtitle) + '</td></tr>' +
      '<tr><th>المؤلف</th><td>' + esc(m.author) + ' — <a class="inline-link" href="#/author">' + t('السيرة والنبذة') + '</a></td></tr>' +
      '<tr><th>الوفاة</th><td>' + (isFr() ? num(parseInt(m.died, 10) || 0) + ' H' : esc(m.died)) + '</td></tr>' +
      '<tr><th>المحقّق</th><td>' + esc(m.editor) + '</td></tr>' +
      '<tr><th>الناشر</th><td>' + t('وزارة التراث القومي والثقافة — سلطنة عمان') + '</td></tr>' +
      '<tr><th>الأجزاء</th><td>' + esc(tf('about.volumesLine', { v: num(s.volumes), p: num(s.pages) })) + '</td></tr>' +
      '</table><p class="ar" style="margin-top:12px">' + esc(m.description) + '</p></div>' +

      '<div class="about-card"><h2>المصادر</h2><p>النص المحقّق من مكتبة رافد، والروابط الأصلية للأجزاء الثلاثة:</p>' +
      '<div class="source-list" style="margin-top:10px">' + m.volumes.map(function (v) {
        return '<a class="source-item" href="' + v.link + '" target="_blank" rel="noopener">' + ico('external') +
          '<span>' + esc(t(v.label)) + ' — <bdi>' + esc(v.range) + '</bdi></span><span class="meta">' + num(v.pages) + ' ' + t('صفحة') + '</span></a>';
      }).join('') +
      '<a class="source-item" href="https://books.rafed.net" target="_blank" rel="noopener">' + ico('external') + '<span>مكتبة رافد</span><span class="meta">books.rafed.net</span></a></div>' +
      '<p class="small muted ar" style="margin-top:10px">' + esc(m.licenseNote) + '</p></div>' +

      '<div class="about-card"><h2>أرقام التطبيق</h2>' +
      '<div class="stats" style="margin-top:8px;grid-template-columns:repeat(2,1fr)">' +
      '<div class="stat"><div class="stat-value">' + num(s.entries) + '</div><div class="stat-label">مادة</div></div>' +
      '<div class="stat"><div class="stat-value">' + num(s.words) + '</div><div class="stat-label">كلمة</div></div>' +
      '<div class="stat"><div class="stat-value">' + num(s.diseases) + '</div><div class="stat-label">مرضًا</div></div>' +
      '<div class="stat"><div class="stat-value">' + num(s.treatments) + '</div><div class="stat-label">علاجًا</div></div>' +
      '</div><p class="small muted" style="margin-top:10px">' + esc(tf('about.statsLine', { m: num(s.diseaseMentions), c: num(s.categories) })) + '</p></div>' +

      '<div class="about-card" style="grid-column:1/-1"><h2>منهج التصنيف والاستخراج</h2>' +
      '<div class="method-list">' +
      methodItem('استخراج النص:', tf('about.method1')) +
      methodItem('تقطيع المعجم:', tf('about.method2', { n: num(s.entries) })) +
      methodItem('التصنيف الموضوعي:', tf('about.method3')) +
      methodItem('استخراج الأمراض:', tf('about.method4', { n: num(s.diseases) })) +
      methodItem('استخراج العلاجات:', tf('about.method5')) +
      methodItem('البحث:', tf('about.method6')) +
      methodItem('الحدود:', tf('about.method7')) +
      '</div></div>' +

      '<div class="about-card"><h2>توزيع التصنيفات</h2><div class="source-list">' + D.categories.map(function (c) {
        return '<a class="source-item" href="#/category/' + c.id + '">' + ico(c.icon) + '<span>' + esc(catName(c.id)) + '</span><span class="meta">' + num(catAll[c.id] || 0) + ' ' + t('مادة') + '</span></a>';
      }).join('') + '</div></div>' +

      '<div class="about-card"><h2>تطبيق ويب تقدمي</h2><p>يعمل التطبيق دون اتصال بعد الزيارة الأولى، ويمكن تثبيته على الشاشة الرئيسية. البيانات محفوظة محليًا، والمفضلة تُخزَّن في متصفحك ولا تُرسل إلى أي خادم.</p>' +
      '<div class="flash-actions" style="justify-content:flex-start;margin-top:14px">' +
      '<button class="btn btn-gold btn-sm" data-action="install">' + ico('install') + ' ' + t('تثبيت التطبيق') + '</button>' +
      '<button class="btn btn-ghost btn-sm" data-action="export-data">' + ico('install') + ' ' + t('تنزيل البيانات JSON') + '</button>' +
      '</div><p class="small muted" style="margin-top:12px">' + esc(tf('about.version', { y: esc(String(m.built)) })) + '</p></div>' +

      '<div class="about-card" style="grid-column:1/-1"><div class="disclaimer">' + ico('info') + '<div><b>' + t('تنبيه طبي:') + '</b> ' + esc(isFr() ? tf('disclaimer.body') : m.disclaimer) + '</div></div></div>' +
      '</div></div>';
    paint(html, 'about');
  }

  function methodItem(label, text) {
    return '<div class="method-item"><b>' + t(label) + '</b> ' + esc(text) + '</div>';
  }

  function paintNotFound(msg) {
    var html = '<div class="container">' + '<div style="padding-top:50px">' +
      emptyState('لم نجد الصفحة', msg || 'الرابط غير صحيح أو أن المادة غير موجودة.', 'search') +
      '<div style="text-align:center"><a class="btn btn-gold" href="#/">' + ico('home') + ' العودة إلى الرئيسية</a></div></div></div>';
    paint(html, 'home');
  }

  /* ---------- الهيكل والتوجيه ---------- */
  function paint(html, nav, after) {
    viewEl.innerHTML = html;
    $$('[data-nav]').forEach(function (a) {
      a.classList.toggle('is-active', a.getAttribute('data-nav') === nav);
    });
    if (after) after();
    localize(document.body);
    window.scrollTo(0, 0);
  }

  function parseRoute() {
    var h = location.hash || '#/';
    var raw = h.replace(/^#\/?/, '');
    var qi = raw.indexOf('?');
    var path = qi >= 0 ? raw.slice(0, qi) : raw;
    var qs = qi >= 0 ? raw.slice(qi + 1) : '';
    var parts = path.split('/').filter(Boolean).map(function (p) {
      try { return decodeURIComponent(p); } catch (e) { return p; }
    });
    return { parts: parts, q: new URLSearchParams(qs) };
  }

  function route() {
    var r = parseRoute();
    var root = r.parts[0] || 'home';
    var title = tf('doc.title');
    if (root === 'browse') { paintBrowse(r.q); title = tf('title.browse'); }
    else if (root === 'search') { paintSearch(r.q); title = tf('title.search'); }
    else if (root === 'categories') { paintCategories(); title = tf('title.categories'); }
    else if (root === 'category') {
      var c = catMap[r.parts[1]];
      paintCategory(r.parts[1]);
      title = tf('title.category', { name: c ? catName(c.id) : t('التصنيف') });
    }
    else if (root === 'diseases') { paintDiseases(r.q); title = tf('title.diseases'); }
    else if (root === 'disease') {
      var d = disMap[r.parts[1]];
      paintDisease(r.parts[1]);
      title = tf('title.disease', { name: d ? d.name : t('الأمراض') });
    }
    else if (root === 'entry') {
      var e = entryMap[r.parts[1]];
      paintEntry(r.parts[1]);
      title = tf('title.entry', { name: e ? e.term : t('المادة') });
    }
    else if (root === 'favorites') { paintFavorites(); title = tf('title.favorites'); }
    else if (root === 'cards') { paintCards(); title = tf('title.cards'); }
    else if (root === 'quiz') { paintQuiz(); title = tf('title.quiz'); }
    else if (root === 'about') { paintAbout(); title = tf('title.about'); }
    else if (root === 'author') { paintAuthor(); title = tf('title.author'); }
    else if (root === 'home' || root === '') { paintHome(); }
    else { paintNotFound('هذا المسار غير معروف.'); title = tf('title.notfound'); }
    document.title = title;
    updatePagenav();
  }

  /* ---------- الإعدادات والوضع ---------- */
  function initLang() {
    document.documentElement.lang = isFr() ? 'fr' : 'ar';
    document.documentElement.dir = isFr() ? 'ltr' : 'rtl';
    document.documentElement.classList.toggle('lang-fr', isFr());
    var lb = $('#langBtn');
    if (lb) {
      lb.textContent = isFr() ? 'ع' : 'FR';
      var label = isFr() ? 'التبديل إلى العربية' : 'التبديل إلى الفرنسية';
      lb.setAttribute('title', t(label));
      lb.setAttribute('aria-label', t(label));
    }
  }
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#100f0d' : '#0c3f3a');
    var use = document.querySelector('#themeIcon use');
    if (use) use.setAttribute('href', theme === 'dark' ? '#i-sun' : '#i-moon');
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    applyTheme(saved === 'dark' ? 'dark' : 'light');
  }
  var readerSize = 1.28;
  function applyReaderSize(announce) {
    document.documentElement.style.setProperty('--reader-size', readerSize + 'rem');
    try { localStorage.setItem(SIZE_KEY, String(readerSize)); } catch (e) {}
    if (announce) toast(tf('toast.font', { pct: num(Math.round(readerSize * 100)) + (isFr() ? ' %' : '٪') }));
  }
  var deferredPrompt = null;
  function updateInstallBtn() {
    var b = $('#installBtn');
    if (b) { b.hidden = false; b.classList.toggle('is-on', !!deferredPrompt); }
  }
  var canForward = 0;
  function updatePagenav() {
    var f = $('#fwdBtn');
    if (f) f.disabled = canForward <= 0;
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener('click', function (ev) {
    var qel = ev.target.closest('[data-q]');
    if (qel) {
      var val = qel.getAttribute('data-q');
      var inp = $('#searchInput');
      if (inp) { inp.value = val; sstate.q = val; syncSearchUrl(); drawSearch(); }
      else { location.hash = '#/search?q=' + encodeURIComponent(val); }
      return;
    }
    var el = ev.target.closest('[data-action]');
    if (!el) return;
    var action = el.getAttribute('data-action');
    if (action === 'flip' && ev.target.closest('a')) return;

    if (action === 'theme') {
      var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      applyTheme(cur === 'dark' ? 'light' : 'dark');
    } else if (action === 'lang') {
      try { localStorage.setItem(LANG_KEY, isFr() ? 'ar' : 'fr'); } catch (e) {}
      location.reload();
    } else if (action === 'back') {
      canForward++;
      updatePagenav();
      history.back();
    } else if (action === 'forward') {
      if (canForward > 0) {
        canForward--;
        updatePagenav();
        history.forward();
      }
    } else if (action === 'install') {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () { deferredPrompt = null; updateInstallBtn(); });
      } else {
        toast('لتثبيت التطبيق استخدم قائمة المتصفح: تثبيت / إضافة إلى الشاشة الرئيسية');
      }
    } else if (action === 'share-app') {
      var appUrl = location.href.split('#')[0];
      var shareData = { title: tf('share.app'), text: tf('share.text'), url: appUrl };
      if (navigator.share) navigator.share(shareData).catch(function () {});
      else copyText(appUrl);
    } else if (action === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (action === 'random-entry') {
      var pool = D.entries.filter(function (e) { return e.text.length > 260 && e.term.length > 2; });
      var e2 = pool[Math.floor(Math.random() * pool.length)];
      location.hash = '#/entry/' + e2.id;
    } else if (action === 'loadmore') {
      if (LIST && LIST.el && document.contains(LIST.el)) {
        LIST.shown = Math.min(LIST.items.length, LIST.shown + LIST.step);
        drawList();
      }
    } else if (action === 'favorite') {
      var id = el.getAttribute('data-id');
      var now = toggleFav(id);
      el.classList.toggle('is-on', now);
      el.innerHTML = ico(now ? 'check' : 'bookmark') + '<span>' + t(now ? 'في المفضلة' : 'احفظ المادة') + '</span>';
      toast(now ? 'أُضيفت المادة إلى المفضلة' : 'أُزيلت المادة من المفضلة');
    } else if (action === 'unfav') {
      toggleFav(el.getAttribute('data-id'));
      paintFavorites();
      toast('أُزيلت المادة من المفضلة');
    } else if (action === 'clear-favs') {
      if (getFavs().length && window.confirm(t('هل تريد مسح كل المواد المحفوظة؟'))) {
        setFavs([]); paintFavorites(); toast('مُسحت المفضلة');
      }
    } else if (action === 'copy-text') {
      copyText(el.getAttribute('data-text') || '');
    } else if (action === 'copy-favs') {
      var txt = favsText();
      if (txt) copyText(txt); else toast('لا توجد مواد محفوظة');
    } else if (action === 'export-favs') {
      var ft = favsText();
      if (!ft) return toast('لا توجد مواد محفوظة');
      downloadFile('kitab-al-ma-favorites.md', new Blob(['# كتاب الماء — المواد المفضلة\n\n' + ft], { type: 'text/markdown;charset=utf-8' }));
    } else if (action === 'export-data') {
      downloadFile('kitab-al-ma-data.json', new Blob([JSON.stringify(D)], { type: 'application/json;charset=utf-8' }));
      toast('جارٍ تنزيل بيانات التطبيق');
    } else if (action === 'share-entry') {
      var se = entryMap[el.getAttribute('data-id')];
      if (!se) return;
      var url = location.href.split('#')[0] + '#/entry/' + se.id;
      if (navigator.share) {
        navigator.share({ title: tf('share.entry', { term: se.term }), text: excerpt(se.text, 140), url: url }).catch(function () {});
      } else copyText(url);
    } else if (action === 'print') {
      window.print();
    } else if (action === 'font-inc' || action === 'font-dec') {
      readerSize = Math.min(1.85, Math.max(1.02, readerSize + (action === 'font-inc' ? 0.08 : -0.08)));
      applyReaderSize(true);
    } else if (action === 'do-search') {
      var si = $('#searchInput');
      if (si) { sstate.q = si.value; syncSearchUrl(); drawSearch(); }
    } else if (action === 'deck') {
      initDeck(el.getAttribute('data-deck'));
      paintCards();
    } else if (action === 'flip') {
      cardState.flipped = !cardState.flipped;
      drawCards();
    } else if (action === 'card-known' || action === 'card-review') {
      var it = cardState.items[cardState.i];
      if (it) {
        if (action === 'card-known') cardState.known[it.id] = 1;
        else cardState.review[it.id] = 1;
      }
      cardState.i++;
      cardState.flipped = false;
      if (cardState.i >= cardState.items.length) cardState.done = true;
      drawCards();
    } else if (action === 'card-next') {
      if (cardState.i < cardState.items.length - 1) cardState.i++;
      cardState.flipped = false;
      drawCards();
    } else if (action === 'card-prev') {
      if (cardState.i > 0) cardState.i--;
      cardState.flipped = false;
      drawCards();
    } else if (action === 'card-shuffle') {
      cardState.items = shuffle(cardState.items);
      cardState.i = 0; cardState.flipped = false; cardState.done = false;
      drawCards();
    } else if (action === 'card-restart') {
      initDeck(cardState.deck);
      drawCards();
    } else if (action === 'quiz-answer') {
      if (quizState.answered) return;
      var idx = parseInt(el.getAttribute('data-i'), 10);
      quizState.chosen = idx;
      quizState.answered = true;
      if (idx === quizState.qs[quizState.i].correct) quizState.score++;
      drawQuiz();
    } else if (action === 'quiz-next') {
      quizState.i++;
      quizState.answered = false;
      quizState.chosen = -1;
      drawQuiz();
    } else if (action === 'quiz-restart') {
      initQuiz();
      drawQuiz();
    }
    localize(viewEl);
  });

  document.addEventListener('keydown', function (ev) {
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (ev.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) {
      ev.preventDefault();
      var inp = $('#searchInput') || $('#browseQ') || $('#diseaseQ');
      if (inp) inp.focus();
      else location.hash = '#/search';
    }
    if (ev.key === 'Escape' && document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });

  window.addEventListener('hashchange', route);
  window.addEventListener('online', function () { var b = $('#offlineBar'); if (b) b.hidden = true; });
  window.addEventListener('offline', function () { var b = $('#offlineBar'); if (b) b.hidden = false; });
  window.addEventListener('beforeinstallprompt', function (ev) {
    ev.preventDefault();
    deferredPrompt = ev;
    updateInstallBtn();
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    updateInstallBtn();
    toast('تم تثبيت التطبيق');
  });

  /* ---------- التشغيل ---------- */
  initTheme();
  initLang();
  try { var savedSize = parseFloat(localStorage.getItem(SIZE_KEY) || ''); if (savedSize >= 1 && savedSize <= 1.9) readerSize = savedSize; } catch (e) {}
  applyReaderSize(false);
  if (!navigator.onLine) { var ob = $('#offlineBar'); if (ob) ob.hidden = false; }
  updateInstallBtn();
  updatePagenav();
  route();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
