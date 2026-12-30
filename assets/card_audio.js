/* v792 card audio + safes opened by text (Jesuye 30 Dec 2026 8:28 AM ET, staffroom:
   "I texted burna [[yvsfdl]], what should that do?? --- add more audio for the people crowd and video card").
   All sound is synthesized live with WebAudio (no recordings, no downloads).
   - Crowd card (#crowdcard): a live crowd bed (filtered noise murmur + soft voice-like formant tones) that swells with
     activity; cheers when a pick lands (open card changes) and when a prophecy fires; short gasps now and then;
     a chant built from the current setting's words (Burna world at the Shrine: "Giants!" / "africariyoki");
     a laughter wave when a [[safe]] like [[yvsfdl]] is opened by text (data/safe_texts.json crowd_audio).
   - Video card (#videocard): ambient room tone under each item that matches its set (shrine/club crowd, studio hum,
     street, market, beach, station, room), with a soft spot sound (whoosh + tap) on every transition.
   - Rules: starts only after a user gesture; silent while sound is off (thryd_mute '1' / thryd_sound 'off') and while the
     tab is hidden; follows the music level; ducks under Yoki / music and while a voice (speechSynthesis) speaks.
   - Safes opened by text: data/safe_texts.json objects show on the live stage as a labelled chip ([[yvsfdl]]) placed by
     the live agenda's pin when it has one, otherwise at a fixed spot on the stage, with its place in the label.
   ?cardaudio=0 turns the audio off; ?cardaudiotest=1 exposes window.thrydCardAudio for checks. */
