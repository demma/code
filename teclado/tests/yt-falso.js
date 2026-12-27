// Player do YouTube simulado: toca em tempo real, mas só informa o tempo a cada 250 ms, com atraso variável.
window.YT={Player:function(el,o){
  var me=this,pos=0,at=0,st=-1,rate=1,shown=0; window.__yt=me; me.calls=[];
  function real(){return st===1?pos+(performance.now()-at)/1000*rate:pos;}
  me.real=real; function set(s){pos=real(); at=performance.now(); st=s; setTimeout(function(){o.events.onStateChange({data:s});},20);}
  setInterval(function(){var v=real(); setTimeout(function(){shown=v;},Math.random()*15);},250);
  me.getCurrentTime=function(){return shown;}; me.getDuration=function(){return st<0?0:(window.__dur||264.65);};
  me.playVideo=function(){me.calls.push('play'); set(3); setTimeout(function(){set(1);},250);}; me.pauseVideo=function(){me.calls.push('pause'); set(2);};
  me.seekTo=function(t){me.calls.push('seek '+t.toFixed(2)); pos=t; at=performance.now(); if(st===1){set(3); pos=t; setTimeout(function(){pos=t; set(1);},180);}};
  me.setPlaybackRate=function(r){pos=real(); at=performance.now(); rate=r; setTimeout(function(){o.events.onPlaybackRateChange({data:r});},20);}; me.destroy=function(){};
  var d=document.getElementById(el); d.style.cssText='background:#333;height:100%;width:100%;color:#999;display:grid;place-items:center'; d.textContent='(vídeo simulado)';
  setTimeout(function(){if(window.__err) o.events.onError({data:window.__err}); else o.events.onReady({});},60);
}}; window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady();
