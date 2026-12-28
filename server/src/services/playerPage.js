import crypto from 'node:crypto';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Light scrambling so the YouTube id isn't readable in the page source.
// This deters casual copying only; a determined user with dev tools can still
// recover it. Sharing is mainly stopped by the one-time token, the single
// active session and the heartbeat.
function scramble(id) {
  const key = crypto.randomBytes(id.length);
  const out = Buffer.from(id, 'utf8').map((b, i) => b ^ key[i]);
  return { a: Buffer.from(out).toString('base64'), b: key.toString('base64') };
}

const baseStyle = `
  html,body{margin:0;height:100%;background:#000;color:#fff;font-family:system-ui,sans-serif;overflow:hidden}
  .msg{display:flex;align-items:center;justify-content:center;height:100%;padding:24px;text-align:center;font-size:16px}
`;

export function renderMessagePage(message) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex">
<style>${baseStyle}</style></head><body><div class="msg">${esc(message)}</div></body></html>`;
}

export function renderPlayerPage({ nonce, youtubeVideoId, heartbeatKey, title }) {
  const s = scramble(youtubeVideoId);
  const cfg = JSON.stringify({ a: s.a, b: s.b, k: heartbeatKey }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>${baseStyle}
  #wrap{position:relative;width:100%;height:100%;background:#000}
  #yt,#yt iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
  /* Covers the whole YouTube frame so its title, share button and logo
     (which link to youtube.com) can't be clicked. */
  #shield{position:absolute;inset:0;z-index:2;cursor:pointer}
  #bar{position:absolute;left:0;right:0;bottom:0;z-index:3;display:flex;gap:10px;align-items:center;
       padding:8px 12px;background:linear-gradient(transparent,rgba(0,0,0,.8));opacity:0;transition:opacity .2s}
  #wrap:hover #bar,#wrap.paused #bar{opacity:1}
  #bar button{background:none;border:0;color:#fff;font-size:15px;cursor:pointer;padding:4px 6px}
  #seek{flex:1;accent-color:#e50914}
  #time{font-size:13px;font-variant-numeric:tabular-nums;min-width:90px;text-align:right}
  #wm{position:absolute;top:10px;right:14px;z-index:3;font-size:12px;opacity:.35;pointer-events:none}
  .msg{position:absolute;inset:0;z-index:4;background:#000}
</style></head>
<body oncontextmenu="return false">
<div id="wrap" class="paused">
  <div id="yt"></div>
  <div id="shield"></div>
  <div id="bar">
    <button id="play" aria-label="Play">▶</button>
    <input id="seek" type="range" min="0" max="1000" value="0" aria-label="Seek">
    <span id="time">0:00 / 0:00</span>
    <button id="mute" aria-label="Mute">🔊</button>
    <select id="rate" aria-label="Speed" style="background:#111;color:#fff;border:0">
      <option value="0.75">0.75x</option><option value="1" selected>1x</option>
      <option value="1.25">1.25x</option><option value="1.5">1.5x</option><option value="2">2x</option>
    </select>
    <button id="fs" aria-label="Full screen">⛶</button>
  </div>
</div>
<script nonce="${nonce}">
(function(){
  var c=${cfg};
  function d(){var a=atob(c.a),b=atob(c.b),o='';for(var i=0;i<a.length;i++)o+=String.fromCharCode(a.charCodeAt(i)^b.charCodeAt(i));return o;}
  var player, timer, hb, stopped=false;
  var wrap=document.getElementById('wrap'), seek=document.getElementById('seek'), time=document.getElementById('time');
  var playBtn=document.getElementById('play'), muteBtn=document.getElementById('mute');
  function fmt(t){t=Math.floor(t||0);var h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0');}
  function stop(msg){
    if(stopped)return; stopped=true; clearInterval(timer); clearInterval(hb);
    try{player&&player.destroy();}catch(e){}
    var m=document.createElement('div'); m.className='msg'; m.textContent=msg; wrap.appendChild(m);
    try{parent.postMessage({type:'sos-player-stopped',reason:msg},'*');}catch(e){}
  }
  function toggle(){ if(!player||stopped)return; var st=player.getPlayerState(); if(st===1)player.pauseVideo(); else player.playVideo(); }
  document.getElementById('shield').addEventListener('click',toggle);
  playBtn.addEventListener('click',toggle);
  muteBtn.addEventListener('click',function(){ if(player.isMuted()){player.unMute();muteBtn.textContent='🔊';}else{player.mute();muteBtn.textContent='🔇';} });
  document.getElementById('rate').addEventListener('change',function(e){ player.setPlaybackRate(Number(e.target.value)); });
  document.getElementById('fs').addEventListener('click',function(){ if(document.fullscreenElement)document.exitFullscreen(); else wrap.requestFullscreen&&wrap.requestFullscreen(); });
  seek.addEventListener('input',function(){ var dur=player.getDuration()||0; player.seekTo(dur*seek.value/1000,true); });
  window.onYouTubeIframeAPIReady=function(){
    player=new YT.Player('yt',{
      host:'https://www.youtube-nocookie.com',
      videoId:d(),
      playerVars:{controls:0,disablekb:1,rel:0,iv_load_policy:3,playsinline:1,fs:0,cc_load_policy:0,origin:location.origin},
      events:{
        onReady:function(){ timer=setInterval(function(){ var cur=player.getCurrentTime(),dur=player.getDuration(); time.textContent=fmt(cur)+' / '+fmt(dur); if(dur)seek.value=Math.round(cur/dur*1000); },500); },
        onStateChange:function(e){ var playing=e.data===1; playBtn.textContent=playing?'❚❚':'▶'; wrap.classList.toggle('paused',!playing); },
        onError:function(){ stop('This video could not be played.'); }
      }
    });
    c.a=c.b=null; d=null;
  };
  function beat(){
    fetch('/api/player/heartbeat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:c.k}),credentials:'omit'})
      .then(function(r){return r.json();}).then(function(j){ if(!j.ok)stop(j.reason||'Playback stopped.'); })
      .catch(function(){});
  }
  hb=setInterval(beat,30000);
  var s=document.createElement('script'); s.src='https://www.youtube.com/iframe_api'; document.head.appendChild(s);
})();
</script>
</body></html>`;
}
