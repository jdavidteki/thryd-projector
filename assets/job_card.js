/* Command-panel job card + menu buttons (on by default, 2026-11-26).
   When the customer opens ›_ / the typed-command box, the open job card sits
   above the existing input and the menu options sit below it as plain buttons.
   Loaded on the bare URL, ?mode=live and any ?v=. Hide with ?cards=0 (no fetch, no timer, no DOM).
   One slow poll (>=30s) only while the panel is open; paused when the tab is hidden.
   Posts go through window.thrydNtfyPost (existing intake). Never seats or runs a menu action. */
(function(root){
  'use strict';
  if(/(?:^|[?&])cards=0(?:&|$)/.test(String(location.search||''))) return;

  // v621 look (Jesuye 26 Nov 12:13 PM "make it look nice"): dark glass panel, compact drag header,
  // Literata (self-hosted 18 KB Latin subset) for the story text, full archive safe under each option,
  // capped height with the card body scrolling inside so the [[god]] header always stays grabbable.
  const CSS = [
    "@font-face{font-family:'ThrydRead';src:url('assets/fonts/literata-420.woff2') format('woff2');font-weight:300 700;font-style:normal;font-display:swap}",
    '#aibox.cards-on{width:min(94vw,660px);max-height:min(74vh,700px);max-height:min(74dvh,700px);overflow:hidden;bottom:9vh;padding:0;gap:0;border-radius:14px;background:rgba(16,15,13,.86);-webkit-backdrop-filter:blur(10px) saturate(1.1);backdrop-filter:blur(10px) saturate(1.1);border:1px solid rgba(255,215,106,.22);box-shadow:0 10px 34px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.05)}',
    '#aibox.cards-on #aihead{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:5px 10px 4px;font:700 12px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em;color:#ffd76a;background:rgba(255,215,106,.06);border-bottom:1px solid rgba(255,255,255,.07)}',
    "#aibox.cards-on #aihead::after{content:'';order:1;flex:1 1 auto;height:4px;margin-left:6px;background:radial-gradient(circle,rgba(255,255,255,.28) 1.2px,transparent 1.6px) 0 0/7px 4px repeat-x;opacity:.8}",
    /* v690 (Jesuye 5 Dec 2026 "somewhere on the panel should show the #thryd mode"): milk/bones badge on the [[god]] header, right of the dotted fill, near the typeline #thryd button. No motion. */
    '#aibox.cards-on #thryd-mode{order:2;flex:0 0 auto;margin-left:4px;padding:2px 7px 2px;border-radius:999px;border:1px solid rgba(255,215,106,.28);background:rgba(255,215,106,.08);color:#ffe9b0;font:600 10px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.04em;white-space:nowrap}',
    '@media (prefers-reduced-motion:reduce){#aibox.cards-on #thryd-mode{transition:none;animation:none}}',
    '#aibox.cards-on > form.airow{flex:0 0 auto;padding:5px 10px 0}',
    '#aibox.cards-on > .aim{flex:0 0 auto;padding:3px 12px 0;font:400 11px/1.3 ui-sans-serif,system-ui,sans-serif;color:#8f897c}',
    '#aibox.cards-on > .aic{flex:0 0 auto;padding:0 12px}',
    '#aibox.cards-on textarea{font:400 15px/1.3 "JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,monospace;letter-spacing:.03em;min-height:40px;padding:8px 10px}#aibox.cards-on #aisend{min-height:40px;min-width:44px}',
    '#aibox.cards-on textarea::placeholder{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#7d786c}',
    '#aibox.cards-on > .aic:empty{display:none}',
    '#aicard{flex:1 1 auto;min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:6px;padding:7px 10px 6px;border-bottom:1px solid rgba(255,255,255,.07)}',
    /* v656: only the options list scrolls; typeline + #thryd stay docked above the menu */
    '#aicard .aicbody{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;gap:6px;padding-bottom:8px}',
    '#aicard .aicbody::-webkit-scrollbar{width:6px}#aicard .aicbody::-webkit-scrollbar-thumb{background:rgba(255,215,106,.45);border-radius:3px}',
    '#aicard .aicdock{flex:0 0 auto;display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;gap:8px;padding:4px 0 0;background:rgba(16,15,13,.97);border-top:1px solid rgba(255,255,255,.1);position:relative;z-index:2}',
    '#aicard .aicangle{display:inline-flex;align-items:center;gap:6px;margin:5px 0 1px;padding:8px 12px;min-height:36px;border-radius:999px;border:1px solid rgba(255,215,106,.32);background:rgba(255,215,106,.09);color:#ffe9b0;font:600 12px/1.25 ui-monospace,Menlo,Consolas,monospace;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;text-align:left}',
    '#aicard .aicangle .dots{display:inline-flex;gap:3px}',
    '#aicard .aicangle .dots i{width:5px;height:5px;border-radius:50%;background:rgba(255,215,106,.28)}',
    '#aicard .aicangle .dots i.on{background:#ffd76a}',
    '#aicard .aictitle{font:700 13px/1.35 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#ffe3a0;letter-spacing:.01em}',
    /* v716 (Jesuye 7 Dec 2026 "use the same font you use here for the job description as well"): the job description takes the overlay strip's monospace — the strip (.aiccollab) is ui-monospace/Menlo/Consolas inherited from the page, with its ⚡ code line in JetBrains Mono. Same stack, JetBrains Mono first so every device draws the self-hosted face the ⚡ line uses. Size/weight/leading unchanged. */
    '#aicard .aicprompt{display:flex;flex-direction:column;gap:7px;color:#ece6d8;font:400 15px/1.6 "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;font-weight:420;letter-spacing:.003em}',
    '#aicard .aicprompt p{margin:0}',
    '#aicard .aicprompt .lead{font:600 10.5px/1 ui-sans-serif,system-ui,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:#c9a95a;margin-right:6px;vertical-align:1px}',
    '#aicard .aicprompt p.now{padding:8px 10px;border-left:2px solid #ffd76a;background:rgba(255,215,106,.07);border-radius:0 8px 8px 0;color:#fff6df}',
    '#aicard .aicprompt p.tap{font:italic 400 12.5px/1.45 "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;color:#a59f91}',
    /* v693: hold What/Now while a milk narration is pending; fade the real text in once. */
    '#aicard .aicprompt.narrhold{min-height:5.2em;position:relative;overflow:hidden;border-radius:8px;background:rgba(255,215,106,.04)}',
    '#aicard .aicprompt.narrhold .narrshimmer{flex:1 1 auto;min-height:5.2em;border-radius:8px;background:linear-gradient(90deg,rgba(255,215,106,0) 0%,rgba(255,215,106,.1) 42%,rgba(255,215,106,.2) 50%,rgba(255,215,106,.1) 58%,rgba(255,215,106,0) 100%);background-size:180% 100%;animation:thrydNarrShimmer 2.4s ease-in-out infinite}',
    '@keyframes thrydNarrShimmer{0%{background-position:120% 0}100%{background-position:-20% 0}}',
    '#aicard .aicprompt.narrfade{animation:thrydNarrFade .7s ease}',
    '@keyframes thrydNarrFade{from{opacity:0}to{opacity:1}}',
    '@media (prefers-reduced-motion:reduce){#aicard .aicprompt.narrhold .narrshimmer{animation:none;background:rgba(255,215,106,.08)}#aicard .aicprompt.narrfade{animation:none}}',
    '#aicard .aichelt{color:#8a8476;font:400 11px/1.45 ui-sans-serif,system-ui,sans-serif;padding-top:2px;border-top:1px dashed rgba(255,255,255,.08)}',
    '#aicard .aicopts{display:flex;flex-direction:column;gap:6px}',
    '#aicard .aiccollab{display:flex;flex-direction:column;gap:3px;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.09);font-size:12px;line-height:1.38;color:rgba(244,244,248,.86)}',
    '#aicard .aiccollab .cc-code{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;color:#9fe6b8;white-space:normal;overflow:visible;word-break:break-word}',
    '#aicard .aiccollab .cc-grav{color:#f5d58c}',
    '#aicard .aiccollab .cc-watch{margin:3px 0 1px;padding:5px 8px;border-radius:6px;border:1px solid #ff5a5a;background:rgba(255,60,60,.16);animation:ccwatchpop .55s ease-out}',
    '#aicard .aiccollab .cc-watch-t{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;color:#ffd2d2;font-weight:700}',
    '#aicard .aiccollab .cc-watch-b{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:10px;color:#ffb3b3;margin-top:2px}',
    '@keyframes ccwatchpop{0%{transform:scale(.92);opacity:0;box-shadow:0 0 0 0 rgba(255,80,80,.7)}60%{transform:scale(1.02);opacity:1}100%{transform:scale(1);box-shadow:0 0 0 6px rgba(255,80,80,0)}}',
    '#aicard .aiccollab .cc-hunch{color:rgba(244,244,248,.92)}',
    '#aicard .aiccollab .cc-steer{display:flex;flex-wrap:wrap;gap:5px;margin-top:2px}',
    '#aicard .aiccollab .cc-steer button{font:11px/1.2 "JetBrains Mono",ui-monospace,monospace;padding:3px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:#eef;cursor:pointer}',
    '#aicard .aiccollab .cc-steer button:hover{background:rgba(143,227,161,.18);border-color:#8fe3a1}',
    '#aicard .aicopt{display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;box-sizing:border-box;text-align:left;color:#fff;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.13);border-radius:10px;padding:8px 11px 8px 34px;cursor:pointer;min-height:40px;position:relative;transition:background .12s,border-color .12s;-webkit-tap-highlight-color:transparent}',
    "#aicard .aicopt::before{content:'';position:absolute;left:11px;top:11px;width:13px;height:13px;border-radius:4px;border:1.5px solid rgba(255,255,255,.35);box-sizing:border-box}",
    '#aicard .aicopt .ol{font:600 13px/1.3 ui-monospace,Menlo,Consolas,monospace;color:#f3efe6}',
    // v633: title on its own line; numbered tweet lines flow as one wrapped paragraph
    // (verbatim, middot between them, «picked» gold); ~68% type, tight leading, so most of a safe
    // shows without scrolling; the box still scrolls a very long safe, picked line only inside it
    '#aicard .aicopt .ot{font:400 8.5px/1.25 ui-monospace,Menlo,Consolas,monospace;font-style:normal;color:#e8e0d0;display:block;width:100%;box-sizing:border-box;max-height:15em;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;cursor:text;padding:4px 6px;margin-top:2px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08);border-radius:8px;white-space:normal;word-break:break-word;scrollbar-width:thin;scrollbar-color:rgba(255,215,106,.45) transparent}',
    '#aicard .aicopt .ot::-webkit-scrollbar{width:4px}#aicard .aicopt .ot::-webkit-scrollbar-thumb{background:rgba(255,215,106,.45);border-radius:2px}',
    '#aicard .aicopt .ot .ott{color:#c9a95a;font:600 8.5px/1.3 ui-monospace,Menlo,Consolas,monospace;margin:0 0 2px;display:block}',
    '#aicard .aicopt .ot .otb{display:block}',
    '#aicard .aicopt .ot .otl{display:inline;white-space:pre-wrap}',
    '#aicard .aicopt .ot .ots{color:rgba(232,224,208,.4);font-weight:400}',
    '#aicard .aicopt .ot .otl.pick{color:#ffd76a;font-weight:600;background:rgba(255,215,106,.16);border-radius:2px}',
    '#aicard .aicopt.on{border-color:#ffd76a;background:rgba(255,215,106,.13)}',
    /* v647 (Jesuye 5:09 PM "it should have its own color"): the returning (hook) line, colour from data/role_colors.json via o.color */
    '#aicard .aicopt.hook{border-left:3px solid var(--hook,#ff2bd6)}#aicard .aicopt.hook .ol{color:var(--hook,#ff2bd6)}',
    '#aicard .aicopt.hook .ot .otl.pick{color:var(--hook,#ff2bd6);background:rgba(255,43,214,.14)}',
    '#aicard .aicseat .sl .hook{color:var(--hook,#ff2bd6);font-weight:600}',
    "#aicard .aicopt.on::before{background:#ffd76a;border-color:#ffd76a;box-shadow:inset 0 0 0 2.5px #2a2416}",
    '#aicard .aicopt:disabled,#aicard .aicopt[aria-disabled="true"],#aimenu button:disabled{opacity:.5;cursor:default}',
    '#aicard .aicfree{flex:1 1 auto;width:auto;min-width:0;box-sizing:border-box;font:400 15px/1.2 "JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,monospace;letter-spacing:.03em;color:#fff;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.16);border-radius:10px;padding:0 11px;height:40px;min-height:40px;max-height:40px;outline:none}',
    '#aicard .aicfree::placeholder{font:inherit;letter-spacing:.03em;color:#7d786c}',
    '#aicard .aicfree:focus{border-color:#ffd76a}',
    '#aicard .aicsend{display:flex;align-items:center;gap:10px;justify-content:flex-end}',
    '#aicard .aicnote:not(.busy):not(.ok):not(.err){display:none}#aicard .aicnote{flex:0 0 auto;min-height:0;max-width:28vw;font:500 11px/1.2 ui-sans-serif,system-ui,sans-serif;color:#b8b2a4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#aicard .aicnote.busy{color:#ffd76a}#aicard .aicnote.ok{color:#7fe0a0}#aicard .aicnote.err{color:#ff8f86;font-weight:600}',
    '#aicard .aicgo{flex:0 0 auto;min-width:72px;white-space:nowrap;height:40px;min-height:40px;padding:0 12px;font:700 13px/1 ui-sans-serif,system-ui,sans-serif;letter-spacing:.02em;color:#1a1608;background:linear-gradient(#ffe08a,#f5c84c);border:1px solid #c9a227;border-radius:10px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35)}',
    '#aicard .aicgo.sent{background:#1f5a34;border-color:#2f8a50;color:#e6ffee}',
    '#aicard .aicgo.err{background:#5a1f1f;border-color:#a04040;color:#ffe3e0}',
    '#aicard .aicgo.busy{opacity:.75}',
    '#aicard .aicempty{font:italic 400 14px/1.5 ThrydRead,Georgia,serif;color:#a59f91}',
    '#aimenu{flex:0 0 auto;display:flex;flex-direction:column;gap:4px;padding:5px 8px 6px;margin:0}',
    '#aimenu .aimrow{display:flex;flex-wrap:nowrap;align-items:flex-start;gap:6px;min-width:0}',
    /* v653: wrap, at most 2 rows. v654 (Jesuye 9:00 PM): the row slider auto-hides after 3s. */
    '#aimenu .aimscroll{flex:1 1 auto;min-width:0;display:flex;flex-wrap:nowrap;align-items:center;gap:6px;overflow-x:auto;overflow-y:hidden;max-height:44px;-webkit-overflow-scrolling:touch;scrollbar-width:thin;scrollbar-color:rgba(255,215,106,.45) transparent}',
    '#aimenu .aimscroll::-webkit-scrollbar{height:3px}#aimenu .aimscroll::-webkit-scrollbar-thumb{background:rgba(255,215,106,.45);border-radius:2px}',
    '#aimenu .aimscroll.aimhidebar{scrollbar-width:none;scrollbar-color:transparent transparent}',
    '#aimenu .aimscroll.aimhidebar::-webkit-scrollbar{height:0}',
    '#aimenu button{font:600 11px/1.2 ui-sans-serif,system-ui,sans-serif;color:#efe9dc;background:rgba(255,255,255,.06);border:1px solid rgba(201,169,90,.45);border-radius:999px;padding:8px 10px;cursor:pointer;min-height:40px;min-width:40px;flex:0 0 auto;white-space:nowrap;box-sizing:border-box}',
    '#aimenu button.live{border-color:rgba(255,150,140,.85);background:rgba(90,18,18,.88);color:#ffe8e6}',
    '#aimenu button.sent{border-color:#2f8a50;background:rgba(47,138,80,.22);color:#d8ffe5}',
    '#aimenu button:active,#aisheet button:active,#aicard .aicgo:active,#aicard .aicopt:active,#aibox.cards-on #aisend:active{filter:brightness(1.2)}',
    '#aimenu button.err{border-color:#a04040;background:rgba(160,64,64,.25)}',
    '#aimenu .aimlab{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}',
    '#aimenu .aimnote{font:500 11.5px/1.3 ui-sans-serif,system-ui,sans-serif;color:#b8b2a4;min-height:1.3em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#aimenu .aimnote.ok{color:#7fe0a0}#aimenu .aimnote.err{color:#ff8f86}#aimenu .aimnote.busy{color:#ffd76a}',
    // v629 seat line + lock progress + waiting state + lock banner (Jesuye 2:05 PM "make it happen")
    '#aicard .aicseat{display:flex;flex-direction:column;gap:5px;padding:7px 9px 8px;border-radius:10px;background:rgba(127,224,160,.06);border:1px solid rgba(127,224,160,.18)}',
    '#aicard .aicseat .sh{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;font:600 11.5px/1.3 ui-sans-serif,system-ui,sans-serif;color:#a8e8bf;letter-spacing:.02em}',
    '#aicard .aicseat .sh b{color:#d8ffe5;font-weight:700}',
    '#aicard .aicseat .sl{font:400 12px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#e8e0d0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:3px 7px;background:rgba(0,0,0,.28);border-radius:6px;max-height:1.5em}',
    '#aicard .aicseat .sl div{display:block}',
    '#aicard .aicprog{display:flex;align-items:center;gap:8px;font:600 11px/1.2 ui-monospace,Menlo,Consolas,monospace;color:#d9cfb6}',
    '#aicard .aicprog .bar{flex:1 1 auto;min-width:60px;height:5px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden}',
    '#aicard .aicprog .bar i{display:block;height:100%;background:linear-gradient(90deg,#c9a95a,#ffd76a);border-radius:3px}',
    '#aicard .aicprog .nx{color:#8f897c;font-weight:500}',
    '#aicard .aicwait{display:flex;align-items:center;gap:6px;font:600 11px/1.25 ui-sans-serif,system-ui,sans-serif;color:#ffd76a;padding:8px 10px;border-radius:999px;background:rgba(255,215,106,.08);border:1px dashed rgba(255,215,106,.4);align-self:flex-start;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box}',
    /* v656: next job-card alert — same pill as waiting/update-ready, not tappable, stays until the next jN replaces it */
    '#aicard .aicwait.aicalert{cursor:default;max-width:100%;pointer-events:none;box-sizing:border-box;height:24px;min-height:24px;max-height:24px;padding:0 8px;gap:6px;font:600 10.5px/24px ui-sans-serif,system-ui,sans-serif}',
    '#aicmd,#menutog{position:relative}',
    '#aicmd .aicmdalert,#menutog .aicmdalert{position:absolute;top:-7px;right:-8px;min-width:16px;height:16px;padding:0 5px;border-radius:999px;background:#ffd76a;color:#1a1608;font:700 9px/16px ui-sans-serif,system-ui,sans-serif;letter-spacing:.02em;pointer-events:none;box-shadow:0 1px 4px rgba(0,0,0,.45);white-space:nowrap}',
    '#aicard > #aicalert,#aicard > .aicwait.aicalert{flex:0 0 auto;max-width:100%;margin:0 0 2px}#aicard .aicwait.aicalert .dot{width:6px;height:6px}',
    '#aicard .aicwait .dot{width:7px;height:7px;border-radius:50%;background:#ffd76a;opacity:.85}',
    '#aicard .aicwait.aicsent.done{color:#8fe3a1;background:rgba(143,227,161,.08);border:1px solid rgba(143,227,161,.45)}',
    '#aicard .aicwait.aicsent.done .dot{background:#8fe3a1}',
    '#aicard .aicwait.aicasync{cursor:pointer;flex-wrap:wrap;max-width:100%;white-space:normal;border-radius:12px}',
    '#aicard .aicwait.aicasync .ax{display:none;width:100%;font:400 11.5px/1.4 ui-sans-serif,system-ui,sans-serif;color:#e8e0d0;padding:4px 0 1px 0;font-weight:500}',
    '#aicard .aicwait.aicasync.open .ax{display:block}',
    '#aicard .aiclock{padding:6px 9px;border-radius:8px;border:1px solid #ffd76a;background:rgba(255,215,106,.12);color:#fff3cf;font:400 12px/1.35 ui-sans-serif,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#aicard .aiclock b{display:inline;font:700 12px/1.3 ui-sans-serif,system-ui,sans-serif;color:#ffd76a;letter-spacing:.03em;margin-right:8px}',
    '#aimenu .aimrow.hot{padding:5px 6px;margin:0 -6px;border-radius:10px;background:rgba(255,215,106,.1);box-shadow:inset 0 0 0 1px rgba(255,215,106,.55)}',
    '#aimenu .aimrow.hot .aimlab{color:#ffd76a}',
    '#aimenu .aimrow.hot button{border-color:#ffd76a;color:#fff3cf}',
    '#aicfb{display:flex;flex-direction:column;gap:4px}',
    '#aicfb .aicpills{display:flex;flex-wrap:wrap;align-items:center;gap:4px}',
    /* v654 (Jesuye 8:58 PM "pills on the same level"): sheet choices are inline pills, not full-width rows. */
    '#aisheet{position:relative;margin:4px 0 0;padding:5px 8px;border:1px solid rgba(201,169,90,.35);border-radius:10px;background:rgba(0,0,0,.28);flex:0 0 auto;min-height:0;display:flex;flex-direction:column}',
    '#aisheet:has(.pcards){flex:1 1 auto}',
    '#aisheet .shrow{display:flex;align-items:center;gap:8px;margin:0 0 4px}',
    '#aisheet .sh{font:650 13px/1.3 ui-sans-serif,system-ui,sans-serif;color:#efe9dc;margin:0;flex:1;min-width:0;padding-top:0}',
    '#aisheet .shx{flex:0 0 auto;box-sizing:border-box;width:40px;height:40px;min-width:40px;min-height:40px;padding:0;border-radius:999px;font:700 20px/1 ui-sans-serif,system-ui,sans-serif;text-align:center;color:#efe9dc;background:rgba(255,255,255,.1);border:1px solid rgba(201,169,90,.55);cursor:pointer;-webkit-tap-highlight-color:transparent}',
    '#aisheet .ht{font:500 11px/1.3 ui-sans-serif,system-ui,sans-serif;color:#b8b2a4;margin:0 0 4px;white-space:pre-wrap}',
    '#aisheet .bd{font:500 12px/1.4 ui-sans-serif,system-ui,sans-serif;color:#efe9dc;white-space:pre-wrap;max-height:12em;overflow:auto;margin:0 0 4px}',
    '#aisheet .opts{display:flex;flex-wrap:wrap;align-items:center;gap:6px;max-height:min(36vh,220px);overflow-y:auto;overscroll-behavior:contain}',
    '#aisheet button{font:600 12px/1.2 ui-sans-serif,system-ui,sans-serif;text-align:center;color:#efe9dc;background:rgba(255,255,255,.06);border:1px solid rgba(201,169,90,.4);border-radius:999px;padding:8px 12px;cursor:pointer;min-height:40px;min-width:40px;flex:0 0 auto;white-space:nowrap;box-sizing:border-box}',
    '#aisheet button.sent{border-color:#2f8a50;background:rgba(47,138,80,.22)}',
    '#aibox.cards-on:has(#aisheet){max-height:min(74vh,700px);max-height:min(74dvh,700px);bottom:7vh}',
    '#aibox.cards-on:has(#aisheet .pcards){max-height:min(88vh,820px);max-height:min(88dvh,820px);bottom:3vh}',
    '#aicard:has(#aisheet) .aicseat .sl{display:none}',
    '#aicard:has(#aisheet) .aicseat{padding:5px 8px 6px;gap:4px}',
    '#aisheet .pcards{display:flex;flex-direction:column;gap:7px;flex:1 1 auto;min-height:10em;overflow:auto;-webkit-overflow-scrolling:touch}',
    '#aisheet .pcard{border:1px solid rgba(201,169,90,.4);border-radius:12px;padding:7px 8px;background:rgba(255,255,255,.04)}',
    '#aisheet .pcard .ppr{font:650 13px/1.35 ui-sans-serif,system-ui,sans-serif;color:#efe9dc;margin:0 0 3px}',
    '#aisheet .pcard .pfrom{font:500 10.5px/1.3 ui-sans-serif,system-ui,sans-serif;color:#b8b2a4;margin:0 0 3px}',
    '#aisheet .pcard .pht{font:500 11px/1.3 ui-sans-serif,system-ui,sans-serif;color:#b8b2a4;margin:0 0 5px}',
    '#aisheet .pcard .popts{display:flex;flex-wrap:wrap;gap:5px}',
    '#aisheet .pcard .popts button{flex:0 0 auto;min-height:40px;min-width:40px;padding:8px 12px;border-radius:999px;text-align:center}',
    '#aisheet .pnav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 7px;flex:0 0 auto}',
    '#aisheet .pnav .ppos{font:500 11.5px/1.3 ui-sans-serif,system-ui,sans-serif;color:#b8b2a4}',
    '#aisheet .pnav button{min-height:40px;min-width:64px;text-align:center;border-radius:999px}',
    '#aisheet .pnav button:disabled{opacity:.4;cursor:default}',
    /* v661 prayer UI: equal Yes/Maybe/No, held answers marked and parked at the back, one gold Send-all bar */
    '#aisheet .pcard .popts{flex-wrap:nowrap}',
    '#aisheet .pcard .popts button{flex:1 1 0;min-width:0;padding:8px 6px;white-space:nowrap}',
    '#aisheet .pcard.held{border-color:rgba(143,227,161,.55);background:rgba(143,227,161,.06)}',
    '#aisheet .pcard.held .ppr{color:#cfd9cf}',
    '#aisheet .pcard .pans{font:650 11.5px/1.3 ui-sans-serif,system-ui,sans-serif;color:#8fe3a1;margin:0 0 5px}',
    '#aisheet .pcard .popts button.chosen{background:rgba(143,227,161,.22);border-color:#8fe3a1;color:#e8ffee;box-shadow:inset 0 0 0 1px #8fe3a1}',
    '#aisheet .pcard.held .popts button:not(.chosen){opacity:.55}',
    '#aisheet .psend{display:block;width:100%;flex:0 0 auto;margin:0 0 7px;min-height:44px;padding:9px 12px;border-radius:12px;text-align:center;font:700 13px/1.25 ui-sans-serif,system-ui,sans-serif;color:#2a1d00;background:#ffd76a;border:1px solid #ffd76a;cursor:pointer}',
    '#aisheet .psend small{display:block;font:500 10.5px/1.25 ui-sans-serif,system-ui,sans-serif;color:#4a3600;margin-top:1px}',
    '#aisheet .psend:disabled{opacity:.6}',
    '#aisheet .bd{flex:0 0 auto}',
    /* v708 court: case rows with a tap-to-open verdict list; the archive line sits under each ruling */
    '#aisheet .pcard.court{cursor:pointer}',
    '#aisheet .pcard.court .ppr{margin:0 0 2px}',
    '#aisheet .pcard.court .pht{margin:0 0 4px}',
    '#aisheet .pcard.court .copts{display:flex;flex-direction:column;gap:5px;margin-top:5px}',
    '#aisheet .pcard.court .copt{display:flex;flex-direction:column;gap:2px}',
    '#aisheet .pcard.court .copt button{width:100%;text-align:left;white-space:normal}',
    '#aisheet .pcard.court .copt small{font:500 10.5px/1.3 ui-sans-serif,system-ui,sans-serif;color:#b8b2a4;padding:0 6px}',
    '#aisheet .pcard.court.ruled{border-color:rgba(143,227,161,.55);background:rgba(143,227,161,.06)}',
    /* v743 Real life jobs sheet */
    '#aisheet .rlsum{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;margin:0 0 6px;border-radius:10px;background:rgba(255,215,106,.1);border:1px solid rgba(255,215,106,.4);flex:0 0 auto}',
    '#aisheet .rlsum .rlearn{font:750 15px/1.2 ui-sans-serif,system-ui,sans-serif;color:#ffd76a}',
    '#aisheet .rlsum .rlearn small{display:block;font:500 10.5px/1.3 ui-sans-serif,system-ui,sans-serif;color:#d6cbb2;margin-top:2px}',
    '#aisheet .rlsum .rlcnt{text-align:right;font:600 11px/1.35 ui-sans-serif,system-ui,sans-serif;color:#efe9dc}',
    '#aisheet .rlnote{font:500 10.5px/1.3 ui-sans-serif,system-ui,sans-serif;color:#b8b2a4;margin:0 0 6px;flex:0 0 auto}',
    '#aisheet .rltabs{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 6px;flex:0 0 auto}',
    '#aisheet .rltabs button{min-height:36px;padding:6px 11px;font-size:11.5px;border-radius:999px}',
    '#aisheet .rltabs button.on{background:rgba(255,215,106,.2);border-color:#ffd76a;color:#fff3cf}',
    '#aisheet .rlflt{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 6px;flex:0 0 auto}',
    '#aisheet .rlflt button{min-height:32px;padding:4px 9px;font-size:10.5px;border-radius:999px;opacity:.82}',
    '#aisheet .rlflt button.on{opacity:1;border-color:#ffd76a;background:rgba(255,215,106,.16);color:#fff3cf}',
    '#aisheet .pcard.rl{cursor:pointer}',
    '#aisheet .pcard.rl.open{cursor:default;border-color:rgba(255,215,106,.65);background:rgba(255,255,255,.06)}',
    '#aisheet .pcard.rl.done{cursor:default;border-color:rgba(143,227,161,.5);background:rgba(143,227,161,.05)}',
    '#aisheet .rlhead{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin:0 0 3px}',
    '#aisheet .rlpay{flex:0 0 auto;font:750 12.5px/1.2 ui-sans-serif,system-ui,sans-serif;color:#8fe3a1;background:rgba(143,227,161,.14);border:1px solid rgba(143,227,161,.45);border-radius:999px;padding:3px 8px;white-space:nowrap}',
    '#aisheet .rlmeta{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 4px;font:500 10.5px/1.25 ui-sans-serif,system-ui,sans-serif;color:#c9bfa9}',
    '#aisheet .rltag{padding:2px 6px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(201,169,90,.28)}',
    '#aisheet .rlhook{font:500 11px/1.35 ui-sans-serif,system-ui,sans-serif;color:#b8b2a4;margin:0 0 4px}',
    '#aisheet .rltask{font:500 12px/1.4 ui-sans-serif,system-ui,sans-serif;color:#efe9dc;margin:0 0 5px}',
    '#aisheet .rldisc{font:500 10.5px/1.35 ui-sans-serif,system-ui,sans-serif;color:#ffd76a;background:rgba(255,215,106,.08);border:1px solid rgba(255,215,106,.32);border-radius:8px;padding:5px 7px;margin:0 0 6px}',
    '#aisheet .rlform{display:flex;flex-direction:column;gap:6px;margin-top:6px;padding-top:6px;border-top:1px solid rgba(201,169,90,.25)}',
    '#aisheet .rlform .rlplab{font:600 11px/1.3 ui-sans-serif,system-ui,sans-serif;color:#d6cbb2}',
    '#aisheet .rlform textarea{width:100%;box-sizing:border-box;min-height:64px;padding:7px 9px;border-radius:9px;border:1px solid rgba(201,169,90,.4);background:rgba(0,0,0,.35);color:#efe9dc;font:500 12px/1.35 ui-sans-serif,system-ui,sans-serif;resize:vertical}',
    '#aisheet .rlform input[type="file"]{display:none}',
    '#aisheet .rlform .rlfilebtn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:7px 12px;border-radius:999px;border:1px solid rgba(201,169,90,.55);background:rgba(255,255,255,.08);color:#efe9dc;font:600 12px/1.2 ui-sans-serif,system-ui,sans-serif;cursor:pointer;align-self:flex-start}',
    '#aisheet .rlprev{max-width:100%;max-height:140px;border-radius:8px;border:1px solid rgba(201,169,90,.35);object-fit:cover;align-self:flex-start}',
    '#aisheet .rlgo{display:block;width:100%;min-height:42px;padding:8px 12px;border-radius:10px;border:1px solid #ffd76a;background:#ffd76a;color:#2a1d00;font:700 12.5px/1.2 ui-sans-serif,system-ui,sans-serif;cursor:pointer}',
    '#aisheet .rlgo:disabled{opacity:.55;cursor:default}',
    '#aisheet .rlerr{font:600 11px/1.3 ui-sans-serif,system-ui,sans-serif;color:#ff8f86}',
    '#aisheet .rlproof{font:500 11px/1.35 ui-sans-serif,system-ui,sans-serif;color:#cfe7d5;margin-top:4px;white-space:pre-wrap}',
    '#aicard:has(#aisheet .pcards) .aicseat{display:none}',
    '#aisheet .pbar{display:flex;flex-direction:column;flex:0 0 auto}@media (max-height:640px){#aisheet .psend small{display:none}#aisheet .pbar{flex-direction:row;align-items:center;gap:8px;margin:0 0 5px}#aisheet .pbar .psend{flex:1 1 auto;width:auto;margin:0;min-height:40px;padding:6px 10px}#aisheet .pbar .pnav{flex:0 0 auto;margin:0;gap:6px}#aisheet .pnav button{min-height:40px;min-width:56px}}',
    '#aicard .aicsent.err{color:#f2b8a8}#aicard .aicwait .aicx{margin-left:auto;flex:0 0 auto;font:700 12px/1 ui-sans-serif,system-ui,sans-serif;color:#efe9dc;background:rgba(255,255,255,.08);border:1px solid rgba(201,169,90,.45);border-radius:999px;width:22px;height:22px;padding:0;cursor:pointer}',
    '#aisheet input.aishf{width:100%;box-sizing:border-box;margin:0 0 6px;padding:8px 10px;border-radius:9px;border:1px solid rgba(201,169,90,.4);background:rgba(0,0,0,.3);color:#efe9dc;font:500 12.5px/1.3 ui-sans-serif,system-ui,sans-serif;min-height:40px}',
    '@media (max-width:520px){#aibox.cards-on{width:96vw;bottom:6vh}#aicard .aicprompt{font-size:14.5px}#aimenu{padding:4px 6px 5px}#aimenu .aimscroll{max-height:44px;gap:5px}}',
    '@media (max-height:600px){#aibox.cards-on{max-height:62vh;max-height:62dvh;bottom:5vh}#aibox.cards-on:has(#aisheet),#aibox.cards-on:has(.aicopts),#aibox.cards-on:has(.aicseed),#aibox.cards-on:has(.aiclock){max-height:84vh;max-height:84dvh;bottom:2vh}#aibox.cards-on > .aim{display:none}#aibox.cards-on:has(#aisheet) > form.airow,#aibox.cards-on:has(.aicopts) > form.airow,#aibox.cards-on:has(.aiclock) > form.airow{display:none}#aibox.cards-on > form.airow{padding-top:4px}#aibox.cards-on textarea{min-height:40px;padding:8px 10px}#aicard{gap:4px;padding:5px 8px 4px}#aicard .aicprompt{font-size:14px;line-height:1.55}#aicard .aicseat .sl{display:none}#aicard:has(#aisheet) .aicseat{display:none}#aicard:has(#aisheet) .aiclock{display:none}#aicard .aiclock{padding:4px 8px;font-size:12px}#aisheet .ht,#aisheet .pfrom{display:none}#aisheet .opts{max-height:min(28vh,132px);overflow-y:auto;-webkit-overflow-scrolling:touch}#aisheet .pcards{min-height:6em;gap:5px}#aisheet .pcard{padding:5px 7px}}',
    /* v657 (Jesuye 10:40–10:41 PM "too tight!" / "increase the length of the box"): on a short
       landscape screen the [[god]] panel uses nearly the full viewport, sitting just above the
       ticker; typeline + #thryd share one 40px row; the alert is a 24px line; both menu rows
       share one sideways-scrolling strip so the options list can show several tweet cards. */
    '@media (max-height:600px){#aibox.cards-on,#aibox.cards-on:has(#aisheet),#aibox.cards-on:has(.aicopts),#aibox.cards-on:has(.aicseed),#aibox.cards-on:has(.aiclock){height:calc(100vh - 52px);height:calc(100dvh - 52px);max-height:calc(100vh - 52px);max-height:calc(100dvh - 52px);bottom:44px}#aicard{gap:4px;padding:4px 8px 2px;border-bottom:0}#aicard .aicbody{padding-bottom:10px;min-height:0}#aicard .aicdock{padding:2px 0 0;gap:8px}#aicard .aicopt{padding:6px 10px 6px 32px}#aicard .aicopt .ot{max-height:5.5em;padding:3px 5px}#aimenu{flex-direction:row;flex-wrap:nowrap;align-items:center;gap:8px;padding:2px 8px 4px;overflow-x:auto;overflow-y:hidden;max-height:44px;-webkit-overflow-scrolling:touch}#aimenu .aimrow{flex:0 0 auto;min-width:0}#aimenu .aimscroll{overflow:visible;max-height:none}#aimenu .aimnote{display:none}#aimenu .aimnote:not(:empty){display:block;flex:1 1 100%;order:9;min-height:0;font-size:11px}}/* newlock: a non-empty menu note (e.g. New blocked: jN is open) stays visible on short screens */',
    /* v657: the dock typeline is the card typeline on every viewport; hide the command-row
       typeline while options are open so portrait does not show two inputs and two #thryd buttons. */
    '#aibox.cards-on:has(.aicopts) > form.airow,#aibox.cards-on:has(.aicdock) > form.airow{display:none}',
    /* v655: typeline stays up while a seed waits for the Medium link, on every viewport */
    '#aibox.cards-on:has(.aicseed) > form.airow,#aibox.cards-on.seed-wait > form.airow{display:flex!important}',
    /* v739: a-d letter badges on the 4 line options (display only) */
    '#aicard .aicopt .olet{position:absolute;left:29px;top:8px;width:17px;height:17px;border-radius:5px;border:1px solid rgba(255,215,106,.55);background:rgba(255,215,106,.12);color:#ffd76a;font:700 11px/15px ui-monospace,Menlo,Consolas,monospace;text-align:center;box-sizing:border-box;pointer-events:none;user-select:none}',
    '#aicard .aicopt.on .olet{background:#ffd76a;color:#2a2416;border-color:#ffd76a}',
    '#aicard .aicopt.hook .olet{border-color:var(--hook,#ff2bd6);color:var(--hook,#ff2bd6)}',
    '#aicard .aicopt:has(> .olet){padding-left:52px}',
    '@media (max-height:600px){#aicard .aicopt .olet{top:6px}#aicard .aicopt:has(> .olet){padding-left:50px}}',
    /* v741 (Jesuye 16 Dec 2026 6:09 AM ET 'you can remove the small confirmation box that highlights when checked left of the label since the label box auto highlights'):
       the checkbox square (.aicopt::before) is gone; the option box itself shows selection (.on gold border/fill). The a-d badge moves into its place. */
    "#aicard .aicopt::before{content:none;display:none}",
    '#aicard .aicopt .olet{left:11px}',
    '#aicard .aicopt:has(> .olet){padding-left:36px}',
    '@media (max-height:600px){#aicard .aicopt .olet{left:10px}#aicard .aicopt:has(> .olet){padding-left:34px}}',
    '#aicard .aicopt:focus-visible{outline:2px solid #ffd76a;outline-offset:1px}'
  ].join('\n');
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  const STORE = 'thryd_card_sent';
  const POLL_MS = 30000;
  // v660 (Jesuye 12:18 AM "prevent this customer waiting"): while a pick is in flight, also poll
  // origin raw (and Pages) every 2 s so the next card appears without a GitHub Pages build.
  const FAST_POLL_MS = 2000;
  let card = null, cardSig = '', pollId = 0, userClose = false, sending = false;
  // v704 (Jesuye 6 Dec 2026 5:36 AM staffroom, "turning should give you another angle of the story"): the card's banked angles
  // (open_card.angles, delivered with the card) can replace What/Now in place; turnaround.js owns the tap and sets window.__thrydAngle.
  root.__thrydCardNow = function(){ return card; };
  root.__thrydCardRerender = function(){ try{ if(box() && box().classList.contains('on')) render(); }catch(e){} };
  // v693: once a job's What/Now has been shown, do not replace it, except the one pending-to-final fade.
  const NARR_TIMEOUT_MS = 180000;
  const NARR_HOLD_ON = false;   // v701: wordless shimmer hold retired (zero-wait seats)
  let shownNarr = null, narrTimer = 0;
  let meta = null; // v629: newest fetched payload (seat line / pending / lock), even while a sent card is kept
  // Selection lives in JS, not only in the DOM, so a poll / re-render never wipes a pick (v621).
  let sel = {job: null, values: new Set(), text: ''};
  let forceScrollTop = false;
  // v745 (Jesuye 21 Dec 2026 11:25 PM ET "make refresh page not remove my options selection and command inputs"):
  // unsent option selections, the card's own typed line, and the command typeline are kept in localStorage
  // and put back after a refresh. A sent pick clears the card draft. A sent command clears the typeline draft.
  // A draft belongs to one run + job, so the next card does not inherit the previous card's picks.
  const DRAFT_STORE = 'thryd_card_draft_v745';
  const DRAFT_TTL = 2 * 24 * 3600 * 1000;
  let draftRestoredSel = false;
  function draftRead(){
    try{
      const d = JSON.parse(localStorage.getItem(DRAFT_STORE) || 'null');
      if(!d || typeof d !== 'object') return null;
      if(d.at && Date.now() - (+d.at || 0) > DRAFT_TTL) return null;
      return d;
    }catch(e){ return null; }
  }
  function draftWrite(d){ try{ localStorage.setItem(DRAFT_STORE, JSON.stringify(d)); }catch(e){} }
  function cmdBox(){ return document.querySelector('form.airow textarea, form.airow input:not([type=hidden])'); }
  function saveDraft(){
    const prev = draftRead() || {};
    const d = Object.assign({}, prev, {at: Date.now()});
    if(sel.job){
      d.run = String((card && card.run) || (meta && meta.run) || prev.run || '');
      d.job = sel.job;
      d.values = Array.from(sel.values || []);
      d.text = sel.text || '';
    }
    const ta = cmdBox();
    if(ta) d.cmd = String(ta.value || '');
    draftWrite(d);
  }
  function restoreSel(c){
    if(!c || !c.job) return;
    const d = draftRead();
    if(!d || d.job !== c.job) return;
    if(d.run && c.run && d.run !== c.run) return;
    const vals = Array.isArray(d.values) ? d.values.filter(v => typeof v === 'string') : [];
    const text = typeof d.text === 'string' ? d.text : '';
    if(!vals.length && !text) return;
    sel = {job: c.job, values: new Set(vals), text: text};
    draftRestoredSel = true;
  }
  function clearCardDraft(){
    const d = draftRead(); if(!d) return;
    d.values = []; d.text = ''; d.at = Date.now();
    draftWrite(d);
  }
  function restoreCmd(){
    const ta = cmdBox(); if(!ta) return false;
    if(String(ta.value || '')) return true;
    const d = draftRead();
    if(d && typeof d.cmd === 'string' && d.cmd) ta.value = d.cmd;
    return true;
  }
  function hookDraftInputs(){
    if(document._thrydDraftHook) return;
    document._thrydDraftHook = true;
    document.addEventListener('input', ev => {
      const t = ev.target; if(!t || !t.matches) return;
      if(t.matches('form.airow textarea, form.airow input:not([type=hidden])') || (t.classList && t.classList.contains('aicfree'))) saveDraft();
    }, true);
    const clearCmdSoon = () => setTimeout(() => {
      const ta = cmdBox();
      if(ta && !String(ta.value || '')){
        const d = draftRead() || {};
        d.cmd = ''; d.at = Date.now(); draftWrite(d);
      }
    }, 0);
    document.addEventListener('click', ev => {
      const t = ev.target && ev.target.closest && ev.target.closest('#aisend');
      if(t) clearCmdSoon();
    }, true);
    document.addEventListener('submit', ev => {
      if(ev.target && ev.target.classList && ev.target.classList.contains('airow')) clearCmdSoon();
    }, true);
    addEventListener('pagehide', saveDraft);
    addEventListener('beforeunload', saveDraft);
    document.addEventListener('click', ev => {
      const t = ev.target && ev.target.closest && ev.target.closest('#aicmd');
      if(!t) return;
      setTimeout(restoreCmd, 0);
      setTimeout(restoreCmd, 250);
    }, true);
    let tries = 0;
    const boot = () => { if(restoreCmd() || ++tries > 40) return; setTimeout(boot, 150); };
    boot();
  }
  let status = {job: null, text: '', kind: ''};
  let asyncOpen = new Set(); // v634: which async-job pills are expanded
  // v644 send_receipt (Jesuye "yes" 11/27 1:27 PM ET; j64/j66 sends that looked sent but had not reached the box):
  // a Send shows a tick only once the box answers for that exact event_id (relay reply, or open_card resolved[]).
  // No answer in RECEIPT_MS: say so plainly and offer Resend, which re-posts the SAME body / event_id, so the box
  // dedupes it (relay event_id + card_pick find_event) and it can never become a second pick.
  const RECEIPT_MS = 20000;
  let pendingSend = null;            // {job, sig, body, r, t0, state: 'waiting'|'not_received'}
  const pendingMenu = {};            // action -> {body, r, t0} awaiting a receipt / resend
  function resendFor(c){ return (pendingSend && c && pendingSend.state === 'not_received' && pendingSend.job === c.job && pendingSend.sig === optSig(c)) ? pendingSend : null; }
  function seenResolved(eid){ const j = meta || card; return !!(j && (j.resolved || []).some(x => x && x.event_id === eid)); }

  const box = () => document.getElementById('aibox');
  const AI = () => root.thrydIntentAI;
  const log = info => { try{ root.thrydLogSend && root.thrydLogSend(Object.assign({branch: 'card'}, info)); }catch(e){} };
  function sentMap(){ try{ return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; }catch(e){ return {}; } }
  // v642: a send locks only the card version it was sent on. If the same jN is rebuilt with
  // new lines (or the send was consumed without a seat), the fresh card opens for a pick again.
  function optSig(c){ try{ return String((c && c.job) || '') + '|' + ((c && c.options) || []).map(o => o && o.value).join('\u241e'); }catch(e){ return ''; } }
  function markSent(job, c){ const m = sentMap(); m[job] = optSig(c && c.job === job ? c : card); try{ localStorage.setItem(STORE, JSON.stringify(m)); }catch(e){} }
  function unmarkSent(job){ const m = sentMap(); delete m[job]; try{ localStorage.setItem(STORE, JSON.stringify(m)); }catch(e){} }
  function wasSent(job, c){
    if(!job) return false; const v = sentMap()[job]; if(!v) return false;
    const ref = (c && c.job === job) ? c : ((card && card.job === job) ? card : null);
    if(!ref || !ref.options) return true;
    return v === optSig(ref);
  }
  const MENU_STORE = 'thryd_menu_sent';
  const MENU_DEDUPE_MS = 120000;
  function menuKey(run, action){ return String(run || '') + '::' + String(action || ''); }
  function menuRecent(run, action){
    try{
      const m = JSON.parse(localStorage.getItem(MENU_STORE) || '{}') || {};
      const t = +m[menuKey(run, action)] || 0;
      return t && (Date.now() - t) < MENU_DEDUPE_MS;
    }catch(e){ return false; }
  }
  function markMenu(run, action){
    try{
      const m = JSON.parse(localStorage.getItem(MENU_STORE) || '{}') || {};
      m[menuKey(run, action)] = Date.now();
      localStorage.setItem(MENU_STORE, JSON.stringify(m));
    }catch(e){}
  }
  function uid(prefix){
    try{ if(root.crypto && crypto.randomUUID) return prefix + crypto.randomUUID(); }catch(e){}
    return prefix + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  }
  const sleep = ms => new Promise(z => setTimeout(z, ms));
  // v630 (Jesuye 2:39 PM "on page refresh, i should still know jump ahead has been sent"): every Send (card pick,
  // menu or lock tap) is kept in localStorage {run, job|action, label, event_id, sent_at} and shown as a
  // 'sent · time · waiting' pill until open_card.json shows that event as seated/done (resolved[] / no longer
  // pending) or the job has moved on; then '✓ done' for a few seconds and the entry is cleared.
  const SENT_LOG = 'thryd_sent_log_v630';
  const SENT_TTL = 6 * 3600 * 1000, DONE_MS = 5000;
  function sentLog(){ try{ const a = JSON.parse(localStorage.getItem(SENT_LOG) || '[]'); return Array.isArray(a) ? a.filter(e => e && e.event_id && Date.now() - (+e.sent_at || 0) < SENT_TTL) : []; }catch(e){ return []; } }
  function saveSentLog(a){
    const typed = a.filter(e => e.kind === 'typed').slice(-20), rest = a.filter(e => e.kind !== 'typed').slice(-12);   // v645: typed bursts never evict a pick / tap
    try{ localStorage.setItem(SENT_LOG, JSON.stringify(rest.concat(typed).sort((x, y) => (+x.sent_at || 0) - (+y.sent_at || 0)))); }catch(e){}
  }
  function logSent(e){ const a = sentLog().filter(x => x.event_id !== e.event_id); a.push(Object.assign({sent_at: Date.now()}, e)); saveSentLog(a); if(e.kind !== 'typed'){ kickLane(); startFastPoll(); } pillTick(); }
  // v645 (Jesuye 11/27 1:59 PM pills hung on 'waiting'; 2:00 PM "add an x next to a waiting status in case we want to
  // cancel the request"): each pill reads the box's plain answer (open_card note / relay reply), says so when the box
  // has not confirmed, and a \u2715 cancels the request by event_id: the card unlocks at once, the box drops the event if
  // it has not acted on it yet, and says plainly when it already has. A cancel never unseats anything.
  const NOTE_MS = 15000, QUIET_MS = 180000, TYPED_SHOW_MS = 3000, TYPED_TTL = 600000;
  function patchSent(eid, patch){ const a = sentLog(); const e = a.find(x => x.event_id === eid); if(!e) return null; Object.assign(e, patch); saveSentLog(a); return e; }
  function dropSent(eids){ const set = new Set(eids); saveSentLog(sentLog().filter(e => !set.has(e.event_id))); }
  function pillWhat(e){ return e.kind === 'pick' ? (e.job + ' pick') : (e.kind === 'typed' ? (e.label || 'typed line') : (e.label || e.action || 'tap')); }
  function pillState(e, j, now){
    now = now || Date.now();
    const what = pillWhat(e);
    const res = j && (j.resolved || []).find(x => x && x.event_id === e.event_id);
    const p = (j && j.pending) || {};
    const pend = (p.pick && p.pick.event_id === e.event_id) ? p.pick : (p.menu || []).find(x => x && x.event_id === e.event_id);
    const note = (res && res.note) || (pend && pend.note) || e.note || '';
    if(e.cancel === 'cancelled' || (res && res.status === 'cancelled')) return {text: '\u2715 ' + what + ' cancelled', cls: 'done', x: false};
    if(e.cancel === 'too_late') return {text: what + ' \u00b7 ' + (e.note || 'already done \u2014 can\u2019t cancel'), cls: 'done', x: false};
    if(e.done_at || sentResolved(e, j)) return {text: note ? (what + ' \u00b7 ' + note) : ('\u2713 ' + what + ' done'), cls: 'done', x: false};
    if(e.cancel === 'sending' && now - (+e.cancel_at || 0) < 45000) return {text: what + ' \u00b7 cancelling\u2026', cls: 'busy', x: false};
    if(e.cancel === 'sending' || e.cancel === 'unconfirmed') return {text: what + ' \u00b7 cancel not confirmed \u00b7 tap \u2715 to retry', cls: 'err', x: true};
    const tm = e.sent_at ? hhmm(new Date(+e.sent_at).toISOString()) : '';
    const head = what + ' sent' + (tm ? ' \u00b7 ' + tm : '');
    if(note) return {text: head + ' \u00b7 ' + note, cls: '', x: true};
    const age = now - (+e.sent_at || 0);
    if(e.receipt_at || pend) return {text: head + (age > QUIET_MS ? ' \u00b7 received, no answer yet' : ' \u00b7 received \u00b7 waiting'), cls: '', x: true};
    if(e.unconfirmed || age > RECEIPT_MS + 2000) return {text: head + ' \u00b7 box hasn\u2019t confirmed', cls: 'err', x: true};
    return {text: head + ' \u00b7 waiting', cls: '', x: true};
  }
  let pillT = 0;
  function pillTick(){
    if(pillT) return;
    pillT = setInterval(() => {
      const live = sentLog().filter(e => !e.done_at);
      if(!live.length){ clearInterval(pillT); pillT = 0; }
      try{ settleSent(meta || card); updateStrip(); }catch(err){}
    }, 5000);
  }
  // the card / tap can be sent again at once after a cancel
  function liftLock(e){
    if(e.kind === 'pick'){
      unmarkSent(e.job);
      if(pendingSend && pendingSend.body && pendingSend.body.event_id === e.event_id) pendingSend = null;
      if(card && card.job === e.job) status = {job: e.job, text: 'Cancelled \u2014 pick again when you\u2019re ready.', kind: ''};
    } else if(e.kind === 'menu'){
      Object.keys(pendingMenu).forEach(k => { if(pendingMenu[k] && pendingMenu[k].body && pendingMenu[k].body.event_id === e.event_id) delete pendingMenu[k]; });
      try{ const mm = JSON.parse(localStorage.getItem(MENU_STORE) || '{}') || {}; delete mm[menuKey(e.run, e.action)]; localStorage.setItem(MENU_STORE, JSON.stringify(mm)); }catch(err){}
    }
  }
  function relock(e){ if(e.kind === 'pick' && card && card.job === e.job) markSent(e.job, card); else if(e.kind === 'menu') markMenu(e.run, e.action); }
  function cancelBody(e, cid){
    return {v:1, type:'cancel', event_id:cid, rid:cid + '-r', target:e.event_id,
      target_type: e.kind === 'pick' ? 'card_pick' : (e.kind === 'typed' ? 'call' : 'menu_action'),
      run: e.run || (card && card.run) || undefined, source:'projector', client_ts:new Date().toISOString()};
  }
  async function cancelSent(eid){
    const e = sentLog().find(x => x.event_id === eid);
    if(!e || e.done_at || (e.cancel === 'sending' && Date.now() - (+e.cancel_at || 0) < 45000)) return;
    const cid = e.cancel_id || uid('cancel-');                 // a retry re-sends the SAME cancel (the box dedupes it)
    patchSent(eid, {cancel: 'sending', cancel_id: cid, cancel_at: Date.now()});
    liftLock(e);
    try{ render(); }catch(err){}
    log({event: 'cancel', target: eid, kind: e.kind});
    const body = cancelBody(e, cid);
    let m = null;
    try{ const r = await post(body); if(r && r.ok) m = await awaitReply(body, Math.floor(Date.now() / 1000) - 5, r, RECEIPT_MS); }catch(err){}
    applyCancel(eid, m);
  }
  function applyCancel(eid, m){
    const e = sentLog().find(x => x.event_id === eid); if(!e) return null;
    let out;
    if(m && m.status === 'too_late'){ out = patchSent(eid, {cancel: 'too_late', note: m.note || 'already done \u2014 can\u2019t cancel', done_at: Date.now()}); relock(e); }
    else if(m && (m.status === 'cancelled' || m.ok)) out = patchSent(eid, {cancel: 'cancelled', done_at: Date.now()});
    else out = patchSent(eid, {cancel: 'unconfirmed'});
    try{ updateStrip(); }catch(err){}
    setTimeout(() => { try{ settleSent(meta || card); updateStrip(); }catch(err){} }, NOTE_MS + 300);
    return out;
  }
  // a \u2715 for a waiting entry this browser did not send (open_card pending): adopt it into the log, then cancel
  function adoptX(e){
    const x = document.createElement('button'); x.type = 'button'; x.className = 'aicx'; x.textContent = '\u2715';
    x.title = 'cancel this request'; x.setAttribute('aria-label', 'cancel ' + pillWhat(e));
    tapOnce(x, () => { if(!sentLog().some(y => y.event_id === e.event_id)) logSent(Object.assign({sent_at: Date.now()}, e)); cancelSent(e.event_id); });
    return x;
  }
  function cancelTyped(){ sentLog().filter(e => e.kind === 'typed' && !e.done_at && e.cancel !== 'sending').forEach(e => cancelSent(e.event_id)); }
  // typed lines (the typeline's own 'call' posts) get one shared pill while the box has not answered them
  let typedT = 0;
  function watchTyped(){
    if(typedT) return;
    typedT = setInterval(typedPoll, 3000);
  }
  async function typedPoll(){
    {
      const ws = sentLog().filter(e => e.kind === 'typed' && !e.done_at && !e.cancel);
      const old = sentLog().filter(e => e.kind === 'typed' && Date.now() - (+e.sent_at || 0) > TYPED_TTL).map(e => e.event_id);
      if(old.length) dropSent(old);
      if(!ws.length){ clearInterval(typedT); typedT = 0; try{ updateStrip(); }catch(err){} return; }
      const bases = {};
      ws.forEach(e => { if(e.reply) (bases[e.reply] = bases[e.reply] || []).push(e); });
      const got = [];
      for(const base of Object.keys(bases)){
        const t0 = Math.min.apply(null, bases[base].map(e => Math.floor((+e.sent_at || 0) / 1000) - 5));
        try{
          const getter = root.thrydNtfyGet || ((u, ms) => fetch(u, {cache: 'no-store'}));
          const tx = await (await getter(base + '/json?poll=1&since=' + t0, 8000)).text();
          const ids = new Set();
          for(const l of String(tx).split('\n')){ if(!l) continue; try{ const m = JSON.parse(JSON.parse(l).message || '{}'); if(m.event_id) ids.add(m.event_id); if(m.rid) ids.add(m.rid); }catch(err){} }
          bases[base].forEach(e => { if(ids.has(e.event_id) || ids.has(e.event_id + '-r') || (e.rid && ids.has(e.rid))) got.push(e.event_id); });
        }catch(err){}
      }
      if(got.length) dropSent(got);
      try{ updateStrip(); }catch(err){}
    }
  }
  function hookTyped(){
    const tl = root.thrydTypelinePost;
    if(!tl || tl._v645) return !!tl;
    const w = async function(body, kind){
      const r = await tl.apply(this, arguments);
      try{
        if(body && body.type === 'call' && body.source === 'cli' && body.event_id && r && r.ok){
          const reply = r.reply || (r.endpoint ? String(r.endpoint).replace(/\/?$/, '') + '-r' : null);
          logSent({kind: 'typed', run: card && card.run, label: String(body.raw || body.text || 'typed line').slice(0, 40), event_id: body.event_id, rid: body.rid, reply});
          watchTyped();
        }
      }catch(err){}
      return r;
    };
    w._v645 = true; root.thrydTypelinePost = w; return true;
  }
  function jn(j){ const m = /^j(\d+)$/i.exec(String(j || '')); return m ? +m[1] : 0; }
  function atMs(iso){ const t = Date.parse(iso || ''); return isNaN(t) ? 0 : t; }
  // v682: event_id match tolerates a trailing -r (the reply id) so a pill still clears
  function sameEventId(a, b){
    a = String(a || ''); b = String(b || '');
    if(!a || !b) return false;
    if(a === b) return true;
    const norm = s => s.replace(/-r$/i, '');
    return norm(a) === norm(b);
  }
  function livePayload(j){
    // a banked preview has no resolved[] / last_seat; always judge chips against the live payload
    if(meta && !meta.preview && (meta.resolved || meta.last_seat || meta.job || meta.seated_job)) return meta;
    return j;
  }
  // is a sent entry finished, judged from an open_card payload?
  function sentResolved(e, j){
    if(!e) return false;
    j = livePayload(j);
    if(!j) return false;
    if((j.resolved || []).some(x => x && sameEventId(x.event_id, e.event_id))) return true;
    if(e.kind === 'pick' && e.job && (j.resolved || []).some(x => x && x.job === e.job && (x.status === 'seated' || x.status === 'done'))) return true;
    const p = j.pending || {};
    const stillPending = (p.pick && sameEventId(p.pick.event_id, e.event_id)) || (p.menu || []).some(x => x && sameEventId(x.event_id, e.event_id));
    if(stillPending) return false;
    if(j.run && e.run && j.run !== e.run) return true;
    const seatedN = Math.max(jn(j.last_seat && j.last_seat.job), jn(j.seated_job));
    const live = Math.max(jn(j.job), seatedN, liveN(j));
    if(e.kind === 'pick'){
      if(jn(e.job) && seatedN >= jn(e.job)) return true;
      if(jn(e.job) && live > jn(e.job)) return true;
      return false;
    }
    // menu / lock tap: the job moved on since it was sent
    if(e.job && live > jn(e.job)) return true;
    if(!e.job && j.open && j.job && atMs(j.at) > (+e.sent_at || 0) + 15000) return true;
    return false;
  }
  function settleSent(j){
    j = livePayload(j);
    const a = sentLog(); let changed = false;
    a.forEach(e => {
      if(e.kind === 'typed') return;
      const res = j && (j.resolved || []).find(x => x && x.event_id === e.event_id);
      if(res && res.note && e.note !== res.note){ e.note = res.note; changed = true; }
      if(res && res.status === 'cancelled' && !e.cancel){ e.cancel = 'cancelled'; changed = true; }
      if(!e.done_at && sentResolved(e, j)){ e.done_at = Date.now(); changed = true; }
    });
    const keep = a.filter(e => !(e.done_at && Date.now() - e.done_at > ((e.note || e.cancel) ? NOTE_MS : DONE_MS)));
    if(changed || keep.length !== a.length) saveSentLog(keep);
    if(changed) setTimeout(() => { try{ settleSent(meta || card); updateStrip(); }catch(e){} }, NOTE_MS + 200);
    return changed;
  }
  function sentPills(run){
    const j = meta || card, now = Date.now();
    const all = sentLog().filter(e => !run || !e.run || e.run === run);
    const pill = (text, cls, onX, xLabel, eid) => {
      const w = document.createElement('div'); w.className = 'aicwait aicsent' + (cls ? ' ' + cls : ''); w.setAttribute('role', 'status');
      if(eid) w.dataset.eid = eid;
      const d = document.createElement('span'); d.className = 'dot'; w.appendChild(d);
      const t = document.createElement('span'); t.textContent = text; w.appendChild(t);
      if(onX){ const x = document.createElement('button'); x.type = 'button'; x.className = 'aicx'; x.textContent = '\u2715'; x.title = 'cancel this request'; x.setAttribute('aria-label', 'cancel ' + xLabel); tapOnce(x, onX); w.appendChild(x); }
      return w;
    };
    const out = all.filter(e => e.kind !== 'typed').map(e => { const s = pillState(e, j, now); return pill(s.text, s.cls, s.x ? () => cancelSent(e.event_id) : null, pillWhat(e), e.event_id); });
    const typed = all.filter(e => e.kind === 'typed' && (e.cancel || e.done_at || now - (+e.sent_at || 0) > TYPED_SHOW_MS));
    const tw = typed.filter(e => !e.cancel && !e.done_at);
    if(tw.length){
      const n = tw.length, tm = hhmm(new Date(+tw[0].sent_at).toISOString());
      const late = now - (+tw[0].sent_at || 0) > RECEIPT_MS + 2000;
      out.push(pill((n === 1 ? ('\u201c' + tw[0].label + '\u201d') : (n + ' typed lines')) + ' sent' + (tm ? ' \u00b7 ' + tm : '') + (late ? ' \u00b7 box hasn\u2019t answered' : ' \u00b7 waiting'), late ? 'err' : '', cancelTyped, 'typed lines'));
    }
    typed.filter(e => e.cancel || e.done_at).forEach(e => { const s = pillState(e, j, now); out.push(pill(s.text, s.cls, s.x ? () => cancelSent(e.event_id) : null, pillWhat(e), e.event_id)); });
    return out;
  }
  // v630 card lane: the box publishes each changed open card to ntfy <drag topic>-c (chunked) the moment it is
  // seated, so the panel need not wait for a Pages build. Polled every 5 s only while a Send is waiting (max 6 min).
  let laneTimer = 0;
  function laneBase(){
    const DG = (root.thrydDrag && root.thrydDrag()) || root.DRAG || {};
    return DG.endpoint ? String(DG.endpoint).replace(/\/?$/, '') + '-c' : null;
  }
  // v746 (2026-12-22): ntfy.sh has a 250/day IP quota; listen on ntfy.envs.net first and ntfy.sh too.
  function laneBasesFrom(base){
    if(!base) return [];
    const out = [];
    if(/\/\/ntfy\.sh\//i.test(base)) out.push(base.replace(/\/\/ntfy\.sh\//i, '//ntfy.envs.net/'));
    out.push(base);
    return out;
  }
  async function laneFetchOne(base){
    const getter = root.thrydNtfyGet || ((u, ms) => fetch(u, {cache: 'no-store'}));
    const tx = await (await getter(base + '/json?poll=1&since=15m', 8000)).text();
    const by = {};
    for(const l of String(tx).split('\n')){
      if(!l) continue; let m, x;
      try{ m = JSON.parse(l); x = JSON.parse(m.message || '{}'); }catch(e){ continue; }
      if(!x || x.k !== 'open_card' || !x.id) continue;
      const g = by[x.id] = by[x.id] || {n: x.n, parts: {}, t: 0};
      g.parts[x.i] = x.part; g.t = Math.max(g.t, +m.time || 0);
    }
    let best = null;
    Object.keys(by).forEach(id => { const g = by[id]; if(Object.keys(g.parts).length === g.n && (!best || g.t > best.t)) best = g; });
    if(!best) return null;
    try{ let raw = ''; for(let i = 0; i < best.n; i++) raw += best.parts[i]; return JSON.parse(raw); }catch(e){ return null; }
  }
  async function laneFetch(){
    const base = laneBase(); if(!base) return null;
    let best = null;
    for(const b of laneBasesFrom(base)){
      try{
        const j = await laneFetchOne(b);
        if(j && (!best || atMs(j.at) > atMs(best.at))) best = j;
      }catch(e){}
    }
    return best;
  }
  // v632 (Jesuye 3:00 PM "pls implement!"): the lane is read ALWAYS, not only while a Send waits: ntfy SSE
  // streams (EventSource, idle = no CPU, no polling) with since=10m, reopened when the tab comes back; if streams
  // cannot open, a 10 s JSON poll. Whichever of lane or Pages has the newest `at` wins; chunks dedupe by card id.
  let esList = [], esFails = 0, laneBuf = {}, laneSeen = '';
  function laneAnyOpen(){ return esList.some(x => x && x.readyState !== 2); }
  function laneTake(x, t){
    if(!x || x.k !== 'open_card' || !x.id || x.id === laneSeen) return;
    const g = laneBuf[x.id] = laneBuf[x.id] || {n: x.n, parts: {}, t: 0};
    g.parts[x.i] = x.part; g.t = Math.max(g.t, +t || 0);
    if(Object.keys(g.parts).length !== g.n) return;
    let j = null; try{ let raw = ''; for(let i = 0; i < g.n; i++) raw += g.parts[i]; j = JSON.parse(raw); }catch(e){ return; }
    delete laneBuf[x.id];
    laneOffer(j, x.id);
  }
  function laneOffer(j, id){
    if(!j || typeof j !== 'object') return;
    if(id) laneSeen = id;
    if(meta && atMs(j.at) <= atMs(meta.at)) return;           // not newer than what we show
    applyCard(j, 'lane');
  }
  function laneTick(){
    laneTimer = 0;
    if(document.hidden || laneAnyOpen()) return;
    laneFetch().then(j => laneOffer(j)).catch(() => {})
      .finally(() => { if(!laneTimer && !laneAnyOpen()) laneTimer = setTimeout(laneTick, 10000); });
  }
  let laneBaseP = null;
  function laneBaseAsync(){
    const b = laneBase(); if(b) return Promise.resolve(b);
    if(!laneBaseP) laneBaseP = fetch('data/drag.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.json() : null)
      .then(d => (d && d.endpoint) ? String(d.endpoint).replace(/\/?$/, '') + '-c' : null).catch(() => null)
      .finally(() => { setTimeout(() => { laneBaseP = null; }, 30000); });
    return laneBaseP;
  }
  function laneOpen(){
    if(document.hidden || laneAnyOpen()) return;
    laneBaseAsync().then(base => {
      if(!base || document.hidden || laneAnyOpen()) return;
      if(typeof root.EventSource !== 'function' || esFails >= 3){ if(!laneTimer) laneTimer = setTimeout(laneTick, 500); return; }
      const bases = laneBasesFrom(base);
      esList = [];
      for(const b of bases){
        try{
          const s = new EventSource(b + '/sse?since=10m');
          s.onopen = () => { esFails = 0; };
          s.onmessage = ev => { try{ const m = JSON.parse(ev.data); if(m && m.message) laneTake(JSON.parse(m.message), m.time); }catch(e){} };
          s.onerror = () => {
            if(s.readyState === 2){
              esList = esList.filter(x => x !== s);
              if(!laneAnyOpen()){ esFails++; setTimeout(laneOpen, 5000 * esFails); }
            }
          };
          esList.push(s);
        }catch(e){}
      }
      if(!esList.length){ esFails++; if(!laneTimer) laneTimer = setTimeout(laneTick, 500); }
    });
  }
  function laneClose(){ esList.forEach(s => { try{ s && s.close(); }catch(e){} }); esList = []; if(laneTimer){ clearTimeout(laneTimer); laneTimer = 0; } }
  document.addEventListener('visibilitychange', () => { if(document.hidden) laneClose(); else laneOpen(); });
  function kickLane(){ laneOpen(); if(!laneTimer) laneTimer = setTimeout(laneTick, 1500); }
  // v622 (Jesuye 12:39 PM "there is a http error", HTTP 429): card picks and menu taps no longer share the
  // busy drag/drift lane. They go through the typeline lane (own ntfy.sh topic, plus the independent backup
  // host ntfy.envs.net in parallel after 8 s), and a 429 / network failure backs off (Retry-After) and retries
  // on its own, up to 3 tries, before anything is shown as an error.
  function friendly(x){
    const t = String((x && (x.message || x.status)) || x || '');
    if(/429/.test(t)) return 'the network is busy right now';
    if(/timed? ?out|timeout/i.test(t)) return 'the network timed out';
    if(/no_endpoint|intake not loaded/i.test(t)) return 'the page is still loading \u00b7 reload it';
    if(/failed to fetch|network/i.test(t)) return 'no connection';
    return t || 'no response';
  }
  async function post(body, onRetry){
    const tl = root.thrydTypelinePost, np = root.thrydNtfyPost;
    if(!tl && !np) throw new Error('intake not loaded \u00b7 reload the page');
    let lastR = null, lastE = null;
    for(let i = 0; i < 3; i++){
      lastR = null; lastE = null;
      try{
        const r = tl ? await tl(body, 'card') : await np(body, 'call');
        if(r && r.ok) return r;
        lastR = r;
      }catch(e){ lastE = e; }
      if(i === 2) break;
      let wait = i ? 8000 : 3000;
      const ra = lastR && lastR.retryAfter; const n = parseInt(ra, 10);
      if(isFinite(n)) wait = Math.min(30000, Math.max(1000, n * 1000));
      log({event: 'post_retry', type: body.type, try: i + 1, wait, why: lastR ? ('HTTP ' + lastR.status) : String(lastE && lastE.message || lastE)});
      try{ onRetry && onRetry(i + 1, wait, lastR ? ('HTTP ' + lastR.status) : lastE); }catch(e){}
      await sleep(wait);
    }
    if(lastR) return lastR;
    throw lastE || new Error('no response');
  }
  // Wait for the validator's answer on the reply topic (same pattern as stage.js taps).
  async function awaitReply(body, t0, r, limitMs, waits){
    const DG = (root.thrydDrag && root.thrydDrag()) || root.DRAG || {};
    // the reply comes back on <the topic it was posted to>-r (relay.py); backup posts carry r.reply
    const base = (r && r.reply) || (r && r.endpoint ? String(r.endpoint).replace(/\/?$/, '') + '-r' : null) || DG.reply || (DG.endpoint ? String(DG.endpoint).replace(/\/?$/, '') + '-r' : null);
    const plan = waits || (limitMs ? [1000, 1500, 2000, 2500, 3000, 4000, 6000] : [1500, 2500, 4000, 6000, 8000, 12000]);
    let spent = 0;
    for(const w of plan){
      if(limitMs && spent >= limitMs) break;
      await sleep(w); spent += w;
      if(seenResolved(body.event_id)) return {ok: true, status: 'seated', event_id: body.event_id, via: 'open_card'};   // v644: the seat itself is a receipt
      if(!base) continue;
      try{
        const getter = root.thrydNtfyGet || ((u, ms) => fetch(u, {cache: 'no-store'}));
        const tx = await (await getter(base + '/json?poll=1&since=' + t0, 8000)).text();
        for(const l of String(tx).split('\n')){ if(!l) continue; let m; try{ m = JSON.parse(l); m = JSON.parse(m.message || '{}'); }catch(e){ continue; }
          if(m.rid === body.rid || m.event_id === body.event_id) return m; }
      }catch(e){}
    }
    return null;
  }
  // v740: ports of option_letters.letter_of / strip_letter (thryd-db)
  const LETTER_PREFIX = /^\s*([a-d])\)\s+/;
  function letterOfLabel(x){ const m = typeof x === 'string' ? x.match(LETTER_PREFIX) : null; return m ? m[1] : null; }
  function stripLetterLabel(x){ return typeof x === 'string' ? x.replace(LETTER_PREFIX, '') : x; }
  function isLiveOpt(o){ return /^\s*\ud83c\udfa5\s*$/.test(String((o && o.label) || '')) || (/^j\d+:\s*\ud83c\udfa5\s*$/i.test(String((o && o.value) || ''))); }
  // Pull the tweet line out of an option: explicit `line`, else the value without its "jN: " prefix.
  function tweetLine(o){
    if(o && typeof o.line === 'string') return o.line;
    const v = String((o && o.value) || '').replace(/^j\d+:\s*/i, '');
    return /^\s*\ud83c\udfa5\s*$/.test(v) ? '' : v;
  }

  // Keep the dragged box (and its [[god]] header) on screen after it grows or the window resizes.
  function reclamp(){
    // v623: same rule as the drag (intent_ai.js clampPos): the box may hang off an edge, the [[god]] header strip may not
    const ai = AI(); if(ai && typeof ai.clampBox === 'function'){ try{ ai.clampBox(); }catch(e){} }
  }
  addEventListener('resize', () => { try{ reclamp(); liftForKeyboard(); }catch(e){} }, {passive: true});

  // v656: keep the docked typeline above the on-screen keyboard (visualViewport on iOS/Android).
  function keyboardGap(){
    const vv = window.visualViewport;
    if(!vv) return 0;
    return Math.max(0, (window.innerHeight || 0) - (vv.height + vv.offsetTop));
  }
  function liftForKeyboard(){
    const b = document.getElementById('aibox');
    if(!b || !b.classList.contains('on')) return;
    const vv = window.visualViewport;
    const gap = keyboardGap();
    if(gap > 40 && vv){
      b.dataset.kbLift = '1';
      b.style.maxHeight = Math.max(160, Math.floor(vv.height - 12)) + 'px';
      const dragged = !!(b.style.top && b.style.top !== 'auto');
      if(dragged){
        if(b.dataset.kbTop == null) b.dataset.kbTop = b.style.top;
        const r = b.getBoundingClientRect();
        const vvBottom = vv.offsetTop + vv.height;
        if(r.bottom > vvBottom - 8){
          b.style.top = Math.max(0, r.top - (r.bottom - (vvBottom - 8))) + 'px';
        }
      } else {
        b.style.bottom = (gap + 8) + 'px';
      }
    } else if(b.dataset.kbLift){
      delete b.dataset.kbLift;
      b.style.maxHeight = '';
      if(b.dataset.kbTop != null){ b.style.top = b.dataset.kbTop; delete b.dataset.kbTop; }
      else if(!(b.style.top && b.style.top !== 'auto')) b.style.bottom = '';
      try{ reclamp(); }catch(e){}
    }
  }
  function armKeyboardLift(){
    if(armKeyboardLift.done) return;
    armKeyboardLift.done = true;
    const vv = window.visualViewport;
    if(vv){
      const go = () => { try{ liftForKeyboard(); }catch(e){} };
      vv.addEventListener('resize', go, {passive: true});
      vv.addEventListener('scroll', go, {passive: true});
    }
    addEventListener('focusin', ev => {
      const t = ev.target;
      if(t && t.closest && t.closest('#aicard .aicdock, #aicard .aicfree, form.airow')) setTimeout(() => { try{ liftForKeyboard(); }catch(e){} }, 50);
    }, true);
    addEventListener('focusout', () => setTimeout(() => { try{ liftForKeyboard(); }catch(e){} }, 80), true);
  }

  function mount(){
    const b = box(); if(!b) return;
    b.classList.add('cards-on');
    try{ const ta = b.querySelector('form.airow textarea'); if(ta && innerWidth < 560) ta.placeholder = 'type a call \u00b7 or say it'; }catch(e){}
    let jobEl = document.getElementById('aicard');
    if(!jobEl){
      jobEl = document.createElement('div'); jobEl.id = 'aicard';
      const form = b.querySelector('form.airow') || b.firstChild;
      b.insertBefore(jobEl, form);
    }
    let menuEl = document.getElementById('aimenu');
    if(!menuEl){
      menuEl = document.createElement('div'); menuEl.id = 'aimenu';
      b.appendChild(menuEl);
    }
    armKeyboardLift();
    try{ paintModeBadge(); }catch(e){}
    return {jobEl, menuEl};
  }

  const LEADS = [/^(Where things stand:)\s*/i, /^(What just happened:)\s*/i, /^(\ud83d\udcd6 Now:)\s*/];
  function angleOf(c){
    const A = root.__thrydAngle;
    if(!A || !c || !c.angles || !Array.isArray(c.angles.list) || !c.angles.list.length) return null;
    if(A.job !== c.job || A.run !== c.run) return null;
    const L = c.angles.list;
    return {A: A, L: L, a: (A.i >= 0 && A.i < L.length) ? L[A.i] : null, you: (c.angles.you && c.angles.you !== 'you') ? ('you (' + c.angles.you + ')') : 'you'};
  }
  function angleText(c){
    const v = angleOf(c);
    const text = String((c && c.prompt) || '');
    if(!v || !v.a) return text;
    return text.split('\n').map(line => {
      if(/^\s*What just happened:/i.test(line)) return 'What just happened: ' + v.a.text;
      if(v.a.now && /^\s*(?:\ud83d\udcd6\s*)?Now:/i.test(line)) return '\ud83d\udcd6 Now: ' + v.a.now;
      return line;
    }).join('\n');
  }
  function angleChip(c){
    const v = angleOf(c);
    if(!v || !v.A.started) return null;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'aicangle'; b.id = 'aicangle';
    const label = v.a ? v.a.label : v.you;
    b.appendChild(document.createTextNode('\ud83d\udd04 you are: ' + label + ' '));
    const d = document.createElement('span'); d.className = 'dots';
    const total = v.L.length + 1;
    for(let k = 0; k < total; k++){ const i = document.createElement('i'); const idx = k - 1; if(idx === v.A.i) i.className = 'on'; d.appendChild(i); }
    b.appendChild(d);
    b.title = 'Turn around: the same moment from another person in it';
    let last = 0, sx = 0, sy = 0;
    const fire = e => {
      if(e){ e.preventDefault(); e.stopPropagation(); }
      const n = Date.now();
      if(n - last < 400) return;
      last = n;
      if(root.__thrydTurnTap) root.__thrydTurnTap();
    };
    b.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; e.stopPropagation(); });
    b.addEventListener('pointerup', e => { if(Math.hypot((e.clientX||0)-sx,(e.clientY||0)-sy) > 12) return; fire(e); });
    b.addEventListener('click', fire);
    ['touchstart', 'mousedown'].forEach(ev => b.addEventListener(ev, e => e.stopPropagation(), ev === 'touchstart' ? {passive: true} : false));
    return b;
  }
  function promptEl(text, hold, fade, c){
    const lines = stripTownhallEcho(String(text || '')).split('\n').map(x => x.trim()).filter(Boolean);
    const frag = document.createDocumentFragment();
    if(!lines.length && !hold) return frag;
    const wrap = document.createElement('div'); wrap.className = 'aicnarr';
    const t = document.createElement('div'); t.className = 'aictitle'; t.textContent = (lines[0] || ''); wrap.appendChild(t);
    const chip = hold ? null : angleChip(c); if(chip) wrap.appendChild(chip);
    const body = document.createElement('div'); body.className = 'aicprompt' + (hold ? ' narrhold' : '') + (fade ? ' narrfade' : '');
    if(hold){
      const sh = document.createElement('div'); sh.className = 'narrshimmer';
      sh.setAttribute('role', 'status');
      sh.setAttribute('aria-label', 'the story is unfolding\u2026');
      body.appendChild(sh);
      wrap.appendChild(body);
      frag.appendChild(wrap);
      return frag;
    }
    lines.slice(1).forEach(line => {
      const p = document.createElement('p');
      let lead = null;
      for(const re of LEADS){ const m = line.match(re); if(m){ lead = m[1]; line = line.slice(m[0].length); break; } }
      if(lead){ const s = document.createElement('span'); s.className = 'lead'; s.textContent = lead.replace(/:$/, ''); p.appendChild(s); }
      else if(/tapped .* times/i.test(line)) p.className = 'tap';
      if(lead && /Now/.test(lead)) p.className = 'now';
      p.appendChild(document.createTextNode(line));
      body.appendChild(p);
    });
    wrap.appendChild(body);
    frag.appendChild(wrap);
    return frag;
  }

  function setStatus(text, kind){
    status = {job: card && card.job, text: text || '', kind: kind || ''};
    const n = document.getElementById('aicnote');
    if(n){ n.textContent = status.text; n.className = 'aicnote' + (status.kind ? ' ' + status.kind : ''); }
  }
  const note = setStatus;

  // v627 (Jesuye 1:26 PM "add publish to the lock menu and remove hold and tweets from the menu")
  // v637: Hold and Tweets are back on the main row (full [[god]] navigator). Jump ahead stays lock-only.
  const PUBLISH = {label: '\ud83d\udce3 Publish', value: 'publish!'};
  function withPublish(lock){
    const out = (lock || []).slice();
    if(!out.length || out.some(o => /^(lock:\s*)?publish!?$/i.test(String(o.value || '').trim()))) return out;
    const i = out.findIndex(o => /jump ahead/i.test(String(o.value || '')));
    if(i < 0) out.push(PUBLISH); else out.splice(i, 0, PUBLISH);
    return out;
  }

  // v628: full archive safe (chat option description) under each option.
  // v659: never render an X/Twitter status URL or the old 'tweet, date, x.com/i/status/…' header.
  // Status ids may exist on the option as `_source` but are not shown. 🎥 keeps its live-view text.
    function stripTownhallEcho(s){
    return String(s || '').replace(/(?:^|\n)[ \t]*townhall\.night\s*\{[\s\S]*?\}/gi, '').replace(/\n{3,}/g, '\n\n').trim();
  }
function stripTweetUrls(s){
    if(s == null) return '';
    s = String(s);
    if(/^\s*a live view of the scene so far\s*$/i.test(s)) return s.trim();
    s = s.replace(/tweet(?:,\s*(?:19|20)\d\d-\d\d-\d\d)?,?\s*(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/i\/status\/\d+\s*:?\s*/gi, '');
    s = s.replace(/(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/(?:[A-Za-z0-9_]+\/)?status\/\d+\S*/gi, '');
    s = s.replace(/(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com(?:\/\S*)?/gi, '');
    s = s.replace(/\s*\+\s*/g, ' / ');
    s = s.replace(/\s*:\s+(?=\d+\.\s)/g, ' / ');
    s = s.replace(/(?:^|\s)\/\s*\/\s*/g, ' / ').replace(/^\s*\/\s*/, '').replace(/\s*\/\s*$/, '');
    return s.replace(/[ \t]{2,}/g, ' ').trim();
  }
  function safeText(o){
    let raw = '';
    if(o && typeof o.safe === 'string' && o.safe.trim()) raw = o.safe;
    else if(o && typeof o.description === 'string' && o.description.trim()) raw = o.description;
    if(!raw) return '';
    if(typeof isLiveOpt === 'function' && isLiveOpt(o)) return raw;
    return stripTweetUrls(raw);
  }
  function safeRows(text){
    let s = String(text || '').replace(/\s+$/, '');
    let year = '';
    const ym = s.match(/\s+(\d{4})$/);
    if(ym){ year = ym[1]; s = s.slice(0, ym.index); }
    const m = s.match(/:\s+(?=\d+\.\s)/);
    let title = '', rows = [];
    if(m){
      title = s.slice(0, m.index).trim();
      rows = s.slice(m.index + m[0].length).split(' / ').map(x => x.trim()).filter(Boolean);
    } else if(s){
      rows = [s];
    }
    if(year) title = title ? (title + ' \u00b7 ' + year) : year;
    return {title, rows};
  }
  function fillSafe(el, text){
    const {title, rows} = safeRows(text);
    el.textContent = '';
    if(title){ const h = document.createElement('div'); h.className = 'ott'; h.textContent = title; el.appendChild(h); }
    let pick = null;
    if(rows.length){
      const body = document.createElement('div'); body.className = 'otb';
      rows.forEach((line, i) => {
        if(i){ const sep = document.createElement('span'); sep.className = 'ots'; sep.textContent = ' \u00b7 '; body.appendChild(sep); }
        const r = document.createElement('span'); r.className = 'otl';
        if(/\u00ab[\s\S]*\u00bb/.test(line)){ r.classList.add('pick'); pick = r; }
        r.textContent = line;
        body.appendChild(r);
      });
      el.appendChild(body);
    }
    return pick;
  }

  // v629: seat line, lock progress, waiting-to-be-seated, lock state. Data: open_card.json last_seat / pending / lines.
  function hhmm(iso){
    try{ const d = new Date(iso); if(isNaN(d)) return ''; return d.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}); }catch(e){ return ''; }
  }
  function isLocked(m){ return !!(m && (m.lock_open || (m.next_lock_at_lines && m.lines >= m.next_lock_at_lines))); }
  function progressEl(m){
    if(!m || !m.next_lock_at_lines) return null;
    const at = +m.next_lock_at_lines, n = Math.max(0, +m.lines || 0);
    const p = document.createElement('div'); p.className = 'aicprog';
    const t = document.createElement('span'); t.className = 'n'; t.textContent = Math.min(n, 99999) + '/' + at; p.appendChild(t);
    const bar = document.createElement('span'); bar.className = 'bar'; const fill = document.createElement('i');
    fill.style.width = Math.max(2, Math.min(100, Math.round(100 * n / at))) + '%'; bar.appendChild(fill); p.appendChild(bar);
    const nx = document.createElement('span'); nx.className = 'nx';
    nx.textContent = isLocked(m) ? 'locked' : ('next lock at ' + at + (at - n > 0 ? ' \u00b7 ' + (at - n) + ' to go' : ''));
    p.appendChild(nx);
    return p;
  }
  function pendingFor(m, c){
    const pk = m && m.pending && m.pending.pick;
    if(pk && pk.job && (!c || !c.job || pk.job === c.job || !c.open)) return pk;
    // just sent from this screen, export not caught up yet
    if(c && c.open && wasSent(c.job) && !(m && m.last_seat && m.last_seat.job === c.job)) return {job: c.job, local: true};
    return null;
  }
  // v634: open async jobs from open_card.json (no new timers; age is computed on each render/SSE update).
  function prettyKind(kind){
    const k = String(kind || '').split('.')[0];
    const s = k.replace(/(ps5|ps4|fifa|nba|nfl|ufc|xbox)/ig, ' $1').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
    return s.split(/\s+/).filter(Boolean).map(w => {
      const l = w.toLowerCase();
      if(l === 'ps5' || l === 'ps4' || l === 'fifa' || l === 'nba' || l === 'nfl' || l === 'ufc' || l === 'ea') return l.toUpperCase();
      return l;
    }).join(' ');
  }
  function jobText(j){
    if(j && typeof j.text === 'string' && j.text.trim()) return j.text.trim();
    const who = String((j && j.characters) || '').split(',').map(s => s.trim()).filter(Boolean).join(' vs ');
    const game = prettyKind(j && j.kind);
    return (who && game) ? (who + ' ' + game) : (who || game || ((j && j.id) || ''));
  }
  function ago(iso, now){
    const t = Date.parse(iso || '');
    if(isNaN(t)) return '';
    const s = Math.max(0, Math.floor(((now != null ? now : Date.now()) - t) / 1000));
    if(s < 60) return 'just opened';
    if(s < 3600){ const n = Math.floor(s / 60); return n === 1 ? 'open 1 minute' : ('open ' + n + ' minutes'); }
    if(s < 86400){ const n = Math.floor(s / 3600); return n === 1 ? 'open 1 hour' : ('open ' + n + ' hours'); }
    const n = Math.floor(s / 86400); return n === 1 ? 'open 1 day' : ('open ' + n + ' days');
  }
  function asyncPills(m){
    const jobs = (m && Array.isArray(m.async_jobs)) ? m.async_jobs : [];
    return jobs.filter(j => j && (j.text || j.kind || j.characters || j.id)).map(j => {
      const open = !!(j.id && asyncOpen.has(j.id));
      const w = document.createElement('div');
      w.className = 'aicwait aicasync' + (open ? ' open' : '');
      w.setAttribute('role', 'button');
      w.setAttribute('aria-expanded', open ? 'true' : 'false');
      w.setAttribute('tabindex', '0');
      if(j.id) w.dataset.jid = j.id;
      const age = ago(j.opened_at);
      w.appendChild(document.createTextNode('\u23f3 ' + jobText(j) + ' \u00b7 waiting on real life' + (age ? ' \u00b7 ' + age : '')));
      const ax = document.createElement('div'); ax.className = 'ax';
      const bits = [];
      if(j.id) bits.push(j.id);
      if(j.run) bits.push(j.run + (j.card ? ' ' + j.card : ''));
      if(j.stake) bits.push(j.stake);
      if(j.world_time) bits.push(j.world_time);
      ax.textContent = bits.join(' \u00b7 ');
      w.appendChild(ax);
      const tog = ev => {
        ev.preventDefault(); ev.stopPropagation();
        if(!j.id) return;
        if(asyncOpen.has(j.id)) asyncOpen.delete(j.id); else asyncOpen.add(j.id);
        const on = asyncOpen.has(j.id);
        w.classList.toggle('open', on);
        w.setAttribute('aria-expanded', on ? 'true' : 'false');
      };
      w.addEventListener('click', tog);
      w.addEventListener('keydown', ev => { if(ev.key === 'Enter' || ev.key === ' ') tog(ev); });
      return w;
    });
  }
  function armSeedTypeline(m){
    const box = document.getElementById('aibox');
    if(!box) return;
    const ta = box.querySelector('form.airow textarea, form.airow input:not([type=hidden])');
    const pending = !!(m && m.seed_pending && (m.seed_pending.status === 'waiting_for_medium_link' || !m.seed_pending.status));
    box.classList.toggle('seed-wait', pending);
    if(!ta) return;
    if(pending){
      ta.placeholder = 'paste the Medium link';
      ta.setAttribute('aria-label', 'paste the Medium link');
      if(ta.dataset.seedPh !== '1'){
        ta.dataset.seedPh = '1';
        try{ ta.focus(); }catch(e){}
      }
    } else if(ta.dataset.seedPh){
      delete ta.dataset.seedPh;
      ta.removeAttribute('aria-label');
      try{ ta.placeholder = (innerWidth < 560) ? 'type a call \u00b7 or say it' : 'type a call \u00b7 teo.fold() \u00b7 or say what you want'; }catch(e){}
    }
  }
  // v656 (Jesuye 10:23–10:25 PM): when the next JOB card (jN+1) is ready, show its title
  // in the existing [[god]] alert strip (.aicwait). Not tappable; it just stays there until
  // the next job card replaces it. Skip seed / menu / lock / prayer cards. Same job number
  // on a later poll or rebuild does not re-fire. If the panel is closed, a badge sits on [[god]].
  let jobAlert = null;
  function isJobCard(j){
    if(!j || !j.open || !j.job) return false;
    if(j.kind && j.kind !== 'job') return false;
    if(!/^j\d+$/i.test(String(j.job))) return false;
    return !!((j.options || []).length);
  }
  function jobAlertTitle(j){
    const line = String((j && j.prompt) || '').split('\n').map(x => x.trim()).filter(Boolean)[0] || '';
    const title = line.replace(/\s*\u00b7\s*\d+\s+lines?\s+in\s*$/i, '').trim();
    return title || String(j.job || '');
  }
  function paintJobBadge(){
    const panelOn = !!(box() && box().classList.contains('on'));
    const hosts = [document.getElementById('aicmd'), document.getElementById('menutog')].filter(Boolean);
    hosts.forEach((host, i) => {
      let badge = host.querySelector('.aicmdalert');
      if(!jobAlert || panelOn){ if(badge) badge.remove(); return; }
      if(!badge){
        badge = document.createElement('span'); badge.className = 'aicmdalert';
        badge.id = host.id === 'aicmd' ? 'aicmdalert' : 'amenualert';
        badge.setAttribute('aria-hidden', 'true');
        host.appendChild(badge);
      }
      badge.textContent = jobAlert.job || '';
    });
  }
  function noteJobAlert(j){
    if(!isJobCard(j)) return;
    const title = jobAlertTitle(j);
    if(jobAlert && jobAlert.job === j.job){
      if(jobAlert.title !== title){ jobAlert.title = title; }
      paintJobBadge();
      return;
    }
    jobAlert = {job: j.job, title: title, run: j.run || ''};
    paintJobBadge();
  }
  function jobAlertEl(){
    if(!jobAlert || !jobAlert.title) return null;
    const w = document.createElement('div'); w.className = 'aicwait aicalert'; w.id = 'aicalert';
    w.setAttribute('role', 'status'); w.setAttribute('aria-live', 'polite');
    const d = document.createElement('span'); d.className = 'dot'; w.appendChild(d);
    w.appendChild(document.createTextNode(jobAlert.title));
    return w;
  }
  function seatStrip(){
    try{ settleSent(meta || card); }catch(err){}
    const m = meta || card, c = card;
    const wrap = document.createElement('div'); wrap.id = 'aicfb';
    const jobs = (m && Array.isArray(m.async_jobs)) ? m.async_jobs : [];
    if((!m || !m.run) && !jobs.length) return wrap;
    if(m && m.run && isLocked(m)){
      const lk = document.createElement('div'); lk.className = 'aiclock'; lk.setAttribute('role', 'status');
      const b = document.createElement('b'); b.textContent = '\ud83d\udd12 Locked \u00b7 ' + (m.lines || 0) + '/' + (m.next_lock_at_lines || m.lines || 0); lk.appendChild(b);
      wrap.appendChild(lk);
      // 12-01 (Jesuye "whhhyyy!"): a locked agenda with no open card shows its lock menu IN the panel body,
      // ⏩ Continue first, wrapped so no button is ever pushed off the edge
      const lkm = (c && c.menus && c.menus.lock) || [];
      if(lkm.length && !(c && c.open)){
        const isJ = o => /jump ahead/i.test(String(o.value || o.label || ''));
        const ord = withPublish(lkm).slice().sort((x, y) => (isJ(y) ? 1 : 0) - (isJ(x) ? 1 : 0));
        const g = document.createElement('div'); g.className = 'aiclockmenu'; g.setAttribute('aria-label', 'lock menu');
        g.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin:12px 0 4px;max-width:100%';
        ord.forEach(o => { const bt = menuBtn(o); bt.style.flex = '1 1 auto'; bt.style.maxWidth = '100%'; bt.style.whiteSpace = 'normal'; g.appendChild(bt); });
        wrap.appendChild(g);
      }
    }
    const ls = m && m.last_seat;
    if(m && m.run && ls && ls.job && (ls.lines || []).length){
      const box = document.createElement('div'); box.className = 'aicseat';
      const h = document.createElement('div'); h.className = 'sh';
      const t = document.createElement('span'); t.textContent = '\u2713 '; const b = document.createElement('b'); b.textContent = ls.job + ' seated'; t.appendChild(b);
      t.appendChild(document.createTextNode(' \u00b7 ' + ls.lines.length + ' line' + (ls.lines.length === 1 ? '' : 's') + (hhmm(ls.at) ? ' \u00b7 ' + hhmm(ls.at) : '')));
      h.appendChild(t); box.appendChild(h);
      const sl = document.createElement('div'); sl.className = 'sl';
      const hk = new Set(Array.isArray(ls.hook_lines) ? ls.hook_lines : []);
      ls.lines.forEach(x => { const r = document.createElement('div'); r.textContent = x;
        if(hk.has(x)){ r.className = 'hook'; if(/^#[0-9a-f]{6}$/i.test(ls.hook_color || '')) r.style.setProperty('--hook', ls.hook_color); }
        sl.appendChild(r); });
      box.appendChild(sl);
      const pr = progressEl(m); if(pr) box.appendChild(pr);
      wrap.appendChild(box);
    } else if(m && m.run) {
      const pr = progressEl(m); if(pr) wrap.appendChild(pr);
    }
    const pills = sentPills(m && m.run);
    const pillJobs = new Set(sentLog().filter(e => e.kind === 'pick').map(e => e.job));
    const pillLabels = new Set(sentLog().filter(e => e.kind !== 'pick').map(e => e.label));
    const pk = pendingFor(m, c);
    if(pk && !isLocked(m) && !pillJobs.has(pk.job)){
      const w = document.createElement('div'); w.className = 'aicwait'; w.setAttribute('role', 'status');
      const d = document.createElement('span'); d.className = 'dot'; w.appendChild(d);
      w.appendChild(document.createTextNode(pk.job + ' pick waiting to be seated' + (hhmm(pk.at) ? ' \u00b7 sent ' + hhmm(pk.at) : '') + (pk.note ? ' \u00b7 ' + pk.note : '')));
      if(pk.event_id) w.appendChild(adoptX({kind: 'pick', run: m.run, job: pk.job, event_id: pk.event_id}));
      wrap.appendChild(w);
    }
    const menus = ((m && m.pending && m.pending.menu) || []).filter(x => !pillLabels.has(x.label));
    const prow = document.createElement('div'); prow.className = 'aicpills';
    const seed = m && m.seed_pending;
    if(seed && seed.label){
      const w = document.createElement('div'); w.className = 'aicwait aicsent aicseed'; w.setAttribute('role','status');
      const d = document.createElement('span'); d.className = 'dot'; w.appendChild(d);
      w.appendChild(document.createTextNode(seed.label));
      prow.appendChild(w);
    }
    pills.forEach(x => prow.appendChild(x));
    // v645: taps sent from another tab / device: one pill each, with the box's note and a \u2715
    (menus || []).forEach(x => {
      const w = document.createElement('div'); w.className = 'aicwait';
      const d = document.createElement('span'); d.className = 'dot'; w.appendChild(d);
      w.appendChild(document.createTextNode((x.label || x.action || 'tap') + (x.note ? ' \u00b7 ' + x.note : ' waiting')));
      if(x.event_id) w.appendChild(adoptX({kind: 'menu', run: m.run, job: x.job || null, action: x.action, label: x.label, event_id: x.event_id}));
      prow.appendChild(w);
    });
    asyncPills(m).forEach(x => prow.appendChild(x));
    if(prow.childNodes.length) wrap.appendChild(prow);
    // v645: Jesuye's tab sat on v643 because auto-reload waits for an idle / hidden tab; offer the reload instead
    if(root.__thrydUpdateReady && root.__thrydUpdateReady > (+root.__thrydVer || 0) && root.thrydReloadNow){
      const u = document.createElement('button'); u.type = 'button'; u.className = 'aicwait aicupd';
      u.textContent = '\u21bb update ready (v' + root.__thrydUpdateReady + ') \u00b7 tap to reload';
      tapOnce(u, () => { try{ root.thrydReloadNow(); }catch(e){} });
      wrap.appendChild(u);
    }
    wrap.style.display = wrap.childNodes.length ? 'flex' : 'none';
    armSeedTypeline(m);
    return wrap;
  }
  function updateStrip(){
    const old = document.getElementById('aicfb'); if(!old) return;
    old.replaceWith(seatStrip());
    const lr = document.querySelector('#aimenu .aimrow[data-row="lock"]'); if(lr) lr.classList.toggle('hot', isLocked(meta || card));
    armSeedTypeline(meta || card);
    paintJobBadge();
  }


  function sheetKey(t){ return String(t || '').toLowerCase().replace(/\s*(?:->|=>|\u2192|\bto\b)\s*/g, '\u2192').replace(/[^\p{L}\p{N}\u2192]+/gu, ' ').replace(/\s*\u2192\s*/g, '\u2192').replace(/\s+/g, ' ').trim(); }
  // v652: Show all agendas (and every panel sheet) gets a phone-friendly ×; Escape closes the box first.
  const SHEET_CLOSED_STORE = 'thryd_sheet_closed';
  const PRAYER_PAGE = 5;
  let sheetPage = 0, sheetPageFor = '';
  let closedSheet = (function(){ try{ return String(localStorage.getItem(SHEET_CLOSED_STORE) || ''); }catch(e){ return ''; } })();
  function sheetId(s){ return String((s && s.kind) || '') + '|' + String((s && s.at) || ''); }
  function isSheetClosed(s){ return !!(s && sheetId(s) && sheetId(s) === closedSheet); }
  function closeSheet(){
    if(courtSheet){ try{ courtBatchFlush('close'); }catch(e){} courtSheet = null; courtOpenId = ''; const el0 = document.getElementById('aisheet'); if(el0) el0.remove(); try{ render(); }catch(e){} return; }
    if(rlSheet){ rlSheet = null; rlOpenId = ''; const el1 = document.getElementById('aisheet'); if(el1) el1.remove(); try{ render(); }catch(e){} return; }
    const s = (meta && meta.sheet) || (card && card.sheet);
    if(s){ closedSheet = sheetId(s); try{ localStorage.setItem(SHEET_CLOSED_STORE, closedSheet); }catch(e){} }
    const el = document.getElementById('aisheet'); if(el) el.remove();
    try{ render(); }catch(e){}
  }
  function sheetCloseBtn(){
    const b = document.createElement('button'); b.type = 'button'; b.className = 'shx';
    b.setAttribute('aria-label', 'Close'); b.title = 'Close'; b.textContent = '\u00d7';
    tapOnce(b, () => closeSheet());
    return b;
  }
  // v661: prayer answers are held on the box (no AI); the sheet shows the answer, moves the card to the back and counts.
  function isPrayerAns(v){ return /^prayer:\s*run-[0-9a-f]{4,6}\s+p\d+:\s*(yes|maybe|no)$/i.test(String(v || '').trim()); }
  function isPrayerSendAll(v){ return /^prayer:\s*send\s+all/i.test(String(v || '').trim()); }
  function isPrayerVal(v){ return isPrayerAns(v) || isPrayerSendAll(v); }
  const PLAB = {yes: 'Yes \ud83d\ude4f', maybe: 'Maybe \ud83e\udd14', no: 'No \u270b'};
  function prayerHeader(c){ return '\ud83d\ude4f Prayer jobs \u00b7 ' + c.answered + ' answered \u00b7 ' + c.listed + ' listed' + (c.sent ? ' \u00b7 ' + c.sent + ' sent' : ''); }
  function prayerRecount(s){
    const cs = s.cards || [], h = cs.filter(c => c.held).length;
    s.counts = {answered: h, listed: cs.length, sent: (s.counts && s.counts.sent) || 0};
    s.prompt = prayerHeader(s.counts);
    if(h > 0) s.send_all = {label: '\ud83d\udce8 Send all answered prayers (' + h + ')', value: 'prayer: send all ' + h, count: h}; else delete s.send_all;
  }
  // optimistic local update so the card moves the moment the box accepts the tap; the pushed sheet replaces it seconds later
  function prayerLocal(o){
    const m = /^prayer:\s*(run-[0-9a-f]{4,6})\s+(p\d+):\s*(yes|maybe|no)$/i.exec(String(o.value || '').trim());
    const s = m && ((meta && meta.sheet) || (card && card.sheet)); if(!s || s.kind !== 'prayers') return;
    const i = (s.cards || []).findIndex(c => c.id === m[2].toLowerCase() && (!c.run || c.run === m[1].toLowerCase()));
    if(i < 0) return;
    const c = s.cards.splice(i, 1)[0], v = m[3].toLowerCase();
    c.held = true; c.answer = v; c.answer_label = PLAB[v]; c.answered_at = new Date().toISOString();
    s.cards.push(c); prayerRecount(s);
    const last = Math.max(0, Math.ceil(s.cards.length / PRAYER_PAGE) - 1);
    if(sheetPage > last) sheetPage = last;
  }
  function prayerLocalSent(){
    const s = (meta && meta.sheet) || (card && card.sheet); if(!s || s.kind !== 'prayers') return;
    const n = (s.cards || []).filter(c => c.held).length; if(!n) return;
    s.cards = s.cards.filter(c => !c.held);
    s.counts = {answered: 0, listed: s.cards.length, sent: ((s.counts && s.counts.sent) || 0) + n};
    s.prompt = prayerHeader(s.counts); delete s.send_all; sheetPage = 0;
    s.body = '\ud83d\udce8 Sent ' + n + ' answered prayer' + (n === 1 ? '' : 's') + ' in one batch \u00b7 with the Chief of Staff';
    try{ render(); }catch(e){}
  }
  function fillPrayerCards(box, s){
    const cards = s.cards || [];
    const id = 'prayers';   // v661: each answer re-pushes the sheet with a new `at`; stay on the page the customer is on
    if(sheetPageFor !== id){ sheetPage = 0; sheetPageFor = id; }
    const pages = Math.max(1, Math.ceil(cards.length / PRAYER_PAGE) || 1);
    if(sheetPage >= pages) sheetPage = pages - 1;
    if(sheetPage < 0) sheetPage = 0;
    const lo = sheetPage * PRAYER_PAGE;
    const slice = cards.slice(lo, lo + PRAYER_PAGE);
    const bar = document.createElement('div'); bar.className = 'pbar';
    if(s.send_all && s.send_all.value){
      const sb = document.createElement('button'); sb.type = 'button'; sb.className = 'psend'; sb.dataset.value = s.send_all.value;
      sb.textContent = s.send_all.label;
      const sm = document.createElement('small'); sm.textContent = 'one tap delivers every held answer \u00b7 not a prayer answer'; sb.appendChild(sm);
      tapOnce(sb, () => sendMenu(sb, s.send_all));
      bar.appendChild(sb);
    }
    if(cards.length > PRAYER_PAGE){
      const nav = document.createElement('div'); nav.className = 'pnav';
      const prev = document.createElement('button'); prev.type = 'button'; prev.textContent = 'Previous'; prev.disabled = sheetPage <= 0;
      const next = document.createElement('button'); next.type = 'button'; next.textContent = 'Next'; next.disabled = sheetPage >= pages - 1;
      const pos = document.createElement('div'); pos.className = 'ppos';
      const hi = Math.min(lo + slice.length, cards.length);
      pos.textContent = (lo + 1) + '\u2013' + hi + ' of ' + cards.length;
      if(!prev.disabled) tapOnce(prev, () => { sheetPage -= 1; render(); });
      if(!next.disabled) tapOnce(next, () => { sheetPage += 1; render(); });
      nav.appendChild(prev); nav.appendChild(pos); nav.appendChild(next);
      bar.appendChild(nav);
    }
    if(bar.childNodes.length) box.appendChild(bar);
    const wrap = document.createElement('div'); wrap.className = 'pcards';
    slice.forEach(c => {
      const el = document.createElement('div'); el.className = 'pcard' + (c.held ? ' held' : '');
      if(c.id) el.dataset.id = c.id;
      if(c.prompt){ const h = document.createElement('div'); h.className = 'ppr'; h.textContent = c.prompt; el.appendChild(h); }
      if(c.from){ const f = document.createElement('div'); f.className = 'pfrom'; f.textContent = c.from; el.appendChild(f); }
      if(c.held){
        const a = document.createElement('div'); a.className = 'pans';
        a.textContent = '\u2713 Answered ' + (c.answer_label || PLAB[c.answer] || c.answer) + (hhmm(c.answered_at) ? ' \u00b7 ' + hhmm(c.answered_at) : '') + ' \u00b7 held until Send all';
        el.appendChild(a);
      }
      const opts = document.createElement('div'); opts.className = 'popts';
      (c.options || []).forEach(o => {
        const b = menuBtn(o);
        const vm = /:\s*(yes|maybe|no)$/i.exec(String(o && o.value || ''));
        if(c.held && vm && vm[1].toLowerCase() === c.answer){ b.classList.add('chosen'); b.setAttribute('aria-pressed', 'true'); }
        if(/:\s*menu$/i.test(String(o && o.value || ''))){
          tapOnce(b, () => closeSheet());
        }
        opts.appendChild(b);
      });
      el.appendChild(opts);
      wrap.appendChild(el);
    });
    box.appendChild(wrap);
  }

  // ---- v708 ⚖️ Court (Jesuye 7 Dec 2026 2:38 AM EST "court menu option ... court cases based on agenda happening ... popular many cases like prayer jobs").
  // Cases come from data/court_pool.json (static, public: roles not names). Tap a case to see the verdicts; a verdict is kept here at once and posted
  // as "court: <case id>: <ruling>"; the box writes it to thryd.db (court_verdicts), the case leaves the pool and the next export drops it.
  // Until the box takes the ruling (its server restarts) the verdict stays held on this device and is re-posted on the next open.
  const COURT_STORE = 'thryd_court_v708';
  let courtSheet = null, courtData = null, courtOpenId = '';
  function courtState(){ try{ return JSON.parse(localStorage.getItem(COURT_STORE) || '{}') || {}; }catch(e){ return {}; } }
  function courtSave(st){ try{ localStorage.setItem(COURT_STORE, JSON.stringify(st)); }catch(e){} }
  function courtOpenCases(){
    const st = courtState();
    return ((courtData && courtData.cases) || []).filter(c => !st[c.id]);
  }
  function courtHeader(){
    const st = courtState(), ruled = Object.keys(st).length, n = courtOpenCases().length;
    return '\u2696\ufe0f Court \u00b7 ' + n + ' open case' + (n === 1 ? '' : 's') + (ruled ? ' \u00b7 ' + ruled + ' ruled' : '');
  }
  function courtRebuild(){
    courtSheet = {kind: 'court', at: courtSheet ? courtSheet.at : Date.now(), prompt: courtHeader(),
      helpText: 'The court of public opinion. Tap a case, then say what the street thinks. A verdict is written to the story\u2019s db; it seats nothing.',
      cards: courtOpenCases().map(c => ({id: c.id, court: c}))};
  }
  function courtSend(id, key, label){
    const eid = 'court-' + id + '-' + key;
    const body = {v: 1, type: 'menu_action', event_id: eid, rid: eid + '-r', run: card && card.run, job: card && card.job, card: card && card.card,
      action: 'court: ' + id + ': ' + key, label: label, source: 'projector', client_ts: new Date().toISOString()};
    return post(body, null).then(r => !!(r && r.ok)).catch(() => false);
  }
  function courtFlush(){
    // v712: held rulings (including ones an older page posted one by one) leave as one batch when the Court menu opens
    const st = courtState(), inPool = new Set(((courtData && courtData.cases) || []).map(c => c.id));
    if(inPool.size) Object.keys(st).forEach(id => { if(!inPool.has(id) && st[id] && st[id].sentAt) st[id].taken = true; });
    courtSave(st);
    const q = courtQueued(st);
    if(!q.length) return;
    const first = Math.min.apply(null, q.map(id => st[id].at || Date.now()));
    if(q.length >= COURT_BATCH_N || Date.now() - first >= COURT_BATCH_MS) courtBatchFlush('open'); else courtBatchArm();
  }
  // v712 court batches (Jesuye 7 Dec 2026 3:00 PM EST "add to court the send judgements back to you in batches to prevent a.i
  // credit over spending"): a ruling is only QUEUED on this device. Queued rulings go to the box as ONE post
  // "court batch: ct_<id>: <key>, ..." when COURT_BATCH_N are waiting, COURT_BATCH_MS after the first one was queued,
  // when the Court menu closes, or when the page hides. Never one post per ruling.
  const COURT_BATCH_N = 5;
  const COURT_BATCH_MS = 10 * 60 * 1000;
  const COURT_BATCH_MAX = 40;          // items per post (keeps the post well under the box's 4000-byte body limit)
  let courtBatchTimer = 0, courtBatchSending = false, courtFlushAgain = '';
  function courtQueued(st){
    st = st || courtState();
    const inPool = (courtData && courtData.cases && courtData.cases.length) ? new Set(courtData.cases.map(c => c.id)) : null;
    return Object.keys(st).filter(id => {
      const v = st[id];
      if(!v || v.taken) return false;
      if(inPool && !inPool.has(id) && v.sentAt) return false;   // left the pool after we sent it: the box took it
      return true;
    });
  }
  function courtBatchAction(ids, st){
    return 'court batch: ' + ids.map(id => id + ': ' + st[id].key).join(', ');
  }
  function courtSendBatch(ids){
    const st = courtState();
    const bid = 'courtbatch-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const body = {v: 1, type: 'menu_action', event_id: bid, rid: bid + '-r', run: card && card.run, job: card && card.job, card: card && card.card,
      action: courtBatchAction(ids, st), label: '\u2696\ufe0f ' + ids.length + ' court ruling' + (ids.length === 1 ? '' : 's') + ' in one batch',
      source: 'projector', client_ts: new Date().toISOString()};
    const now = Date.now();
    ids.forEach(id => { if(st[id]) st[id].sentAt = now; });
    courtSave(st);
    return post(body, null).then(r => !!(r && r.ok)).catch(() => false);
  }
  function courtBatchFlush(why){
    if(courtBatchTimer){ clearTimeout(courtBatchTimer); courtBatchTimer = 0; }
    if(courtBatchSending){ if(why === 'quantum') courtFlushAgain = 'quantum'; return Promise.resolve(false); }
    const st = courtState(), q = courtQueued(st);
    if(!q.length) return Promise.resolve(false);
    const ids = q.slice(0, COURT_BATCH_MAX);
    courtBatchSending = true;
    return courtSendBatch(ids).then(ok => {
      courtBatchSending = false;
      const s2 = courtState();
      ids.forEach(id => { if(s2[id]) s2[id].ok = ok; });
      courtSave(s2);
      log({event: 'court_batch', why: why || '', count: ids.length, ok});
      if(courtSheet) menuNote(ok ? '\u2696\ufe0f ' + ids.length + ' ruling' + (ids.length === 1 ? '' : 's') + ' sent to the court in one batch \u2713'
                                 : '\u2696\ufe0f ' + ids.length + ' ruling' + (ids.length === 1 ? '' : 's') + ' held here; they go in the next batch', ok ? 'ok' : '');
      if(courtQueued().length) courtBatchArm();   // leftovers (failed post, or more than COURT_BATCH_MAX) go with the next batch
      try{ courtReloadPool(); }catch(e){}   // v714: re-read the pool so cases ruled (here or on another device) disappear
      if(courtFlushAgain){ const w = courtFlushAgain; courtFlushAgain = ''; setTimeout(() => courtBatchFlush(w), 0); }
      return ok;
    }, () => { courtBatchSending = false; return false; });
  }
  function courtReloadPool(){
    const base = rawBase() || '';
    return fetch((base || '') + 'data/court_pool.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.json() : Promise.reject(r.status))
      .catch(() => fetch('data/court_pool.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.json() : null))
      .then(d => {
        if(d && d.cases){
          courtData = d;
          const st = courtState(), inPool = new Set(d.cases.map(c => c.id));
          if(inPool.size) Object.keys(st).forEach(id => { if(!inPool.has(id) && st[id] && st[id].sentAt) st[id].taken = true; });
          courtSave(st);
          if(courtSheet){ courtRebuild(); try{ render(); }catch(e){} }
        }
        return d;
      }).catch(() => null);
  }
  function courtBatchArm(){
    if(courtBatchTimer) return;
    const st = courtState(), q = courtQueued(st);
    if(!q.length) return;
    const now = Date.now();
    // due COURT_BATCH_MS after the first queued ruling, and never sooner than COURT_BATCH_MS after the last post attempt
    const first = Math.min.apply(null, q.map(id => st[id].at || now));
    const lastSent = Math.max.apply(null, q.map(id => st[id].sentAt || 0));
    const due = Math.max(first + COURT_BATCH_MS, lastSent ? lastSent + COURT_BATCH_MS : 0);
    const wait = Math.max(1000, due - now);
    courtBatchTimer = setTimeout(() => { courtBatchTimer = 0; courtBatchFlush('timer'); }, wait);
  }
  function courtPick(c, o){
    const st = courtState();
    if(st[c.id]) return;
    st[c.id] = {key: o.key, label: o.label, at: Date.now(), queued: true};
    courtSave(st);
    courtOpenId = '';
    const n = courtQueued(st).length;
    menuNote('\u2696\ufe0f ' + o.label + ' \u2014 ruling recorded; ' + n + ' waiting to go to the court in one batch', '');
    courtRebuild(); try{ render(); }catch(e){}
    if(courtIsQuantum(c)) courtBatchFlush('quantum');   // v714: a ruling that collapses a quantum thread (the car) goes now, with anything queued
    else if(n >= COURT_BATCH_N) courtBatchFlush('count'); else courtBatchArm();
  }
  // v714: a case tied to a quantum thread carries kind "thread" in data/court_pool.json (today: the car, run-17efb0)
  function courtIsQuantum(c){ return !!c && (c.kind === 'thread' || c.quantum === true); }
  // v712: the page hiding (tab switch, phone lock, leaving) sends the queued rulings as one batch
  if(typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if(document.hidden){ try{ courtBatchFlush('hidden'); }catch(e){} } });
  if(typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', () => { try{ courtBatchFlush('pagehide'); }catch(e){} });
  if(typeof setTimeout === 'function') setTimeout(() => { try{ courtBatchArm(); }catch(e){} }, 5000);   // v712: rulings left queued by an earlier visit
  function openCourt(){
    rlSheet = null; rlOpenId = '';
    sheetPage = 0; sheetPageFor = '';
    const go = () => { courtRebuild(); courtOpenId = (courtSheet.cards[0] || {}).id || ''; try{ render(); }catch(e){} try{ courtFlush(); }catch(e){} };
    const base = rawBase() || '';
    const url = (base || '') + 'data/court_pool.json?t=' + Date.now();
    fetch(url, {cache: 'no-store'}).then(r => r.ok ? r.json() : Promise.reject(r.status))
      .catch(() => fetch('data/court_pool.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.json() : null))
      .then(d => { courtData = d && d.cases ? d : (courtData || {cases: []}); go(); })
      .catch(() => { courtData = courtData || {cases: []}; go(); });
  }
  function fillCourtCards(box, s){
    const cards = s.cards || [];
    const id = 'court';
    if(sheetPageFor !== id){ sheetPage = 0; sheetPageFor = id; }
    const pages = Math.max(1, Math.ceil(cards.length / PRAYER_PAGE) || 1);
    if(sheetPage >= pages) sheetPage = pages - 1;
    if(sheetPage < 0) sheetPage = 0;
    const lo = sheetPage * PRAYER_PAGE;
    const slice = cards.slice(lo, lo + PRAYER_PAGE);
    if(cards.length > PRAYER_PAGE){
      const bar = document.createElement('div'); bar.className = 'pbar';
      const nav = document.createElement('div'); nav.className = 'pnav';
      const prev = document.createElement('button'); prev.type = 'button'; prev.textContent = 'Previous'; prev.disabled = sheetPage <= 0;
      const next = document.createElement('button'); next.type = 'button'; next.textContent = 'Next'; next.disabled = sheetPage >= pages - 1;
      const pos = document.createElement('div'); pos.className = 'ppos';
      pos.textContent = (lo + 1) + '\u2013' + Math.min(lo + slice.length, cards.length) + ' of ' + cards.length;
      if(!prev.disabled) tapOnce(prev, () => { sheetPage -= 1; courtOpenId = ''; render(); });
      if(!next.disabled) tapOnce(next, () => { sheetPage += 1; courtOpenId = ''; render(); });
      nav.appendChild(prev); nav.appendChild(pos); nav.appendChild(next); bar.appendChild(nav); box.appendChild(bar);
    }
    const wrap = document.createElement('div'); wrap.className = 'pcards';
    if(!slice.length){
      const e = document.createElement('div'); e.className = 'ht'; e.textContent = 'No open cases right now \u2014 the court refills as the agendas move.'; wrap.appendChild(e);
    }
    slice.forEach(cc => {
      const c = cc.court, open = courtOpenId === c.id;
      const el = document.createElement('div'); el.className = 'pcard court'; el.dataset.id = c.id;
      const h = document.createElement('div'); h.className = 'ppr'; h.textContent = '\u2696\ufe0f ' + c.title; el.appendChild(h);
      const f = document.createElement('div'); f.className = 'pht'; f.textContent = c.charge; el.appendChild(f);
      const fr = document.createElement('div'); fr.className = 'pfrom';
      fr.textContent = (c.agenda ? '\u00ab' + c.agenda + '\u00bb ' : '') + (c.job ? c.job + ' \u00b7 ' : '') + (open ? 'pick a ruling' : 'tap to see the rulings');
      el.appendChild(fr);
      if(open){
        const list = document.createElement('div'); list.className = 'copts';
        (c.options || []).forEach(o => {
          const row = document.createElement('div'); row.className = 'copt';
          const b = document.createElement('button'); b.type = 'button'; b.textContent = o.label; b.dataset.value = 'court: ' + c.id + ': ' + o.key;
          tapOnce(b, () => courtPick(c, o));
          row.appendChild(b);
          if(o.line){ const sm = document.createElement('small'); sm.textContent = '\u201c' + o.line + '\u201d'; row.appendChild(sm); }
          list.appendChild(row);
        });
        if(c.live){
          const row = document.createElement('div'); row.className = 'copt';
          const lb = document.createElement('button'); lb.type = 'button'; lb.textContent = '\ud83c\udfa5 Watch ' + c.live;
          tapOnce(lb, () => {
            if(card && card.run && card.run === c.run) sendMenu(lb, {label: '\ud83c\udfa5 Live view', value: 'live_view: ' + c.live});
            else menuNote('\ud83c\udfa5 open that agenda to watch the scene', '');
          });
          row.appendChild(lb); list.appendChild(row);
        }
        el.appendChild(list);
      } else {
        tapOnce(el, () => { courtOpenId = c.id; try{ render(); }catch(e){} });
      }
      wrap.appendChild(el);
    });
    box.appendChild(wrap);
  }

  // ---- v743 ⏳ Real life jobs (Jesuye 16 Dec 2026 8:10 PM EST, staffroom):
  // Story-driven real-life jobs the customer can do themselves, with pay, time estimate,
  // photo/text/audio proof upload, previously completed jobs, and running total earned.
  const RL_DONE_STORE = 'thryd_reallife_done_v1';
  let rlSheet = null, rlData = null, rlOpenId = '', rlTab = 'open', rlTier = 'all';
  const rlDrafts = {}; // job_id -> {text, photoData, audioUrl, fileName, err}

  function rlMoney(n){
    const v = Number(n || 0);
    return '$' + (isFinite(v) ? v.toFixed(2) : '0.00');
  }
  function rlTime(mins){
    const m = Math.max(1, Math.round(Number(mins || 0)));
    if(!isFinite(m) || m <= 0) return '';
    if(m < 60) return m + ' min';
    const h = Math.floor(m / 60), r = m % 60;
    return r ? (h + ' hr ' + r + ' min') : (h + (h === 1 ? ' hr' : ' hrs'));
  }
  function rlTierLabel(t){
    const k = String(t || '').toLowerCase();
    if(k === 'small' || k === 'micro') return 'Small';
    if(k === 'medium' || k === 'everyday') return 'Medium';
    if(k === 'major') return 'Major';
    return k ? (k[0].toUpperCase() + k.slice(1)) : 'Job';
  }
  function rlProofIcon(kind){
    const k = String(kind || 'text').toLowerCase();
    if(k === 'photo') return '\ud83d\udcf7 Photo';
    if(k === 'audio') return '\ud83c\udf99\ufe0f Audio';
    return '\u270d\ufe0f Text';
  }
  function rlLoadLocal(){
    try{
      const a = JSON.parse(localStorage.getItem(RL_DONE_STORE) || '[]');
      return Array.isArray(a) ? a.filter(x => x && x.id) : [];
    }catch(e){ return []; }
  }
  function rlSaveLocal(arr){
    try{ localStorage.setItem(RL_DONE_STORE, JSON.stringify((arr || []).slice(0, 120))); }catch(e){
      // If quota hit because of thumbnails, drop oldest thumbnails and retry
      try{
        const slim = (arr || []).slice(0, 120).map((x, i) => i > 10 ? Object.assign({}, x, {photoData: ''}) : x);
        localStorage.setItem(RL_DONE_STORE, JSON.stringify(slim));
      }catch(e2){}
    }
  }
  function rlNormJob(j){
    if(!j || typeof j !== 'object') return null;
    const pay = j.pay_usd != null ? Number(j.pay_usd) : (j.pay_cents != null ? Number(j.pay_cents) / 100 : 0);
    const proof = (j.proof && typeof j.proof === 'object') ? j.proof : {kind: j.proof_type || 'text', upload: j.instructions || ''};
    return {
      id: String(j.id || ''),
      run_id: String(j.run_id || j.run || ''),
      source_job: String(j.source_job || j.card_job || ''),
      story_hook: String(j.story_hook || ''),
      title: String(j.title || 'Real-life job'),
      task: String(j.task || j.summary || j.description || ''),
      proof_kind: String(proof.kind || 'text').toLowerCase(),
      proof_upload: String(proof.upload || j.instructions || ''),
      pay_usd: isFinite(pay) ? pay : 0,
      est_minutes: Number(j.est_minutes || j.time_minutes || 0),
      time_label: String(j.time_label || rlTime(j.est_minutes || j.time_minutes || 0)),
      tier: String(j.tier || 'small').toLowerCase(),
      note: String(j.note || j.disclaimer || ''),
      completed_at: String(j.completed_at || ''),
      proof_url: String(j.proof_url || j.proof_note || ''),
      photoData: String(j.photoData || ''),
      fileName: String(j.fileName || j.proof_photo_name || ''),
    };
  }
  function rlMerged(){
    const d = rlData || {};
    const serverDone = (Array.isArray(d.completed) ? d.completed : []).map(rlNormJob).filter(Boolean);
    const localDone = rlLoadLocal().map(rlNormJob).filter(Boolean);
    const byId = {};
    serverDone.forEach(x => { if(x.id) byId[x.id] = x; });
    localDone.forEach(x => {
      if(!x.id) return;
      if(byId[x.id]){
        // Keep local thumbnail/note if server only stored a short summary
        byId[x.id] = Object.assign({}, byId[x.id], {
          photoData: byId[x.id].photoData || x.photoData,
          fileName: byId[x.id].fileName || x.fileName,
          proof_url: x.proof_url || byId[x.id].proof_url,
        });
      } else {
        byId[x.id] = x;
      }
    });
    const completed = Object.values(byId).sort((a, b) => String(b.completed_at || '').localeCompare(String(a.completed_at || '')));
    const doneIds = new Set(completed.map(x => x.id));
    const rawOpen = Array.isArray(d.open) ? d.open : (Array.isArray(d.jobs) ? d.jobs : []);
    const open = rawOpen.map(rlNormJob).filter(x => x && x.id && !doneIds.has(x.id));
    const total = completed.reduce((acc, x) => acc + (Number(x.pay_usd) || 0), 0);
    return {
      open,
      completed,
      total_earned_usd: Math.round(total * 100) / 100,
      payment_note: String(d.payment_note || 'display and tracking only; no money is transferred'),
      run_id: String(d.run_id || d.run || (card && card.run) || ''),
    };
  }
  function rlRebuild(){
    const m = rlMerged();
    rlSheet = {
      kind: 'reallife',
      at: rlSheet ? rlSheet.at : Date.now(),
      prompt: '\u23f3 Real life \u00b7 ' + rlMoney(m.total_earned_usd) + ' earned',
      data: m,
    };
  }
  function openRealLife(){
    if(courtSheet){ try{ courtBatchFlush('close'); }catch(e){} courtSheet = null; courtOpenId = ''; }
    const go = () => {
      rlRebuild();
      if(!rlOpenId && rlSheet.data.open.length) rlOpenId = rlSheet.data.open[0].id;
      try{ render(); }catch(e){}
    };
    const base = rawBase() || '';
    const url = (base || '') + 'data/real_life_jobs.json?t=' + Date.now();
    fetch(url, {cache: 'no-store'}).then(r => r.ok ? r.json() : Promise.reject(r.status))
      .catch(() => fetch('data/real_life_jobs.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.json() : null))
      .then(d => { rlData = (d && (Array.isArray(d.open) || Array.isArray(d.jobs))) ? d : (rlData || {open: [], completed: []}); go(); })
      .catch(() => { rlData = rlData || {open: [], completed: []}; go(); });
  }
  function rlResizeImage(file, cb){
    try{
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          try{
            const max = 360;
            let w = img.width || max, h = img.height || max;
            if(w > max || h > max){
              if(w >= h){ h = Math.round(h * max / w); w = max; }
              else { w = Math.round(w * max / h); h = max; }
            }
            const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
            cv.getContext('2d').drawImage(img, 0, 0, w, h);
            cb(cv.toDataURL('image/jpeg', 0.72));
          }catch(e){ cb(String(reader.result || '').slice(0, 120000)); }
        };
        img.onerror = () => cb('');
        img.src = String(reader.result || '');
      };
      reader.onerror = () => cb('');
      reader.readAsDataURL(file);
    }catch(e){ cb(''); }
  }
  function rlSubmit(job){
    const dr = rlDrafts[job.id] || {};
    const txt = String(dr.text || '').trim();
    const hasPhoto = !!(dr.photoData || dr.fileName);
    const hasAudio = !!(dr.audioUrl || dr.fileName);
    if(job.proof_kind === 'photo' && !hasPhoto){
      dr.err = 'Upload a photo first to complete this job.'; rlDrafts[job.id] = dr; try{ render(); }catch(e){} return;
    }
    if(job.proof_kind === 'audio' && !hasAudio && !txt){
      dr.err = 'Upload a voice note or type what you heard first.'; rlDrafts[job.id] = dr; try{ render(); }catch(e){} return;
    }
    if(job.proof_kind === 'text' && txt.length < 4){
      dr.err = 'Write your response first to complete this job.'; rlDrafts[job.id] = dr; try{ render(); }catch(e){} return;
    }
    const nowIso = new Date().toISOString();
    const proofSummary = job.proof_kind === 'photo'
      ? ('[photo: ' + (dr.fileName || 'uploaded') + ']' + (txt ? ' ' + txt : ''))
      : (job.proof_kind === 'audio'
          ? ('[audio: ' + (dr.fileName || 'voice note') + ']' + (txt ? ' ' + txt : ''))
          : txt);
    const rec = {
      id: job.id,
      run_id: job.run_id,
      source_job: job.source_job,
      story_hook: job.story_hook,
      title: job.title,
      task: job.task,
      proof: {kind: job.proof_kind, upload: job.proof_upload},
      pay_usd: job.pay_usd,
      est_minutes: job.est_minutes,
      tier: job.tier,
      note: job.note,
      completed_at: nowIso,
      proof_url: proofSummary.slice(0, 400),
      photoData: dr.photoData || '',
      fileName: dr.fileName || '',
    };
    const prev = rlLoadLocal().filter(x => x.id !== job.id);
    prev.unshift(rec);
    rlSaveLocal(prev);
    delete rlDrafts[job.id];
    rlOpenId = '';
    rlRebuild();
    menuNote('\u2713 Completed \u201c' + job.title + '\u201d \u00b7 +' + rlMoney(job.pay_usd) + ' added', 'ok');
    try{ render(); }catch(e){}
    // Best-effort background sync to the box so real_life_ledger.json records it too
    try{
      const eid = uid('rl-');
      const body = {
        v: 1, type: 'menu_action', event_id: eid, rid: eid + '-r',
        run: (card && card.run) || job.run_id || '',
        job: (card && card.job) || job.source_job || '',
        card: (card && card.card) || '',
        action: 'reallife done: ' + job.id + ' | ' + proofSummary.slice(0, 220),
        label: '\u23f3 Real life: ' + job.title,
        rl_proof: proofSummary.slice(0, 400),
        source: 'projector', client_ts: nowIso, seq: nextSeq(),
      };
      post(body).catch(() => {});
    }catch(e){}
  }
  function rlFmtDate(iso){
    const t = Date.parse(iso || '');
    if(isNaN(t)) return '';
    try{
      return new Date(t).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
    }catch(e){ return iso.slice(0, 16).replace('T', ' '); }
  }
  function fillRealLifeSheet(box, s){
    const m = s.data || rlMerged();
    // Summary bar
    const sum = document.createElement('div'); sum.className = 'rlsum';
    const left = document.createElement('div'); left.className = 'rlearn';
    left.appendChild(document.createTextNode('Earned so far: ' + rlMoney(m.total_earned_usd)));
    const sm = document.createElement('small'); sm.textContent = m.payment_note || 'Display & tracking only; no money moves yet';
    left.appendChild(sm);
    const right = document.createElement('div'); right.className = 'rlcnt';
    right.textContent = m.completed.length + ' completed \u00b7 ' + m.open.length + ' open';
    sum.appendChild(left); sum.appendChild(right);
    box.appendChild(sum);

    // Tabs: Open jobs / Completed
    const tabs = document.createElement('div'); tabs.className = 'rltabs';
    [
      {k: 'open', lab: 'Open jobs (' + m.open.length + ')'},
      {k: 'completed', lab: 'Completed (' + m.completed.length + ')'},
    ].forEach(tb => {
      const b = document.createElement('button'); b.type = 'button';
      b.textContent = tb.lab;
      if(rlTab === tb.k) b.className = 'on';
      tapOnce(b, () => { rlTab = tb.k; try{ render(); }catch(e){} });
      tabs.appendChild(b);
    });
    box.appendChild(tabs);

    // Tier filter on Open tab
    if(rlTab === 'open'){
      const flt = document.createElement('div'); flt.className = 'rlflt';
      [
        {k: 'all', lab: 'All'},
        {k: 'small', lab: 'Small (1\u20135 min)'},
        {k: 'medium', lab: 'Medium'},
        {k: 'major', lab: 'Major'},
      ].forEach(f => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = f.lab;
        if(rlTier === f.k) b.className = 'on';
        tapOnce(b, () => { rlTier = f.k; try{ render(); }catch(e){} });
        flt.appendChild(b);
      });
      box.appendChild(flt);
    }

    const wrap = document.createElement('div'); wrap.className = 'pcards';

    if(rlTab === 'completed'){
      if(!m.completed.length){
        const em = document.createElement('div'); em.className = 'ht';
        em.textContent = 'No completed jobs yet \u2014 pick an open job, upload proof, and your earnings will show up here.';
        wrap.appendChild(em);
      }
      m.completed.forEach(j => {
        const el = document.createElement('div'); el.className = 'pcard rl done';
        const hd = document.createElement('div'); hd.className = 'rlhead';
        const tt = document.createElement('div'); tt.className = 'ppr'; tt.textContent = '\u2713 ' + j.title;
        const py = document.createElement('div'); py.className = 'rlpay'; py.textContent = '+' + rlMoney(j.pay_usd);
        hd.appendChild(tt); hd.appendChild(py); el.appendChild(hd);

        const mt = document.createElement('div'); mt.className = 'rlmeta';
        [j.time_label, rlTierLabel(j.tier), j.source_job ? ('from ' + j.source_job) : '', rlFmtDate(j.completed_at)].filter(Boolean).forEach(x => {
          const sp = document.createElement('span'); sp.className = 'rltag'; sp.textContent = x; mt.appendChild(sp);
        });
        el.appendChild(mt);

        if(j.photoData){
          const im = document.createElement('img'); im.className = 'rlprev'; im.src = j.photoData; im.alt = j.title;
          el.appendChild(im);
        }
        if(j.proof_url){
          const pr = document.createElement('div'); pr.className = 'rlproof'; pr.textContent = j.proof_url;
          el.appendChild(pr);
        }
        wrap.appendChild(el);
      });
      box.appendChild(wrap);
      return;
    }

    // Open jobs list
    const list = m.open.filter(j => {
      if(rlTier === 'all') return true;
      if(rlTier === 'small') return j.tier === 'small' || j.tier === 'micro';
      if(rlTier === 'medium') return j.tier === 'medium' || j.tier === 'everyday';
      return j.tier === rlTier;
    });
    if(!list.length){
      const em = document.createElement('div'); em.className = 'ht';
      em.textContent = m.open.length ? 'No open jobs in this tier right now \u2014 try All.' : 'All caught up! New real-life jobs appear as the story moves.';
      wrap.appendChild(em);
    }

    list.forEach(j => {
      const open = rlOpenId === j.id;
      const el = document.createElement('div'); el.className = 'pcard rl' + (open ? ' open' : ''); el.dataset.id = j.id;
      const hd = document.createElement('div'); hd.className = 'rlhead';
      const tt = document.createElement('div'); tt.className = 'ppr'; tt.textContent = j.title;
      const py = document.createElement('div'); py.className = 'rlpay'; py.textContent = rlMoney(j.pay_usd);
      hd.appendChild(tt); hd.appendChild(py); el.appendChild(hd);

      const mt = document.createElement('div'); mt.className = 'rlmeta';
      [j.time_label ? ('\u23f1 ' + j.time_label) : '', rlTierLabel(j.tier), rlProofIcon(j.proof_kind), j.source_job ? ('story ' + j.source_job) : ''].filter(Boolean).forEach(x => {
        const sp = document.createElement('span'); sp.className = 'rltag'; sp.textContent = x; mt.appendChild(sp);
      });
      el.appendChild(mt);

      if(j.story_hook){
        const hk = document.createElement('div'); hk.className = 'rlhook'; hk.textContent = j.story_hook;
        el.appendChild(hk);
      }
      if(j.task){
        const tk = document.createElement('div'); tk.className = 'rltask'; tk.textContent = j.task;
        el.appendChild(tk);
      }
      if(j.note){
        const dc = document.createElement('div'); dc.className = 'rldisc'; dc.textContent = '\u26a0\ufe0f ' + j.note;
        el.appendChild(dc);
      }

      if(!open){
        const fr = document.createElement('div'); fr.className = 'pfrom';
        fr.textContent = 'Tap to do this job & submit proof';
        el.appendChild(fr);
        tapOnce(el, () => { rlOpenId = j.id; try{ render(); }catch(e){} });
      } else {
        const dr = rlDrafts[j.id] || (rlDrafts[j.id] = {});
        const form = document.createElement('div'); form.className = 'rlform';
        form.addEventListener('click', ev => ev.stopPropagation());
        form.addEventListener('pointerup', ev => ev.stopPropagation());

        if(j.proof_upload){
          const pl = document.createElement('div'); pl.className = 'rlplab';
          pl.textContent = 'Proof needed: ' + j.proof_upload;
          form.appendChild(pl);
        }

        if(j.proof_kind === 'photo'){
          const fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/*'; fi.setAttribute('capture', 'environment');
          const fid = 'rlf_' + j.id.replace(/[^a-zA-Z0-9_-]/g, '');
          fi.id = fid;
          const lb = document.createElement('label'); lb.className = 'rlfilebtn'; lb.setAttribute('for', fid);
          lb.textContent = dr.fileName ? ('\ud83d\udcf7 Change photo (' + dr.fileName.slice(0, 24) + ')') : '\ud83d\udcf7 Upload / take photo';
          fi.addEventListener('change', () => {
            const f = fi.files && fi.files[0];
            if(!f) return;
            dr.fileName = f.name || 'photo.jpg'; dr.err = '';
            rlResizeImage(f, dataUrl => { dr.photoData = dataUrl; try{ render(); }catch(e){} });
          });
          form.appendChild(fi); form.appendChild(lb);
          if(dr.photoData){
            const im = document.createElement('img'); im.className = 'rlprev'; im.src = dr.photoData; im.alt = 'Preview';
            form.appendChild(im);
          }
          const ta = document.createElement('textarea'); ta.rows = 2;
          ta.placeholder = 'Optional note about what you did\u2026';
          ta.value = dr.text || '';
          ta.addEventListener('input', () => { dr.text = ta.value; });
          ta.addEventListener('keydown', ev => ev.stopPropagation());
          form.appendChild(ta);
        } else if(j.proof_kind === 'audio'){
          const fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'audio/*'; fi.setAttribute('capture', 'microphone');
          const fid = 'rla_' + j.id.replace(/[^a-zA-Z0-9_-]/g, '');
          fi.id = fid;
          const lb = document.createElement('label'); lb.className = 'rlfilebtn'; lb.setAttribute('for', fid);
          lb.textContent = dr.fileName ? ('\ud83c\udf99\ufe0f Change audio (' + dr.fileName.slice(0, 24) + ')') : '\ud83c\udf99\ufe0f Upload voice note';
          fi.addEventListener('change', () => {
            const f = fi.files && fi.files[0];
            if(!f) return;
            dr.fileName = f.name || 'voice-note'; dr.err = '';
            try{ dr.audioUrl = URL.createObjectURL(f); }catch(e){}
            try{ render(); }catch(e){}
          });
          form.appendChild(fi); form.appendChild(lb);
          if(dr.audioUrl){
            const au = document.createElement('audio'); au.controls = true; au.src = dr.audioUrl; au.style.maxWidth = '100%';
            form.appendChild(au);
          }
          const ta = document.createElement('textarea'); ta.rows = 2;
          ta.placeholder = 'Or type a short note of what you heard\u2026';
          ta.value = dr.text || '';
          ta.addEventListener('input', () => { dr.text = ta.value; dr.err = ''; });
          ta.addEventListener('keydown', ev => ev.stopPropagation());
          form.appendChild(ta);
        } else {
          const ta = document.createElement('textarea'); ta.rows = 3;
          ta.placeholder = j.proof_upload ? ('Write: ' + j.proof_upload) : 'Write your response here\u2026';
          ta.value = dr.text || '';
          ta.addEventListener('input', () => { dr.text = ta.value; dr.err = ''; });
          ta.addEventListener('keydown', ev => ev.stopPropagation());
          form.appendChild(ta);
        }

        if(dr.err){
          const er = document.createElement('div'); er.className = 'rlerr'; er.textContent = dr.err;
          form.appendChild(er);
        }

        const go = document.createElement('button'); go.type = 'button'; go.className = 'rlgo';
        go.textContent = 'Complete job & log ' + rlMoney(j.pay_usd);
        tapOnce(go, () => rlSubmit(j));
        form.appendChild(go);
        el.appendChild(form);
      }

      wrap.appendChild(el);
    });
    box.appendChild(wrap);
  }

  function sheetEl(s){
    const box = document.createElement('div'); box.id = 'aisheet';
    const head = document.createElement('div'); head.className = 'shrow';
    const h = document.createElement('div'); h.className = 'sh'; h.textContent = s.prompt || '';
    head.appendChild(h); head.appendChild(sheetCloseBtn());
    box.appendChild(head);
    if(s.helpText){ const t = document.createElement('div'); t.className = 'ht'; t.textContent = s.helpText; box.appendChild(t); }
    if(s.body){ const b = document.createElement('div'); b.className = 'bd'; b.textContent = s.body; box.appendChild(b); }
    const cards = s.cards || [];
    if(s.kind === 'court'){ fillCourtCards(box, s); return box; }
    if(s.kind === 'reallife'){ fillRealLifeSheet(box, s); return box; }
    if(cards.length || s.kind === 'prayers'){
      if(cards.length) fillPrayerCards(box, s);
      return box;
    }
    const opts = s.options || [];
    if(opts.length){
      const wrap = document.createElement('div'); wrap.className = 'opts';
      const btns = opts.map(o => { const b = menuBtn(o); b.dataset.k = sheetKey(o.label); wrap.appendChild(b); return {b, o}; });
      // v645: agenda lists (and any long sheet) take a typed name: "cheat to mean" filters to cheat \u2192 mean; Enter opens it
      if(s.kind === 'agendas' || opts.length > 8){
        const f = document.createElement('input'); f.type = 'text'; f.className = 'aishf'; f.autocomplete = 'off';
        f.placeholder = s.kind === 'agendas' ? 'type a name \u00b7 e.g. cheat \u2192 mean' : 'type to find';
        const shown = () => btns.filter(x => x.b.style.display !== 'none');
        f.addEventListener('input', () => { const q = sheetKey(f.value); btns.forEach(x => { x.b.style.display = (!q || x.b.dataset.k.indexOf(q) >= 0) ? '' : 'none'; }); });
        f.addEventListener('keydown', ev => { ev.stopPropagation(); if(ev.key !== 'Enter') return; ev.preventDefault(); const v = shown(); if(v.length === 1) sendMenu(v[0].b, v[0].o); else menuNote(v.length ? (v.length + ' match \u2014 type a little more') : 'no agenda by that name', v.length ? '' : 'err'); });
        box.appendChild(f);
      }
      box.appendChild(wrap);
    }
    return box;
  }

  // v665: four-way collaboration strip (code hunch + archive gravity + working hunch + steer chips) & #code stage trace
  let lastCollabTraceJob = null;
  function flashCollabTrace(tr){
    if(!tr || !tr.job || tr.job === lastCollabTraceJob) return;
    lastCollabTraceJob = tr.job;
    try{ window.dispatchEvent(new CustomEvent('thryd:collab-trace', {detail: tr})); }catch(e){}
    try{
      const codeCol = document.getElementById('code');
      if(!codeCol) return;
      const line = document.createElement('div');
      line.className = 'd collab-trace';
      const bits = [tr.pick, tr.code, tr.archive, tr.stage].filter(Boolean);
      line.textContent = '// 4-way [' + tr.job + ']: ' + bits.join(' → ');
      codeCol.appendChild(line);
      while(codeCol.children.length > 48) codeCol.removeChild(codeCol.firstChild);
    }catch(e){}
  }
  function collabEl(col, locked){
    const box = document.createElement('div'); box.className = 'aiccollab';
    if(col.code_line){
      const d = document.createElement('div'); d.className = 'cc-code'; d.textContent = '⚡ ' + col.code_line; box.appendChild(d);
    }
    if(col.hunch){
      const d = document.createElement('div'); d.className = 'cc-hunch'; d.textContent = '🧭 ' + col.hunch; box.appendChild(d);
    }
    if(col.archive_gravity){
      const d = document.createElement('div'); d.className = 'cc-grav'; d.textContent = '📚 ' + col.archive_gravity; box.appendChild(d);
    }
    // 2026-12-19 #thryd.watchdog: an alert pops under the repeat line when a watched state changes.
    (Array.isArray(col.watchdog) ? col.watchdog : []).forEach(a => {
      if(!a || !a.text) return;
      const d = document.createElement('div'); d.className = 'cc-watch';
      d.setAttribute('role', 'status');
      const t = document.createElement('div'); t.className = 'cc-watch-t'; t.textContent = 'watchdog: ' + a.text; d.appendChild(t);
      if(a.because){ const b = document.createElement('div'); b.className = 'cc-watch-b'; b.textContent = a.because; d.appendChild(b); }
      if(a.job){ d.title = 'jump to ' + a.job; d.style.cursor = 'pointer'; d.addEventListener('click', () => {
        try{ const u = new URL(location.href); u.searchParams.set('job', a.job); history.replaceState(null, '', u); }catch(e){}
        try{ window.dispatchEvent(new CustomEvent('thryd:goto-job', {detail: {job: a.job}})); }catch(e){}
      }); }
      box.appendChild(d);
    });
    // v748: always keep `more [[@ma]]` up in the steer bar, and resolve steer taps to `[[@ma]]; ` (never `; [[@ma]]`)
    const rawChips = Array.isArray(col.steer) ? col.steer.filter(ch => ch && ch.label && ch.text) : [];
    const maChip = {label: 'more [[@ma]]', text: '[[@ma]]'};
    const chips = [maChip, ...rawChips.filter(ch => String(ch.text).trim().toLowerCase() !== '[[@ma]]')];
    if(chips.length){
      const row = document.createElement('div'); row.className = 'cc-steer';
      chips.slice(0, 4).forEach(ch => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = ch.label;
        if(locked){ b.disabled = true; b.style.opacity = '0.5'; }
        tapOnce(b, () => {
          if(locked) return;
          const inp = document.querySelector('#aicard .aicfree');
          const raw = ((inp ? inp.value : sel.text) || '').trim();
          const base = String(ch.text || '').replace(/;+\s*$/, '');
          const tok = base + '; ';
          if(!raw || /^;+$/.test(raw)){
            sel.text = tok;
          } else if(!raw.includes(base)){
            sel.text = /;\s*$/.test(raw) ? (raw + ' ' + tok) : (tok + raw);
          } else {
            sel.text = (inp ? inp.value : sel.text) || raw;
          }
          saveDraft();
          if(inp){
            inp.value = sel.text;
            try{ inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }catch(e){}
          }
        });
        row.appendChild(b);
      });
      if(row.children.length) box.appendChild(row);
    }
    return box.children.length ? box : null;
  }


  function narrKey(j){ return (j && j.run && j.job) ? (j.run + '|' + j.job) : ''; }
  function armNarrTimeout(){
    if(narrTimer){ clearTimeout(narrTimer); narrTimer = 0; }
    if(!shownNarr || shownNarr.state !== 'hold') return;
    const start = shownNarr.requestedAt || shownNarr.since;
    const wait = Math.max(0, NARR_TIMEOUT_MS - (Date.now() - start));
    narrTimer = setTimeout(function(){
      narrTimer = 0;
      if(!shownNarr || shownNarr.state !== 'hold') return;
      shownNarr.state = 'fallback';
      shownNarr.text = shownNarr.fallback || (card && card.prompt) || '';
      if(card && narrKey(card) === shownNarr.key){
        card = Object.assign({}, card, {prompt: shownNarr.text, narration_pending: false, _narrHold: false, _narrFade: true});
        cardSig = JSON.stringify(Object.assign({}, card, {at: null, _narrHold: null, _narrFade: null, narration_pending: null, narration_requested_at: null}));
        if(box() && box().classList.contains('on')) render();
      }
    }, wait);
  }
  function holdNarration(j){
    // v701 (Jesuye 5 Dec 2026 10:34 PM "prevent this customer waiting"): no waiting state for a pick, ever. The engine seats
    // every card at once with its description and no longer publishes narration_pending; this switch also ignores any
    // stale flag so the description is never replaced by a shimmer and never swapped later.
    if(!NARR_HOLD_ON) return j;
    // Only milk cards with narration_pending (or one already held for this job) change What/Now behaviour.
    // Bones, and milk cards that arrive already finished, stay as they are.
    if(!j || !j.job || j.preview) return j;
    const key = narrKey(j);
    const pending = !!j.narration_pending;
    const reqAt = (function(){ const n = Date.parse(j.narration_requested_at || ''); return isFinite(n) ? n : 0; })();
    if(!shownNarr || shownNarr.key !== key){
      if(!pending) return j;
      shownNarr = {key: key, job: j.job, run: j.run, state: 'hold', since: Date.now(), requestedAt: reqAt || Date.now(), fallback: j.prompt, text: ''};
      armNarrTimeout();
      return Object.assign({}, j, {_narrHold: true});
    }
    if(shownNarr.state === 'final' || shownNarr.state === 'fallback'){
      return Object.assign({}, j, {prompt: shownNarr.text, _narrHold: false, _narrFade: false});
    }
    // still in hold
    const start = shownNarr.requestedAt || shownNarr.since;
    if(pending && (Date.now() - start) < NARR_TIMEOUT_MS){
      if(!shownNarr.fallback && j.prompt) shownNarr.fallback = j.prompt;
      return Object.assign({}, j, {_narrHold: true});
    }
    if(pending || (Date.now() - start) >= NARR_TIMEOUT_MS){
      shownNarr.state = 'fallback';
      shownNarr.text = shownNarr.fallback || j.prompt;
      if(narrTimer){ clearTimeout(narrTimer); narrTimer = 0; }
      return Object.assign({}, j, {prompt: shownNarr.text, _narrHold: false, _narrFade: true});
    }
    // pending cleared: fade the real narration in once
    shownNarr.state = 'final';
    shownNarr.text = j.prompt;
    if(narrTimer){ clearTimeout(narrTimer); narrTimer = 0; }
    return Object.assign({}, j, {prompt: shownNarr.text, _narrHold: false, _narrFade: true});
  }

  function render(){
    const els = mount(); if(!els) return;
    const {jobEl, menuEl} = els;
    const c = card;
    const jobChanged = !!(c && sel.job !== c.job);
    if(jobChanged){ sel = {job: c.job, values: new Set(), text: ''}; restoreSel(c); }
    else if(c && sel.job === c.job && !draftRestoredSel && !sel.values.size && !sel.text){ restoreSel(c); }
    const keepScroll = (jobChanged || forceScrollTop) ? 0 : (jobEl.querySelector('.aicbody') || jobEl).scrollTop;
    forceScrollTop = false;
    const keepHold = (c && c._narrHold) ? jobEl.querySelector('.aicnarr:has(.aicprompt.narrhold)') : null;
    if(keepHold) keepHold.remove();
    // --- job card (options scroll; typeline docked above the menu) ---
    jobEl.textContent = '';
    const alert = jobAlertEl(); if(alert) jobEl.appendChild(alert);
    const body = document.createElement('div'); body.className = 'aicbody';
    body.appendChild(seatStrip());
    const sheet = rlSheet || courtSheet || (meta && meta.sheet) || (c && c.sheet);
    // v645 (Jesuye 2:12 PM): no "How many minutes?" seed card over an open job card
    const seedBlocked = false;   // v727: the minutes sheet from New shows even while a job card is open
    const sheetGone = isSheetClosed(sheet);
    const showSheet = !!(sheet && !seedBlocked && !sheetGone && (sheet.prompt || (sheet.options || []).length || sheet.body || (sheet.cards || []).length));
    if(showSheet){
      body.appendChild(sheetEl(sheet));
    }
    if(showSheet){
      // v652: Prayer jobs / Show all agendas take the card area so ~5 cards (or the agenda list) stay on screen
    } else if(!c || !c.open || !(c.options || []).length){
      if(c && !c.saving && isLocked(meta || c)){ /* the lock banner above says it */ }
      else {
      const empty = document.createElement('div'); empty.className = 'aicempty';
      // v627: a pinned [[god]] run between a seat and its next card says so instead of showing another agenda
      empty.textContent = c && c.saving ? 'saving your picks' : c && !c.open ? (c.waiting && c.seated_job ? c.seated_job + ' is seated \u2014 the next job appears here when it is posted.' : 'No open job card right now. The next one appears here when it is posted.') : 'loading card\u2026';
      body.appendChild(empty);
      }
    } else {
      const locked = wasSent(c.job);
      if(c._narrHold && keepHold) body.appendChild(keepHold);
      else if(c._narrHold) body.appendChild(promptEl(c.prompt, true, false));
      else if(c.prompt) body.appendChild(promptEl(angleText(c), false, !!c._narrFade, c));
      if(c.helpText){ const h = document.createElement('div'); h.className = 'aichelt'; h.textContent = stripTweetUrls(stripTownhallEcho(c.helpText)); body.appendChild(h); }
      const col = (meta && meta.collab) || c.collab || {};
      { const cel = collabEl(col, locked); if(cel) body.appendChild(cel); if(col.trace) flashCollabTrace(col.trace); }
      const opts = document.createElement('div'); opts.className = 'aicopts';
      // v659: 🎥 Live stays on the menu pill only; job cards list the 4 line options.
      // v739 (Jesuye 16 Dec 2026 5:44 AM ET "label every option from a-d so its easy to see"): display-only a/b/c/d badge
      // in front of each line option, in the same order the engine reads letter calls (story_typed_resolver: a=1st, b=2nd ...
      // after dropping 🎥 and places: options). The option's label/value text is untouched, so picks submit as before.
      let letterN = 0;
      (c.options || []).filter(o => !isLiveOpt(o)).forEach(o => {
        const b = document.createElement('div'); b.className = 'aicopt' + (sel.values.has(o.value) ? ' on' : '') + (o.role === 'hook' ? ' hook' : '');
        if(o.role === 'hook' && /^#[0-9a-f]{6}$/i.test(o.color || '')){ b.style.setProperty('--hook', o.color); b.dataset.role = 'hook'; }
        b.dataset.value = o.value; b.setAttribute('role', 'button'); b.tabIndex = locked ? -1 : 0;
        b.setAttribute('aria-pressed', sel.values.has(o.value) ? 'true' : 'false');
        if(locked) b.setAttribute('aria-disabled', 'true');
        // v740: from run-78af48 j21 the engine letters the label itself ("a) ...", plus _letter). Strip that prefix for
        // display with the same rule as option_letters.strip_letter (/^\s*([a-d])\)\s+/), and badge from _letter or the
        // prefix; only an option with neither gets its letter from position. Display only: o.label is not modified.
        const rawLab = String(o.label == null ? '' : o.label);
        const pre = letterOfLabel(rawLab);
        const key = (typeof o._letter === 'string' && /^[a-d]$/.test(o._letter)) ? o._letter : null;
        const shownLab = stripLetterLabel(rawLab);
        const l = document.createElement('span'); l.className = 'ol'; l.textContent = shownLab; b.appendChild(l);
        if(!/^places:/.test(String(o.value || '')) && (letterN < 4 || key || pre)){
          const lt = key || pre || 'abcd'[letterN]; letterN++;
          const lb = document.createElement('span'); lb.className = 'olet'; lb.textContent = lt;
          lb.setAttribute('aria-hidden', 'true'); b.dataset.letter = lt; b.appendChild(lb);
          b.setAttribute('aria-label', lt + ': ' + shownLab);
        }
        const raw = safeText(o) || tweetLine(o);
        if(raw){
          const t = document.createElement('div'); t.className = 'ot';
          const pick = fillSafe(t, raw);
          // taps in the scroll area must not toggle the option (tap guard still covers the label)
          ;['pointerdown','pointerup','click'].forEach(k => t.addEventListener(k, ev => { ev.stopPropagation(); }, true));
          b.appendChild(t);
          // v629: centre the picked row inside its own code block only (scrollIntoView also scrolled the
          // whole card to the bottom, hiding the prompt and the seat line on open)
          if(pick) setTimeout(() => { try{ t.scrollTop = Math.max(0, pick.offsetTop - t.offsetTop - (t.clientHeight - pick.offsetHeight) / 2); }catch(e){} }, 0);
        }
        if(!locked){
          const toggle = () => {
            if(sel.values.has(o.value)) sel.values.delete(o.value); else sel.values.add(o.value);
            const on = sel.values.has(o.value);
            saveDraft();
            b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
            if(status.kind === 'err') setStatus('', '');
          };
          tapOnce(b, toggle);
          b.addEventListener('keydown', ev => { if(ev.key !== 'Enter' && ev.key !== ' ') return; ev.preventDefault(); ev.stopPropagation(); toggle(); });
        }
        opts.appendChild(b);
      });
      body.appendChild(opts);
      const dock = document.createElement('div'); dock.className = 'aicdock';
      if(c.allowCustom && !locked){
        const t = document.createElement('input'); t.type = 'text'; t.className = 'aicfree'; t.placeholder = 'or type your own line'; t.autocomplete = 'off';
        t.value = sel.text || '';
        t.addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Enter'){ e.preventDefault(); sendCard(document.querySelector('#aicard .aicgo')); } });
        t.addEventListener('input', () => { sel.text = t.value; saveDraft(); });
        dock.appendChild(t);
      }
      const row = document.createElement('div'); row.className = 'aicsend';
      const n = document.createElement('div'); n.className = 'aicnote'; n.id = 'aicnote'; n.setAttribute('role', 'status'); n.setAttribute('aria-live', 'polite');
      if(status.job === c.job && status.text){ n.textContent = status.text; if(status.kind) n.classList.add(status.kind); }
      else if(locked){ n.textContent = 'sent \u2014 next job coming'; n.classList.add('ok'); }
      else if(c.preview){ n.textContent = 'queued'; n.classList.add('q'); }   // v663: a banked card, seats when the box opens it
      const waitingReceipt = !!(locked && pendingSend && pendingSend.state === 'waiting' && pendingSend.job === c.job);   // v644: no tick before the receipt
      const go = document.createElement('button'); go.type = 'button'; go.className = 'aicgo' + (waitingReceipt ? ' busy' : (locked ? ' sent' : ''));
      go.textContent = waitingReceipt ? 'sending\u2026' : (locked ? 'sent \u2713' : (resendFor(c) ? '#thryd again' : '#thryd')); go.disabled = locked;
      // v649 (Jesuye 5:28 PM "instead of 'send', that button on god should be '#thryd'"): same send, new name
      go.setAttribute('aria-label', '#thryd \u2014 send your pick'); go.title = '#thryd \u2014 send your pick (Enter)';
      go.addEventListener('pointerdown', () => { try{ if(!go.disabled) root.__thrydWakePing('thryd_button', wakeRun()); }catch(e){} }, {passive: true});   // v685: the first touch wakes the box, before any tap filter
      tapOnce(go, () => sendCard(go));
      row.append(n, go);
      dock.appendChild(row);
      jobEl.appendChild(body);
      jobEl.appendChild(dock);
    }
    if(!body.parentNode) jobEl.appendChild(body);
    const scEl = jobEl.querySelector('.aicbody');
    if(scEl) scEl.scrollTop = keepScroll;
    try{ liftForKeyboard(); }catch(e){}
    // --- menu buttons (below the typeline): always visible, no list / dropdown / collapse ---
    menuEl.textContent = '';
    const main = (c && c.menus && c.menus.main) || [];
    if(main.length){
      const row = document.createElement('div'); row.className = 'aimrow'; row.dataset.row = 'main'; row.setAttribute('aria-label','menu');
      const lab = document.createElement('span'); lab.className = 'aimlab'; lab.textContent = 'menu'; row.appendChild(lab);
      const sc = document.createElement('div'); sc.className = 'aimscroll';
      // one Jump ahead only (Jesuye 12:39 PM): the LOCK row keeps it
      const lockHasJump = ((c && c.menus && c.menus.lock) || []).some(x => /jump ahead/i.test(String(x.value || x.label || '')));
      // v637: full [[god]] navigator on the menu row; Jump ahead stays on LOCK only; Live view shows while waiting too
      // v638: buttons live in a sideways-sliding strip so the story above keeps the height
      // v708: ⚖️ Court sits beside 🙏 Prayers (the box does not need to know about it: the sheet is built from data/court_pool.json)
      const mainC = main.slice();
      if(!mainC.some(o => String(o.value || '') === 'menu: Court')){
        const pi = mainC.findIndex(o => /prayer/i.test(String(o.value || o.label || '')));
        mainC.splice(pi >= 0 ? pi + 1 : mainC.length, 0, {label: '\u2696\ufe0f Court', value: 'menu: Court'});
      }
      mainC.filter(o => !(lockHasJump && /jump ahead/i.test(String(o.value || o.label || '')))).forEach(o => sc.appendChild(menuBtn(o)));
      ((c && c.menus && c.menus.live) || []).forEach(o => { const lb = menuBtn(o); lb.classList.add('live'); sc.appendChild(lb); });
      row.appendChild(sc);
      menuEl.appendChild(row);
      armScrollHide(sc);
    }
    const lock = (c && c.menus && c.menus.lock) || [];
    if(lock.length){
      const row = document.createElement('div'); row.className = 'aimrow' + (isLocked(meta || c) ? ' hot' : ''); row.dataset.row = 'lock'; row.setAttribute('aria-label','lock');
      const lab = document.createElement('span'); lab.className = 'aimlab'; lab.textContent = 'lock'; row.appendChild(lab);
      const sc = document.createElement('div'); sc.className = 'aimscroll';
      withPublish(lock).forEach(o => sc.appendChild(menuBtn(o)));
      row.appendChild(sc);
      menuEl.appendChild(row);
      armScrollHide(sc);
    }
    const mn = document.createElement('div'); mn.className = 'aimnote'; mn.id = 'aimnote'; mn.setAttribute('role', 'status'); menuEl.appendChild(mn);
    setTimeout(reclamp, 0);
  }

  // One activation per physical tap: pointerup and click both route here, deduped (Android tablets
  // sometimes drop or double the synthetic click inside the panel).
  // v624: one activation per tap across the WHOLE panel, so the trailing click of a tap can never land on a
  // neighbouring button if the layout shifts (QA 12:54 PM: a Seed tap also fired Souvenir).
  // A real new tap (pointerup) is always honored; only a trailing synthetic click on a DIFFERENT button
  // within 600 ms of a pointerup activation is ignored.
  let lastUp = {el: null, at: 0};
  function tapOnce(el, fn){
    let last = 0, sx = 0, sy = 0;
    el.addEventListener('pointerdown', ev => { sx = ev.clientX || 0; sy = ev.clientY || 0; }, {passive: true});
    const run = ev => { ev.preventDefault(); ev.stopPropagation(); if(el.disabled) return; const now = Date.now();
      if(Math.abs((ev.clientX || sx) - sx) > 14 || Math.abs((ev.clientY || sy) - sy) > 14) return;
      if(ev.type === 'click' && lastUp.el && lastUp.el !== el && now - lastUp.at < 600) return;
      if(now - last < 450) return; last = now; if(ev.type === 'pointerup') lastUp = {el, at: now}; fn(ev); };
    el.addEventListener('pointerup', ev => { if(ev.pointerType === 'mouse' && ev.button !== 0) return; run(ev); });
    el.addEventListener('click', run);
  }

  // v654 (Jesuye 9:00 PM "slider under the menu option disappear after a few seconds"):
  // the MENU / LOCK row slider is visible on load or while scrolling, then hides after 3s.
  const hideBarTimers = new WeakMap();
  function armScrollHide(el){
    if(!el) return;
    const show = () => {
      el.classList.remove('aimhidebar');
      const prev = hideBarTimers.get(el); if(prev) clearTimeout(prev);
      hideBarTimers.set(el, setTimeout(() => el.classList.add('aimhidebar'), 3000));
    };
    if(!el.dataset.hidebar){
      el.dataset.hidebar = '1';
      el.addEventListener('scroll', show, {passive: true});
      el.addEventListener('pointerdown', show);
      el.addEventListener('wheel', show, {passive: true});
      el.addEventListener('pointerenter', show);
    }
    show();
  }
  function menuBtn(o){
    const b = document.createElement('button'); b.type = 'button';
    b.textContent = o.label; b.dataset.value = o.value;
    if(!isPrayerVal(o.value) && menuRecent(card && card.run, o.value)){ b.classList.add('sent'); b.title = 'sent'; }
    tapOnce(b, () => sendMenu(b, o));
    return b;
  }
  function menuNote(text, kind){ const n = document.getElementById('aimnote'); if(n){ n.textContent = text || ''; n.className = 'aimnote' + (kind ? ' ' + kind : ''); } }

  function rawBase(){
    const host = String((typeof location !== 'undefined' && location.hostname) || '');
    const m = host.match(/^([^.]+)\.github\.io$/i);
    if(!m) return '';
    const repo = String((location.pathname || '/').split('/')[1] || '').replace(/\/+$/, '');
    return repo ? ('https://raw.githubusercontent.com/' + m[1] + '/' + repo + '/main/') : '';
  }
  function cardUrls(){
    const t = Date.now();
    const local = 'data/open_card.json?t=' + t;
    const base = rawBase();
    // Origin raw is current as soon as open_card_push lands; Pages can lag minutes.
    return base ? [base + 'data/open_card.json?t=' + t, local] : [local];
  }
  // v690: #thryd mode badge (data/story_mode.json). Polls with the open card; origin raw wins when present.
  const MODE_TIP = {milk: 'milk: the story is told to you', bones: 'bones: you assemble it'};
  const MODE_EMOJI = {milk: '\u{1F95B}', bones: '\u{1F9B4}'};
  let storyMode = {mode: '', since: ''};
  function modeUrls(){
    const t = Date.now();
    const local = 'data/story_mode.json?t=' + t;
    const base = rawBase();
    return base ? [base + 'data/story_mode.json?t=' + t, local] : [local];
  }
  function paintModeBadge(){
    const head = document.getElementById('aihead');
    if(!head) return;
    const mode = storyMode.mode;
    let el = document.getElementById('thryd-mode');
    if(mode !== 'milk' && mode !== 'bones'){
      if(el) el.remove();
      return;
    }
    if(!el){
      el = document.createElement('span');
      el.id = 'thryd-mode';
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.style.cursor = 'pointer';
      // 2026-12-19 (Jesuye 6:05 AM "we should be able to click in bones and it switch to milk and vice versa")
      const flip = () => switchMode(storyMode.mode === 'milk' ? 'bones' : 'milk');
      el.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); flip(); });
      el.addEventListener('keydown', ev => { if(ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); flip(); } });
      head.appendChild(el);
    }
    const label = MODE_EMOJI[mode] + ' ' + mode;
    if(el.textContent !== label) el.textContent = label;
    const other = mode === 'milk' ? 'bones' : 'milk';
    el.title = MODE_TIP[mode] + ' · click to switch to ' + other;
    el.setAttribute('aria-label', MODE_TIP[mode] + '. Click to switch to ' + other);
  }
  let modeSwitching = false;
  function switchMode(want){
    if(modeSwitching || (want !== 'milk' && want !== 'bones')) return;
    modeSwitching = true;
    const prev = storyMode;
    storyMode = {mode: want, since: 'local-' + Date.now()};
    paintModeBadge();
    const eid = 'mode-' + want + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const body = {v: 1, type: 'menu_action', event_id: eid, rid: eid + '-r', run: card && card.run, job: card && card.job,
      card: card && card.card, action: 'setmode: ' + want, label: MODE_EMOJI[want] + ' ' + want, source: 'projector',
      client_ts: new Date().toISOString()};
    post(body, null).then(r => {
      if(!(r && r.ok)) storyMode = prev;
    }).catch(() => { storyMode = prev; }).finally(() => {
      modeSwitching = false;
      paintModeBadge();
      setTimeout(fetchMode, 4000);
    });
  }
  function fetchMode(){
    const opts = {cache: 'no-store'};
    return Promise.all(modeUrls().map(u => fetch(u, opts).then(r => r.ok ? r.json() : null).catch(() => null)))
      .then(rows => {
        const ok = rows.find(j => j && (j.mode === 'milk' || j.mode === 'bones'));
        if(!ok) return;
        const mode = ok.mode;
        const since = String(ok.since || ok.set_at || '');
        if(mode === storyMode.mode && since === storyMode.since){ paintModeBadge(); return; }
        storyMode = {mode, since};
        paintModeBadge();
      })
      .catch(()=>{});
  }
  function fetchOpen(ms){
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const t = setTimeout(() => { try{ ac && ac.abort(); }catch(e){} }, ms || 8000);
    const opts = {cache: 'no-store', signal: ac ? ac.signal : undefined};
    return Promise.all((cardUrls()).map(u => fetch(u, opts).then(r => r.ok ? r.json() : null).catch(() => null)))
      .then(rows => {
        const ok = rows.filter(j => j && typeof j === 'object');
        if(!ok.length) return null;
        ok.sort((a, b) => atMs(b.at) - atMs(a.at));
        return ok[0];
      })
      .catch(() => null)
      .finally(() => clearTimeout(t));
  }
  function waitingOnNext(){
    // Fast-poll origin raw every FAST_POLL_MS while a pick is unconfirmed or a bank is still filling,
    // so confirmations and the topped-up 6-deep bank land in seconds (not after a Pages CDN lag).
    if(pendingSend || (card && card.open && wasSent(card.job)) || (card && card.saving)) return true;
    const j = meta;
    if(j && j.run){
      try{ if(qList(j).length) return true; }catch(e){}
    }
    return false;
  }
  let fastPollId = 0;
  function stopFastPoll(){
    if(!fastPollId) return;
    clearInterval(fastPollId);
    fastPollId = 0;
  }
  function startFastPoll(){
    if(fastPollId) return;
    const tick = () => {
      if(document.hidden) return;
      if(!waitingOnNext()){ stopFastPoll(); return; }
      fetchCard();
    };
    fastPollId = setInterval(tick, FAST_POLL_MS);
    tick();
  }


  // v685 wake ping (Jesuye 5 Dec 2026 2:40 AM EST "thryd button should be enough. why didn't it wake you?"). Fire-and-forget POST to the Vercel wake proxy
  // (signs server-side; no secret in the browser). v666-v684 sent application/json (CORS preflight) behind a silent 60 s throttle that was set before the
  // request succeeded and swallowed every error. Now: text/plain (a simple request, no preflight), keepalive, sendBeacon fallback, a 8 s debounce that is
  // released when the send fails, and the last outcome kept on window.__thrydWakeState for QA. Called on pointerdown of #thryd and again inside the send.
  if(!root.__thrydWakePing || root.__thrydWakePingV !== 2){ root.__thrydWakePingV = 2; root.__thrydWakeState = root.__thrydWakeState || {n: 0};
    root.__thrydWakePing = function(action, run){
    try{ const n = Date.now(); if(n - (root.__thrydLastWakeTs || 0) < 8000) return; root.__thrydLastWakeTs = n;
      const st = root.__thrydWakeState; st.n++; st.at = n; st.action = String(action || 'thryd_button'); st.status = 'sending'; st.via = 'fetch';
      const url = 'https://thryd-projector-wake.vercel.app/api/wake';
      const body = JSON.stringify({action: st.action, run: String(run || ''), ts: n});
      const beacon = () => { try{ const ok = !!(navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], {type: 'text/plain;charset=UTF-8'}))); st.via = 'beacon'; st.status = ok ? 'beacon queued' : 'beacon refused'; if(!ok) root.__thrydLastWakeTs = 0; return ok; }catch(e){ root.__thrydLastWakeTs = 0; return false; } };
      let p = null;
      try{ p = fetch(url, {method: 'POST', keepalive: true, cache: 'no-store', headers: {'Content-Type': 'text/plain;charset=UTF-8'}, body: body}); }catch(e){ p = null; }
      if(p && p.then) p.then(r => { st.status = r && r.status; if(r && r.status >= 500) root.__thrydLastWakeTs = 0; }, () => { beacon(); });
      else beacon();
    }catch(e){} }; }
  // 2026-12-19 fix (Jesuye 11:54 AM "fix it!"): both wake calls passed currentRun(), which is not defined in this script,
  // so each call threw ReferenceError and the silent catch dropped the Vercel wake ping. Use the open card's run instead.
  function wakeRun(){
    try{ if(card && card.run) return String(card.run); }catch(e){}
    try{ if(typeof root.currentRun === 'function') return String(root.currentRun() || ''); }catch(e){}
    return '';
  }
  async function sendCard(btn){
    try{ root.__thrydWakePing('card_send', wakeRun()); }catch(e){}
    if(sending){ setStatus('still sending\u2026', 'busy'); return; }
    if(!card || !card.open){ setStatus('This card is closed \u2014 there is no open job right now.', 'err'); return; }
    if(wasSent(card.job)){ setStatus('Already sent for ' + card.job + ' \u2014 next job coming.', 'ok'); return; }
    const again = resendFor(card);   // v644: Resend re-posts the same event_id (no double pick)
    const chosen = (card.options || []).map(o => o.value).filter(v => sel.values.has(v));
    const labels = again ? (again.body.labels || []) : (card.options || []).filter(o => sel.values.has(o.value)).map(o => o.label);
    const free = (document.querySelector('#aicard .aicfree') || {}).value;
    const text = (free && String(free).trim()) || undefined;
    if(!again && !chosen.length && !text){
      setStatus('Pick a line (or type one) first.', 'err');
      if(btn){ btn.classList.add('err'); setTimeout(() => btn.classList.remove('err'), 1400); }
      log({event: 'send_empty', job: card.job});
      return;
    }
    sending = true;
    if(btn){ btn.disabled = true; btn.classList.add('busy'); btn.textContent = 'sending\u2026'; }
    setStatus('Checking the card is still open\u2026', 'busy');
    const job = card.job;
    const isPreview = !!card.preview;                // v663: a banked card picked ahead; the box queues it
    const fresh = isPreview ? null : await fetchOpen(6000);
    if(fresh && typeof fresh === 'object' && (!fresh.open || fresh.job !== job)){
      sending = false;
      const was = job; card = fresh; meta = fresh; cardSig = JSON.stringify(fresh);
      if(again && seenResolved(again.body.event_id)){ pendingSend = null; status = {job: fresh.job, text: '\u2713 your ' + was + ' pick was seated \u2014 ' + (fresh.open ? fresh.job + ' is open now.' : 'next card coming.'), kind: 'ok'}; render(); return; }
      log({event: 'send_stale', job: was, open: fresh.open ? fresh.job : null});
      status = {job: fresh.job, text: fresh.open ? (was + ' is closed \u2014 ' + fresh.job + ' is open now. Pick again.') : (was + ' is closed \u2014 no open job right now.'), kind: 'err'};
      render(); return;
    }
    const eid = again ? again.body.event_id : uid('pick-');
    const body = again ? again.body : {v:1, type:'card_pick', event_id:eid, rid:eid+'-r', run:card.run, job:card.job, card:card.card,
      options:chosen, labels:labels, source:'projector', client_ts:new Date().toISOString()};
    if(!again && text) body.text = text.slice(0, 500);
    if(!again){
      body.seq = nextSeq();
      if(isPreview){
        body.queued = true; body.bank_sig = card.sig || undefined;
        const prev = qAll().find(e => e.run === card.run && jn(e.job) === jn(job) - 1);
        if(prev) body.after = prev.event_id;
      }
    }
    const t0 = again ? again.t0 : Math.floor(Date.now() / 1000) - 5;
    const ps = pendingSend = {job, sig: optSig(card), body, t0, r: null, state: 'waiting'};
    setStatus(again ? '\u2026 resending the same pick to the box' : '\u2026 sending to the box', 'busy');
    let r = null;
    const onRetry = (n, wait) => setStatus('The network is busy \u2014 retrying in ' + Math.round(wait / 1000) + ' s (' + (n + 1) + '/3)\u2026', 'busy');
    try{ r = await post(body, onRetry); }
    catch(e){
      sending = false; ps.state = 'not_received'; log({event: 'send_throw', job, error: String(e && e.message || e), event_id: eid});
      if(btn){ btn.disabled = false; btn.classList.remove('busy'); btn.textContent = '#thryd again'; }
      setStatus('Not sent \u2014 ' + friendly(e) + '. Your pick is kept; tap #thryd again in a moment (same send, no double pick).', 'err'); return;
    }
    if(!(r && r.ok)){
      sending = false; ps.state = 'not_received'; log({event: 'send_http', job, status: r && r.status, event_id: eid});
      if(btn){ btn.disabled = false; btn.classList.remove('busy'); btn.textContent = '#thryd again'; }
      setStatus('Not sent \u2014 ' + friendly(r ? 'HTTP ' + r.status : '') + '. Your pick is kept; tap #thryd again in a moment (same send, no double pick).', 'err'); return;
    }
    ps.r = r;
    forceScrollTop = true;
    try{ const scNow = document.querySelector('#aicard .aicbody'); if(scNow) scNow.scrollTop = 0; }catch(e){}
    markSent(job, card);   // holds the card while the receipt is pending (no second pick)
    clearCardDraft();
    logSent({kind: 'pick', run: body.run, job, label: labels.join(', ').slice(0, 80), event_id: eid});
    // v663: ntfy holds the pick now, so the queue keeps it and the next banked card (if any) shows at once.
    {
      const first = (card.options || []).find(o => sel.values.has(o.value));
      qAdd({run: body.run, job, event_id: eid, seq: body.seq, n: chosen.length + (text ? 1 : 0),
        line: first ? tweetLine(first).slice(0, 140) : (text ? String(text).slice(0, 140) : ''),
        labels: (card.options || []).filter(o => sel.values.has(o.value)).map(o => o.label || ''),
        values: chosen.slice(), typed: !!text});
      if(advanceView()){
        sending = false; pendingSend = null; status = {job: null, text: '', kind: ''};
        log({event: 'send_queued', job, id: r.ntfyId, event_id: eid, preview: isPreview});
        startFastPoll();
        awaitReply(body, t0, r, RECEIPT_MS).then(m => m || awaitReply(body, t0, r, 0, [5000, 10000, 15000, 15000, 15000]))
          .then(m => quietReceipt(ps, m)).catch(() => {});
        return;
      }
    }
    if(btn){ btn.classList.add('busy'); btn.textContent = 'sending\u2026'; }
    try{ updateStrip(); }catch(e){}
    setStatus('\u2026 waiting for the box to confirm ' + job, 'busy');
    log({event: 'send_ok', job, id: r.ntfyId, event_id: eid, resend: !!again});
    const m = await awaitReply(body, t0, r, RECEIPT_MS);
    sending = false;
    if(!m){
      if(pendingSend !== ps) return;
      ps.state = 'not_received'; unmarkSent(job);
      patchSent(eid, {unconfirmed: true});
      log({event: 'receipt_timeout', job, event_id: eid});
      status = {job, text: '\u2717 the box hasn\u2019t confirmed this send after 20 s. Tap #thryd again \u2014 it\u2019s the same send, so it can\u2019t pick twice.', kind: 'err'};
      render();
      lateReceipt(ps);
      return;
    }
    patchSent(eid, {receipt_at: Date.now(), note: m.note || undefined});
    takeReceipt(ps, m);
  }
  // after a 20 s timeout keep listening a little longer; a late receipt still flips the card to ✓
  async function lateReceipt(ps){
    const m = await awaitReply(ps.body, ps.t0, ps.r, 0, [5000, 10000, 15000, 15000, 15000]);
    if(m && pendingSend === ps && ps.state === 'not_received' && !sending){ patchSent(ps.body.event_id, {receipt_at: Date.now(), note: m.note || undefined}); takeReceipt(ps, m); }
  }
  function takeReceipt(ps, m){
    const job = ps.job;
    if(pendingSend === ps) pendingSend = null;
    if(card && card.job !== job){ if(m.ok) status = {job: card.job, text: '\u2713 your ' + job + ' pick reached the box.', kind: 'ok'}; return; }
    const btn = document.querySelector('#aicard .aicgo');
    if(m.ok){
      markSent(job, card);
      if(btn){ btn.disabled = true; btn.classList.remove('busy'); btn.classList.add('sent'); btn.textContent = 'sent \u2713'; }
      status = {job, text: (m.status === 'seated' ? '\u2713 seated on ' + job : '\u2713 the box has your ' + job + ' pick') + ' \u2014 next card coming.', kind: 'ok'};
      setStatus(status.text, 'ok'); startFastPoll(); return;
    }
    // v643: 'already_sent' means this Send was NOT stored, so never show it as a success or keep the lock.
    if(m.code === 'already_sent'){ unmarkSent(job); status = {job, text: 'Not stored \u2014 the box already had a send for ' + job + '. Tap #thryd again.', kind: 'err'}; render(); return; }
    // v628: a seat can make the open job disappear before the receipt. v644: only call it in when the seat shows this event.
    if(m.code === 'job_mismatch' || m.code === 'no_open_job'){
      if(seenResolved(ps.body.event_id)){ setStatus('Sent \u2713 your ' + job + ' pick is in \u2014 next job coming.', 'ok'); return; }
      unmarkSent(job);
      status = {job, text: '\u2717 ' + job + ' closed before this send reached the box, so it was not stored. Pick on the open card.', kind: 'err'};
      render(); return;
    }
    unmarkSent(job);
    status = {job, text: '\u2717 Not accepted \u00b7 ' + (m.detail || m.code || 'rejected') + ' \u00b7 tap #thryd to try again.', kind: 'err'};
    render();
  }

  // v645 (Jesuye 2:12 PM "it shouldn't be asking for a new agenda while still responding to the old one"):
  // Seed / Draw a story / their minutes step wait until the open agenda job is finished or locked.
  const SEED_RE = /^(?:menu:\s*)?(?:seed an agenda|draw a story|draw an agenda)$|^minutes:\s*\d+/i;
  function seedGate(c){ return !!(c && c.open && c.job && (c.options || []).length && !isLocked(meta || c)); }
  function seedNote(c){ return c.job + ' is open \u2014 finish or lock this agenda first'; }
  function sendMenu(btn, o){
    if(!o || !o.value || btn.disabled) return;
    if(o.value === 'menu: Court'){ openCourt(); return; }
    if(o.value === 'menu: Async jobs' || o.value === 'menu: Real life' || o.value === 'menu: real-life jobs'){ openRealLife(); return; }
    // v727 (Jesuye 15 Dec 2026 1:11 AM ET 'new button not working'): New / Draw / minutes are no longer refused while a job card is open; the tap goes to the box and opens the new-agenda steps.
    const run = card && card.run;
    const again = pendingMenu[o.value] && pendingMenu[o.value].state === 'not_received' ? pendingMenu[o.value] : null;
    if(!again && !isPrayerVal(o.value) && menuRecent(run, o.value)){ btn.classList.add('sent'); btn.title = 'sent'; menuNote(o.label + ' already sent \u2713', 'ok'); return; } // drop before POST
    if(o.href && !again){ try{ window.open(o.href, '_blank', 'noopener'); }catch(e){} }
    btn.disabled = true; menuNote((again ? 'resending ' : 'sending ') + o.label + '\u2026', '');
    const eid = again ? again.body.event_id : uid('menu-');
    const body = again ? again.body : {v:1, type:'menu_action', event_id:eid, rid:eid+'-r', run:card && card.run, job:card && card.job, card:card && card.card,
      action:o.value, label:o.label, source:'projector', client_ts:new Date().toISOString(), seq:nextSeq()};
    const t0 = again ? again.t0 : Math.floor(Date.now() / 1000) - 5;
    const pm = pendingMenu[o.value] = {body, t0, r: null, state: 'waiting'};
    const onRetry = (n, wait) => menuNote(o.label + ': the network is busy \u2014 retrying in ' + Math.round(wait / 1000) + ' s (' + (n + 1) + '/3)\u2026', 'busy');
    const fail = why => { pm.state = 'not_received'; btn.disabled = false; btn.classList.add('err'); setTimeout(() => btn.classList.remove('err'), 1400); menuNote(o.label + ' not sent \u2014 ' + friendly(why) + '. Tap it again in a moment (same send, no double).', 'err'); };
    const done = m => {
      if(pendingMenu[o.value] === pm) delete pendingMenu[o.value];
      patchSent(eid, m.ok ? {receipt_at: Date.now(), note: m.note || undefined, unconfirmed: false} : {done_at: Date.now(), note: m.detail || m.code || 'not accepted'});
      try{ updateStrip(); }catch(err){}
      if(m.ok) return menuNote(o.label + ' received \u2713', 'ok');
      if(m.code === 'duplicate' || m.status === 'duplicate') return menuNote(o.label + ' already received \u2713', 'ok');
      btn.classList.remove('sent'); menuNote('\u2717 ' + o.label + ' not accepted \u2014 ' + (m.detail || m.code || 'rejected'), 'err');
    };
    post(body, onRetry).then(async r => {
      if(!(r && r.ok)) return fail(r ? 'HTTP ' + r.status : '');
      pm.r = r;
      btn.disabled = false;
      // v661: a prayer Yes / Maybe / No is only held on the box (no wait, no pill); the card moves at once. Send all is a normal waiting tap.
      if(isPrayerAns(o.value)){ if(pendingMenu[o.value] === pm) delete pendingMenu[o.value]; prayerLocal(o); menuNote(o.label + ' held \u2713', 'ok'); try{ render(); }catch(e){} return; }
      markMenu(run, o.value); logSent({kind: 'menu', run, job: body.job || null, action: o.value, label: o.label, event_id: eid}); try{ updateStrip(); }catch(e){}
      if(isPrayerSendAll(o.value)) prayerLocalSent();
      btn.title = 'sending'; menuNote('\u2026 ' + o.label + ' sent, waiting for the box to confirm', 'busy');
      const m = await awaitReply(body, t0, r, RECEIPT_MS);
      if(m) return done(m);
      // v644: no receipt in 20 s: say so; a second tap resends the same event_id (the box dedupes it)
      pm.state = 'not_received'; btn.classList.remove('sent'); btn.title = 'resend'; patchSent(eid, {unconfirmed: true});
      try{ const mm = JSON.parse(localStorage.getItem(MENU_STORE) || '{}') || {}; delete mm[menuKey(run, o.value)]; localStorage.setItem(MENU_STORE, JSON.stringify(mm)); }catch(e){}
      menuNote('\u2717 the box hasn\u2019t confirmed ' + o.label + ' after 20 s. Tap it again to resend (same send, no double).', 'err');
      const late = await awaitReply(body, t0, r, 0, [5000, 10000, 15000, 15000, 15000]);
      if(late && pendingMenu[o.value] === pm && pm.state === 'not_received'){ btn.classList.add('sent'); btn.title = 'sent'; markMenu(run, o.value); done(late); }
    }).catch(fail);
  }

  // v663 queue (Jesuye 12:29 AM "discretion!", #thryd's idea): while the box sleeps the customer keeps picking on the
  // banked cards the box published (open_card.json `banked`, up to 6 ahead). A pick that ntfy has accepted is kept
  // here in order; the box seats the queue strictly in order when it wakes. The preview is replaced by the live card
  // the moment it arrives. After the last published banked card (or at the lock) the panel quietly says 'saving your picks'.
  const QSTORE = 'thryd_queue_v663', SEQ_STORE = 'thryd_seq_v663', Q_AHEAD = 6, Q_TTL = 12 * 3600 * 1000;
  const QDONE = {seated: 1, done: 1, needs_repick: 1, cancelled: 1, declined: 1, rejected: 1, too_late: 1};
  let bankCache = {};                 // 'run|jK' -> banked card (kept while the box is asleep)
  function nextSeq(){ let n = 0; try{ n = (+localStorage.getItem(SEQ_STORE) || 0) + 1; localStorage.setItem(SEQ_STORE, String(n)); }catch(e){ n = Date.now(); } return n; }
  function qAll(){ try{ const a = JSON.parse(localStorage.getItem(QSTORE) || '[]'); return Array.isArray(a) ? a.filter(e => e && e.event_id && Date.now() - (+e.sent_at || 0) < Q_TTL) : []; }catch(e){ return []; } }
  function qSave(a){ try{ localStorage.setItem(QSTORE, JSON.stringify(a.slice(-16))); }catch(e){} }
  function qAdd(e){ const a = qAll().filter(x => x.event_id !== e.event_id && !(x.run === e.run && x.job === e.job)); a.push(Object.assign({sent_at: Date.now()}, e)); qSave(a); }
  function qDrop(eid){ qSave(qAll().filter(x => x.event_id !== eid)); }
  function liveN(j){ return j ? (j.open ? jn(j.job) : jn(j.seated_job)) : 0; }
  // unsettled queued picks for the live run, oldest first; settles (drops) the ones the box has answered
  function qList(j){
    if(!j || !j.run) return [];
    const res = {}; (j.resolved || []).forEach(x => { if(x && x.event_id) res[x.event_id] = x; });
    const boxQ = new Set((j.queued || []).map(x => x && x.event_id));
    const seatedN = j.last_seat ? jn(j.last_seat.job) : 0;
    let changed = false;
    const keep = qAll().filter(e => {
      if(e.run !== j.run){ changed = true; return false; }
      const r = res[e.event_id];
      if(r && QDONE[r.status]){
        changed = true;
        if(r.status === 'needs_repick') status = {job: e.job, text: e.job + ' changed before it opened \u2014 pick again', kind: ''};
        return false;
      }
      if(!boxQ.has(e.event_id) && jn(e.job) <= seatedN && j.open && jn(j.job) > jn(e.job)){ changed = true; return false; }
      return true;
    });
    if(changed) qSave(keep.concat(qAll().filter(e => e.run !== j.run && Date.now() - (+e.sent_at || 0) < Q_TTL)));
    return keep.sort((a, b) => jn(a.job) - jn(b.job));
  }
  function cacheBanks(j){
    if(!j || !j.run || !Array.isArray(j.banked)) return;
    const live = liveN(j);
    Object.keys(bankCache).forEach(k => { const [r, jb] = k.split('|'); if(r !== j.run || jn(jb) <= live) delete bankCache[k]; });
    j.banked.forEach(c => { if(c && c.job && (c.options || []).length) bankCache[j.run + '|' + c.job] = c; });
  }
  function previewPrompt(j, job, q, banked){
    const src = String((banked && banked.prompt) || (j && j.prompt) || '');
    const parts = src.split('\n').map(x => x.trim()).filter(Boolean);
    const first = parts[0] || '';
    const lines = (+j.lines || 0) + q.reduce((t, e) => t + (+e.n || 0), 0);
    const title = first ? first.replace(/^j\d+:/, job + ':').replace(/\b\d+ lines in\b/, lines + ' lines in') : job + ':';
    const last = q.length ? q[q.length - 1] : null;
    const isNow = p => /^\ud83d\udcd6 Now:/i.test(p);
    const body = parts.slice(1).filter(p => !isNow(p));
    const oldNow = parts.find(isNow);
    const nowLine = (last && last.line)
      ? ('\ud83d\udcd6 Now: Get the next line, the one that answers \u201c' + last.line + '\u201d.')
      : (oldNow || '\ud83d\udcd6 Now: Get the next line.');
    return [title].concat(body, [nowLine]).join('\n');
  }
  // 2026-12-14 CoS (Jesuye 3:48 AM "the description just changed mid reading"): the instant preview of the next card
  // used to repeat the PREVIOUS card's description, which the live card then replaced. Now the preview shows the banked
  // narration of the picked option (published as open_card.json narr_ahead) when the pick is exactly one option with no
  // typed text; otherwise no preview is shown and the sent card stays until the live next card (final text) arrives.
  let narrAheadCache = {};            // run -> narr_ahead (legacy single-job)
  let narrAheadMapCache = {};         // run -> { 'jN': {job, options, neutral?}, ... }
  // v746 + v765 (2026-12-27): strip a)-d) option prefixes, compose multi-option banked previews, support multi-step
  // consecutive picks via narr_ahead_map (jN, jN+1, ...), and support typed-only picks via na.neutral so customers
  // never wait on Pages or git pushes when banked narrations are ready.
  function normOpt(x){ return String(x || '').replace(/^j\d+:\s*/, '').replace(/^[a-d]\)\s*/i, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function firstSent(txt){
    const s = String(txt || '').replace(/\s+/g, ' ').trim();
    if(!s) return '';
    const m = s.match(/^(.+?[.!?])(?:\s|$)/);
    return m ? m[1].trim() : s;
  }
  function cacheNarrAhead(j){
    if(!j || !j.run) return;
    if(!narrAheadMapCache[j.run]) narrAheadMapCache[j.run] = {};
    if(j.narr_ahead && j.narr_ahead.job){
      narrAheadCache[j.run] = j.narr_ahead;
      narrAheadMapCache[j.run][j.narr_ahead.job] = j.narr_ahead;
    }
    if(j.narr_ahead_map && typeof j.narr_ahead_map === 'object'){
      Object.keys(j.narr_ahead_map).forEach(k => {
        const v = j.narr_ahead_map[k];
        if(v && (Array.isArray(v.options) || v.neutral)) narrAheadMapCache[j.run][k] = v;
      });
    }
  }
  function previewNarration(j, q, live, top){
    try{
      cacheNarrAhead(j);
      const seatJob = 'j' + top;
      const byRun = narrAheadMapCache[j.run] || {};
      const na = byRun[seatJob] || (narrAheadCache[j.run] && narrAheadCache[j.run].job === seatJob ? narrAheadCache[j.run] : null);
      if(!na) return null;
      const e = q.find(x => x.job === seatJob);
      if(!e) return null;
      const opts = Array.isArray(na.options) ? na.options : [];
      const labs = Array.isArray(e.labels) ? e.labels : [];
      const vals = Array.isArray(e.values) ? e.values : [];
      const n = Math.max(labs.length, vals.length);
      if(!n){
        return (na.neutral && na.neutral.what) ? na.neutral : null;
      }
      const seen = new Set(), hits = [];
      for(let i = 0; i < n; i++){
        const lb = normOpt(labs[i]), vl = normOpt(vals[i]);
        const idx = opts.findIndex(o => (lb && normOpt(o.label) === lb) || (vl && normOpt(o.value) === vl));
        if(idx >= 0 && !seen.has(idx) && opts[idx] && opts[idx].what){ seen.add(idx); hits.push(opts[idx]); }
      }
      if(!hits.length) return (na.neutral && na.neutral.what) ? na.neutral : null;
      if(hits.length === 1) return hits[0];
      const leads = [];
      for(const h of hits){
        const fs = firstSent(h.what);
        if(fs && !leads.includes(fs)) leads.push(fs);
      }
      const what = leads.join(' ').trim();
      const now = (hits[hits.length - 1].now || hits[0].now || '').trim();
      return what ? {what, now} : null;
    }catch(err){ return null; }
  }
  function previewPromptBanked(j, job, hit){
    const first = String((j && j.prompt) || '').split('\n')[0].trim();
    const title = first ? first.replace(/^j\d+:/, job + ':') : job + ':';
    return [title, 'What just happened: ' + hit.what, '\ud83d\udcd6 Now: ' + (hit.now || '')].join('\n');
  }
  // what the panel shows for live payload j: j itself, a banked preview, or the quiet saving state
  function viewFor(j){
    if(!j || !j.run || (!j.open && !j.waiting)) return j;
    const q = qList(j);
    const live = liveN(j);
    const liveSent = j.open && q.some(e => e.job === j.job);
    if(j.open && !liveSent) return j;
    const top = Math.max(live, ...q.map(e => jn(e.job)));
    if(!j.open && !q.some(e => jn(e.job) > live) && top === live && !bankCache[j.run + '|j' + (live + 1)]) return j;
    const ahead = q.filter(e => jn(e.job) > live).length;
    const lines = (+j.lines || 0) + q.filter(e => !(j.open ? false : jn(e.job) <= live)).reduce((t, e) => t + (+e.n || 0), 0);
    const locked = !!(j.next_lock_at_lines && lines >= j.next_lock_at_lines);
    const nb = bankCache[j.run + '|j' + (top + 1)];
    const saving = {open: false, saving: true, run: j.run, job: null, menus: j.menus, lines: j.lines, next_lock_at_lines: j.next_lock_at_lines, at: j.at};
    if(ahead >= Q_AHEAD || locked || !nb) return q.length ? saving : j;
    const hit = previewNarration(j, q, live, top);
    if(!hit) return j;
    return {open: true, preview: true, run: j.run, job: nb.job, card: nb.card, kind: 'job', sig: nb.sig,
      prompt: previewPromptBanked(j, nb.job, hit), helpText: (nb && nb.helpText) || j.helpText || '',
      options: nb.options, multiSelect: nb.multiSelect !== false, allowCustom: nb.allowCustom !== false,
      menus: j.menus, lines: lines, next_lock_at_lines: j.next_lock_at_lines, at: j.at};
  }
  // 2026-12-14 CoS: once a card's description (prompt) is on screen, later payloads for the same run|job keep it.
  const shownDesc = {};
  function freezeDesc(v){
    try{
      if(!v || !v.open || !v.run || !v.job || typeof v.prompt !== 'string' || !v.prompt) return v;
      const k = v.run + '|' + v.job;
      if(!(k in shownDesc)){ shownDesc[k] = v.prompt; return v; }
      if(shownDesc[k] !== v.prompt) return Object.assign({}, v, {prompt: shownDesc[k]});
    }catch(e){}
    return v;
  }
  function showView(v){
    if(v && v.open && !v.preview) v = holdNarration(v);
    v = freezeDesc(v);
    const sig = JSON.stringify(Object.assign({}, v, {at: null, _narrHold: null, _narrFade: null}));
    if(card && sig === cardSig) return;
    card = v; cardSig = sig;
    if(box() && box().classList.contains('on')) render(); else paintJobBadge();
  }
  function advanceView(){
    const j = meta; if(!j) return false;
    const v = viewFor(j);
    if(v && (v.preview || v.saving)){ showView(v); return true; }
    return false;
  }
  function quietReceipt(ps, m){
    if(pendingSend === ps) pendingSend = null;
    const eid = ps.body.event_id, job = ps.job;
    if(!m){ patchSent(eid, {unconfirmed: true}); return; }          // ntfy holds it; the box answers when it wakes
    if(m.ok){ patchSent(eid, {receipt_at: Date.now(), note: m.note || undefined}); return; }
    if(m.code === 'banked_wait' || m.code === 'waiting_for_earlier') return;   // the relay holds it and retries in order
    if(m.code === 'duplicate' || m.status === 'duplicate') return;
    qDrop(eid); unmarkSent(job);
    patchSent(eid, {done_at: Date.now(), note: m.detail || m.code || 'not accepted'});
    status = {job, text: '\u2717 ' + job + ' not accepted \u00b7 ' + (m.detail || m.code || 'rejected') + ' \u00b7 pick again', kind: 'err'};
    const v = viewFor(meta);
    if(v === meta){ card = null; cardSig = ''; applyCard(meta, 'local'); } else showView(v);
  }

  function fetchCard(){
    if(document.hidden) return Promise.resolve();
    // v656: still fetch when the panel is closed so the job alert / [[god]] badge can update
    try{ fetchMode(); }catch(e){}
    return fetchOpen(10000).then(j => {
      if(!j || typeof j !== 'object') return;
      if(meta && atMs(j.at) && atMs(meta.at) > atMs(j.at)) return;   // v630: the lane already brought a newer card
      applyCard(j, 'pages');
    }).catch(()=>{});
  }
  // v703: the ntfy card lane omits the 🙏 Prayers sheet when it has not changed (sheet_hash only).
  // Keep the last sheet we received, and fall back to the Pages data/open_card.json copy, so the menu never disappears.
  const SHEET_STORE = 'thryd_sheet';
  let lastSheet = null, lastSheetHash = '';
  function readStoredSheet(){
    try{
      const d = JSON.parse(sessionStorage.getItem(SHEET_STORE) || 'null');
      if(d && d.sheet) return d;
    }catch(e){}
    return null;
  }
  (function(){ const d = readStoredSheet(); if(d){ lastSheet = d.sheet; lastSheetHash = d.hash || ''; } })();
  function rememberSheet(sheet, hash){
    if(!sheet) return;
    lastSheet = sheet;
    lastSheetHash = hash || lastSheetHash || '';
    try{ sessionStorage.setItem(SHEET_STORE, JSON.stringify({hash: lastSheetHash, sheet: lastSheet})); }catch(e){}
  }
  function holdSheet(j){
    if(!j || typeof j !== 'object') return j;
    if(j.sheet){
      rememberSheet(j.sheet, j.sheet_hash || '');
      return j;
    }
    if(!lastSheet){
      const d = readStoredSheet();
      if(d){ lastSheet = d.sheet; lastSheetHash = d.hash || lastSheetHash; }
    }
    if(lastSheet){
      j = Object.assign({}, j, {sheet: lastSheet});
      if(!j.sheet_hash && lastSheetHash) j.sheet_hash = lastSheetHash;
    }
    return j;
  }
  function fillSheetFromPages(){
    if(lastSheet) return;
    fetchOpen(8000).then(p => {
      if(!(p && p.sheet)) return;
      rememberSheet(p.sheet, p.sheet_hash || '');
      if(meta && !meta.sheet){
        meta = Object.assign({}, meta, {sheet: p.sheet, sheet_hash: p.sheet_hash || meta.sheet_hash});
        if(card){
          card = Object.assign({}, card, {sheet: p.sheet});
          try{ if(box() && box().classList.contains('on')) render(); }catch(e){}
        }
      }
    }).catch(()=>{});
  }
  function applyCard(j, src){
    j = holdSheet(j);
    // v747: tell the story card which agenda is open, so its per-agenda shape switches with zero wait.
    try{ if(j && j.run && j.run !== window.__thrydOpenRun){ window.__thrydOpenRun = j.run; window.dispatchEvent(new CustomEvent('thryd:open-card', {detail: {run: j.run, job: j.job || ''}})); } }catch(e){}
    if(j && !j.sheet) fillSheetFromPages();
    cacheBanks(j);
    const v = viewFor(j);
    if(v !== j && (v.preview || v.saving)){ meta = j; settleSent(j); showView(v); return; }
    return applyLive(j, src);
  }
  function applyLive(j, src){
    {
      j = holdNarration(j);
      j = freezeDesc(j);
      const settled = settleSent(j);
      const sig = JSON.stringify(Object.assign({}, j, {at: null, _narrHold: null, _narrFade: null}));
      // After Send we wait on this job ('sent — next job coming'). When the
      // published card moves to the next jN, swap it in automatically.
      const metaChanged = JSON.stringify(Object.assign({}, meta || {}, {at: null})) !== sig;
      meta = j;
      if(card && sig === cardSig){ if(settled) updateStrip(); return; } // unchanged: keep the DOM (and the pick) as is
      // v628: a waiting / closed refresh must not collapse the sent card (confirmation
      // and size stay until the next job is actually open, or the user closes the panel).
      if(card && card.open && wasSent(card.job, j) && !(j.open && j.job && j.job !== card.job) && !isLocked(j)){
        cardSig = sig;
        if(metaChanged) updateStrip(); // v629: seat line / waiting / lock update in place, the sent card stays
        return;
      }
      // v643: same jN rebuilt with new lines: drop the old card's note, ticks and send lock so it reads fresh.
      if(card && j && card.job === j.job && optSig(card) !== optSig(j)){
        if(status.job === j.job) status = {job: null, text: '', kind: ''};
        if(sel.job === j.job){ const keep = new Set((j.options || []).map(o => o.value)); sel.values = new Set([...sel.values].filter(v => keep.has(v))); }
        if(sentMap()[j.job] && sentMap()[j.job] !== optSig(j)) unmarkSent(j.job);
      }
      card = j; cardSig = sig;
      noteJobAlert(j);
      if(!waitingOnNext()) stopFastPoll();
      if(box() && box().classList.contains('on')) render();   // v632: a lane card before the panel opens is kept for open()
      else paintJobBadge();
    }
  }

  function startPoll(){
    stopPoll();
    const tick = () => { if(document.hidden) return; fetchCard(); };
    if(root.LH && typeof LH.poll === 'function'){
      pollId = LH.poll(tick, POLL_MS);
    } else {
      pollId = setInterval(tick, POLL_MS);
    }
  }
  function stopPoll(){
    if(!pollId) return;
    if(root.LH && typeof LH.clear === 'function'){ try{ LH.clear(pollId); }catch(e){} }
    else { clearInterval(pollId); }
    pollId = 0;
  }

  function hookClose(){
    const ai = AI(); if(!ai || ai._cardsHook) return !!ai;
    ai._cardsHook = true;
    const _open = ai.open, _close = ai.close;
    ai.open = function(){ const r = _open.apply(this, arguments); mount(); if(card) render(); fetchCard(); startPoll(); laneOpen(); paintJobBadge(); return r; };
    ai.close = function(){
      if(!userClose) return; // typeline auto-close must not dismiss the card panel
      const r = _close.apply(this, arguments);
      paintJobBadge();
      return r;
    };
    const b = document.getElementById('aicmd');
    if(b && !b._cardsHook){
      b._cardsHook = true;
      b.addEventListener('click', ev => {
        ev.preventDefault(); ev.stopImmediatePropagation(); ev.stopPropagation();
        const on = box() && box().classList.contains('on');
        if(on){ userClose = true; try{ _close.call(ai); } finally { userClose = false; paintJobBadge(); } }
        else { ai.open(); }
      }, true);
    }
    addEventListener('keydown', ev => {
      if(ev.key !== 'Escape') return;
      if(!(box() && box().classList.contains('on'))) return;
      // v652: Escape closes the Show all agendas / Prayer jobs box first, then the panel
      if(document.getElementById('aisheet')){ ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); closeSheet(); return; }
      const t = ev.target;
      if(t && t.classList && t.classList.contains('aicfree')) return;
      userClose = true; try{ _close.call(ai); } finally { userClose = false; paintJobBadge(); }
    }, true);
    return true;
  }

  addEventListener('thryd-update-ready', () => { try{ updateStrip(); }catch(e){} });
  function ready(){
    hookDraftInputs();
    laneOpen();                                   // v632: lane from load, panel open or not
    if(!hookTyped()) setTimeout(hookTyped, 1500); // v645: typed lines get a pill with a \u2715 while unanswered
    if(sentLog().some(e => !e.done_at)){ pillTick(); watchTyped(); }
    if(hookClose()){ startPoll(); fetchCard(); return; }
    setTimeout(ready, 100);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
})(window);
