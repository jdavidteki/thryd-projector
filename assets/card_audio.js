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

window.thrydCardAudio={
  cheer:cheer, gasp:gasp, chant:chant, laughterWave:laughterWave, spot:spot,
  state:function(){ return {gesture:gesture, soundOff:soundOff(), musicOn:musicOn(), yokiOn:yokiOn(), voice:voiceOn(), ctx:AC&&AC.state,
    master:master?+master.gain.value.toFixed(3):null, target:+targetGain().toFixed(3), bed:!!bed, videoAmbience:amb&&amb.kind, videoItem:lastItem,
    setting:settingWords(), lastEvent:lastEvent, pendingLaugh:pendingLaugh, safeObjects:document.querySelectorAll('.safe-obj').length}; }
};
})();
