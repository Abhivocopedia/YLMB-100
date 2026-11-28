(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const windowEl = $('window');
  const sheet = $('sheet');
  const nextButton = $('nextButton');
  const backButton = $('backButton');
  const turnOverButton = $('turnOverButton');
  const stageLabel = $('stageLabel');
  const stepCopy = $('stepCopy');
  const gestureHint = $('gestureHint');
  const dots = [...document.querySelectorAll('.progress-dot')];
  const picker = $('pdfPicker');
  const loader = $('loaderPanel');
  const loaderTitle = $('loaderTitle');
  const loaderMessage = $('loaderMessage');
  const loaderProgress = $('loaderProgress');

  const FOLD_MS = 1050;
  const PANEL_IDS = ['face1', 'face2', 'face3', 'face4', 'face5', 'face6'];

  let state = 0;
  let busy = false;
  let loaded = false;
  let showBack = false;
  let pointerStart = null;
  let suppressClick = false;

  const stages = [
    { label: 'CLOSED', copy: 'Panel 1', action: 'Open' },
    { label: 'FIRST FOLD', copy: 'Panels 2 | 5', action: 'Unfold' },
    { label: 'FULLY OPEN', copy: 'Panels 2 | 3 | 4', action: 'Close' }
  ];

  const isPhone = () =>
    window.matchMedia('(max-width: 760px), (max-height: 560px) and (pointer: coarse)').matches;

  const reducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setLoader(title, message, progress = 0) {
    loaderTitle.textContent = title;
    loaderMessage.textContent = message;
    loaderProgress.style.width = `${Math.max(0, Math.min(100, progress))}%`;
    loader.classList.remove('is-hidden');
  }

  function hideLoader() {
    loader.classList.add('is-hidden');
  }

  function setMobileView(scale = 1, shift = 0) {
    windowEl.style.setProperty('--mobile-scale', String(scale));
    windowEl.style.setProperty('--mobile-shift', `${shift}px`);
  }

  function panelSize() {
    const face = windowEl.querySelector('.leaf-face');
    return {
      width: face?.offsetWidth || 300,
      height: face?.offsetHeight || 636
    };
  }

  function scaleToFit(panelCount) {
    const { width, height } = panelSize();
    const availableWidth = Math.max(220, window.innerWidth - 28);
    const availableHeight = Math.max(260, window.innerHeight - 28);
    return Math.min(1, availableWidth / (width * panelCount), availableHeight / height);
  }

  function update() {
    const current = stages[state];

    windowEl.dataset.state = String(state);
    sheet.dataset.state = String(state);
    sheet.classList.toggle('show-back', showBack);
    windowEl.classList.toggle('show-back', showBack);

    stageLabel.textContent = showBack ? 'BACK COVER' : current.label;
    stepCopy.textContent = showBack ? 'Panel 6' : current.copy;
    nextButton.textContent = showBack ? 'Front' : current.action;
    backButton.disabled = !loaded || busy || (state === 0 && !showBack);
    nextButton.disabled = !loaded || busy;
    turnOverButton.disabled = !loaded || busy;
    turnOverButton.hidden = true;

    dots.forEach((dot, index) => dot.classList.toggle('active', index === state));
    gestureHint.textContent = showBack ? 'Tap to return' : '';
  }

  function wait(ms) {
    return new Promise(resolve => window.setTimeout(resolve, reducedMotion() ? 40 : ms));
  }

  function setDesktopStage(target) {
    if (!loaded || busy || target < 0 || target > 2 || target === state) return;

    busy = true;
    showBack = false;
    setMobileView(1, 0);
    state = target;
    update();

    wait(FOLD_MS).then(() => {
      busy = false;
      update();
    });
  }

  async function setPhoneStage(target) {
    if (!loaded || busy || target < 0 || target > 2 || target === state) return;

    const panel = panelSize();
    // Fit the complete visible spread: two panels in stage 1, three in stage 2.
    const panelCount = target + 1;
    const scale = scaleToFit(panelCount);
    const shift = -panel.width * scale * (panelCount - 1) / 2;

    busy = true;
    showBack = false;
    setMobileView(scale, shift);
    state = target;
    update();

    // Keep this fitted spread in place. Do not jump back to a single panel
    // after the turn; that was hiding panel 4 and making the invitation drift.
    await wait(FOLD_MS);

    busy = false;
    update();
  }

  function setStage(target) {
    if (isPhone()) void setPhoneStage(target);
    else setDesktopStage(target);
  }

  async function closeEverythingAndTurnOver() {
    if (!loaded || busy || state !== 2 || showBack) return;

    const phone = isPhone();
    const panel = panelSize();
    busy = true;

    // Reverse fold 1: panel 4 folds back over panel 3.
    // Keep the two-panel spread framed so panel 5 is clearly visible beside panel 2.
    if (phone) {
      const scale = scaleToFit(2);
      setMobileView(scale, -panel.width * scale / 2);
    }
    state = 1;
    update();
    await wait(FOLD_MS);

    // Hold the 2 | 5 spread briefly. The next fold must visibly start from panel 5.
    await wait(420);

    // Prepare the same flap on its left hinge without changing its position.
    // Force that neutral pose to paint before starting the actual rotation.
    sheet.classList.add('closing-back-prepare');
    void sheet.offsetWidth;
    await new Promise(resolve => requestAnimationFrame(resolve));

    // Load panel 6 onto the reverse face used only for this final closing fold.
    // The ordinary reverse of panel 5 is panel 4, but panel 6 is the required
    // visible outside cover during this final movement.
    const closingFace6 = $('closingFace6');
    const panel6Image = $('face6');
    closingFace6.src = panel6Image.currentSrc || panel6Image.src;
    try {
      await closingFace6.decode();
    } catch (error) {
      console.warn('Panel 6 closing-face preload failed:', error);
    }

    // Reverse fold 2: panel 5 visibly swings left over panel 2.
    // Panel 6 rides on the moving reverse face; panel 4 is hidden for this fold.
    // Keep the two-panel camera framing until the paper fold is complete.
    sheet.classList.add('closing-back');
    await wait(FOLD_MS);

    // Only after panel 5 has landed over panel 2, reveal outside centre panel 6.
    sheet.classList.remove('closing-back', 'closing-back-prepare');
    showBack = true;
    if (phone) setMobileView(1, 0);
    update();
    await wait(220);

    busy = false;
    update();
  }

  async function turnBackToFront() {
    if (!loaded || busy || !showBack) return;
    busy = true;

    // Reopen directly to the front cover (panel 1).
    sheet.classList.remove('closing-back');
    showBack = false;
    state = 0;
    if (isPhone()) setMobileView(1, 0);
    update();

    await wait(FOLD_MS);
    busy = false;
    update();
  }

  function advance() {
    if (!loaded || busy) return;

    if (showBack) {
      void turnBackToFront();
      return;
    }

    if (state === 2) {
      void closeEverythingAndTurnOver();
      return;
    }

    setStage(state + 1);
  }

  function reverse() {
    if (!loaded || busy) return;

    if (showBack) {
      void turnBackToFront();
    } else {
      setStage(state - 1);
    }
  }

  async function renderPanelSet(pdf) {
    if (pdf.numPages !== 2) {
      throw new Error(`Expected a two-page A4 landscape PDF; received ${pdf.numPages} page(s).`);
    }

    // Page 1 outside: 5 | 6 | 1. Page 2 inside: 2 | 3 | 4.
    const sides = [
      { pageNumber: 1, ids: ['face5', 'face6', 'face1'] },
      { pageNumber: 2, ids: ['face2', 'face3', 'face4'] }
    ];
    const stagedImages = [];

    for (let sideIndex = 0; sideIndex < sides.length; sideIndex++) {
      const side = sides[sideIndex];
      const page = await pdf.getPage(side.pageNumber);
      const viewport = page.getViewport({ scale: 2.2 });
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { alpha: false });

      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      await page.render({
        canvasContext: context,
        viewport,
        background: '#ffffff'
      }).promise;

      for (let panelIndex = 0; panelIndex < 3; panelIndex++) {
        const x0 = Math.round(canvas.width * panelIndex / 3);
        const x1 = Math.round(canvas.width * (panelIndex + 1) / 3);
        const crop = document.createElement('canvas');
        const cropContext = crop.getContext('2d', { alpha: false });

        crop.width = x1 - x0;
        crop.height = canvas.height;
        cropContext.drawImage(canvas, x0, 0, x1 - x0, canvas.height, 0, 0, x1 - x0, canvas.height);

        const source = crop.toDataURL('image/webp', 0.94);
        const preload = new Image();
        preload.src = source;
        await preload.decode();

        stagedImages.push({ id: side.ids[panelIndex], source });
        crop.width = 0;
        crop.height = 0;
      }

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
    }

    // Swap artwork together in one paint. No half-updated panels while turning.
    await new Promise(resolve => requestAnimationFrame(resolve));
    for (const item of stagedImages) {
      const image = $(item.id);
      image.src = item.source;
    }
    await Promise.all(stagedImages.map(item => $(item.id).decode()));
  }

  async function useBundledPanels() {
    // Bundled crops provide an immediate, reliable first paint while PDF.js loads.
    // Start all six image loads together so there is no panel-by-panel reveal.
    const bundled = {
      face1: 'assets/panel-6.webp',
      face2: 'assets/panel-2.webp',
      face3: 'assets/panel-3.webp',
      face4: 'assets/panel-4.webp',
      face5: 'assets/panel-1.webp',
      face6: 'assets/panel-5.webp'
    };

    const entries = Object.entries(bundled);
    for (const [id, src] of entries) {
      const image = $(id);
      image.style.left = '0';
      image.style.width = '100%';
      image.style.height = '100%';
      image.src = src;
    }
    await Promise.all(entries.map(([id]) => $(id).decode()));

    loaded = true;
    state = 0;
    showBack = false;
    setMobileView(1, 0);
    hideLoader();
    update();
  }

  async function autoLoad() {
    // Show the bundled artwork immediately so a CDN/PDF fetch failure can never
    // leave a blank PC or phone screen. The uploaded PDF then replaces these crops.
    try {
      await useBundledPanels();
    } catch (assetError) {
      console.warn('Bundled invitation artwork failed to load:', assetError);
    }

    if (!window.pdfjsLib) {
      if (!loaded) setLoader('Invitation unavailable', 'The invitation artwork could not be loaded.');
      return;
    }

    try {
      if (!loaded) setLoader('Preparing invitation', 'Opening the original invitation PDF…', 8);
      const response = await fetch('Invitation.pdf', { cache: 'no-store' });
      if (!response.ok) throw new Error('Invitation.pdf could not be fetched.');
      const data = new Uint8Array(await response.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data }).promise;
      await renderPanelSet(pdf);

      // Keep the current fold and camera position if the visitor has already
      // started interacting while the original PDF was being rendered.
      const firstPaint = !loaded;
      loaded = true;
      if (firstPaint) {
        state = 0;
        showBack = false;
        setMobileView(1, 0);
      }
      hideLoader();
      update();
    } catch (error) {
      console.warn('PDF render failed; retaining the bundled PDF-derived panels:', error);
      if (loaded) hideLoader();
      else setLoader('Invitation unavailable', 'The original invitation could not be opened.');
    }
  }

  picker.addEventListener('change', async () => {
    const file = picker.files?.[0];
    if (!file || !window.pdfjsLib) return;

    busy = true;
    setLoader('Preparing invitation', 'Opening the selected PDF…', 8);
    try {
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      await renderPanelSet(pdf);
      loaded = true;
      state = 0;
      showBack = false;
      busy = false;
      setMobileView(1, 0);
      hideLoader();
      update();
    } catch (error) {
      busy = false;
      if (loaded) hideLoader();
      else setLoader('Invitation unavailable', error.message || 'The PDF could not be opened.');
    }
  });

  nextButton.addEventListener('click', advance);
  backButton.addEventListener('click', reverse);

  windowEl.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      pointerStart = { x: event.clientX, y: event.clientY };
    }
  });

  windowEl.addEventListener('pointerup', event => {
    if (!pointerStart) return;

    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;

    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.15) return;

    suppressClick = true;
    window.setTimeout(() => { suppressClick = false; }, 350);

    if (dx < 0) advance();
    else reverse();
  });

  windowEl.addEventListener('click', () => {
    if (!suppressClick) advance();
  });

  document.addEventListener('keydown', event => {
    if (['BUTTON', 'INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

    if (event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      advance();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      reverse();
    } else if (event.key.toLowerCase() === 'r') {
      if (busy) return;
      showBack = false;
      state = 0;
      setMobileView(1, 0);
      update();
    }
  });

  window.addEventListener('resize', () => {
    if (!loaded || busy || !isPhone()) return;
    const panel = panelSize();
    setMobileView(1, showBack || state === 0 ? 0 : -panel.width);
  });

  update();
  void autoLoad();
})();
