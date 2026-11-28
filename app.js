(() => {
  'use strict';
  if (window.pdfjsLib) window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const $ = id => document.getElementById(id);
  const windowEl = $('window'), sheet = $('sheet');
  const next = $('nextButton'), back = $('backButton'), turnOver = $('turnOverButton');
  const label = $('stageLabel'), copy = $('stepCopy'), hint = $('gestureHint');
  const dots = [...document.querySelectorAll('.progress-dot')];
  const soundToggle = $('soundToggle'), picker = $('pdfPicker');
  const loader = $('loaderPanel'), loaderTitle = $('loaderTitle'), loaderMessage = $('loaderMessage'), loaderProgress = $('loaderProgress');
  let state = 0, busy = false, showBack = false, soundOn = false, audioContext = null, loaded = false;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stages = [
    {label:'THE INVITATION · CLOSED',copy:'Closed · Front 1 / Back 6',action:'Open invitation →',hint:'↗ Tap to open the invitation'},
    {label:'THE FIRST FOLD · HALF OPEN',copy:'Half open · Panels 2 | 5',action:'Unfold completely →',hint:'↗ Open the centre flap to continue'},
    {label:'THE INVITATION · FULLY OPEN',copy:'Fully open · Panels 2 | 3 | 4',action:'Fold closed ↶',hint:'↶ Fold the invitation closed'}
  ];
  function setLoader(title,message,progress=0){loaderTitle.textContent=title;loaderMessage.textContent=message;loaderProgress.style.width=`${Math.max(0,Math.min(100,progress))}%`;loader.classList.remove('is-hidden');}
  function hideLoader(){loader.classList.add('is-hidden');}
  function update(){
    const s=stages[state];windowEl.dataset.state=String(state);sheet.dataset.state=String(state);sheet.classList.toggle('show-back',showBack);windowEl.classList.toggle('show-back',showBack);
    label.textContent=showBack?'THE INVITATION · BACK COVER':s.label;copy.textContent=showBack?'Back cover · Panel 6':s.copy;
    next.textContent=showBack?'Return to front →':s.action;back.disabled=!loaded||busy||(state===0&&!showBack);next.disabled=!loaded||busy;turnOver.disabled=!loaded||busy;turnOver.hidden=state!==0;
    turnOver.textContent=showBack?'View front ↻':'Turn over ↻';dots.forEach((dot,i)=>dot.classList.toggle('active',i===state));
    hint.innerHTML=`<span>${showBack?'↻':s.hint.slice(0,1)}</span>${showBack?'Turn back to the front cover':s.hint.slice(1)}`;hint.style.opacity=state===2&&!showBack?'.55':'1';
  }
  function chirp(){if(!soundOn)return;try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='sine';o.frequency.setValueAtTime(520,audioContext.currentTime);o.frequency.exponentialRampToValueAtTime(250,audioContext.currentTime+.13);g.gain.setValueAtTime(.0001,audioContext.currentTime);g.gain.exponentialRampToValueAtTime(.035,audioContext.currentTime+.015);g.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+.17);o.connect(g);g.connect(audioContext.destination);o.start();o.stop(audioContext.currentTime+.18);}catch(_){/* optional */}}
  function setStage(target){if(!loaded||busy||target<0||target>2||target===state)return;showBack=false;busy=true;chirp();state=target;update();setTimeout(()=>{busy=false;update();},reduced()?40:1120);}
  function advance(){if(showBack){showBack=false;update();return;}if(state===2){setStage(1);setTimeout(()=>setStage(0),reduced()?70:1150);}else setStage(state+1);}

  async function renderPanelSet(pdf){
    if(pdf.numPages!==2)throw new Error(`This invitation needs a two-page PDF. The selected file has ${pdf.numPages} page(s).`);
    const panelMap=[{page:1,ids:['face1','face5','face6']},{page:2,ids:['face2','face3','face4']}];
    for(let pageIndex=0;pageIndex<panelMap.length;pageIndex++){
      const page=await pdf.getPage(panelMap[pageIndex].page);
      const viewport=page.getViewport({scale:2.15});
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
      canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      await page.render({canvasContext:ctx,viewport,background:'#fff'}).promise;
      const third=canvas.width/3;
      for(let panel=0;panel<3;panel++){
        const x0=Math.round(panel*third),x1=Math.round((panel+1)*third),width=x1-x0;
        const crop=document.createElement('canvas'),cropCtx=crop.getContext('2d');
        crop.width=width;crop.height=canvas.height;
        cropCtx.drawImage(canvas,x0,0,width,canvas.height,0,0,width,canvas.height);
        $(panelMap[pageIndex].ids[panel]).src=crop.toDataURL('image/webp',.88);
      }
      page.cleanup();canvas.width=0;canvas.height=0;
      setLoader('Preparing your invitation',`Separating side ${pageIndex+1} into three equal panels…`,pageIndex===0?48:94);
    }
  }
  async function loadPdf(source){
    if(!window.pdfjsLib){setLoader('PDF engine unavailable','PDF.js could not load. Check your internet connection and refresh this page.');return;}
    try{
      setLoader('Preparing your invitation','Reading the two-page A4 landscape PDF…',8);
      const task=source instanceof File?pdfjsLib.getDocument({data:await source.arrayBuffer()}):pdfjsLib.getDocument({url:source});
      const pdf=await task.promise;await renderPanelSet(pdf);
      loaded=true;hideLoader();state=0;showBack=false;update();
    }catch(error){
      console.error('Could not load invitation PDF:',error);
      setLoader('Invitation PDF not loaded',`${error.message||'The file could not be opened.'} Select the supplied Invitation.pdf to continue.`);
    }
  }
  picker.addEventListener('change',()=>{const file=picker.files&&picker.files[0];if(file)loadPdf(file);});
  async function autoLoad(){
    const panelImages=['face1','face2','face3','face4','face5','face6'].map(id=>$(id));
    try{
      await Promise.all(panelImages.map(img=>img.decode()));
      loaded=true;hideLoader();state=0;showBack=false;update();return;
    }catch(_){ /* No bundled panel images: try the original PDF next. */ }
    if(!window.pdfjsLib){setLoader('PDF engine unavailable','Could not load PDF.js from the CDN. Check your internet connection and refresh.');return;}
    try{
      const response=await fetch('Invitation.pdf',{cache:'no-store'});
      if(!response.ok)throw new Error('Invitation.pdf not found beside index.html.');
      const data=await response.arrayBuffer();await loadPdf(new File([data],'Invitation.pdf',{type:'application/pdf'}));
    }catch(_){
      setLoader('Your invitation is ready to load','Select the supplied two-page Invitation.pdf. It will be cropped into six equal 99 × 210 mm panels automatically.',0);
    }
  }

  next.addEventListener('click',advance);
  back.addEventListener('click',()=>{if(showBack){showBack=false;update();return;}setStage(state-1);});
  turnOver.addEventListener('click',()=>{if(state!==0||!loaded)return;showBack=!showBack;chirp();update();});
  soundToggle.addEventListener('click',()=>{soundOn=!soundOn;soundToggle.setAttribute('aria-pressed',String(soundOn));soundToggle.querySelector('span:last-child').textContent=soundOn?'Sound on':'Sound off';chirp();});
  windowEl.addEventListener('click',()=>{if(!loaded||busy)return;if(showBack){showBack=false;update();return;}if(state<2)setStage(state+1);});
  document.addEventListener('keydown',e=>{
    if(['BUTTON','INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return;
    if(e.key==='ArrowRight'||e.key==='Enter'||e.key===' '){e.preventDefault();advance();}
    if(e.key==='ArrowLeft'){e.preventDefault();setStage(state-1);}
    if(e.key.toLowerCase()==='r'){showBack=false;if(state===0)update();else setStage(0);}
  });
  update();autoLoad();
})();
