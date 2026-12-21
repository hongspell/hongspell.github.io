(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var STORAGE_KEY = 'hongspell-lang';
  var currentLang = 'en';
  var filters = [];

  function normLang(v) {
    return v === 'en' || v === 'zh' ? v : null;
  }

  function readStored() {
    try { return normLang(localStorage.getItem(STORAGE_KEY)); } catch (e) { return null; }
  }

  function store(lang) {
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
  }

  function queryLang() {
    try { return normLang(new URLSearchParams(window.location.search).get('lang')); } catch (e) { return null; }
  }

  function applyLang(lang, persist) {
    lang = normLang(lang) || 'en';
    currentLang = lang;
    root.lang = lang === 'zh' ? 'zh-CN' : 'en';
    var body = doc.body;
    if (body) {
      var t = lang === 'zh' ? body.getAttribute('data-title-zh') : body.getAttribute('data-title-en');
      if (t) doc.title = t;
    }
    var btn = doc.getElementById('lang-toggle');
    if (btn) {
      btn.textContent = lang === 'zh' ? 'EN' : '中文';
      btn.setAttribute('aria-label', lang === 'zh' ? 'Switch to English' : '切换到中文');
    }
    if (persist) store(lang);
    filters.forEach(function (f) {
      f.renderPills();
      f.update();
    });
  }

  window.__setLang = function (lang) {
    applyLang(lang, true);
  };

  function splitList(s) {
    if (!s) return [];
    return s.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function makePill(enLabel, zhLabel) {
    var b = doc.createElement('button');
    b.type = 'button';
    b.className = 'pill';
    b.setAttribute('aria-pressed', 'false');
    var en = doc.createElement('span');
    en.setAttribute('lang', 'en');
    en.textContent = enLabel;
    var zh = doc.createElement('span');
    zh.setAttribute('lang', 'zh-CN');
    zh.textContent = zhLabel;
    b.appendChild(en);
    b.appendChild(zh);
    return b;
  }

  function initFilter(el) {
    var input = el.querySelector('[data-filter-search]');
    var tagBox = el.querySelector('[data-filter-tags]');
    var countEl = el.querySelector('[data-filter-count]');
    var emptyEl = el.querySelector('[data-filter-empty]');
    var cards = Array.prototype.slice.call(el.querySelectorAll('[data-card]'));
    var active = '';
    var query = '';
    var tagMap = {}; // key -> zh label
    var order = [];

    cards.forEach(function (c) {
      var en = splitList(c.getAttribute('data-tags'));
      var zh = splitList(c.getAttribute('data-tags-zh'));
      en.forEach(function (t, i) {
        var key = t.toLowerCase();
        if (!(key in tagMap)) {
          tagMap[key] = { en: t, zh: zh[i] || t };
          order.push(key);
        }
      });
      c.__tags = en.map(function (t) { return t.toLowerCase(); });
      c.__hay = ((c.getAttribute('data-search') || '') + ' ' + (c.textContent || '')).toLowerCase();
    });

    function renderPills() {
      if (!tagBox) return;
      tagBox.textContent = '';
      var all = makePill('All', '全部');
      all.setAttribute('data-tag', '');
      tagBox.appendChild(all);
      order.forEach(function (key) {
        var p = makePill(tagMap[key].en, tagMap[key].zh);
        p.setAttribute('data-tag', key);
        tagBox.appendChild(p);
      });
      syncPressed();
    }

    function syncPressed() {
      if (!tagBox) return;
      Array.prototype.forEach.call(tagBox.querySelectorAll('button.pill'), function (b) {
        var on = (b.getAttribute('data-tag') || '') === active;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.classList.toggle('active', on);
      });
    }

    function update() {
      var q = query.trim().toLowerCase();
      var n = 0;
      cards.forEach(function (c) {
        var okTag = !active || c.__tags.indexOf(active) !== -1;
        var okQ = !q || c.__hay.indexOf(q) !== -1;
        var show = okTag && okQ;
        c.hidden = !show;
        if (show) n++;
      });
      if (countEl) {
        var tpl = countEl.getAttribute(currentLang === 'zh' ? 'data-count-zh' : 'data-count-en') || '{n}';
        countEl.textContent = tpl.replace('{n}', n);
      }
      if (emptyEl) emptyEl.hidden = n !== 0;
    }

    if (tagBox) {
      tagBox.addEventListener('click', function (e) {
        var t = e.target;
        var b = t && t.closest ? t.closest('button.pill') : null;
        if (!b || !tagBox.contains(b)) return;
        active = b.getAttribute('data-tag') || '';
        syncPressed();
        update();
      });
    }

    if (input) {
      input.addEventListener('input', function () {
        query = input.value || '';
        update();
      });
      query = input.value || '';
    }

    filters.push({ renderPills: renderPills, update: update });
    renderPills();
    update();
  }

  function initReveal() {
    var els = Array.prototype.slice.call(doc.querySelectorAll('.rv'));
    if (!els.length) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach(function (e) { e.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    els.forEach(function (e) { io.observe(e); });
  }

  function init() {
    Array.prototype.forEach.call(doc.querySelectorAll('[data-filter-root]'), initFilter);

    var btn = doc.getElementById('lang-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        applyLang(currentLang === 'en' ? 'zh' : 'en', true);
      });
    }

    var initial = queryLang() || readStored() || 'en';
    applyLang(initial, false);

    initReveal();

    var y = new Date().getFullYear();
    Array.prototype.forEach.call(doc.querySelectorAll('[data-year]'), function (e) {
      e.textContent = y;
    });
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