(function(){
'use strict';
if(window.__thrydCardAudio) return; window.__thrydCardAudio=1;
if(/(?:^|[?&])cardaudio=0(?:&|$)/.test(location.search)) return;

var AC=null, master=null, crowdBus=null, videoBus=null, noiseBuf=null;
var gesture=false, started=false;
var safeData=null, liveTime=null, pins=null;
var crowdLevel=0.0, activity=0.15;

function ls(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function soundOff(){
  var m=ls('thryd_mute'), s=ls('thryd_sound');
  if(s==='off') return true;
  if(m==='1') return true;
  if(m===null && (s===null)) return true;   // default is sound off until the listener turns it on
  return false;
}
function musicOn(){
  try{ var st=window.thrydSound&&thrydSound.state&&thrydSound.state(); if(!st) return false;
    var modes=(st.modes||[]).concat([st.mode]);
    return !!(st.want && !st.muted && modes.some(function(x){ return x && x!=='off'; })); }catch(e){ return false; }
}
function yokiOn(){
  try{ var st=window.thrydSound&&thrydSound.state&&thrydSound.state();
    return !!(st && st.want && !st.muted && (st.mode==='yoki' || (st.modes||[]).indexOf('yoki')>=0)); }catch(e){ return false; }
}
function voiceOn(){ try{ return !!(window.speechSynthesis && speechSynthesis.speaking); }catch(e){ return false; } }

function ensureCtx(){
  if(AC) return AC;
  var C=window.AudioContext||window.webkitAudioContext; if(!C) return null;
  AC=new C();
  master=AC.createGain(); master.gain.value=0; master.connect(AC.destination);
  crowdBus=AC.createGain(); crowdBus.gain.value=0.9; crowdBus.connect(master);
  videoBus=AC.createGain(); videoBus.gain.value=0.8; videoBus.connect(master);
  var n=AC.sampleRate*2, b=AC.createBuffer(1,n,AC.sampleRate), d=b.getChannelData(0);
  for(var i=0;i<n;i++) d[i]=Math.random()*2-1;
  noiseBuf=b;
  return AC;
}
function noise(loop){ var s=AC.createBufferSource(); s.buffer=noiseBuf; s.loop=loop!==false; return s; }

function targetGain(){
  if(!gesture || soundOff() || document.hidden) return 0;
  var g=0.22;
  if(musicOn()) g*=0.45;          // duck under Yoki / music
  if(voiceOn()) g*=0.3;           // duck under a speaking voice
  return g;
}
function applyGain(){
  if(!AC) return;
  var t=targetGain();
  try{ master.gain.cancelScheduledValues(AC.currentTime); master.gain.setTargetAtTime(t, AC.currentTime, 0.4); }catch(e){ master.gain.value=t; }
}

// ---------------- crowd bed ----------------
var bed=null;
function startBed(){
  if(bed || !AC) return;
  var src=noise(); src.playbackRate.value=0.8;
  var bp=AC.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=620; bp.Q.value=0.7;
  var lp=AC.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1800;
  var g=AC.createGain(); g.gain.value=0.16;
  // slow swell
  var lfo=AC.createOscillator(); lfo.frequency.value=0.07; var lg=AC.createGain(); lg.gain.value=0.05;
  lfo.connect(lg).connect(g.gain); lfo.start();
  src.connect(bp).connect(lp).connect(g).connect(crowdBus); src.start();
  // voice-like murmur: a few quiet formant tones drifting
  var voices=[];
  [180, 240, 310].forEach(function(f,i){
    var o=AC.createOscillator(); o.type='sawtooth'; o.frequency.value=f;
    var fm=AC.createBiquadFilter(); fm.type='bandpass'; fm.frequency.value=[700,1100,1500][i]; fm.Q.value=4;
    var vg=AC.createGain(); vg.gain.value=0.0;
    var trem=AC.createOscillator(); trem.frequency.value=2.5+i*0.9; var tg=AC.createGain(); tg.gain.value=0.006;
    trem.connect(tg).connect(vg.gain); trem.start();
    o.connect(fm).connect(vg).connect(crowdBus); o.start();
    voices.push({o:o,g:vg});
  });
  bed={src:src,g:g,voices:voices};
}
function swell(amount, secs){
  if(!bed) return;
  activity=Math.min(1, activity+amount);
  try{ bed.g.gain.setTargetAtTime(0.12+0.22*activity, AC.currentTime, 0.3);
       bed.voices.forEach(function(v){ v.g.gain.setTargetAtTime(0.004+0.012*activity, AC.currentTime, 0.4); }); }catch(e){}
  setTimeout(function(){ activity=Math.max(0.15, activity-amount*0.7); try{ bed.g.gain.setTargetAtTime(0.12+0.22*activity, AC.currentTime, 1.5);}catch(e){} }, (secs||3)*1000);
}
function audible(){ return !!(AC && gesture && !soundOff() && !document.hidden); }

function cheer(strength){
  if(!audible()) return; startBed();
  var t=AC.currentTime, dur=1.6+(strength||0)*0.6;
  var src=noise(); var bp=AC.createBiquadFilter(); bp.type='bandpass'; bp.Q.value=0.9;
  bp.frequency.setValueAtTime(700,t); bp.frequency.linearRampToValueAtTime(1900,t+0.35); bp.frequency.linearRampToValueAtTime(900,t+dur);
  var g=AC.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.32+(strength||0)*0.1,t+0.25); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  src.connect(bp).connect(g).connect(crowdBus); src.start(t); src.stop(t+dur+0.1);
  // whistles
  for(var i=0;i<2;i++){ var o=AC.createOscillator(); o.type='sine'; var s0=t+0.2+i*0.35;
    o.frequency.setValueAtTime(1800+i*300,s0); o.frequency.linearRampToValueAtTime(2600+i*200,s0+0.18); o.frequency.linearRampToValueAtTime(2100,s0+0.4);
    var og=AC.createGain(); og.gain.setValueAtTime(0.0001,s0); og.gain.exponentialRampToValueAtTime(0.025,s0+0.05); og.gain.exponentialRampToValueAtTime(0.0001,s0+0.45);
    o.connect(og).connect(crowdBus); o.start(s0); o.stop(s0+0.5); }
  swell(0.5, 3);
  lastEvent='cheer';
}
function gasp(){
  if(!audible()) return; startBed();
  var t=AC.currentTime, dur=0.9;
  var src=noise(); var bp=AC.createBiquadFilter(); bp.type='bandpass'; bp.Q.value=1.2;
  bp.frequency.setValueAtTime(900,t); bp.frequency.exponentialRampToValueAtTime(2400,t+0.35);
  var g=AC.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.18,t+0.3); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  src.connect(bp).connect(g).connect(crowdBus); src.start(t); src.stop(t+dur+0.05);
  lastEvent='gasp';
}
function shout(t, f0, len, vol){
  var o=AC.createOscillator(); o.type='sawtooth';
  o.frequency.setValueAtTime(f0,t); o.frequency.linearRampToValueAtTime(f0*1.06,t+len*0.5); o.frequency.linearRampToValueAtTime(f0*0.94,t+len);
  var out=AC.createGain(); out.gain.setValueAtTime(0.0001,t); out.gain.exponentialRampToValueAtTime(vol,t+0.06); out.gain.setValueAtTime(vol,t+len*0.7); out.gain.exponentialRampToValueAtTime(0.0001,t+len);
  [650, 1200, 2500].forEach(function(ff,i){ var bp=AC.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=ff; bp.Q.value=5;
    var gg=AC.createGain(); gg.gain.value=[1,0.6,0.25][i]; o.connect(bp).connect(gg).connect(out); });
  // a few detuned copies = many voices
  [-7, 9].forEach(function(dt){ var o2=AC.createOscillator(); o2.type='sawtooth'; o2.frequency.value=f0; o2.detune.value=dt*3;
    var bp=AC.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=800; bp.Q.value=3; var gg=AC.createGain(); gg.gain.value=0.5;
    o2.connect(bp).connect(gg).connect(out); o2.start(t); o2.stop(t+len+0.05); });
  out.connect(crowdBus); o.start(t); o.stop(t+len+0.05);
}
function settingWords(){
  var fork = safeData && (safeData.opens||[]).some(function(o){ return o.run===((liveTime&&liveTime.run)||''); });
  var place = (liveTime && liveTime.place) || '';
  var burna = !!(safeData && (safeData.opens||[]).some(function(o){ return /burna/.test(o.entity||''); })) || /shrine/i.test(place);
  if(burna) return {words:['Giants','africariyoki'], burna:true};
  return {words:[place||'ayyo'], burna:false};
}
function chant(){
  if(!audible()) return; startBed();
  var t=AC.currentTime+0.05, w=settingWords();
  if(w.burna){
    // "Gi-ants!" twice, then "a-fri-ca-ri-yo-ki"
    shout(t, 196, 0.28, 0.05); shout(t+0.3, 175, 0.5, 0.06);
    shout(t+1.1, 196, 0.28, 0.05); shout(t+1.4, 175, 0.5, 0.06);
    var base=t+2.3; [220,247,262,247,220,196].forEach(function(f,i){ shout(base+i*0.27, f, 0.24, 0.045); });
  } else {
    shout(t, 196, 0.4, 0.05); shout(t+0.5, 220, 0.5, 0.05);
  }
  swell(0.35, 4);
  lastEvent='chant:'+w.words.join('/');
}
function laughOne(t, f0, n, vol){
  for(var i=0;i<n;i++){
    var s=t+i*(0.13+Math.random()*0.04), len=0.09;
    var o=AC.createOscillator(); o.type='sawtooth'; o.frequency.setValueAtTime(f0*(1-i*0.03), s); o.frequency.exponentialRampToValueAtTime(f0*0.8, s+len);
    var bp=AC.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=900+Math.random()*500; bp.Q.value=3;
    var g=AC.createGain(); g.gain.setValueAtTime(0.0001,s); g.gain.exponentialRampToValueAtTime(vol, s+0.02); g.gain.exponentialRampToValueAtTime(0.0001, s+len);
    o.connect(bp).connect(g).connect(crowdBus); o.start(s); o.stop(s+len+0.02);
  }
}
function laughterWave(){
  if(!audible()){ pendingLaugh=true; return; }
  startBed();
  var t=AC.currentTime+0.1;
  for(var k=0;k<14;k++){
    var s=t+Math.pow(k/14,0.8)*3.2+Math.random()*0.2;
    laughOne(s, 150+Math.random()*220, 4+Math.floor(Math.random()*5), 0.035+Math.random()*0.02);
  }
  swell(0.8, 5);
  setTimeout(function(){ cheer(0.6); }, 3800);
  lastEvent='laughter_wave';
}
var pendingLaugh=false, lastEvent=null;

// ---------------- video card ambience ----------------
var amb=null, ambKind=null, lastItem=null;
function setOf(card){
  var it=(card && card.dataset && card.dataset.item) || '';
  var label=((card && (card.getAttribute('aria-label')||''))+' '+it).toLowerCase();
  var tags=[];
  try{ var cc=window.thrydCrowdCard; if(cc && /^crowd|^clip/.test(it)===false){ /* crowd clips carry tags */ } }catch(e){}
  try{
    var cc2=window.thrydCrowdCard;
    if(cc2 && cc2.pool){ var hit=(cc2.pool()||[]).find(function(c){ return c && (it.indexOf(c.id)>=0 || (c.file && card.querySelector('video') && (card.querySelector('video').currentSrc||'').indexOf(c.id)>=0)); }); if(hit) tags=hit.tags||[]; }
  }catch(e){}
  var s=(label+' '+tags.join(' ')).toLowerCase();
  var burna = !!(safeData && (safeData.opens||[]).some(function(o){ return /burna/.test(o.entity||''); }));
  if(/shrine|concert|stage|crowd|club|carnival|festival|parade/.test(s)) return 'crowd';
  if(/studio|hum|record/.test(s)) return 'studio';
  if(/beach|sea|ocean|coast/.test(s)) return 'beach';
  if(/market|mall|plaza/.test(s)) return 'market';
  if(/station|transit|train/.test(s)) return 'station';
  if(/street|lagos|africa|road/.test(s)) return 'street';
  if(/^live:/.test(it)) return burna && /run-0e8c/.test(it) ? 'crowd' : 'room';
  return 'room';
}
function stopAmb(){
  if(!amb) return;
  var a=amb; amb=null;
  try{ a.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.25); }catch(e){}
  setTimeout(function(){ (a.nodes||[]).forEach(function(n){ try{ n.stop(); }catch(e){} }); try{ a.g.disconnect(); }catch(e){} }, 1200);
}
function startAmb(kind){
  if(!AC) return;
  stopAmb();
  var g=AC.createGain(); g.gain.value=0.0001; g.connect(videoBus);
  var nodes=[];
  function nz(type, freq, q, vol, rate){ var s=noise(); if(rate) s.playbackRate.value=rate; var f=AC.createBiquadFilter(); f.type=type; f.frequency.value=freq; if(q) f.Q.value=q;
    var gg=AC.createGain(); gg.gain.value=vol; s.connect(f).connect(gg).connect(g); s.start(); nodes.push(s); return {f:f,g:gg}; }
  function tone(freq, vol, type){ var o=AC.createOscillator(); o.type=type||'sine'; o.frequency.value=freq; var gg=AC.createGain(); gg.gain.value=vol; o.connect(gg).connect(g); o.start(); nodes.push(o); return o; }
  if(kind==='crowd'){ nz('bandpass', 700, 0.6, 0.22, 0.9); nz('lowpass', 300, 0, 0.12); }
  else if(kind==='studio'){ tone(60, 0.05); tone(120, 0.02); nz('lowpass', 200, 0, 0.04); }
  else if(kind==='street'){ nz('lowpass', 420, 0, 0.2, 0.7); nz('bandpass', 1400, 1.5, 0.03); }
  else if(kind==='market'){ nz('bandpass', 800, 0.5, 0.2, 0.9); nz('bandpass', 1800, 2, 0.04); }
  else if(kind==='beach'){ var w=nz('lowpass', 600, 0, 0.22, 0.6); var lfo=AC.createOscillator(); lfo.frequency.value=0.12; var lg=AC.createGain(); lg.gain.value=0.12; lfo.connect(lg).connect(w.g.gain); lfo.start(); nodes.push(lfo); }
  else if(kind==='station'){ nz('lowpass', 500, 0, 0.16, 0.8); tone(1800, 0.004); }
  else { nz('lowpass', 260, 0, 0.1); tone(100, 0.012); }   // room tone
  try{ g.gain.setTargetAtTime(0.5, AC.currentTime, 0.6); }catch(e){}
  amb={g:g,nodes:nodes,kind:kind}; ambKind=kind;
}
function spot(){
  if(!audible()) return;
  var t=AC.currentTime;
  var s=noise(false); var bp=AC.createBiquadFilter(); bp.type='bandpass'; bp.Q.value=1.1;
  bp.frequency.setValueAtTime(400,t); bp.frequency.exponentialRampToValueAtTime(2800,t+0.28);
  var g=AC.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.12,t+0.12); g.gain.exponentialRampToValueAtTime(0.0001,t+0.4);
  s.connect(bp).connect(g).connect(videoBus); s.start(t); s.stop(t+0.45);
  var o=AC.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(320,t+0.3); o.frequency.exponentialRampToValueAtTime(160,t+0.42);
  var og=AC.createGain(); og.gain.setValueAtTime(0.0001,t+0.3); og.gain.exponentialRampToValueAtTime(0.05,t+0.32); og.gain.exponentialRampToValueAtTime(0.0001,t+0.45);
  o.connect(og).connect(videoBus); o.start(t+0.3); o.stop(t+0.47);
}
function videoTick(){
  var card=document.getElementById('videocard');
  if(!card || card.hidden){ return; }
  var it=card.dataset.item||'';
  if(it===lastItem) return;
  var first=lastItem===null;
  lastItem=it;
  var kind=setOf(card);
  if(!audible()){ ambKind=kind; return; }
  if(!first) spot();
  if(kind!==ambKind || !amb) startAmb(kind);
}

