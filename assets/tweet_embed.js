// Official post embed for the speech bubble. The bubble only ever shows the
// official embed: the speaker label (.who), the archive line (.txt) and the
// link (.twlink) are never shown in any state. With no id, a purged post, or a
// widget that fails or times out, the bubble is hidden entirely (no fallback).
// The bubble only becomes visible (.on) once the embed has rendered.
// Never invent author, avatar, or metrics.
// A status id is a decimal string from the archive, never parsed out of prose.
(function(root){
  var HANDLE = 'notnotnotnotyn';
  var WIDGETS = 'https://platform.twitter.com/widgets.js';
  var READ_MS = 23000; // was 20000; +3000 so tweets stay 3s longer
  var EMBED_WIDTH = 250; // X clamps createTweet to >=250px; the box is 260x220

  function statusId(value){
    if(typeof value !== 'string') return '';
    var s = value.trim();
    if(!/^\d{1,22}$/.test(s)) return '';
    return s;
  }

  function postUrl(id){
    return 'https://x.com/' + HANDLE + '/status/' + id;
  }

  function deckRow(p){
    var row = {line: p && p.line, src: p && p.src, move: false};
    var id = statusId(p && p.id);
    if(id) row.id = id;
    if(p && p.purged === true) row.purged = true;
    return row;
  }

  function create(deps){
    deps = deps || {};
    var doc = deps.document || null;
    var twttr = deps.twttr || null;
    var timeoutMs = deps.timeoutMs == null ? 15000 : deps.timeoutMs;
    var readMs = deps.readMs == null ? READ_MS : deps.readMs;
    var loads = 0;
    var widgetsP = null;
    var seq = 0;

    function whenReady(tw){
      return new Promise(function(resolve){
        if(!tw){ resolve(null); return; }
        if(typeof tw.ready === 'function') tw.ready(function(api){ resolve(api || tw); });
        else resolve(tw);
      });
    }

    function loadWidgets(){
      if(widgetsP) return widgetsP;
      widgetsP = new Promise(function(resolve){
        var tw = twttr || root.twttr;
        if(tw && tw.widgets && tw.widgets.createTweet){ whenReady(tw).then(resolve); return; }
        if(!doc){ resolve(null); return; }
        var existing = doc.getElementById ? doc.getElementById('twitter-wjs') : null;
        if(existing){ existing.addEventListener('load', function(){ whenReady(twttr || root.twttr).then(resolve); }); existing.addEventListener('error', function(){ resolve(null); }); return; }
        loads += 1;
        var s = doc.createElement('script');
        s.id = 'twitter-wjs';
        s.src = WIDGETS;
        s.async = true;
        s.charset = 'utf-8';
        s.onload = function(){ whenReady(twttr || root.twttr).then(resolve); };
        s.onerror = function(){ resolve(null); };
        (doc.head || doc.body || doc.documentElement).appendChild(s);
      });
      return widgetsP;
    }

    function slotFor(host){
      var slot = host.querySelector('.twembed');
      if(!slot){
        slot = doc.createElement('div');
        slot.className = 'twembed';
        host.appendChild(slot);
      }
      return slot;
    }

    function clearSlot(host){
      var slot = host.querySelector && host.querySelector('.twembed');
      if(!slot) return;
      while(slot.firstChild) slot.removeChild(slot.firstChild);
    }

    function linkFor(host, id){
      var a = host.querySelector('.twlink');
      if(!id){
        if(a) a.remove();
        return;
      }
      if(!a){
        a = doc.createElement('a');
        a.className = 'twlink';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        host.appendChild(a);
      }
      var url = postUrl(id);
      a.href = url;
      a.textContent = url;
    }

    function chromeNodes(host){
      var out = [], sels = ['.who', '.txt', '.twlink'], i, el;
      if(!host || !host.querySelector) return out;
      for(i=0;i<sels.length;i++){
        el = host.querySelector(sels[i]);
        if(el) out.push(el);
      }
      return out;
    }

    function setChrome(host, show){
      var nodes = chromeNodes(host), i;
      for(i=0;i<nodes.length;i++) nodes[i].hidden = !show;
    }

    function blank(host){
      var n = host.querySelector && host.querySelector('.who'); if(n) n.textContent = '';
      n = host.querySelector && host.querySelector('.txt'); if(n) n.textContent = '';
    }

    // no archive fallback: hide the whole bubble and keep the chrome hidden
    function showArchive(host){
      host.classList.remove('embed-wait');
      host.classList.remove('embed-on');
      host.classList.remove('on');
      setChrome(host, false);
      blank(host);
    }

    function hideArchive(host){
      host.classList.add('embed-wait');
      host.classList.remove('embed-on');
      setChrome(host, false);
    }

    function arm(host, ms, my){
      clearTimeout(host._hide);
      host._hide = setTimeout(function(){
        if(host._tw !== my) return;
        host.classList.remove('on');
        showArchive(host);
        clearSlot(host);
      }, ms);
    }

    function mount(host, item, baseMs){
      var my = ++seq;
      host._tw = my;
      showArchive(host);
      clearSlot(host);
      linkFor(host, '');
      var id = statusId(item && item.id);
      var purged = !!(item && item.purged);
      if(!host._twStop){
        host._twStop = true;
        host.addEventListener('pointerdown', function(ev){ ev.stopPropagation(); });
        host.addEventListener('click', function(ev){ ev.stopPropagation(); });
      }
      if(!id || purged){
        clearTimeout(host._hide);
        return Promise.resolve({ok: false, reason: id ? 'purged' : 'no_id'});
      }
      hideArchive(host);
      linkFor(host, '');
      arm(host, readMs, my);
      var started = Date.now();
      var slot = slotFor(host);
      var target = doc.createElement('div');
      slot.appendChild(target);
      var settled = false;
      function finish(res){
        if(settled || host._tw !== my) return {ok: false, reason: 'stale'};
        settled = true;
        if(!res || !res.ok){
          showArchive(host);
          if(target.parentNode === slot) slot.removeChild(target);
          clearSlot(host);
          clearTimeout(host._hide);
          return {ok: false, reason: (res && res.reason) || 'unavailable'};
        }
        host.classList.remove('embed-wait');
        host.classList.add('embed-on');
        host.classList.add('on');
        setChrome(host, false);
        arm(host, readMs, my);
        try{ notePop(item, 'embed'); }catch(e){}
        return {ok: true, reason: 'embed'};
      }
      var timed = new Promise(function(resolve){
        setTimeout(function(){ resolve(finish({ok: false, reason: 'timeout'})); }, timeoutMs);
      });
      var attempt = loadWidgets().then(function(tw){
        if(host._tw !== my) return finish({ok: false, reason: 'stale'});
        if(!tw || !tw.widgets || typeof tw.widgets.createTweet !== 'function') return finish({ok: false, reason: 'unavailable'});
        return Promise.resolve(tw.widgets.createTweet(id, target, {
          dnt: true,
          theme: 'light',
          conversation: 'none',
          cards: 'hidden',
          width: EMBED_WIDTH
        })).then(function(el){
          if(host._tw !== my) return finish({ok: false, reason: 'stale'});
          if(!el) return finish({ok: false, reason: 'unavailable'});
          return finish({ok: true, reason: 'embed'});
        }, function(){ return finish({ok: false, reason: 'unavailable'}); });
      }).catch(function(){ return finish({ok: false, reason: 'unavailable'}); });
      return Promise.race([attempt, timed]);
    }

    function dismiss(host){
      if(!host) return;
      host._tw = ++seq;
      showArchive(host);
      clearSlot(host);
      linkFor(host, '');
      clearTimeout(host._hide);
    }

    return {mount: mount, dismiss: dismiss, loadCount: function(){ return loads; }, loads: function(){ return loads; }};
  }

  // v676: tell the sound credit (and anyone else) when a tweet actually pops on the projector.
  var popListeners = [];
  var recentPops = [];
  function notePop(item, reason){
    var rec = {id: statusId(item && item.id) || '', line: String((item && item.line) || ''), at: Date.now(), reason: reason || 'embed'};
    if(!rec.line && !rec.id) return rec;
    if(recentPops.length && recentPops[recentPops.length-1].id === rec.id && recentPops[recentPops.length-1].line === rec.line) return rec;
    recentPops.push(rec);
    if(recentPops.length > 8) recentPops = recentPops.slice(-8);
    for(var i = 0; i < popListeners.length; i++){ try{ popListeners[i](rec); }catch(e){} }
    try{ if(typeof CustomEvent === 'function' && typeof document !== 'undefined' && document.dispatchEvent) document.dispatchEvent(new CustomEvent('thryd-tweet-pop', {detail: rec})); }catch(e){}
    return rec;
  }
  var api = {create: create, statusId: statusId, postUrl: postUrl, deckRow: deckRow, HANDLE: HANDLE, WIDGETS: WIDGETS, EMBED_WIDTH: EMBED_WIDTH,
    onPop: function(fn){ if(typeof fn === 'function') popListeners.push(fn); return function(){ popListeners = popListeners.filter(function(f){ return f !== fn; }); }; },
    recentPops: function(){ return recentPops.slice(); },
    notePop: notePop};
  if(typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ThrydTweet = api;
  if(typeof document !== 'undefined'){
    var live = create({document: document, twttr: root.twttr});
    root.ThrydTweet.mount = function(host, item, baseMs){ return live.mount(host, item, baseMs); };
    root.ThrydTweet.dismiss = function(host){ return live.dismiss(host); };
  }
})(typeof window !== 'undefined' ? window : globalThis);
