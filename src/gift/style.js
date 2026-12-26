// The same layout is used for iframe preview, downloaded file and print.
export const style = `
*{box-sizing:border-box}
:root{
  --display:Unbounded,Onest,system-ui,sans-serif;
  --ink:#14142b;--blue:#2b2be8;--pink:#ff8fb1;--sun:#ffd43a;
  scroll-snap-type:y proximity;scroll-behavior:smooth;-webkit-text-size-adjust:100%
}
body,h1,h2,p,ol,figure{margin:0;padding:0}
body{background:var(--blue);font:500 17px/1.35 Onest,system-ui,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased}
section{scroll-snap-align:start}
section:focus{outline:none}
a{color:inherit;text-decoration:none}
a:focus-visible{outline:3px solid currentColor;outline-offset:3px}
.cover{background:var(--blue);color:white;--accent:var(--sun)}
.mix{background:#f8f6f1;--accent:var(--blue)}
.clock{background:var(--ink);color:white;--accent:var(--sun)}
.streak{background:var(--pink);--accent:var(--ink)}
.reply{background:#0f3d3e;color:#f2ffe9;--accent:#c6f35e}
.outro{background:var(--sun);--accent:var(--blue)}
article{
  max-width:1210px;margin:auto;min-height:100vh;min-height:100svh;display:flex;flex-direction:column;
  padding:clamp(20px,4.2vh,52px) clamp(22px,6vw,80px);
  padding-top:max(env(safe-area-inset-top),clamp(20px,4.2vh,52px));
  padding-bottom:max(env(safe-area-inset-bottom),clamp(18px,3.8vh,48px))
}
header,footer,.brand,.next,.steps,.row,.summary{display:flex;align-items:center}
header,footer{justify-content:space-between;gap:12px}
header{font-weight:700;font-size:clamp(13px,1.8vw,18px)}
.brand{gap:.54em;font:710 .89em var(--display);letter-spacing:-.02em}
.brand svg{width:1.75em;height:1.75em}
.period{display:inline-flex;gap:.75em;align-items:center;white-space:nowrap}
.period::after{content:'';height:9px;width:9px;background:var(--accent);border-radius:50%}
.main{flex:1;display:grid;grid-template-columns:1fr .93fr;align-items:center;gap:4%;padding:clamp(30px,5vh,84px) 0}
.body{min-width:0;overflow-wrap:anywhere}
.art{min-width:0}
.art svg{width:100%;display:block}
h1,h2,.big{font:740 clamp(31px,4.1vw,58px)/1.1 var(--display);letter-spacing:-.028em;text-wrap:balance}
.big{display:block;color:var(--accent);font-size:min(7vw,94px);line-height:1.1;margin:.22em 0 .06em;letter-spacing:-.035em;font-weight:840}
.wide{font-size:min(5.5vw,71px)}
.wider{font-size:min(4.5vw,58px)}
.unit{font-size:clamp(23px,3vw,39px);font-weight:700;letter-spacing:-.035em;line-height:1.12}
.note{margin-top:1.1em;font-size:clamp(17px,1.8vw,23px);line-height:1.35;text-wrap:pretty;max-width:37ch}
.roster{list-style:none;margin-top:1.2em}
.row{gap:.58em;padding:.5em 0;font-size:clamp(16px,1.75vw,22px);font-weight:650;line-height:1.25}
.row+.row{border-top:1px solid currentColor;border-color:color-mix(in srgb,currentColor 19%,transparent)}
.row i{width:.68em;height:.68em;flex:none;border-radius:50%}
.row .who{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;unicode-bidi:isolate}
.row small{font-size:.84em;font-weight:520;font-variant-numeric:tabular-nums}
.row b{min-width:3.3em;text-align:right;font-weight:740;font-variant-numeric:tabular-nums}
.reply .row b{color:var(--accent)}
.fine{margin-top:1em;font-size:clamp(14px,1.3vw,17px);max-width:43ch;opacity:.9;text-wrap:pretty}
.summary{flex-wrap:wrap;gap:12px 24px;margin-top:1.55em}
.summary span{white-space:nowrap}
.summary b{display:block;color:var(--blue);font:760 clamp(21px,2.4vw,32px) var(--display);letter-spacing:-.02em}
.next{font-size:clamp(15px,1.5vw,18px);font-weight:680;gap:.85em;min-height:46px}
.next svg{width:44px;height:44px}
.steps{gap:4px}
.steps a{display:grid;place-items:center;min-height:44px;width:clamp(22px,4vw,48px);opacity:.38}
.steps a[aria-current],.steps a:hover{opacity:1}
.steps a::before{content:'';display:block;width:100%;height:5px;border-radius:10px;background:currentColor}
.steps a[aria-current]::before{background:var(--accent)}
@media(max-width:740px) and (orientation:portrait), (max-width:570px){
  article{padding-inline:clamp(18px,6.1vw,46px)}
  .main{display:flex;flex-direction:column;justify-content:center;gap:clamp(9px,2.1vh,28px);padding:clamp(18px,3vh,36px) 0}
  .art{order:-1;width:min(78vw,40vh,365px);flex:none}
  .body{width:100%}
  .mix .art,.reply .art{width:min(60vw,33vh,265px)}
  .streak .art{width:min(74vw,35vh,324px)}
  h1,h2{font-size:clamp(24px,7.15vw,41px)}
  .big{font-size:clamp(43px,13vw,78px)}
  .wide{font-size:clamp(34px,10.5vw,69px)}
  .wider{font-size:clamp(28px,8.5vw,52px)}
  .note{font-size:clamp(16px,4.2vw,21px);margin-top:.85em}
  .row{padding-block:.39em}
  .roster{margin-top:.8em}
  .summary{gap:12px 18px;font-size:15px;margin-top:1.1em}
  .next{gap:8px;font-size:14px}
  .steps{gap:3px}
  .steps a{width:clamp(21px,6.5vw,33px)}
  .next svg{width:38px;height:38px}
  .fine{font-size:14px}
}
@media(max-width:350px){
  .period::after{display:none}
  .steps a{width:5.7vw}
  .next{gap:5px}
  .row{font-size:15px}
}
/* Portrait preview in the gift dialog. Keep the 44px navigation targets
   and leave the page free to grow for long titles or enlarged text. */
@media screen and (max-width:570px) and (max-height:540px){
  article{padding:max(12px,env(safe-area-inset-top)) 5vw max(5px,env(safe-area-inset-bottom))}
  .main{gap:1.75vh;padding:2vh 0}
  .art,.streak .art{width:min(60vw,31vh)}
  .mix .art,.reply .art{width:min(52vw,23vh)}
  .mix .art text:last-child{display:none}
  .mix .art text:first-child{transform:translateY(17px)}
  h1,h2{font-size:clamp(20px,5.75vh,28px)}
  .big{font-size:min(13vw,10.8vh);margin:.14em 0 .04em}
  .wide{font-size:min(10.5vw,9.5vh)}
  .wider{font-size:min(8vw,8vh)}
  .unit{font-size:clamp(18px,5vh,22px)}
  .note{font-size:clamp(14px,3.8vh,16px);margin-top:.55em}
  .roster,.fine,.summary{margin-top:.52em}
  .fine{font-size:13px}
  .row{font-size:clamp(14px,3.5vh,16px);padding-block:.19em}
  .summary{gap:8px 14px;font-size:14px}
  .summary b{font-size:19px}
  .next svg{width:32px;height:32px}
}
@media screen and (max-width:570px) and (max-height:380px){
  .clock .art{width:28vh}
  .reply .art{width:17vh}
  .reply .fine{line-height:1.2}
  .reply .main{gap:1vh}
}
@media(prefers-reduced-motion:reduce){:root{scroll-behavior:auto;scroll-snap-type:none}}
@page{size:A4 portrait;margin:0}
@media print{
  :root{scroll-snap-type:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  section{break-inside:avoid}
  section+section{break-before:page}
  article{min-height:296mm;padding:15mm;display:block}
  .main{display:flex;flex-direction:column;gap:8mm;padding:10mm 0 0}
  .body{width:100%}
  .art,.mix .art,.reply .art{order:-1;width:102mm}
  .row{font-size:14pt}
  footer{display:none}
}
`;