// ---------------- picks / prophecy / safe opens ----------------
var openKey=null;
function pollOpen(){
  fetch('data/open_card.json?t='+Date.now(),{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; }).then(function(d){
    if(!d) return;
    var k=(d.run||'')+'|'+(d.job||d.card||'')+'|'+(d.open?'1':'0');
    if(openKey!==null && k!==openKey && !d.open){ cheer(0.5); }
    else if(openKey!==null && k!==openKey){ swell(0.25, 2); }
    openKey=k;
  }).catch(function(){});
}
addEventListener('thryd-prophecy-fulfilled', function(){ gasp(); setTimeout(function(){ cheer(1); }, 700); });

var playedKey='thryd_safe_audio_played_v1';
function played(){ try{ return JSON.parse(localStorage.getItem(playedKey)||'{}')||{}; }catch(e){ return {}; } }
function loadSafe(){
  return fetch('data/safe_texts.json?t='+Date.now(),{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; }).then(function(d){
    if(!d) return;
    safeData=d;
    renderSafeObjects();
    var p=played(), changed=false;
    (d.opens||[]).forEach(function(o){
      if(o.crowd_audio!=='laughter_wave' || p[o.id]) return;
      var at=Date.parse(o.at||'')||0;
      p[o.id]=Date.now(); changed=true;
      if(Date.now()-at < 6*3600*1000){ laughterWave(); }
    });
    if(changed){ try{ localStorage.setItem(playedKey, JSON.stringify(p)); }catch(e){} }
  }).catch(function(){});
}
function loadLive(){
  fetch('data/live_time.json?t='+Date.now(),{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; }).then(function(d){ if(d) liveTime=d; }).catch(function(){});
}

