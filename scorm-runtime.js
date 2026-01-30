/* SCRuB Runtime v2.2 - multipage (no iframe) navigation + SCORM 1.2 tracking
   Goals:
   - Avoid iframe rendering issues (H5P compatibility)
   - Keep deterministic progress gating and explicit status reporting
   - Store progress in cmi.suspend_data
*/
(function(){
  'use strict';

  var Runtime = {};
  var API = null;
  var initialized = false;

  function findAPI(win){
    var tries = 0;
    while (win && !win.API && win.parent && win.parent !== win && tries < 500){
      tries++;
      win = win.parent;
    }
    return (win && win.API) ? win.API : null;
  }

  function getAPI(){
    if (API) return API;
    API = findAPI(window) || (window.opener ? findAPI(window.opener) : null);
    return API;
  }

  function initSCORM(){
    var api = getAPI();
    if (!api || initialized) return;
    try {
      initialized = (api.LMSInitialize("") === "true");
    } catch(e){}
    // Make sure lesson_status is never left empty
    try {
      var st = api.LMSGetValue("cmi.core.lesson_status");
      if (!st || st === "not attempted") {
        api.LMSSetValue("cmi.core.lesson_status", "incomplete");
        api.LMSCommit("");
      }
    } catch(e){}
  }

  function finishSCORM(){
    var api = getAPI();
    if (!api || !initialized) return;
    try { api.LMSCommit(""); } catch(e){}
    try { api.LMSFinish(""); } catch(e){}
    initialized = false;
  }

  function getSuspendData(){
    var api = getAPI();
    if (!api) return {};
    try {
      var raw = api.LMSGetValue("cmi.suspend_data") || "";
      if (!raw) return {};
      return JSON.parse(raw);
    } catch(e){
      return {};
    }
  }

  function setSuspendData(obj){
    var api = getAPI();
    if (!api) return;
    try {
      var raw = JSON.stringify(obj);
      // SCORM 1.2 suspend_data is typically limited (4096 chars). Keep it compact.
      if (raw.length > 3800){
        // Best effort: drop non-essential fields
        if (obj && obj.meta) delete obj.meta;
        raw = JSON.stringify(obj);
      }
      api.LMSSetValue("cmi.suspend_data", raw);
      api.LMSCommit("");
    } catch(e){}
  }

  function ensureState(modules){
    var state = getSuspendData();
    if (!state || typeof state !== "object") state = {};
    if (!state.v) state.v = "2.2";
    if (!Array.isArray(state.done)) state.done = [];
    if (typeof state.active !== "string") state.active = "";
    // Track module ids list (for resilience)
    if (!Array.isArray(state.mods)) state.mods = modules.slice(0);
    return state;
  }

  function isDone(state, moduleId){
    return state.done.indexOf(moduleId) >= 0;
  }

  function markDone(state, moduleId){
    if (!isDone(state, moduleId)){
      state.done.push(moduleId);
    }
  }

  function allCoreDone(state, modules){
    // Certificate is usually last; require all modules except certificate folder if present
    var last = modules[modules.length-1] || "";
    var require = modules.slice(0);
    return require.every(function(m){ return isDone(state, m); });
  }

  function setPassed(){
    var api = getAPI();
    if (!api) return;
    try { api.LMSSetValue("cmi.core.score.raw", "100"); } catch(e){}
    try { api.LMSSetValue("cmi.core.lesson_status", "passed"); } catch(e){}
    try { api.LMSCommit(""); } catch(e){}
  }

  Runtime.init = function(cfg){
    Runtime.cfg = cfg || {};
    initSCORM();
    var state = ensureState(Runtime.cfg.modules || []);
    setSuspendData(state);
  };

  Runtime.getState = function(){
    initSCORM();
    return ensureState((Runtime.cfg && Runtime.cfg.modules) ? Runtime.cfg.modules : []);
  };

  Runtime.setActive = function(moduleId){
    var state = Runtime.getState();
    state.active = moduleId;
    setSuspendData(state);
  };

  Runtime.completeModule = function(moduleId){
    var state = Runtime.getState();
    markDone(state, moduleId);
    state.active = "";
    setSuspendData(state);

    // If everything is done, explicitly set passed
    if (Runtime.cfg && Array.isArray(Runtime.cfg.modules) && state.done.length >= Runtime.cfg.modules.length){
      setPassed();
    }
  };

  Runtime.nextModule = function(currentId){
    var mods = (Runtime.cfg && Runtime.cfg.modules) ? Runtime.cfg.modules : [];
    var i = mods.indexOf(currentId);
    if (i < 0) return "";
    return mods[i+1] || "";
  };

  Runtime.prevModule = function(currentId){
    var mods = (Runtime.cfg && Runtime.cfg.modules) ? Runtime.cfg.modules : [];
    var i = mods.indexOf(currentId);
    if (i <= 0) return "";
    return mods[i-1] || "";
  };

  Runtime.isCertificate = function(moduleId){
    if (!moduleId) return false;
    if (/Zertifikat/i.test(moduleId)) return true;
    var mods = (Runtime.cfg && Runtime.cfg.modules) ? Runtime.cfg.modules : [];
    return mods.length && moduleId === mods[mods.length-1];
  };

  Runtime.allRequiredComplete = function(){
    var mods = (Runtime.cfg && Runtime.cfg.modules) ? Runtime.cfg.modules : [];
    var state = Runtime.getState();
    var done = state.done || [];
    // Required = all modules except certificate
    return mods.filter(function(m){ return !Runtime.isCertificate(m); })
               .every(function(m){ return done.indexOf(m) >= 0; });
  };

  Runtime.canOpen = function(moduleId){
    var mods = (Runtime.cfg && Runtime.cfg.modules) ? Runtime.cfg.modules : [];
    var idx = mods.indexOf(moduleId);
    if (idx < 0) return false;
    if (idx === 0) return true;

    var state = Runtime.getState();
    // Enforce that ALL previous modules are done
    for (var i=0;i<idx;i++){
      if (!isDone(state, mods[i])) return false;
    }

    // Certificate gating: require all required modules complete
    if (Runtime.isCertificate(moduleId)){
      return Runtime.allRequiredComplete();
    }
    return true;
  };

  Runtime.buildModuleHref = function(moduleId){
    return encodeURI(moduleId + "/index.html");
  };

  Runtime.finish = function(){
    finishSCORM();
  };

  window.ScrubRuntime = Runtime;
})();
