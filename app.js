(() => {
  'use strict';
  const windowEl = document.getElementById('window');
  const sheet = document.getElementById('sheet');
  const next = document.getElementById('nextButton');
  const back = document.getElementById('backButton');
  const turnOver = document.getElementById('turnOverButton');
  const label = document.getElementById('stageLabel');
  const copy = document.getElementById('stepCopy');
  const hint = document.getElementById('gestureHint');
  const dots = [...document.querySelectorAll('.progress-dot')];
  const soundToggle = document.getElementById('soundToggle');
  let state = 0, busy = false, showBack = false, soundOn = false, audioContext = null;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stages = [
    { label:'THE INVITATION · CLOSED', copy:'Closed · Front 1 / Back 6', action:'Open invitation →', hint:'↗ Tap to open the invitation' },
    { label:'THE FIRST FOLD · HALF OPEN', copy:'Half open · Panels 2 | 5', action:'Unfold completely →', hint:'↗ Open the centre flap to continue' },
    { label:'THE INVITATION · FULLY OPEN', copy:'Fully open · Panels 2 | 3 | 4', action:'Close invitation ↶', hint:'↶ Fold the invitation closed' }
  ];
  function update(){
    const s=stages[state];
    windowEl.dataset.state=String(state);
    sheet.dataset.state=String(state);
    sheet.classList.toggle('show-back',showBack);
    label.textContent=showBack?'THE INVITATION · BACK COVER':s.label;
    copy.textContent=showBack?'Back cover · Panel 6':s.copy;
    next.textContent=showBack?'Return to front →':s.action;
    back.disabled=busy||state===0&&!showBack;
    next.disabled=busy;
    turnOver.hidden=state!==0;
    turnOver.textContent=showBack?'View front ↻':'Turn over ↻';
    dots.forEach((d,i)=>d.classList.toggle('active',i===state));
    hint.innerHTML='<span>'+ (showBack?'↻':s.hint.slice(0,1)) +'</span>'+(showBack?'Turn back to the front cover':s.hint.slice(1));
    hint.style.opacity=state===2&&!showBack?'.55':'1';
  }
  function chirp(){
    if(!soundOn)return;
    try{
      audioContext ||= new (window.AudioContext||window.webkitAudioContext)();
      const o=audioContext.createOscillator(),g=audioContext.createGain();
      o.type='sine';o.frequency.setValueAtTime(520,audioContext.currentTime);
      o.frequency.exponentialRampToValueAtTime(250,audioContext.currentTime+.13);
      g.gain.setValueAtTime(.0001,audioContext.currentTime);
      g.gain.exponentialRampToValueAtTime(.035,audioContext.currentTime+.015);
      g.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+.17);
      o.connect(g);g.connect(audioContext.destination);o.start();o.stop(audioContext.currentTime+.18);
    }catch(_){/* optional */}
  }
  function setStage(target){
    if(busy||target<0||target>2||target===state)return;
    showBack=false;busy=true;chirp();state=target;update();
    setTimeout(()=>{busy=false;update();},reduced()?40:1120);
  }
  next.addEventListener('click',()=>{
    if(showBack){showBack=false;update();return;}
    setStage(state===2?0:state+1);
  });
  back.addEventListener('click',()=>{
    if(showBack){showBack=false;update();return;}
    setStage(state-1);
  });
  turnOver.addEventListener('click',()=>{
    if(state!==0)return;
    showBack=!showBack;chirp();update();
  });
  soundToggle.addEventListener('click',()=>{
    soundOn=!soundOn;soundToggle.setAttribute('aria-pressed',String(soundOn));
    soundToggle.querySelector('span:last-child').textContent=soundOn?'Sound on':'Sound off';chirp();
  });
  windowEl.addEventListener('click',()=>{
    if(showBack){showBack=false;update();return;}
    if(state<2)setStage(state+1);else setStage(0);
  });
  document.addEventListener('keydown',e=>{
    if(['BUTTON','INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return;
    if(e.key==='ArrowRight'||e.key==='Enter'||e.key===' '){
      e.preventDefault();
      if(showBack){showBack=false;update();}else setStage(state===2?0:state+1);
    }
    if(e.key==='ArrowLeft'){e.preventDefault();setStage(state-1);}
    if(e.key.toLowerCase()==='r'){showBack=false;setStage(0);}
  });
  update();
})();