// ---------------- safe objects on the stage ----------------
function css(){
  if(document.getElementById('safe-obj-css')) return;
  var st=document.createElement('style'); st.id='safe-obj-css';
  st.textContent='.safe-obj{position:fixed;z-index:11;display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:auto;cursor:pointer;touch-action:none;'+
    'font:700 12px/1.1 system-ui,-apple-system,sans-serif;color:#1b1206;animation:safeBob 4.6s ease-in-out infinite}'+
    '.safe-obj .box{padding:6px 9px;border-radius:7px;background:linear-gradient(160deg,#ffe29a,#f6b93b 60%,#d98c12);border:1.5px solid #8a5a06;'+
    'box-shadow:0 3px 10px #0008, inset 0 0 0 2px #fff3c4;letter-spacing:.01em}'+
    '.safe-obj .where{font:600 9.5px/1.1 system-ui,sans-serif;color:#fff;background:#0009;padding:2px 5px;border-radius:5px;white-space:nowrap;max-width:150px;overflow:hidden;text-overflow:ellipsis}'+
    '.safe-obj .lines{display:none;margin-top:3px;max-width:220px;background:#fffffff2;color:#1b1206;border-radius:7px;padding:6px 8px;font:500 10.5px/1.35 system-ui,sans-serif;box-shadow:0 4px 14px #0009}'+
    '.safe-obj.open .lines{display:block}.safe-obj .lines a{color:#7a4a00}'+
    '@keyframes safeBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}@media (prefers-reduced-motion:reduce){.safe-obj{animation:none}}'+
    'body.stage-replay .safe-obj,body.cerebro .safe-obj,body.lovemap .safe-obj{display:none}';
  document.head.appendChild(st);
}
function renderSafeObjects(){
  if(!safeData) return;
  css();
  var run=(liveTime && liveTime.run) || null;
  if(!run) return;   // wait until the live agenda is known, so a safe never shows on another world
  document.querySelectorAll('.safe-obj').forEach(function(el){ el.style.display = el.dataset.run && el.dataset.run!==run ? 'none' : ''; });
  (safeData.objects||[]).forEach(function(o, i){
    if(o.run && o.run!==run) return;
    var id='safe-obj-'+String(o.id||i).replace(/[^\w-]/g,'');
    var el=document.getElementById(id);
    if(!el){
      el=document.createElement('div'); el.id=id; el.className='safe-obj'; el.dataset.run=o.run||''; el.setAttribute('role','group');
      var box=document.createElement('div'); box.className='box'; box.textContent='🔐 '+o.name; el.appendChild(box);
      var wh=document.createElement('div'); wh.className='where'; wh.textContent=[o.place, o.near].filter(Boolean).join(', '); el.appendChild(wh);
      var ln=document.createElement('div'); ln.className='lines';
      var open=(safeData.opens||[]).find(function(x){ return x.run===o.run && x.safe===o.name; });
      ((open && open.lines)||[]).forEach(function(l){
        var q=document.createElement('div'); q.textContent='“'+l.line+'” ';
        if(l.source){ var a=document.createElement('a'); a.href=l.source; a.target='_blank'; a.rel='noopener'; a.textContent=l.kind==='tweet'?'tweet':'medium'; q.appendChild(a); }
        ln.appendChild(q);
      });
      el.appendChild(ln);
      el.addEventListener('click', function(){ el.classList.toggle('open'); });
      document.body.appendChild(el);
      var phone=innerWidth<640;
      el.style.left=(phone? 10 : 18)+'px';
      el.style.top=Math.round(innerHeight*(phone?0.56:0.6))+(i*64)+'px';
    }
  });
}

