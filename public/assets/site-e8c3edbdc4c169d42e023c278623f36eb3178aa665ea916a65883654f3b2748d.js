// Public site behaviour, no dependencies. Written in ES5 on purpose:
// the asset pipeline compresses with Uglifier. Every page reads fine without it.
(function () {
  'use strict';

  var root = document.documentElement;

  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) {
    try {
      if (value === null) { localStorage.removeItem(key); } else { localStorage.setItem(key, value); }
    } catch (e) { /* private mode: keep working without memory */ }
  }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function one(selector, scope) { return (scope || document).querySelector(selector); }
  function all(selector, scope) { return (scope || document).querySelectorAll(selector); }
  function digits(n) {
    return root.lang === 'ar' ? String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(d); }) : String(n);
  }

  // ---- Text size and night mode
  function readingTools() {
    var MIN = 20, MAX = 42;
    function resize(step) {
      var now = parseInt(getComputedStyle(root).getPropertyValue('--reading'), 10) || 26;
      var next = Math.max(MIN, Math.min(MAX, now + step));
      root.style.setProperty('--reading', next + 'px');
      write('reading-size', next);
    }
    each(all('[data-resize]'), function (button) {
      button.addEventListener('click', function () { resize(parseInt(button.getAttribute('data-resize'), 10)); });
    });
    each(all('[data-night-toggle]'), function (button) {
      function show() { button.setAttribute('aria-pressed', root.getAttribute('data-night') === 'on'); }
      show();
      button.addEventListener('click', function () {
        var on = root.getAttribute('data-night') !== 'on';
        if (on) { root.setAttribute('data-night', 'on'); } else { root.removeAttribute('data-night'); }
        write('night', on ? 'on' : null);
        show();
      });
    });
  }

  // ---- Recording: the player loads only when asked for
  function player() {
    var button = one('[data-listen]');
    var box = one('[data-player]');
    if (!button || !box) { return; }
    var label = one('[data-listen-label]', button);
    var soundCloud = button.getAttribute('data-source') === 'sound_cloud';
    var widget = null;
    button.setAttribute('role', 'button');
    showPlaying(false);

    function showPlaying(playing) {
      button.setAttribute('aria-pressed', playing);
      label.textContent = button.getAttribute(playing ? 'data-stop-label' : 'data-play-label');
    }
    function openFrame() {
      var frame = document.createElement('iframe');
      frame.src = button.getAttribute('data-listen');
      frame.title = button.getAttribute('data-title');
      frame.setAttribute('allow', 'autoplay; encrypted-media; fullscreen');
      frame.setAttribute('allowfullscreen', '');
      box.appendChild(frame);
      box.hidden = false;
      return frame;
    }
    // SoundCloud is driven through its Widget API: that skips the "Play on
    // SoundCloud" prompt phones get, and tells us when sound really starts.
    // If the browser refuses to start it, the player stays there to be tapped.
    function startSoundCloud() {
      var frame = openFrame();
      var script = document.createElement('script');
      button.setAttribute('aria-busy', 'true');
      script.src = 'https://w.soundcloud.com/player/api.js';
      script.onerror = function () { button.removeAttribute('aria-busy'); };
      script.onload = function () {
        var events = window.SC.Widget.Events;
        widget = window.SC.Widget(frame);
        widget.bind(events.READY, function () {
          button.removeAttribute('aria-busy');
          widget.play();
        });
        widget.bind(events.PLAY, function () { showPlaying(true); });
        widget.bind(events.PAUSE, function () { showPlaying(false); });
        widget.bind(events.FINISH, function () { showPlaying(false); });
      };
      document.head.appendChild(script);
    }
    function toggleVideo() {
      var opening = box.hidden;
      box.innerHTML = '';
      if (opening) { openFrame(); } else { box.hidden = true; }
      showPlaying(opening);
    }
    function press(event) {
      event.preventDefault();
      if (!soundCloud) { toggleVideo(); }
      else if (widget) { if (button.getAttribute('aria-pressed') === 'true') { widget.pause(); } else { widget.play(); } }
      else if (box.hidden) { startSoundCloud(); }
    }
    button.addEventListener('click', press);
    button.addEventListener('keydown', function (event) { if (event.key === ' ') { press(event); } });
  }

  // ---- Tap a verse: keep my place, copy, share
  function verses() {
    var list = one('[data-lines]');
    var actions = one('[data-verse-actions]');
    if (!list || !actions) { return; }
    var key = 'place:' + list.getAttribute('data-lines');
    var resume = one('[data-resume]');
    var open = null;
    var markButton = one('[data-action="mark"]', actions);
    var copyButton = one('[data-action="copy"]', actions);

    function name(button, attribute) {
      var text = button.getAttribute(attribute);
      button.setAttribute('aria-label', text);
      button.title = text;
    }

    function marked() { return read(key); }
    function numberOf(line) { return line.getAttribute('data-line'); }
    function textOf(line) {
      return Array.prototype.map.call(all('[data-text]', line), function (part) {
        return (part.innerText || part.textContent).trim();
      }).join('\n');
    }
    function paint() {
      each(all('.is-marked', list), function (line) { line.classList.remove('is-marked'); });
      var line = marked() && one('[data-line="' + parseInt(marked(), 10) + '"]', list);
      if (line) { line.classList.add('is-marked'); }
      return line;
    }
    function close() {
      if (!open) { return; }
      open.classList.remove('is-open');
      one('[data-line-button]', open).setAttribute('aria-expanded', 'false');
      open = null;
      actions.hidden = true;
    }
    function show(line) {
      var same = open === line;
      close();
      if (same) { return; }
      open = line;
      line.classList.add('is-open');
      one('[data-line-button]', line).setAttribute('aria-expanded', 'true');
      line.appendChild(actions);
      var isMarked = marked() === numberOf(line);
      markButton.setAttribute('aria-pressed', isMarked);
      name(markButton, isMarked ? 'data-off' : 'data-on');
      copyButton.classList.remove('is-done');
      name(copyButton, 'data-label');
      actions.hidden = false;
    }
    function copy(text, done) {
      function fallback() {
        var area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        var worked = false;
        try { worked = document.execCommand('copy'); } catch (e) { /* not supported */ }
        document.body.removeChild(area);
        if (worked) { done(); }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else {
        fallback();
      }
    }

    list.addEventListener('click', function (event) {
      if (event.target.closest('[data-verse-actions], [data-counter], a')) { return; }
      var line = event.target.closest('[data-line]');
      if (!line) { return; }
      // Someone selecting text is not asking for the menu.
      if (window.getSelection && String(window.getSelection()).length) { return; }
      show(line);
    });
    markButton.addEventListener('click', function () {
      write(key, marked() === numberOf(open) ? null : numberOf(open));
      paint();
      close();
    });
    copyButton.addEventListener('click', function () {
      copy(textOf(open), function () {
        copyButton.classList.add('is-done');
        name(copyButton, 'data-done');
      });
    });
    one('[data-action="share"]', actions).addEventListener('click', function () {
      var text = textOf(open);
      var url = location.origin + location.pathname + '#l' + numberOf(open);
      if (navigator.share) {
        navigator.share({ text: text, url: url })['catch'](function () { /* closed by the reader */ });
      } else {
        window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank', 'noopener');
      }
    });

    var place = paint();
    if (place && resume) {
      var link = one('a', resume);
      link.href = '#' + place.id;
      link.textContent = link.textContent.replace('%n', digits(numberOf(place)));
      resume.hidden = false;
    }
  }

  // ---- Counters for adhkar with a number of repetitions
  function counters() {
    var buttons = all('[data-counter]');
    if (!buttons.length) { return; }
    var key = 'count:' + location.pathname;
    var counts = {};
    try { counts = JSON.parse(read(key)) || {}; } catch (e) { counts = {}; }
    var reset = one('[data-reset]');

    function paint(button) {
      var goal = parseInt(button.getAttribute('data-counter'), 10);
      var n = counts[button.id] || 0;
      one('.counter__fill', button).style.width = (n / goal * 100) + '%';
      button.classList.toggle('is-done', n >= goal);
      one('.counter__label', button).textContent =
        n >= goal ? button.getAttribute('data-done')
          : n === 0 ? button.getAttribute('data-start')
            : button.getAttribute('data-progress').replace('%n', digits(n)).replace('%t', digits(goal));
    }
    each(buttons, function (button) {
      paint(button);
      button.addEventListener('click', function () {
        var goal = parseInt(button.getAttribute('data-counter'), 10);
        var n = counts[button.id] || 0;
        if (n >= goal) { return; }
        counts[button.id] = n + 1;
        if (n + 1 === goal && navigator.vibrate) { navigator.vibrate(80); }
        write(key, JSON.stringify(counts));
        paint(button);
      });
    });
    if (reset) {
      reset.hidden = false;
      reset.addEventListener('click', function () {
        counts = {};
        write(key, null);
        each(buttons, paint);
      });
    }
  }

  // ---- "6 of 61" in the bar, following the reader down the page
  function place() {
    var label = one('[data-place]');
    var lines = all('.dhikr [data-line]');
    if (!label || !lines.length) { return; }
    var text = label.getAttribute('data-place');
    var waiting = false;

    function update() {
      waiting = false;
      var top = one('.reader-bar').getBoundingClientRect().bottom;
      var first = lines[0].getBoundingClientRect().top;
      var last = lines[lines.length - 1].getBoundingClientRect().bottom;
      // The point being read moves from the top of the screen to the bottom
      // as the text goes by, so the count reaches both the first and last line.
      var room = Math.max(1, (last - first) - (window.innerHeight - top));
      var done = Math.max(0, Math.min(1, (top - first) / room));
      var lead = Math.max(0, Math.min(100, top - first));
      var eye = top + lead + (window.innerHeight - top - lead) * done;
      var low = 0, high = lines.length - 1;
      while (low < high) {
        var middle = Math.ceil((low + high) / 2);
        if (lines[middle].getBoundingClientRect().top <= eye) { low = middle; } else { high = middle - 1; }
      }
      label.textContent = text.replace('%n', digits(low + 1)).replace('%t', digits(lines.length));
    }
    function later() { if (!waiting) { waiting = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    update();
  }

  // ---- Home: search, today's hizb, full poem list
  function normalize(text) {
    return text.toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\u0621-\u064Aa-z0-9\u00E0-\u00FF]/g, '');
  }
  function search() {
    var input = one('[data-search]');
    if (!input) { return; }
    var results = one('[data-results]');
    var status = one('[data-results-status]');
    var list = one('[data-results-list]');
    var browse = one('[data-browse]');
    var bank = Array.prototype.map.call(all('[data-kind] a'), function (link) {
      return {
        name: link.textContent.trim(),
        href: link.getAttribute('href'),
        kind: link.closest('[data-kind]').getAttribute('data-kind'),
        plain: normalize(link.textContent)
      };
    });
    function update() {
      var query = normalize(input.value);
      results.hidden = !query;
      browse.hidden = !!query;
      list.innerHTML = '';
      if (!query) { return; }
      var hits = bank.filter(function (item) { return item.plain.indexOf(query) !== -1; });
      status.textContent = hits.length ? status.getAttribute('data-found').replace('%n', digits(hits.length)) : status.getAttribute('data-none');
      hits.forEach(function (item) {
        var row = document.createElement('li');
        var link = document.createElement('a');
        var name = document.createElement('span');
        var kind = document.createElement('small');
        link.href = item.href;
        name.textContent = item.name;
        kind.textContent = item.kind;
        link.appendChild(name);
        link.appendChild(kind);
        row.appendChild(link);
        list.appendChild(row);
      });
    }
    input.addEventListener('input', update);
    if (location.hash === '#search-input') { input.focus(); }
    // Already on this page: focus inside the tap, so phones open the keyboard.
    each(all('[data-search-link]'), function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        input.focus();
      });
    });
    update();
  }
  function today() {
    var box = one('[data-today]');
    var link = one('[data-weekday="' + new Date().getDay() + '"]');
    if (!box || !link) { return; }
    box.href = link.getAttribute('href');
    one('[data-today-name]', box).textContent = link.textContent.trim();
    box.hidden = false;
  }
  function showAll() {
    var button = one('[data-show-all]');
    if (!button) { return; }
    button.hidden = false;
    button.addEventListener('click', function () {
      one('.rows--folded').classList.remove('rows--folded');
      button.hidden = true;
    });
  }

  function start() { readingTools(); player(); verses(); counters(); place(); search(); today(); showAll(); }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start); } else { start(); }
})();
