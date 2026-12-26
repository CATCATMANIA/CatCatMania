function playSite(root, site) {
  site = site || {};
  function splitLayoutSpace(space) {
    var empty = { desktop: {}, mobile: {} };
    if (!space || typeof space !== 'object') return empty;
    var desktop = space.desktop;
    var mobile = space.mobile;
    var split = (desktop && typeof desktop === 'object' && !isFinite(Number(desktop.x)))
      || (mobile && typeof mobile === 'object' && !isFinite(Number(mobile.x)));
    if (split) {
      return {
        desktop: desktop && typeof desktop === 'object' ? desktop : {},
        mobile: mobile && typeof mobile === 'object' ? mobile : {}
      };
    }
    return { desktop: space, mobile: {} };
  }
  site.layout = splitLayoutSpace(site.layout);
  site.layoutDefault = splitLayoutSpace(site.layoutDefault);
  var view = root.ownerDocument.defaultView || window;
  var prof = {
    log: function () {},
    mark: function () { return 0; },
    end: function () {},
    frame: function () {},
    mount: function () {}
  };
  if (site.profiler === true) {
    var bootAt = (view.performance && view.performance.now) ? view.performance.now() : Date.now();
    var nowMs = function () {
      return (view.performance && view.performance.now) ? view.performance.now() : Date.now();
    };
    var emptyFn = function () { return { calls: 0, totalMs: 0, maxMs: 0, lastMs: 0 }; };
    var fnStats = {
      skyTick: emptyFn(),
      snowFrame: emptyFn(),
      homeFrame: emptyFn(),
      fieldFrame: emptyFn(),
      yardTick: emptyFn(),
      climbTick: emptyFn(),
      miniStep: emptyFn()
    };
    var events = [];
    var fps = 60;
    var fpsSum = 0;
    var fpsCount = 0;
    var fpsMin = 999;
    var maxFrameMs = 0;
    var freeze20 = 0;
    var freeze50 = 0;
    var lastFrameAt = 0;
    var domStart = root.ownerDocument.getElementsByTagName('*').length;
    var domPeak = domStart;
    var profBox = null;
    var profFolded = false;
    var stamp = function () {
      return '+' + ((nowMs() - bootAt) / 1000).toFixed(2) + 'с';
    };
    var heaviestFn = function () {
      var best = '—';
      var bestMs = -1;
      Object.keys(fnStats).forEach(function (name) {
        if (fnStats[name].lastMs > bestMs) {
          bestMs = fnStats[name].lastMs;
          best = name;
        }
      });
      if (bestMs < 0) return '—';
      return best + ' ' + bestMs.toFixed(1) + 'мс';
    };
    var countDom = function () {
      var n = root.ownerDocument.getElementsByTagName('*').length;
      if (n > domPeak) domPeak = n;
      return n;
    };
    var memText = function () {
      var mem = view.performance && view.performance.memory;
      if (mem && mem.usedJSHeapSize) return (mem.usedJSHeapSize / 1048576).toFixed(1) + ' MB';
      return 'н/д (Safari/iOS)';
    };
    var avgFps = function () {
      if (!fpsCount) return Math.round(fps);
      return Math.round(fpsSum / fpsCount);
    };
    var resetProf = function () {
      bootAt = nowMs();
      fps = 60;
      fpsSum = 0;
      fpsCount = 0;
      fpsMin = 999;
      maxFrameMs = 0;
      freeze20 = 0;
      freeze50 = 0;
      lastFrameAt = 0;
      events = [];
      Object.keys(fnStats).forEach(function (name) { fnStats[name] = emptyFn(); });
      domPeak = countDom();
      prof.log('Сброс счётчиков');
    };
    var buildReport = function () {
      var lines = [];
      var nav = view.navigator || {};
      var scr = view.screen || {};
      lines.push('Котость — Отчёт профайлера');
      lines.push('Дата: ' + new Date().toString());
      lines.push('UserAgent: ' + (nav.userAgent || ''));
      lines.push('Platform: ' + (nav.platform || ''));
      lines.push('Окно: ' + (view.innerWidth || 0) + '×' + (view.innerHeight || 0));
      lines.push('Экран: ' + (scr.width || 0) + '×' + (scr.height || 0));
      lines.push('DPR: ' + (view.devicePixelRatio || 1));
      lines.push('FPS средний: ' + avgFps());
      lines.push('FPS мин: ' + (fpsMin === 999 ? '—' : Math.round(fpsMin)));
      lines.push('Фриз макс: ' + maxFrameMs.toFixed(1) + ' мс');
      lines.push('Кадры >20 мс: ' + freeze20);
      lines.push('Кадры >50 мс: ' + freeze50);
      lines.push('Память JS: ' + memText());
      lines.push('DOM: ' + countDom() + ' (старт: ' + domStart + ', пик: ' + domPeak + ')');
      lines.push('');
      lines.push('Время функций:');
      ['skyTick', 'snowFrame', 'homeFrame', 'fieldFrame', 'yardTick', 'climbTick', 'miniStep'].forEach(function (name) {
        var row = fnStats[name];
        var avg = row.calls ? (row.totalMs / row.calls) : 0;
        lines.push(name + ': вызовов ' + row.calls + ', сумма ' + row.totalMs.toFixed(1) + ' мс, среднее ' + avg.toFixed(2) + ' мс, макс ' + row.maxMs.toFixed(1) + ' мс');
      });
      lines.push('');
      lines.push('Лог действий и ошибок:');
      if (!events.length) lines.push('(пусто)');
      events.forEach(function (row) { lines.push(row); });
      return lines.join('\n');
    };
    var saveReport = function () {
      var text = buildReport();
      var name = 'kotost-profiler-report.txt';
      var blob = null;
      var url = '';
      try { blob = new Blob([text], { type: 'text/plain;charset=utf-8' }); } catch (err) { blob = null; }
      try { if (blob) url = URL.createObjectURL(blob); } catch (err2) { url = ''; }
      var ua = String((view.navigator && view.navigator.userAgent) || '');
      var ios = /iPad|iPhone|iPod/.test(ua) || ((view.navigator && view.navigator.platform) === 'MacIntel' && (view.navigator.maxTouchPoints || 0) > 1);
      if (!ios && url) {
        var a = view.document.createElement('a');
        a.href = url;
        a.download = name;
        a.style.display = 'none';
        view.document.body.appendChild(a);
        a.click();
        view.setTimeout(function () {
          try { URL.revokeObjectURL(url); } catch (e2) {}
          if (a.parentNode) a.parentNode.removeChild(a);
        }, 1500);
        prof.log('Скачан отчёт .txt');
        return;
      }
      var opened = null;
      try { opened = view.open('', '_blank'); } catch (e3) { opened = null; }
      if (opened) {
        opened.document.open();
        opened.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Отчёт профайлера</title></head><body style="margin:12px;background:#111;color:#eee;font:13px/1.4 monospace;white-space:pre-wrap;">'
          + String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;')
          + '</body></html>');
        opened.document.close();
        prof.log('Отчёт открыт во вкладке');
        return;
      }
      view.location.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);
    };
    var lastDomCountAt = 0;
    var lastDomCount = 0;
    var paintProf = function () {
      if (!profBox) return;
      var fpsNow = avgFps();
      var minShow = fpsMin === 999 ? fpsNow : Math.round(fpsMin);
      var title = profBox.querySelector('.prof-title');
      if (profFolded) {
        if (title) title.textContent = fpsNow + ' FPS · ⬇ .txt';
      } else if (title) {
        title.textContent = 'Профайлер';
      }
      var fpsEl = profBox.querySelector('.prof-fps');
      var freezeEl = profBox.querySelector('.prof-freeze');
      var domEl = profBox.querySelector('.prof-dom');
      var memEl = profBox.querySelector('.prof-mem');
      var scrEl = profBox.querySelector('.prof-scr');
      var logEl = profBox.querySelector('.prof-log');
      var nowStamp = nowMs();
      if (!lastDomCountAt || nowStamp - lastDomCountAt >= 2400) {
        lastDomCount = countDom();
        lastDomCountAt = nowStamp;
      }
      var domNow = lastDomCount;
      if (fpsEl) fpsEl.textContent = 'FPS: ' + fpsNow + ' (мин: ' + minShow + ')';
      if (freezeEl) {
        freezeEl.textContent = 'Фриз макс: ' + maxFrameMs.toFixed(1) + ' мс (>20мс: ' + freeze20 + ')';
        freezeEl.className = 'prof-freeze' + (maxFrameMs > 36 ? ' warn' : '');
      }
      if (domEl) domEl.textContent = 'DOM: ' + domNow + ' (старт: ' + domStart + ', пик: ' + domPeak + ')';
      if (memEl) memEl.textContent = 'Память: ' + memText();
      if (scrEl) scrEl.textContent = 'Экран: ' + (view.innerWidth || 0) + '×' + (view.innerHeight || 0) + ' · DPR: ' + (view.devicePixelRatio || 1);
      if (logEl) {
        var tail = events.slice(-4);
        logEl.textContent = tail.length ? tail.join('\n') : 'лог пуст';
      }
    };
    prof.log = function (text) {
      events.push(stamp() + ' ' + String(text || ''));
      if (events.length > 450) events.shift();
    };
    prof.mark = function () { return nowMs(); };
    prof.end = function (name, t0) {
      var ms = nowMs() - (t0 || 0);
      var row = fnStats[name];
      if (!row) {
        row = emptyFn();
        fnStats[name] = row;
      }
      row.calls += 1;
      row.totalMs += ms;
      if (ms > row.maxMs) row.maxMs = ms;
      row.lastMs = ms;
    };
    prof.frame = function (now) {
      var t = now || nowMs();
      if (!lastFrameAt) {
        lastFrameAt = t;
        return;
      }
      var frameMs = t - lastFrameAt;
      lastFrameAt = t;
      if (!(frameMs > 0)) return;
      if (frameMs > 1000) {
        prof.log('Пауза вкладки (' + (frameMs / 1000).toFixed(1) + ' с)');
        return;
      }
      var fpsNow = 1000 / frameMs;
      fps = fpsNow;
      fpsSum += fpsNow;
      fpsCount += 1;
      if (fpsNow < fpsMin) fpsMin = fpsNow;
      if (frameMs > maxFrameMs) maxFrameMs = frameMs;
      if (frameMs > 20) freeze20 += 1;
      if (frameMs > 50) freeze50 += 1;
      if (frameMs > 36) prof.log('ФРИЗ ' + frameMs.toFixed(1) + ' мс (топ: ' + heaviestFn() + ')');
    };
    prof.mount = function () {
      if (profBox || !root.ownerDocument.body) return;
      var doc = root.ownerDocument;
      profBox = doc.createElement('div');
      profBox.className = 'prof-box';
      profBox.innerHTML = '<div class="prof-head"><span class="prof-title">Профайлер</span><div class="prof-btns"><button type="button" class="dl">⬇ .txt</button><button type="button" class="rst">↺</button><button type="button" class="fold">–</button></div></div><div class="prof-body"><div class="prof-fps"></div><div class="prof-freeze"></div><div class="prof-dom"></div><div class="prof-mem"></div><div class="prof-scr"></div><div class="prof-log"></div></div>';
      doc.body.appendChild(profBox);
      countDom();
      var head = profBox.querySelector('.prof-head');
      var foldBtn = profBox.querySelector('.fold');
      var drag = null;
      profBox.addEventListener('pointerdown', function (event) { event.stopPropagation(); });
      profBox.querySelector('.dl').addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        saveReport();
      });
      profBox.querySelector('.rst').addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        resetProf();
        paintProf();
      });
      foldBtn.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        profFolded = !profFolded;
        profBox.classList.toggle('folded', profFolded);
        foldBtn.textContent = profFolded ? '+' : '–';
        paintProf();
      });
      head.addEventListener('pointerdown', function (event) {
        if (event.target && event.target.closest && event.target.closest('button')) return;
        event.preventDefault();
        var box = profBox.getBoundingClientRect();
        drag = { dx: event.clientX - box.left, dy: event.clientY - box.top };
        if (head.setPointerCapture) head.setPointerCapture(event.pointerId);
      });
      head.addEventListener('pointermove', function (event) {
        if (!drag) return;
        var x = event.clientX - drag.dx;
        var y = event.clientY - drag.dy;
        var maxX = Math.max(0, (view.innerWidth || 0) - 40);
        var maxY = Math.max(0, (view.innerHeight || 0) - 24);
        if (x < 0) x = 0;
        if (y < 0) y = 0;
        if (x > maxX) x = maxX;
        if (y > maxY) y = maxY;
        profBox.style.left = x + 'px';
        profBox.style.top = y + 'px';
      });
      function endDrag() { drag = null; }
      head.addEventListener('pointerup', endDrag);
      head.addEventListener('pointercancel', endDrag);
      paintProf();
      view.setInterval(function () {
        if (!root.isConnected) return;
        paintProf();
      }, 800);
      prof.log('Профайлер включён');
    };
    view.addEventListener('error', function (e) {
      prof.log('ERROR: ' + (e.message || 'script error') + ' (' + (e.filename || '').split('/').pop() + ':' + (e.lineno || 0) + ')');
    });
    view.addEventListener('unhandledrejection', function (e) {
      prof.log('PROMISE ERR: ' + String(e && e.reason || 'rejection'));
    });
  }
  view.__layoutTargets = [];
  view.__layoutCanvas = [];
  var layoutEditMode = false;
  var layoutGridStep = 4;
  var layoutPickId = '';
  var layoutDrag = null;
  var layoutOverlay = null;
  var layoutPaint = 0;
  var liveMiniKind = -1;
  var liveMiniCanvas = null;
  var layoutHidden = {};
  var layoutKeepAspect = false;
  var layoutInputOn = false;
  var layoutDrawHint = '';
  var layoutMeasureNatural = false;
  var domNaturalDirty = true;
  var domNatural = {};
  var domBaseStyle = {};
  function layoutNum(value, fallback) {
    var number = Number(value);
    return isFinite(number) ? number : fallback;
  }
  function layoutModeNow() {
    if (site.preview) return site.layoutMode === 'mobile' ? 'mobile' : 'desktop';
    return (view.innerWidth || 0) <= 640 ? 'mobile' : 'desktop';
  }
  function layoutLive() {
    site.layout = splitLayoutSpace(site.layout);
    var mode = layoutModeNow();
    if (!site.layout[mode] || typeof site.layout[mode] !== 'object') site.layout[mode] = {};
    return site.layout[mode];
  }
  function layoutBase() {
    site.layoutDefault = splitLayoutSpace(site.layoutDefault);
    var mode = layoutModeNow();
    if (!site.layoutDefault[mode] || typeof site.layoutDefault[mode] !== 'object') site.layoutDefault[mode] = {};
    return site.layoutDefault[mode];
  }
  function layoutRow(id) {
    var custom = layoutLive()[id];
    if (custom && isFinite(Number(custom.x))) return custom;
    var base = layoutBase()[id];
    if (base && isFinite(Number(base.x))) return base;
    return null;
  }
  function hasLayout(id) {
    return !!layoutRow(id);
  }
  function layoutLook(id) {
    var row = layoutRow(id) || {};
    return {
      z: layoutNum(row.z, 0),
      opacity: row.opacity == null ? 1 : Math.max(0, Math.min(1, layoutNum(row.opacity, 1))),
      rotate: Math.max(-180, Math.min(180, layoutNum(row.rotate, 0))),
      fit: row.fit === 'contain' ? 'contain' : 'stretch',
      anchor: /^(tl|tc|tr|cl|c|cr|bl|bc|br)$/.test(String(row.anchor || '')) ? String(row.anchor) : 'tl',
      locked: !!row.locked
    };
  }
  function anchorFrac(anchor) {
    var key = String(anchor || 'tl');
    var ax = (key === 'tr' || key === 'cr' || key === 'br') ? 1 : ((key === 'tc' || key === 'c' || key === 'bc') ? 0.5 : 0);
    var ay = (key === 'bl' || key === 'bc' || key === 'br') ? 1 : ((key === 'cl' || key === 'c' || key === 'cr') ? 0.5 : 0);
    return { x: ax, y: ay };
  }
  function storedBox(row, fallback) {
    var src = row || fallback || { x: 0, y: 0, w: 1, h: 1 };
    var base = fallback || { x: 0, y: 0, w: 1, h: 1 };
    return {
      x: layoutNum(src.x, base.x),
      y: layoutNum(src.y, base.y),
      w: Math.max(0.001, layoutNum(src.w, base.w)),
      h: Math.max(0.001, layoutNum(src.h, base.h)),
      anchor: src.anchor || 'tl'
    };
  }
  function boxToPixels(row, parent) {
    var box = storedBox(row);
    var pin = anchorFrac(box.anchor);
    var w = box.w * parent.w;
    var h = box.h * parent.h;
    var x;
    var y;
    if (!row || !row.anchor || row.anchor === 'tl') {
      x = parent.x + box.x * parent.w;
      y = parent.y + box.y * parent.h;
    } else {
      x = parent.x + parent.w * pin.x + box.x * parent.w - w * pin.x;
      y = parent.y + parent.h * pin.y + box.y * parent.h - h * pin.y;
    }
    return { x: x, y: y, w: w, h: h };
  }
  function pixelsToStored(px, parent, look) {
    var anchor = (look && look.anchor) || 'tl';
    var pin = anchorFrac(anchor);
    var out = {
      w: parent.w ? px.w / parent.w : 0.05,
      h: parent.h ? px.h / parent.h : 0.05,
      anchor: anchor
    };
    if (anchor === 'tl') {
      out.x = parent.w ? (px.x - parent.x) / parent.w : 0;
      out.y = parent.h ? (px.y - parent.y) / parent.h : 0;
    } else {
      out.x = parent.w ? ((px.x + px.w * pin.x) - (parent.x + parent.w * pin.x)) / parent.w : 0;
      out.y = parent.h ? ((px.y + px.h * pin.y) - (parent.y + parent.h * pin.y)) / parent.h : 0;
    }
    return out;
  }
  function layoutPx(id, defaultRect, boxW, boxH) {
    var parent = { x: 0, y: 0, w: boxW, h: boxH };
    var row = layoutRow(id);
    if (row) return boxToPixels(row, parent);
    var rect = storedBox(null, defaultRect);
    return { x: rect.x * boxW, y: rect.y * boxH, w: rect.w * boxW, h: rect.h * boxH };
  }
  function fnafScreenDef() {
    return layoutModeNow() === 'mobile'
      ? { x: 0.105, y: 0.1842, w: 0.79, h: 0.6027 }
      : { x: 0.105, y: 0.1833, w: 0.79, h: 0.6201 };
  }
  function layoutIn(id, defaultRect, parent) {
    var row = layoutRow(id);
    if (row) return boxToPixels(row, parent);
    var rect = storedBox(null, defaultRect);
    return {
      x: parent.x + rect.x * parent.w,
      y: parent.y + rect.y * parent.h,
      w: rect.w * parent.w,
      h: rect.h * parent.h
    };
  }
  function layoutIsHidden(id) {
    return !!(layoutEditMode && layoutHidden && layoutHidden[id]);
  }
  function beginLayoutPaint(g, id, box) {
    if (!g || !id) return false;
    if (layoutIsHidden(id)) return false;
    var look = layoutLook(id);
    g.save();
    g.globalAlpha *= look.opacity;
    if (look.rotate && box) {
      g.translate(box.x + box.w / 2, box.y + box.h / 2);
      g.rotate(look.rotate * Math.PI / 180);
      g.translate(-(box.x + box.w / 2), -(box.y + box.h / 2));
    }
    return true;
  }
  function drawLaidImage(g, id, img, box) {
    if (!beginLayoutPaint(g, id, box)) return;
    if (img) {
      var look = layoutLook(id);
      var iw = img.naturalWidth || img.width || 0;
      var ih = img.naturalHeight || img.height || 0;
      if (look.fit === 'contain' && iw && ih) {
        var scale = Math.min(box.w / iw, box.h / ih);
        var dw = iw * scale;
        var dh = ih * scale;
        g.drawImage(img, box.x + (box.w - dw) / 2, box.y + (box.h - dh) / 2, dw, dh);
      } else g.drawImage(img, box.x, box.y, box.w, box.h);
    }
    g.restore();
  }
  function packLayoutRow(prev, stored) {
    var row = {
      x: stored.x,
      y: stored.y,
      w: stored.w,
      h: stored.h
    };
    var src = prev || {};
    if (src.z != null) row.z = src.z;
    if (src.opacity != null) row.opacity = src.opacity;
    if (src.rotate != null) row.rotate = src.rotate;
    if (src.fit) row.fit = src.fit;
    var anchor = stored && stored.anchor ? stored.anchor : (src.anchor || 'tl');
    if (anchor && anchor !== 'tl') row.anchor = anchor;
    if (src.locked) row.locked = true;
    return row;
  }
  function mergeLayoutTargets() {
    view.__layoutTargets = (view.__layoutDom || []).concat(view.__layoutCanvas || []);
  }
  function noteLayout(id, label, type, rect, defaultRect, canvas, parent) {
    if (!id || !rect) return;
    var bag = type === 'dom' ? (view.__layoutDom || (view.__layoutDom = [])) : (view.__layoutCanvas || (view.__layoutCanvas = []));
    bag.push({
      id: id,
      label: label || id,
      type: type || 'canvas',
      rect: { x: rect.x, y: rect.y, w: rect.w, h: rect.h },
      defaultRect: defaultRect || { x: rect.x, y: rect.y, w: rect.w, h: rect.h },
      canvas: canvas || null,
      parent: parent || null
    });
    mergeLayoutTargets();
  }
  function canvasViewRect(canvas, rect) {
    if (!canvas || !rect) return rect;
    var box = canvas.getBoundingClientRect();
    var sx = canvas.width ? box.width / canvas.width : 1;
    var sy = canvas.height ? box.height / canvas.height : 1;
    return {
      x: box.left + rect.x * sx,
      y: box.top + rect.y * sy,
      w: rect.w * sx,
      h: rect.h * sy
    };
  }
  function noteCanvas(id, label, rect, defaultRect, canvas, parent) {
    if (!layoutEditMode) return;
    noteLayout(id, label, 'canvas', canvasViewRect(canvas, rect), defaultRect, canvas, parent || { x: 0, y: 0, w: canvas.width, h: canvas.height });
  }
  function snapPx(value) {
    var step = Math.max(1, layoutGridStep || 4);
    return Math.round(value / step) * step;
  }
  function postLayout(kind, extra) {
    if (!site.preview || !view.parent || view.parent === view) return;
    var pack = {
      type: 'kot-layout',
      kind: kind || 'save',
      layout: site.layout,
      layoutDefault: site.layoutDefault,
      pick: layoutPickId,
      targets: (view.__layoutTargets || []).map(function (item) {
        return { id: item.id, label: item.label, type: item.type, rect: item.rect, parent: item.parent };
      })
    };
    if (extra) Object.keys(extra).forEach(function (key) { pack[key] = extra[key]; });
    try { view.parent.postMessage(pack, '*'); } catch (error) {}
  }
  function domNodes() {
    return [
      { el: root.querySelector('.banner'), id: 'site.logo' },
      { el: root.querySelector('.hero-wrap'), id: 'site.hero' },
      { el: root.querySelector('.drum-kick'), id: 'site.drum_kick' },
      { el: root.querySelector('.drum-snare'), id: 'site.drum_snare' },
      { el: root.querySelector('.drum-cymbal'), id: 'site.drum_cymbal' },
      { el: root.querySelector('.drum-stick-wrap-l'), id: 'site.stick_l' },
      { el: root.querySelector('.drum-stick-wrap-r'), id: 'site.stick_r' },
      { el: root.querySelector('.drums-toggle'), id: 'site.drums_btn' },
      { el: root.querySelector('.game-wrap'), id: 'site.play' },
      { el: root.querySelector('.fit'), id: 'site.machine' },
      { el: root.querySelector('.screen'), id: 'site.top' }
    ];
  }
  function rememberBaseStyle(el, id) {
    if (!el || domBaseStyle[id]) return;
    domBaseStyle[id] = {
      transform: el.style.transform || '',
      width: el.style.width || '',
      height: el.style.height || '',
      opacity: el.style.opacity || '',
      zIndex: el.style.zIndex || '',
      visibility: el.style.visibility || ''
    };
  }
  function clearDomLayout(el, id) {
    if (!el) return;
    rememberBaseStyle(el, id);
    var base = domBaseStyle[id] || {};
    el.style.transform = base.transform || '';
    el.style.opacity = base.opacity || '';
    el.style.zIndex = base.zIndex || '';
    el.style.visibility = base.visibility || '';
    if (id !== 'site.machine') {
      el.style.width = base.width || '';
      el.style.height = base.height || '';
    }
  }
  function parkDrumLayers() {
    var host = root.querySelector('.home');
    var hero = root.querySelector('.hero-wrap');
    if (!host || !hero) return;
    var hostBox = host.getBoundingClientRect();
    var heroBox = hero.getBoundingClientRect();
    if (!hostBox.width || !heroBox.width) return;
    var cx = heroBox.left - hostBox.left + heroBox.width / 2;
    var bottom = heroBox.bottom - hostBox.top;
    var kick = root.querySelector('.drum-kick');
    var snare = root.querySelector('.drum-snare');
    var cymbal = root.querySelector('.drum-cymbal');
    var left = root.querySelector('.drum-stick-wrap-l');
    var right = root.querySelector('.drum-stick-wrap-r');
    if (kick) {
      kick.style.left = cx + 'px';
      kick.style.top = (bottom - 112) + 'px';
      kick.style.marginLeft = '-58px';
      kick.style.width = '116px';
      kick.style.height = '112px';
    }
    if (snare) {
      snare.style.left = (cx - 72) + 'px';
      snare.style.top = (bottom - 92) + 'px';
      snare.style.marginLeft = '-42px';
      snare.style.width = '84px';
      snare.style.height = '86px';
    }
    if (cymbal) {
      cymbal.style.left = (cx + 78) + 'px';
      cymbal.style.top = (bottom - 128) + 'px';
      cymbal.style.marginLeft = '-44px';
      cymbal.style.width = '88px';
      cymbal.style.height = '118px';
    }
    if (left) {
      left.style.left = (cx - 58) + 'px';
      left.style.top = (bottom - 132) + 'px';
      left.style.marginLeft = '0';
      left.style.width = '42px';
      left.style.height = '104px';
    }
    if (right) {
      right.style.left = (cx + 16) + 'px';
      right.style.top = (bottom - 136) + 'px';
      right.style.marginLeft = '0';
      right.style.width = '42px';
      right.style.height = '104px';
    }
    var btn = root.querySelector('.drums-toggle');
    if (btn) {
      btn.style.left = '50%';
      btn.style.top = (heroBox.top - hostBox.top + heroBox.height * 0.42) + 'px';
      btn.style.marginLeft = '108px';
    }
  }
  function stageParentBox() {
    var boxW = view.innerWidth || 1;
    var boxH = view.innerHeight || 1;
    var stageEl = root.querySelector('.stage');
    var stageBox = stageEl ? stageEl.getBoundingClientRect() : { left: 0, top: 0, width: boxW, height: boxH };
    return { x: stageBox.left, y: stageBox.top, w: stageBox.width || boxW, h: stageBox.height || boxH };
  }
  function homeBoundId(id) {
    return id === 'site.logo' || id === 'site.hero' || id === 'site.drum_kick' || id === 'site.drum_snare' || id === 'site.drum_cymbal' || id === 'site.stick_l' || id === 'site.stick_r' || id === 'site.drums_btn' || id === 'site.play';
  }
  function homeParentBox() {
    var stage = stageParentBox();
    if (root.dataset.phase === 'climb') return stage;
    var homeEl = root.querySelector('.home');
    if (!homeEl) return stage;
    var home = homeEl.getBoundingClientRect();
    if (!home.width) return stage;
    return { x: home.left, y: stage.y, w: home.width, h: stage.h };
  }
  function liveDomParent(id) {
    if (id === 'site.top') {
      var fitEl = root.querySelector('.fit');
      if (fitEl) {
        var host = fitEl.getBoundingClientRect();
        return { x: host.left, y: host.top, w: host.width || 1, h: host.height || 1 };
      }
    }
    if (homeBoundId(id)) return homeParentBox();
    return stageParentBox();
  }
  function measureDomNatural() {
    if (!domNaturalDirty && Object.keys(domNatural).length) return;
    var boxW = view.innerWidth || 1;
    var boxH = view.innerHeight || 1;
    layoutMeasureNatural = true;
    var kotEl = root.querySelector('.hero-kot');
    var kotTransform = kotEl ? kotEl.style.transform : '';
    if (kotEl) kotEl.style.transform = '';
    domNodes().forEach(function (row) {
      if (!row.el) return;
      clearDomLayout(row.el, row.id);
      row.el.style.transform = '';
    });
    if (typeof fitMachine === 'function') fitMachine();
    parkDrumLayers();
    var stageEl = root.querySelector('.stage');
    var stageBox = stageEl ? stageEl.getBoundingClientRect() : { left: 0, top: 0, width: boxW, height: boxH };
    var parentRoot = { x: stageBox.left, y: stageBox.top, w: stageBox.width || boxW, h: stageBox.height || boxH };
    var homeRoot = homeParentBox();
    domNodes().forEach(function (row) {
      if (!row.el) return;
      var rect = row.el.getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      var parent = parentRoot;
      if (row.id === 'site.top') {
        var fit = root.querySelector('.fit');
        if (fit) {
          var host = fit.getBoundingClientRect();
          parent = { x: host.left, y: host.top, w: host.width || 1, h: host.height || 1 };
        }
      } else if (homeBoundId(row.id)) {
        parent = homeRoot;
      }
      domNatural[row.id] = {
        x: rect.left,
        y: rect.top,
        w: rect.width,
        h: rect.height,
        parent: parent,
        def: {
          x: parent.w ? (rect.left - parent.x) / parent.w : 0,
          y: parent.h ? (rect.top - parent.y) / parent.h : 0,
          w: parent.w ? rect.width / parent.w : 0.2,
          h: parent.h ? rect.height / parent.h : 0.2
        }
      };
    });
    if (kotEl) kotEl.style.transform = kotTransform;
    layoutMeasureNatural = false;
    domNaturalDirty = false;
  }
  function applyDomBox(el, id) {
    if (!el) return;
    rememberBaseStyle(el, id);
    var look = layoutLook(id);
    if (layoutIsHidden(id)) el.style.visibility = 'hidden';
    if (!hasLayout(id)) return;
    var natural = domNatural[id];
    if (!natural) return;
    var parent = liveDomParent(id);
    var desired = boxToPixels(layoutRow(id), parent);
    var def = natural.def || { x: 0, y: 0 };
    var natX = parent.x + def.x * parent.w;
    var natY = parent.y + def.y * parent.h;
    var dx = desired.x - natX;
    var dy = desired.y - natY;
    el.style.width = Math.max(8, desired.w) + 'px';
    el.style.height = Math.max(8, desired.h) + 'px';
    el.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + look.rotate + 'deg)';
    el.style.opacity = String(look.opacity);
    el.style.zIndex = String(look.z || 5);
    el.style.transformOrigin = '50% 50%';
  }
  function noteDom(el, id, label) {
    if (!layoutEditMode) return;
    if (!el) return;
    var hidden = root.ownerDocument.defaultView.getComputedStyle(el);
    if (hidden && hidden.display === 'none') return;
    var rect = el.getBoundingClientRect();
    if (rect.width < 2 && rect.height < 2) return;
    var natural = domNatural[id];
    var parent = liveDomParent(id);
    noteLayout(id, label, 'dom', { x: rect.left, y: rect.top, w: rect.width, h: rect.height }, (natural && natural.def) || {
      x: 0, y: 0, w: 0.2, h: 0.2
    }, null, parent);
  }
  function paintDomLayout() {
    measureDomNatural();
    applyDomBox(root.querySelector('.banner'), 'site.logo');
    applyDomBox(root.querySelector('.hero-wrap'), 'site.hero');
    applyDomBox(root.querySelector('.drum-kick'), 'site.drum_kick');
    applyDomBox(root.querySelector('.drum-snare'), 'site.drum_snare');
    applyDomBox(root.querySelector('.drum-cymbal'), 'site.drum_cymbal');
    applyDomBox(root.querySelector('.drum-stick-wrap-l'), 'site.stick_l');
    applyDomBox(root.querySelector('.drum-stick-wrap-r'), 'site.stick_r');
    applyDomBox(root.querySelector('.drums-toggle'), 'site.drums_btn');
    applyDomBox(root.querySelector('.game-wrap'), 'site.play');
    applyDomBox(root.querySelector('.fit'), 'site.machine');
    if (hasLayout('site.machine') && typeof fitMachine === 'function') fitMachine();
    if (hasLayout('site.machine')) {
      var fit = root.querySelector('.fit');
      var screenEl = root.querySelector('.screen');
      if (fit && screenEl && domNatural['site.top']) {
        var host = fit.getBoundingClientRect();
        var rect = screenEl.getBoundingClientRect();
        if (!hasLayout('site.top')) {
          domNatural['site.top'] = {
            x: rect.left,
            y: rect.top,
            w: rect.width,
            h: rect.height,
            parent: { x: host.left, y: host.top, w: host.width || 1, h: host.height || 1 },
            def: domNatural['site.top'].def
          };
        } else {
          clearDomLayout(screenEl, 'site.top');
          rect = screenEl.getBoundingClientRect();
          host = fit.getBoundingClientRect();
          domNatural['site.top'] = {
            x: rect.left,
            y: rect.top,
            w: rect.width,
            h: rect.height,
            parent: { x: host.left, y: host.top, w: host.width || 1, h: host.height || 1 },
            def: {
              x: host.width ? (rect.left - host.left) / host.width : 0,
              y: host.height ? (rect.top - host.top) / host.height : 0,
              w: host.width ? rect.width / host.width : 0.2,
              h: host.height ? rect.height / host.height : 0.2
            }
          };
        }
      }
    }
    applyDomBox(root.querySelector('.screen'), 'site.top');
  }
  function collectDomTargets() {
    if (root.dataset.phase !== 'climb') {
      noteDom(root.querySelector('.banner'), 'site.logo', 'Логотип');
      noteDom(root.querySelector('.hero-wrap'), 'site.hero', 'Котость');
      noteDom(root.querySelector('.drum-kick'), 'site.drum_kick', 'Бочка');
      noteDom(root.querySelector('.drum-snare'), 'site.drum_snare', 'Малый барабан');
      noteDom(root.querySelector('.drum-cymbal'), 'site.drum_cymbal', 'Тарелка');
      noteDom(root.querySelector('.drum-stick-wrap-l'), 'site.stick_l', 'Левая палочка');
      noteDom(root.querySelector('.drum-stick-wrap-r'), 'site.stick_r', 'Правая палочка');
      noteDom(root.querySelector('.drums-toggle'), 'site.drums_btn', 'Кнопка барабанов');
      noteDom(root.querySelector('.game-wrap'), 'site.play', 'Играть');
    }
    noteDom(root.querySelector('.fit'), 'site.machine', 'Автомат');
    noteDom(root.querySelector('.screen'), 'site.top', 'Топ');
  }
  function ensureLayoutOverlay() {
    if (!site.preview) return null;
    if (layoutOverlay && layoutOverlay.isConnected) return layoutOverlay;
    layoutOverlay = root.ownerDocument.createElement('canvas');
    layoutOverlay.className = 'layout-overlay';
    layoutOverlay.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:80;display:none;pointer-events:none;touch-action:auto;';
    root.ownerDocument.body.appendChild(layoutOverlay);
    return layoutOverlay;
  }
  function bindLayoutInput(on) {
    var doc = root.ownerDocument;
    if (on && !layoutInputOn) {
      doc.addEventListener('pointerdown', onLayoutDown, true);
      doc.addEventListener('pointermove', onLayoutMove, true);
      doc.addEventListener('pointerup', onLayoutUp, true);
      doc.addEventListener('pointercancel', onLayoutUp, true);
      layoutInputOn = true;
    } else if (!on && layoutInputOn) {
      doc.removeEventListener('pointerdown', onLayoutDown, true);
      doc.removeEventListener('pointermove', onLayoutMove, true);
      doc.removeEventListener('pointerup', onLayoutUp, true);
      doc.removeEventListener('pointercancel', onLayoutUp, true);
      layoutInputOn = false;
      layoutDrag = null;
    }
  }
  function layoutSorted(list) {
    return (list || []).slice().sort(function (a, b) {
      return layoutLook(a.id).z - layoutLook(b.id).z;
    });
  }
  function layoutHit(list, x, y) {
    var ordered = layoutSorted(list);
    var i;
    for (i = ordered.length - 1; i >= 0; i--) {
      var item = ordered[i];
      if (layoutIsHidden(item.id)) continue;
      var r = item.rect;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return item;
    }
    return null;
  }
  function layoutHandle(rect, x, y) {
    var spots = [
      ['nw', rect.x, rect.y], ['n', rect.x + rect.w / 2, rect.y], ['ne', rect.x + rect.w, rect.y],
      ['w', rect.x, rect.y + rect.h / 2], ['e', rect.x + rect.w, rect.y + rect.h / 2],
      ['sw', rect.x, rect.y + rect.h], ['s', rect.x + rect.w / 2, rect.y + rect.h], ['se', rect.x + rect.w, rect.y + rect.h]
    ];
    for (var i = 0; i < spots.length; i++) {
      if (Math.abs(x - spots[i][1]) <= 8 && Math.abs(y - spots[i][2]) <= 8) return spots[i][0];
    }
    return '';
  }
  function writeLayoutFromView(item, viewRect) {
    var parent = item.type === 'dom' ? liveDomParent(item.id) : (item.parent || stageParentBox());
    var px = viewRect;
    if (item.type === 'canvas' && item.canvas) {
      var box = item.canvas.getBoundingClientRect();
      var sx = box.width ? item.canvas.width / box.width : 1;
      var sy = box.height ? item.canvas.height / box.height : 1;
      px = { x: (viewRect.x - box.left) * sx, y: (viewRect.y - box.top) * sy, w: viewRect.w * sx, h: viewRect.h * sy };
      parent = item.parent || { x: 0, y: 0, w: item.canvas.width, h: item.canvas.height };
    }
    var bag = layoutLive();
    var prev = bag[item.id] || layoutRow(item.id) || {};
    bag[item.id] = packLayoutRow(prev, pixelsToStored(px, parent, layoutLook(item.id)));
  }
  function itemViewParent(item) {
    if (item.type === 'dom') return liveDomParent(item.id);
    var parent = item.parent || stageParentBox();
    if (item.type === 'canvas' && item.canvas) parent = item.parent || { x: 0, y: 0, w: item.canvas.width, h: item.canvas.height };
    return parent;
  }
  function viewRectToParentPx(item, viewRect) {
    var px = viewRect;
    if (item.type === 'canvas' && item.canvas) {
      var box = item.canvas.getBoundingClientRect();
      var sx = box.width ? item.canvas.width / box.width : 1;
      var sy = box.height ? item.canvas.height / box.height : 1;
      px = { x: (viewRect.x - box.left) * sx, y: (viewRect.y - box.top) * sy, w: viewRect.w * sx, h: viewRect.h * sy };
    }
    return px;
  }
  function applyAnchorKeepPlace(item, nextAnchor) {
    if (!item || !item.rect) return;
    var bag = layoutLive();
    if (!bag[item.id]) writeLayoutFromView(item, item.rect);
    var row = bag[item.id] || layoutRow(item.id) || {};
    var parent = itemViewParent(item);
    var px = viewRectToParentPx(item, item.rect);
    var stored = pixelsToStored(px, parent, { anchor: nextAnchor || 'tl' });
    stored.anchor = nextAnchor || 'tl';
    bag[item.id] = packLayoutRow(row, stored);
  }
  function layoutHistLabel(item, rect, handle) {
    if (!item || !rect) return 'правка';
    if (handle && handle !== 'move') return item.id + ' → ' + Math.round(rect.w) + '×' + Math.round(rect.h);
    return item.id + ' → X:' + Math.round(rect.x) + ' Y:' + Math.round(rect.y);
  }
  function onLayoutDown(event) {
    if (!layoutEditMode) return;
    if (skyCanGrab(event)) return;
    if (event.target && event.target.closest && event.target.closest('.layout-overlay') === null && event.target !== root.ownerDocument.body && event.target !== root.ownerDocument.documentElement) {
      /* клик по сайту всё равно проверяем по рамкам */
    }
    var x = event.clientX;
    var y = event.clientY;
    var list = view.__layoutTargets || [];
    var current = null;
    list.forEach(function (item) { if (item.id === layoutPickId) current = item; });
    var handle = current && !layoutLook(current.id).locked ? layoutHandle(current.rect, x, y) : '';
    var hit = handle ? current : layoutHit(list, x, y);
    if (!hit) { layoutPickId = ''; postLayout('pick'); return; }
    if (!layoutLook(hit.id).locked) event.preventDefault();
    event.stopPropagation();
    layoutPickId = hit.id;
    if (layoutLook(hit.id).locked) {
      layoutDrag = null;
      postLayout('pick');
      return;
    }
    layoutDrag = {
      id: hit.id,
      handle: handle || (current && current.id === hit.id ? layoutHandle(hit.rect, x, y) : '') || 'move',
      x: x,
      y: y,
      rect: { x: hit.rect.x, y: hit.rect.y, w: hit.rect.w, h: hit.rect.h },
      moved: false
    };
    if (!layoutDrag.handle) layoutDrag.handle = 'move';
    try { root.ownerDocument.body.setPointerCapture(event.pointerId); } catch (error) {}
    postLayout('pick');
  }
  function onLayoutMove(event) {
    if (!layoutEditMode || !layoutDrag) return;
    event.preventDefault();
    var list = view.__layoutTargets || [];
    var item = null;
    list.forEach(function (row) { if (row.id === layoutDrag.id) item = row; });
    if (!item) return;
    var rawDx = event.clientX - layoutDrag.x;
    var rawDy = event.clientY - layoutDrag.y;
    var next = { x: layoutDrag.rect.x, y: layoutDrag.rect.y, w: layoutDrag.rect.w, h: layoutDrag.rect.h };
    var handle = layoutDrag.handle;
    if (handle === 'move') {
      next.x = snapPx(layoutDrag.rect.x + rawDx);
      next.y = snapPx(layoutDrag.rect.y + rawDy);
    } else {
      if (handle.indexOf('w') >= 0) { next.x = snapPx(layoutDrag.rect.x + rawDx); next.w = layoutDrag.rect.w - (next.x - layoutDrag.rect.x); }
      if (handle.indexOf('e') >= 0) next.w = snapPx(layoutDrag.rect.w + rawDx);
      if (handle.indexOf('n') >= 0) { next.y = snapPx(layoutDrag.rect.y + rawDy); next.h = layoutDrag.rect.h - (next.y - layoutDrag.rect.y); }
      if (handle.indexOf('s') >= 0) next.h = snapPx(layoutDrag.rect.h + rawDy);
      if (layoutKeepAspect && layoutDrag.rect.h) {
        var ratio = layoutDrag.rect.w / layoutDrag.rect.h;
        if (handle === 'n' || handle === 's') next.w = next.h * ratio;
        else next.h = next.w / ratio;
      }
      if (next.w < 8) { if (handle.indexOf('w') >= 0) next.x -= 8 - next.w; next.w = 8; }
      if (next.h < 8) { if (handle.indexOf('n') >= 0) next.y -= 8 - next.h; next.h = 8; }
    }
    layoutDrag.moved = true;
    layoutDrag.next = next;
    writeLayoutFromView(item, next);
    paintDomLayout();
    postLayout('live');
  }
  function onLayoutUp() {
    if (layoutDrag && layoutDrag.moved) {
      var item = null;
      (view.__layoutTargets || []).forEach(function (row) { if (row.id === layoutDrag.id) item = row; });
      postLayout('save', { label: layoutHistLabel(item, layoutDrag.next || layoutDrag.rect, layoutDrag.handle) });
    }
    layoutDrag = null;
  }
  function nudgeLayout(dx, dy) {
    var list = view.__layoutTargets || [];
    var item = null;
    list.forEach(function (row) { if (row.id === layoutPickId) item = row; });
    if (!item || layoutLook(item.id).locked) return;
    var next = { x: item.rect.x + dx, y: item.rect.y + dy, w: item.rect.w, h: item.rect.h };
    writeLayoutFromView(item, next);
    paintDomLayout();
    postLayout('save', { label: layoutHistLabel(item, next, 'move') });
  }
  function drawLayoutOverlay() {
    if (!site.preview) return;
    var canvas = ensureLayoutOverlay();
    if (!canvas) return;
    canvas.style.display = layoutEditMode ? 'block' : 'none';
    canvas.style.pointerEvents = 'none';
    if (!layoutEditMode) return;
    var dpr = view.devicePixelRatio || 1;
    var cssW = view.innerWidth || 1;
    var cssH = view.innerHeight || 1;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    var g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, cssW, cssH);
    var step = Math.max(1, layoutGridStep || 4);
    var x;
    var y;
    var line = 0;
    for (x = 0; x <= cssW; x += step) {
      g.strokeStyle = (line % 5 === 0) ? 'rgba(255, 215, 0, 0.28)' : 'rgba(255, 215, 0, 0.12)';
      g.beginPath();
      g.moveTo(x + 0.5, 0);
      g.lineTo(x + 0.5, cssH);
      g.stroke();
      line += 1;
    }
    line = 0;
    for (y = 0; y <= cssH; y += step) {
      g.strokeStyle = (line % 5 === 0) ? 'rgba(255, 215, 0, 0.28)' : 'rgba(255, 215, 0, 0.12)';
      g.beginPath();
      g.moveTo(0, y + 0.5);
      g.lineTo(cssW, y + 0.5);
      g.stroke();
      line += 1;
    }
    layoutSorted(view.__layoutTargets || []).forEach(function (item) {
      if (layoutIsHidden(item.id)) return;
      var r = item.rect;
      var on = item.id === layoutPickId;
      g.save();
      g.strokeStyle = on ? '#ffd54f' : 'rgba(120, 200, 255, 0.9)';
      g.lineWidth = on ? 2 : 1;
      if (!on) g.setLineDash([4, 3]);
      g.strokeRect(r.x + 0.5, r.y + 0.5, Math.max(1, r.w - 1), Math.max(1, r.h - 1));
      g.setLineDash([]);
      g.fillStyle = on ? '#ffd54f' : 'rgba(8, 16, 28, 0.78)';
      g.font = '10px sans-serif';
      var tag = item.id;
      var tw = g.measureText(tag).width + 8;
      g.fillRect(r.x, Math.max(0, r.y - 14), tw, 13);
      g.fillStyle = on ? '#241810' : '#f7f1e4';
      g.fillText(tag, r.x + 4, Math.max(10, r.y - 4));
      if (on) {
        var hx = [r.x, r.x + r.w / 2, r.x + r.w];
        var hy = [r.y, r.y + r.h / 2, r.y + r.h];
        g.fillStyle = '#ffd54f';
        hx.forEach(function (px) {
          hy.forEach(function (py) {
            if (px === r.x + r.w / 2 && py === r.y + r.h / 2) return;
            g.fillRect(px - 4, py - 4, 8, 8);
          });
        });
        g.strokeStyle = '#241810';
        g.beginPath();
        g.moveTo(r.x + r.w / 2 - 6, r.y + r.h / 2);
        g.lineTo(r.x + r.w / 2 + 6, r.y + r.h / 2);
        g.moveTo(r.x + r.w / 2, r.y + r.h / 2 - 6);
        g.lineTo(r.x + r.w / 2, r.y + r.h / 2 + 6);
        g.stroke();
        var info = 'X: ' + Math.round(r.x) + ' Y: ' + Math.round(r.y) + ' | ' + Math.round(r.w) + '×' + Math.round(r.h);
        g.font = '11px sans-serif';
        var iw = g.measureText(info).width + 10;
        var ix = Math.min(cssW - iw - 4, r.x + r.w + 8);
        var iy = Math.max(16, r.y);
        g.fillStyle = 'rgba(16, 12, 10, 0.88)';
        g.fillRect(ix, iy - 14, iw, 16);
        g.fillStyle = '#ffe7a3';
        g.fillText(info, ix + 5, iy - 2);
      }
      g.restore();
    });
  }
  function layoutFrame() {
    if (!root.isConnected) return;
    view.__layoutDom = [];
    paintDomLayout();
    collectDomTargets();
    mergeLayoutTargets();
    drawLayoutOverlay();
    if (layoutEditMode) postLayout('targets');
  }
  var phoneSimOn = false;
  var touchCursor = null;
  var swipeDrag = null;
  var swipeAfterDrag = false;
  var swipeCoast = 0;
  var swipeHost = null;
  function ensureTouchCursor() {
    if (touchCursor && touchCursor.isConnected) return touchCursor;
    touchCursor = root.ownerDocument.createElement('div');
    touchCursor.className = 'touch-cursor';
    touchCursor.hidden = true;
    root.ownerDocument.body.appendChild(touchCursor);
    return touchCursor;
  }
  function setPhoneSim(on) {
    phoneSimOn = !!on;
    var html = root.ownerDocument.documentElement;
    if (phoneSimOn) html.classList.add('sim-phone');
    else html.classList.remove('sim-phone');
    var cursor = ensureTouchCursor();
    cursor.hidden = !phoneSimOn;
    if (!phoneSimOn) {
      swipeDrag = null;
      swipeAfterDrag = false;
      cursor.classList.remove('down');
      if (swipeCoast) {
        view.cancelAnimationFrame(swipeCoast);
        swipeCoast = 0;
      }
    }
  }
  function swipeScrollNode(node) {
    while (node && node !== root.ownerDocument.body) {
      if (laserOn && node.classList && node.classList.contains('board')) return null;
      if (node.classList && (node.classList.contains('book') || node.classList.contains('board'))) return node;
      node = node.parentNode;
    }
    return null;
  }
  function swipeBlocked(event) {
    var target = event.target;
    if (!target) return false;
    if (target.closest && target.closest('input[type="range"],textarea')) return true;
    if (typeof skyCanGrab === 'function' && skyCanGrab(event)) return true;
    if (laserOn && target.closest && target.closest('.screen')) return true;
    return false;
  }
  function stopSwipeCoast() {
    if (!swipeCoast) return;
    view.cancelAnimationFrame(swipeCoast);
    swipeCoast = 0;
  }
  function runSwipeCoast() {
    swipeCoast = 0;
    if (!swipeDrag && phoneSimOn && !layoutEditMode) {
      var vy = runSwipeCoast.vy || 0;
      if (Math.abs(vy) < 0.25) {
        runSwipeCoast.vy = 0;
        return;
      }
      if (swipeHost) swipeHost.scrollTop += vy;
      else view.scrollBy(0, vy);
      runSwipeCoast.vy = vy * 0.92;
      swipeCoast = view.requestAnimationFrame(runSwipeCoast);
    }
  }
  if (site.preview) {
    setPhoneSim(site.layoutMode === 'mobile');
    root.ownerDocument.addEventListener('pointerdown', function (event) {
      if (!phoneSimOn) return;
      var cursor = ensureTouchCursor();
      cursor.style.left = event.clientX + 'px';
      cursor.style.top = event.clientY + 'px';
      cursor.classList.add('down');
      stopSwipeCoast();
      swipeAfterDrag = false;
      if (layoutEditMode || event.button !== 0 || swipeBlocked(event)) {
        swipeDrag = null;
        return;
      }
      swipeHost = swipeScrollNode(event.target);
      swipeDrag = {
        id: event.pointerId,
        startY: event.clientY,
        lastY: event.clientY,
        lastT: view.performance ? view.performance.now() : Date.now(),
        vy: 0,
        moved: false
      };
    }, true);
    root.ownerDocument.addEventListener('pointermove', function (event) {
      if (!phoneSimOn) return;
      var cursor = ensureTouchCursor();
      cursor.style.left = event.clientX + 'px';
      cursor.style.top = event.clientY + 'px';
      if (!swipeDrag || event.pointerId !== swipeDrag.id || layoutEditMode) return;
      var now = view.performance ? view.performance.now() : Date.now();
      var dy = swipeDrag.lastY - event.clientY;
      if (Math.abs(event.clientY - swipeDrag.startY) > 5) swipeDrag.moved = true;
      if (swipeDrag.moved) {
        if (swipeHost) swipeHost.scrollTop += dy;
        else view.scrollBy(0, dy);
        var dt = Math.max(8, now - swipeDrag.lastT);
        swipeDrag.vy = dy * (16 / dt);
        swipeAfterDrag = true;
      }
      swipeDrag.lastY = event.clientY;
      swipeDrag.lastT = now;
    }, true);
    function endPhoneSwipe(event) {
      var cursor = ensureTouchCursor();
      cursor.classList.remove('down');
      if (!swipeDrag || (event && event.pointerId !== swipeDrag.id)) return;
      var vy = swipeDrag.moved ? swipeDrag.vy : 0;
      swipeDrag = null;
      if (!phoneSimOn || layoutEditMode || Math.abs(vy) < 0.25) return;
      runSwipeCoast.vy = vy;
      swipeCoast = view.requestAnimationFrame(runSwipeCoast);
    }
    root.ownerDocument.addEventListener('pointerup', endPhoneSwipe, true);
    root.ownerDocument.addEventListener('pointercancel', endPhoneSwipe, true);
    root.ownerDocument.addEventListener('click', function (event) {
      if (!swipeAfterDrag) return;
      swipeAfterDrag = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }
  if (site.preview) {
    view.addEventListener('message', function (event) {
      var data = event.data || {};
      if (data.type === 'kot-mini-test') {
        testMiniLaunch(data.kind);
        return;
      }
      if (data.type !== 'kot-layout-cmd') return;
      domNaturalDirty = true;
      if (data.edit != null) {
        layoutEditMode = !!data.edit;
        bindLayoutInput(layoutEditMode);
        if (!layoutEditMode) {
          layoutHidden = {};
          if (layoutOverlay) {
            layoutOverlay.style.display = 'none';
            layoutOverlay.style.pointerEvents = 'none';
          }
        }
      }
      if (data.gridStep) layoutGridStep = Math.max(1, Number(data.gridStep) || 4);
      if (data.pick != null) layoutPickId = String(data.pick || '');
      if (data.layoutMode) {
        site.layoutMode = data.layoutMode === 'mobile' ? 'mobile' : 'desktop';
        setPhoneSim(site.layoutMode === 'mobile');
      }
      if (data.layout) site.layout = splitLayoutSpace(data.layout);
      if (data.layoutDefault) site.layoutDefault = splitLayoutSpace(data.layoutDefault);
      if (data.hidden) layoutHidden = data.hidden;
      if (data.keepAspect != null) layoutKeepAspect = !!data.keepAspect;
      if (data.nudgeX || data.nudgeY) nudgeLayout(Number(data.nudgeX) || 0, Number(data.nudgeY) || 0);
      if (data.patch && data.patch.id) {
        var patchId = data.patch.id;
        var bag = layoutLive();
        var patchItem = null;
        (view.__layoutTargets || []).forEach(function (row) { if (row.id === patchId) patchItem = row; });
        if (!bag[patchId] && patchItem) writeLayoutFromView(patchItem, patchItem.rect);
        var nextRow = bag[patchId] || {};
        ['z', 'opacity', 'rotate', 'fit', 'locked'].forEach(function (key) {
          if (data.patch[key] != null) nextRow[key] = data.patch[key];
        });
        if (data.patch.locked === false) delete nextRow.locked;
        bag[patchId] = nextRow;
        if (data.patch.anchor != null && patchItem) applyAnchorKeepPlace(patchItem, data.patch.anchor);
        else if (data.patch.anchor != null) {
          if (data.patch.anchor === 'tl') delete nextRow.anchor;
          else nextRow.anchor = data.patch.anchor;
          bag[patchId] = nextRow;
        }
      }
      if (data.box && data.box.id) {
        var boxItem = null;
        (view.__layoutTargets || []).forEach(function (row) { if (row.id === data.box.id) boxItem = row; });
        if (boxItem) writeLayoutFromView(boxItem, data.box);
      }
      if (data.box || data.patch) postLayout('save', { label: data.label || '' });
      paintDomLayout();
      fitMachine();
    });
    root.ownerDocument.addEventListener('keydown', function (event) {
      if (!layoutEditMode) return;
      var step = (event.shiftKey ? 4 : 1) * Math.max(1, layoutGridStep || 4);
      if (event.key === 'ArrowLeft') { event.preventDefault(); nudgeLayout(-step, 0); }
      if (event.key === 'ArrowRight') { event.preventDefault(); nudgeLayout(step, 0); }
      if (event.key === 'ArrowUp') { event.preventDefault(); nudgeLayout(0, -step); }
      if (event.key === 'ArrowDown') { event.preventDefault(); nudgeLayout(0, step); }
      if ((event.ctrlKey || event.metaKey) && (event.key === 'z' || event.key === 'Z' || event.key === 'y' || event.key === 'Y')) {
        event.preventDefault();
        postLayout(event.key === 'y' || event.key === 'Y' ? 'redo' : 'undo');
      }
    });
    view.addEventListener('scroll', function () { drawLayoutOverlay(); }, true);
    root.ownerDocument.addEventListener('scroll', function () { drawLayoutOverlay(); }, true);
  }
  var motion = site.motion === 'snap' ? 'snap' : 'smooth';
  var tracks = (site.tracks || []).map(function (item) {
    var pages = (item.pages || []).map(function (page) {
      return { time: Math.max(0, Number(page.time) || 0), text: String(page.text || '') };
    });
    if (!pages.length) pages.push({ time: 0, text: '' });
    return {
      id: item.id || '',
      name: item.name || 'Трек',
      song: item.song || '',
      vocal: item.vocal || '',
      inst: item.inst || '',
      drums: item.drums || '',
      pages: pages,
      local: false
    };
  });
  if (!tracks.length) tracks.push({ id: 'empty', name: 'Трек', song: '', vocal: '', inst: '', drums: '', pages: [{ time: 0, text: '' }], local: false });
  var topRows = (site.top || []).slice(0, 100).sort(function (a, b) {
    function parseAmount(val) { return Number(String(val).replace(/[^\d.]/g, '')) || 0; }
    return parseAmount(b.sum) - parseAmount(a.sum);
  });
  var trackIndex = 0;
  var shown = -1;
  var lyricRowNodes = [];
  var lyricTopPad = null;
  var lyricBottomPad = null;
  var held = { left: false, right: false, up: false, down: false, jump: false };
  var keyHeld = { left: false, right: false, up: false, down: false, jump: false };
  var pointerHeld = { left: false, right: false, up: false, down: false, jump: false };
  var miniOn = false;
  var miniLayer = null;
  var miniGame = null;
  var climbView = null;
  var raf = 0;
  var seeking = false;
  var laserOn = false;
  var laserPointerDown = false;
  var yardLoop = 0;
  var yardTick = function () {};
  var reduced = view.matchMedia && view.matchMedia('(prefers-reduced-motion: reduce)').matches;

  root.innerHTML = '';
  root.dataset.phase = 'home';
  root.classList.add(motion === 'snap' ? 'motion-snap' : 'motion-smooth');
  if (site.font) {
    var fontStyle = root.ownerDocument.createElement('style');
    fontStyle.textContent = '@font-face{font-family:Gift;src:url("' + site.font + '");}';
    root.ownerDocument.head.appendChild(fontStyle);
  }

  var sky = root.ownerDocument.createElement('div');
  sky.className = 'sky';
  var canvas = root.ownerDocument.createElement('canvas');
  canvas.className = 'snow';
  var stage = root.ownerDocument.createElement('div');
  stage.className = 'stage';

  var home = root.ownerDocument.createElement('section');
  home.className = 'home';
  var title = root.ownerDocument.createElement('h1');
  title.textContent = site.title || 'Котость';
  function fitTitle() {
    var size = 52;
    title.style.fontSize = size + 'px';
    var limit = title.clientWidth;
    if (!limit) return;
    while (size > 16 && title.scrollWidth > limit + 1) {
      size -= 1;
      title.style.fontSize = size + 'px';
    }
  }
  var hello = root.ownerDocument.createElement('p');
  hello.className = 'lead';
  hello.textContent = site.greeting || '';
  var heroWrap = root.ownerDocument.createElement('div');
  heroWrap.className = 'hero-wrap';
  var heroKot = root.ownerDocument.createElement('div');
  heroKot.className = 'hero-kot';
  var standImg = root.ownerDocument.createElement('img');
  var blinkImg = root.ownerDocument.createElement('img');
  standImg.className = 'stand';
  blinkImg.className = 'blink';
  standImg.alt = '';
  blinkImg.alt = '';
  if (site.stand) standImg.src = site.stand;
  if (site.blink) blinkImg.src = site.blink;
  else if (site.stand) blinkImg.src = site.stand;
  var meowImgEl = root.ownerDocument.createElement('img');
  meowImgEl.className = 'meow';
  meowImgEl.alt = '';
  if (site.meowImg) {
    meowImgEl.src = site.meowImg;
    heroKot.classList.add('has-meow-img');
  }
  var mouthLayer = root.ownerDocument.createElement('canvas');
  mouthLayer.className = 'meow-mouth';
  mouthLayer.width = 160;
  mouthLayer.height = 200;
  heroKot.appendChild(standImg);
  heroKot.appendChild(blinkImg);
  heroKot.appendChild(meowImgEl);
  heroKot.appendChild(mouthLayer);
  var drumStickWrapL = null;
  var drumStickWrapR = null;
  var drumStickL = null;
  var drumStickR = null;
  if (site.drumStick) {
    drumStickWrapL = root.ownerDocument.createElement('div');
    drumStickWrapR = root.ownerDocument.createElement('div');
    drumStickWrapL.className = 'drum-stick-wrap-l';
    drumStickWrapR.className = 'drum-stick-wrap-r';
    drumStickL = root.ownerDocument.createElement('img');
    drumStickR = root.ownerDocument.createElement('img');
    drumStickL.className = 'drum-stick-l';
    drumStickR.className = 'drum-stick-r';
    drumStickL.alt = '';
    drumStickR.alt = '';
    drumStickL.src = site.drumStick;
    drumStickR.src = site.drumStick;
    drumStickWrapL.appendChild(drumStickL);
    drumStickWrapR.appendChild(drumStickR);
  }
  heroWrap.appendChild(heroKot);
  function makeDrumPart(kindClass, idleSrc, hitSrc) {
    var idle = idleSrc || hitSrc;
    var hit = hitSrc || idleSrc;
    if (!idle) return null;
    var part = root.ownerDocument.createElement('div');
    part.className = 'drum-part ' + kindClass;
    var body = root.ownerDocument.createElement('div');
    body.className = 'drum-part-body';
    var idleImg = root.ownerDocument.createElement('img');
    var hitImg = root.ownerDocument.createElement('img');
    idleImg.className = 'idle on';
    hitImg.className = 'hit';
    idleImg.alt = '';
    hitImg.alt = '';
    idleImg.src = idle;
    hitImg.src = hit;
    body.appendChild(idleImg);
    body.appendChild(hitImg);
    part.appendChild(body);
    return { part: part, body: body, idleImg: idleImg, hitImg: hitImg };
  }
  var drumKickPack = (site.drumKickIdle || site.drumKickHit) ? makeDrumPart('drum-kick', site.drumKickIdle, site.drumKickHit) : null;
  var drumSnarePack = (site.drumSnareIdle || site.drumSnareHit) ? makeDrumPart('drum-snare', site.drumSnareIdle, site.drumSnareHit) : null;
  var drumCymbalPack = (site.drumCymbalIdle || site.drumCymbalHit) ? makeDrumPart('drum-cymbal', site.drumCymbalIdle, site.drumCymbalHit) : null;
  var drumKick = drumKickPack ? drumKickPack.part : null;
  var drumSnare = drumSnarePack ? drumSnarePack.part : null;
  var drumCymbal = drumCymbalPack ? drumCymbalPack.part : null;
  var drumsMode = false;
  var drumsToggleBtn = null;
  if (drumKick || drumSnare || drumCymbal || site.drumStick) {
    drumsToggleBtn = root.ownerDocument.createElement('button');
    drumsToggleBtn.type = 'button';
    drumsToggleBtn.className = 'key drums-toggle';
    drumsToggleBtn.textContent = site.drumsBtnLabel || '🥁 Барабаны';
    drumsToggleBtn.addEventListener('click', function () {
      drumsMode = !drumsMode;
      drumsToggleBtn.classList.toggle('on', drumsMode);
      prof.log('🥁 Барабаны: ' + (drumsMode ? 'вкл' : 'выкл'));
    });
  }

  var bookEl = root.ownerDocument.createElement('div');
  bookEl.className = 'book';
  var player = root.ownerDocument.createElement('div');
  player.className = 'player';
  var playBtn = root.ownerDocument.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'key';
  var listenText = site.listenLabel || '▶ Слушать';
  if (listenText.indexOf('▶') === 0) {
    var playIco = root.ownerDocument.createElement('i');
    playIco.className = 'px-ico';
    playIco.innerHTML = pixelSvg('play');
    playBtn.appendChild(playIco);
    playBtn.appendChild(root.ownerDocument.createTextNode(listenText.replace(/^▶\s*/, '')));
  } else playBtn.textContent = listenText;
  var stopBtn = root.ownerDocument.createElement('button');
  stopBtn.type = 'button';
  stopBtn.className = 'key';
  var stopText = site.stopTrackLabel || '■ Стоп';
  if (stopText.indexOf('■') === 0) {
    var stopIco = root.ownerDocument.createElement('i');
    stopIco.className = 'px-ico';
    stopIco.innerHTML = pixelSvg('stop');
    stopBtn.appendChild(stopIco);
    stopBtn.appendChild(root.ownerDocument.createTextNode(stopText.replace(/^■\s*/, '')));
  } else stopBtn.textContent = stopText;
  var range = root.ownerDocument.createElement('input');
  range.className = 'bar';
  range.type = 'range';
  range.min = '0';
  range.max = '1000';
  range.value = '0';
  var lastRangeVal = '0';
  var timeEl = root.ownerDocument.createElement('span');
  timeEl.className = 'time';
  timeEl.textContent = '0:00';
  var lastTimeText = '0:00';
  player.appendChild(playBtn);
  player.appendChild(stopBtn);
  player.appendChild(range);
  player.appendChild(timeEl);
  var stemRow = root.ownerDocument.createElement('div');
  stemRow.className = 'stems';
  player.appendChild(stemRow);
  var note = root.ownerDocument.createElement('p');
  note.className = 'note';
  note.textContent = 'Пока нет трека. Можно выбрать свой файл.';
  var pickRow = root.ownerDocument.createElement('div');
  pickRow.className = 'pick-row';
  var pickBtn = root.ownerDocument.createElement('button');
  pickBtn.type = 'button';
  pickBtn.className = 'key';
  pickBtn.textContent = site.pickTrackLabel || 'Выбрать трек';
  var localBtn = root.ownerDocument.createElement('button');
  localBtn.type = 'button';
  localBtn.className = 'key';
  localBtn.textContent = site.localTrackLabel || 'Свой файл';
  var localFile = root.ownerDocument.createElement('input');
  localFile.type = 'file';
  localFile.accept = 'audio/*';
  localFile.hidden = true;
  pickRow.appendChild(pickBtn);
  pickRow.appendChild(localBtn);
  pickRow.appendChild(localFile);

  var donateWrap = root.ownerDocument.createElement('div');
  donateWrap.className = 'donate-wrap';
  var donate = root.ownerDocument.createElement(site.donateUrl ? 'a' : 'span');
  donate.className = 'key' + (site.donateUrl ? '' : ' off');
  donate.textContent = site.donateLabel || 'Донат';
  if (site.donateUrl) {
    donate.href = site.donateUrl;
    donate.target = '_blank';
    donate.rel = 'noopener noreferrer';
  }
  donateWrap.appendChild(donate);
  var gameWrap = root.ownerDocument.createElement('div');
  gameWrap.className = 'game-wrap';
  var gameBtn = root.ownerDocument.createElement('button');
  gameBtn.type = 'button';
  gameBtn.className = 'key';
  gameBtn.textContent = site.playLabel || 'Играть';
  gameWrap.appendChild(gameBtn);

  var banner = root.ownerDocument.createElement('div');
  banner.className = 'banner';
  banner.appendChild(title);
  banner.appendChild(hello);
  home.appendChild(banner);
  home.appendChild(heroWrap);
  if (drumKick) home.appendChild(drumKick);
  if (drumSnare) home.appendChild(drumSnare);
  if (drumCymbal) home.appendChild(drumCymbal);
  if (drumStickWrapL) home.appendChild(drumStickWrapL);
  if (drumStickWrapR) home.appendChild(drumStickWrapR);
  if (drumsToggleBtn) home.appendChild(drumsToggleBtn);
  home.appendChild(bookEl);
  home.appendChild(player);
  home.appendChild(note);
  home.appendChild(pickRow);
  home.appendChild(donateWrap);
  home.appendChild(gameWrap);

  var fit = root.ownerDocument.createElement('div');
  fit.className = 'fit';
  var machine = root.ownerDocument.createElement('div');
  machine.className = 'machine';
  var cabinet = root.ownerDocument.createElement('div');
  cabinet.className = 'cabinet';
  var marquee = root.ownerDocument.createElement('div');
  marquee.className = 'marquee';
  marquee.textContent = site.marqueeTop || 'ТОП ДОНАТОВ';
  var screen = root.ownerDocument.createElement('div');
  screen.className = 'screen';
  var field = root.ownerDocument.createElement('div');
  field.className = 'field';
  var board = root.ownerDocument.createElement('ol');
  board.className = 'board';
  function glyphs(text) {
    return String(text || '').split('').map(function (ch) {
      if (ch === ' ') return ' ';
      return '<span class="slot"><span class="ch">' + String(ch).replace(/[&<>"']/g, function (mark) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[mark];
      }) + '</span></span>';
    }).join('');
  }
  if (topRows.length) {
    board.innerHTML = topRows.map(function (row, index) {
      return '<li class="place"><span class="rank">' + (index + 1) + '</span><span class="nick">' + glyphs(row.nick) + '</span><span class="sum">' + glyphs(String(row.sum)) + ' ₽</span></li>';
    }).join('');
    field.appendChild(board);
  } else {
    var empty = root.ownerDocument.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Пока пусто';
    field.appendChild(empty);
  }
  var yardKot = root.ownerDocument.createElement('div');
  yardKot.className = 'yard-kot';
  var yardImg = root.ownerDocument.createElement('img');
  yardImg.alt = '';
  if (site.stand) {
    yardImg.src = site.stand;
    yardKot.appendChild(yardImg);
  } else {
    yardKot.appendChild(root.ownerDocument.createElement('i'));
  }
  var beam = root.ownerDocument.createElement('i');
  beam.className = 'beam';
  beam.hidden = true;
  var dot = root.ownerDocument.createElement('i');
  dot.className = 'dot';
  dot.hidden = true;
  var laserBtn = root.ownerDocument.createElement('button');
  laserBtn.type = 'button';
  laserBtn.className = 'key laser-key';
  laserBtn.textContent = site.laserLabel || 'Лазерная указка';
  field.appendChild(yardKot);
  field.appendChild(beam);
  field.appendChild(dot);
  field.appendChild(laserBtn);

  var climb = root.ownerDocument.createElement('div');
  climb.className = 'climb';
  var world = root.ownerDocument.createElement('div');
  world.className = 'world';
  var actor = root.ownerDocument.createElement('div');
  actor.className = 'actor';
  var actorImg = root.ownerDocument.createElement('img');
  actorImg.alt = '';
  actor.appendChild(actorImg);
  world.appendChild(actor);
  climb.appendChild(world);
  var tally = root.ownerDocument.createElement('div');
  tally.className = 'tally';
  tally.textContent = '0';
  var flakes = root.ownerDocument.createElement('canvas');
  flakes.className = 'flakes';
  var glass = root.ownerDocument.createElement('div');
  glass.className = 'glass';
  screen.appendChild(field);
  screen.appendChild(climb);
  screen.appendChild(tally);
  screen.appendChild(flakes);
  screen.appendChild(glass);

  var deck = root.ownerDocument.createElement('div');
  deck.className = 'deck';
  var pad = root.ownerDocument.createElement('div');
  pad.className = 'pad';
  function pixelSvg(kind) {
    if (kind === 'left') return '<svg viewBox="0 0 5 7" fill="currentColor" shape-rendering="crispEdges"><rect x="3" y="0" width="1" height="7"/><rect x="2" y="1" width="1" height="5"/><rect x="1" y="2" width="1" height="3"/><rect x="0" y="3" width="1" height="1"/></svg>';
    if (kind === 'right') return '<svg viewBox="0 0 5 7" fill="currentColor" shape-rendering="crispEdges"><rect x="1" y="0" width="1" height="7"/><rect x="2" y="1" width="1" height="5"/><rect x="3" y="2" width="1" height="3"/><rect x="4" y="3" width="1" height="1"/></svg>';
    if (kind === 'up') return '<svg viewBox="0 0 7 5" fill="currentColor" shape-rendering="crispEdges"><rect x="0" y="3" width="7" height="1"/><rect x="1" y="2" width="5" height="1"/><rect x="2" y="1" width="3" height="1"/><rect x="3" y="0" width="1" height="1"/></svg>';
    if (kind === 'down') return '<svg viewBox="0 0 7 5" fill="currentColor" shape-rendering="crispEdges"><rect x="0" y="1" width="7" height="1"/><rect x="1" y="2" width="5" height="1"/><rect x="2" y="3" width="3" height="1"/><rect x="3" y="4" width="1" height="1"/></svg>';
    if (kind === 'play') return '<svg viewBox="0 0 5 7" fill="currentColor" shape-rendering="crispEdges"><rect x="0" y="0" width="1" height="7"/><rect x="1" y="1" width="1" height="5"/><rect x="2" y="2" width="1" height="3"/><rect x="3" y="3" width="1" height="1"/></svg>';
    return '<svg viewBox="0 0 6 6" fill="currentColor" shape-rendering="crispEdges"><rect x="0" y="0" width="6" height="6"/></svg>';
  }
  function pixelArrow(dir) {
    var mark = root.ownerDocument.createElement('i');
    mark.className = 'px-arrow';
    mark.innerHTML = pixelSvg(dir === 'left' ? 'left' : (dir === 'right' ? 'right' : (dir === 'down' ? 'down' : 'up')));
    return mark;
  }
  var upBtn = root.ownerDocument.createElement('button');
  upBtn.type = 'button';
  upBtn.className = 'key pad-u';
  upBtn.appendChild(pixelArrow('up'));
  var leftBtn = root.ownerDocument.createElement('button');
  leftBtn.type = 'button';
  leftBtn.className = 'key pad-l';
  leftBtn.appendChild(pixelArrow('left'));
  var rightBtn = root.ownerDocument.createElement('button');
  rightBtn.type = 'button';
  rightBtn.className = 'key pad-r';
  rightBtn.appendChild(pixelArrow('right'));
  var downBtn = root.ownerDocument.createElement('button');
  downBtn.type = 'button';
  downBtn.className = 'key pad-d';
  downBtn.appendChild(pixelArrow('down'));
  pad.appendChild(upBtn);
  pad.appendChild(leftBtn);
  pad.appendChild(rightBtn);
  pad.appendChild(downBtn);
  var sideKeys = root.ownerDocument.createElement('div');
  sideKeys.className = 'side-keys';
  var jumpBtn = root.ownerDocument.createElement('button');
  jumpBtn.type = 'button';
  jumpBtn.className = 'key jump-key';
  jumpBtn.textContent = site.jumpBtnLabel || 'Прыжок';
  var stopGame = root.ownerDocument.createElement('button');
  stopGame.type = 'button';
  stopGame.className = 'key stop-key';
  stopGame.textContent = site.stopGameLabel || 'Стоп';
  sideKeys.appendChild(jumpBtn);
  sideKeys.appendChild(stopGame);
  deck.appendChild(pad);
  deck.appendChild(sideKeys);

  var garland = root.ownerDocument.createElement('div');
  garland.className = 'garland';
  for (var bulb = 0; bulb < 8; bulb++) garland.appendChild(root.ownerDocument.createElement('b'));
  var foot = root.ownerDocument.createElement('div');
  foot.className = 'foot';
  var toys = root.ownerDocument.createElement('div');
  toys.className = 'toys';
  [
    { id: 'red', color: '#d6453a' },
    { id: 'green', color: '#2f8f4a' },
    { id: 'blue', color: '#3a6fbf' },
    { id: 'gold', color: '#f0c14a' },
    { id: 'purple', color: '#7a3db5' }
  ].forEach(function (item) {
    var toy = root.ownerDocument.createElement('button');
    toy.type = 'button';
    toy.className = 'toy';
    toy.setAttribute('data-color', item.id);
    var lamp = root.ownerDocument.createElement('i');
    lamp.style.background = item.color;
    toy.appendChild(lamp);
    toys.appendChild(toy);
  });
  var plate = root.ownerDocument.createElement('div');
  plate.className = 'plate';
  for (var screw = 0; screw < 4; screw++) plate.appendChild(root.ownerDocument.createElement('i'));
  var coin = root.ownerDocument.createElement('div');
  coin.className = 'coin';
  plate.appendChild(coin);
  foot.appendChild(toys);
  foot.appendChild(plate);
  var grill = root.ownerDocument.createElement('div');
  grill.className = 'grill';
  cabinet.appendChild(marquee);
  cabinet.appendChild(garland);
  cabinet.appendChild(screen);
  cabinet.appendChild(deck);
  cabinet.appendChild(foot);
  cabinet.appendChild(grill);
  machine.appendChild(cabinet);
  fit.appendChild(machine);

  var sheet = root.ownerDocument.createElement('div');
  sheet.className = 'sheet';
  var sheetCard = root.ownerDocument.createElement('div');
  sheetCard.className = 'sheet-card';
  sheet.appendChild(sheetCard);
  stage.appendChild(home);
  stage.appendChild(fit);
  stage.appendChild(sheet);

  var skyPics = { night: null, day: null, sunset: null };
  function makeSkyLayer(name, url, key) {
    var layer = root.ownerDocument.createElement('div');
    layer.className = 'sky-layer ' + name;
    sky.appendChild(layer);
    if (url) {
      var probe = root.ownerDocument.createElement('img');
      probe.alt = '';
      probe.addEventListener('load', function () {
        skyPics[key] = probe;
        layer.style.backgroundImage = 'url("' + url + '")';
      });
      probe.src = url;
    }
    return layer;
  }
  var skyNight = makeSkyLayer('sky-night', site.bg, 'night');
  var skyDay = makeSkyLayer('sky-day', site.bgDay, 'day');
  var skySunset = makeSkyLayer('sky-sunset', site.bgSunset, 'sunset');
  var skyStars = [];
  for (var s = 0; s < 26; s++) {
    skyStars.push({
      x: 0.03 + Math.random() * 0.94,
      y: 0.02 + Math.random() * 0.34,
      s: 1 + Math.floor(Math.random() * 3),
      phase: Math.random() * Math.PI * 2
    });
  }
  function punchDarkSprite(img) {
    if (!img || img.dataset.cut === '1' || !img.naturalWidth) return;
    try {
      var cut = root.ownerDocument.createElement('canvas');
      cut.width = img.naturalWidth;
      cut.height = img.naturalHeight;
      var cg = cut.getContext('2d');
      cg.drawImage(img, 0, 0);
      var data = cg.getImageData(0, 0, cut.width, cut.height);
      var px = data.data;
      if (!(px[0] < 16 && px[1] < 16 && px[2] < 16)) return;
      for (var i = 0; i < px.length; i += 4) {
        if (px[i] < 16 && px[i + 1] < 16 && px[i + 2] < 16) px[i + 3] = 0;
      }
      cg.putImageData(data, 0, 0);
      img.dataset.cut = '1';
      img.src = cut.toDataURL('image/png');
    } catch (error) {}
  }
  function makeSkyBody(kind, src, fallback) {
    var body = root.ownerDocument.createElement('div');
    body.className = kind;
    var aura = root.ownerDocument.createElement('i');
    aura.className = 'aura';
    var img = root.ownerDocument.createElement('img');
    img.src = src;
    img.alt = '';
    img.addEventListener('load', function () { punchDarkSprite(img); });
    img.addEventListener('error', function () {
      img.style.background = fallback;
      img.style.borderRadius = '50%';
    });
    body.appendChild(aura);
    body.appendChild(img);
    sky.appendChild(body);
    return { el: body, img: img };
  }
  var moonPack = makeSkyBody('moon', site.moon || 'images/moon.png', '#f4e7b0');
  var sunPack = makeSkyBody('sun', site.sun || 'images/sun.png', '#ffe27a');
  var moon = moonPack.el;
  var moonImg = moonPack.img;
  var sun = sunPack.el;
  var sunImg = sunPack.img;
  var skyTime = 0.68;
  var skyRate = 1;
  var skyDrag = null;
  var skySpringKind = '';
  var skyDragOffsetY = 0;
  var skySpringFrom = 0;
  var skySpringAt = 0;
  var skyClock = 0;
  var lastNightOp = '';
  var lastDayOp = '';
  var lastSunsetOp = '';
  function skySmooth(x, a, b) {
    if (x <= a) return 0;
    if (x >= b) return 1;
    var u = (x - a) / (b - a);
    return u * u * (3 - 2 * u);
  }
  function skyWrap(t) {
    t = t % 1;
    if (t < 0) t += 1;
    return t;
  }
  function skyMix(t) {
    t = skyWrap(t);
    var day = 0;
    var sunset = 0;
    var night = 0;
    if (t >= 0.12 && t <= 0.38) day = 1;
    else if (t > 0.02 && t < 0.12) day = skySmooth(t, 0.02, 0.12);
    else if (t > 0.38 && t < 0.50) day = 1 - skySmooth(t, 0.38, 0.50);
    else if (t >= 0.98) day = skySmooth(t, 0.98, 1) * 0.15;
    else if (t < 0.02) day = 0.15 * (1 - skySmooth(t, 0, 0.02));
    if (t >= 0.56 && t <= 0.90) night = 1;
    else if (t > 0.50 && t < 0.56) night = skySmooth(t, 0.50, 0.56);
    else if (t > 0.90 && t < 0.98) night = 1 - skySmooth(t, 0.90, 0.98);
    if (t >= 0.38 && t <= 0.56) {
      if (t < 0.48) sunset = skySmooth(t, 0.38, 0.48);
      else if (t <= 0.50) sunset = 1;
      else sunset = 1 - skySmooth(t, 0.50, 0.56);
    } else if (t >= 0.90 || t <= 0.12) {
      if (t >= 0.90 && t < 0.98) sunset = skySmooth(t, 0.90, 0.98);
      else if (t >= 0.98 || t <= 0.02) sunset = 1;
      else sunset = 1 - skySmooth(t, 0.02, 0.12);
    }
    return { day: day, sunset: sunset, night: night };
  }
  function skyStarAlpha(mix) {
    return Math.max(0.05, Math.min(1, 0.05 + mix.sunset * 0.35 + mix.night * 0.95));
  }
  function skyBodyBox() {
    var w = view.innerWidth || 1;
    var h = view.innerHeight || 1;
    var size = Math.max(72, Math.min(w, h) * 0.18);
    return { w: w, h: h, size: size };
  }
  function skyArcPoint(progress, box) {
    var p = Math.max(0, Math.min(1, progress));
    var left = -box.size + p * (box.w + box.size);
    var horizon = box.h * 0.30;
    var rise = box.h * 0.20;
    var top = horizon - rise * Math.sin(p * Math.PI);
    return { left: left, top: top };
  }
  function skySunProgress(t) {
    t = skyWrap(t);
    if (t >= 0.94) return (t - 0.94) / 0.56;
    if (t < 0.50) return (t + 0.06) / 0.56;
    return -1;
  }
  function skyMoonProgress(t) {
    t = skyWrap(t);
    if (t >= 0.44) return (t - 0.44) / 0.56;
    return -1;
  }
  function skyCanGrab(event) {
    if (!event) return false;
    var target = event.target;
    if (target && target.closest && target.closest('button,a,input,textarea,select,.sheet,.layout-inspector')) return false;
    return !!skyBodyAt(event.clientX, event.clientY);
  }
  function skyHitBody(body, x, y) {
    if (!body || body.style.display === 'none') return false;
    var rect = body.getBoundingClientRect();
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }
  function skyBodyAt(x, y) {
    if (skyHitBody(sun, x, y)) return sun;
    if (skyHitBody(moon, x, y)) return moon;
    return null;
  }
  function sizeSkyBodies() {
    var box = skyBodyBox();
    var sz = Math.round(box.size) + 'px';
    sun.style.width = sz;
    sun.style.height = sz;
    moon.style.width = sz;
    moon.style.height = sz;
  }
  function placeSkyBody(el, progress, box, offsetY) {
    if (progress < 0) {
      if (el._lastVis !== false) {
        el._lastVis = false;
        el.style.display = 'none';
      }
      return;
    }
    var point = skyArcPoint(progress, box);
    if (el._lastVis !== true) {
      el._lastVis = true;
      el.style.display = 'block';
    }
    var pos = 'translate3d(' + point.left.toFixed(2) + 'px,' + (point.top + offsetY).toFixed(2) + 'px,0)';
    if (el._lastPos !== pos) {
      el._lastPos = pos;
      el.style.transform = pos;
    }
  }
  function paintSky() {
    var mix = skyMix(skyTime);
    var nightOp = mix.night.toFixed(3);
    var dayOp = mix.day.toFixed(3);
    var sunsetOp = mix.sunset.toFixed(3);
    if (nightOp !== lastNightOp) {
      lastNightOp = nightOp;
      skyNight.style.opacity = nightOp;
    }
    if (dayOp !== lastDayOp) {
      lastDayOp = dayOp;
      skyDay.style.opacity = dayOp;
    }
    if (sunsetOp !== lastSunsetOp) {
      lastSunsetOp = sunsetOp;
      skySunset.style.opacity = sunsetOp;
    }
    var box = skyBodyBox();
    var hold = skyDrag ? skyDrag.kind : skySpringKind;
    placeSkyBody(sun, skySunProgress(skyTime), box, hold === 'sun' ? skyDragOffsetY : 0);
    placeSkyBody(moon, skyMoonProgress(skyTime), box, hold === 'moon' ? skyDragOffsetY : 0);
  }
  function skyTick(now) {
    if (!skyClock) skyClock = now;
    var dt = Math.min(0.05, (now - skyClock) / 1000);
    skyClock = now;
    var targetRate = 1;
    if (mixPlaying()) {
      var moonP = skyMoonProgress(skyTime);
      if (moonP < 0) targetRate = 10;
      else if (moonP < 0.22) targetRate = 10 - 9.9 * skySmooth(moonP, 0, 0.22);
      else if (moonP < 0.85) targetRate = 0.1;
      else targetRate = 0.1 + 9.9 * skySmooth(moonP, 0.85, 1.0);
    }
    skyRate += (targetRate - skyRate) * Math.min(1, dt * 1.8);
    if (!skyDrag) skyTime = skyWrap(skyTime + (dt / 120) * skyRate);
    if (skySpringAt) {
      var u = Math.min(1, (now - skySpringAt) / 350);
      var ease = 1 - Math.pow(1 - u, 3);
      skyDragOffsetY = skySpringFrom * (1 - ease);
      if (u >= 1) {
        skyDragOffsetY = 0;
        skySpringAt = 0;
        skySpringKind = '';
      }
    }
    paintSky();
  }
  function onSkyDown(event) {
    if (!skyCanGrab(event)) return;
    event.preventDefault();
    event.stopPropagation();
    var body = skyBodyAt(event.clientX, event.clientY);
    var kind = body === sun ? 'sun' : 'moon';
    var box = skyBodyBox();
    var p = Math.max(0, Math.min(1, (event.clientX + box.size * 0.5) / (box.w + box.size)));
    if (kind === 'sun') {
      skyTime = skyWrap(0.94 + p * 0.56);
      if (skyTime >= 0.50 && skyTime < 0.94) skyTime = 0.499;
    } else {
      skyTime = Math.min(0.999, 0.44 + p * 0.56);
    }
    var progress = kind === 'sun' ? skySunProgress(skyTime) : skyMoonProgress(skyTime);
    var point = skyArcPoint(Math.max(0, progress), box);
    skyDrag = { id: event.pointerId, kind: kind };
    skyDragOffsetY = (event.clientY - box.size * 0.5) - point.top;
    skySpringAt = 0;
    skySpringKind = '';
    try { body.setPointerCapture(event.pointerId); } catch (error) {}
    paintSky();
  }
  function onSkyMove(event) {
    if (!skyDrag || event.pointerId !== skyDrag.id) return;
    event.preventDefault();
    var box = skyBodyBox();
    var p = Math.max(0, Math.min(1, (event.clientX + box.size * 0.5) / (box.w + box.size)));
    if (skyDrag.kind === 'sun') {
      skyTime = skyWrap(0.94 + p * 0.56);
      if (skyTime >= 0.50 && skyTime < 0.94) skyTime = 0.499;
    } else {
      skyTime = Math.min(0.999, 0.44 + p * 0.56);
    }
    var progress = skyDrag.kind === 'sun' ? skySunProgress(skyTime) : skyMoonProgress(skyTime);
    var point = skyArcPoint(Math.max(0, progress), box);
    skyDragOffsetY = (event.clientY - box.size * 0.5) - point.top;
    paintSky();
  }
  function onSkyUp(event) {
    if (!skyDrag || (event && event.pointerId !== skyDrag.id)) return;
    skySpringKind = skyDrag.kind;
    skyDrag = null;
    skySpringFrom = skyDragOffsetY;
    skySpringAt = view.performance ? view.performance.now() : Date.now();
  }
  root.ownerDocument.addEventListener('pointerdown', onSkyDown, true);
  root.ownerDocument.addEventListener('pointermove', onSkyMove, true);
  root.ownerDocument.addEventListener('pointerup', onSkyUp, true);
  root.ownerDocument.addEventListener('pointercancel', onSkyUp, true);
  view.addEventListener('resize', function () {
    sizeSkyBodies();
    paintSky();
  });
  sizeSkyBodies();
  paintSky();
  sky.appendChild(canvas);
  sky.appendChild(stage);
  root.appendChild(sky);
  sky.addEventListener('contextmenu', function (event) {
    var tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    event.preventDefault();
  });
  sky.addEventListener('dragstart', function (event) {
    event.preventDefault();
  });

  var zoomDoc = root.ownerDocument;
  var lastTapAt = 0;
  zoomDoc.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
  zoomDoc.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
  zoomDoc.addEventListener('gesturechange', function (e) { e.preventDefault(); }, { passive: false });
  zoomDoc.addEventListener('touchend', function (e) {
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var now = Date.now();
    if (now - lastTapAt <= 320) e.preventDefault();
    lastTapAt = now;
  }, { passive: false });

  var audio = root.ownerDocument.createElement('audio');
  audio.preload = 'auto';
  home.appendChild(audio);
  var lead = { id: 'song', el: audio, on: true, lead: true };
  var mates = [];
  var mixCtx = null;
  var trackBpm = { sig: '', offline: 0, offset: 0, live: 0, intervals: [], lastBeatAt: 0, snareCenter: 440 };
  var bpmCache = {};
  var mixBus = null;
  var masterAnalyser = null;
  var masterFreq = null;
  var masterWave = null;
  function ensureMixBus() {
    if (!mixCtx || mixBus) return;
    mixBus = mixCtx.createGain();
    masterAnalyser = mixCtx.createAnalyser();
    masterAnalyser.fftSize = 1024;
    masterAnalyser.smoothingTimeConstant = 0.25;
    masterAnalyser.minDecibels = -85;
    masterAnalyser.maxDecibels = -18;
    mixBus.connect(masterAnalyser);
    masterAnalyser.connect(mixCtx.destination);
    masterFreq = new Uint8Array(masterAnalyser.frequencyBinCount);
    masterWave = new Uint8Array(masterAnalyser.fftSize);
  }
  function tuneParts(item) {
    var list = [];
    if (!item) return list;
    if (item.song) list.push({ id: 'song', url: item.song });
    if (item.vocal) list.push({ id: 'vocal', url: item.vocal });
    if (item.inst) list.push({ id: 'inst', url: item.inst });
    if (item.drums) list.push({ id: 'drums', url: item.drums });
    return list;
  }
  function stemTitle(id) {
    if (id === 'vocal') return 'Вокал';
    if (id === 'inst') return 'Музыка';
    if (id === 'drums') return 'Ударные';
    return 'Трек';
  }
  function voiceList() {
    var list = [];
    if (lead.el && lead.el.getAttribute('src')) list.push(lead);
    mates.forEach(function (mate) { list.push(mate); });
    return list;
  }
  function paintStems(parts) {
    stemRow.innerHTML = '';
    var switches = parts.filter(function (part) { return part.id !== 'song'; });
    if (switches.length < 2) return;
    switches.forEach(function (part) {
      var button = root.ownerDocument.createElement('button');
      button.type = 'button';
      button.className = 'stem';
      button.textContent = stemTitle(part.id);
      button.addEventListener('click', function () {
        var voice = part.id === lead.id ? lead : null;
        if (!voice) {
          for (var i = 0; i < mates.length; i++) if (mates[i].id === part.id) voice = mates[i];
        }
        if (!voice) return;
        voice.on = !voice.on;
        voice.el.volume = voice.on ? 1 : 0;
        button.classList.toggle('off', !voice.on);
        prof.log('Стем ' + stemTitle(part.id) + ': ' + (voice.on ? 'вкл' : 'выкл'));
      });
      stemRow.appendChild(button);
    });
  }
  function mountTune(item) {
    trackBpm = { sig: '', offline: 0, offset: 0, live: 0, intervals: [], lastBeatAt: 0, snareCenter: 440 };
    mates.forEach(function (mate) {
      mate.el.pause();
      if (mate.el.parentNode) mate.el.parentNode.removeChild(mate.el);
    });
    mates = [];
    var parts = tuneParts(item);
    paintStems(parts);
    if (!parts.length) {
      audio.removeAttribute('src');
      try { audio.load(); } catch (error) {}
      lead.id = 'song';
      lead.on = true;
      range.disabled = true;
      note.hidden = false;
      timeEl.textContent = '';
      lastTimeText = '';
      return;
    }
    lead.id = parts[0].id;
    lead.on = true;
    audio.src = parts[0].url;
    range.disabled = false;
    note.hidden = true;
    timeEl.textContent = '0:00';
    lastTimeText = '0:00';
    for (var i = 1; i < parts.length; i++) {
      var el = root.ownerDocument.createElement('audio');
      el.preload = 'auto';
      el.src = parts[i].url;
      home.appendChild(el);
      mates.push({ id: parts[i].id, el: el, on: true });
      el.addEventListener('loadedmetadata', paintTime);
      el.addEventListener('timeupdate', paintTime);
    }
    var bpmUrl = item && (item.drums || item.song || item.inst);
    if (bpmUrl) analyzeTrackBpm(bpmUrl, (item.id || '') + ':' + (item.name || ''));
  }
  function mixDuration() {
    var longest = 0;
    voiceList().forEach(function (voice) {
      var length = voice.el && voice.el.duration;
      if (isFinite(length) && length > longest) longest = length;
    });
    return longest;
  }
  function mixTime() {
    var time = 0;
    voiceList().forEach(function (voice) {
      if (!voice.el) return;
      var now = voice.el.ended ? (voice.el.duration || 0) : (voice.el.currentTime || 0);
      if (now > time) time = now;
    });
    return time;
  }
  function mixPlaying() {
    return voiceList().some(function (voice) {
      return voice.el && voice.el.readyState >= 2 && !voice.el.paused && !voice.el.ended;
    });
  }
  function seekAll(time) {
    voiceList().forEach(function (voice) {
      var length = voice.el.duration;
      var next = time;
      if (isFinite(length) && next > length) next = length;
      try { voice.el.currentTime = next; } catch (error) {}
    });
  }
  function pauseAll() {
    voiceList().forEach(function (voice) { voice.el.pause(); });
  }
  function playAll() {
    armEar();
    var time = mixTime();
    if (mixDuration() && time >= mixDuration() - 0.05) {
      seekAll(0);
      time = 0;
    }
    voiceList().forEach(function (voice) {
      var length = voice.el.duration;
      // Короткая дорожка уже кончилась, а длинная ещё играет: короткую снова не запускаем.
      if (isFinite(length) && time >= length - 0.05 && time < mixDuration() - 0.05) return;
      if (!voice.lead && Math.abs((voice.el.currentTime || 0) - time) > 0.08) {
        try { voice.el.currentTime = Math.min(time, isFinite(length) ? length : time); } catch (error) {}
      }
      voice.el.volume = voice.on ? 1 : 0;
      var pending = voice.el.play();
      if (pending && pending.catch) pending.catch(function () {});
    });
  }

  function clock(seconds) {
    seconds = Math.max(0, Number(seconds) || 0);
    var mins = Math.floor(seconds / 60);
    var rest = Math.floor(seconds % 60);
    return mins + ':' + (rest < 10 ? '0' : '') + rest;
  }
  function lyricLines() {
    var item = tracks[trackIndex] || { pages: [{ time: 0, text: '' }] };
    return (item.pages && item.pages.length ? item.pages : [{ time: 0, text: '' }]).slice().sort(function (a, b) { return a.time - b.time; });
  }
  function renderLyrics() {
    var pages = lyricLines();
    bookEl.innerHTML = '';
    var topPad = root.ownerDocument.createElement('div');
    topPad.className = 'lyric-pad';
    var bottomPad = root.ownerDocument.createElement('div');
    bottomPad.className = 'lyric-pad';
    bookEl.appendChild(topPad);
    lyricTopPad = topPad;
    lyricBottomPad = bottomPad;
    lyricRowNodes = [];
    pages.forEach(function (page) {
      var row = root.ownerDocument.createElement('button');
      row.type = 'button';
      row.className = 'lyric';
      row.textContent = String(page.text || ' ').split('\n')[0];
      row.addEventListener('click', function () {
        if (!tuneParts(tracks[trackIndex]).length) return;
        seekAll(page.time);
        playAll();
        sync(page.time);
      });
      bookEl.appendChild(row);
      lyricRowNodes.push(row);
    });
    bookEl.appendChild(bottomPad);
    shown = -1;
  }
  function sync(time) {
    if (!bookEl.clientHeight) return;
    var pages = lyricLines();
    var index = 0;
    for (var i = 0; i < pages.length; i++) if (time + 0.012 >= pages[i].time) index = i;
    var rows = lyricRowNodes;
    for (var n = 0; n < rows.length; n++) rows[n].classList.toggle('on', n === index);
    if (rows[index] && index !== shown) {
      var row = rows[index];
      var padH = Math.max(0, (bookEl.clientHeight - row.offsetHeight) / 2);
      if (lyricTopPad) lyricTopPad.style.height = padH + 'px';
      if (lyricBottomPad) lyricBottomPad.style.height = padH + 'px';
      var top = row.getBoundingClientRect().top - bookEl.getBoundingClientRect().top + bookEl.scrollTop;
      var target = top - (bookEl.clientHeight - row.offsetHeight) / 2;
      bookEl.scrollTo({ top: Math.max(0, target), behavior: motion === 'snap' ? 'auto' : 'smooth' });
    }
    shown = index;
  }
  function paintTime() {
    var length = mixDuration();
    if (!length || seeking) return;
    var time = mixTime();
    var nextRange = String(Math.round(time / length * 1000));
    var nextTime = clock(time) + ' / ' + clock(length);
    if (nextRange !== lastRangeVal) {
      lastRangeVal = nextRange;
      range.value = nextRange;
    }
    if (nextTime !== lastTimeText) {
      lastTimeText = nextTime;
      timeEl.textContent = nextTime;
    }
  }
  function chooseTrack(index) {
    if (!tracks.length) return;
    if (index < 0) index = 0;
    if (index >= tracks.length) index = tracks.length - 1;
    trackIndex = index;
    prof.log('Трек: ' + ((tracks[index] && tracks[index].name) || ('#' + (index + 1))));
    pauseAll();
    mountTune(tracks[index]);
    try { seekAll(0); } catch (error) {}
    renderLyrics();
    sync(0);
    range.value = '0';
    lastRangeVal = '0';
    timeEl.textContent = tuneParts(tracks[index]).length ? '0:00' : '';
    lastTimeText = timeEl.textContent;
    note.hidden = !!tuneParts(tracks[index]).length;
    paintSheet();
  }
  function paintSheet() {
    sheetCard.innerHTML = '<h2>Треки</h2>';
    tracks.forEach(function (item, index) {
      var button = root.ownerDocument.createElement('button');
      button.type = 'button';
      button.className = 'track-btn' + (index === trackIndex ? ' on' : '');
      button.textContent = (item.local ? 'Свой: ' : '') + (item.name || 'Трек');
      button.addEventListener('click', function () {
        chooseTrack(index);
        sheet.classList.remove('show');
      });
      sheetCard.appendChild(button);
    });
    var close = root.ownerDocument.createElement('button');
    close.type = 'button';
    close.className = 'track-btn';
    close.textContent = 'Закрыть';
    close.addEventListener('click', function () { sheet.classList.remove('show'); });
    sheetCard.appendChild(close);
  }

  function setPhase(name) {
    if (name === 'climb') prof.log('Играть → платформер');
    else if (name === 'home') prof.log('Стоп → главная');
    root.dataset.phase = name;
    domNaturalDirty = true;
    marquee.textContent = name === 'climb' ? (site.marqueeGame || 'КОТОСТЬ') : (site.marqueeTop || 'ТОП ДОНАТОВ');
    if (name !== 'climb') {
      miniOn = false;
      root.classList.remove('mini-play');
      stopGame.textContent = site.stopGameLabel || 'Стоп';
      paintMiniKeys(null);
      if (miniLayer) miniLayer.classList.remove('show');
      keyHeld.left = keyHeld.right = keyHeld.up = keyHeld.down = keyHeld.jump = false;
      pointerHeld.left = pointerHeld.right = pointerHeld.up = pointerHeld.down = pointerHeld.jump = false;
      refreshHeld();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      tally.textContent = '0';
      mountYard();
    } else {
      yardLoop = 0;
      requestAnimationFrame(fitMachine);
      buildTower();
    }
    requestAnimationFrame(fitMachine);
    paintDomLayout();
  }
  function fitMachine() {
    var naturalW = cabinet.offsetWidth;
    var naturalH = cabinet.offsetHeight;
    if (!naturalW || !naturalH) return;
    var extraW = 28;
    var extraH = 36;
    var box = view.getComputedStyle(stage);
    var availW = stage.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight);
    var availH = root.dataset.phase === 'climb'
      ? stage.clientHeight - parseFloat(box.paddingTop) - parseFloat(box.paddingBottom)
      : Math.max(460, Math.min(680, view.innerHeight * 0.78));
    var scale = Math.min(availW / (naturalW + extraW), availH / (naturalH + extraH)) * 0.98;
    if (!isFinite(scale) || scale <= 0) scale = 1;
    if (hasLayout('site.machine') && !layoutMeasureNatural) {
      var fitW = fit.clientWidth || naturalW;
      var fitH = fit.clientHeight || naturalH;
      scale = Math.min(fitW / (naturalW + extraW), fitH / (naturalH + extraH));
      if (!isFinite(scale) || scale <= 0) scale = 1;
      machine.style.top = Math.round(8 * scale) + 'px';
      machine.style.left = '50%';
      machine.style.transform = 'translateX(-50%) scale(' + scale.toFixed(4) + ')';
      return;
    }
    machine.style.top = Math.round(8 * scale) + 'px';
    machine.style.transform = 'translateX(-50%) scale(' + scale.toFixed(4) + ')';
    fit.style.width = Math.ceil((naturalW + extraW) * scale) + 'px';
    fit.style.height = Math.ceil((naturalH + extraH) * scale) + 'px';
  }
  function refreshHeld() {
    held.left = !!(keyHeld.left || pointerHeld.left);
    held.right = !!(keyHeld.right || pointerHeld.right);
    held.up = !!(keyHeld.up || pointerHeld.up);
    held.down = !!(keyHeld.down || pointerHeld.down);
    held.jump = !!(keyHeld.jump || pointerHeld.jump);
    leftBtn.classList.toggle('on', held.left);
    rightBtn.classList.toggle('on', held.right);
    upBtn.classList.toggle('on', held.up);
    downBtn.classList.toggle('on', held.down);
    jumpBtn.classList.toggle('on', held.jump);
  }
  function bindHold(button, code) {
    function down(event) {
      event.preventDefault();
      pointerHeld[code] = true;
      refreshHeld();
      var keyName = code === 'left' ? '◀' : (code === 'right' ? '▶' : (code === 'down' ? '▼' : code));
      prof.log(keyName + ' (' + (miniOn ? 'мини-игра' : 'платформер') + ')');
    }
    function up() {
      pointerHeld[code] = false;
      refreshHeld();
    }
    button.addEventListener('pointerdown', down);
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('pointerleave', up);
  }

  var tuneCtx = null;
  function gameSound(kind) {
    var Ctx = view.AudioContext || view.webkitAudioContext;
    if (!Ctx) return;
    armEar();
    if (mixCtx) tuneCtx = mixCtx;
    else if (!tuneCtx) tuneCtx = new Ctx();
    if (tuneCtx.state === 'suspended') tuneCtx.resume();
    var now = tuneCtx.currentTime;
    var osc = tuneCtx.createOscillator();
    var gain = tuneCtx.createGain();
    osc.type = 'square';
    if (kind === 'jump') {
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.11);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.16, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      osc.frequency.setValueAtTime(kind === 'bad' ? 98 : 523.25, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(kind === 'bad' ? 0.035 : 0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.18);
    }
    osc.connect(gain);
    if (mixCtx && tuneCtx === mixCtx && mixBus) gain.connect(mixBus);
    else gain.connect(tuneCtx.destination);
  }

  function paintActor() {
    var stand = site.stand || '';
    var jump = site.jump || stand;
    actorImg.src = stand;
    actor.dataset.stand = stand;
    actor.dataset.jump = jump;
  }
  paintActor();


  var kotPic = root.ownerDocument.createElement('img');
  if (site.stand) kotPic.src = site.stand;
  var miniPrev = { left: false, right: false, up: false, down: false, jump: false };
  var miniClock = 0;
  var miniEnd = 0;
  var miniWon = false;
  var miniFx = null;
  var miniOutcomeAudio = null;
  var winSoundTurn = 0;
  var miniSoundDone = true;
  var miniResultAge = 0;
  var miniHearts = [];
  var heartSprites = [];
  (function () {
    var palettes = [
      ['#ff1e42', '#ff8599'],
      ['#ff2ea6', '#ff99d4'],
      ['#ff6a00', '#ffb870'],
      ['#ffc800', '#fff08a'],
      ['#18d658', '#8cffb0'],
      ['#00c8ff', '#99ebff'],
      ['#2e6bff', '#99b8ff'],
      ['#a63dff', '#d9a6ff']
    ];
    var heartMap = [
      '  ##  ##  ',
      ' ######## ',
      '##########',
      '##########',
      ' ######## ',
      '  ######  ',
      '   ####   ',
      '    ##    '
    ];
    palettes.forEach(function (pair) {
      var canvas = root.ownerDocument.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      var hg = canvas.getContext('2d');
      hg.imageSmoothingEnabled = false;
      for (var hy = 0; hy < heartMap.length; hy++) {
        for (var hx = 0; hx < heartMap[hy].length; hx++) {
          if (heartMap[hy].charAt(hx) !== '#') continue;
          var shine = (hy <= 2 && hx >= 2 && hx <= 4) || (hx === 2 && hy === 1);
          hg.fillStyle = shine ? pair[1] : pair[0];
          hg.fillRect(6 + hx * 2, 6 + hy * 2, 2, 2);
        }
      }
      hg.fillStyle = '#fff8fb';
      hg.fillRect(10, 8, 2, 2);
      canvas.heartColor = pair[0];
      heartSprites.push(canvas);
    });
  }());
  function pickHeartPic() {
    return heartSprites[Math.floor(Math.random() * heartSprites.length)] || heartSprites[0];
  }
  function honeycombRing(ring) {
    var cells = [];
    if (ring === 0) {
      cells.push({ q: 0, r: 0 });
      return cells;
    }
    var dirs = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
    var q = -ring;
    var r = ring;
    for (var i = 0; i < 6; i++) {
      for (var j = 0; j < ring; j++) {
        cells.push({ q: q, r: r });
        q += dirs[i][0];
        r += dirs[i][1];
      }
    }
    return cells;
  }
  function nextHoneycombSlot(canvas, occupied) {
    var cx = canvas.width / 2;
    var cy = canvas.height / 2;
    var stepX = 52;
    var stepY = 45;
    var taken = {};
    (occupied || []).forEach(function (item) {
      if (item && item.key) taken[item.key] = 1;
    });
    for (var ring = 0; ring < 12; ring++) {
      var free = [];
      honeycombRing(ring).forEach(function (cell) {
        var key = cell.q + ',' + cell.r;
        if (!taken[key]) free.push(cell);
      });
      if (!free.length) continue;
      var pick = free[Math.floor(Math.random() * free.length)];
      return {
        key: pick.q + ',' + pick.r,
        x: cx + stepX * (pick.q + pick.r * 0.5),
        y: cy + stepY * pick.r
      };
    }
    return { key: '0,0', x: cx, y: cy };
  }
  function easeOutBack(p) {
    var c1 = 1.70158;
    var c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  }
  function playMiniOutcome(won) {
    var src = '';
    if (won) {
      var winList = [site.winSound1, site.winSound2, site.winSound3].filter(Boolean);
      if (winList.length > 0) {
        src = winList[winSoundTurn % winList.length];
        winSoundTurn += 1;
      }
    } else {
      src = site.loseSound || '';
    }
    if (src) {
      try {
        if (miniOutcomeAudio) {
          miniOutcomeAudio.pause();
          miniOutcomeAudio = null;
        }
        miniSoundDone = false;
        miniOutcomeAudio = new view.Audio(src);
        miniOutcomeAudio.onended = function () { miniSoundDone = true; };
        miniOutcomeAudio.onerror = function () { miniSoundDone = true; };
        function stretchMiniEnd() {
          if (miniOutcomeAudio && isFinite(miniOutcomeAudio.duration) && miniOutcomeAudio.duration > 0) {
            miniEnd = Math.max(miniEnd, miniOutcomeAudio.duration + 0.15);
          }
        }
        miniOutcomeAudio.onloadedmetadata = stretchMiniEnd;
        stretchMiniEnd();
        var play = miniOutcomeAudio.play();
        if (play && play.catch) play.catch(function () { miniSoundDone = true; });
        return;
      } catch (error) {
        miniSoundDone = true;
      }
    }
    miniSoundDone = true;
    if (won) {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, index) {
        view.setTimeout(function () { miniBeep(freq, 0.12); }, index * 90);
      });
    } else {
      miniBeep(1860, 0.04);
      miniBeep(1420, 0.05);
      view.setTimeout(function () { miniBeep(980, 0.07); }, 35);
      view.setTimeout(function () { miniBeep(640, 0.09); }, 80);
      view.setTimeout(function () { miniBeep(390, 0.12); }, 140);
    }
  }
  function makeLoseFx(canvas) {
    var broken = null;
    if (miniHearts.length) {
      var idx = Math.floor(Math.random() * miniHearts.length);
      broken = miniHearts.splice(idx, 1)[0];
      broken.size = 56;
    } else {
      broken = {
        x: canvas.width / 2,
        y: canvas.height / 2,
        pic: pickHeartPic(),
        size: 76,
        temp: true
      };
    }
    var shards = [];
    var tint = (broken.pic && broken.pic.heartColor) || '#ff1e42';
    for (var i = 0; i < 6; i++) {
      shards.push({
        x: (Math.random() - 0.5) * 18,
        y: (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 90,
        vy: -40 - Math.random() * 50,
        rot: (Math.random() - 0.5) * 1.2,
        spin: (Math.random() - 0.5) * 6,
        size: 6 + Math.floor(Math.random() * 6),
        color: tint
      });
    }
    return { kind: 'lose', broken: broken, shards: shards };
  }
  function drawHeartAt(g, pic, x, y, size) {
    var src = pic || heartSprites[0];
    if (!src) return;
    g.drawImage(src, x - size / 2, y - size / 2, size, size);
  }
  function miniBeep(freq, dur) {
    var Ctx = view.AudioContext || view.webkitAudioContext;
    if (!Ctx) return;
    armEar();
    if (mixCtx) tuneCtx = mixCtx;
    else if (!tuneCtx) tuneCtx = new Ctx();
    if (tuneCtx.state === 'suspended') tuneCtx.resume();
    var now = tuneCtx.currentTime;
    var osc = tuneCtx.createOscillator();
    var gain = tuneCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (dur || 0.12));
    osc.connect(gain);
    if (mixCtx && tuneCtx === mixCtx && mixBus) gain.connect(mixBus);
    else gain.connect(tuneCtx.destination);
    osc.start(now);
    osc.stop(now + (dur || 0.14));
  }
  function drawKot(g, x, y, s, flip) {
    var kotCanvas = g && g.canvas;
    if (liveMiniKind > 0 && kotCanvas && kotCanvas.width && kotCanvas.height) {
      var kotId = 'mini.k' + liveMiniKind + '.kot';
      if (hasLayout(kotId) || layoutEditMode) {
        var kotDef = { x: x / kotCanvas.width, y: y / kotCanvas.height, w: s / kotCanvas.width, h: s / kotCanvas.height };
        if (hasLayout(kotId)) {
          var kotBox = layoutPx(kotId, kotDef, kotCanvas.width, kotCanvas.height);
          x = kotBox.x;
          y = kotBox.y;
          s = Math.max(8, kotBox.w);
        }
        noteCanvas(kotId, 'Котость', { x: x, y: y, w: s, h: s }, kotDef, kotCanvas);
      }
    }
    var lookId = layoutDrawHint || ((liveMiniKind > 0 && kotCanvas) ? ('mini.k' + liveMiniKind + '.kot') : '');
    if (lookId && layoutIsHidden(lookId)) return;
    var lookBox = { x: x, y: y, w: s, h: s };
    var laid = lookId ? beginLayoutPaint(g, lookId, lookBox) : true;
    if (lookId && !laid) return;
    if (kotPic.complete && kotPic.naturalWidth) {
      g.save();
      x = Math.round(x);
      y = Math.round(y);
      s = Math.round(s);
      var look = lookId ? layoutLook(lookId) : { fit: 'stretch' };
      var dw = s;
      var dh = s;
      var dx = x;
      var dy = y;
      if (look.fit === 'contain' && kotPic.naturalWidth && kotPic.naturalHeight) {
        var fitScale = Math.min(s / kotPic.naturalWidth, s / kotPic.naturalHeight);
        dw = kotPic.naturalWidth * fitScale;
        dh = kotPic.naturalHeight * fitScale;
        dx = x + (s - dw) / 2;
        dy = y + (s - dh) / 2;
      }
      if (flip) {
        g.translate(dx + dw, dy);
        g.scale(-1, 1);
        g.drawImage(kotPic, 0, 0, dw, dh);
      } else g.drawImage(kotPic, dx, dy, dw, dh);
      g.restore();
      if (lookId) g.restore();
      return;
    }
    g.fillStyle = '#f0b45c';
    g.fillRect(x, y, s, s * 0.8);
    if (lookId) g.restore();
  }
  function hud(g, w, title, line) {
    g.fillStyle = 'rgba(8,10,16,.72)';
    g.fillRect(0, 10, w, 34);
    g.fillStyle = '#ffe7a3';
    g.font = '12px sans-serif';
    g.fillText(title, 8, 25);
    g.fillStyle = '#f7f1e4';
    g.fillText(line, 8, 40);
  }
  function tapsNow() {
    var tap = {
      left: held.left && !miniPrev.left,
      right: held.right && !miniPrev.right,
      up: held.up && !miniPrev.up,
      down: held.down && !miniPrev.down,
      jump: held.jump && !miniPrev.jump
    };
    miniPrev.left = held.left;
    miniPrev.right = held.right;
    miniPrev.up = held.up;
    miniPrev.down = held.down;
    miniPrev.jump = held.jump;
    return tap;
  }
  function makeMini(kind) {
    var t = 0;
    var state = {};
    var api = { title: 'Мини-игра', hint: '', limit: 40, over: 0 };
    function lose() { if (!api.over) api.over = -1; }
    function win() { if (!api.over) api.over = 1; }
    function stepPendulum(dt) {
      if (state.cursor == null) state.cursor = 0;
      if (!state.cursorDir) state.cursorDir = 1;
      state.cursor += state.cursorDir * (0.78 + Math.sin(t * 1.5) * 0.22) * dt;
      if (state.cursor >= 1) { state.cursor = 1; state.cursorDir = -1; }
      if (state.cursor <= 0) { state.cursor = 0; state.cursorDir = 1; }
    }
    function drawPendulum(g, w) {
      var barW = 280;
      var barH = 22;
      var barX = Math.round((w - barW) / 2);
      var barY = 324;
      g.fillStyle = '#f7f1e4';
      g.fillRect(barX, barY, barW, barH);
      g.fillStyle = '#ff4a4a';
      g.fillRect(barX + barW * 0.40, barY, barW * 0.05, barH);
      g.fillRect(barX + barW * 0.55, barY, barW * 0.05, barH);
      g.fillStyle = '#f0c14a';
      g.fillRect(barX + barW * 0.45, barY, barW * 0.03, barH);
      g.fillRect(barX + barW * 0.52, barY, barW * 0.03, barH);
      g.fillStyle = '#3dcc6e';
      g.fillRect(barX + barW * 0.48, barY, barW * 0.04, barH);
      g.fillStyle = '#1a100c';
      g.fillRect(barX - 2, barY - 2, barW + 4, 2);
      g.fillRect(barX - 2, barY + barH, barW + 4, 2);
      g.fillRect(barX - 2, barY, 2, barH);
      g.fillRect(barX + barW, barY, 2, barH);
      var cx = barX + Math.max(0, Math.min(1, state.cursor || 0)) * barW;
      g.fillStyle = '#1a100c';
      g.fillRect(Math.round(cx) - 2, barY - 6, 4, barH + 12);
      g.fillStyle = '#fff8e8';
      g.fillRect(Math.round(cx) - 1, barY - 5, 2, barH + 10);
    }
    if (kind === 0) {
      api.title = 'Пять ночей с Котостью';
      api.keys = ['left', 'right', 'up', 'down', 'jump'];
      api.hint = 'Двери влево/вправо, фонарь вверх/вниз, прыжок камеры';
      api.limit = 45;
      state.energy = 100;
      state.leftDoor = false;
      state.rightDoor = false;
      state.leftAnim = 0;
      state.rightAnim = 0;
      state.leftBang = 0;
      state.rightBang = 0;
      state.lightL = false;
      state.lightR = false;
      state.tablet = false;
      state.tabletAnim = 0;
      state.cam = 0;
      state.pos = 0;
      state.side = 'left';
      state.next = 4;
      state.static = 0;
      state.fan = 0;
      state.inOffice = false;
      state.officeWait = 0;
      state.doorWait = 0;
      state.black = 0;
      state.blackPhase = 0;
      state.blackWait = 0;
      state.song = 0;
      state.scare = 0;
      state.scareOn = false;
      state.winShow = 0;
      state.stinger = false;
      state.cams = [
        { id: '01', name: 'Сцена', x: 248, y: 292 },
        { id: '02', name: 'Зал', x: 312, y: 292 },
        { id: '03', name: 'Левый ход', x: 248, y: 328 },
        { id: '04', name: 'Правый ход', x: 312, y: 328 }
      ];
      var staticFrames = [];
      for (var staticIndex = 0; staticIndex < 4; staticIndex++) {
        var staticCanvas = root.ownerDocument.createElement('canvas');
        staticCanvas.width = 160;
        staticCanvas.height = 160;
        var staticCtx = staticCanvas.getContext('2d');
        staticCtx.imageSmoothingEnabled = false;
        for (var staticDot = 0; staticDot < 160; staticDot++) {
          var staticShade = 40 + Math.floor(Math.random() * 180);
          staticCtx.fillStyle = 'rgb(' + staticShade + ',' + staticShade + ',' + staticShade + ')';
          staticCtx.fillRect(Math.random() * 160, Math.random() * 160, 2 + Math.random() * 4, 2);
        }
        staticFrames.push(staticCanvas);
      }
      function switchCam(next) {
        if (next === state.cam) return;
        state.cam = next;
        state.static = 0.32;
        miniBeep(140, 0.05);
      }
      function catCam() {
        if (state.pos <= 0) return 0;
        if (state.pos === 1) return 1;
        return state.side === 'left' ? 2 : 3;
      }
      var fnafPics = {};
      function loadFnaf(name, cutWhite) {
        var img = root.ownerDocument.createElement('img');
        img.onload = function () {
          if (!cutWhite) {
            fnafPics[name] = img;
            return;
          }
          try {
            var sheet = root.ownerDocument.createElement('canvas');
            sheet.width = img.naturalWidth;
            sheet.height = img.naturalHeight;
            var sg = sheet.getContext('2d');
            sg.drawImage(img, 0, 0);
            var pixels = sg.getImageData(0, 0, sheet.width, sheet.height);
            for (var p = 0; p < pixels.data.length; p += 4) {
              if (pixels.data[p] > 240 && pixels.data[p + 1] > 240 && pixels.data[p + 2] > 240) {
                if (name === 'office_bg_overlay') {
                  var px = (p / 4) % sheet.width;
                  if (px >= sheet.width * 0.22 && px <= sheet.width * 0.78) continue;
                }
                pixels.data[p + 3] = 0;
              }
            }
            sg.putImageData(pixels, 0, 0);
            if (name === 'office_bg' || name === 'office_bg_overlay') {
              var holes = sg.getImageData(0, 0, sheet.width, sheet.height);
              var holePad = 3;
              function inTrapHole(px, py, dx, dw, lt, lb, rt, rb) {
                var x0 = sheet.width * dx;
                var ww = sheet.width * dw;
                if (px < x0 - holePad || px > x0 + ww + holePad) return false;
                var u = ww <= 0 ? 0 : (px - x0) / ww;
                if (u < 0) u = 0;
                if (u > 1) u = 1;
                var top = sheet.height * lt + (sheet.height * rt - sheet.height * lt) * u - holePad;
                var bot = sheet.height * lb + (sheet.height * rb - sheet.height * lb) * u + holePad;
                return py >= top && py <= bot;
              }
              for (var y = 0; y < sheet.height; y++) {
                for (var x = 0; x < sheet.width; x++) {
                  var inLeft = inTrapHole(x, y, 0.026, 0.120, 0.244, 0.820, 0.298, 0.750);
                  var inRight = inTrapHole(x, y, 0.854, 0.120, 0.298, 0.750, 0.244, 0.820);
                  if (!inLeft && !inRight) continue;
                  var at = (y * sheet.width + x) * 4;
                  if (holes.data[at] < 12 && holes.data[at + 1] < 12 && holes.data[at + 2] < 12) holes.data[at + 3] = 0;
                }
              }
              sg.putImageData(holes, 0, 0);
            }
            fnafPics[name] = sheet;
          } catch (error) {
            fnafPics[name] = img;
          }
        };
        img.src = 'images/fnaf/' + name + '.png';
      }
      loadFnaf('office_bg', true);
      loadFnaf('cam_01_stage', false);
      loadFnaf('cam_02_hall', false);
      loadFnaf('cam_03_left', false);
      loadFnaf('cam_04_right', false);
      loadFnaf('tablet_frame', true);
      loadFnaf('door_metal', true);
      loadFnaf('office_bg_overlay', true);
      function picReady(name) {
        var pic = fnafPics[name];
        return pic && (pic.naturalWidth || pic.width);
      }
      function usageNow() {
        var usage = 1;
        if (state.leftDoor) usage += 1;
        if (state.rightDoor) usage += 1;
        if (state.tablet || state.lightL || state.lightR) usage += 1;
        return Math.min(4, usage);
      }
      function startScare() {
        if (state.scareOn) return;
        state.scareOn = true;
        state.scare = 0.7;
        state.tablet = false;
        miniBeep(180, 0.18);
        miniBeep(420, 0.22);
        miniBeep(90, 0.3);
      }
      api.click = function (x, y, w, h) {
        if (layoutEditMode) return;
        if (state.black || state.scareOn || state.winShow || state.inOffice) return;
        var width = w || 396;
        var height = h || 400;
        var leftDoor = doorShape(true, width, height);
        var rightDoor = doorShape(false, width, height);
        function hitDoor(shape) {
          var top = Math.min(shape.leftTop, shape.rightTop);
          var bot = Math.max(shape.leftBot, shape.rightBot);
          return x >= shape.x && x <= shape.x + shape.w && y >= top && y <= bot;
        }
        if (hitDoor(leftDoor) || hitDoor(rightDoor) || (y > 70 && y < 310 && (x < 78 || x > width - 78))) {
          if (hitDoor(leftDoor) || x < 78) state.leftDoor = !state.leftDoor;
          else state.rightDoor = !state.rightDoor;
          return;
        }
        if (!state.tablet) return;
        state.cams.forEach(function (cam, index) {
          var btnW = cam.w || (index < 2 ? (state.mapBtnW || 52) : (state.mapHallW || 28));
          var btnH = cam.h || (index < 2 ? (state.mapBtnH || 15) : (state.mapHallH || 22));
          if (x >= cam.x && x <= cam.x + btnW && y >= cam.y && y <= cam.y + btnH) switchCam(index);
        });
      };
      api.update = function (dt, tap) {
        t += dt;
        state.static = Math.max(0, state.static - dt);
        state.leftBang = Math.max(0, state.leftBang - dt);
        state.rightBang = Math.max(0, state.rightBang - dt);
        if (state.energy > 0 && !state.black) state.fan += dt * 10;
        var leftTarget = state.leftDoor ? 1 : 0;
        var rightTarget = state.rightDoor ? 1 : 0;
        if (state.black) { leftTarget = 0; rightTarget = 0; }
        var leftBefore = state.leftAnim;
        var rightBefore = state.rightAnim;
        state.leftAnim += (leftTarget - state.leftAnim) * Math.min(1, dt / 0.05);
        state.rightAnim += (rightTarget - state.rightAnim) * Math.min(1, dt / 0.05);
        if (leftBefore < 0.98 && state.leftAnim >= 0.98) { state.leftBang = 0.12; miniBeep(110, 0.08); }
        if (rightBefore < 0.98 && state.rightAnim >= 0.98) { state.rightBang = 0.12; miniBeep(110, 0.08); }
        var tabletTarget = state.tablet ? 1 : 0;
        state.tabletAnim += (tabletTarget - state.tabletAnim) * Math.min(1, dt / 0.15);

        if (state.scareOn) {
          state.scare -= dt;
          if (state.scare <= 0) lose();
          return;
        }
        if (state.winShow > 0) {
          state.winShow -= dt;
          if (state.winShow <= 0) win();
          return;
        }
        if (state.black) {
          state.blackWait -= dt;
          state.song -= dt;
          if (state.blackPhase === 0 && state.blackWait <= 0) {
            state.blackPhase = 1;
            state.blackWait = 3 + Math.random() * 3;
            state.song = 0;
          } else if (state.blackPhase === 1) {
            if (state.song <= 0) {
              var notes = [392, 392, 392, 311, 349, 392, 311, 262];
              miniBeep(notes[Math.floor(t * 4) % notes.length], 0.16);
              state.song = 0.28;
            }
            if (state.blackWait <= 0) {
              state.blackPhase = 2;
              state.blackWait = 0.5;
            }
          } else if (state.blackPhase === 2 && state.blackWait <= 0) startScare();
          return;
        }

        if (state.inOffice) {
          state.officeWait += dt;
          if (!state.tablet) {
            startScare();
            return;
          }
          if (tap.left || tap.right || tap.up || tap.down) miniBeep(95, 0.08);
          if (tap.jump) {
            state.tablet = false;
            startScare();
            return;
          }
          if (state.officeWait >= 6) {
            state.tablet = false;
            startScare();
          }
          return;
        }

        if (tap.jump) {
          state.tablet = !state.tablet;
          state.static = 0.28;
          if (state.tablet) {
            state.lightL = false;
            state.lightR = false;
          }
          miniBeep(160, 0.05);
        }
        if (state.tablet) {
          if (tap.up) {
            if (state.cam === 2 || state.cam === 3) switchCam(1);
            else if (state.cam === 1) switchCam(0);
          }
          if (tap.down) {
            if (state.cam === 0) switchCam(1);
            else if (state.cam === 1) switchCam(2);
          }
          if (tap.right && state.cam === 2) switchCam(3);
          if (tap.left && state.cam === 3) switchCam(2);
          state.lightL = false;
          state.lightR = false;
        } else {
          if (tap.left) state.leftDoor = !state.leftDoor;
          if (tap.right) state.rightDoor = !state.rightDoor;
          var wasLit = state.lightL || state.lightR;
          state.lightL = held.up;
          state.lightR = held.down;
          if ((state.lightL || state.lightR) && !wasLit) miniBeep(70, 0.06);
          state.hum = (state.hum || 0) - dt;
          if ((state.lightL || state.lightR) && state.hum <= 0) {
            miniBeep(64, 0.05);
            state.hum = 0.32;
          }
          var watchingDoor = (state.lightL && state.side === 'left') || (state.lightR && state.side === 'right');
          if (watchingDoor && state.pos >= 2 && !state.stinger) {
            state.stinger = true;
            miniBeep(740, 0.08);
            miniBeep(180, 0.12);
          }
          if (!watchingDoor) state.stinger = false;
        }

        var usage = usageNow();
        state.energy = Math.max(0, state.energy - (1.7 + (usage - 1) * 1.2) * dt * 0.82);
        if (state.energy <= 0) {
          state.black = 1;
          state.blackPhase = 0;
          state.blackWait = 1.5 + Math.random() * 0.5;
          state.tablet = false;
          state.leftDoor = false;
          state.rightDoor = false;
          miniBeep(70, 0.2);
          return;
        }

        if (state.pos >= 2 && (state.side === 'left' ? state.leftDoor : state.rightDoor)) {
          state.doorWait += dt;
          if (state.doorWait >= 3.5 + (state.doorWaitSeed || 0)) {
            state.pos = 1;
            state.doorWait = 0;
            state.doorWaitSeed = Math.random();
            state.next = t >= 22.5 ? 3 : 4;
            state.static = 0.4;
            miniBeep(90, 0.12);
          }
        } else state.doorWait = 0;

        state.next -= dt;
        if (state.next <= 0) {
          var pace = t >= 22.5 ? 2.8 + Math.random() * 0.7 : 3.5 + Math.random();
          state.next = pace;
          var watched = state.tablet && state.tabletAnim > 0.8 && catCam() === state.cam;
          if (watched && Math.random() < 0.5) {
            miniBeep(150, 0.05);
          } else if (state.pos < 2) {
            state.pos += 1;
            if (state.pos === 2) state.side = Math.random() < 0.5 ? 'left' : 'right';
            state.static = 0.4;
            miniBeep(130, 0.06);
          } else if (!(state.side === 'left' ? state.leftDoor : state.rightDoor)) {
            state.inOffice = true;
            state.officeWait = 0;
            miniBeep(80, 0.14);
          }
        }
        if (t >= api.limit && !state.inOffice && !state.black && !state.scareOn) {
          state.winShow = 1.6;
          miniBeep(880, 0.12);
          miniBeep(1174, 0.16);
        }
      };
      function drawTintKot(g, x, y, s, flip, filter) {
        g.save();
        g.filter = filter;
        drawKot(g, x, y, s, flip);
        g.restore();
      }
      function drawCamKot(g, w, h) {
        var camScrX = state.scrX != null ? state.scrX : (w * 0.12 + w * 0.76 * 0.105);
        var camScrY = state.scrY != null ? state.scrY : (h * 0.11 + h * 0.82 * 0.115);
        var camScrW = state.scrW != null ? state.scrW : (w * 0.76 * 0.790);
        var camScrH = state.scrH != null ? state.scrH : (h * 0.82 * 0.770);
        var hallScrY = camScrY;
        var hallScrH = camScrH;
        var screenParent = { x: camScrX, y: camScrY, w: camScrW, h: camScrH };
        function placeCamKot(id, defCanvas) {
          var def = {
            x: camScrW ? (defCanvas.x - camScrX) / camScrW : 0,
            y: camScrH ? (defCanvas.y - camScrY) / camScrH : 0,
            w: camScrW ? defCanvas.w / camScrW : 0.2,
            h: camScrH ? defCanvas.h / camScrH : 0.2
          };
          var box = layoutIn(id, def, screenParent);
          if (liveMiniCanvas) noteCanvas(id, id, box, def, liveMiniCanvas, screenParent);
          return box;
        }
        if (state.pos === 0 && state.cam === 0) {
          var stageKotS = camScrW * 0.305;
          var stageKotX = camScrX + (camScrW - stageKotS) * 0.5;
          var stageFeet = camScrY + camScrH * 0.44 + camScrW * 0.25;
          var stageKotY = stageFeet - stageKotS;
          var stageBox = placeCamKot('fnaf.kot_cam01', { x: stageKotX, y: stageKotY, w: stageKotS, h: stageKotS });
          layoutDrawHint = 'fnaf.kot_cam01';
          drawTintKot(g, stageBox.x, stageBox.y, stageBox.w, false, 'brightness(0.85) contrast(1.1)');
          layoutDrawHint = '';
        } else if (state.pos === 1 && state.cam === 1) {
          var hallKotS = w * 0.189;
          var hallKotX = w * 0.51 - hallKotS * 0.5;
          var hallKotY = h * 0.42 + w * 0.16 - hallKotS;
          var hallBox = placeCamKot('fnaf.kot_cam02', { x: hallKotX, y: hallKotY, w: hallKotS, h: hallKotS });
          layoutDrawHint = 'fnaf.kot_cam02';
          drawTintKot(g, hallBox.x, hallBox.y, hallBox.w, false, 'brightness(0.65) contrast(1.2) saturate(0.6)');
          layoutDrawHint = '';
        } else if (state.pos === 2 && state.side === 'left' && state.cam === 2) {
          var leftKotS = w * 0.26;
          var leftKotX = w * 0.57 - leftKotS * 0.5;
          var leftKotY = hallScrY + hallScrH * 0.80 - leftKotS;
          var leftBox = placeCamKot('fnaf.kot_cam03', { x: leftKotX, y: leftKotY, w: leftKotS, h: leftKotS });
          g.save();
          g.globalAlpha = 0.84;
          layoutDrawHint = 'fnaf.kot_cam03';
          drawTintKot(g, leftBox.x, leftBox.y, leftBox.w, true, 'brightness(0.46) contrast(1.05) saturate(0.62)');
          layoutDrawHint = '';
          g.restore();
        } else if (state.pos === 2 && state.side === 'right' && state.cam === 3) {
          var rightKotS = w * 0.26;
          var rightKotX = w * 0.43 - rightKotS * 0.5;
          var rightKotY = hallScrY + hallScrH * 0.80 - rightKotS;
          var rightBox = placeCamKot('fnaf.kot_cam04', { x: rightKotX, y: rightKotY, w: rightKotS, h: rightKotS });
          g.save();
          g.globalAlpha = 0.84;
          layoutDrawHint = 'fnaf.kot_cam04';
          drawTintKot(g, rightBox.x, rightBox.y, rightBox.w, false, 'brightness(0.46) contrast(1.05) saturate(0.62)');
          layoutDrawHint = '';
          g.restore();
        } else if (layoutEditMode) {
          if (state.cam === 0) placeCamKot('fnaf.kot_cam01', { x: camScrX + camScrW * 0.35, y: camScrY + camScrH * 0.28, w: camScrW * 0.305, h: camScrW * 0.305 });
          if (state.cam === 1) placeCamKot('fnaf.kot_cam02', { x: w * 0.51 - w * 0.0945, y: h * 0.42 + w * 0.16 - w * 0.189, w: w * 0.189, h: w * 0.189 });
          if (state.cam === 2) placeCamKot('fnaf.kot_cam03', { x: w * 0.57 - w * 0.13, y: hallScrY + hallScrH * 0.80 - w * 0.26, w: w * 0.26, h: w * 0.26 });
          if (state.cam === 3) placeCamKot('fnaf.kot_cam04', { x: w * 0.43 - w * 0.13, y: hallScrY + hallScrH * 0.80 - w * 0.26, w: w * 0.26, h: w * 0.26 });
        }
      }
      function clipTabletScreen(g, winLeft, winTop, winRight, winBot, chamfer) {
        g.beginPath();
        g.moveTo(winLeft + chamfer, winTop);
        g.lineTo(winRight - chamfer, winTop);
        g.lineTo(winRight, winTop + chamfer);
        g.lineTo(winRight, winBot - chamfer);
        g.lineTo(winRight - chamfer, winBot);
        g.lineTo(winLeft + chamfer, winBot);
        g.lineTo(winLeft, winBot - chamfer);
        g.lineTo(winLeft, winTop + chamfer);
        g.closePath();
        g.clip();
      }
      function doorShape(left, w, h) {
        var def = left
          ? { x: 0.026, y: 0.244, w: 0.120, h: 0.576 }
          : { x: 0.854, y: 0.244, w: 0.120, h: 0.576 };
        var box = layoutPx(left ? 'fnaf.door_l' : 'fnaf.door_r', def, w, h);
        var top = box.y;
        var bot = box.y + box.h;
        if (left) {
          return {
            x: box.x,
            w: box.w,
            leftTop: top,
            leftBot: bot,
            rightTop: top + box.h * ((0.298 - 0.244) / 0.576),
            rightBot: top + box.h * ((0.750 - 0.244) / 0.576)
          };
        }
        return {
          x: box.x,
          w: box.w,
          leftTop: top + box.h * ((0.298 - 0.244) / 0.576),
          leftBot: top + box.h * ((0.750 - 0.244) / 0.576),
          rightTop: top,
          rightBot: bot
        };
      }
      function clipDoorway(g, shape) {
        g.beginPath();
        g.moveTo(shape.x, shape.leftTop);
        g.lineTo(shape.x + shape.w, shape.rightTop);
        g.lineTo(shape.x + shape.w, shape.rightBot);
        g.lineTo(shape.x, shape.leftBot);
        g.closePath();
        g.clip();
      }
      function drawPerspectiveDoor(ctx, img, x, yLeftTop, yLeftBot, w, yRightTop, yRightBot, progress) {
        progress = Math.max(0, Math.min(1, progress));
        if (progress <= 0.01 || w <= 0) return;
        var pad = 3;
        x -= pad;
        w += pad * 2;
        yLeftTop -= pad;
        yRightTop -= pad;
        yLeftBot += pad;
        yRightBot += pad;
        var sliceW = 2;
        var ready = img && (img.naturalWidth || img.width);
        var iw = ready ? (img.naturalWidth || img.width) : 0;
        var ih = ready ? (img.naturalHeight || img.height) : 0;
        var cropX = iw * 0.166;
        var cropY = ih * 0.0625;
        var cropW = iw * 0.666;
        var cropH = ih * 0.867;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x, yLeftTop);
        ctx.lineTo(x + w, yRightTop);
        ctx.lineTo(x + w, yRightBot);
        ctx.lineTo(x, yLeftBot);
        ctx.closePath();
        ctx.clip();
        for (var sx = 0; sx < w; sx += sliceW) {
          var u = (sx + sliceW * 0.5) / w;
          if (u > 1) u = 1;
          var topY = yLeftTop + (yRightTop - yLeftTop) * u;
          var botY = yLeftBot + (yRightBot - yLeftBot) * u;
          var fullH = botY - topY;
          var curH = fullH * progress;
          if (curH < 0.5) continue;
          var drawW = Math.min(sliceW + 0.6, w - sx);
          if (ready) {
            var srcX = cropX + (sx / w) * cropW;
            var srcW = Math.max(1, (drawW / w) * cropW);
            var srcH = Math.max(1, cropH * progress);
            var srcY = cropY + cropH - srcH;
            ctx.drawImage(img, srcX, srcY, srcW, srcH, x + sx, topY, drawW, curH);
          } else {
            ctx.fillStyle = '#4a433c';
            ctx.fillRect(x + sx, topY, drawW, curH);
          }
        }
        ctx.restore();
      }
      function drawStatic(g, w, h, top) {
        g.drawImage(staticFrames[Math.floor(Math.random() * staticFrames.length)], 0, top, w, h - top);
      }
      function drawRoom(g, w, h, cam) {
        g.fillStyle = '#07080c';
        g.fillRect(0, 40, w, h - 40);
        if (cam === 0) {
          g.fillStyle = '#3a1830';
          g.fillRect(36, 70, 70, 150);
          g.fillRect(w - 106, 70, 70, 150);
          g.fillStyle = '#f0c14a';
          g.fillRect(48, 86, 6, 6);
          g.fillRect(w - 78, 96, 6, 6);
          g.fillStyle = '#1a1018';
          g.fillRect(120, 210, w - 240, 18);
        } else if (cam === 1) {
          g.fillStyle = '#1a1612';
          g.fillRect(40, 168, 70, 28);
          g.fillRect(150, 188, 70, 28);
          g.fillRect(260, 168, 70, 28);
          g.fillStyle = '#c45a3a';
          g.fillRect(62, 156, 16, 12);
          g.fillRect(172, 176, 16, 12);
          g.fillRect(282, 156, 16, 12);
        } else if (cam === 2) {
          g.fillStyle = '#2a3038';
          g.fillRect(24, 90, 16, 180);
          g.fillRect(48, 120, 16, 150);
          if (Math.floor(t * 6) % 2 === 0) {
            g.fillStyle = 'rgba(255, 230, 160, .18)';
            g.fillRect(90, 70, 180, 160);
          }
        } else {
          g.fillStyle = '#241c18';
          g.fillRect(28, 88, 54, 36);
          g.fillRect(28, 136, 54, 36);
          g.fillStyle = '#0b0d12';
          g.fillRect(w - 92, 120, 54, 120);
        }
        g.fillStyle = '#8d97a8';
        g.font = '12px sans-serif';
        g.fillText('CAM ' + state.cams[cam].id + '  ' + state.cams[cam].name, 28, 58);
        g.fillStyle = Math.floor(t * 2) % 2 ? '#ff4a4a' : '#6a2020';
        g.beginPath();
        g.arc(16, 54, 4, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#d7dde8';
        g.fillText('REC', 24, 58);
      }
      function drawDoor(g, left, anim, bang, lit, w) {
        var x = left ? 8 : w - 76;
        var top = 78;
        var doorH = 206;
        g.fillStyle = lit ? '#8d8172' : '#070605';
        g.fillRect(x, top, 68, doorH);
        if (lit) {
          g.fillStyle = '#6f655a';
          g.fillRect(x + 6, top + 18, 56, 4);
          g.fillRect(x + 10, top + 70, 48, 3);
          g.fillStyle = '#b7aa98';
          g.fillRect(x + 4, top + doorH - 16, 60, 8);
          g.fillStyle = '#3a322c';
          g.fillRect(left ? x + 58 : x + 4, top, 6, doorH);
        }
        g.strokeStyle = '#2a241e';
        g.lineWidth = 3;
        g.strokeRect(x, top, 68, doorH);
        g.lineWidth = 1;
        var drop = Math.round(doorH * Math.min(1, anim));
        var bounce = bang > 0 ? 2 : 0;
        if (drop > 0) {
          g.fillStyle = '#5a534c';
          g.fillRect(x + 4, top + bounce, 60, drop);
          g.fillStyle = '#3a342e';
          g.fillRect(x + 4, top + bounce, 60, 4);
          g.fillStyle = '#2c2824';
          for (var rib = 0; rib < 5; rib++) g.fillRect(x + 8, top + 16 + rib * 28, 52, 6);
          g.fillStyle = '#c8c0b4';
          g.fillRect(x + 8, top + 8, 4, 4);
          g.fillRect(x + 56, top + 8, 4, 4);
          g.fillStyle = '#f0c14a';
          g.fillRect(x + 4, top + drop - 10 + bounce, 60, 6);
          g.fillStyle = '#1a120e';
          g.fillRect(x + 4, top + drop - 10 + bounce, 10, 6);
          g.fillRect(x + 24, top + drop - 10 + bounce, 10, 6);
          g.fillRect(x + 44, top + drop - 10 + bounce, 10, 6);
        }
        g.fillStyle = anim > 0.9 ? '#ff4a4a' : '#3dcc6e';
        g.fillRect(x + 28, top - 10, 10, 8);
        var panelX = left ? 80 : w - 118;
        g.fillStyle = '#2a241e';
        g.fillRect(panelX, 168, 36, 42);
        g.fillStyle = '#1a1612';
        g.fillRect(panelX + 3, 171, 30, 36);
        g.fillStyle = lit ? '#fffdf4' : '#4a433c';
        g.fillRect(panelX + 8, 176, 20, 10);
        if (lit) {
          g.fillStyle = 'rgba(255,255,240,.35)';
          g.fillRect(panelX + 4, 172, 28, 18);
        }
        g.fillStyle = '#d7c4a4';
        g.font = '8px sans-serif';
        g.fillText('LIGHT', panelX + 6, 200);
      }
      function drawLightCone(g, left, w) {
        var origin = w / 2;
        for (var step = 0; step < 9; step++) {
          var y = 292 - step * 22;
          var spread = 10 + step * 5;
          var edge = left ? 18 + step * 2 : w - 18 - step * 2;
          g.fillStyle = step % 2 ? 'rgba(255, 214, 140, .16)' : 'rgba(255, 196, 110, .10)';
          var x1 = left ? edge : origin - 8;
          var x2 = left ? origin + 8 : edge;
          g.fillRect(Math.min(x1, x2), y, Math.abs(x2 - x1) + spread, 16);
        }
        g.fillStyle = '#ffe7b0';
        for (var dust = 0; dust < 8; dust++) {
          var dx = left ? 36 + dust * 14 : w - 48 - dust * 14;
          var dy = 120 + ((dust * 17 + Math.floor(t * 20)) % 140);
          g.fillRect(dx, dy, 2, 2);
        }
      }
      api.draw = function (g, w, h) {
        g.fillStyle = '#070605';
        g.fillRect(0, 0, w, h);
        if (state.scareOn) {
          var shake = Math.round(Math.sin(t * 70) * 14);
          g.fillStyle = Math.floor(t * 24) % 2 ? '#6a1010' : '#050404';
          g.fillRect(0, 0, w, h);
          var grow = 120 + (0.7 - state.scare) * 280;
          drawKot(g, w / 2 - grow / 2 + shake, h / 2 - grow / 2, grow, false);
          return;
        }
        if (state.winShow > 0) {
          g.fillStyle = '#070605';
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#ffe7a3';
          g.font = '28px sans-serif';
          g.fillText(state.winShow > 0.7 ? '5:59 AM' : '6:00 AM', 118, 190);
          return;
        }
        if (state.black) {
          g.fillStyle = '#020202';
          g.fillRect(0, 0, w, h);
          if (state.blackPhase === 1 && Math.floor(t * 8) % 2 === 0) {
            g.fillStyle = '#f4f0d0';
            g.fillRect(28, 168, 8, 8);
            g.fillRect(46, 168, 8, 8);
          }
          hud(g, w, api.title, 'нет энергии');
          return;
        }

        function drawOffice() {
          if (picReady('office_bg')) {
            function paintHall(left, lit, open) {
              var shape = doorShape(left, w, h);
              var innerH = left ? (shape.rightBot - shape.rightTop) : (shape.leftBot - shape.leftTop);
              var kotS = innerH * 0.70;
              var innerX = left ? shape.x + shape.w : shape.x;
              var innerBot = left ? shape.rightBot : shape.leftBot;
              var kotX = left ? innerX - kotS * 0.58 : innerX - kotS * 0.42;
              var kotY = innerBot - kotS * 0.92;
              var kotId = left ? 'fnaf.kot_door_l' : 'fnaf.kot_door_r';
              var kotDef = { x: kotX / w, y: kotY / h, w: kotS / w, h: kotS / h };
              var kotBox = layoutPx(kotId, kotDef, w, h);
              kotX = kotBox.x;
              kotY = kotBox.y;
              kotS = kotBox.w;
              var faceX = kotX + kotS * 0.50;
              var faceY = kotY + kotS * 0.36;
              g.save();
              clipDoorway(g, shape);
              g.fillStyle = '#07080c';
              g.fillRect(shape.x - 2, Math.min(shape.leftTop, shape.rightTop) - 2, shape.w + 4, Math.max(shape.leftBot, shape.rightBot) - Math.min(shape.leftTop, shape.rightTop) + 4);
              if (lit && open) {
                var glowKey = faceX + ',' + faceY + ',' + kotS;
                var glowSlot = left ? 'hallGlowL' : 'hallGlowR';
                var glowKeySlot = left ? 'hallGlowKeyL' : 'hallGlowKeyR';
                if (!state[glowSlot] || state[glowKeySlot] !== glowKey) {
                  var glow = g.createRadialGradient(faceX, faceY, 6, faceX, faceY + kotS * 0.08, kotS * 0.95);
                  glow.addColorStop(0, 'rgba(255, 226, 170, 0.82)');
                  glow.addColorStop(0.55, 'rgba(232, 176, 96, 0.34)');
                  glow.addColorStop(1, 'rgba(120, 78, 36, 0)');
                  state[glowSlot] = glow;
                  state[glowKeySlot] = glowKey;
                }
                g.fillStyle = state[glowSlot];
                g.fillRect(shape.x - 2, Math.min(shape.leftTop, shape.rightTop) - 2, shape.w + 4, Math.max(shape.leftBot, shape.rightBot) - Math.min(shape.leftTop, shape.rightTop) + 4);
              }
              if (lit && open && state.pos === 2 && ((left && state.side === 'left') || (!left && state.side === 'right'))) {
                layoutDrawHint = kotId;
                drawKot(g, kotX, kotY, kotS, !left);
                layoutDrawHint = '';
                g.fillStyle = '#fff';
                if (left) {
                  g.fillRect(kotX + kotS * 0.34, kotY + kotS * 0.28, 4, 4);
                  g.fillRect(kotX + kotS * 0.54, kotY + kotS * 0.28, 4, 4);
                } else {
                  g.fillRect(kotX + kotS * 0.42, kotY + kotS * 0.28, 4, 4);
                  g.fillRect(kotX + kotS * 0.62, kotY + kotS * 0.28, 4, 4);
                }
              }
              g.restore();
            }
            paintHall(true, state.lightL, state.leftAnim < 0.85);
            paintHall(false, state.lightR, state.rightAnim < 0.85);
            g.drawImage(fnafPics.office_bg, 0, 0, w, h);
            var leftDoor = doorShape(true, w, h);
            var rightDoor = doorShape(false, w, h);
            if (liveMiniCanvas) {
              noteCanvas('fnaf.door_l', 'Левая дверь', { x: leftDoor.x, y: Math.min(leftDoor.leftTop, leftDoor.rightTop), w: leftDoor.w, h: Math.max(leftDoor.leftBot, leftDoor.rightBot) - Math.min(leftDoor.leftTop, leftDoor.rightTop) }, { x: 0.026, y: 0.244, w: 0.120, h: 0.576 }, liveMiniCanvas);
              noteCanvas('fnaf.door_r', 'Правая дверь', { x: rightDoor.x, y: Math.min(rightDoor.leftTop, rightDoor.rightTop), w: rightDoor.w, h: Math.max(rightDoor.leftBot, rightDoor.rightBot) - Math.min(rightDoor.leftTop, rightDoor.rightTop) }, { x: 0.854, y: 0.244, w: 0.120, h: 0.576 }, liveMiniCanvas);
              function noteDoorKot(left) {
                var shape = doorShape(left, w, h);
                var innerH = left ? (shape.rightBot - shape.rightTop) : (shape.leftBot - shape.leftTop);
                var kotS = innerH * 0.70;
                var innerX = left ? shape.x + shape.w : shape.x;
                var innerBot = left ? shape.rightBot : shape.leftBot;
                var kotX = left ? innerX - kotS * 0.58 : innerX - kotS * 0.42;
                var kotY = innerBot - kotS * 0.92;
                var id = left ? 'fnaf.kot_door_l' : 'fnaf.kot_door_r';
                var def = { x: kotX / w, y: kotY / h, w: kotS / w, h: kotS / h };
                var box = layoutPx(id, def, w, h);
                var visible = left
                  ? (state.lightL && state.leftAnim < 0.85 && state.pos === 2 && state.side === 'left')
                  : (state.lightR && state.rightAnim < 0.85 && state.pos === 2 && state.side === 'right');
                if (visible || layoutEditMode || hasLayout(id)) noteCanvas(id, left ? 'Котость слева' : 'Котость справа', box, def, liveMiniCanvas);
              }
              noteDoorKot(true);
              noteDoorKot(false);
            }
            if (beginLayoutPaint(g, 'fnaf.door_l', { x: leftDoor.x, y: Math.min(leftDoor.leftTop, leftDoor.rightTop), w: leftDoor.w, h: Math.max(leftDoor.leftBot, leftDoor.rightBot) - Math.min(leftDoor.leftTop, leftDoor.rightTop) })) {
              drawPerspectiveDoor(g, picReady('door_metal') ? fnafPics.door_metal : null, leftDoor.x, leftDoor.leftTop, leftDoor.leftBot, leftDoor.w, leftDoor.rightTop, leftDoor.rightBot, state.leftAnim);
              g.restore();
            }
            if (beginLayoutPaint(g, 'fnaf.door_r', { x: rightDoor.x, y: Math.min(rightDoor.leftTop, rightDoor.rightTop), w: rightDoor.w, h: Math.max(rightDoor.leftBot, rightDoor.rightBot) - Math.min(rightDoor.leftTop, rightDoor.rightTop) })) {
              drawPerspectiveDoor(g, picReady('door_metal') ? fnafPics.door_metal : null, rightDoor.x, rightDoor.leftTop, rightDoor.leftBot, rightDoor.w, rightDoor.rightTop, rightDoor.rightBot, state.rightAnim);
              g.restore();
            }
            if (picReady('office_bg_overlay')) g.drawImage(fnafPics.office_bg_overlay, 0, 0, w, h);
            if (t < 4) {
              g.globalAlpha = t < 3 ? 0.9 : Math.max(0, 4 - t);
              g.fillStyle = '#ffe7a3';
              g.font = '10px sans-serif';
              g.fillText('[▲] Свет', 8, h * 0.16);
              g.fillText('[▼] Свет', w - 62, h * 0.16);
              g.globalAlpha = 1;
            }
            return;
          }
          g.fillStyle = '#14110e';
          g.fillRect(0, 40, w, h - 40);
          g.fillStyle = '#1c1814';
          g.fillRect(78, 48, w - 156, 70);
          g.fillStyle = '#0e0c0a';
          g.fillRect(0, 40, 78, h - 40);
          g.fillRect(w - 78, 40, 78, h - 40);
          for (var ty = 118; ty < 166; ty += 12) {
            for (var tx = 92; tx < w - 92; tx += 12) {
              g.fillStyle = ((tx + ty) / 12) % 2 ? '#cfc6ba' : '#2c2824';
              g.fillRect(tx, ty, 11, 11);
            }
          }
          g.fillStyle = '#3a2a22';
          g.fillRect(w / 2 - 38, 52, 76, 30);
          g.strokeStyle = '#6a5344';
          g.strokeRect(w / 2 - 38, 52, 76, 30);
          g.fillStyle = '#ffe7a3';
          g.font = '10px sans-serif';
          g.fillText('ПРАЗДНИК!', w / 2 - 28, 71);
          g.fillStyle = '#2a221c';
          g.fillRect(96, 176, w - 192, h - 176);
          g.fillStyle = '#3a322c';
          g.fillRect(110, 44, w - 220, 3);
          g.fillStyle = '#1a1612';
          g.fillRect(150, 48, 2, 18);
          g.fillRect(230, 48, 2, 14);
          g.fillStyle = '#2a3036';
          g.fillRect(w / 2 - 18, 88, 36, 16);
          g.fillStyle = '#111';
          for (var vent = 0; vent < 4; vent++) g.fillRect(w / 2 - 14, 91 + vent * 3, 28, 1);
          g.fillStyle = '#4a3a30';
          g.fillRect(118, 150, 3, 28);
          if (state.lightL && state.leftAnim < 0.85) drawLightCone(g, true, w);
          if (state.lightR && state.rightAnim < 0.85) drawLightCone(g, false, w);
          if (beginLayoutPaint(g, 'fnaf.door_l', layoutPx('fnaf.door_l', { x: 0.026, y: 0.244, w: 0.120, h: 0.576 }, w, h))) {
            drawDoor(g, true, state.leftAnim, state.leftBang, state.lightL && state.leftAnim < 0.85, w);
            g.restore();
          }
          if (beginLayoutPaint(g, 'fnaf.door_r', layoutPx('fnaf.door_r', { x: 0.854, y: 0.244, w: 0.120, h: 0.576 }, w, h))) {
            drawDoor(g, false, state.rightAnim, state.rightBang, state.lightR && state.rightAnim < 0.85, w);
            g.restore();
          }
          var doorOpen = state.side === 'left' ? state.leftAnim < 0.5 : state.rightAnim < 0.5;
          var lit = state.side === 'left' ? state.lightL : state.lightR;
          if (lit && state.pos >= 2 && doorOpen) {
            var cx = state.side === 'left' ? 14 : w - 70;
            var doorKotId = state.side === 'left' ? 'fnaf.kot_door_l' : 'fnaf.kot_door_r';
            var doorKotDef = { x: cx / w, y: 148 / h, w: 58 / w, h: 58 / h };
            var doorKotBox = layoutPx(doorKotId, doorKotDef, w, h);
            layoutDrawHint = doorKotId;
            drawKot(g, doorKotBox.x, doorKotBox.y, doorKotBox.w, state.side === 'right');
            layoutDrawHint = '';
            if (liveMiniCanvas) noteCanvas(doorKotId, state.side === 'left' ? 'Котость слева' : 'Котость справа', doorKotBox, doorKotDef, liveMiniCanvas);
          }
          if (liveMiniCanvas) {
            var fallbackLeft = doorShape(true, w, h);
            var fallbackRight = doorShape(false, w, h);
            noteCanvas('fnaf.door_l', 'Левая дверь', { x: fallbackLeft.x, y: Math.min(fallbackLeft.leftTop, fallbackLeft.rightTop), w: fallbackLeft.w, h: Math.max(fallbackLeft.leftBot, fallbackLeft.rightBot) - Math.min(fallbackLeft.leftTop, fallbackLeft.rightTop) }, { x: 0.026, y: 0.244, w: 0.120, h: 0.576 }, liveMiniCanvas);
            noteCanvas('fnaf.door_r', 'Правая дверь', { x: fallbackRight.x, y: Math.min(fallbackRight.leftTop, fallbackRight.rightTop), w: fallbackRight.w, h: Math.max(fallbackRight.leftBot, fallbackRight.rightBot) - Math.min(fallbackRight.leftTop, fallbackRight.rightTop) }, { x: 0.854, y: 0.244, w: 0.120, h: 0.576 }, liveMiniCanvas);
          }
          g.fillStyle = '#2a211c';
          g.fillRect(108, 318, w - 216, 38);
          g.fillStyle = '#3a2e26';
          g.fillRect(108, 318, w - 216, 4);
          g.fillStyle = '#c8b49a';
          g.fillRect(126, 304, 14, 16);
          g.fillStyle = '#efe6d6';
          g.fillRect(168, 328, 16, 8);
          g.fillRect(186, 332, 12, 6);
          g.fillStyle = '#1a2838';
          g.fillRect(214, 300, 34, 22);
          g.fillStyle = '#3d6a88';
          g.fillRect(218, 304, 26, 14);
          g.save();
          g.translate(292, 322);
          g.rotate(state.fan);
          g.fillStyle = '#9aa0a8';
          g.fillRect(-16, -3, 32, 6);
          g.fillRect(-3, -16, 6, 32);
          g.restore();
          g.fillStyle = 'rgba(0,0,0,.45)';
          g.fillRect(0, 40, 18, h - 40);
          g.fillRect(w - 18, 40, 18, h - 40);
          g.fillRect(0, h - 28, w, 28);
          if (t < 4) {
            g.globalAlpha = t < 3 ? 0.9 : Math.max(0, 4 - t);
            g.fillStyle = 'rgba(12,10,8,.72)';
            g.font = '10px sans-serif';
            g.fillRect(84, 214, 52, 16);
            g.fillRect(w - 136, 214, 52, 16);
            g.fillRect(84, 236, 52, 16);
            g.fillRect(w - 136, 236, 52, 16);
            g.fillRect(w / 2 - 40, 250, 80, 16);
            g.fillStyle = '#ffe7a3';
            g.fillText('[◀] Дверь', 88, 226);
            g.fillText('[▶] Дверь', w - 132, 226);
            g.fillText('[▲] Свет', 88, 248);
            g.fillText('[▼] Свет', w - 132, 248);
            g.fillText('[Прыжок] Камеры', w / 2 - 36, 262);
            g.globalAlpha = 1;
          }
        }
        drawOffice();
        var showTablet = state.tabletAnim > 0.2;
        if (showTablet) {
          var slide = Math.round((1 - state.tabletAnim) * 90);
          var tabDef = { x: 0.12, y: 0.11, w: 0.76, h: 0.82 };
          var tabBox = layoutPx('fnaf.tablet', tabDef, w, h);
          var tabX = tabBox.x;
          var tabY = tabBox.y;
          var tabW = tabBox.w;
          var tabH = tabBox.h;
          var tabParent = { x: tabX, y: tabY, w: tabW, h: tabH };
          var scrDef = fnafScreenDef();
          var scrBox = layoutIn('fnaf.screen', scrDef, tabParent);
          var scrX = scrBox.x;
          var scrY = scrBox.y;
          var scrW = scrBox.w;
          var scrH = scrBox.h;
          state.scrX = scrX;
          state.scrY = scrY;
          state.scrW = scrW;
          state.scrH = scrH;
          var winTop = scrY + scrH * ((0.145 - 0.115) / 0.770);
          var winBot = scrY + scrH * ((0.815 - 0.115) / 0.770);
          var winLeft = scrX + scrW * ((0.125 - 0.105) / 0.790);
          var winRight = scrX + scrW * ((0.875 - 0.105) / 0.790);
          var chamfer = Math.min(winRight - winLeft, winBot - winTop) * 0.11;
          g.save();
          g.translate(0, slide);
          g.globalAlpha = 1;
          g.save();
          clipTabletScreen(g, winLeft, winTop, winRight, winBot, chamfer);
          g.fillStyle = '#05070a';
          g.globalAlpha = 1;
          g.fillRect(winLeft, winTop, winRight - winLeft, winBot - winTop);
          if (state.static > 0) drawStatic(g, w, h, tabY);
          else {
            var camName = ['cam_01_stage', 'cam_02_hall', 'cam_03_left', 'cam_04_right'][state.cam];
            if (picReady(camName)) drawLaidImage(g, 'fnaf.screen', fnafPics[camName], { x: scrX, y: scrY, w: scrW, h: scrH });
            else drawRoom(g, w, h, state.cam);
            drawCamKot(g, w, h);
            g.fillStyle = 'rgba(180,190,210,.08)';
            for (var line = scrY; line < scrY + scrH; line += 4) g.fillRect(scrX, line, scrW, 1);
          }
          if (!(state.static > 0)) {
            var recParent = { x: winLeft, y: winTop, w: winRight - winLeft, h: winBot - winTop };
            var recDef = { x: 8 / Math.max(1, recParent.w), y: 8 / Math.max(1, recParent.h), w: 92 / Math.max(1, recParent.w), h: 16 / Math.max(1, recParent.h) };
            var recBox = layoutIn('fnaf.rec', recDef, recParent);
            if (beginLayoutPaint(g, 'fnaf.rec', recBox)) {
              g.fillStyle = Math.floor(t * 2) % 2 ? '#ff4a4a' : '#6a2020';
              g.fillRect(recBox.x, recBox.y + 2, 6, 6);
              g.fillStyle = '#d7dde8';
              g.font = '11px sans-serif';
              g.fillText('REC  CAM ' + state.cams[state.cam].id, recBox.x + 8, recBox.y + 12);
              g.restore();
            }
            if (liveMiniCanvas) noteCanvas('fnaf.rec', 'REC CAM', recBox, recDef, liveMiniCanvas, recParent);
          }
          var hallGap = 4;
          var winW = winRight - winLeft;
          var winH = winBot - winTop;
          var mapBoxW = winW * 0.26;
          var mapBoxH = winH * 0.32;
          var mapRight = winRight - 10;
          var mapBottom = winBot - 12;
          var chamferOverflow = (mapRight + mapBottom) - (winRight + winBot - chamfer);
          if (chamferOverflow > 0) {
            mapRight -= chamferOverflow * 0.5 + 2;
            mapBottom -= chamferOverflow * 0.5 + 2;
          }
          var mapBoxX = mapRight - mapBoxW;
          var mapBoxY = mapBottom - mapBoxH;
          var mapParent = { x: winLeft, y: winTop, w: winW, h: winH };
          var mapDef = {
            x: winW ? (mapBoxX - winLeft) / winW : 0.7,
            y: winH ? (mapBoxY - winTop) / winH : 0.64,
            w: winW ? mapBoxW / winW : 0.26,
            h: winH ? mapBoxH / winH : 0.32
          };
          var mapBox = layoutIn('fnaf.minimap', mapDef, mapParent);
          mapBoxX = mapBox.x;
          mapBoxY = mapBox.y;
          mapBoxW = mapBox.w;
          mapBoxH = mapBox.h;
          if (liveMiniCanvas) noteCanvas('fnaf.minimap', 'Миникарта', mapBox, mapDef, liveMiniCanvas, mapParent);
          var mapLaid = beginLayoutPaint(g, 'fnaf.minimap', mapBox);
          var btnW = Math.max(18, Math.round(mapBoxW * 0.70));
          var btnH = Math.max(6, Math.round(mapBoxH * 0.15));
          var hallW = Math.max(12, Math.floor((mapBoxW - hallGap) / 2));
          var hallH = Math.max(7, Math.round(mapBoxH * 0.18));
          state.mapBtnW = btnW;
          state.mapBtnH = btnH;
          state.mapHallW = hallW;
          state.mapHallH = hallH;
          var midX = mapBoxX + mapBoxW / 2;
          state.cams[0].x = Math.round(midX - btnW / 2);
          state.cams[0].y = mapBoxY + 1;
          state.cams[0].w = btnW;
          state.cams[0].h = btnH;
          state.cams[1].x = Math.round(midX - btnW / 2);
          state.cams[1].y = state.cams[0].y + btnH + 2;
          state.cams[1].w = btnW;
          state.cams[1].h = btnH;
          state.cams[2].x = mapBoxX;
          state.cams[2].y = state.cams[1].y + btnH + 3;
          state.cams[2].w = hallW;
          state.cams[2].h = hallH;
          state.cams[3].x = mapBoxX + hallW + hallGap;
          state.cams[3].y = state.cams[2].y;
          state.cams[3].w = hallW;
          state.cams[3].h = hallH;
          if (mapLaid) {
          g.strokeStyle = 'rgba(220, 235, 245, 0.7)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(midX, state.cams[0].y + btnH);
          g.lineTo(midX, state.cams[1].y);
          g.moveTo(midX, state.cams[1].y + btnH);
          g.lineTo(midX, state.cams[2].y - 2);
          g.lineTo(state.cams[2].x + hallW / 2, state.cams[2].y - 2);
          g.lineTo(state.cams[2].x + hallW / 2, state.cams[2].y);
          g.moveTo(midX, state.cams[2].y - 2);
          g.lineTo(state.cams[3].x + hallW / 2, state.cams[2].y - 2);
          g.lineTo(state.cams[3].x + hallW / 2, state.cams[3].y);
          var youW = Math.round(btnW * 0.72);
          var youH = Math.max(6, Math.round(mapBoxH * 0.14));
          var youX = Math.round(midX - youW / 2);
          var youY = mapBoxY + mapBoxH - youH - 1;
          g.moveTo(state.cams[2].x + hallW / 2, state.cams[2].y + hallH);
          g.lineTo(state.cams[2].x + hallW / 2, youY);
          g.lineTo(midX, youY);
          g.moveTo(state.cams[3].x + hallW / 2, state.cams[3].y + hallH);
          g.lineTo(state.cams[3].x + hallW / 2, youY);
          g.stroke();
          var blinkOn = Math.floor(t * 3) % 2 === 0;
          var labels = ['CAM 01', 'CAM 02', 'CAM 03', 'CAM 04'];
          state.cams.forEach(function (cam, index) {
            var rw = index < 2 ? btnW : hallW;
            var rh = index < 2 ? btnH : hallH;
            var active = index === state.cam;
            if (active) {
              g.fillStyle = 'rgba(118, 196, 66, 0.35)';
              g.fillRect(cam.x, cam.y, rw, rh);
            }
            g.strokeStyle = active ? (blinkOn ? '#76c442' : '#e8b948') : 'rgba(220, 235, 245, 0.7)';
            g.lineWidth = 1;
            g.strokeRect(cam.x + 0.5, cam.y + 0.5, rw - 1, rh - 1);
            g.fillStyle = active ? '#f4ffe8' : 'rgba(230, 240, 248, 0.9)';
            var camFont = Math.max(6, Math.round(rh * 0.56));
            g.font = camFont + 'px sans-serif';
            var label = labels[index];
            var labelW = g.measureText(label).width;
            g.fillText(label, cam.x + Math.max(1, (rw - labelW) / 2), cam.y + Math.round((rh + camFont * 0.72) / 2));
          });
          g.strokeStyle = 'rgba(220, 235, 245, 0.7)';
          g.lineWidth = 1;
          g.strokeRect(youX + 0.5, youY + 0.5, youW - 1, youH - 1);
          g.fillStyle = '#ffe7a3';
          var youFont = Math.max(6, Math.round(youH * 0.58));
          g.font = youFont + 'px sans-serif';
          var youWText = g.measureText('YOU').width;
          g.fillText('YOU', youX + Math.max(1, (youW - youWText) / 2), youY + Math.round((youH + youFont * 0.72) / 2));
          g.lineWidth = 1;
          g.restore();
          }
          g.restore();
          if (picReady('tablet_frame')) drawLaidImage(g, 'fnaf.tablet', fnafPics.tablet_frame, { x: tabX, y: tabY, w: tabW, h: tabH });
          else if (beginLayoutPaint(g, 'fnaf.tablet', { x: tabX, y: tabY, w: tabW, h: tabH })) {
            g.strokeStyle = '#6a7380';
            g.strokeRect(tabX, tabY, tabW, tabH);
            g.restore();
          }
          if (liveMiniCanvas) {
            noteCanvas('fnaf.tablet', 'Планшет', { x: tabX, y: tabY + slide, w: tabW, h: tabH }, tabDef, liveMiniCanvas);
            noteCanvas('fnaf.screen', 'Экран планшета', { x: scrX, y: scrY + slide, w: scrW, h: scrH }, scrDef, liveMiniCanvas, tabParent);
          }
          g.restore();
        }

        var hour = Math.min(5, Math.floor(t / 7.5));
        hud(g, w, api.title, (hour === 0 ? 12 : hour) + ' AM   энергия ' + Math.round(state.energy) + '%');
        var usage = usageNow();
        var colors = ['#3dcc6e', '#f0c14a', '#ff9a3a', '#ff4a4a'];
        g.fillStyle = '#d7c4a4';
        g.font = '11px sans-serif';
        g.fillText('Usage', 10, h - 28);
        for (var bar = 0; bar < 4; bar++) {
          g.fillStyle = bar < usage ? colors[bar] : '#2a241c';
          g.fillRect(52 + bar * 16, h - 38, 12, 14);
        }
      };
    } else if (kind === 5) {
      api.title = 'Снежный забег';
      api.keys = ['up', 'down', 'jump'];
      api.hint = 'Прыжок или вверх, вниз быстрее падать';
      api.limit = 45;
      state.y = 0;
      state.vy = 0;
      state.items = [];
      state.spawn = 0;
      state.camY = 0;
      state.camV = 0;
      api.update = function (dt, tap) {
        t += dt;
        var speed = (t > 20 ? 1.25 : 1) * (140 + t);
        var wasGround = state.y <= 0;
        if ((tap.jump || tap.up) && state.y <= 0) {
          state.vy = 250;
          state.camV -= 42;
        }
        if (held.down && state.y > 0) state.vy += 420 * dt;
        state.vy -= 560 * dt;
        state.y += state.vy * dt;
        if (state.y < 0) {
          if (!wasGround) state.camV += 48;
          state.y = 0;
          state.vy = 0;
        }
        state.camV += -state.camY * 26 * dt;
        state.camV *= Math.max(0, 1 - 7 * dt);
        state.camY += state.camV * dt;
        state.spawn -= dt;
        if (state.spawn <= 0) {
          state.spawn = (210 + Math.random() * 85) / speed;
          state.items.push({ x: 420, tall: Math.random() < 0.5 });
        }
        state.items.forEach(function (item) { item.x -= speed * dt; });
        state.items.forEach(function (item) {
          if (item.x < 108 && item.x > 28) {
            var need = item.tall ? 46 : 20;
            if (state.y < need) lose();
          }
        });
        state.items = state.items.filter(function (item) { return item.x > -20; });
        if (t >= api.limit) win();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = t > 20 ? '#f0c9a0' : '#101828';
        g.fillRect(0, 0, w, h);
        g.save();
        g.translate(0, Math.round(state.camY || 0));
        g.fillStyle = '#e8eef6';
        g.fillRect(0, h - 52, w, 52);
        state.items.forEach(function (item) {
          g.fillStyle = '#dfe7f2';
          g.fillRect(item.x, h - 52 - (item.tall ? 54 : 24), 22, item.tall ? 54 : 24);
        });
        drawKot(g, 36, h - 116 - state.y, 64, false);
        g.restore();
        hud(g, w, api.title, Math.ceil(api.limit - t) + ' с');
      };
    } else if (kind === 6) {
      api.title = 'Кото-Flappy';
      api.keys = ['jump'];
      api.hint = 'Прыжок взмахивает';
      api.limit = 35;
      state.y = 160;
      state.vy = 0;
      state.live = false;
      state.gates = [];
      state.passed = 0;
      state.spawn = 0;
      api.update = function (dt, tap) {
        t += dt;
        if (tap.jump) { state.live = true; state.vy = -180; }
        if (!state.live) return;
        state.vy += 420 * dt;
        state.y += state.vy * dt;
        var speed = 105;
        state.spawn -= dt;
        if (state.spawn <= 0) {
          state.spawn = 1.35;
          state.gates.push({ x: 420, gap: 56 + Math.random() * 120, done: false });
        }
        state.gates.forEach(function (gate) {
          gate.x -= speed * dt;
          if (!gate.done && gate.x < 78) { gate.done = true; state.passed += 1; }
          if (gate.x < 96 && gate.x > 28 && (state.y < gate.gap || state.y + 50 > gate.gap + 112)) lose();
        });
        state.gates = state.gates.filter(function (gate) { return gate.x > -40; });
        if (state.y < 36 || state.y > 330) lose();
        if (state.passed >= 15) win();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#8ec4e8';
        g.fillRect(0, 0, w, h);
        state.gates.forEach(function (gate) {
          g.fillStyle = '#d7f2ff';
          g.fillRect(gate.x, 36, 34, gate.gap - 36);
          g.fillRect(gate.x, gate.gap + 112, 34, h - gate.gap - 112);
        });
        drawKot(g, 40, state.y, 52, false);
        hud(g, w, api.title, state.passed + '/15');
      };
    } else if (kind === 8) {
      api.title = 'Арканоид с клубком';
      api.keys = ['left', 'right', 'jump'];
      api.hint = 'Влево/вправо доска, прыжок пуск или шире';
      api.limit = 65;
      state.px = 150;
      state.wide = 54;
      state.ball = null;
      state.cool = 0;
      state.wideLeft = 0;
      state.bricks = [];
      for (var r = 0; r < 4; r++) for (var c = 0; c < 6; c++) state.bricks.push({ x: 34 + c * 56, y: 56 + r * 18, hp: r === 0 ? 2 : 1 });
      api.update = function (dt, tap) {
        t += dt;
        if (held.left) state.px -= 170 * dt;
        if (held.right) state.px += 170 * dt;
        state.cool -= dt;
        if (tap.jump) {
          if (!state.ball) state.ball = { x: state.px + 20, y: 286, vx: 90, vy: -140 };
          else if (state.cool <= 0) { state.wide = 84; state.cool = 15; state.wideLeft = 4; }
        }
        if (state.wideLeft > 0) {
          state.wideLeft -= dt;
          if (state.wideLeft <= 0) state.wide = 54;
        }
        state.px = Math.max(4, Math.min(392 - state.wide, state.px));
        if (state.ball) {
          state.ball.x += state.ball.vx * dt;
          state.ball.y += state.ball.vy * dt;
          if (state.ball.x < 4 || state.ball.x > 390) state.ball.vx *= -1;
          if (state.ball.y < 40) state.ball.vy *= -1;
          if (Math.abs(state.ball.vy) < 90) state.ball.vy = state.ball.vy < 0 ? -90 : 90;
          if (state.ball.y > 332 && state.ball.x > state.px && state.ball.x < state.px + state.wide) {
            state.ball.vy = -Math.abs(state.ball.vy);
            state.ball.vx += (state.ball.x - (state.px + state.wide / 2)) * 3;
            if (state.ball.vx > 220) state.ball.vx = 220;
            if (state.ball.vx < -220) state.ball.vx = -220;
          }
          state.bricks.forEach(function (brick) {
            if (brick.hp > 0 && state.ball && state.ball.x > brick.x && state.ball.x < brick.x + 50 && state.ball.y > brick.y && state.ball.y < brick.y + 14) {
              brick.hp -= 1;
              state.ball.vy *= -1;
            }
          });
          if (state.ball.y > 370) lose();
        }
        if (!state.bricks.some(function (brick) { return brick.hp > 0; })) win();
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#1a1424';
        g.fillRect(0, 0, w, h);
        state.bricks.forEach(function (brick) {
          if (brick.hp <= 0) return;
          g.fillStyle = brick.hp > 1 ? '#e07a62' : '#f0c14a';
          g.fillRect(brick.x, brick.y, 50, 14);
        });
        g.fillStyle = '#f7f1e4';
        g.fillRect(state.px, 342, state.wide, 10);
        drawKot(g, Math.max(4, state.px + state.wide / 2 - 24), 292, 48, false);
        if (state.ball) {
          g.fillStyle = '#ff7aa2';
          g.beginPath();
          g.arc(state.ball.x, state.ball.y, 5, 0, Math.PI * 2);
          g.fill();
        }
        hud(g, w, api.title, Math.ceil(api.limit - t) + ' с');
      };
    } else if (kind === 9) {
      api.title = 'Змейка за рыбкой';
      api.keys = ['left', 'right', 'up', 'down'];
      api.hint = 'Стрелки ведут Котость';
      api.limit = 45;
      state.dir = 1;
      state.body = null;
      state.food = null;
      state.step = 0;
      state.got = 0;
      state.turnQueue = [];
      state.cols = 0;
      state.rows = 0;
      function snakeGrid(w, h) {
        var cell = 20;
        var cols = Math.max(4, Math.floor((w - 16) / cell));
        var rows = Math.max(4, Math.floor((h - 68) / cell));
        return {
          cell: cell,
          cols: cols,
          rows: rows,
          ox: Math.floor((w - cols * cell) / 2),
          oy: 46
        };
      }
      function placeFood(grid) {
        for (var n = 0; n < 80; n++) {
          var food = { x: Math.floor(Math.random() * grid.cols), y: Math.floor(Math.random() * grid.rows) };
          var busy = (state.body || []).some(function (part) { return part.x === food.x && part.y === food.y; });
          if (!busy) { state.food = food; return; }
        }
        state.food = { x: 0, y: 0 };
      }
      function ensureSnake(w, h) {
        var grid = snakeGrid(w || 376, h || 360);
        if (!state.body) {
          var midC = Math.floor(grid.cols / 2);
          var midR = Math.floor(grid.rows / 2);
          state.body = [{ x: Math.max(1, midC - 2), y: midR }];
          state.food = { x: Math.min(grid.cols - 1, midC + 2), y: midR };
        }
        state.cols = grid.cols;
        state.rows = grid.rows;
        if (state.food && (state.food.x >= grid.cols || state.food.y >= grid.rows)) placeFood(grid);
        return grid;
      }
      function queueTurn(next) {
        var last = state.turnQueue.length ? state.turnQueue[state.turnQueue.length - 1] : state.dir;
        if (next === last) return;
        if ((next + 2) % 4 === last) return;
        if (state.turnQueue.length < 2) state.turnQueue.push(next);
      }
      api.update = function (dt, tap) {
        var canvas = liveMiniCanvas;
        var grid = ensureSnake(canvas ? canvas.width : 376, canvas ? canvas.height : 360);
        t += dt;
        if (tap.up) queueTurn(0);
        if (tap.right) queueTurn(1);
        if (tap.down) queueTurn(2);
        if (tap.left) queueTurn(3);
        state.step -= dt;
        if (state.step > 0) return;
        state.step = 0.16;
        if (state.turnQueue.length) state.dir = state.turnQueue.shift();
        var head = { x: state.body[0].x, y: state.body[0].y };
        if (state.dir === 0) head.y -= 1;
        if (state.dir === 1) head.x += 1;
        if (state.dir === 2) head.y += 1;
        if (state.dir === 3) head.x -= 1;
        if (head.x < 0 || head.x >= grid.cols || head.y < 0 || head.y >= grid.rows) { lose(); return; }
        for (var i = 0; i < state.body.length; i++) if (state.body[i].x === head.x && state.body[i].y === head.y) { lose(); return; }
        state.body.unshift(head);
        if (head.x === state.food.x && head.y === state.food.y) {
          state.got += 1;
          placeFood(grid);
          miniBeep(600, 0.05);
        } else state.body.pop();
        if (state.got >= 12) win();
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        var grid = ensureSnake(w, h);
        var cell = grid.cell;
        var ox = grid.ox;
        var oy = grid.oy;
        g.fillStyle = '#070b12';
        g.fillRect(0, 0, w, h);
        for (var y = 0; y < grid.rows; y++) {
          for (var x = 0; x < grid.cols; x++) {
            g.fillStyle = ((x + y) % 2) ? '#11241a' : '#0d1c14';
            g.fillRect(ox + x * cell, oy + y * cell, cell, cell);
          }
        }
        g.strokeStyle = '#e7b04a';
        g.lineWidth = 2;
        g.strokeRect(ox + 1, oy + 1, grid.cols * cell - 2, grid.rows * cell - 2);
        if (state.food) {
          var fx = ox + state.food.x * cell;
          var fy = oy + state.food.y * cell;
          g.fillStyle = '#4eb4e8';
          g.fillRect(fx + 1, fy + 6, 3, 3);
          g.fillRect(fx + 1, fy + 12, 3, 3);
          g.fillRect(fx + 2, fy + 8, 3, 5);
          g.fillStyle = '#7ad7ff';
          g.fillRect(fx + 5, fy + 6, 10, 9);
          g.fillRect(fx + 7, fy + 5, 7, 11);
          g.fillStyle = '#9ae4ff';
          g.fillRect(fx + 8, fy + 3, 5, 3);
          g.fillRect(fx + 9, fy + 14, 4, 3);
          g.fillStyle = '#102018';
          g.fillRect(fx + 12, fy + 8, 2, 2);
          g.fillStyle = '#fff8e8';
          g.fillRect(fx + 13, fy + 8, 1, 1);
        }
        (state.body || []).forEach(function (part, index) {
          var px = ox + part.x * cell;
          var py = oy + part.y * cell;
          if (index === 0) {
            g.fillStyle = '#c9843a';
            g.fillRect(px + 3, py + 1, 4, 4);
            g.fillRect(px + 13, py + 1, 4, 4);
            g.fillStyle = '#f0b45c';
            g.fillRect(px + 2, py + 4, 16, 14);
            g.fillStyle = '#ffe7a3';
            g.fillRect(px + 4, py + 6, 12, 10);
            g.fillStyle = '#3a2218';
            var lookX = state.dir === 1 ? 2 : (state.dir === 3 ? -2 : 0);
            var lookY = state.dir === 2 ? 2 : (state.dir === 0 ? -1 : 0);
            g.fillRect(px + 6 + lookX, py + 8 + lookY, 2, 3);
            g.fillRect(px + 12 + lookX, py + 8 + lookY, 2, 3);
            g.fillStyle = '#fff8e8';
            g.fillRect(px + 7 + lookX, py + 8 + lookY, 1, 1);
            g.fillRect(px + 13 + lookX, py + 8 + lookY, 1, 1);
            g.fillStyle = '#e07a32';
            g.fillRect(px + 9, py + 12, 2, 2);
          } else {
            var fade = Math.min(1, index / Math.max(1, state.body.length - 1));
            g.fillStyle = fade > 0.55 ? '#c9843a' : '#f0b45c';
            g.fillRect(px + 2, py + 2, 16, 16);
            g.fillStyle = fade > 0.55 ? '#a86a28' : '#e0a15a';
            g.fillRect(px + 4, py + 4, 12, 12);
            g.fillStyle = '#ffe7a3';
            g.fillRect(px + 8, py + 8, 4, 4);
          }
        });
        hud(g, w, api.title, state.got + '/12');
      };
    } else if (kind === 10) {
      api.title = 'Тетрис из коробок';
      api.keys = ['left', 'right', 'up', 'down', 'jump'];
      api.hint = 'Стрелки двигают и крутят, вниз ускоряет, прыжок роняет';
      api.limit = 60;
      state.grid = [];
      for (var gy = 0; gy < 14; gy++) state.grid.push([0, 0, 0, 0, 0, 0, 0, 0]);
      state.lines = 0;
      state.piece = null;
      function spawnPiece() {
        state.piece = { x: 3, y: 0, r: 0, s: Math.floor(Math.random() * 7) };
      }
      function cells(piece) {
        var shapes = [
          [[0, 0], [1, 0], [0, 1], [1, 1]],
          [[0, 0], [1, 0], [2, 0], [3, 0]],
          [[0, 0], [1, 0], [2, 0], [1, 1]],
          [[0, 0], [0, 1], [0, 2], [1, 2]],
          [[1, 0], [1, 1], [1, 2], [0, 2]],
          [[0, 0], [1, 0], [1, 1], [2, 1]],
          [[1, 0], [2, 0], [0, 1], [1, 1]]
        ];
        return shapes[piece.s].map(function (cell) {
          var x = cell[0];
          var y = cell[1];
          for (var k = 0; k < piece.r; k++) { var nx = y; y = x; x = -nx; }
          return { x: piece.x + x, y: piece.y + y };
        });
      }
      function fits(piece) {
        return cells(piece).every(function (cell) {
          return cell.x >= 0 && cell.x < 8 && cell.y < 14 && (cell.y < 0 || !state.grid[cell.y][cell.x]);
        });
      }
      spawnPiece();
      state.fall = 0;
      state.hold = 0;
      api.update = function (dt, tap) {
        t += dt;
        function shift(dir) {
          state.piece.x += dir;
          if (!fits(state.piece)) state.piece.x -= dir;
        }
        if (tap.left) { shift(-1); state.hold = 0.18; }
        if (tap.right) { shift(1); state.hold = 0.18; }
        if (!tap.left && !tap.right && (held.left || held.right)) {
          state.hold -= dt;
          if (state.hold <= 0) {
            shift(held.left ? -1 : 1);
            state.hold = 0.12;
          }
        }
        if (tap.up) {
          var oldR = state.piece.r;
          var oldX = state.piece.x;
          state.piece.r = (state.piece.r + 1) % 4;
          if (!fits(state.piece)) {
            var kicked = false;
            [1, -1, 2, -2].forEach(function (dx) {
              if (kicked) return;
              state.piece.x = oldX + dx;
              if (fits(state.piece)) kicked = true;
            });
            if (!kicked) { state.piece.x = oldX; state.piece.r = oldR; }
          }
        }
        if (tap.jump) { while (fits(state.piece)) state.piece.y += 1; state.piece.y -= 1; state.fall = 1; }
        state.fall += dt * (held.down ? 4 : 1);
        if (state.fall > 0.45) {
          state.fall = 0;
          state.piece.y += 1;
          if (!fits(state.piece)) {
            state.piece.y -= 1;
            cells(state.piece).forEach(function (cell) { if (cell.y >= 0) state.grid[cell.y][cell.x] = 1; });
            for (var y = 13; y >= 0; y--) {
              if (state.grid[y].every(function (v) { return v; })) {
                state.grid.splice(y, 1);
                state.grid.unshift([0, 0, 0, 0, 0, 0, 0, 0]);
                state.lines += 1;
                miniBeep(520, 0.08);
                y += 1;
              }
            }
            spawnPiece();
            if (!fits(state.piece)) lose();
          }
        }
        if (state.lines >= 4) win();
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#121018';
        g.fillRect(0, 0, w, h);
        var ox = 110;
        for (var y = 0; y < 14; y++) for (var x = 0; x < 8; x++) {
          g.fillStyle = state.grid[y][x] ? '#e0a15a' : '#241c28';
          g.fillRect(ox + x * 20, 48 + y * 20, 18, 18);
        }
        if (state.piece) {
          var ghost = { x: state.piece.x, y: state.piece.y, r: state.piece.r, s: state.piece.s };
          while (fits(ghost)) ghost.y += 1;
          ghost.y -= 1;
          cells(ghost).forEach(function (cell) {
            g.strokeStyle = '#8a7a62';
            g.strokeRect(ox + cell.x * 20 + 1, 48 + cell.y * 20 + 1, 16, 16);
          });
          cells(state.piece).forEach(function (cell) {
            g.fillStyle = '#ffe7a3';
            g.fillRect(ox + cell.x * 20, 48 + cell.y * 20, 18, 18);
          });
        }
        hud(g, w, api.title, state.lines + '/4');
      };
    } else if (kind === 13) {
      api.title = 'Пинг-понг с призраком';
      api.keys = ['left', 'right', 'jump'];
      api.hint = 'Влево/вправо ракетка, прыжок в момент удара';
      api.limit = 50;
      state.px = 150;
      state.gx = 150;
      state.ball = { x: 180, y: 300, vx: 90, vy: -120 };
      state.serve = true;
      state.me = 0;
      state.foe = 0;
      api.update = function (dt, tap) {
        t += dt;
        if (held.left) state.px -= 170 * dt;
        if (held.right) state.px += 170 * dt;
        state.px = Math.max(4, Math.min(320, state.px));
        if (state.serve) {
          state.ball.x = state.px + 22;
          state.ball.y = 318;
          if (tap.jump) { state.serve = false; state.ball.vy = -130; state.ball.vx = 80; }
          return;
        }
        state.gx += (state.ball.x - state.gx - 24) * dt * 2.2;
        state.ball.x += state.ball.vx * dt;
        state.ball.y += state.ball.vy * dt;
        if (state.ball.x < 6 || state.ball.x > 370) state.ball.vx *= -1;
        if (state.ball.y > 330 && state.ball.x > state.px && state.ball.x < state.px + 52) {
          state.ball.vy = -Math.abs(state.ball.vy) * (tap.jump || held.jump ? 1.45 : 1);
          if (held.jump) state.ball.fire = true;
        }
        if (state.ball.y < 70 && state.ball.x > state.gx && state.ball.x < state.gx + 52) {
          if (!(state.ball.fire && Math.random() < 0.7)) state.ball.vy = Math.abs(state.ball.vy);
          state.ball.fire = false;
        }
        if (state.ball.y > 380) { state.foe += 1; state.serve = true; state.ball = { x: state.px + 22, y: 318, vx: 90, vy: -120 }; }
        if (state.ball.y < 40) { state.me += 1; state.serve = true; state.ball = { x: state.px + 22, y: 318, vx: 90, vy: -120 }; }
        if (state.me >= 5) win();
        if (state.foe >= 5 || t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#101820';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#9ad';
        g.fillRect(state.gx, 58, 52, 8);
        g.fillStyle = '#f0c14a';
        g.fillRect(state.px, 336, 52, 8);
        g.fillStyle = state.ball.fire ? '#ff7a32' : '#fff';
        g.fillRect(state.ball.x, state.ball.y, 10, 10);
        if (state.serve) {
          g.fillStyle = '#ffe7a3';
          g.font = '16px sans-serif';
          g.fillText('ЖМИ ПРЫЖОК', 128, 200);
        }
        hud(g, w, api.title, state.me + ' : ' + state.foe);
      };
    } else if (kind === 15) {
      api.title = 'Повтори мелодию';
      api.keys = ['left', 'up', 'right', 'jump'];
      api.hint = 'Красная влево, жёлтая вверх, зелёная вправо, синяя прыжок';
      api.limit = 35;
      state.round = 0;
      state.seq = [];
      state.step = 0;
      state.input = 0;
      state.wait = 0.6;
      state.mode = 'show';
      function addNote() { state.seq.push(Math.floor(Math.random() * 4)); }
      addNote(); addNote(); addNote();
      api.update = function (dt, tap) {
        t += dt;
        var keys = [tap.left, tap.up, tap.right, tap.jump];
        if (state.mode === 'show') {
          state.wait -= dt;
          if (state.wait <= 0) {
            state.step += 1;
            state.wait = 0.45;
            if (state.step > state.seq.length) { state.mode = 'play'; state.input = 0; }
            else miniBeep(300 + state.seq[state.step - 1] * 80, 0.12);
          }
        } else {
          keys.forEach(function (hit, index) {
            if (!hit) return;
            if (index !== state.seq[state.input]) lose();
            else {
              state.input += 1;
              miniBeep(300 + index * 80, 0.08);
              if (state.input >= state.seq.length) {
                state.round += 1;
                if (state.round >= 5) win();
                else { addNote(); state.mode = 'show'; state.step = 0; state.wait = 0.5; }
              }
            }
          });
        }
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#16120e';
        g.fillRect(0, 0, w, h);
        var colors = ['#d6453a', '#f0c14a', '#2f8f4a', '#3a6fbf'];
        var spots = [[150, 168], [78, 168], [222, 168], [150, 240]];
        var labels = ['◀', '▲', '▶', 'П'];
        for (var i = 0; i < 4; i++) {
          g.fillStyle = colors[i];
          var lit = state.mode === 'show' && state.step > 0 && state.seq[state.step - 1] === i;
          g.globalAlpha = lit ? 1 : 0.45;
          g.fillRect(spots[i][0], spots[i][1], 64, 64);
          g.globalAlpha = 1;
          g.fillStyle = '#fff8e8';
          g.fillText(labels[i], spots[i][0] + 24, spots[i][1] + 38);
        }
        hud(g, w, api.title, (state.mode === 'show' ? 'Смотри' : 'Твой ход') + '  ' + state.round + '/5');
      };
    } else if (kind === 18) {
      api.title = 'Перетягивание каната';
      api.keys = ['up', 'jump'];
      api.hint = 'Жми Прыжок в зелёную зону шкалы';
      api.limit = 30;
      state.pull = 0;
      state.pullV = 0;
      state.shake = 0;
      state.flashColor = '';
      state.flashT = 0;
      state.kotLean = 0;
      state.cursor = 0;
      state.cursorDir = 1;
      state.idleT = 0;
      var ropePic = root.ownerDocument.createElement('img');
      if (site.ropeImg) ropePic.src = site.ropeImg;
      var ropeBgPic = root.ownerDocument.createElement('img');
      if (site.ropeBg) ropeBgPic.src = site.ropeBg;
      api.update = function (dt, tap) {
        t += dt;
        stepPendulum(dt);
        state.idleT += dt;
        state.pullV += 2.2 * dt;
        if (state.idleT > 2.6) {
          state.pullV += 24;
          state.shake = 10;
          state.flashColor = '#ff4a4a';
          state.flashT = 0.25;
          state.idleT = 0;
          miniBeep(110, 0.14);
        }
        if (tap.jump || tap.up) {
          state.idleT = 0;
          var dist = Math.abs(state.cursor - 0.5);
          if (dist <= 0.02) {
            state.pullV -= 34;
            state.shake = 10;
            state.kotLean = -0.35;
            state.flashColor = '#3dcc6e';
            state.flashT = 0.25;
            miniBeep(880, 0.08);
            miniBeep(1174, 0.1);
          } else if (dist <= 0.05) {
            state.pullV -= 20;
            state.shake = 5;
            state.kotLean = -0.22;
            state.flashColor = '#f0c14a';
            state.flashT = 0.2;
            miniBeep(660, 0.08);
          } else if (dist <= 0.10) {
            state.pullV -= 10;
            state.shake = 2;
            state.kotLean = -0.12;
            miniBeep(440, 0.06);
          } else {
            state.pullV += 26;
            state.shake = 11;
            state.kotLean = 0.3;
            state.flashColor = '#ff4a4a';
            state.flashT = 0.28;
            miniBeep(120, 0.15);
          }
        }
        state.pullV *= Math.max(0, 1 - 3.4 * dt);
        state.pull += state.pullV * dt;
        if (state.pull < -48) state.pull = -48;
        if (state.pull > 48) state.pull = 48;
        state.shake = Math.max(0, state.shake - 28 * dt);
        state.flashT = Math.max(0, state.flashT - dt);
        state.kotLean += (0 - state.kotLean) * Math.min(1, dt * 7);
        if (state.pull <= -45) win();
        if (state.pull >= 45) lose();
        else if (t >= api.limit) {
          if (state.pull < 0) win();
          else lose();
        }
      };
      api.draw = function (g, w, h) {
        var shakeX = state.shake ? (Math.random() * 2 - 1) * state.shake : 0;
        var shakeY = state.shake ? (Math.random() * 2 - 1) * state.shake : 0;
        g.save();
        g.translate(shakeX, shakeY);
        if (ropeBgPic.complete && ropeBgPic.naturalWidth) {
          g.drawImage(ropeBgPic, -12, -12, w + 24, h + 24);
        } else {
          g.fillStyle = '#2a2418';
          g.fillRect(-12, -12, w + 24, h + 24);
          g.fillStyle = '#3a3020';
          g.fillRect(-12, 248, w + 24, h);
        }
        var ropeDef = { x: 76 / w, y: (188 - 34) / h, w: 232 / w, h: 68 / h };
        var ropeBox = layoutPx('mini.k18.rope', ropeDef, w, h);
        if (liveMiniCanvas) noteCanvas('mini.k18.rope', 'Канат', ropeBox, ropeDef, liveMiniCanvas);
        var leftX = ropeBox.x;
        var rightX = ropeBox.x + ropeBox.w;
        var ropeY = ropeBox.y + ropeBox.h / 2;
        var ropeH = ropeBox.h;
        var flagX = w / 2 + state.pull * 2.6;
        flagX = Math.max(leftX + 6, Math.min(rightX - 6, flagX));
        if (beginLayoutPaint(g, 'mini.k18.rope', ropeBox)) {
          if (ropePic.complete && ropePic.naturalWidth) {
            var half = ropePic.naturalWidth / 2;
            g.drawImage(ropePic, 0, 0, half, ropePic.naturalHeight, leftX, ropeBox.y, Math.max(8, flagX - leftX), ropeH);
            g.drawImage(ropePic, half, 0, half, ropePic.naturalHeight, flagX, ropeBox.y, Math.max(8, rightX - flagX), ropeH);
          } else {
            var x;
            var thick = ropeH / 68;
            for (x = leftX; x < rightX; x += 3) {
              var twist = Math.sin(x * 0.42 + t * 4) * 3 * thick;
              g.fillStyle = '#c4a06a';
              g.fillRect(x, ropeY + twist - 6 * thick, 4, 10 * thick);
              g.fillStyle = '#8a6238';
              g.fillRect(x, ropeY + twist + 4 * thick, 4, 5 * thick);
              g.fillStyle = '#ead7a8';
              g.fillRect(x + 1, ropeY + twist - 6 * thick, 2, 3 * thick);
            }
            g.fillStyle = '#d6453a';
            g.fillRect(flagX - 3, ropeY - 28 * thick, 5, 40 * thick);
            g.fillRect(flagX + 2, ropeY - 28 * thick, 22, 14 * thick);
            g.fillStyle = '#8a1c16';
            g.fillRect(flagX + 2, ropeY - 18 * thick, 22, 3 * thick);
          }
          g.restore();
        }
        g.strokeStyle = 'rgba(247,241,228,.7)';
        g.setLineDash([4, 5]);
        g.beginPath();
        g.moveTo(w / 2, 150);
        g.lineTo(w / 2, 250);
        g.stroke();
        g.setLineDash([]);
        g.save();
        g.translate(70, 250);
        g.rotate(state.kotLean);
        drawKot(g, -34, -54, 78, false);
        g.restore();
        g.fillStyle = '#c47a45';
        g.fillRect(292, 214, 64, 42);
        g.fillStyle = '#8a4a28';
        g.fillRect(300, 206, 18, 12);
        g.fillRect(328, 206, 18, 12);
        drawPendulum(g, w);
        if (state.flashT > 0 && state.flashColor) {
          g.globalAlpha = Math.min(0.38, state.flashT * 1.4);
          g.fillStyle = state.flashColor;
          g.fillRect(-12, -12, w + 24, h + 24);
          g.globalAlpha = 1;
        }
        g.restore();
        hud(g, w, api.title, Math.ceil(api.limit - t) + ' с');
      };
    } else if (kind === 19) {
      api.title = 'Дровосек';
      api.keys = ['left', 'right'];
      api.hint = 'Влево или вправо удар';
      api.limit = 35;
      state.side = 0;
      state.cut = 0;
      state.time = 8;
      function nextBranch(prev) {
        if (prev === 1) return Math.random() < 0.45 ? 0 : 1;
        if (prev === 2) return Math.random() < 0.45 ? 0 : 2;
        return Math.floor(Math.random() * 3);
      }
      state.branch = [0, 0];
      while (state.branch.length < 8) state.branch.push(nextBranch(state.branch[state.branch.length - 1]));
      api.update = function (dt, tap) {
        t += dt;
        state.time -= dt;
        function chop(side, twice) {
          if (state.branch[0] === side + 1) { lose(); return; }
          state.side = side;
          state.cut += twice && state.branch[1] !== side + 1 ? 2 : 1;
          state.branch.shift();
          if (twice && state.cut < 40) state.branch.shift();
          state.branch.push(nextBranch(state.branch[state.branch.length - 1]));
          state.time = Math.min(8, state.time + 0.7);
          miniBeep(200, 0.05);
        }
        if (tap.left) chop(0, false);
        if (tap.right) chop(1, false);
        if (state.cut >= 40) win();
        if (state.time <= 0 || t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#1a2818';
        g.fillRect(0, 0, w, h);
        for (var i = 0; i < 8; i++) {
          g.fillStyle = '#8a5a32';
          g.fillRect(168, 292 - i * 30, 48, 28);
          if (state.branch[i] === 1) { g.fillStyle = '#2f8f4a'; g.fillRect(112, 300 - i * 30, 56, 12); }
          if (state.branch[i] === 2) { g.fillStyle = '#2f8f4a'; g.fillRect(216, 300 - i * 30, 56, 12); }
        }
        drawKot(g, state.side ? 228 : 88, 268, 68, !state.side);
        g.fillStyle = '#1a100c';
        g.fillRect(108, 44, 168, 12);
        g.fillStyle = '#f0c14a';
        g.fillRect(108, 44, Math.max(0, 168 * state.time / 8), 12);
        hud(g, w, api.title, state.cut + '/40');
      };
    } else if (kind === 20) {
      api.title = 'Кото-Pac-Man';
      api.keys = ['left', 'right', 'up', 'down'];
      api.hint = 'Стрелки ведут Котость, супер-корм пугает врагов';
      api.limit = 55;
      state.tile = 18;
      state.ox = 9;
      state.oy = 40;
      state.map = [
        '#####################',
        '#.........#.........#',
        '#.###.###.#.###.###.#',
        '#o.................o#',
        '#.###.#.#####.#.###.#',
        '#.....#...#...#.....#',
        '#####.###.#.###.#####',
        '#.........#.........#',
        '#.###.###.#.###.###.#',
        'T.......#...#.......T',
        '#.###.#.#####.#.###.#',
        '#.#...#...#...#...#.#',
        '#.#.#.###.#.###.#.#.#',
        '#...#.....#.....#...#',
        '#.###.###.#.###.###.#',
        '#o........#........o#',
        '#.###.###.#.###.###.#',
        '#...................#',
        '#####################'
      ];
      state.dots = {};
      state.left = 0;
      state.score = 0;
      state.power = 0;
      state.combo = 0;
      state.waveT = 6;
      state.mode = 'scatter';
      for (var my = 0; my < state.map.length; my++) {
        for (var mx = 0; mx < state.map[my].length; mx++) {
          var cell = state.map[my][mx];
          if (cell === '.' || cell === 'o' || cell === 'T') {
            state.dots[mx + ',' + my] = cell === 'o' ? 2 : 1;
            state.left += 1;
          }
        }
      }
      delete state.dots['1,17'];
      state.left -= 1;
      var dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      function place(tx, ty) {
        return {
          x: state.ox + tx * state.tile + state.tile / 2,
          y: state.oy + ty * state.tile + state.tile / 2
        };
      }
      function openTile(tx, ty) {
        if (ty < 0 || ty >= state.map.length) return false;
        var width = state.map[0].length;
        if (tx < 0) return state.map[ty][0] === 'T';
        if (tx >= width) return state.map[ty][width - 1] === 'T';
        return state.map[ty][tx] !== '#';
      }
      function wrapActor(actor) {
        var span = state.map[0].length * state.tile;
        if (actor.x < state.ox) actor.x += span;
        if (actor.x >= state.ox + span) actor.x -= span;
      }
      function snapActor(actor) {
        wrapActor(actor);
        var tx = Math.floor((actor.x - state.ox) / state.tile);
        var ty = Math.floor((actor.y - state.oy) / state.tile);
        if (tx < 0) tx = 0;
        if (tx >= state.map[0].length) tx = state.map[0].length - 1;
        if (ty < 0) ty = 0;
        if (ty >= state.map.length) ty = state.map.length - 1;
        var spot = place(tx, ty);
        actor.x = spot.x;
        actor.y = spot.y;
        actor.tx = tx;
        actor.ty = ty;
        actor.cell = tx + ',' + ty;
      }
      var start = place(1, 17);
      state.x = start.x;
      state.y = start.y;
      state.tx = 1;
      state.ty = 17;
      state.dir = 1;
      state.want = 1;
      state.cell = '1,17';
      state.ghosts = [
        { tx: 10, ty: 9, dir: 3, kind: 0, color: '#ff5a5a', home: [19, 1], eaten: 0 },
        { tx: 9, ty: 9, dir: 1, kind: 1, color: '#ff9ad5', home: [1, 1], eaten: 0 },
        { tx: 11, ty: 9, dir: 3, kind: 2, color: '#7ad7ff', home: [19, 17], eaten: 0 },
        { tx: 3, ty: 7, dir: 1, kind: 3, color: '#ffb15a', home: [1, 17], eaten: 0 }
      ];
      state.ghosts.forEach(function (ghost) {
        var spot = place(ghost.tx, ghost.ty);
        ghost.x = spot.x;
        ghost.y = spot.y;
        ghost.cell = ghost.tx + ',' + ghost.ty;
      });
      function moveActor(actor, speed, dt, choose) {
        if (actor.dir < 0) choose(actor);
        if (actor.dir < 0) return;
        var step = speed * dt;
        actor.x += dirs[actor.dir][0] * step;
        actor.y += dirs[actor.dir][1] * step;
        wrapActor(actor);
        var tx = Math.floor((actor.x - state.ox) / state.tile);
        var ty = Math.floor((actor.y - state.oy) / state.tile);
        if (tx < 0 || ty < 0 || tx >= state.map[0].length || ty >= state.map.length) return;
        var spot = place(tx, ty);
        var key = tx + ',' + ty;
        if (key !== actor.cell && Math.abs(actor.x - spot.x) <= step + 0.8 && Math.abs(actor.y - spot.y) <= step + 0.8) {
          snapActor(actor);
          choose(actor);
        }
      }
      api.update = function (dt, tap) {
        t += dt;
        state.power = Math.max(0, state.power - dt);
        state.waveT -= dt;
        if (state.waveT <= 0) {
          state.mode = state.mode === 'scatter' ? 'chase' : 'scatter';
          state.waveT = state.mode === 'scatter' ? 5 : 12;
          state.ghosts.forEach(function (ghost) {
            if (!ghost.eaten) ghost.dir = (ghost.dir + 2) % 4;
          });
        }
        if (tap.up) state.want = 0;
        if (tap.right) state.want = 1;
        if (tap.down) state.want = 2;
        if (tap.left) state.want = 3;
        moveActor(state, state.power > 0 ? 86 : 78, dt, function (actor) {
          var next = dirs[actor.want];
          if (openTile(actor.tx + next[0], actor.ty + next[1])) actor.dir = actor.want;
          var go = dirs[actor.dir];
          if (!go || !openTile(actor.tx + go[0], actor.ty + go[1])) actor.dir = -1;
          var food = state.dots[actor.tx + ',' + actor.ty];
          if (food) {
            state.score += food === 2 ? 50 : 10;
            if (food === 2) {
              state.power = 6;
              state.combo = 0;
            }
            delete state.dots[actor.tx + ',' + actor.ty];
            state.left -= 1;
            miniBeep(food === 2 ? 620 : 420, 0.04);
          }
        });
        var face = state.dir < 0 ? state.want : state.dir;
        state.ghosts.forEach(function (ghost) {
          ghost.eaten = Math.max(0, ghost.eaten - dt);
          var ghostSpeed = ghost.eaten > 0 ? 118 : (state.power > 0 ? 52 : 66);
          moveActor(ghost, ghostSpeed, dt, function (actor) {
            var choices = [];
            for (var d = 0; d < 4; d++) {
              if (d === (actor.dir + 2) % 4 && !actor.eaten) continue;
              if (openTile(actor.tx + dirs[d][0], actor.ty + dirs[d][1])) choices.push(d);
            }
            if (!choices.length) choices.push((actor.dir + 2) % 4);
            var target = actor.home;
            if (actor.eaten > 0) target = [10, 9];
            else if (state.power <= 0 && state.mode === 'chase') {
              if (actor.kind === 0) target = [state.tx, state.ty];
              if (actor.kind === 1) target = [state.tx + dirs[face][0] * 4, state.ty + dirs[face][1] * 4];
              if (actor.kind === 2) {
                var ahead = [state.tx + dirs[face][0] * 2, state.ty + dirs[face][1] * 2];
                var red = state.ghosts[0];
                target = [red.tx + 2 * (ahead[0] - red.tx), red.ty + 2 * (ahead[1] - red.ty)];
              }
              if (actor.kind === 3) {
                var far = Math.hypot(state.tx - actor.tx, state.ty - actor.ty) > 8;
                target = far ? [state.tx, state.ty] : actor.home;
              }
            }
            if (state.power > 0 && !actor.eaten) {
              actor.dir = choices[Math.floor(Math.random() * choices.length)];
            } else {
              var best = choices[0];
              var bestD = 1e9;
              choices.forEach(function (d) {
                var nx = actor.tx + dirs[d][0];
                var ny = actor.ty + dirs[d][1];
                var dist = Math.hypot(target[0] - nx, target[1] - ny);
                if (dist < bestD) {
                  bestD = dist;
                  best = d;
                }
              });
              actor.dir = best;
            }
          });
          if (Math.hypot(ghost.x - state.x, ghost.y - state.y) < 13) {
            if (ghost.eaten > 0) return;
            if (state.power > 0) {
              state.combo += 1;
              state.score += 200 * Math.pow(2, state.combo - 1);
              ghost.eaten = 2.4;
              var home = place(10, 9);
              ghost.x = home.x;
              ghost.y = home.y;
              snapActor(ghost);
              miniBeep(740, 0.08);
            } else lose();
          }
        });
        if (state.left <= 0) win();
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#070814';
        g.fillRect(0, 0, w, h);
        for (var y = 0; y < state.map.length; y++) {
          for (var x = 0; x < state.map[y].length; x++) {
            var cell = state.map[y][x];
            var dx = state.ox + x * state.tile;
            var dy = state.oy + y * state.tile;
            if (cell === '#') {
              g.fillStyle = '#243a8a';
              g.fillRect(dx, dy, state.tile - 1, state.tile - 1);
            } else if (state.dots[x + ',' + y] === 1) {
              g.fillStyle = '#ffe7a3';
              g.fillRect(dx + 7, dy + 7, 3, 3);
            } else if (state.dots[x + ',' + y] === 2) {
              g.fillStyle = '#ff9ad5';
              g.beginPath();
              g.arc(dx + 8, dy + 8, 5, 0, Math.PI * 2);
              g.fill();
            }
          }
        }
        state.ghosts.forEach(function (ghost) {
          if (ghost.eaten > 0) {
            g.fillStyle = '#f7f1e4';
            g.fillRect(ghost.x - 3, ghost.y - 2, 3, 3);
            g.fillRect(ghost.x + 2, ghost.y - 2, 3, 3);
            return;
          }
          var flash = state.power > 0 && state.power < 2 && Math.floor(state.power * 8) % 2 === 0;
          g.fillStyle = state.power > 0 ? (flash ? '#f7f1e4' : '#3d6dff') : ghost.color;
          g.fillRect(ghost.x - 8, ghost.y - 8, 16, 16);
          g.fillStyle = '#fff';
          g.fillRect(ghost.x - 5, ghost.y - 4, 4, 4);
          g.fillRect(ghost.x + 2, ghost.y - 4, 4, 4);
        });
        drawKot(g, state.x - 13, state.y - 13, 26, state.dir === 3);
        hud(g, w, api.title, 'очки ' + state.score + '   корм ' + state.left);
      };
    } else if (kind === 21) {
      api.title = 'Паркур по крышам';
      api.keys = ['up', 'jump'];
      api.hint = 'Прыжок, в воздухе ещё раз';
      api.limit = 45;
      state.x = 36;
      state.y = 228;
      state.vy = 0;
      state.air = false;
      state.jumps = 0;
      state.cruise = 108;
      state.blink = 1.4;
      state.blinkOn = 0;
      state.camX = state.x - 54;
      state.camY = 0;
      state.landBounce = 0;
      state.landV = 0;
      state.roofs = [];
      state.finish = 4200;
      state.snow = [];
      state.stars = [];
      for (var roof = 0; roof < 32; roof++) {
        state.roofs.push({ x: roof * 150, y: 228 + (roof % 3) * 22, w: 108, floors: 2 + (roof % 3) });
      }
      for (var flake = 0; flake < 48; flake++) state.snow.push({ x: Math.random() * 400, y: Math.random() * 360, s: 2 + Math.random() * 2 });
      for (var star = 0; star < 22; star++) state.stars.push({ x: Math.random() * 400, y: 40 + Math.random() * 140, s: Math.random() > 0.6 ? 2 : 1 });
      api.update = function (dt, tap) {
        t += dt;
        state.blink -= dt;
        if (state.blink <= 0) { state.blinkOn = 0.12; state.blink = 1.6 + Math.random(); }
        state.blinkOn = Math.max(0, state.blinkOn - dt);
        // Скорость чуть дышит в такт шагу, поэтому бег не едет ровной лентой.
        state.cruise = Math.min(164, state.cruise + 22 * dt);
        var stride = 1 + Math.sin(t * 9) * 0.04;
        state.x += state.cruise * stride * dt;
        var hop = tap.jump || tap.up;
        if (hop && !state.air) {
          state.vy = -270;
          state.air = true;
          state.jumps = 1;
        } else if (hop && state.air && state.jumps < 2) {
          state.vy = -230;
          state.jumps = 2;
        }
        var prevY = state.y;
        var wasAir = state.air;
        state.vy += 560 * dt;
        state.y += state.vy * dt;
        var on = false;
        state.roofs.forEach(function (roof) {
          if (state.x > roof.x - 16 && state.x < roof.x + roof.w && prevY <= roof.y && state.y >= roof.y && state.vy >= 0) {
            state.y = roof.y;
            state.vy = 0;
            state.air = false;
            state.jumps = 0;
            on = true;
          }
        });
        if (!on) state.air = true;
        if (on && wasAir) state.landV = 10;
        state.landV += (-state.landBounce * 46 - state.landV * 11) * dt;
        state.landBounce += state.landV * dt;
        state.camX += ((state.x - 54) - state.camX) * Math.min(1, dt * 9);
        state.camY = state.landBounce + (state.air ? 0 : Math.sin(t * 9) * 1.5);
        state.snow.forEach(function (bit) {
          bit.y += (28 + bit.s * 10) * dt;
          bit.x += 12 * dt;
          if (bit.y > 390) { bit.y = 36; bit.x = Math.random() * 400; }
        });
        if (state.y > 370) lose();
        if (state.x >= state.finish) win();
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        var sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#070b18');
        sky.addColorStop(0.55, '#14203a');
        sky.addColorStop(1, '#1a2744');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#f4e7b0';
        g.beginPath();
        g.arc(w - 58, 78, 26, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#070b18';
        g.beginPath();
        g.arc(w - 48, 72, 20, 0, Math.PI * 2);
        g.fill();
        state.stars.forEach(function (star) {
          g.fillStyle = '#fff8e8';
          g.fillRect(star.x, star.y, star.s, star.s);
        });
        var camx = state.camX;
        g.save();
        g.translate(0, Math.round(state.camY || 0));
        state.roofs.forEach(function (roof) {
          var x = roof.x - camx;
          var body = g.createLinearGradient(x, roof.y, x, h);
          body.addColorStop(0, '#3a3358');
          body.addColorStop(1, '#1a1630');
          g.fillStyle = body;
          g.fillRect(x, roof.y, roof.w, h - roof.y);
          g.fillStyle = '#6d6494';
          g.fillRect(x, roof.y, roof.w, 8);
          g.fillStyle = '#241e3c';
          g.fillRect(x + roof.w - 10, roof.y + 8, 10, h - roof.y);
          for (var row = 0; row < roof.floors + 2; row++) {
            for (var col = 0; col < 3; col++) {
              var lit = ((roof.x / 150) + row + col) % 4 !== 0;
              g.fillStyle = lit ? '#ffd45a' : '#3a3458';
              g.fillRect(x + 12 + col * 28, roof.y + 18 + row * 26, 16, 16);
              if (lit) {
                g.fillStyle = 'rgba(255, 212, 90, .28)';
                g.fillRect(x + 10 + col * 28, roof.y + 16 + row * 26, 20, 20);
              }
            }
          }
        });
        g.fillStyle = '#ffe7a3';
        g.fillRect(state.finish - camx, 150, 6, 90);
        state.snow.forEach(function (bit) {
          g.fillStyle = 'rgba(255,255,255,.85)';
          g.fillRect(bit.x, bit.y, bit.s, bit.s);
        });
        // На бегу Котость чуть подпрыгивает, в воздухе наклоняется по дуге прыжка.
        var bob = state.air ? 0 : Math.abs(Math.sin(t * 9)) * 3;
        var lean = state.air ? Math.max(-0.18, Math.min(0.22, state.vy / 900)) : Math.sin(t * 9) * 0.04;
        g.save();
        g.translate(54, state.y - bob);
        g.rotate(lean);
        if (state.blinkOn > 0 && blinkImg.naturalWidth) g.drawImage(blinkImg, -28, -56, 56, 56);
        else drawKot(g, -28, -56, 56, false);
        g.restore();
        g.restore();
        hud(g, w, api.title, Math.ceil(api.limit - t) + ' с');
      };
    } else if (kind === 22) {
      api.title = 'Рыбалка на льду';
      api.keys = ['jump'];
      api.hint = 'Прыжок подсечь, затем жми в зелёную зону';
      api.limit = 45;
      state.fish = 0;
      state.mode = 'wait';
      state.wait = 1.2;
      state.prog = 0;
      state.cursor = 0;
      state.cursorDir = 1;
      state.shake = 0;
      state.splash = 0;
      api.update = function (dt, tap) {
        t += dt;
        state.shake = Math.max(0, (state.shake || 0) - 18 * dt);
        state.splash = Math.max(0, (state.splash || 0) - dt);
        if (state.mode === 'wait') {
          state.wait -= dt;
          if (state.wait <= 0) state.mode = 'bite';
        } else if (state.mode === 'bite') {
          state.wait -= dt;
          if (tap.jump) {
            state.mode = 'fight';
            state.prog = 0;
            state.cursor = 0;
            state.cursorDir = 1;
          } else if (state.wait < -1.2) { state.mode = 'wait'; state.wait = 1; }
        } else {
          stepPendulum(dt);
          if (tap.jump) {
            var dist = Math.abs(state.cursor - 0.5);
            if (dist <= 0.02) {
              state.prog += 34;
              state.splash = 0.28;
              miniBeep(880, 0.08);
            } else if (dist <= 0.05) {
              state.prog += 20;
              miniBeep(660, 0.08);
            } else if (dist <= 0.10) {
              state.prog += 9;
              miniBeep(440, 0.06);
            } else {
              state.prog -= 18;
              state.shake = 6;
              miniBeep(120, 0.12);
            }
            if (state.prog < 0) state.prog = 0;
          }
          if (state.prog >= 100) {
            state.fish += 1;
            state.mode = 'wait';
            state.wait = 1;
            miniBeep(480, 0.08);
          }
        }
        if (state.fish >= 3) win();
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        var bobX = state.shake ? (Math.random() * 2 - 1) * state.shake : 0;
        g.fillStyle = '#d7ecf8';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#1a3a6a';
        g.beginPath();
        g.arc(w / 2, 228, 36, 0, Math.PI * 2);
        g.fill();
        drawKot(g, w / 2 - 70, 108, 76, false);
        if (state.mode === 'bite' || state.mode === 'fight') {
          g.fillStyle = '#d6453a';
          g.fillRect(w / 2 - 5 + bobX, 214, 10, 20);
        }
        if (state.splash > 0) {
          g.fillStyle = 'rgba(255,255,255,.85)';
          g.fillRect(w / 2 - 18, 214, 6, 6);
          g.fillRect(w / 2 + 12, 208, 5, 5);
          g.fillRect(w / 2 - 4, 200, 4, 4);
        }
        if (state.mode === 'fight') drawPendulum(g, w);
        g.fillStyle = '#1a100c';
        g.fillRect(48, 354, 280, 10);
        g.fillStyle = '#f0c14a';
        g.fillRect(48, 354, Math.max(0, 280 * state.prog / 100), 10);
        if (state.mode === 'bite') {
          g.fillStyle = '#d6453a';
          g.font = '20px sans-serif';
          g.fillText('КЛЮЁТ! ЖМИ ПРЫЖОК', 78, 108);
        }
        var modeName = state.mode === 'wait' ? 'жди' : (state.mode === 'bite' ? 'клюёт' : 'тяни');
        hud(g, w, api.title, state.fish + '/3  ' + modeName);
      };
    } else if (kind === 25) {
      api.title = 'Запри кота';
      api.keys = ['left', 'right', 'up', 'down', 'jump'];
      api.hint = 'Стрелки двигают курсор, прыжок ставит стенку';
      api.limit = 90;
      var radius = 5;
      var size = 16;
      state.block = {};
      state.cat = { q: 0, r: 0 };
      state.cursor = { q: 1, r: 0 };
      state.cells = [];
      for (var q = -radius; q <= radius; q++) {
        for (var r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) state.cells.push({ q: q, r: r });
      }
      function hexDist(cell) {
        return Math.max(Math.abs(cell.q), Math.abs(cell.r), Math.abs(cell.q + cell.r));
      }
      function placeBlock(needOuter) {
        var pool = state.cells.filter(function (cell) {
          var key = cell.q + ',' + cell.r;
          if (state.block[key] || hexDist(cell) < 2) return false;
          if (needOuter && hexDist(cell) < radius - 1) return false;
          return true;
        });
        if (!pool.length) return false;
        var best = pool[Math.floor(Math.random() * pool.length)];
        var bestScore = -1;
        pool.forEach(function (cell) {
          var nearest = hexDist(cell);
          Object.keys(state.block).forEach(function (id) {
            var parts = id.split(',');
            var dq = cell.q - Number(parts[0]);
            var dr = cell.r - Number(parts[1]);
            var dist = Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
            if (dist < nearest) nearest = dist;
          });
          if (nearest > bestScore) {
            bestScore = nearest;
            best = cell;
          }
        });
        state.block[best.q + ',' + best.r] = 1;
        return true;
      }
      var placed = 0;
      while (placed < 3 && placeBlock(true)) placed += 1;
      while (placed < 6 && placeBlock(false)) placed += 1;
      function edge(cell) {
        return Math.max(Math.abs(cell.q), Math.abs(cell.r), Math.abs(cell.q + cell.r)) === radius;
      }
      function neighbors(cell) {
        return [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(function (step) {
          return { q: cell.q + step[0], r: cell.r + step[1] };
        }).filter(function (next) {
          return Math.max(Math.abs(next.q), Math.abs(next.r), Math.abs(next.q + next.r)) <= radius && !state.block[next.q + ',' + next.r];
        });
      }
      function catStep() {
        if (edge(state.cat)) { lose(); return; }
        var queue = [{ q: state.cat.q, r: state.cat.r, first: null }];
        var seen = {};
        seen[state.cat.q + ',' + state.cat.r] = 1;
        var goal = null;
        while (queue.length) {
          var cur = queue.shift();
          if (edge(cur) && cur.first) { goal = cur.first; break; }
          neighbors(cur).forEach(function (next) {
            var id = next.q + ',' + next.r;
            if (seen[id]) return;
            seen[id] = 1;
            queue.push({ q: next.q, r: next.r, first: cur.first || next });
          });
        }
        if (!goal) {
          var opts = neighbors(state.cat);
          if (!opts.length) win();
          else state.cat = opts[Math.floor(Math.random() * opts.length)];
          return;
        }
        state.cat = goal;
        if (edge(state.cat)) lose();
      }
      api.click = function (x, y, w, h) {
        var best = null;
        var bestDist = 20;
        state.cells.forEach(function (cell) {
          var px = w / 2 + size * (Math.sqrt(3) * cell.q + Math.sqrt(3) / 2 * cell.r);
          var py = h / 2 + 8 + size * 1.5 * cell.r;
          var dist = Math.sqrt((px - x) * (px - x) + (py - y) * (py - y));
          if (dist < bestDist) { bestDist = dist; best = cell; }
        });
        if (!best) return;
        var id = best.q + ',' + best.r;
        if (state.block[id] || (best.q === state.cat.q && best.r === state.cat.r)) return;
        state.block[id] = 1;
        miniBeep(420, 0.05);
        catStep();
      };
      function placeCursor() {
        var id = state.cursor.q + ',' + state.cursor.r;
        if (state.block[id] || (state.cursor.q === state.cat.q && state.cursor.r === state.cat.r)) return;
        state.block[id] = 1;
        miniBeep(420, 0.05);
        catStep();
      }
      api.update = function (dt, tap) {
        t += dt;
        var step = null;
        if (tap.right) step = [1, 0];
        if (tap.left) step = [-1, 0];
        if (tap.up) step = [0, -1];
        if (tap.down) step = [0, 1];
        if (step) {
          var nq = state.cursor.q + step[0];
          var nr = state.cursor.r + step[1];
          if (Math.max(Math.abs(nq), Math.abs(nr), Math.abs(nq + nr)) <= radius) state.cursor = { q: nq, r: nr };
        }
        if (tap.jump) placeCursor();
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#1a2430';
        g.fillRect(0, 0, w, h);
        state.cells.forEach(function (cell) {
          var px = w / 2 + size * (Math.sqrt(3) * cell.q + Math.sqrt(3) / 2 * cell.r);
          var py = h / 2 + 8 + size * 1.5 * cell.r;
          g.beginPath();
          for (var i = 0; i < 6; i++) {
            var ang = Math.PI / 180 * (60 * i - 30);
            var hx = px + size * Math.cos(ang);
            var hy = py + size * Math.sin(ang);
            if (i) g.lineTo(hx, hy); else g.moveTo(hx, hy);
          }
          g.closePath();
          g.fillStyle = state.block[cell.q + ',' + cell.r] ? '#6a4228' : '#d7ecf8';
          g.fill();
          g.strokeStyle = '#1a3a6a';
          g.stroke();
        });
        var cx = w / 2 + size * (Math.sqrt(3) * state.cat.q + Math.sqrt(3) / 2 * state.cat.r);
        var cy = h / 2 + 8 + size * 1.5 * state.cat.r;
        drawKot(g, cx - 15, cy - 15, 30, false);
        var ux = w / 2 + size * (Math.sqrt(3) * state.cursor.q + Math.sqrt(3) / 2 * state.cursor.r);
        var uy = h / 2 + 8 + size * 1.5 * state.cursor.r;
        g.strokeStyle = '#f0c14a';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(ux, uy, 13, 0, Math.PI * 2);
        g.stroke();
        g.lineWidth = 1;
        hud(g, w, api.title, 'Окружи кота');
      };
    } else if (kind === 26) {
      api.title = 'Танцпол';
      api.keys = ['left', 'down', 'up', 'right'];
      api.hint = 'Влево, вниз, вверх, вправо в момент рамки';
      api.limit = 40;
      state.notes = [];
      state.beat = 0;
      state.prevKick = 0;
      state.hit = 0;
      state.miss = 0;
      state.pose = -1;
      state.poseT = 0;
      state.flash = [0, 0, 0, 0];
      state.walk = 0;
      state.blink = 1.5;
      state.blinkOn = 0;
      api.update = function (dt, tap) {
        t += dt;
        state.beat -= dt;
        state.walk += dt;
        state.blink -= dt;
        if (state.blink <= 0) { state.blinkOn = 0.12; state.blink = 1.7 + Math.random(); }
        state.blinkOn = Math.max(0, state.blinkOn - dt);
        var kick = 0;
        if (mixPlaying()) kick = bassPack().kick;
        var beatHit = kick - state.prevKick > 0.08 && kick > 0.28;
        state.prevKick = kick;
        if ((beatHit && state.beat <= 0.12) || (!mixPlaying() && state.beat <= 0)) {
          state.beat = 0.36;
          state.notes.push({ lane: Math.floor(Math.random() * 4), y: 48 });
        }
        state.poseT = Math.max(0, state.poseT - dt);
        for (var f = 0; f < 4; f++) state.flash[f] = Math.max(0, state.flash[f] - dt);
        state.notes.forEach(function (note) { note.y += 150 * dt; });
        var keys = [tap.left, tap.down, tap.up, tap.right];
        keys.forEach(function (press, lane) {
          if (!press) return;
          var found = null;
          state.notes.forEach(function (note) {
            // Стрелка считается попавшей, когда её низ совпадает с рамкой на линии 274.
            if (!note.dead && note.lane === lane && Math.abs(note.y - 274) < 26) found = note;
          });
          if (found) {
            found.dead = true;
            state.hit += 1;
            state.pose = lane;
            state.poseT = 0.22;
            state.flash[lane] = 0.28;
            miniBeep(480 + lane * 50, 0.06);
          } else state.miss += 1;
        });
        state.notes = state.notes.filter(function (note) {
          if (!note.dead && note.y > 308) { state.miss += 1; return false; }
          return !note.dead;
        });
        if (state.miss >= 12) lose();
        if (t >= api.limit) {
          if (state.hit >= 24) win();
          else lose();
        }
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#120818';
        g.fillRect(0, 0, w, h);
        var marks = ['◀', '▼', '▲', '▶'];
        var colors = ['#ff7aa2', '#7ad7ff', '#ffe7a3', '#7dff9a'];
        for (var i = 0; i < 4; i++) {
          var x = 28 + i * 62;
          g.fillStyle = '#241828';
          g.fillRect(x, 42, 54, 250);
          if (state.flash[i] > 0) {
            var glow = state.flash[i] / 0.28;
            g.fillStyle = colors[i];
            g.globalAlpha = 0.35 + glow * 0.55;
            g.beginPath();
            g.arc(x + 27, 266, 18 + glow * 22, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#fff8e8';
            g.lineWidth = 3;
            g.globalAlpha = glow;
            g.beginPath();
            g.arc(x + 27, 266, 24 + (1 - glow) * 16, 0, Math.PI * 2);
            g.stroke();
            g.lineWidth = 1;
            g.globalAlpha = 1;
          }
          g.strokeStyle = state.flash[i] > 0 ? '#fff' : '#ffe7a3';
          g.strokeRect(x, 248, 54, 36);
          g.fillStyle = colors[i];
          g.font = '22px sans-serif';
          g.fillText(marks[i], x + 16, 274);
        }
        state.notes.forEach(function (note) {
          g.fillStyle = colors[note.lane];
          g.font = '26px sans-serif';
          g.fillText(marks[note.lane], 44 + note.lane * 62, note.y);
        });
        var sway = Math.sin(state.walk * 3.2) * 4;
        var bob = Math.sin(state.walk * 6.4) * 2;
        var squashX = 1 + Math.sin(state.walk * 6.4) * 0.03;
        var squashY = 1 - Math.sin(state.walk * 6.4) * 0.04;
        var shiftX = sway;
        var shiftY = bob;
        if (state.poseT > 0) {
          var punch = state.poseT / 0.2;
          if (state.pose === 0) { squashX = 1 - 0.22 * punch; squashY = 1 + 0.08 * punch; shiftX = -10 * punch; }
          if (state.pose === 1) { squashX = 1 + 0.12 * punch; squashY = 1 - 0.24 * punch; shiftY = 12 * punch; }
          if (state.pose === 2) { squashX = 1 + 0.1 * punch; squashY = 1 - 0.2 * punch; shiftY = -10 * punch; }
          if (state.pose === 3) { squashX = 1 - 0.22 * punch; squashY = 1 + 0.08 * punch; shiftX = 10 * punch; }
        }
        g.save();
        g.translate(318 + shiftX, 318 + shiftY);
        g.scale(squashX, squashY);
        if (state.blinkOn > 0 && blinkImg.naturalWidth) g.drawImage(blinkImg, -40, -52, 80, 80);
        else drawKot(g, -40, -52, 80, state.pose === 0);
        g.restore();
        hud(g, w, api.title, state.hit + ' попал   мимо ' + state.miss);
      };
    } else if (kind === 27) {
      api.title = 'Сложи рыбок';
      api.keys = ['left', 'right', 'up', 'down'];
      api.hint = 'Стрелки сдвигают плитки, одинаковые складываются';
      api.limit = 50;
      state.grid = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      state.fly = [];
      state.anim = 0;
      state.pop = -1;
      state.popT = 0;
      function freeCells() {
        var list = [];
        for (var i = 0; i < 16; i++) if (!state.grid[i]) list.push(i);
        return list;
      }
      function addTile() {
        var free = freeCells();
        if (!free.length) return;
        var at = free[Math.floor(Math.random() * free.length)];
        state.grid[at] = Math.random() < 0.9 ? 2 : 4;
        state.pop = at;
        state.popT = 0.16;
      }
      addTile();
      addTile();
      state.pop = -1;
      function cellAt(dir, n, k) {
        var x = dir === 'left' || dir === 'right' ? k : n;
        var y = dir === 'left' || dir === 'right' ? n : k;
        if (dir === 'right') x = 3 - k;
        if (dir === 'down') y = 3 - k;
        return { x: x, y: y };
      }
      function move(dir) {
        if (state.anim > 0) { state.queued = dir; return; }
        var before = state.grid.join(',');
        var fly = [];
        for (var n = 0; n < 4; n++) {
          var items = [];
          for (var k = 0; k < 4; k++) {
            var src = cellAt(dir, n, k);
            var value = state.grid[src.y * 4 + src.x];
            if (value) items.push({ v: value, x: src.x, y: src.y });
          }
          var placed = 0;
          for (var i = 0; i < items.length; i++) {
            var dest = cellAt(dir, n, placed);
            if (i + 1 < items.length && items[i].v === items[i + 1].v) {
              fly.push({ v: items[i].v, out: items[i].v * 2, x0: items[i].x, y0: items[i].y, x1: dest.x, y1: dest.y, merge: true });
              fly.push({ v: items[i + 1].v, out: items[i].v * 2, x0: items[i + 1].x, y0: items[i + 1].y, x1: dest.x, y1: dest.y, merge: true });
              i += 1;
            } else {
              fly.push({ v: items[i].v, out: items[i].v, x0: items[i].x, y0: items[i].y, x1: dest.x, y1: dest.y, merge: false });
            }
            placed += 1;
          }
        }
        var next = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        fly.forEach(function (bit) { next[bit.y1 * 4 + bit.x1] = bit.out; });
        state.grid = next;
        if (state.grid.join(',') !== before) {
          state.fly = fly;
          state.anim = 0.14;
          state.bump = -1;
          fly.forEach(function (bit) {
            if (bit.merge) state.bump = bit.y1 * 4 + bit.x1;
          });
          miniBeep(420, 0.04);
        }
      }
      api.update = function (dt, tap) {
        t += dt;
        state.popT = Math.max(0, state.popT - dt);
        if (state.anim > 0) {
          state.anim -= dt;
          if (state.anim <= 0) {
            state.fly = [];
            if (state.bump >= 0) state.popT = 0.16;
            addTile();
            if (state.queued) { var dir = state.queued; state.queued = ''; move(dir); }
          }
          return;
        }
        if (tap.left) move('left');
        if (tap.right) move('right');
        if (tap.up) move('up');
        if (tap.down) move('down');
        if (state.grid.some(function (v) { return v >= 128; })) win();
        if (!freeCells().length) {
          var stuck = true;
          for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) {
            var v = state.grid[y * 4 + x];
            if (x < 3 && v === state.grid[y * 4 + x + 1]) stuck = false;
            if (y < 3 && v === state.grid[(y + 1) * 4 + x]) stuck = false;
          }
          if (stuck) lose();
        }
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#1a1420';
        g.fillRect(0, 0, w, h);
        var colors = { 2: '#f0c14a', 4: '#e0a15a', 8: '#e07a62', 16: '#d6453a', 32: '#c45a8a', 64: '#7a6ad4', 128: '#3dcc6e' };
        for (var i = 0; i < 16; i++) {
          g.fillStyle = '#2a2430';
          g.fillRect(52 + (i % 4) * 74, 64 + Math.floor(i / 4) * 74, 66, 66);
        }
        function paintTile(value, x, y, scale) {
          var size = Math.round(66 * scale);
          var px = Math.round(x + (66 - size) / 2);
          var py = Math.round(y + (66 - size) / 2);
          g.fillStyle = colors[value] || '#ffe7a3';
          g.fillRect(px, py, size, size);
          g.fillStyle = '#1a120e';
          g.font = '22px sans-serif';
          g.fillText(String(value), px + 16, py + 40);
        }
        if (state.anim > 0) {
          var u = 1 - state.anim / 0.14;
          state.fly.forEach(function (bit) {
            paintTile(bit.v, 52 + (bit.x0 + (bit.x1 - bit.x0) * u) * 74, 64 + (bit.y0 + (bit.y1 - bit.y0) * u) * 74, 1);
          });
        } else {
          for (var n = 0; n < 16; n++) {
            if (!state.grid[n]) continue;
            var scale = 1;
            if (n === state.pop && state.popT > 0) scale = 0.55 + 0.45 * (1 - state.popT / 0.16);
            if (n === state.bump && state.popT > 0) scale = 1.08;
            paintTile(state.grid[n], 52 + (n % 4) * 74, 64 + Math.floor(n / 4) * 74, scale);
          }
        }
        hud(g, w, api.title, 'собери 128');
      };
    } else if (kind === 28) {
      api.title = 'Найди пару';
      api.keys = ['left', 'right', 'up', 'down', 'jump'];
      api.hint = 'Стрелки двигают рамку, прыжок открывает карточку';
      api.limit = 55;
      var marks = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З'];
      state.cards = marks.concat(marks).sort(function () { return Math.random() - 0.5; }).map(function (mark) {
        return { mark: mark, open: false, done: false };
      });
      state.cursor = 0;
      state.first = -1;
      state.lock = 0;
      state.pairs = 0;
      api.update = function (dt, tap) {
        t += dt;
        state.lock = Math.max(0, state.lock - dt);
        if (state.lock > 0) return;
        if (tap.left) state.cursor = (state.cursor + 15) % 16;
        if (tap.right) state.cursor = (state.cursor + 1) % 16;
        if (tap.up) state.cursor = (state.cursor + 12) % 16;
        if (tap.down) state.cursor = (state.cursor + 4) % 16;
        if (tap.jump) {
          var card = state.cards[state.cursor];
          if (!card.done && !card.open) {
            card.open = true;
            miniBeep(380, 0.04);
            if (state.first < 0) state.first = state.cursor;
            else {
              var a = state.cards[state.first];
              if (a.mark === card.mark) {
                a.done = true;
                card.done = true;
                state.pairs += 1;
                state.first = -1;
                miniBeep(620, 0.08);
                if (state.pairs >= 8) win();
              } else {
                state.lock = 0.55;
                var back = state.first;
                state.first = -1;
                state.hide = back;
              }
            }
          }
        }
        if (state.lock <= 0 && state.hide != null && state.hide >= 0) {
          state.cards[state.hide].open = false;
          state.cards.forEach(function (card) { if (!card.done) card.open = false; });
          state.hide = -1;
        }
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#142018';
        g.fillRect(0, 0, w, h);
        state.cards.forEach(function (card, index) {
          var x = 48 + (index % 4) * 76;
          var y = 58 + Math.floor(index / 4) * 76;
          var face = card.open || card.done;
          var wide = 68;
          g.fillStyle = face ? '#f0c14a' : '#3a2a24';
          g.fillRect(x, y, wide, 68);
          if (face) {
            g.fillStyle = '#1a120e';
            g.font = '28px sans-serif';
            g.fillText(card.mark, x + 22, y + 44);
          } else {
            g.fillStyle = '#6a5344';
            g.fillRect(x + 26, y + 26, 16, 16);
          }
          if (index === state.cursor) {
            g.strokeStyle = '#ffe7a3';
            g.strokeRect(x - 2, y - 2, 72, 72);
          }
        });
        hud(g, w, api.title, state.pairs + '/8');
      };
    } else if (kind === 29) {
      api.title = 'Кото-стрелок';
      api.keys = ['left', 'right', 'jump'];
      api.hint = 'Влево/вправо лети, прыжок стреляет';
      api.limit = 40;
      state.x = 170;
      state.shots = [];
      state.foes = [];
      state.cool = 0;
      state.spawn = 0;
      state.score = 0;
      api.update = function (dt, tap) {
        t += dt;
        if (held.left) state.x -= 180 * dt;
        if (held.right) state.x += 180 * dt;
        state.x = Math.max(8, Math.min(332, state.x));
        state.cool -= dt;
        if (tap.jump && state.cool <= 0) {
          state.shots.push({ x: state.x + 26, y: 292 });
          state.cool = 0.22;
          miniBeep(520, 0.03);
        }
        state.spawn -= dt;
        if (state.spawn <= 0) {
          state.spawn = 0.7;
          state.foes.push({ x: 20 + Math.random() * 320, y: 48 });
        }
        state.shots.forEach(function (shot) { shot.y -= 260 * dt; });
        state.foes.forEach(function (foe) { foe.y += (40 + t) * dt; });
        state.shots.forEach(function (shot) {
          state.foes.forEach(function (foe) {
            if (!foe.dead && !shot.dead && Math.abs(shot.x - foe.x) < 16 && Math.abs(shot.y - foe.y) < 16) {
              foe.dead = true;
              foe.boom = 0.18;
              shot.dead = true;
              state.score += 1;
              miniBeep(240, 0.04);
            }
          });
        });
        state.shots = state.shots.filter(function (shot) { return !shot.dead && shot.y > 36; });
        state.foes.forEach(function (foe) { if (foe.boom) foe.boom -= dt; });
        state.foes = state.foes.filter(function (foe) {
          if (foe.y > 340) { lose(); return false; }
          return !foe.dead || foe.boom > 0;
        });
        if (state.score >= 18) win();
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#0c1020';
        g.fillRect(0, 0, w, h);
        state.foes.forEach(function (foe) {
          if (foe.dead) {
            g.strokeStyle = '#ffe7a3';
            g.strokeRect(foe.x - 14, foe.y - 12, 28, 24);
            return;
          }
          g.fillStyle = '#f0c14a';
          g.fillRect(foe.x - 12, foe.y - 10, 24, 20);
        });
        g.fillStyle = '#ff7aa2';
        state.shots.forEach(function (shot) { g.fillRect(shot.x, shot.y, 5, 12); });
        drawKot(g, state.x, 292, 56, false);
        hud(g, w, api.title, state.score + '/18');
      };
    } else if (kind === 31) {
      api.title = 'Поймай Котость';
      api.keys = ['left', 'right', 'up', 'down', 'jump'];
      api.hint = 'Стрелки двигают рамку, прыжок ловит';
      api.limit = 30;
      state.cursor = 4;
      state.up = -1;
      state.wait = 0.45;
      state.rise = 0;
      state.life = 0;
      state.fx = '';
      state.fxT = 0;
      state.score = 0;
      api.update = function (dt, tap) {
        t += dt;
        state.fxT = Math.max(0, state.fxT - dt);
        if (tap.left) state.cursor = state.cursor % 3 === 0 ? state.cursor + 2 : state.cursor - 1;
        if (tap.right) state.cursor = state.cursor % 3 === 2 ? state.cursor - 2 : state.cursor + 1;
        if (tap.up) state.cursor = (state.cursor + 6) % 9;
        if (tap.down) state.cursor = (state.cursor + 3) % 9;
        if (state.up >= 0) {
          state.rise = Math.min(1, state.rise + dt * 6);
          state.life -= dt;
          if (state.life <= 0) {
            state.fx = 'miss';
            state.fxAt = state.up;
            state.fxT = 0.4;
            state.up = -1;
            state.wait = 0.28;
          }
        } else {
          state.wait -= dt;
          if (state.wait <= 0) {
            state.up = Math.floor(Math.random() * 9);
            state.rise = 0;
            state.life = Math.max(0.55, 1.05 - t * 0.012);
          }
        }
        if (tap.jump) {
          if (state.cursor === state.up && state.rise > 0.45) {
            state.score += 1;
            state.fx = 'catch';
            state.fxAt = state.up;
            state.fxT = 0.38;
            state.up = -1;
            state.wait = 0.22;
            miniBeep(640, 0.06);
          } else {
            state.fx = 'late';
            state.fxAt = state.cursor;
            state.fxT = 0.28;
          }
        }
        if (state.score >= 14) win();
        if (t >= api.limit) lose();
      };
      api.draw = function (g, w, h) {
        g.fillStyle = '#1a2818';
        g.fillRect(0, 0, w, h);
        for (var i = 0; i < 9; i++) {
          var x = 28 + (i % 3) * 114;
          var y = 52 + Math.floor(i / 3) * 108;
          var shrink = state.fxT > 0 && state.fxAt === i && state.fx !== 'catch' ? 0.86 : 1;
          var size = Math.round(100 * shrink);
          var ox = x + Math.round((100 - size) / 2);
          var oy = y + Math.round((100 - size) / 2);
          g.fillStyle = '#3a2a18';
          g.fillRect(ox, oy, size, size);
          if (state.up === i) {
            var hop = Math.round((1 - state.rise) * 28);
            drawKot(g, x + 14, y + 12 + hop, 72, false);
          }
          if (state.fxT > 0 && state.fxAt === i && state.fx === 'catch') {
            var jump = Math.round((1 - state.fxT / 0.38) * 26);
            drawKot(g, x + 14, y + 6 - jump, 72, false);
          }
          if (state.cursor === i) {
            g.strokeStyle = '#ffe7a3';
            g.strokeRect(x - 3, y - 3, 106, 106);
          }
        }
        if (state.fxT > 0 && state.fx !== 'catch') {
          g.fillStyle = '#ffe7a3';
          g.font = '20px sans-serif';
          g.fillText(state.fx === 'miss' ? 'Не успел' : 'Мимо', 150, 58);
        }
        hud(g, w, api.title, state.score + '/14');
      };
    }
    api.time = function () { return t; };
    return api;
  }
  function paintMiniKeys(keys) {
    var map = { left: leftBtn, right: rightBtn, up: upBtn, down: downBtn, jump: jumpBtn };
    Object.keys(map).forEach(function (name) {
      map[name].classList.toggle('off', !!(keys && keys.indexOf(name) < 0));
    });
  }
  function closeMini() {
    if (miniOn) prof.log('Выход из мини-игры');
    miniOn = false;
    miniEnd = 0;
    miniFx = null;
    miniSoundDone = true;
    miniResultAge = 0;
    if (miniOutcomeAudio) {
      try { miniOutcomeAudio.pause(); } catch (error) {}
      miniOutcomeAudio = null;
    }
    root.classList.remove('mini-play');
    stopGame.textContent = site.stopGameLabel || 'Стоп';
    paintMiniKeys(null);
    if (miniLayer) miniLayer.classList.remove('show');
    liveMiniKind = -1;
    liveMiniCanvas = null;
    view.__layoutCanvas = [];
    mergeLayoutTargets();
    keyHeld.left = keyHeld.right = keyHeld.up = keyHeld.down = keyHeld.jump = false;
    pointerHeld.left = pointerHeld.right = pointerHeld.up = pointerHeld.down = pointerHeld.jump = false;
    miniPrev.left = miniPrev.right = miniPrev.up = miniPrev.down = miniPrev.jump = false;
    refreshHeld();
    fitMachine();
  }
  function openMini(kind) {
    var miniNames = {
      0: '1. Пять ночей с Котостью',
      5: '2. Снежный забег',
      6: '3. Кото-Flappy',
      8: '4. Арканоид с клубком',
      9: '5. Змейка за рыбкой',
      10: '6. Тетрис из коробок',
      13: '7. Пинг-понг с призраком',
      15: '8. Повтори мелодию',
      18: '9. Перетягивание каната',
      19: '10. Дровосек',
      20: '11. Кото-Pac-Man',
      21: '12. Паркур по крышам',
      22: '13. Рыбалка на льду',
      25: '14. Запри кота',
      26: '15. Танцпол',
      27: '16. Сложи рыбок',
      28: '17. Найди пару',
      29: '18. Кото-стрелок',
      31: '19. Поймай Котость'
    };
    prof.log('Золотая платформа: ' + (miniNames[kind] || ('игра ' + kind)));
    if (!miniLayer) {
      miniLayer = root.ownerDocument.createElement('div');
      miniLayer.className = 'mini-layer';
      var canvas = root.ownerDocument.createElement('canvas');
      miniLayer.appendChild(canvas);
      screen.appendChild(miniLayer);
      canvas.addEventListener('pointerdown', function (event) {
        if (layoutEditMode) return;
        if (!miniGame || !miniGame.click) return;
        var box = canvas.getBoundingClientRect();
        var x = (event.clientX - box.left) * (canvas.width / box.width);
        var y = (event.clientY - box.top) * (canvas.height / box.height);
        miniGame.click(x, y, canvas.width, canvas.height);
      });
    }
    var canvas = miniLayer.querySelector('canvas');
    canvas.width = miniLayer.clientWidth || Math.max(1, (screen.clientWidth || 396) - 20);
    canvas.height = miniLayer.clientHeight || Math.max(1, (screen.clientHeight || 400) - 20);
    var boot = canvas.getContext('2d', { alpha: false });
    boot.imageSmoothingEnabled = false;
    liveMiniKind = kind;
    liveMiniCanvas = canvas;
    miniGame = makeMini(kind);
    miniOn = true;
    miniEnd = 0;
    miniWon = false;
    miniFx = null;
    miniClock = 0;
    miniPrev.left = miniPrev.right = miniPrev.up = miniPrev.down = miniPrev.jump = false;
    keyHeld.left = keyHeld.right = keyHeld.up = keyHeld.down = keyHeld.jump = false;
    pointerHeld.left = pointerHeld.right = pointerHeld.up = pointerHeld.down = pointerHeld.jump = false;
    refreshHeld();
    root.classList.add('mini-play');
    miniLayer.classList.add('show');
    stopGame.textContent = 'Выйти';
    paintMiniKeys(miniGame.keys || []);
    fitMachine();
    miniBeep(360, 0.08);
  }
  function testMiniLaunch(kind) {
    if (!site.preview) return;
    if (kind === 'climb' || kind === '' || kind == null) {
      if (miniOn) closeMini();
      if (root.dataset.phase !== 'climb') setPhase('climb');
      return;
    }
    var n = Number(kind);
    if (!isFinite(n)) return;
    if (root.dataset.phase !== 'climb') setPhase('climb');
    openMini(n);
  }
  function stepMini(now) {
    var canvas = miniLayer.querySelector('canvas');
    if (!miniLayer.paint) {
      miniLayer.paint = canvas.getContext('2d', { alpha: false });
      miniLayer.paint.imageSmoothingEnabled = false;
    }
    var g = miniLayer.paint;
    var dt = miniClock ? Math.min(0.05, (now - miniClock) / 1000) : 0.016;
    miniClock = now;
    if (miniEnd || miniResultAge) {
      miniEnd -= dt;
      miniResultAge += dt;
      var elapsed = miniResultAge;
      g.fillStyle = '#070b12';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.imageSmoothingEnabled = false;
      if (miniWon) {
        miniHearts.forEach(function (heart) {
          var size = 44;
          if (heart.isNew) {
            var p = Math.max(0, Math.min(1, elapsed / 0.4));
            var scale = 0.15 + 0.85 * easeOutBack(p);
            g.globalAlpha = p;
            drawHeartAt(g, heart.pic, heart.x, heart.y, size * scale);
            g.globalAlpha = 1;
            if (p >= 1) heart.isNew = false;
          } else {
            var pulse = 1 + Math.sin(elapsed * 6) * 0.04;
            drawHeartAt(g, heart.pic, heart.x, heart.y, size * pulse);
          }
        });
      } else {
        miniHearts.forEach(function (heart) {
          drawHeartAt(g, heart.pic, heart.x, heart.y, 44);
        });
        if (miniFx && miniFx.broken) {
          var broken = miniFx.broken;
          var size = broken.size || 56;
          var cx = broken.x;
          var cy = broken.y;
          if (elapsed < 0.45) {
            var shakeX = Math.sin(elapsed * 95) * 5;
            g.save();
            g.translate(cx + shakeX, cy);
            drawHeartAt(g, broken.pic, 0, 0, size);
            g.strokeStyle = '#3a1014';
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(-2, -size * 0.34);
            g.lineTo(4, -size * 0.16);
            g.lineTo(-5, -size * 0.02);
            g.lineTo(3, size * 0.14);
            g.lineTo(-3, size * 0.32);
            g.stroke();
            g.restore();
          } else {
            var split = elapsed - 0.45;
            var fade = Math.max(0, 1 - split / 1.2);
            var fall = 70 * split * split;
            g.save();
            g.globalAlpha = fade;
            g.translate(cx - 10 - split * 46, cy + fall);
            g.rotate(-18 * Math.PI / 180 * Math.min(1, split / 0.7));
            g.beginPath();
            g.rect(-size / 2, -size / 2, size / 2, size);
            g.clip();
            drawHeartAt(g, broken.pic, 0, 0, size);
            g.restore();
            g.save();
            g.globalAlpha = fade;
            g.translate(cx + 10 + split * 46, cy + fall);
            g.rotate(18 * Math.PI / 180 * Math.min(1, split / 0.7));
            g.beginPath();
            g.rect(0, -size / 2, size / 2, size);
            g.clip();
            drawHeartAt(g, broken.pic, 0, 0, size);
            g.restore();
            (miniFx.shards || []).forEach(function (shard) {
              g.save();
              g.globalAlpha = fade;
              g.translate(cx + shard.x + shard.vx * split, cy + shard.y + shard.vy * split + 90 * split * split);
              g.rotate(shard.rot + shard.spin * split);
              g.fillStyle = shard.color || '#ff1e42';
              g.fillRect(-shard.size / 2, -shard.size / 2, shard.size, shard.size);
              g.restore();
            });
          }
        }
      }
      if ((miniEnd <= 0 && miniSoundDone) || miniResultAge > 12) {
        miniHearts.forEach(function (heart) { heart.isNew = false; });
        closeMini();
      }
      return;
    }
    view.__layoutCanvas = [];
    liveMiniCanvas = canvas;
    var tap = layoutEditMode ? { left: false, right: false, up: false, down: false, jump: false } : tapsNow();
    var keys = miniGame.keys || [];
    // Если в игре прыжок есть, а вверх занят другим делом, кнопка вверх тоже прыгает.
    if (keys.indexOf('jump') >= 0 && keys.indexOf('up') < 0) {
      if (tap.up) tap.jump = true;
      if (held.up) held.jump = true;
    }
    ['left', 'right', 'up', 'down', 'jump'].forEach(function (name) {
      if (keys.indexOf(name) < 0) {
        tap[name] = false;
        held[name] = false;
      }
    });
    if (!layoutEditMode) miniGame.update(dt, tap);
    g.clearRect(0, 0, canvas.width, canvas.height);
    miniGame.draw(g, canvas.width, canvas.height);
    g.fillStyle = '#f0d7b0';
    g.font = '11px sans-serif';
    g.fillText(miniGame.hint, 8, canvas.height - 8);
    if (miniGame.over) {
      miniWon = miniGame.over > 0;
      miniEnd = 1.65;
      miniResultAge = 0;
      miniSoundDone = true;
      if (miniWon) prof.log('+1 сердечко ♥');
      else prof.log('💔 поломка сердечка');
      if (miniWon) {
        var slot = nextHoneycombSlot(canvas, miniHearts);
        var sprite = pickHeartPic();
        miniHearts.push({ key: slot.key, x: slot.x, y: slot.y, pic: sprite, isNew: true });
        miniFx = { kind: 'win' };
      } else {
        miniFx = makeLoseFx(canvas);
      }
      playMiniOutcome(miniWon);
    }
  }


  function buildTower() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    miniHearts = [];
    world.querySelectorAll('.plat').forEach(function (node) { node.remove(); });
    if (!world.contains(actor)) world.appendChild(actor);
    var width = climb.clientWidth || 340;
    var gap = 142;
    var plats = [];
    var lastSide = 0;
    var streak = 0;
    var wide = Math.round(width * 0.38);
    if (wide > 150) wide = 150;
    if (wide < 112) wide = 112;
    var donors = topRows.length ? topRows : [{ nick: 'Гость', sum: 0 }];
    var allKinds = [0, 5, 6, 8, 9, 10, 13, 15, 18, 19, 20, 21, 22, 25, 26, 27, 28, 29, 31];
    var disabled = Array.isArray(site.disabledMinis) ? site.disabledMinis : [];
    var activeKinds = allKinds.filter(function (k) { return disabled.indexOf(k) < 0; });
    if (!activeKinds.length) activeKinds = allKinds.slice();
    var miniBag = [];
    var lastDrawnKind = -1;
    function drawNextMiniKind() {
      if (!miniBag.length) {
        miniBag = activeKinds.slice();
        for (var s = miniBag.length - 1; s > 0; s--) {
          var j = Math.floor(Math.random() * (s + 1));
          var tmp = miniBag[s];
          miniBag[s] = miniBag[j];
          miniBag[j] = tmp;
        }
        if (miniBag.length > 1 && miniBag[miniBag.length - 1] === lastDrawnKind) {
          var swap = miniBag[0];
          miniBag[0] = miniBag[miniBag.length - 1];
          miniBag[miniBag.length - 1] = swap;
        }
      }
      var picked = miniBag.pop();
      lastDrawnKind = picked;
      return picked;
    }
    function treatGap() {
      if (Math.random() < 0.9) return 5 + Math.floor(Math.random() * 6);
      return 11 + Math.floor(Math.random() * 10);
    }
    // Первая особая полка чаще ближе, иногда дальше. Следующая считается уже от неё.
    var nextTreat = treatGap();
    function addPlat(index) {
      var side = 0;
      if (index > 0) {
        side = Math.random() < 0.5 ? 0 : 1;
        if (side === lastSide) {
          streak += 1;
          if (streak >= 3) { side = 1 - side; streak = 0; }
        } else streak = 0;
      }
      lastSide = side;
      var donor = donors[index % donors.length];
      var number = index + 1;
      var treat = number === nextTreat;
      if (treat) nextTreat = number + treatGap();
      var plat = {
        x: side === 0 ? 16 : Math.max(16, width - wide - 16),
        y: 36 + index * gap,
        w: wide,
        nick: donor.nick || '',
        sink: 0,
        sinkV: 0,
        treat: treat,
        used: false,
        event: treat ? drawNextMiniKind() : -1,
        node: null
      };
      mountPlatNode(plat);
      plats.push(plat);
    }
    function mountPlatNode(plat) {
      var node = root.ownerDocument.createElement('div');
      node.className = plat.treat ? 'plat treat' : 'plat';
      if (plat.nick) {
        var tag = root.ownerDocument.createElement('b');
        tag.textContent = plat.nick;
        node.appendChild(tag);
      }
      if (plat.treat) node.appendChild(root.ownerDocument.createElement('i'));
      world.insertBefore(node, actor);
      plat.node = node;
      plat._lastL = '';
      plat._lastW = '';
      plat._lastB = '';
    }
    for (var i = 0; i < 8; i++) addPlat(i);
    var px = plats[0].x + 12;
    var py = plats[0].y + 20;
    var vx = 0;
    var vy = 0;
    var cam = 0;
    var camX = 0;
    var landShake = 0;
    var grounded = true;
    var jumping = false;
    var holdLift = 0;
    var face = 1;
    var lean = 0;
    var stretch = 0;
    var stretchV = 0;
    var burst = 0;
    var burstSide = 0;
    var score = 0;
    var best = 0;
    var groundPlat = plats[0];
    var lastSafe = plats[0];
    var lastStepAt = 0;
    var stepAcc = 0;
    var FIXED_MS = 1000 / 60;
    var lastActorL = '';
    var lastActorB = '';
    var lastActorT = '';
    var lastActorSrc = '';
    var lastWorldT = '';
    var lastTally = '';
    tally.textContent = '0';
    function runTreat(plat) {
      openMini(plat.event);
    }
    screen.classList.remove('miss');
    function ensurePlats() {
      var need = cam + (climb.clientHeight || 400) + 280;
      while (plats[plats.length - 1].y < need) addPlat(plats.length);
      for (var n = 0; n < plats.length; n++) {
        if (plats[n].y < cam - 360) {
          if (plats[n].node) {
            plats[n].node.remove();
            plats[n].node = null;
          }
        } else if (!plats[n].node) {
          mountPlatNode(plats[n]);
        }
      }
    }
    function paint() {
      ensurePlats();
      for (var n = 0; n < plats.length; n++) {
        if (!plats[n].node) continue;
        var platL = plats[n].x + 'px';
        var platW = plats[n].w + 'px';
        var platB = (plats[n].y - cam - plats[n].sink) + 'px';
        if (plats[n]._lastL !== platL) {
          plats[n]._lastL = platL;
          plats[n].node.style.left = platL;
        }
        if (plats[n]._lastW !== platW) {
          plats[n]._lastW = platW;
          plats[n].node.style.width = platW;
        }
        if (plats[n]._lastB !== platB) {
          plats[n]._lastB = platB;
          plats[n].node.style.bottom = platB;
        }
      }
      var aim = Math.max(-1, Math.min(1, vx / 3.15)) * 12;
      lean += (aim - lean) * (burst > 0 ? 0.34 : 0.1);
      if (vx > 0.55) face = 1;
      else if (vx < -0.55) face = -1;
      var stand = grounded && groundPlat ? groundPlat.sink : 0;
      var actorL = Math.round(px) + 'px';
      var actorB = Math.round(py - cam - stand) + 'px';
      if (lastActorL !== actorL) {
        lastActorL = actorL;
        actor.style.left = actorL;
      }
      if (lastActorB !== actorB) {
        lastActorB = actorB;
        actor.style.bottom = actorB;
      }
      var sx = (-face) * (1 - stretch * 0.65);
      var sy = 1 + stretch;
      var actorT = 'scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ') rotate(' + (lean * (-face)).toFixed(2) + 'deg)';
      if (lastActorT !== actorT) {
        lastActorT = actorT;
        actor.style.transform = actorT;
      }
      var actorSrc = grounded ? (actor.dataset.stand || '') : (actor.dataset.jump || actor.dataset.stand || '');
      if (lastActorSrc !== actorSrc) {
        lastActorSrc = actorSrc;
        actorImg.src = actorSrc;
      }
      camX += (-vx * 3.5 - camX) * 0.1;
      var shakeX = 0;
      var shakeY = 0;
      if (landShake > 0) {
        shakeY = 3;
        landShake -= 1;
      }
      var worldT = 'translate(' + Math.round(camX + shakeX) + 'px,' + Math.round(shakeY) + 'px)';
      if (lastWorldT !== worldT) {
        lastWorldT = worldT;
        world.style.transform = worldT;
      }
      var tallyText = String(score);
      if (lastTally !== tallyText) {
        lastTally = tallyText;
        tally.textContent = tallyText;
      }
      // Снимок берёт уже посчитанные полки и Котость, без повторной сборки экрана.
      climbView = { px: px, py: py, cam: cam, face: face, score: score, plats: plats };
    }
    function respawn() {
      var homePlat = lastSafe || plats[0];
      px = homePlat.x + 12;
      py = homePlat.y + 20;
      vx = 0;
      vy = 0;
      cam = Math.max(0, homePlat.y - 80);
      grounded = true;
      groundPlat = homePlat;
      jumping = false;
      holdLift = 0;
      screen.classList.add('miss');
      setTimeout(function () { screen.classList.remove('miss'); }, 280);
    }
    function tick(now) {
      if (root.dataset.phase !== 'climb') return;
      if (!now || root.ownerDocument.hidden) {
        lastStepAt = 0;
        stepAcc = 0;
        raf = requestAnimationFrame(tick);
        return;
      }
      if (!lastStepAt) lastStepAt = now;
      var elapsed = Math.min(80, Math.max(0, now - lastStepAt));
      lastStepAt = now;
      stepAcc += elapsed;
      if (miniOn) {
        stepAcc = 0;
        var tMini = prof.mark();
        stepMini(now);
        prof.end('miniStep', tMini);
        raf = requestAnimationFrame(tick);
        return;
      }
      var tClimb = prof.mark();
      var steps = 0;
      while (stepAcc >= FIXED_MS && steps < 4) {
        stepAcc -= FIXED_MS;
        steps += 1;
      var wasAir = !grounded;
      var topSpeed = 3.15;
      var side = 0;
      if (held.left && !held.right) side = -1;
      else if (held.right && !held.left) side = 1;
      if (side && side !== burstSide) {
        burstSide = side;
        burst = 9;
        vx += side * 1.55;
      }
      if (!side) {
        burstSide = 0;
        burst = 0;
        if (vx > 0) vx = Math.max(0, vx - 0.24);
        else if (vx < 0) vx = Math.min(0, vx + 0.24);
      } else if (burst > 6) {
        vx += (side * 0.9 - vx) * 0.5;
        burst -= 1;
      } else if (burst > 0) {
        vx += side * 0.22;
        burst -= 1;
      } else {
        vx += side * (grounded ? 0.15 : 0.08);
      }
      if (vx > topSpeed) vx = topSpeed;
      if (vx < -topSpeed) vx = -topSpeed;
      if ((held.jump || held.up) && grounded && !jumping) {
        vy = 10.2;
        holdLift = 0;
        jumping = true;
        grounded = false;
        groundPlat = null;
        stretch = 0.05;
        stretchV = 0.12;
        gameSound('jump');
      }
      var gravity = 0.34;
      if (jumping && (held.jump || held.up) && vy > 0 && holdLift < 11) {
        gravity = 0.1;
        holdLift += 1;
      } else if (jumping && !held.jump && !held.up && vy > 0) {
        vy *= 0.62;
        jumping = false;
      }
      if (grounded) jumping = false;
      vy -= gravity;
      px += vx;
      var limit = (climb.clientWidth || width) - 96;
      if (px < 0) px = 0;
      if (px > limit) px = limit;
      plats.forEach(function (plat) {
        plat.sinkV += -0.145 * plat.sink - 0.25 * plat.sinkV;
        plat.sink += plat.sinkV;
        if (plat.sink > 7) plat.sink = 7;
        if (Math.abs(plat.sink) < 0.05 && Math.abs(plat.sinkV) < 0.05) {
          plat.sink = 0;
          plat.sinkV = 0;
        }
      });
      var next = py + vy;
      var landed = null;
      var surface = 20;
      if (vy <= 0) {
        plats.forEach(function (plat) {
          if (plat.node && plat.node.hidden) return;
          if (py >= plat.y + surface - 2 && next <= plat.y + surface && px + 80 > plat.x && px + 16 < plat.x + plat.w) {
            if (!landed || plat.y > landed.y) {
              next = plat.y + surface;
              landed = plat;
            }
          }
        });
      }
      var prevVy = vy;
      if (landed) {
        vy = 0;
        grounded = true;
        jumping = false;
        groundPlat = landed;
        lastSafe = landed;
        if (wasAir) landed.sinkV = 4.6;
        if (landed && wasAir) {
          stretch = -0.06;
          stretchV = -0.15;
        }
        if (wasAir && prevVy < -6.5) landShake = 3;
        if (wasAir && landed.treat && !landed.used) {
          landed.used = true;
          runTreat(landed);
        }
        var passed = Math.max(0, Math.round((landed.y - 36) / gap));
        if (passed > best) {
          best = passed;
          score = best;
        }
      } else if (vy <= 0) {
        grounded = false;
        groundPlat = null;
      }
      py = next;
      stretchV += (-stretch * 0.28 - stretchV * 0.32);
      stretch += stretchV;
      if (Math.abs(stretch) < 0.004 && Math.abs(stretchV) < 0.004) { stretch = 0; stretchV = 0; }
      var targetCam = Math.max(cam, py - 155);
      cam += (targetCam - cam) * 0.16;
      if (py < cam + 16) respawn();
        if (miniOn) break;
      }
      paint();
      prof.end('climbTick', tClimb);
      raf = requestAnimationFrame(tick);
    }
    paint();
    raf = requestAnimationFrame(tick);
  }

  function mountYard() {
    yardLoop = 0;
    var x = 80;
    var y = 220;
    var vx = 0.55;
    var vyDir = 0.32;
    var target = null;
    var sweepAt = 0;
    var hop = 0;
    var face = 1;
    var laserTouchHold = false;
    var yardGlyphs = [];
    var yardGlyphFieldW = 0;
    var yardGlyphFieldH = 0;
    var yardGlyphScroll = 0;
    var lastYardKotLeft = '';
    var lastYardKotTop = '';
    var lastYardKotTransform = '';
    var lastBeamStyle = '';
    function cacheYardGlyphs() {
      yardGlyphs = [];
      var nodes = field.querySelectorAll('.ch');
      var fieldRect = field.getBoundingClientRect();
      var sx = field.clientWidth / Math.max(1, fieldRect.width);
      var sy = field.clientHeight / Math.max(1, fieldRect.height);
      for (var gi = 0; gi < nodes.length; gi++) {
        var glyph = nodes[gi];
        var gr = glyph.getBoundingClientRect();
        glyph._gx = (gr.left - fieldRect.left) * sx;
        glyph._gy = (gr.top - fieldRect.top) * sy;
        glyph._gw = gr.width * sx;
        glyph._gh = gr.height * sy;
        yardGlyphs.push(glyph);
      }
      yardGlyphFieldW = field.clientWidth;
      yardGlyphFieldH = field.clientHeight;
      yardGlyphScroll = board.scrollTop || 0;
    }
    function ensureYardGlyphs() {
      var scrollNow = board.scrollTop || 0;
      if (!yardGlyphs.length || field.clientWidth !== yardGlyphFieldW || field.clientHeight !== yardGlyphFieldH || scrollNow !== yardGlyphScroll) {
        cacheYardGlyphs();
        return;
      }
      if (yardGlyphs[0] && yardGlyphs[0]._gw === 0 && field.clientWidth > 0) cacheYardGlyphs();
    }
    function isTouchLike() { return phoneSimOn || layoutModeNow() === 'mobile' || ('ontouchstart' in view); }
    function aimInside(event) {
      if (!laserOn || root.dataset.phase !== 'home' || !root.contains(field)) return;
      var rect = field.getBoundingClientRect();
      var lx = event.clientX - rect.left;
      var ly = event.clientY - rect.top;
      lx = Math.max(16, Math.min(rect.width - 16, lx));
      ly = Math.max(20, Math.min(rect.height - 20, ly));
      target = { x: lx, y: ly };
      dot.hidden = false;
      dot.style.left = lx + 'px';
      dot.style.top = ly + 'px';
    }
    var doc = field.ownerDocument;
    doc.__kotAim = aimInside;
    doc.__kotLaserHold = false;
    doc.__kotIsTouchLike = isTouchLike;
    doc.__kotSetLaserHold = function (on) {
      laserTouchHold = !!on;
      doc.__kotLaserHold = laserTouchHold;
    };
    if (!doc.__kotAimBound) {
      doc.__kotAimBound = true;
      doc.addEventListener('pointerdown', function (event) {
        if (!laserOn || root.dataset.phase !== 'home') return;
        var node = event.target;
        if (!node || !screen.contains(node)) return;
        if (node === laserBtn || (node.closest && node.closest('.laser-key'))) return;
        if (doc.__kotSetLaserHold) doc.__kotSetLaserHold(true);
        if (doc.__kotAim) doc.__kotAim(event);
      });
      doc.addEventListener('pointermove', function (event) {
        var touchLike = doc.__kotIsTouchLike ? doc.__kotIsTouchLike() : false;
        if (laserOn && (!touchLike || doc.__kotLaserHold) && doc.__kotAim) doc.__kotAim(event);
      });
      function releaseLaserHold() {
        if (doc.__kotSetLaserHold) doc.__kotSetLaserHold(false);
      }
      doc.addEventListener('pointerup', releaseLaserHold);
      doc.addEventListener('pointercancel', releaseLaserHold);
    }
    function smash(speed) {
      var power = Math.max(0.28, Math.min(1.4, speed / 2.2));
      ensureYardGlyphs();
      var kotL = x - 36;
      var kotT = y - 36 - Math.max(0, Math.sin(hop)) * 5;
      var kotR = kotL + 72;
      var kotB = kotT + 72;
      for (var gi = 0; gi < yardGlyphs.length; gi++) {
        var glyph = yardGlyphs[gi];
        if (glyph.classList.contains('gone') || glyph.classList.contains('back')) continue;
        if (!(kotL < glyph._gx + glyph._gw && kotR > glyph._gx && kotT < glyph._gy + glyph._gh && kotB > glyph._gy)) continue;
        var slot = glyph.parentNode;
        if (slot && slot.classList.contains('slot') && !slot.style.width) {
          slot.style.width = slot.offsetWidth + 'px';
          slot.style.height = slot.offsetHeight + 'px';
        }
        glyph.classList.add('gone');
        glyph.style.setProperty('--fade', (0.86 + Math.random() * 0.09).toFixed(2));
        var flyX = ((Math.random() * 2 - 1) * (10 + power * 36)).toFixed(1);
        var flyY = ((Math.random() * 2 - 1) * (8 + power * 22)).toFixed(1);
        var flyR = ((Math.random() * 50 - 25) * power).toFixed(1);
        glyph.style.setProperty('--dx', flyX + 'px');
        glyph.style.setProperty('--dy', flyY + 'px');
        glyph.style.setProperty('--rot', flyR + 'deg');
        if (!sweepAt) sweepAt = Date.now() + 820;
      }
    }
    yardTick = function () {
      if (!root.contains(field) || root.dataset.phase !== 'home') return;
      ensureYardGlyphs();
      hop += 0.12;
      var lift = Math.sin(hop);
      var prevX = x;
      var prevY = y;
      if (laserOn && target && (!isTouchLike() || laserTouchHold)) {
        var dx = target.x - x;
        var dy = target.y - y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist > 36) {
          x += (dx / dist) * Math.min(2.6, dist * 0.08);
          y += (dy / dist) * Math.min(2.6, dist * 0.08);
        }
        face = dx < 0 ? -1 : 1;
        if (site.laser) yardImg.src = site.laser;
        var gx = laserBtn.offsetLeft + laserBtn.offsetWidth / 2;
        var gy = laserBtn.offsetTop + laserBtn.offsetHeight - 1;
        var bx = target.x - gx;
        var by = target.y - gy;
        var len = Math.sqrt(bx * bx + by * by) || 1;
        beam.hidden = false;
        var beamStyle = gx.toFixed(1) + '|' + gy.toFixed(1) + '|' + len.toFixed(1) + '|' + (Math.atan2(by, bx) * 180 / Math.PI).toFixed(2);
        if (beamStyle !== lastBeamStyle) {
          lastBeamStyle = beamStyle;
          beam.style.left = gx + 'px';
          beam.style.top = gy + 'px';
          beam.style.width = len + 'px';
          beam.style.transform = 'rotate(' + (Math.atan2(by, bx) * 180 / Math.PI) + 'deg)';
        }
      } else {
        if (site.stand) yardImg.src = site.stand;
        beam.hidden = true;
        dot.hidden = true;
        lastBeamStyle = '';
        x += vx * (0.7 + Math.max(0, lift) * 0.4);
        y += vyDir;
        if (x < 40 || x > field.clientWidth - 40) vx *= -1;
        if (y < 86 || y > field.clientHeight - 36) vyDir *= -1;
        face = vx < 0 ? -1 : 1;
      }
      x = Math.max(28, Math.min((field.clientWidth || 300) - 28, x));
      y = Math.max(70, Math.min((field.clientHeight || 300) - 28, y));
      var moved = Math.sqrt((x - prevX) * (x - prevX) + (y - prevY) * (y - prevY));
      var kotLeft = Math.round(x - 36) + 'px';
      var kotTop = Math.round(y - 36 - Math.max(0, lift) * 5) + 'px';
      var kotTransform = 'scaleX(' + (-face) + ')';
      if (kotLeft !== lastYardKotLeft) {
        lastYardKotLeft = kotLeft;
        yardKot.style.left = kotLeft;
      }
      if (kotTop !== lastYardKotTop) {
        lastYardKotTop = kotTop;
        yardKot.style.top = kotTop;
      }
      if (kotTransform !== lastYardKotTransform) {
        lastYardKotTransform = kotTransform;
        yardKot.style.transform = kotTransform;
      }
      if (moved > 0.2) smash(moved);
      if (sweepAt && Date.now() > sweepAt) {
        yardGlyphs.forEach(function (glyph) {
          if (!glyph.classList.contains('gone')) return;
          glyph.classList.remove('gone');
          glyph.classList.add('back');
          glyph.style.setProperty('--dx', '0px');
          glyph.style.setProperty('--dy', '0px');
          glyph.style.setProperty('--rot', '0deg');
          function done(event) {
            if (event.propertyName !== 'transform') return;
            glyph.removeEventListener('transitionend', done);
            glyph.classList.remove('back');
          }
          glyph.addEventListener('transitionend', done);
        });
        sweepAt = 0;
      }
    };
    cacheYardGlyphs();
    view.requestAnimationFrame(cacheYardGlyphs);
  }

  var picPrev = 0;
  var picDrive = 0;
  var tilt = 0;
  var walk = 0;
  var lastKotTransform = '';
  var lastDonateTransform = '';
  var blinkAt = 0;
  var blinkUntil = 0;
  function musicPump() {
    var kick = 0;
    if (mixPlaying()) {
      var pack = bassPack();
      kick = pack.kick * 0.78 + pack.body * 0.22;
      var rise = kick - picPrev;
      if (rise < 0.015) rise = 0;
      picPrev = kick;
      var amp = rise * (0.78 / (rise + 0.045));
      var shownHit = kick + amp;
      if (shownHit > 1) shownHit = 1;
      tilt += ((shownHit - picDrive) * 8 - tilt) * 0.16;
      if (shownHit > picDrive) picDrive += (shownHit - picDrive) * 0.5;
      else picDrive += (kick - picDrive) * 0.26;
    } else {
      picPrev += (0 - picPrev) * 0.2;
      picDrive += (0 - picDrive) * 0.16;
      tilt += (0 - tilt) * 0.16;
    }
    if (picDrive < 0) picDrive = 0;
    if (picDrive > 1) picDrive = 1;
    if (tilt > 4) tilt = 4;
    if (tilt < -4) tilt = -4;
    return picDrive;
  }
  function homeFrame(now) {
    if (!root.isConnected) return;
    if (mixPlaying()) {
      paintTime();
      sync(mixTime());
    }
    var amount = reduced ? 0 : musicPump();
    walk += 0.018;
    var heroScaleW = (heroWrap.clientWidth || 180) / 180;
    var swayAmp = (drumsMode ? 8 : 22) * heroScaleW;
    var sway = Math.sin(walk) * swayAmp;
    var bob = Math.sin(walk * 2) * 3 * heroScaleW;
    if (!blinkAt) blinkAt = now + 1800;
    var mouthOpen = meowMouthOpen();
    heroKot.classList.remove('show-meow');
    if (mouthOpen) {
      heroKot.classList.remove('show-blink');
      heroKot.classList.add('show-meow');
      paintMeowMouth();
    } else {
      if (now > blinkAt && now > blinkUntil) {
        heroKot.classList.add('show-blink');
        blinkUntil = now + 140;
        blinkAt = now + 2200 + Math.random() * 1800;
      }
      if (blinkUntil && now > blinkUntil) heroKot.classList.remove('show-blink');
    }
    paintDrums(now);
    var kickNudge = reduced ? 0 : drumsDSP.levelKick;
    var wide = 1 + amount * 0.16 + kickNudge * 0.04;
    var tall = 1 - amount * 0.22 - kickNudge * 0.05;
    var meowScale = mouthOpen ? 1.06 : 1;
    var kotTransform = 'translate3d(' + sway.toFixed(1) + 'px,' + bob.toFixed(1) + 'px,0) rotate(' + tilt.toFixed(2) + 'deg) scale(' + (wide * meowScale).toFixed(3) + ',' + (tall * meowScale).toFixed(3) + ')';
    if (kotTransform !== lastKotTransform) {
      lastKotTransform = kotTransform;
      heroKot.style.transform = kotTransform;
    }
    // Кнопка доната дышит тем же ударом, что и Котость.
    var donateTransform = 'scale(' + wide.toFixed(3) + ',' + tall.toFixed(3) + ')';
    if (donateTransform !== lastDonateTransform) {
      lastDonateTransform = donateTransform;
      donate.style.transform = donateTransform;
    }
  }

  var prevKick = 0;
  var drive = 0;
  function armEar() {
    var Ctx = view.AudioContext || view.webkitAudioContext;
    if (!Ctx) return;
    if (!mixCtx) {
      try { mixCtx = new Ctx(); } catch (error) { mixCtx = null; }
    }
    if (!mixCtx) return;
    if (mixCtx.state === 'suspended') {
      var resumed = mixCtx.resume();
      if (resumed && resumed.catch) resumed.catch(function () {});
    }
    function wire(voice) {
      if (!voice || voice.analyser || !voice.el) return;
      try {
        var source = mixCtx.createMediaElementSource(voice.el);
        var analyser = mixCtx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.25;
        analyser.minDecibels = -85;
        analyser.maxDecibels = -18;
        source.connect(analyser);
        ensureMixBus();
        analyser.connect(mixBus || mixCtx.destination);
        voice.analyser = analyser;
        voice.data = new Uint8Array(analyser.frequencyBinCount);
      } catch (error) {}
    }
    wire(lead);
    mates.forEach(wire);
    ensureMixBus();
    wireMeowEar();
  }
  function hzLevel(voice, hz0, hz1) {
    if (!voice || !voice.analyser) return 0;
    voice.analyser.getByteFrequencyData(voice.data);
    var data = voice.data;
    var nyquist = mixCtx.sampleRate / 2;
    var i0 = Math.max(1, Math.floor(hz0 / nyquist * data.length));
    var i1 = Math.min(data.length - 1, Math.ceil(hz1 / nyquist * data.length));
    if (i1 < i0) i1 = i0;
    var sum = 0;
    for (var i = i0; i <= i1; i++) sum += data[i];
    return (sum / (i1 - i0 + 1)) / 255;
  }
  var kickFloor = 0;
  var snareFloor = 0;
  var bassFrameNow = -1;
  var bassFramePack = { kick: 0, body: 0, high: 0 };
  var frameNow = 0;
  function bassPack() {
    if (frameNow && bassFrameNow === frameNow) return bassFramePack;
    var drums = null;
    if (lead.id === 'drums' && lead.on) drums = lead;
    for (var i = 0; i < mates.length; i++) if (mates[i].id === 'drums' && mates[i].on) drums = mates[i];
    if (drums && drums.el && !drums.el.ended) {
      bassFramePack.kick = hzLevel(drums, 35, 160);
      bassFramePack.body = hzLevel(drums, 140, 300);
      bassFramePack.high = hzLevel(drums, 1800, 9000);
    } else if (lead.id === 'song' && lead.on && lead.analyser) {
      var kickBand = hzLevel(lead, 40, 110);
      var snare = hzLevel(lead, 180, 420);
      var crack = hzLevel(lead, 2000, 5200);
      kickFloor += (kickBand - kickFloor) * 0.025;
      snareFloor += (snare - snareFloor) * 0.025;
      var kickHit = Math.max(0, kickBand - kickFloor);
      var snareHit = Math.max(0, snare - snareFloor);
      var kick = Math.min(1, kickHit * 3.4 + snareHit * 1.5 + crack * 0.25);
      bassFramePack.kick = kick;
      bassFramePack.body = kickBand;
      bassFramePack.high = crack;
    } else {
      bassFramePack.kick = 0;
      bassFramePack.body = 0;
      bassFramePack.high = 0;
    }
    bassFrameNow = frameNow;
    return bassFramePack;
  }

  var drumsDSP = {
    prevBins: null,
    currBins: null,
    binCount: 0,
    emaKick: 0,
    emaLow: 0,
    emaSnare: 0,
    emaBody: 0,
    emaNoise: 0,
    emaCymbal: 0,
    coolKick: 0,
    coolSnare: 0,
    coolCymbal: 0,
    levelKick: 0,
    levelSnare: 0,
    levelCymbal: 0,
    holdKick: 0,
    holdSnare: 0,
    holdCymbal: 0,
    prevFluxKick: 0,
    prevFluxSnare: 0,
    prevFluxCymbal: 0,
    prev2FluxCymbal: 0,
    emaTotal: 0,
    emaPeaks: 0,
    lastMainHit: '',
    loudKick: 0,
    loudSnare: 0,
    loudCymbal: 0,
    hitAtKick: 0,
    hitAtSnare: 0,
    hitAtCymbal: 0,
    lastAt: 0,
    bands: null
  };
  var peakStatsOut = { count: 0, burst: 0, promSum: 0 };
  var drumsMasterTap = { analyser: null, data: null };
  function drumsStem() {
    if (lead.id === 'drums') return lead;
    for (var i = 0; i < mates.length; i++) if (mates[i].id === 'drums') return mates[i];
    return null;
  }
  function drumVoice() {
    var stem = drumsStem();
    if (stem) {
      if (!stem.on) return { frozen: true };
      if (stem.analyser && stem.el && !stem.el.ended) return stem;
      return null;
    }
    armEar();
    ensureMixBus();
    if (masterAnalyser && masterFreq) {
      drumsMasterTap.analyser = masterAnalyser;
      drumsMasterTap.data = masterFreq;
      return drumsMasterTap;
    }
    if (lead.analyser) return lead;
    return null;
  }
  function fillDrumSpan(span, n, hz0, hz1) {
    var nyquist = mixCtx.sampleRate / 2;
    var i0 = Math.max(1, Math.floor(hz0 / nyquist * n));
    var i1 = Math.min(n - 1, Math.ceil(hz1 / nyquist * n));
    if (i1 < i0) i1 = i0;
    span.i0 = i0;
    span.i1 = i1;
  }
  function ensureDrumBands(n) {
    var sr = mixCtx.sampleRate;
    var bands = drumsDSP.bands;
    if (!bands || bands.n !== n || bands.sampleRate !== sr) {
      bands = drumsDSP.bands = {
        n: n,
        sampleRate: sr,
        low: { i0: 0, i1: 0 },
        click: { i0: 0, i1: 0 },
        mid: { i0: 0, i1: 0 },
        noise: { i0: 0, i1: 0 },
        cym: { i0: 0, i1: 0 },
        lowMid: { i0: 0, i1: 0 },
        flat: { i0: 0, i1: 0 },
        centroid: { i0: 0, i1: 0 },
        fluxMid: { i0: 0, i1: 0 },
        total: { i0: 0, i1: 0 },
        snare: { i0: 0, i1: 0 },
        snareKey: ''
      };
      fillDrumSpan(bands.low, n, 38, 110);
      fillDrumSpan(bands.click, n, 2400, 4500);
      fillDrumSpan(bands.mid, n, 350, 2600);
      fillDrumSpan(bands.noise, n, 1200, 2600);
      fillDrumSpan(bands.cym, n, 7600, 18500);
      fillDrumSpan(bands.lowMid, n, 250, 600);
      fillDrumSpan(bands.flat, n, 900, 2600);
      fillDrumSpan(bands.centroid, n, 700, 2600);
      fillDrumSpan(bands.fluxMid, n, 350, 2400);
      fillDrumSpan(bands.total, n, 40, 18500);
    }
    var snareLo = Math.max(320, (trackBpm.snareCenter || 440) - 110);
    var snareHi = (trackBpm.snareCenter || 440) + 160;
    var snareKey = snareLo + ':' + snareHi;
    if (bands.snareKey !== snareKey) {
      bands.snareKey = snareKey;
      fillDrumSpan(bands.snare, n, snareLo, snareHi);
    }
  }
  function drumBinRange(n, hz0, hz1) {
    ensureDrumBands(n);
    var bands = drumsDSP.bands;
    if (hz0 === 38 && hz1 === 110) return bands.low;
    if (hz0 === 2400 && hz1 === 4500) return bands.click;
    if (hz0 === 350 && hz1 === 2600) return bands.mid;
    if (hz0 === 1200 && hz1 === 2600) return bands.noise;
    if (hz0 === 7600 && hz1 === 18500) return bands.cym;
    if (hz0 === 250 && hz1 === 600) return bands.lowMid;
    if (hz0 === 900 && hz1 === 2600) return bands.flat;
    if (hz0 === 700 && hz1 === 2600) return bands.centroid;
    if (hz0 === 350 && hz1 === 2400) return bands.fluxMid;
    if (hz0 === 40 && hz1 === 18500) return bands.total;
    return bands.snare;
  }
  function drumFluxBand(curr, prev, n, hz0, hz1) {
    var span = drumBinRange(n, hz0, hz1);
    var sum = 0;
    for (var i = span.i0; i <= span.i1; i++) {
      var rise = curr[i] - prev[i];
      if (rise > 0) sum += rise;
    }
    return sum / (span.i1 - span.i0 + 1);
  }
  function drumHfcFlux(curr, prev, n, hz0, hz1) {
    var span = drumBinRange(n, hz0, hz1);
    var len = Math.max(1, span.i1 - span.i0);
    var sum = 0;
    for (var i = span.i0; i <= span.i1; i++) {
      var rise = curr[i] - prev[i];
      if (rise > 0) {
        var w = 0.65 + 0.7 * ((i - span.i0) / len);
        sum += rise * w;
      }
    }
    return sum / (span.i1 - span.i0 + 1);
  }
  function drumEnergyBand(curr, n, hz0, hz1) {
    var span = drumBinRange(n, hz0, hz1);
    var sum = 0;
    for (var i = span.i0; i <= span.i1; i++) sum += curr[i];
    return sum / (span.i1 - span.i0 + 1);
  }
  function drumFlatness(curr, n, hz0, hz1) {
    var span = drumBinRange(n, hz0, hz1);
    var sum = 0;
    var sumSq = 0;
    var peak = 0;
    var count = 0;
    for (var i = span.i0; i <= span.i1; i++) {
      var mag = curr[i] > 0 ? curr[i] : 0;
      sum += mag;
      sumSq += mag * mag;
      if (mag > peak) peak = mag;
      count += 1;
    }
    if (!count || sum <= 0) return 0;
    var mean = sum / count;
    var rms = Math.sqrt(sumSq / count);
    if (rms <= 0.0000001) return 0;
    var byRms = mean / rms;
    var byPeak = peak > 0.0000001 ? mean / peak : 0;
    return byRms * byRms * 0.72 + byPeak * 0.28;
  }
  function drumCentroid(curr, n, hz0, hz1) {
    var span = drumBinRange(n, hz0, hz1);
    var nyquist = mixCtx.sampleRate / 2;
    var weighted = 0;
    var sum = 0;
    for (var i = span.i0; i <= span.i1; i++) {
      weighted += (i * nyquist / n) * curr[i];
      sum += curr[i];
    }
    return sum > 0 ? weighted / sum : 0;
  }
  function drumCrest(curr, n, hz0, hz1) {
    var span = drumBinRange(n, hz0, hz1);
    var peak = 0;
    var sum = 0;
    var count = 0;
    for (var i = span.i0; i <= span.i1; i++) {
      var v = curr[i];
      if (v > peak) peak = v;
      sum += v;
      count += 1;
    }
    var mean = count ? sum / count : 0;
    return mean > 0.0001 ? peak / mean : 0;
  }
  function drumPeakStats(curr, prev, n, hz0, hz1) {
    var span = drumBinRange(n, hz0, hz1);
    var count = 0;
    var burst = 0;
    var promSum = 0;
    var i0 = Math.max(2, span.i0);
    var i1 = Math.min(n - 2, span.i1);
    for (var i = i0; i <= i1; i++) {
      var v = curr[i];
      if (v > curr[i - 1] && v >= curr[i + 1]) {
        var prom = v - 0.5 * (curr[i - 1] + curr[i + 1]);
        if (prom > 0.025) {
          count += 1;
          var rise = v - prev[i];
          if (rise > 0.032) {
            burst += 1;
            promSum += prom + rise;
          }
        }
      }
    }
    peakStatsOut.count = count;
    peakStatsOut.burst = burst;
    peakStatsOut.promSum = promSum;
    return peakStatsOut;
  }
  function drumEngine(now) {
    if (drumsDSP.lastAt && now - drumsDSP.lastAt < 32) return;
    var dt = drumsDSP.lastAt ? Math.min(0.05, (now - drumsDSP.lastAt) / 1000) : 0.016;
    drumsDSP.lastAt = now;
    drumsDSP.coolKick = Math.max(0, drumsDSP.coolKick - dt);
    drumsDSP.coolSnare = Math.max(0, drumsDSP.coolSnare - dt);
    drumsDSP.coolCymbal = Math.max(0, drumsDSP.coolCymbal - dt);
    drumsDSP.holdKick = Math.max(0, drumsDSP.holdKick - dt);
    drumsDSP.holdSnare = Math.max(0, drumsDSP.holdSnare - dt);
    drumsDSP.holdCymbal = Math.max(0, drumsDSP.holdCymbal - dt);
    var decay = dt / 0.12;
    drumsDSP.levelKick = Math.max(0, drumsDSP.levelKick - decay);
    drumsDSP.levelSnare = Math.max(0, drumsDSP.levelSnare - decay);
    drumsDSP.levelCymbal = Math.max(0, drumsDSP.levelCymbal - decay);
    if (drumsDSP.holdKick <= 0) drumsDSP.loudKick = 0;
    if (drumsDSP.holdSnare <= 0) drumsDSP.loudSnare = 0;
    if (drumsDSP.holdCymbal <= 0) drumsDSP.loudCymbal = 0;
    if (!mixPlaying()) {
      drumsDSP.prevBins = null;
      drumsDSP.levelKick = 0;
      drumsDSP.levelSnare = 0;
      drumsDSP.levelCymbal = 0;
      drumsDSP.holdKick = 0;
      drumsDSP.holdSnare = 0;
      drumsDSP.holdCymbal = 0;
      drumsDSP.prevFluxKick = 0;
      drumsDSP.prevFluxSnare = 0;
      drumsDSP.prevFluxCymbal = 0;
      drumsDSP.prev2FluxCymbal = 0;
      drumsDSP.loudKick = 0;
      drumsDSP.loudSnare = 0;
      drumsDSP.loudCymbal = 0;
      drumsDSP.hitAtKick = 0;
      drumsDSP.hitAtSnare = 0;
      drumsDSP.hitAtCymbal = 0;
      drumsDSP.emaPeaks = 0;
      drumsDSP.lastMainHit = '';
      return;
    }
    var voice = drumVoice();
    if (voice && voice.frozen) {
      drumsDSP.prevBins = null;
      drumsDSP.levelKick = 0;
      drumsDSP.levelSnare = 0;
      drumsDSP.levelCymbal = 0;
      drumsDSP.holdKick = 0;
      drumsDSP.holdSnare = 0;
      drumsDSP.holdCymbal = 0;
      drumsDSP.prev2FluxCymbal = 0;
      drumsDSP.loudKick = 0;
      drumsDSP.loudSnare = 0;
      drumsDSP.loudCymbal = 0;
      drumsDSP.hitAtKick = 0;
      drumsDSP.hitAtSnare = 0;
      drumsDSP.hitAtCymbal = 0;
      drumsDSP.emaPeaks = 0;
      drumsDSP.lastMainHit = '';
      return;
    }
    if (!voice || !voice.analyser || !mixCtx) {
      return;
    }
    var analyser = voice.analyser;
    var n = analyser.frequencyBinCount;
    if (!voice.data || voice.data.length !== n) voice.data = new Uint8Array(n);
    if (!drumsDSP.currBins || drumsDSP.binCount !== n) {
      drumsDSP.currBins = new Float32Array(n);
      drumsDSP.prevBins = null;
      drumsDSP.binCount = n;
    }
    ensureDrumBands(n);
    analyser.getByteFrequencyData(voice.data);
    var i;
    for (i = 0; i < n; i++) drumsDSP.currBins[i] = voice.data[i] / 255;
    if (!drumsDSP.prevBins) {
      drumsDSP.prevBins = new Float32Array(n);
      drumsDSP.prevBins.set(drumsDSP.currBins);
      return;
    }
    var curr = drumsDSP.currBins;
    var prev = drumsDSP.prevBins;
    var fluxLow = drumFluxBand(curr, prev, n, 38, 110);
    var fluxClick = drumFluxBand(curr, prev, n, 2400, 4500);
    var fluxKick = fluxLow + fluxClick * 0.3;
    var snareLo = Math.max(320, (trackBpm.snareCenter || 440) - 110);
    var snareHi = (trackBpm.snareCenter || 440) + 160;
    var midPeaks = drumPeakStats(curr, prev, n, 350, 2600);
    var fluxBody = drumFluxBand(curr, prev, n, snareLo, snareHi);
    var fluxNoise = drumFluxBand(curr, prev, n, 1200, 2600);
    var fluxSnare = fluxBody * 0.52 + fluxNoise * 0.48;
    var fluxCymbal = drumHfcFlux(curr, prev, n, 7600, 18500);
    var energyKick = drumEnergyBand(curr, n, 38, 110) + drumEnergyBand(curr, n, 2400, 4500) * 0.3;
    var energySnare = drumEnergyBand(curr, n, snareLo, snareHi) * 0.55 + drumEnergyBand(curr, n, 1200, 2600) * 0.45;
    var energyCymbal = drumEnergyBand(curr, n, 7600, 18500);
    var sub = drumEnergyBand(curr, n, 38, 110);
    var lowMid = drumEnergyBand(curr, n, 250, 600);
    var subRatio = sub / Math.max(0.0001, lowMid);
    var flat = drumFlatness(curr, n, 900, 2600);
    var centroid = drumCentroid(curr, n, 700, 2600);
    var fluxMid = drumFluxBand(curr, prev, n, 350, 2400);
    var cymCrest = drumCrest(curr, n, 7600, 18500);
    var cymFlat = drumFlatness(curr, n, 7600, 18500);
    var totalEnergy = drumEnergyBand(curr, n, 40, 18500);
    drumsDSP.emaTotal += (totalEnergy - drumsDSP.emaTotal) * 0.08;
    var dynScale = Math.max(0.75, Math.min(1.45, 0.85 + drumsDSP.emaTotal * 1.4));
    var kickThr = drumsDSP.emaKick * 1.45 + 0.018 * dynScale;
    var gridGate = 1;
    var activeBpm = trackBpm.offline || trackBpm.live || 0;
    if (activeBpm > 0) {
      var sixteenth = (60 / activeBpm) / 4;
      var songPos = Math.max(0, mixTime() - (trackBpm.offset || 0));
      var phase16 = (songPos % sixteenth) / sixteenth;
      var gridDist = Math.min(phase16, 1 - phase16);
      gridGate = gridDist <= 0.24 ? 0.74 : 1.42;
    }
    var snareThr = (drumsDSP.emaSnare * 1.4 + 0.015 * dynScale) * gridGate;
    var cymThr = (drumsDSP.emaCymbal * 1.32 + 0.008 * dynScale) * gridGate;
    var peakKick = drumsDSP.prevFluxKick;
    var peakSnare = drumsDSP.prevFluxSnare;
    var peakCymbal = drumsDSP.prevFluxCymbal;
    var sharpAttack = peakCymbal > drumsDSP.prev2FluxCymbal * 1.15;
    var hfAttackLead = peakCymbal > fluxMid * 0.45;
    var kickHit = drumsDSP.coolKick <= 0 && peakKick > fluxKick && peakKick > kickThr && subRatio > 1.25;
    var peakThr = Math.max(4, drumsDSP.emaPeaks * 1.35 + 2.2);
    var manySnarePeaks = midPeaks.burst >= peakThr && midPeaks.promSum > 0.24;
    drumsDSP.emaPeaks += (midPeaks.burst - drumsDSP.emaPeaks) * 0.14;
    var cymHit = drumsDSP.coolCymbal <= 0
      && peakCymbal > fluxCymbal
      && peakCymbal > cymThr
      && sharpAttack
      && hfAttackLead
      && cymCrest > 1.48
      && cymFlat < 0.86;
    var hasSnareBody = fluxBody > drumsDSP.emaBody * 1.22 + 0.008;
    var cymbalSteal = (cymHit && !hasSnareBody) || (energyCymbal > energySnare * 1.15 && !hasSnareBody);
    var classicSnare = hasSnareBody && peakSnare > fluxSnare && peakSnare > snareThr && flat > 0.22 && centroid >= 750 && centroid <= 2500;
    var burstSnare = hasSnareBody && manySnarePeaks && peakSnare > snareThr * 0.82;
    var kickSteal = !manySnarePeaks && fluxLow > fluxNoise * 1.25;
    var snareHit = drumsDSP.coolSnare <= 0 && (classicSnare || burstSnare) && !kickSteal && !cymbalSteal;
    if (kickHit) {
      drumsDSP.levelKick = 1;
      drumsDSP.coolKick = 0.095;
      drumsDSP.holdKick = 0.12;
      drumsDSP.loudKick = energyKick * 1.15 + (peakKick / Math.max(0.01, kickThr)) * 0.45;
      drumsDSP.hitAtKick = now;
      if (!snareHit) drumsDSP.lastMainHit = 'kick';
      updateLiveBpm(mixTime());
    }
    if (snareHit) {
      drumsDSP.levelSnare = 1;
      drumsDSP.coolSnare = 0.062;
      drumsDSP.holdSnare = 0.095;
      drumsDSP.loudSnare = energySnare * 1.25 + (peakSnare / Math.max(0.01, snareThr)) * 0.5;
      drumsDSP.hitAtSnare = now;
      drumsDSP.lastMainHit = 'snare';
      updateLiveBpm(mixTime());
    }
    if (cymHit) {
      drumsDSP.levelCymbal = 1;
      drumsDSP.coolCymbal = 0.08;
      drumsDSP.holdCymbal = 0.12;
      drumsDSP.loudCymbal = energyCymbal * 1.35 + (peakCymbal / Math.max(0.01, cymThr)) * 0.55;
      drumsDSP.hitAtCymbal = now;
    }
    drumsDSP.emaKick += (fluxKick - drumsDSP.emaKick) * 0.14;
    drumsDSP.emaLow += (fluxLow - drumsDSP.emaLow) * 0.14;
    drumsDSP.emaSnare += (fluxSnare - drumsDSP.emaSnare) * 0.14;
    drumsDSP.emaBody += (fluxBody - drumsDSP.emaBody) * 0.14;
    drumsDSP.emaNoise += (fluxNoise - drumsDSP.emaNoise) * 0.14;
    drumsDSP.emaCymbal += (fluxCymbal - drumsDSP.emaCymbal) * 0.14;
    drumsDSP.prevFluxKick = fluxKick;
    drumsDSP.prevFluxSnare = fluxSnare;
    drumsDSP.prev2FluxCymbal = drumsDSP.prevFluxCymbal;
    drumsDSP.prevFluxCymbal = fluxCymbal;
    prev.set(curr);
  }
  function paintDrumMode() {
    var show = drumsMode || layoutEditMode;
    if (drumKick) drumKick.style.display = show ? '' : 'none';
    if (drumSnare) drumSnare.style.display = show ? '' : 'none';
    if (drumCymbal) drumCymbal.style.display = show ? '' : 'none';
    if (drumStickWrapL) drumStickWrapL.style.display = show ? '' : 'none';
    if (drumStickWrapR) drumStickWrapR.style.display = show ? '' : 'none';
    if (drumsToggleBtn) drumsToggleBtn.classList.toggle('on', drumsMode);
  }
  function paintDrumPart(pack, hold, level) {
    if (!pack) return;
    var hitting = hold > 0;
    var lvl = hitting ? level : 0;
    if (lvl < 0) lvl = 0;
    if (lvl > 1) lvl = 1;
    var nextTransform = reduced ? '' : ('scale(' + (1 + lvl * 0.006).toFixed(4) + ',' + (1 - lvl * 0.009).toFixed(4) + ')');
    if (pack.lastTransform !== nextTransform) {
      pack.lastTransform = nextTransform;
      pack.body.style.transform = nextTransform;
    }
    if (pack.lastHitting !== hitting) {
      pack.lastHitting = hitting;
      pack.idleImg.className = hitting ? 'idle' : 'idle on';
      pack.hitImg.className = hitting ? 'hit on' : 'hit';
    }
  }
  var lastStickLTransform = '';
  var lastStickRTransform = '';
  function paintDrums(now) {
    paintDrumMode();
    if (!drumsMode) {
      drumsDSP.holdKick = 0;
      drumsDSP.holdSnare = 0;
      drumsDSP.holdCymbal = 0;
      drumsDSP.levelKick = 0;
      drumsDSP.levelSnare = 0;
      drumsDSP.levelCymbal = 0;
      drumsDSP.loudKick = 0;
      drumsDSP.loudSnare = 0;
      drumsDSP.loudCymbal = 0;
      paintDrumPart(drumKickPack, 0, 0);
      paintDrumPart(drumSnarePack, 0, 0);
      paintDrumPart(drumCymbalPack, 0, 0);
      if (drumStickL) {
        var restL = 'rotate(-38deg)';
        if (restL !== lastStickLTransform) {
          lastStickLTransform = restL;
          drumStickL.style.transform = restL;
        }
      }
      if (drumStickR) {
        var restR = 'scaleX(-1) rotate(-38deg)';
        if (restR !== lastStickRTransform) {
          lastStickRTransform = restR;
          drumStickR.style.transform = restR;
        }
      }
      return;
    }
    drumEngine(now);
    paintDrumPart(drumKickPack, drumsDSP.holdKick, drumsDSP.levelKick);
    paintDrumPart(drumSnarePack, drumsDSP.holdSnare, drumsDSP.levelSnare);
    paintDrumPart(drumCymbalPack, drumsDSP.holdCymbal, drumsDSP.levelCymbal);
    if (drumStickL) {
      var leftHit = reduced ? 0 : Math.min(1, drumsDSP.loudSnare * 1.45) * (drumsDSP.holdSnare > 0 ? Math.max(drumsDSP.levelSnare, drumsDSP.holdSnare / 0.095) : 0);
      var stickL = 'rotate(' + (-38 + leftHit * 56).toFixed(2) + 'deg)';
      if (stickL !== lastStickLTransform) {
        lastStickLTransform = stickL;
        drumStickL.style.transform = stickL;
      }
    }
    if (drumStickR) {
      var rightHit = reduced ? 0 : Math.min(1, drumsDSP.loudCymbal * 1.45) * (drumsDSP.holdCymbal > 0 ? Math.max(drumsDSP.levelCymbal, drumsDSP.holdCymbal / 0.12) : 0);
      var stickR = 'scaleX(-1) rotate(' + (-38 + rightHit * 56).toFixed(2) + 'deg)';
      if (stickR !== lastStickRTransform) {
        lastStickRTransform = stickR;
        drumStickR.style.transform = stickR;
      }
    }
  }

  var ctx = canvas.getContext('2d');
  var snowBits = [];
  function makeFlake(fromTop) {
    return {
      x: Math.random(),
      y: fromTop ? -Math.random() * 0.18 : Math.random(),
      s: 1 + Math.floor(Math.random() * 3),
      v: 0.12 + Math.random() * 0.55,
      drift: Math.random() * 6,
      kind: Math.floor(Math.random() * 4)
    };
  }
  function makeFlakeSprite(kind) {
    var sprite = root.ownerDocument.createElement('canvas');
    sprite.width = 8;
    sprite.height = 8;
    var spriteCtx = sprite.getContext('2d');
    spriteCtx.imageSmoothingEnabled = false;
    spriteCtx.fillStyle = 'rgba(255,255,255,.9)';
    var sz = 2;
    var px = 2;
    var py = 2;
    if (kind === 1) {
      spriteCtx.fillRect(px, py, sz, sz);
      spriteCtx.fillRect(px - sz, py, sz, sz);
      spriteCtx.fillRect(px + sz, py, sz, sz);
      spriteCtx.fillRect(px, py - sz, sz, sz);
      spriteCtx.fillRect(px, py + sz, sz, sz);
    } else if (kind === 2) {
      spriteCtx.fillRect(px, py, sz, sz);
      spriteCtx.fillRect(px + sz, py + sz, sz, sz);
      spriteCtx.fillRect(px - sz, py - sz, sz, sz);
    } else if (kind === 3) {
      spriteCtx.fillRect(px, py, sz + 1, sz);
      spriteCtx.fillRect(px + 1, py + sz, sz, sz);
    }
    return sprite;
  }
  var flakeSprites = [];
  flakeSprites[1] = makeFlakeSprite(1);
  flakeSprites[2] = makeFlakeSprite(2);
  flakeSprites[3] = makeFlakeSprite(3);
  var mobileScreen = (view.innerWidth || 0) <= 640;
  var baseFlakes = mobileScreen ? 42 : 65;
  var maxFlakes = mobileScreen ? 84 : 130;
  var poolLimit = 130;
  var activeFlakes = baseFlakes;
  for (var f = 0; f < poolLimit; f++) snowBits.push(makeFlake(false));
  var lastSnowW = 0;
  var lastSnowH = 0;
  var lastSnowAt = 0;
  function fitSnow() {
    var pixelScale = 0.5;
    var snowW = view.innerWidth;
    var snowH = view.innerHeight;
    if (snowW === lastSnowW && snowH === lastSnowH) return;
    lastSnowW = snowW;
    lastSnowH = snowH;
    canvas.width = Math.max(1, Math.floor(snowW * pixelScale));
    canvas.height = Math.max(1, Math.floor(snowH * pixelScale));
    canvas.style.width = snowW + 'px';
    canvas.style.height = snowH + 'px';
    ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
  }
  function snowFrame(now) {
    if (now - lastSnowAt < 32) return;
    lastSnowAt = now;
    var w = view.innerWidth;
    var h = view.innerHeight;
    ctx.clearRect(0, 0, w, h);
    var starAlpha = skyStarAlpha(skyMix(skyTime));
    if (starAlpha > 0.04) {
      ctx.fillStyle = 'rgba(255,252,246,.92)';
      for (var starIndex = 0; starIndex < skyStars.length; starIndex++) {
        var skyStar = skyStars[starIndex];
        var twinkle = 0.58 + 0.42 * (0.5 + 0.5 * Math.sin(now * 0.0021 + skyStar.phase));
        ctx.globalAlpha = starAlpha * twinkle;
        ctx.fillRect(Math.round(skyStar.x * w), Math.round(skyStar.y * h), skyStar.s, skyStar.s);
      }
      ctx.globalAlpha = 1;
    }
    if (reduced) return;
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    mobileScreen = (view.innerWidth || 0) <= 640;
    baseFlakes = mobileScreen ? 42 : 65;
    maxFlakes = mobileScreen ? 84 : 130;
    if (activeFlakes > maxFlakes) activeFlakes = maxFlakes;
    var kick = 0;
    var high = 0;
    if (mixPlaying()) {
      var pack = bassPack();
      kick = pack.kick;
      high = pack.high;
      var rise = kick - prevKick;
      if (rise < 0.015) rise = 0;
      prevKick = kick;
      if (rise > 0.04 && activeFlakes < maxFlakes) {
        var burst = 4 + Math.round(rise * 16);
        var nextActive = Math.min(maxFlakes, activeFlakes + burst);
        for (var born = activeFlakes; born < nextActive; born++) {
          snowBits[born].x = Math.random();
          snowBits[born].y = -Math.random() * 0.18;
        }
        activeFlakes = nextActive;
      }
      var amp = rise * (0.78 / (rise + 0.045));
      var shownHit = kick + amp;
      if (shownHit > 1) shownHit = 1;
      if (shownHit > drive) drive = shownHit;
      else drive += (kick - drive) * 0.62;
    } else {
      prevKick += (0 - prevKick) * 0.3;
      drive += (0 - drive) * 0.45;
    }
    var speedMul = 1 + drive * 7;
    ctx.globalAlpha = 0.7 + Math.min(1, drive) * 0.3;
    ctx.beginPath();
    for (var flakeIndex = 0; flakeIndex < activeFlakes; flakeIndex++) {
      var flake = snowBits[flakeIndex];
      flake.y += flake.v * 0.0035 * speedMul + drive * 0.009;
      flake.x += Math.sin(flake.y * 9 + flake.drift) * (0.0008 + drive * 0.008 + high * 0.003);
      if (flake.y > 1) flake.y = -0.02;
      if (flake.x < 0) flake.x = 1;
      if (flake.x > 1) flake.x = 0;
      var px = Math.round(flake.x * w);
      var py = Math.round(flake.y * h);
      var sz = flake.s;
      if (flake.kind === 1 || flake.kind === 2 || flake.kind === 3) {
        ctx.drawImage(flakeSprites[flake.kind], px - 2, py - 2);
      } else ctx.rect(px, py, sz, sz);
    }
    ctx.fill();
    if ((!mixPlaying() || drive < 0.08) && activeFlakes > baseFlakes) {
      activeFlakes = Math.max(baseFlakes, activeFlakes - 2);
    }
    ctx.globalAlpha = 1;
  }

  var bits = [];
  var fieldCtx = flakes.getContext('2d');
  var fieldReady = false;
  var lastFieldW = 0;
  var lastFieldH = 0;
  var lastFieldAt = 0;
  function fitField() {
    var w = flakes.clientWidth || Math.max(1, screen.clientWidth - 24);
    var h = flakes.clientHeight || Math.max(1, screen.clientHeight - 26);
    if (!w || !h) return;
    if (w === lastFieldW && h === lastFieldH && fieldReady) return;
    lastFieldW = w;
    lastFieldH = h;
    if (flakes.width !== w || flakes.height !== h) {
      flakes.width = w;
      flakes.height = h;
      fieldReady = false;
    }
    if (fieldReady) return;
    bits = [];
    var count = Math.max(28, Math.round(w * h / 1700));
    for (var i = 0; i < count; i++) {
      var roll = Math.random();
      var kind = roll < 0.5 ? 1 : (roll < 0.82 ? 2 : 3);
      bits.push({
        x: Math.random() * w,
        y: Math.random() * h,
        kind: kind,
        speed: kind === 3 ? 0.28 + Math.random() * 0.45 : 0.65 + Math.random() * 1.35,
        sway: 7 + Math.random() * 20,
        phase: Math.random() * Math.PI * 2,
        wobble: 0.01 + Math.random() * 0.02
      });
    }
    fieldReady = true;
  }
  function fieldFrame(now) {
    if (now - lastFieldAt < 32) return;
    lastFieldAt = now;
    if (!flakes.isConnected) return;
    fitField();
    if (!fieldReady) return;
    var w = flakes.width;
    var h = flakes.height;
    fieldCtx.clearRect(0, 0, w, h);
    for (var i = 0; i < bits.length; i++) {
      var bit = bits[i];
      bit.y += bit.speed;
      bit.phase += bit.wobble;
      if (bit.y > h + 8) {
        bit.y = -8;
        bit.x = Math.random() * w;
      }
      bit._px = Math.round(bit.x + Math.sin(bit.phase) * bit.sway);
      bit._py = Math.round(bit.y);
    }
    fieldCtx.globalAlpha = 0.95;
    fieldCtx.fillStyle = '#ffffff';
    fieldCtx.beginPath();
    for (var k1 = 0; k1 < bits.length; k1++) {
      if (bits[k1].kind !== 1) continue;
      fieldCtx.rect(bits[k1]._px, bits[k1]._py, 1, 1);
    }
    fieldCtx.fill();
    fieldCtx.globalAlpha = 0.92;
    fieldCtx.fillStyle = '#ffffff';
    fieldCtx.beginPath();
    for (var k2 = 0; k2 < bits.length; k2++) {
      if (bits[k2].kind !== 2) continue;
      var px2 = bits[k2]._px;
      var py2 = bits[k2]._py;
      fieldCtx.rect(px2, py2, 2, 2);
      fieldCtx.rect(px2 - 2, py2, 2, 2);
      fieldCtx.rect(px2 + 2, py2, 2, 2);
      fieldCtx.rect(px2, py2 - 2, 2, 2);
      fieldCtx.rect(px2, py2 + 2, 2, 2);
    }
    fieldCtx.fill();
    fieldCtx.globalAlpha = 0.35;
    fieldCtx.fillStyle = '#d5e6ff';
    fieldCtx.beginPath();
    for (var k3 = 0; k3 < bits.length; k3++) {
      if (bits[k3].kind !== 3) continue;
      fieldCtx.rect(bits[k3]._px, bits[k3]._py, 3, 3);
    }
    fieldCtx.fill();
    fieldCtx.globalAlpha = 1;
  }

  var meow = root.ownerDocument.createElement('audio');
  meow.preload = 'auto';
  meow.volume = 0.5;
  meow.src = site.meow || 'audio/meow.wav';
  var tuneOrder = ['red', 'gold', 'green', 'blue', 'red', 'gold', 'green', 'purple'];
  var tuneNotes = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77, 1046.50];
  var tuneStep = 0;
  function tuneVoice(freq, dur, vol, type) {
    var Ctx = view.AudioContext || view.webkitAudioContext;
    if (!Ctx) return;
    armEar();
    if (mixCtx) tuneCtx = mixCtx;
    else if (!tuneCtx) tuneCtx = new Ctx();
    if (tuneCtx.state === 'suspended') tuneCtx.resume();
    ensureMixBus();
    var now = tuneCtx.currentTime;
    var osc = tuneCtx.createOscillator();
    var gain = tuneCtx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    if (mixCtx && tuneCtx === mixCtx && mixBus) gain.connect(mixBus);
    else gain.connect(tuneCtx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
  toys.addEventListener('click', function (event) {
    var toy = event.target.closest ? event.target.closest('.toy') : null;
    if (!toy) return;
    var color = toy.getAttribute('data-color');
    if (color === tuneOrder[tuneStep]) {
      tuneVoice(tuneNotes[tuneStep], 0.16, 0.16, 'square');
      tuneStep += 1;
      if (tuneStep === tuneOrder.length) {
        playMeow({ rate: 1, volume: 1 });
        prof.log('Секретка: мяу');
        tuneStep = 0;
      }
      return;
    }
    tuneVoice(92, 0.09, 0.05, 'triangle');
    tuneStep = 0;
  });

  function keyCode(event) {
    var key = event.key;
    if (key === 'ArrowLeft' || key === 'a' || key === 'A' || key === 'ф' || key === 'Ф') return 'left';
    if (key === 'ArrowRight' || key === 'd' || key === 'D' || key === 'в' || key === 'В') return 'right';
    if (key === 'ArrowUp' || key === 'w' || key === 'W' || key === 'ц' || key === 'Ц') return 'up';
    if (miniOn && (key === 'ArrowDown' || key === 's' || key === 'S' || key === 'ы' || key === 'Ы')) return 'down';
    if (key === ' ') return 'jump';
    return '';
  }

  var meowWired = false;
  var meowBuffer = null;
  var meowVoices = 0;
  var meowHtmlOn = false;
  var audioInspectLive = !!(site.preview && site.audioInspect);
  var audioPostAt = 0;
  var NOTE_RU = ['До', 'До♯', 'Ре', 'Ре♯', 'Ми', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Ля♯', 'Си'];
  var NOTE_EN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  function hzMidi(hz) { return 69 + 12 * Math.log(hz / 440) / Math.LN2; }
  function noteName(hz) {
    if (!hz || hz < 20) return '—';
    var midi = Math.round(hzMidi(hz));
    var name = ((midi % 12) + 12) % 12;
    var oct = Math.floor(midi / 12) - 1;
    return NOTE_RU[name] + oct + ' / ' + NOTE_EN[name] + oct;
  }
  function meowUrl() {
    return site.meow || 'audio/meow.wav';
  }
  function meowMouthOpen() {
    return meowVoices > 0;
  }
  function meowBegan() {
    meowVoices += 1;
  }
  function meowEnded() {
    meowVoices = Math.max(0, meowVoices - 1);
  }
  function wireMeowEar() {
    if (meowWired || !mixCtx || !meow.getAttribute('src')) return;
    try {
      var source = mixCtx.createMediaElementSource(meow);
      ensureMixBus();
      source.connect(mixBus || mixCtx.destination);
      meowWired = true;
    } catch (error) {}
  }
  function urlToArrayBuffer(url) {
    if (!url) return Promise.reject(new Error('empty'));
    if (String(url).indexOf('data:') === 0) {
      var comma = url.indexOf(',');
      var bin = view.atob(url.slice(comma + 1));
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return Promise.resolve(bytes.buffer);
    }
    function fallbackMeow(error) {
      var href = String(url || '');
      if (href.indexOf('audio/meow.wav') !== -1 || href === meowUrl()) {
        try { meow.src = meowUrl(); } catch (ignore) {}
      }
      return Promise.reject(error || new Error('fetch'));
    }
    if (view.fetch) {
      return view.fetch(url).then(function (res) { return res.arrayBuffer(); }).catch(function () {
        return xhrBuffer(url).catch(fallbackMeow);
      });
    }
    return xhrBuffer(url).catch(fallbackMeow);
  }
  function xhrBuffer(url) {
    return new Promise(function (resolve, reject) {
      var req = new XMLHttpRequest();
      req.open('GET', url, true);
      req.responseType = 'arraybuffer';
      req.onload = function () { resolve(req.response); };
      req.onerror = function () { reject(new Error('xhr')); };
      req.send();
    });
  }
  function foldTrackBpm(bpm) {
    var value = Number(bpm) || 0;
    if (value <= 0) return 0;
    while (value < 76) value *= 2;
    while (value > 184) value /= 2;
    return value;
  }
  function medianTrackBpm(list) {
    if (!list || !list.length) return 0;
    var copy = list.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(copy.length / 2);
    if (copy.length % 2) return copy[mid];
    return (copy[mid - 1] + copy[mid]) / 2;
  }
  function updateLiveBpm(nowSec) {
    var stamp = Number(nowSec) || 0;
    if (!trackBpm.lastBeatAt) {
      trackBpm.lastBeatAt = stamp;
      return;
    }
    var delta = stamp - trackBpm.lastBeatAt;
    trackBpm.lastBeatAt = stamp;
    if (delta < 0.28 || delta > 1.25) return;
    var bpm = foldTrackBpm(60 / delta);
    if (bpm < 76 || bpm > 184) return;
    trackBpm.intervals.push(bpm);
    if (trackBpm.intervals.length > 14) trackBpm.intervals.shift();
    trackBpm.live = medianTrackBpm(trackBpm.intervals);
  }
  function goertzelMag(data, start, size, freq, sampleRate) {
    var w = 2 * Math.PI * freq / sampleRate;
    var coeff = 2 * Math.cos(w);
    var s0 = 0;
    var s1 = 0;
    var s2 = 0;
    var end = Math.min(data.length, start + size);
    for (var i = start; i < end; i++) {
      s0 = data[i] + coeff * s1 - s2;
      s2 = s1;
      s1 = s0;
    }
    var power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
    return power > 0 ? Math.sqrt(power) : 0;
  }
  function tuneTrackSnare(decoded, startSec, fragSec, sampleRate, sig) {
    if (!decoded || trackBpm.sig !== sig) return;
    var Offline = view.OfflineAudioContext || view.webkitOfflineAudioContext;
    if (!Offline) return;
    var lengthSamples = Math.max(1, Math.floor(fragSec * sampleRate));
    var offline = new Offline(1, lengthSamples, sampleRate);
    var source = offline.createBufferSource();
    var filter = offline.createBiquadFilter();
    source.buffer = decoded;
    filter.type = 'bandpass';
    filter.frequency.value = 450;
    filter.Q.value = 1.4;
    source.connect(filter);
    filter.connect(offline.destination);
    source.start(0, startSec, fragSec);
    return new Promise(function (resolve, reject) {
      var rendering = offline.startRendering();
      if (rendering && rendering.then) rendering.then(resolve, reject);
      else offline.oncomplete = function (event) { resolve(event.renderedBuffer); };
    }).then(function (rendered) {
      if (!rendered || trackBpm.sig !== sig) return;
      var band = rendered.getChannelData(0);
      var win = Math.max(1, Math.floor(band.length / 12));
      var peakSum = 0;
      var meanSum = 0;
      var p;
      var i;
      for (p = 0; p < 12; p++) {
        var a = p * win;
        var b = Math.min(band.length, a + win);
        var peak = 0;
        var sum = 0;
        var count = 0;
        for (i = a; i < b; i++) {
          var v = band[i] < 0 ? -band[i] : band[i];
          if (v > peak) peak = v;
          sum += v;
          count += 1;
        }
        peakSum += peak;
        meanSum += count ? sum / count : 0;
      }
      var contrast = meanSum > 0.00001 ? peakSum / meanSum : 0;
      var raw = decoded.getChannelData(0);
      var rawStart = Math.max(0, Math.floor(startSec * sampleRate));
      var rawWin = Math.max(64, Math.floor(Math.min(raw.length - rawStart, Math.floor(fragSec * sampleRate)) / 12));
      var freqs = [220, 320, 440, 560, 700, 900, 1200, 1800, 2500];
      var weighted = 0;
      var magSum = 0;
      for (p = 0; p < 12; p++) {
        var at = rawStart + p * rawWin;
        if (at + 32 >= raw.length) break;
        for (i = 0; i < freqs.length; i++) {
          var mag = goertzelMag(raw, at, Math.min(rawWin, 1024), freqs[i], sampleRate);
          weighted += freqs[i] * mag;
          magSum += mag;
        }
      }
      var centroid = magSum > 0 ? weighted / magSum : 440;
      var snareCenter = 440;
      if (contrast >= 1.35) {
        if (centroid >= 1100) {
          var hi = Math.min(1, (centroid - 1100) / 900);
          snareCenter = 460 + hi * 80;
        } else if (centroid <= 750) {
          var lo = Math.min(1, (750 - centroid) / 400);
          snareCenter = 440 - lo * 60;
        }
      }
      if (trackBpm.sig !== sig) return;
      trackBpm.snareCenter = snareCenter;
      if (trackBpm.offline) {
        bpmCache[sig] = {
          offline: trackBpm.offline,
          offset: trackBpm.offset,
          snareCenter: trackBpm.snareCenter
        };
      }
    });
  }
  function analyzeTrackBpm(url, sig) {
    if (!url || !sig) return;
    if (bpmCache[sig]) {
      trackBpm.sig = sig;
      trackBpm.offline = bpmCache[sig].offline;
      trackBpm.offset = bpmCache[sig].offset;
      trackBpm.snareCenter = bpmCache[sig].snareCenter;
      return;
    }
    trackBpm.sig = sig;
    var Ctx = view.AudioContext || view.webkitAudioContext;
    var Offline = view.OfflineAudioContext || view.webkitOfflineAudioContext;
    if (!Ctx || !Offline) return;
    if (!mixCtx) {
      try { mixCtx = new Ctx(); } catch (error) { mixCtx = null; }
    }
    if (!mixCtx) return;
    urlToArrayBuffer(url).then(function (buf) {
      return new Promise(function (resolve, reject) {
        var copy = buf.slice ? buf.slice(0) : buf;
        var pending = mixCtx.decodeAudioData(copy, resolve, reject);
        if (pending && pending.then) pending.then(resolve, reject);
      });
    }).then(function (decoded) {
      if (!decoded || trackBpm.sig !== sig) return null;
      var sampleRate = decoded.sampleRate || mixCtx.sampleRate || 44100;
      var duration = decoded.duration || 0;
      if (duration < 2) return null;
      var fragSec = Math.min(45, duration);
      var startSec = duration > fragSec ? (duration - fragSec) / 2 : 0;
      var lengthSamples = Math.max(1, Math.floor(fragSec * sampleRate));
      var offline = new Offline(1, lengthSamples, sampleRate);
      var source = offline.createBufferSource();
      var filter = offline.createBiquadFilter();
      source.buffer = decoded;
      filter.type = 'lowpass';
      filter.frequency.value = 155;
      source.connect(filter);
      filter.connect(offline.destination);
      source.start(0, startSec, fragSec);
      return new Promise(function (resolve, reject) {
        var rendering = offline.startRendering();
        if (rendering && rendering.then) rendering.then(resolve, reject);
        else offline.oncomplete = function (event) { resolve(event.renderedBuffer); };
      }).then(function (rendered) {
        return { rendered: rendered, startSec: startSec, sampleRate: sampleRate, decoded: decoded, fragSec: fragSec };
      });
    }).then(function (pack) {
      if (!pack || !pack.rendered || trackBpm.sig !== sig) return;
      var data = pack.rendered.getChannelData(0);
      var sampleRate = pack.sampleRate;
      var hop = Math.max(1, Math.floor(sampleRate * 0.01));
      var frames = Math.floor(data.length / hop);
      if (frames < 32) return;
      var env = new Float32Array(frames);
      var onset = new Float32Array(frames);
      var k;
      var j;
      for (k = 0; k < frames; k++) {
        var energy = 0;
        var base = k * hop;
        for (j = 0; j < hop; j++) {
          var sample = data[base + j];
          energy += sample * sample;
        }
        env[k] = Math.sqrt(energy / hop);
      }
      onset[0] = 0;
      for (k = 1; k < frames; k++) onset[k] = Math.max(0, env[k] - env[k - 1]);
      var bestBpm = 0;
      var bestScore = -1;
      var bestLag = 0;
      for (var bpm = 76; bpm <= 184; bpm += 0.5) {
        var lag = Math.round(6000 / bpm);
        if (lag < 2 || lag * 2 >= frames) continue;
        var score = 0;
        for (var harm = 1; harm <= 4; harm++) {
          var span = lag * harm;
          if (span >= frames) break;
          var acc = 0;
          var count = 0;
          for (k = 0; k < frames - span; k++) {
            acc += onset[k] * onset[k + span];
            count += 1;
          }
          score += (count ? acc / count : 0) / harm;
        }
        if (bpm >= 100 && bpm <= 150) score *= 1.12;
        if (score > bestScore) {
          bestScore = score;
          bestBpm = bpm;
          bestLag = lag;
        }
      }
      if (bestBpm && bestLag) {
        var bestOffset = 0;
        var bestGrid = -1;
        for (var off = 0; off < bestLag; off++) {
          var gridSum = 0;
          for (k = off; k < frames; k += bestLag) gridSum += onset[k];
          if (gridSum > bestGrid) {
            bestGrid = gridSum;
            bestOffset = off;
          }
        }
        if (trackBpm.sig !== sig) return;
        trackBpm.offline = bestBpm;
        trackBpm.offset = pack.startSec + bestOffset * hop / sampleRate;
      }
      if (trackBpm.sig !== sig) return;
      return tuneTrackSnare(pack.decoded, pack.startSec, pack.fragSec, pack.sampleRate, sig);
    }).catch(function () {});
  }
  function loadMeowBuffer() {
    var Ctx = view.AudioContext || view.webkitAudioContext;
    if (!Ctx) return;
    if (!mixCtx) {
      try { mixCtx = new Ctx(); } catch (error) { return; }
    }
    urlToArrayBuffer(meowUrl()).then(function (buf) {
      return new Promise(function (resolve, reject) {
        var copy = buf.slice ? buf.slice(0) : buf;
        var pending = mixCtx.decodeAudioData(copy, resolve, reject);
        if (pending && pending.then) pending.then(resolve, reject);
      });
    }).then(function (decoded) {
      meowBuffer = decoded;
    }).catch(function () {
      meow.src = meowUrl();
    });
  }
  function playMeow(opts) {
    opts = opts || {};
    var rate = opts.rate == null ? 1 : Number(opts.rate) || 1;
    var volume = opts.volume == null ? 1 : Math.max(0, Number(opts.volume));
    armEar();
    meowBegan();
    if (meowBuffer && mixCtx) {
      if (mixCtx.state === 'suspended') mixCtx.resume();
      ensureMixBus();
      var src = mixCtx.createBufferSource();
      var gain = mixCtx.createGain();
      src.buffer = meowBuffer;
      src.playbackRate.value = rate;
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(mixBus || mixCtx.destination);
      src.onended = meowEnded;
      try { src.start(0); } catch (error) { meowEnded(); }
      return;
    }
    wireMeowEar();
    meow.playbackRate = rate;
    meow.volume = volume;
    if (meowHtmlOn) {
      meowHtmlOn = false;
      meowEnded();
    }
    try { meow.currentTime = 0; } catch (error) {}
    var pending = meow.play();
    if (pending && pending.catch) pending.catch(function () {
      if (!meowHtmlOn) return;
      meowHtmlOn = false;
      meowEnded();
    });
    meowHtmlOn = true;
    meow.onended = function () {
      if (!meowHtmlOn) return;
      meowHtmlOn = false;
      meowEnded();
    };
  }
  view.playMeow = playMeow;
  loadMeowBuffer();
  function findF0(mags, rate, loHz, hiHz) {
    var nyquist = rate / 2;
    var i0 = Math.max(1, Math.floor(loHz / nyquist * mags.length));
    var i1 = Math.min(mags.length - 2, Math.ceil(hiHz / nyquist * mags.length));
    var bestI = i0;
    var best = 0;
    for (var i = i0; i <= i1; i++) {
      if (mags[i] > best) { best = mags[i]; bestI = i; }
    }
    if (best <= 0) return { hz: 0, mag: 0 };
    var left = mags[bestI - 1] || 0;
    var right = mags[bestI + 1] || 0;
    var shift = 0;
    var denom = left - 2 * best + right;
    if (denom) shift = 0.5 * (left - right) / denom;
    var hz = (bestI + shift) * nyquist / mags.length;
    return { hz: hz, mag: best };
  }
  function liveSpectrum() {
    if (!masterAnalyser || !mixCtx) return null;
    masterAnalyser.getByteFrequencyData(masterFreq);
    masterAnalyser.getByteTimeDomainData(masterWave);
    var mags = new Float64Array(masterFreq.length);
    for (var i = 0; i < masterFreq.length; i++) mags[i] = masterFreq[i] / 255;
    return mags;
  }
  function liveDb() {
    if (!masterWave) return -90;
    var sum = 0;
    for (var i = 0; i < masterWave.length; i++) {
      var v = (masterWave[i] - 128) / 128;
      sum += v * v;
    }
    var rms = Math.sqrt(sum / masterWave.length);
    if (rms < 0.00001) return -90;
    return Math.max(-90, 20 * Math.log(rms) / Math.LN10);
  }
  function readLivePitch() {
    var mags = liveSpectrum();
    if (!mags || !mixCtx) return { hz: 0, note: '—', db: -90 };
    var peak = findF0(mags, mixCtx.sampleRate, 40, Math.min(8000, mixCtx.sampleRate / 2 - 1));
    return {
      hz: peak.hz,
      note: noteName(peak.hz),
      db: liveDb()
    };
  }
  function paintMeowMouth() {
    if (site.meowImg) return;
    var g = mouthLayer.getContext('2d');
    g.clearRect(0, 0, mouthLayer.width, mouthLayer.height);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#c9843a';
    g.fillRect(68, 88, 24, 8);
    g.fillStyle = '#3a2218';
    g.fillRect(72, 92, 16, 16);
    g.fillStyle = '#e07060';
    g.fillRect(76, 103, 8, 4);
    g.fillStyle = '#f0b45c';
    g.fillRect(70, 90, 4, 4);
    g.fillRect(86, 90, 4, 4);
  }
  function eq32(data, rate) {
    var levels = [];
    var nyquist = rate / 2;
    var minHz = 40;
    var maxHz = Math.min(16000, nyquist * 0.92);
    for (var n = 0; n < 32; n++) {
      var hz0 = Math.exp(Math.log(minHz) + (Math.log(maxHz) - Math.log(minHz)) * (n / 32));
      var hz1 = Math.exp(Math.log(minHz) + (Math.log(maxHz) - Math.log(minHz)) * ((n + 1) / 32));
      var i0 = Math.max(1, Math.floor(hz0 / nyquist * data.length));
      var i1 = Math.min(data.length - 1, Math.ceil(hz1 / nyquist * data.length));
      if (i1 < i0) i1 = i0;
      var sum = 0;
      for (var i = i0; i <= i1; i++) sum += data[i];
      levels.push((sum / (i1 - i0 + 1)) / 255);
    }
    return levels;
  }
  function postAudioState(force) {
    if (!site.preview || !view.parent || view.parent === view) return;
    var now = Date.now();
    if (!force && now - audioPostAt < 80) return;
    audioPostAt = now;
    var live = (masterAnalyser && mixCtx) ? readLivePitch() : { hz: 0, note: '—', db: -90 };
    var bands = [];
    if (masterAnalyser && masterFreq) {
      masterAnalyser.getByteFrequencyData(masterFreq);
      bands = eq32(masterFreq, mixCtx.sampleRate);
    }
    try {
      view.parent.postMessage({
        type: 'kot-audio',
        hz: live.hz,
        note: live.note,
        db: live.db,
        bpmOffline: trackBpm.offline,
        bpmLive: trackBpm.live,
        bands: bands
      }, '*');
    } catch (error) {}
  }
  function applyAudioCmd(data) {
    if (!data) return;
    if (data.inspect != null) audioInspectLive = !!data.inspect;
    if (data.testMeow) playMeow({ rate: 1, volume: 1 });
  }
  if (site.preview) {
    view.addEventListener('message', function (event) {
      var data = event.data || {};
      if (data.type !== 'kot-audio-cmd') return;
      applyAudioCmd(data);
    });
  }

  mountTune(tracks[0]);
  renderLyrics();
  paintSheet();
  fitMachine();
  mountYard();

  pickBtn.addEventListener('click', function () { paintSheet(); sheet.classList.add('show'); });
  localBtn.addEventListener('click', function () { localFile.click(); });
  var prevLocalBlobUrl = '';
  localFile.addEventListener('change', function () {
    var file = localFile.files && localFile.files[0];
    localFile.value = '';
    if (!file) return;
    var urlApi = view.URL || view.webkitURL;
    var blobUrl = urlApi.createObjectURL(file);
    tracks = tracks.filter(function (item) { return !item.local; });
    tracks.push({
      id: 'local',
      name: String(file.name || 'Свой трек').replace(/\.[^.]+$/, ''),
      song: blobUrl,
      vocal: '', inst: '', drums: '',
      pages: [{ time: 0, text: 'Свой трек' }],
      local: true
    });
    chooseTrack(tracks.length - 1);
    if (prevLocalBlobUrl) {
      try { urlApi.revokeObjectURL(prevLocalBlobUrl); } catch (err) {}
    }
    prevLocalBlobUrl = blobUrl;
  });
  sheet.addEventListener('click', function (event) {
    if (event.target === sheet) sheet.classList.remove('show');
  });
  laserBtn.addEventListener('click', function () {
    laserOn = !laserOn;
    prof.log('Лазерная указка: ' + (laserOn ? 'вкл' : 'выкл'));
    laserBtn.classList.toggle('on', laserOn);
    board.style.overflowY = laserOn ? 'hidden' : 'auto';
    board.style.touchAction = laserOn ? 'none' : 'pan-y';
    screen.style.touchAction = laserOn ? 'none' : '';
    if (!laserOn) laserPointerDown = false;
  });
  gameBtn.addEventListener('click', function () { setPhase('climb'); });
  stopGame.addEventListener('click', function () {
    if (miniOn) { closeMini(); return; }
    setPhase('home');
  });
  bindHold(leftBtn, 'left');
  bindHold(rightBtn, 'right');
  upBtn.addEventListener('pointerdown', function (event) {
    event.preventDefault();
    pointerHeld.up = true;
    refreshHeld();
    prof.log('▲ (' + (miniOn ? 'мини-игра' : 'платформер') + ')');
    maybeShot();
  });
  function releaseUp() {
    pointerHeld.up = false;
    refreshHeld();
  }
  upBtn.addEventListener('pointerup', releaseUp);
  upBtn.addEventListener('pointercancel', releaseUp);
  upBtn.addEventListener('pointerleave', releaseUp);
  bindHold(downBtn, 'down');
  jumpBtn.addEventListener('pointerdown', function (event) {
    event.preventDefault();
    pointerHeld.jump = true;
    refreshHeld();
    prof.log('Прыжок (' + (miniOn ? 'мини-игра' : 'платформер') + ')');
    maybeShot();
  });
  function releaseJump() {
    pointerHeld.jump = false;
    refreshHeld();
  }
  jumpBtn.addEventListener('pointerup', releaseJump);
  jumpBtn.addEventListener('pointercancel', releaseJump);
  jumpBtn.addEventListener('pointerleave', releaseJump);
  view.addEventListener('blur', function () {
    keyHeld.left = keyHeld.right = keyHeld.up = keyHeld.down = keyHeld.jump = false;
    pointerHeld.left = pointerHeld.right = pointerHeld.up = pointerHeld.down = pointerHeld.jump = false;
    held.left = held.right = held.up = held.down = held.jump = false;
    refreshHeld();
  });
  playBtn.addEventListener('click', function () {
    prof.log('▶ Слушать');
    if (!tuneParts(tracks[trackIndex]).length) return;
    playAll();
  });
  stopBtn.addEventListener('click', function () {
    prof.log('■ Стоп');
    pauseAll();
    seekAll(0);
    sync(0);
    range.value = '0';
    lastRangeVal = '0';
    timeEl.textContent = tuneParts(tracks[trackIndex]).length ? ('0:00 / ' + clock(mixDuration())) : '';
    lastTimeText = timeEl.textContent;
  });
  range.addEventListener('input', function () {
    if (!mixDuration()) return;
    seeking = true;
    seekAll((Number(range.value) / 1000) * mixDuration());
    lastRangeVal = String(range.value);
    sync(mixTime());
    timeEl.textContent = clock(mixTime()) + ' / ' + clock(mixDuration());
    lastTimeText = timeEl.textContent;
  });
  range.addEventListener('change', function () { seeking = false; });
  audio.addEventListener('timeupdate', function () {
    paintTime();
    sync(mixTime());
  });
  audio.addEventListener('loadedmetadata', function () {
    range.disabled = false;
    paintTime();
    if (!mixDuration()) {
      timeEl.textContent = '0:00';
      lastTimeText = '0:00';
    }
  });
  var shotLock = false;
  function shutterSound() {
    var Ctx = view.AudioContext || view.webkitAudioContext;
    if (!Ctx) return;
    armEar();
    if (mixCtx) tuneCtx = mixCtx;
    else if (!tuneCtx) tuneCtx = new Ctx();
    if (tuneCtx.state === 'suspended') tuneCtx.resume();
    var now = tuneCtx.currentTime;
    [0, 0.07].forEach(function (delay, index) {
      var osc = tuneCtx.createOscillator();
      var gain = tuneCtx.createGain();
      osc.type = 'square';
      osc.frequency.value = index ? 180 : 920;
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.07, now + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.06);
      osc.connect(gain);
      if (mixCtx && tuneCtx === mixCtx && mixBus) gain.connect(mixBus);
      else gain.connect(tuneCtx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.07);
    });
  }
  function showShot(canvas) {
    var flash = root.ownerDocument.createElement('div');
    flash.className = 'shot-flash';
    var pic = root.ownerDocument.createElement('div');
    pic.className = 'shot-pic';
    var img = root.ownerDocument.createElement('img');
    img.alt = '';
    img.src = canvas.toDataURL('image/png');
    pic.appendChild(img);
    var box = screen.getBoundingClientRect();
    var tilt = Math.round(Math.random() * 50 - 25);
    pic.style.left = Math.round(box.left + box.width / 2) + 'px';
    pic.style.top = Math.round(box.top + box.height / 2) + 'px';
    pic.style.setProperty('--tilt', tilt + 'deg');
    root.appendChild(flash);
    root.appendChild(pic);
    setTimeout(function () { flash.remove(); pic.remove(); shotLock = false; }, 1000);
  }
  function takeShot() {
    if (shotLock) return;
    prof.log('Скриншот');
    shotLock = true;
    shutterSound();
    var shot = root.ownerDocument.createElement('canvas');
    shot.width = 195;
    shot.height = 255;
    var g = shot.getContext('2d');
    var w = shot.width;
    var h = shot.height;
    g.imageSmoothingEnabled = false;
    if (miniOn && miniLayer) {
      var gameCanvas = miniLayer.querySelector('canvas');
      g.fillStyle = '#070b12';
      g.fillRect(0, 0, w, h);
      if (gameCanvas) g.drawImage(gameCanvas, 0, 0, w, h);
    } else if (root.dataset.phase === 'climb' && climbView) {
      var skyGrad = g.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#1a3a6e');
      skyGrad.addColorStop(0.46, '#4d7eb8');
      skyGrad.addColorStop(0.78, '#d7ecf8');
      skyGrad.addColorStop(1, '#f7fbff');
      g.fillStyle = skyGrad;
      g.fillRect(0, 0, w, h);
      var viewW = climb.clientWidth || 372;
      var viewH = climb.clientHeight || 374;
      var sx = w / viewW;
      var sy = h / viewH;
      climbView.plats.forEach(function (plat) {
        var bottom = plat.y - climbView.cam - plat.sink;
        var y = h - (bottom + 8) * sy;
        if (y < -24 || y > h + 8) return;
        g.fillStyle = plat.treat ? '#ffe27a' : '#f7fbff';
        g.fillRect(plat.x * sx, y, plat.w * sx, Math.max(3, 8 * sy));
        if (plat.nick) {
          g.fillStyle = '#fff8e8';
          g.font = '11px sans-serif';
          g.textAlign = 'center';
          g.fillText(plat.nick, (plat.x + plat.w / 2) * sx, y - 4);
          g.textAlign = 'left';
        }
      });
      if (flakes.width) g.drawImage(flakes, 0, 0, w, h);
      if (actorImg.naturalWidth) {
        var aw = 96 * sx;
        var ah = 118 * sy;
        var ax = climbView.px * sx;
        var ay = h - (climbView.py - climbView.cam) * sy - ah;
        g.save();
        if (climbView.face < 0) {
          g.translate(ax + aw, ay);
          g.scale(-1, 1);
          g.drawImage(actorImg, 0, 0, aw, ah);
        } else g.drawImage(actorImg, ax, ay, aw, ah);
        g.restore();
      }
      g.fillStyle = '#ffe7a3';
      g.font = '14px sans-serif';
      g.fillText(String(climbView.score), 12, 22);
    } else {
      var mix = skyMix(skyTime);
      var night = g.createLinearGradient(0, 0, 0, h);
      if (mix.day >= mix.night && mix.day >= mix.sunset) {
        night.addColorStop(0, '#4eb0f0');
        night.addColorStop(0.38, '#7ec8f4');
        night.addColorStop(0.74, '#c5ebc4');
        night.addColorStop(1, '#7dbe6a');
      } else if (mix.sunset >= mix.night) {
        night.addColorStop(0, '#3a2a6a');
        night.addColorStop(0.28, '#c45a6a');
        night.addColorStop(0.52, '#e8884a');
        night.addColorStop(0.72, '#f0b06a');
        night.addColorStop(1, '#6a3a78');
      } else {
        night.addColorStop(0, '#07162e');
        night.addColorStop(0.38, '#163e86');
        night.addColorStop(0.72, '#1a6a62');
        night.addColorStop(1, '#0c3a30');
      }
      g.fillStyle = night;
      g.fillRect(0, 0, w, h);
      var shotPic = mix.day >= mix.night && mix.day >= mix.sunset ? skyPics.day : (mix.sunset >= mix.night ? skyPics.sunset : skyPics.night);
      if (shotPic && shotPic.naturalWidth) {
        var scale = Math.max(w / shotPic.naturalWidth, h / shotPic.naturalHeight);
        var dw = shotPic.naturalWidth * scale;
        var dh = shotPic.naturalHeight * scale;
        g.drawImage(shotPic, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }
      function drawSkyShot(el, img) {
        if (!el || el.style.display === 'none' || !img || !img.naturalWidth) return;
        var bodyRect = el.getBoundingClientRect();
        g.drawImage(img, bodyRect.left, bodyRect.top, bodyRect.width, bodyRect.height);
      }
      drawSkyShot(sun, sunImg);
      drawSkyShot(moon, moonImg);
      if (canvas.width) g.drawImage(canvas, 0, 0, w, h);
      var kot = heroKot.classList.contains('show-meow') && meowImgEl.naturalWidth ? meowImgEl : (heroKot.classList.contains('show-blink') && blinkImg.naturalWidth ? blinkImg : standImg);
      if (kot.naturalWidth) g.drawImage(kot, (w - 110) / 2, h - 176, 110, 138);
      g.fillStyle = '#fff8e8';
      g.font = '22px sans-serif';
      g.textAlign = 'center';
      g.fillText(site.title || 'Котость', w / 2, 36);
      g.textAlign = 'left';
    }
    showShot(shot);
  }
  function maybeShot() {
    // В мини-игре ▲ и Прыжок нужны самой игре, иначе снимок срабатывает случайно.
    if (miniOn) return;
    if (held.up && held.jump) takeShot();
  }
  root.ownerDocument.addEventListener('keydown', function (event) {
    var code = keyCode(event);
    if (!code) return;
    if (root.dataset.phase === 'climb' || code === 'up' || code === 'jump') event.preventDefault();
    keyHeld[code] = true;
    refreshHeld();
    maybeShot();
  });
  root.ownerDocument.addEventListener('keyup', function (event) {
    var code = keyCode(event);
    if (!code) return;
    keyHeld[code] = false;
    refreshHeld();
  });
  view.addEventListener('resize', function () {
    fitSnow();
    domNaturalDirty = true;
    paintDomLayout();
    fitMachine();
    fitTitle();
  });
  paintDomLayout();
  view.requestAnimationFrame(function () {
    fitTitle();
    domNaturalDirty = true;
    paintDomLayout();
  });
  root.ownerDocument.addEventListener('visibilitychange', function () {
    if (root.ownerDocument.hidden) {
      skyClock = 0;
      lastSnowAt = 0;
      lastFieldAt = 0;
      drumsDSP.lastAt = 0;
    }
  });
  function mainLoop(now) {
    if (!root.isConnected) return;
    frameNow = now;
    if (root.ownerDocument.hidden) {
      view.requestAnimationFrame(mainLoop);
      return;
    }
    var t0 = prof.mark();
    skyTick(now);
    prof.end('skyTick', t0);
    t0 = prof.mark();
    snowFrame(now);
    prof.end('snowFrame', t0);
    if (root.dataset.phase === 'home') {
      t0 = prof.mark();
      homeFrame(now);
      prof.end('homeFrame', t0);
      if (!reduced) {
        t0 = prof.mark();
        fieldFrame(now);
        prof.end('fieldFrame', t0);
      }
      t0 = prof.mark();
      yardTick();
      prof.end('yardTick', t0);
    }
    if (site.preview && layoutEditMode) layoutFrame();
    if (site.preview && audioInspectLive) postAudioState(false);
    prof.frame(now);
    view.requestAnimationFrame(mainLoop);
  }
  fitSnow();
  prof.mount();
  view.requestAnimationFrame(mainLoop);
}
playSite(document.body, SITE);