// ---------------- lifecycle ----------------
function onGesture(){
  gesture=true;
  var c=ensureCtx(); if(!c) return;
  if(c.state==='suspended'){ try{ c.resume(); }catch(e){} }
  if(!started){ started=true; startBed(); }
  applyGain();
  if(pendingLaugh){ pendingLaugh=false; laughterWave(); }
  videoTick();
  if(!amb && ambKind && audible()) startAmb(ambKind);
}
['pointerdown','touchstart','keydown','click'].forEach(function(ev){ addEventListener(ev, onGesture, {capture:true, passive:true}); });

// chant every so often, small swell / gasp at random, only while audible
var nextChant=Date.now()+25000;
setInterval(function(){
  applyGain();
  if(!audible()) return;
  startBed();
  if(Date.now()>nextChant){ nextChant=Date.now()+55000+Math.random()*50000; if(Math.random()<0.35) gasp(); else chant(); }
  else if(Math.random()<0.25) swell(0.2, 2);
}, 6000);
setInterval(videoTick, 1200);
setInterval(pollOpen, 15000);
setInterval(loadSafe, 30000);
document.addEventListener('visibilitychange', function(){ applyGain(); if(document.hidden) stopAmb(); else if(ambKind && audible()) startAmb(ambKind); });
addEventListener('storage', applyGain);
setTimeout(function(){ loadLive(); loadSafe(); pollOpen(); }, 2500);


