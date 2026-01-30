// SCRuB Nav v2.7.5 (v5 build) - countdown + always-working Back/Next + robust H5P xAPI completion
(function(){
  'use strict';

  // Minimum time on a module before "Weiter/Fertig" becomes clickable
  var MIN_SECONDS = 12;

  var INJECTED_CSS = `
    body { box-sizing: border-box; }
    #h5p-container, .h5p-container, .h5p-content, .h5p-iframe-wrapper, .h5p-iframe { box-sizing: border-box; }
    #h5p-container { padding-left: 24px; padding-right: 24px; }
    .h5p-container, .h5p-content { padding-left: 24px; padding-right: 24px; }
    html, body { overflow-x: hidden; }
  `;

  function byId(id){ return document.getElementById(id); }

  function injectCssOnce(){
    if (document.getElementById('SCRUB_PATCH_CSS')) return;
    var s = document.createElement('style');
    s.id = 'SCRUB_PATCH_CSS';
    s.type = 'text/css';
    s.appendChild(document.createTextNode(INJECTED_CSS));
    document.head.appendChild(s);
  }

  function ensureTopBar(){
    if (byId('SCRUB_BACK') && byId('SCRUB_NEXT')) return;

    var bar = document.createElement('div');
    bar.id = 'SCRUB_TOPBAR';
    bar.style.position = 'fixed';
    bar.style.top = '0';
    bar.style.left = '0';
    bar.style.right = '0';
    bar.style.height = '52px';
    bar.style.display = 'flex';
    bar.style.alignItems = 'center';
    bar.style.justifyContent = 'space-between';
    bar.style.padding = '0 16px';
    bar.style.background = '#003366';
    bar.style.color = '#fff';
    bar.style.zIndex = '99999';

    var title = document.createElement('div');
    title.textContent = document.title || 'Training';
    title.style.fontWeight = '700';

    var actions = document.createElement('div');

    var back = document.createElement('button');
    back.id = 'SCRUB_BACK';
    back.textContent = 'Zurück';
    back.style.marginRight = '10px';
    back.style.padding = '8px 14px';
    back.style.borderRadius = '6px';
    back.style.border = '1px solid rgba(255,255,255,.35)';
    back.style.background = 'transparent';
    back.style.color = '#fff';
    back.style.cursor = 'pointer';

    var next = document.createElement('button');
    next.id = 'SCRUB_NEXT';
    next.textContent = 'Weiter';
    next.style.padding = '8px 14px';
    next.style.borderRadius = '6px';
    next.style.border = '1px solid rgba(255,255,255,.35)';
    next.style.background = '#0b5aa8';
    next.style.color = '#fff';
    next.style.cursor = 'pointer';

    actions.appendChild(back);
    actions.appendChild(next);

    bar.appendChild(title);
    bar.appendChild(actions);
    document.body.appendChild(bar);

    document.documentElement.style.height = '100%';
    document.body.style.paddingTop = '52px';
  }

  function disable(btn){
    if (!btn) return;
    btn.disabled = true;
    btn.style.opacity = '0.55';
    btn.style.cursor = 'not-allowed';
  }
  function enable(btn){
    if (!btn) return;
    btn.disabled = false;
    btn.style.opacity = '1';
    btn.style.cursor = 'pointer';
  }

  function alertBlocked(){
    alert('Bitte schließen Sie dieses Modul/Quiz erfolgreich ab, bevor Sie fortfahren.');
  }

  function getActiveModule(){
    try {
      var st = window.ScrubRuntime && window.ScrubRuntime.getState ? window.ScrubRuntime.getState() : null;
      return (st && st.active) ? st.active : '';
    } catch(e){ return ''; }
  }

  function computePrevNext(){
    var active = getActiveModule();
    if (!active) return {prev:'', next:''};
    var prev = (window.ScrubRuntime && window.ScrubRuntime.prevModule) ? window.ScrubRuntime.prevModule(active) : '';
    var next = (window.ScrubRuntime && window.ScrubRuntime.nextModule) ? window.ScrubRuntime.nextModule(active) : '';
    return {prev: prev || '', next: next || ''};
  }

  function hasH5PIframe(){
    try{
      return !!document.querySelector('iframe.h5p-iframe, iframe[src*="h5p"]');
    } catch(e){ return false; }
  }

  function sendKeyToH5P(key){
    try{
      var iframe = document.querySelector('iframe.h5p-iframe, iframe[src*="h5p"]');
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.dispatchEvent(new KeyboardEvent('keydown', {key:key, bubbles:true}));
        iframe.contentWindow.dispatchEvent(new KeyboardEvent('keyup', {key:key, bubbles:true}));
        return true;
      }
    } catch(e){}
    try{
      document.dispatchEvent(new KeyboardEvent('keydown', {key:key, bubbles:true}));
      document.dispatchEvent(new KeyboardEvent('keyup', {key:key, bubbles:true}));
      return true;
    } catch(e){ return false; }
  }

  var __SCRUB_TIME_OK = false;

  function startCountdown(nextBtn, onDone){
    if (!nextBtn) return;
    if (MIN_SECONDS <= 0) { __SCRUB_TIME_OK = true; enable(nextBtn); if(onDone) onDone(); return; }

    disable(nextBtn);
    var original = nextBtn.getAttribute('data-original-text') || nextBtn.textContent || 'Weiter';
    nextBtn.setAttribute('data-original-text', original);

    var remaining = MIN_SECONDS;
    nextBtn.textContent = original + ' (' + remaining + 's)';

    var timer = setInterval(function(){
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(timer);
        nextBtn.textContent = original;
        enable(nextBtn);
        __SCRUB_TIME_OK = true;
        if (onDone) onDone();
      } else {
        nextBtn.textContent = original + ' (' + remaining + 's)';
      }
    }, 1000);
  }

  function canOpenModule(moduleId){
    try{
      if (!window.ScrubRuntime || !window.ScrubRuntime.canOpen) return true;
      return window.ScrubRuntime.canOpen(moduleId);
    } catch(e){ return true; }
  }

  function markDoneActive(){
    try{
      if (!window.ScrubRuntime || !window.ScrubRuntime.markDone) return;
      var active = getActiveModule();
      if (active) window.ScrubRuntime.markDone(active);
    } catch(e){}
  }

  function wireXapiListener(){
    window.addEventListener('message', function(ev){
      var data = ev && ev.data ? ev.data : null;
      if (!data || typeof data !== 'object') return;
      if (data.type !== 'SCRUB_H5P_XAPI') return;

      var verb = (data.verb || '').toLowerCase();
      var st = data.statement || null;

      var res = null;
      try { res = st && st.result ? st.result : null; } catch(e){ res = null; }

      var completion = false;
      try { completion = !!(res && (res.completion === true || res.success === true)); } catch(e){ completion = false; }

      var strong = (verb.indexOf('completed') >= 0 || verb.indexOf('passed') >= 0);
      var soft = (verb.indexOf('answered') >= 0 || verb.indexOf('progressed') >= 0 || verb.indexOf('interacted') >= 0);

      if (strong || (soft && completion)) {
        __SCRUB_TIME_OK = true;
        markDoneActive();
        var nextBtn = byId('SCRUB_NEXT');
        if (nextBtn && nextBtn.disabled) {
          if ((nextBtn.textContent || '').indexOf('(') === -1) enable(nextBtn);
        }
      }
    });
  }

  function goModule(moduleId){
    try{
      window.ScrubRuntime.setActive(moduleId);
      window.location.href = window.ScrubRuntime.buildModuleHref(moduleId);
    } catch(e){
      window.location.href = encodeURI(moduleId + '/index.html');
    }
  }

  function wireButtons(){
    var back = byId('SCRUB_BACK');
    var next = byId('SCRUB_NEXT');

    var pn = computePrevNext();

    // Label next
    next.textContent = pn.next ? 'Weiter' : 'Fertig';

    // Start countdown
    startCountdown(next);

    if (back) {
      back.onclick = function(){
        // If H5P iframe exists, prefer slide navigation. Otherwise always go previous module.
        if (hasH5PIframe()) {
          sendKeyToH5P('ArrowLeft');
          return;
        }
        var pn2 = computePrevNext();
        if (pn2.prev) goModule(pn2.prev);
      };
    }

    if (next) {
      next.onclick = function(){
        var pn2 = computePrevNext();

        if (!pn2.next) {
          try { if (__SCRUB_TIME_OK) markDoneActive(); } catch(e){}
          try { if (window.ScrubRuntime && window.ScrubRuntime.finish) window.ScrubRuntime.finish(); } catch(e){}
          return;
        }

        // Ensure current completion is written before gating check
        if (__SCRUB_TIME_OK) markDoneActive();

        // Gate next (certificate lock etc.)
        if (!canOpenModule(pn2.next)) {
          alertBlocked();
          return;
        }

        goModule(pn2.next);
      };
    }
  }

  function boot(){
    injectCssOnce();
    ensureTopBar();
    wireXapiListener();

    // Fail-safe: on leaving page, write done if time ok (helps LMS persistence)
    window.addEventListener('beforeunload', function(){
      try{ if (__SCRUB_TIME_OK) markDoneActive(); } catch(e){}
    });

    wireButtons();
  }

  // Bind on DOMContentLoaded + load (LMS safe)
  document.addEventListener('DOMContentLoaded', function(){ try{ boot(); } catch(e){} });
  window.addEventListener('load', function(){ try{ boot(); } catch(e){} });

})();
