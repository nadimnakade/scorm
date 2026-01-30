// SCRuB H5P xAPI Bridge v1.1
(function(){
  'use strict';
  function safeVerb(statement){
    try{
      var v = statement && statement.verb ? statement.verb : null;
      if (!v) return '';
      if (typeof v.id === 'string') return v.id.split('/').pop();
      if (v.display) { var k = Object.keys(v.display)[0]; return (v.display[k] || ''); }
      return '';
    } catch(e){ return ''; }
  }
  function attach(){
    if (!window.H5P || !H5P.externalDispatcher || !H5P.externalDispatcher.on) return false;
    try{
      H5P.externalDispatcher.on('xAPI', function(event){
        try{
          var st = event && event.data && event.data.statement ? event.data.statement : null;
          if (!st) return;
          var verb = safeVerb(st);
          window.parent.postMessage({type:'SCRUB_H5P_XAPI', verb: verb, statement: st}, '*');
        } catch(e){}
      });
      return true;
    } catch(e){ return false; }
  }
  var tries = 0;
  var iv = setInterval(function(){
    tries++;
    if (attach() || tries > 120) clearInterval(iv);
  }, 250);
})();
