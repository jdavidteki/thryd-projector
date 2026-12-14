/* minds.js - council of minds brain view (Jesuye 2026-12-13 "do everything!!"). Loads ONLY with ?minds=1; the live page is untouched without it.
   Reads data/minds.json: per mind its exact archive line, its safes as [[acronym]] title, and the state update (before -> after) that decided its pitch. */
(function(){
  if(!/(?:^|[?&])minds=1(?:&|$)/.test(location.search)) return;
  var box=document.createElement('div'); box.id='thryd-minds';
  box.style.cssText='position:fixed;right:10px;bottom:10px;width:min(560px,96vw);max-height:70vh;overflow:auto;z-index:99999;background:rgba(8,8,16,.92);color:#eee;font:12px/1.4 ui-monospace,Menlo,monospace;border:1px solid #444;border-radius:10px;padding:8px';
  document.body.appendChild(box);
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function rgb(m,a){var c=(m.temperament&&m.temperament.rgb)||[1,1,1];return 'rgba('+Math.round(c[0]*255)+','+Math.round(c[1]*255)+','+Math.round(c[2]*255)+','+a+')';}
  var sel=null, D=null, lastWin=null, firstJob=null;
  function brain(m){ /* neurons light as tweets fire; synapse lines glow; confidence = brightness */
    var n=m.neurons||[], W=150,H=60, s='<svg width="'+W+'" height="'+H+'" style="display:block">';
    var pts=n.map(function(x,i){var a=i/Math.max(1,n.length)*Math.PI*2;return [W/2+Math.cos(a)*60,H/2+Math.sin(a)*22,x];});
    var br=0.25+0.75*(m.confidence||0.5);
    pts.forEach(function(p,i){pts.forEach(function(q,j){if(j>i&&(p[2].fired||q[2].fired))s+='<line x1="'+p[0]+'" y1="'+p[1]+'" x2="'+q[0]+'" y2="'+q[1]+'" stroke="'+rgb(m,0.35*br)+'"/>';});});
    pts.forEach(function(p){s+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(p[2].seat?5:3)+'" fill="'+(p[2].fired?rgb(m,br):'#555')+'"><title>'+esc(p[2].text)+'</title></circle>';});
    return s+'</svg>';
  }
  function render(){
    if(!D) return;
    var h='<div style="display:flex;justify-content:space-between;color:#9cf"><b>🧠 council '+esc(D.job)+'</b><span>'+esc(D.chair&&D.chair.name)+' heard '+esc(D.chair&&D.chair.heard)+' pitches</span></div>';
    (D.minds||[]).forEach(function(m){
      var on=sel===m.slot, win=lastWin&&lastWin.indexOf(m.slot)>=0;
      h+='<div data-slot="'+m.slot+'" style="margin:6px 0;padding:6px;border-radius:8px;cursor:pointer;border:1px solid '+(win?'#fff':rgb(m,0.6))+';box-shadow:0 0 '+(win?24:Math.round(14*(m.confidence||0.5)))+'px '+rgb(m,win?1:0.5)+';opacity:'+(m.benched?0.45:1)+'">';
      h+='<div><b>'+esc(m.name)+'</b> → "<span style="color:#fff">'+esc(m.line)+'</span>" (<span style="color:#fc6">'+esc((m.safes||[]).map(function(g){return '[['+g.tag+']] '+g.title;}).join(', ')||m.safe_tag)+'</span>)</div>';
      var su=m.state_update||{};
      h+='<div style="color:#8f8">[[because]] '+esc(su.code||'')+': '+esc(su.before)+' → '+esc(su.after)+' ('+esc(su.job)+')</div>';
      h+='<div style="color:#aaa">score '+(+m.score).toFixed(2)+' · conf '+(+m.confidence).toFixed(2)+(m.sulking?' · sulking':'')+(m.benched?' · benched':'')+(m.allies&&m.allies.length?' · backs '+m.allies.join(','):'')+(m.cancels&&m.cancels.length?' · cancels '+m.cancels.join(','):'')+'</div>';
      if(on){ h+=brain(m)+'<div style="color:#cdf">🎥 '+esc(m.preview)+'</div>'; }
      h+='</div>';
    });
    if(D.chair&&D.chair.ruling) h+='<div style="color:#fc6">'+esc(D.chair.ruling)+'</div>';
    if(D.carried_by) h+='<div style="color:#c9f">carried this agenda: '+esc(D.carried_by.name)+' ('+esc(D.carried_by.seats)+' seats)</div>';
    var ls=D.last_seat, mir=ls&&D.mirror&&D.mirror[ls.job];
    if(mir){ h+='<div style="color:#9cf;margin-top:4px">🪞 MIRROR '+esc(ls.job)+': what the losing minds would have done</div>';
      mir.filter(function(x){return x.outcome!=='seated';}).forEach(function(x){h+='<div style="color:#aaa">mind_'+esc(x.slot)+' → "'+esc(x.line)+'" · '+esc(x.would_have)+'</div>';}); }
    box.innerHTML=h;
  }
  box.addEventListener('click',function(e){var t=e.target.closest('[data-slot]');if(t){sel=sel===t.dataset.slot?null:t.dataset.slot;render();}});
  box.addEventListener('mouseover',function(e){var t=e.target.closest('[data-slot]');if(t&&sel!==t.dataset.slot){sel=t.dataset.slot;render();}});
  function load(){fetch('data/minds.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json();}).then(function(j){
    if(D&&D.job!==j.job&&j.last_seat&&j.last_seat.winners){ lastWin=j.last_seat.winners; setTimeout(function(){lastWin=null;render();},8000); }   /* winner flares on seat */
    D=j;render();}).catch(function(){box.textContent='minds.json not available yet';});}
  load(); setInterval(load,30000);
})();