// ---------------- v793: the archive drives the crowd (Jesuye 30 Dec 2026 9:59 AM ET) ----------------
// The live agenda's newest seated lines (data/open_card.json last_seat, story/yoki_pulse.json singing lines) decide which crowd
// layer plays (murmur, cheer, gasp, chant, laugh wave, silence), how strong, how long and when. The lines set weights and ranges;
// a crypto draw picks inside them. Between songs, in Yoki's archive gap (thryd-yoki-gap), the room is quiet except that the crowd
// may react at low volume. Same safety as before: gesture-gated, off by default, ducks under Yoki and voices, ?cardaudio=0 off,
// and the laughter wave for a [[safe]] still plays at most once per browser per trigger.
var crowdPlanLog=[], lastSeatKey=null, philC=null, gapActive=false, crowdTimers=[];
function crnd(n){ try{ var u=new Uint32Array(1); crypto.getRandomValues(u); return u[0]/4294967296*(n==null?1:n); }catch(e){ return Math.random()*(n==null?1:n); } }
function crowdSignals(lines){
  var s=(lines||[]).join(' \n '), emo=s.match(/\p{Extended_Pictographic}/gu)||[];
  return {text:s, words:(s.match(/[\p{L}\p{N}']+/gu)||[]).length,
    q:(s.match(/\?/g)||[]).length, bang:(s.match(/!/g)||[]).length, dots:(s.match(/\.{2,}|…/g)||[]).length,
    safes:(s.match(/\[\[[^\]]+\]\]/g)||[]).length,
    laugh:emo.filter(function(e){return /🤣|😂|😆/.test(e);}).length + (/\b(lol|lmao|haha+|laugh\w*|joke|funny|chuckle)\b/i.test(s)?1:0),
    cry:emo.filter(function(e){return /😭|😢|🥺|💔|😔/.test(e);}).length + (/\b(cry\w*|tears?|sad|grief|lonely|heartbreak)\b/i.test(s)?1:0),
    shock:emo.filter(function(e){return /😱|😨|😲|⚰️|💀/.test(e);}).length + (/\b(fear|afraid|scared|shock\w*|wahala|danger|dead)\b/i.test(s)?1:0),
    cheer:emo.filter(function(e){return /🔥|🎉|🥳|👏|🙌/.test(e);}).length + (/\b(win|won|great|proud|giant|celebrate|party|dance)\b/i.test(s)?1:0),
    quiet:/\b(quiet|silence|silent|hush|sleep|alone|still)\b/i.test(s)?1:0};
}
var LAYERS=['murmur','cheer','gasp','chant','laugh','silence'];
function crowdWeights(sig, phil){
  var w={murmur:1.6, cheer:0.8, gasp:0.6, chant:0.6, laugh:0.4, silence:0.5};
  if(sig.laugh) w.laugh+=2.2;
  if(sig.cheer||sig.bang) w.cheer+=1.2+0.4*Math.min(2,sig.bang);
  if(sig.q) w.gasp+=0.8;
  if(sig.shock) w.gasp+=1.4;
  if(sig.cry){ w.silence+=1.2; w.murmur+=0.6; }
  if(sig.quiet||sig.dots){ w.silence+=1.0; w.murmur+=0.5; }
  if(sig.safes) w.chant+=0.8;
  if(phil){ var p=String(phil).toLowerCase();
    if(/celebrat|party|joy/.test(p)){ w.cheer+=0.8; w.chant+=0.5; }
    if(/heartbreak|grief|endurance/.test(p)){ w.silence+=0.6; w.murmur+=0.4; }
    if(/outsider|ancestor|pan-african|bigness/.test(p)) w.chant+=0.6; }
  return w;
}
function pickLayer(w){ var t=0; LAYERS.forEach(function(k){ t+=Math.max(0,w[k]); }); var x=crnd(t);
  for(var i=0;i<LAYERS.length;i++){ x-=Math.max(0,w[LAYERS[i]]); if(x<0) return LAYERS[i]; } return 'murmur'; }
function crowdPlan(lines, opts){
  opts=opts||{};
  var sig=crowdSignals(lines), phil=null;
  if(philC && philC.archives){ var hay=sig.text.toLowerCase()+' '+String(opts.agendaText||'').toLowerCase();
    philC.archives.forEach(function(a){ if((a.match||[]).some(function(m){ return hay.indexOf(String(m).toLowerCase())>=0; })){
      var th=a.themes||[]; if(th.length){ var t=th[Math.floor(crnd(th.length))]; phil=t.name+' '+(t.mood||'')+' '+t.id; } } }); }
  var w=crowdWeights(sig, phil), layer=pickLayer(w);
  var base=0.25+0.08*Math.min(3,sig.bang)+0.1*Math.min(2,sig.laugh+sig.cheer)+0.05*Math.min(4,sig.safes)+(sig.words>30?0.1:0);
  if(sig.cry||sig.quiet) base-=0.15;
  var intensity=Math.max(0.1, Math.min(0.75, base + (crnd(0.2)-0.1)));
  if(opts.inGap) intensity=Math.min(intensity, 0.4);
  var dRange = layer==='silence' ? [4,10] : layer==='murmur' ? [5,14] : layer==='chant' ? [3,7] : [2,5];
  if(sig.dots) dRange=[dRange[0]+2, dRange[1]+4];
  var duration=Math.round((dRange[0]+crnd(dRange[1]-dRange[0]))*10)/10;
  var tRange = opts.inGap ? [1, Math.max(2, Math.min(6, (opts.gapSeconds||10)-3))] : (sig.bang||sig.laugh ? [0.5,3] : [2,9]);
  var delay=Math.round((tRange[0]+crnd(tRange[1]-tRange[0]))*10)/10;
  var total=0; LAYERS.forEach(function(k){ total+=w[k]; });
  var why=(lines&&lines.length?'seated lines':'no seated line')+' → '+layer+', intensity '+intensity.toFixed(2)+', '+duration+'s, after '+delay+'s'
    +(opts.inGap?' (in the gap between songs, kept low)':'')+' · drew '+layer+' at '+Math.round(100*w[layer]/total)+'%';
  var plan={layer:layer, intensity:+intensity.toFixed(2), duration:duration, delay:delay, inGap:!!opts.inGap, why:why, at:new Date().toISOString(),
    weights:Object.fromEntries(LAYERS.map(function(k){ return [k, Math.round(100*w[k]/total)/100]; }))};
  crowdPlanLog.push(plan); if(crowdPlanLog.length>60) crowdPlanLog.shift();
  return plan;
}
function crowdSilence(secs){
  if(!bed) return;
  try{ bed.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.6); bed.voices.forEach(function(v){ v.g.gain.setTargetAtTime(0, AC.currentTime, 0.6); }); }catch(e){}
  crowdTimers.push(setTimeout(function(){ try{ bed.g.gain.setTargetAtTime(0.12+0.22*activity, AC.currentTime, 1.5); }catch(e){} }, secs*1000));
}
function crowdMurmur(intensity, secs){ startBed(); swell(0.15+0.5*intensity, secs); }
function playCrowdPlan(plan){
  crowdTimers.push(setTimeout(function(){
    if(!audible()) return;
    var save=crowdBus?crowdBus.gain.value:1;
    var cap=plan.inGap?0.55:0.85;
    try{ if(crowdBus) crowdBus.gain.setTargetAtTime(Math.min(save, cap*(0.5+0.5*plan.intensity)), AC.currentTime, 0.2); }catch(e){}
    if(plan.layer==='murmur') crowdMurmur(plan.intensity, plan.duration);
    else if(plan.layer==='cheer') cheer(plan.intensity*0.8);
    else if(plan.layer==='gasp') gasp();
    else if(plan.layer==='chant') chant();
    else if(plan.layer==='laugh') archiveLaugh(plan);
    else if(plan.layer==='silence') crowdSilence(plan.duration);
    plan.played=audible(); lastEvent='archive:'+plan.layer;
    crowdTimers.push(setTimeout(function(){ try{ if(crowdBus) crowdBus.gain.setTargetAtTime(save, AC.currentTime, 0.8); }catch(e){} }, (plan.duration+1)*1000));
  }, plan.delay*1000));
}
function archiveLaugh(plan){
  if(!audible()) return; startBed();
  var t=AC.currentTime+0.05, n=Math.max(3, Math.round(plan.duration*2));
  for(var k=0;k<n;k++) laughOne(t+k*0.35+Math.random()*0.15, 160+Math.random()*200, 3+Math.floor(Math.random()*3), 0.02+0.02*plan.intensity);
  swell(0.3, plan.duration);
}
var pulseC=null;
function loadCrowdArchive(){
  return Promise.all([
    fetch('story/yoki_pulse.json?t='+Date.now(),{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }),
    philC?Promise.resolve(philC):fetch('data/archive_philosophy.json',{cache:'no-cache'}).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }),
    fetch('data/open_card.json?t='+Date.now(),{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; })
  ]).then(function(r){ pulseC=r[0]||pulseC; if(r[1]) philC=r[1]; return r[2]; });
}
function seatedLines(card){
  var run=(card&&card.run)||(liveTime&&liveTime.run), out=[];
  var seat=card&&card.last_seat;
  if(seat&&Array.isArray(seat.lines)) out=seat.lines.filter(function(x){ return typeof x==='string'; });
  if(!out.length && pulseC && Array.isArray(pulseC.agendas)){ var a=pulseC.agendas.find(function(x){ return x.run===run; });
    if(a&&a.singing&&Array.isArray(a.singing.lines)) out=a.singing.lines.slice(-6).map(function(l){ return l.line; }); }
  return {run:run, lines:out, key:(run||'')+'|'+((seat&&seat.at)||'')+'|'+out.join('|').slice(-300)};
}
function crowdArchiveTick(){
  loadCrowdArchive().then(function(card){
    var s=seatedLines(card);
    if(lastSeatKey===null){ lastSeatKey=s.key; return; }
    if(s.key===lastSeatKey) return;
    lastSeatKey=s.key;
    if(gapActive) return;
    playCrowdPlan(crowdPlan(s.lines, {agendaText:s.run}));
  });
}
setInterval(crowdArchiveTick, 12000);
setTimeout(crowdArchiveTick, 4000);
addEventListener('thryd-yoki-gap', function(e){
  gapActive=true;
  var d=(e&&e.detail)||{};
  loadCrowdArchive().then(function(card){
    var s=seatedLines(card), lines=s.lines.slice();
    if(d.plan&&d.plan.line) lines.push(d.plan.line);
    if(crnd(1)<0.3){ var p=crowdPlan(lines,{inGap:true, gapSeconds:d.seconds}); p.layer='silence'; p.why+=' · gap draw: stay silent'; crowdSilence(Math.min(d.seconds||10, p.duration)); return; }
    playCrowdPlan(crowdPlan(lines,{inGap:true, gapSeconds:d.seconds}));
  });
});
addEventListener('thryd-yoki-gap-end', function(){ gapActive=false; });
window.thrydCardAudio={
  cheer:cheer, gasp:gasp, chant:chant, laughterWave:laughterWave, spot:spot,
  crowdPlan:crowdPlan, crowdPlans:function(){ return crowdPlanLog.slice(); }, playCrowdPlan:playCrowdPlan,
  state:function(){ return {gesture:gesture, gapActive:gapActive, lastCrowdPlan:crowdPlanLog[crowdPlanLog.length-1]||null, soundOff:soundOff(), musicOn:musicOn(), yokiOn:yokiOn(), voice:voiceOn(), ctx:AC&&AC.state,
    master:master?+master.gain.value.toFixed(3):null, target:+targetGain().toFixed(3), bed:!!bed, videoAmbience:amb&&amb.kind, videoItem:lastItem,
    setting:settingWords(), lastEvent:lastEvent, pendingLaugh:pendingLaugh, safeObjects:document.querySelectorAll('.safe-obj').length}; }
};
})();
