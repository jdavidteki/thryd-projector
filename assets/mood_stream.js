/* v692 (Jesuye 5 Dec 2026 staffroom: a flowing stream of 6 emojis next to
   "#life - people talking", from the whole screen, not just the latest tweets).
   v694 (Jesuye 5 Dec 2026: "I meant the people talking at the top right not
   another item on the menu - change that to #life - pepu toking"): the strip
   sits beside the always-visible top-right pill, not in the control bar.
   Client-side only: a compact AFINN-style valence list plus a small emotion
   lexicon (joy, sadness, anger, fear, love, surprise, calm), including some
   Nigerian Pidgin / slang. No API key, no paid call, no Hugging Face Providers.
   Optional later: ?mood=ml could lazy-load Transformers.js models; those
   bases are too heavy for this first pass, so they stay off. */
(function(){
  if(window.__thrydMoodStream) return;
  window.__thrydMoodStream = 1;

  var EMOS = ['joy','sadness','anger','fear','love','surprise','calm'];
  var FACES = {
    joy:      ['😊','😄','😁','✨','🌞','🎉','😆','🥳'],
    sadness:  ['😢','😔','😞','💧','🌧️','🖤','🥺'],
    anger:    ['😤','😠','🔥','💢','😡'],
    fear:     ['😰','😨','😬','🌑','🫣','😟'],
    love:     ['❤️','💕','🥰','💗','💞','😘'],
    surprise: ['😮','😲','😳','⚡','😯','🤯'],
    calm:     ['😌','🕊️','🌙','🍃','😇','🙂']
  };
  // word -> [valence -5..5, emotion]
  var LEX = {
    // joy
    happy: [3,'joy'], happiness: [3,'joy'], glad: [3,'joy'], joyful: [4,'joy'], joy: [4,'joy'],
    cheerful: [3,'joy'], delighted: [4,'joy'], pleased: [2,'joy'], smile: [2,'joy'], smiling: [2,'joy'],
    laugh: [3,'joy'], laughs: [3,'joy'], laughing: [3,'joy'], laughter: [3,'joy'], funny: [2,'joy'],
    fun: [2,'joy'], celebrate: [3,'joy'], celebration: [3,'joy'], party: [3,'joy'], wow: [2,'surprise'],
    wonderful: [4,'joy'], amazing: [3,'joy'], awesome: [3,'joy'], great: [3,'joy'], good: [2,'joy'],
    excellent: [4,'joy'], fantastic: [4,'joy'], beautiful: [3,'joy'], pretty: [2,'joy'], lovely: [3,'love'],
    win: [3,'joy'], winner: [3,'joy'], winning: [3,'joy'], success: [3,'joy'], successful: [3,'joy'],
    bless: [3,'joy'], blessed: [3,'joy'], blessing: [3,'joy'], blessings: [3,'joy'], grace: [2,'calm'],
    lucky: [2,'joy'], luck: [2,'joy'], proud: [2,'joy'], pride: [2,'joy'], hope: [2,'joy'], hopeful: [2,'joy'],
    yes: [1,'joy'], yeah: [1,'joy'], yay: [3,'joy'], yay: [3,'joy'], hurray: [3,'joy'], congrats: [3,'joy'],
    congratulations: [3,'joy'], brilliant: [3,'joy'], bright: [2,'joy'], shine: [2,'joy'], shining: [2,'joy'],
    sweet: [2,'joy'], delicious: [2,'joy'], dance: [2,'joy'], dancing: [2,'joy'], music: [1,'joy'],
    song: [1,'joy'], sing: [2,'joy'], singing: [2,'joy'], play: [1,'joy'], playing: [1,'joy'],
    hype: [3,'joy'], hyped: [3,'joy'], slay: [3,'joy'], slaying: [3,'joy'], flex: [2,'joy'],
    jolly: [3,'joy'], jollof: [2,'joy'], owambe: [3,'joy'], gbedu: [3,'joy'], jaiye: [3,'joy'],
    detty: [3,'joy'], twale: [2,'joy'], oshe: [2,'joy'], oshaey: [2,'joy'], gbam: [3,'joy'],
    sharp: [2,'joy'], correct: [2,'joy'], tight: [1,'joy'], awuf: [2,'joy'], cashout: [2,'joy'],
    better: [2,'joy'], best: [3,'joy'], enjoy: [3,'joy'], enjoying: [3,'joy'], joyous: [4,'joy'],
    excited: [3,'joy'], excitement: [3,'joy'], thrill: [2,'joy'], thrilling: [2,'joy'],
    // love
    love: [4,'love'], loved: [4,'love'], loves: [4,'love'], loving: [3,'love'], beloved: [4,'love'],
    darling: [3,'love'], sweetheart: [3,'love'], heart: [2,'love'], hearts: [2,'love'], kiss: [3,'love'],
    kissme: [3,'love'], romantic: [3,'love'], romance: [3,'love'], crush: [2,'love'], adore: [4,'love'],
    affection: [3,'love'], tender: [2,'love'], care: [2,'love'], caring: [2,'love'], kind: [2,'love'],
    kindness: [2,'love'], hug: [2,'love'], hugs: [2,'love'], wife: [2,'love'], husband: [2,'love'],
    family: [2,'love'], friend: [2,'love'], friends: [2,'love'], friendship: [2,'love'], together: [1,'love'],
    // sadness
    sad: [-3,'sadness'], sadness: [-3,'sadness'], unhappy: [-2,'sadness'], miserable: [-4,'sadness'],
    cry: [-3,'sadness'], crying: [-3,'sadness'], cries: [-3,'sadness'], tears: [-3,'sadness'], tear: [-2,'sadness'],
    lonely: [-3,'sadness'], alone: [-2,'sadness'], grief: [-4,'sadness'], grieve: [-3,'sadness'],
    sorrow: [-3,'sadness'], sorry: [-1,'sadness'], regret: [-2,'sadness'], missed: [-2,'sadness'],
    miss: [-2,'sadness'], missing: [-2,'sadness'], loss: [-3,'sadness'], lost: [-2,'sadness'],
    hurt: [-3,'sadness'], hurting: [-3,'sadness'], pain: [-3,'sadness'], painful: [-3,'sadness'],
    broken: [-3,'sadness'], heartbroken: [-4,'sadness'], depressed: [-4,'sadness'], depression: [-4,'sadness'],
    tired: [-1,'sadness'], exhausted: [-2,'sadness'], weary: [-2,'sadness'], empty: [-2,'sadness'],
    fail: [-3,'sadness'], failed: [-3,'sadness'], failure: [-3,'sadness'], poor: [-2,'sadness'],
    broke: [-2,'sadness'], sapa: [-3,'sadness'], suffer: [-3,'sadness'], suffering: [-3,'sadness'],
    hunger: [-2,'sadness'], hungry: [-2,'sadness'], sick: [-2,'sadness'], illness: [-2,'sadness'],
    death: [-3,'sadness'], dead: [-3,'sadness'], die: [-3,'sadness'], dying: [-3,'sadness'],
    funeral: [-3,'sadness'], gone: [-1,'sadness'], hopeless: [-4,'sadness'], unfortunate: [-2,'sadness'],
    unfortunate: [-2,'sadness'], unfortunate: [-2,'sadness'],
    // anger
    angry: [-3,'anger'], anger: [-3,'anger'], mad: [-2,'anger'], furious: [-4,'anger'], rage: [-4,'anger'],
    hate: [-4,'anger'], hated: [-4,'anger'], hates: [-3,'anger'], hatred: [-4,'anger'],
    annoy: [-2,'anger'], annoyed: [-2,'anger'], annoying: [-2,'anger'], irritate: [-2,'anger'],
    frustrated: [-2,'anger'], frustration: [-2,'anger'], damn: [-2,'anger'], hell: [-2,'anger'],
    fight: [-2,'anger'], fighting: [-2,'anger'], attack: [-3,'anger'], violent: [-4,'anger'],
    violence: [-4,'anger'], cruel: [-3,'anger'], wicked: [-3,'anger'], evil: [-3,'anger'],
    vex: [-3,'anger'], vexed: [-3,'anger'], wahala: [-3,'anger'], palava: [-2,'anger'], yawa: [-3,'anger'],
    katakata: [-3,'anger'], yab: [-2,'anger'], yeye: [-2,'anger'], mumu: [-2,'anger'],
    thief: [-3,'anger'], lie: [-2,'anger'], liar: [-3,'anger'], betray: [-4,'anger'], betrayed: [-4,'anger'],
    insult: [-3,'anger'], stupid: [-2,'anger'], idiot: [-3,'anger'], rubbish: [-2,'anger'],
    // fear
    fear: [-3,'fear'], afraid: [-3,'fear'], scared: [-3,'fear'], scare: [-2,'fear'], frightening: [-3,'fear'],
    frightened: [-3,'fear'], terror: [-4,'fear'], terrified: [-4,'fear'], panic: [-4,'fear'],
    anxious: [-2,'fear'], anxiety: [-3,'fear'], worry: [-2,'fear'], worried: [-2,'fear'], worries: [-2,'fear'],
    nervous: [-2,'fear'], tense: [-1,'fear'], danger: [-3,'fear'], dangerous: [-3,'fear'], threat: [-3,'fear'],
    risk: [-1,'fear'], risky: [-2,'fear'], warning: [-1,'fear'], warn: [-1,'fear'],
    shock: [-2,'surprise'], shocked: [-1,'surprise'], shaking: [-2,'fear'], tremble: [-2,'fear'],
    nightmare: [-3,'fear'], horror: [-4,'fear'], dark: [-1,'fear'], darkness: [-1,'fear'],
    // surprise
    surprise: [1,'surprise'], surprised: [1,'surprise'], surprising: [1,'surprise'], unexpected: [1,'surprise'],
    sudden: [0,'surprise'], suddenly: [0,'surprise'], amazed: [2,'surprise'], astonishing: [2,'surprise'],
    unbelievable: [2,'surprise'], astonishing: [2,'surprise'], wonder: [2,'surprise'],
    chai: [2,'surprise'], chei: [2,'surprise'], hian: [1,'surprise'], craze: [1,'surprise'],
    'e-choke': [3,'surprise'], choke: [2,'surprise'],
    // calm
    calm: [2,'calm'], peaceful: [3,'calm'], peace: [3,'calm'], quiet: [1,'calm'], still: [1,'calm'],
    gentle: [2,'calm'], soft: [1,'calm'], rest: [2,'calm'], restful: [2,'calm'], relaxed: [2,'calm'],
    relax: [2,'calm'], ease: [2,'calm'], easy: [1,'calm'], safe: [2,'calm'], safety: [2,'calm'],
    ok: [1,'calm'], okay: [1,'calm'], fine: [1,'calm'], well: [1,'calm'], steady: [1,'calm'],
    patient: [1,'calm'], patience: [1,'calm'], wait: [0,'calm'], waiting: [0,'calm'],
    kampe: [2,'calm'], gist: [1,'calm'], yarn: [1,'calm'], waka: [1,'calm'],
    // general valence
    bad: [-3,'sadness'], worse: [-3,'sadness'], worst: [-4,'sadness'], terrible: [-4,'sadness'],
    awful: [-4,'sadness'], horrible: [-4,'sadness'], ugly: [-2,'sadness'], weak: [-1,'sadness'],
    strong: [2,'joy'], strength: [2,'joy'], powerful: [2,'joy'], power: [1,'joy'],
    true: [1,'calm'], truth: [1,'calm'], honest: [1,'calm'], real: [1,'calm'],
    miracle: [3,'joy'], miraculous: [3,'joy'], pray: [1,'calm'], prayer: [1,'calm'], praying: [1,'calm'],
    amen: [2,'calm'], god: [1,'calm'], heaven: [2,'joy'], faith: [2,'calm'], faithful: [2,'love'],
    almighty: [2,'calm'], wife: [2,'love']
  };
  var PHRASES = [
    ['no wahala', 3, 'calm'],
    ['e choke', 3, 'surprise'],
    ['e sweet', 3, 'joy'],
    ['soft life', 3, 'calm'],
    ['shine your eye', 0, 'fear'],
    ['e shock', 2, 'surprise'],
    ['god when', -2, 'sadness'],
    ['how far', 1, 'calm'],
    ['e better', 2, 'joy'],
    ['i dey', 1, 'calm'],
    ['dey kampe', 2, 'calm'],
    ['e plenty', 2, 'surprise'],
    ['pepper dem', 2, 'joy'],
    ['e finish', 2, 'surprise'],
    ['not happy', -3, 'sadness'],
    ['not good', -2, 'sadness'],
    ['no love', -3, 'sadness'],
    ['fall in love', 4, 'love']
  ];
  var NEG = /^(not|never|no|neither|hardly|barely|without|dont|don't|didn't|didnt|isn't|isnt|wasn't|wasnt|cannot|can't|cant)$/;
  var INT = /^(very|so|really|extremely|too|super|highly|utterly)$/;

  var SKIP_IDS = {
    modes:1, bar:1, sound:1, soundnext:1, mute:1, slide:1, pick:1, rpause:1,
    podlink:1, vidlink:1, lofi_credit:1, yoki_line:1, moodstream:1,
    aicmd:1, aihead:1, aisend:1, aimenu:1, aicalert:1, aicmdalert:1,
    amenualert:1, zoomui:1, sndgate:1, vignette:1, map:1, lovemap:1, lmframe:1,
    'thryd-mode':1, title:1, menutog:1, uxhint:1, aicfb:1
  };
  var CONTENT_IDS = ['aicard','aicnote','aisheet','cap','bubble','ug','ents','world','upd','meta','cmove','user','code','live','crawl'];

  function visible(el){
    if(!el) return false;
    if(el.hidden || (el.getAttribute && el.getAttribute('aria-hidden')==='true')) return false;
    var cs = window.getComputedStyle(el);
    if(!cs || cs.display==='none' || cs.visibility==='hidden' || parseFloat(cs.opacity||'1')===0) return false;
    return true;
  }
  function screenText(){
    var bits = [];
    CONTENT_IDS.forEach(function(id){
      var el = document.getElementById(id);
      if(!el || !visible(el)) return;
      var t = (el.innerText || el.textContent || '').trim();
      if(t) bits.push(t);
    });
    try{
      document.querySelectorAll('#stage .lbl, #stage .name, #ents .name, #ents .lab, .tw-text, .tweet-text, [data-tweet-text]').forEach(function(el){
        if(!el || !visible(el) || (el.closest && el.closest('#moodstream,#modes,#aimenu,#aihead'))) return;
        var t = (el.innerText || el.textContent || '').trim();
        if(t) bits.push(t);
      });
    }catch(e){}
    if(!bits.length){
      var body = document.body;
      if(body){
        var cloneBits = [];
        Array.prototype.forEach.call(body.children, function(ch){
          if(!ch || SKIP_IDS[ch.id] || (ch.classList && ch.classList.contains('moodstream'))) return;
          if(ch.tagName==='SCRIPT' || ch.tagName==='STYLE' || ch.tagName==='LINK') return;
          if(!visible(ch)) return;
          var t = (ch.innerText || '').trim();
          if(t) cloneBits.push(t);
        });
        bits = cloneBits;
      }
    }
    return bits.join('\n').replace(/https?:\/\/\S+/g,' ').replace(/[#@][A-Za-z0-9_]+/g, function(s){
      // keep the word part of hashtags like #life, drop pure UI tags later via skip
      return ' ' + s.slice(1) + ' ';
    });
  }

  function score(text){
    var mix = {joy:0,sadness:0,anger:0,fear:0,love:0,surprise:0,calm:0};
    var valence = 0, hits = 0;
    var raw = (' ' + (text||'').toLowerCase().replace(/[^a-z0-9'\s-]+/g,' ') + ' ').replace(/\s+/g,' ');
    PHRASES.forEach(function(p){
      var needle = ' ' + p[0] + ' ';
      var i = 0, n = 0;
      while((i = raw.indexOf(needle, i)) >= 0){ n++; i += needle.length-1; }
      if(n){
        valence += p[1]*n; mix[p[2]] += Math.abs(p[1])*n; hits += n;
        raw = raw.split(needle).join(' ');
      }
    });
    var toks = raw.trim().split(/\s+/);
    for(var i=0;i<toks.length;i++){
      var w = toks[i]; if(!w) continue;
      var entry = LEX[w]; if(!entry) continue;
      var v = entry[0], emo = entry[1];
      var prev = toks[i-1]||'';
      if(INT.test(prev)) v = v*1.5;
      if(NEG.test(prev)){ v = -v; if(v<0) emo = (emo==='joy'||emo==='love'||emo==='calm')?'sadness':emo; }
      valence += v; mix[emo] += Math.abs(v); hits++;
    }
    var total = 0; EMOS.forEach(function(k){ total += mix[k]; });
    if(total < 1){ mix.calm += 1; total = 1; }
    var dominant = 'calm', best = -1;
    EMOS.forEach(function(k){ if(mix[k] > best){ best = mix[k]; dominant = k; } });
    if(hits < 2 && Math.abs(valence) < 2) dominant = 'calm';
    return {mix:mix, total:total, valence:valence, hits:hits, dominant:dominant};
  }

  function pickFace(dom, mix, total){
    // weighted pick from the mix, slight bias to the dominant mood
    var r = Math.random() * (total + bestBoost(mix, dom));
    var acc = 0, choice = dom;
    for(var i=0;i<EMOS.length;i++){
      var k = EMOS[i];
      acc += mix[k] + (k===dom ? mix[k]*0.35 : 0);
      if(r <= acc){ choice = k; break; }
    }
    var bag = FACES[choice] || FACES.calm;
    return bag[Math.floor(Math.random()*bag.length)];
  }
  function bestBoost(mix, dom){ return (mix[dom]||0)*0.35; }

  function sixFrom(s){
    var out = [];
    for(var i=0;i<6;i++) out.push(pickFace(s.dominant, s.mix, s.total));
    return out;
  }

  var box, track, last = null, faces = ['😌','🕊️','🌙','🍃','😇','🙂'], reduce = false;
  function prefersReduce(){
    try{ return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; }
  }

  function mount(){
    if(box && box.parentNode) return box;
    var row = document.getElementById('life_row');
    if(!row){
      row = document.createElement('div');
      row.id = 'life_row';
      if(document.body) document.body.appendChild(row);
      else return null;
    }
    var lab = document.getElementById('life_pepu');
    if(!lab){
      lab = document.createElement('a');
      lab.id = 'life_pepu';
      lab.textContent = '#life - pepu toking';
      lab.title = '#life - pepu toking';
      lab.target = '_blank';
      lab.rel = 'noopener';
      row.insertBefore(lab, row.firstChild);
    }
    box = document.createElement('div');
    box.id = 'moodstream';
    box.className = 'moodstream';
    box.setAttribute('role','img');
    box.setAttribute('aria-label','page mood');
    track = document.createElement('div');
    track.className = 'moodstream-track';
    box.appendChild(track);
    faces.forEach(function(e){ track.appendChild(span(e)); });
    row.appendChild(box);
    return box;
  }
  function span(e){
    var s = document.createElement('span');
    s.className = 'moodstream-e';
    s.textContent = e;
    return s;
  }
  function setTitle(s){
    if(!box) return;
    var label = s.dominant + (s.valence>1?' · warm':s.valence<-1?' · heavy':'');
    box.title = 'mood: ' + label;
    box.setAttribute('aria-label', 'page mood: ' + label);
  }
  function paint(next, animate){
    if(!track) return;
    reduce = prefersReduce();
    if(!animate || reduce){
      faces = next.slice(0,6);
      track.textContent = '';
      track.style.transition = 'none';
      track.style.transform = 'translateX(0)';
      faces.forEach(function(e){ track.appendChild(span(e)); });
      return;
    }
    // scroll one new emoji in from the right, oldest leaves left
    var incoming = next[next.length-1];
    faces = faces.slice(1).concat([incoming]);
    var child = span(incoming);
    track.appendChild(child);
    var w = (track.firstElementChild && track.firstElementChild.getBoundingClientRect().width) || 16;
    track.style.transition = 'none';
    track.style.transform = 'translateX(0)';
    void track.offsetWidth;
    track.style.transition = 'transform .7s ease';
    track.style.transform = 'translateX('+(-w)+'px)';
    window.setTimeout(function(){
      if(!track || !track.firstElementChild) return;
      track.style.transition = 'none';
      if(track.firstElementChild) track.removeChild(track.firstElementChild);
      track.style.transform = 'translateX(0)';
    }, 720);
  }

  function readAndScore(){
    var s = score(screenText());
    last = s;
    setTitle(s);
    return s;
  }

  var hidden = false;
  document.addEventListener('visibilitychange', function(){ hidden = document.hidden; });

  function tick(first){
    if(hidden && !first) return;
    if(!mount()) return;
    var s = readAndScore();
    if(first){ paint(sixFrom(s), false); return; }
    var nxt = faces.concat([pickFace(s.dominant, s.mix, s.total)]);
    paint(nxt, true);
  }

  function start(){
    reduce = prefersReduce();
    mount();
    tick(true);
    // re-score the whole screen every 15s; ease a new emoji in about every 5s so the strip flows
    var scoreEvery = 15000, stepEvery = 5000, acc = 0;
    window.setInterval(function(){
      if(hidden) return;
      if(!mount()) return;
      acc += stepEvery;
      if(acc >= scoreEvery || !last){ acc = 0; tick(false); }
      else if(last){
        var nxt = faces.concat([pickFace(last.dominant, last.mix, last.total)]);
        paint(nxt, true);
        setTitle(last);
      }
    }, stepEvery);
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
