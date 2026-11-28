(() => {
  'use strict';
  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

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
  const soundToggle = $('soundToggle');
  const picker = $('pdfPicker');
  const loader = $('loaderPanel');
  const loaderTitle = $('loaderTitle');
  const loaderMessage = $('loaderMessage');
  const loaderProgress = $('loaderProgress');

  const FOLD_MS = 1050;
  const FOCUS_MS = 620;
  let state = 0;
  let busy = false;
  let loaded = false;
  let showBack = false;
  let soundOn = false;
  let audioContext = null;
  let pointerStart = null;
  let suppressClick = false;

  const stages = [
    {
      label: 'THE INVITATION · CLOSED',
      copy: 'Closed · Front cover 1 / Back cover 6',
      action: 'Open invitation →',
      hint: '↗ Tap or swipe to open'
    },
    {
      label: 'THE FIRST FOLD · HALF OPEN',
      copy: 'Half open · Panels 2 | 5',
      action: 'Unfold completely →',
      hint: '↗ Open the centre flap'
    },
    {
      label: 'THE INVITATION · FULLY OPEN',
      copy: 'Fully open · Panels 2 | 3 | 4',
      action: 'Fold & turn over ↻',
      hint: '↶ Swipe right to fold back'
    }
  ];

  const isPhone = () => window.matchMedia('(max-width: 760px), (max-height: 560px) and (pointer: coarse)').matches;
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
      width: face.offsetWidth || 280,
      height: face.offsetHeight || 594
    };
  }

  function scaleToFit(spreadState) {
    const panel = panelSize();
    const panelCount = spreadState + 1;
    const availableWidth = Math.max(220, window.innerWidth - 24);
    const availableHeight = Math.max(300, window.innerHeight - 32);
    return Math.min(
      1,
      availableWidth / (panel.width * panelCount),
      availableHeight / panel.height
    );
  }

  function update() {
    const current = stages[state];
    windowEl.dataset.state = String(state);
    sheet.dataset.state = String(state);
    sheet.classList.toggle('show-back', showBack);
    windowEl.classList.toggle('show-back', showBack);

    stageLabel.textContent = showBack ? 'THE INVITATION · BACK COVER' : current.label;
    stepCopy.textContent = showBack ? 'Back cover · Panel 6' : current.copy;

    nextButton.textContent = showBack ? 'Return to front →' : current.action;
    backButton.disabled = !loaded || busy || (state === 0 && !showBack);
    nextButton.disabled = !loaded || busy;
    turnOverButton.disabled = !loaded || busy;
    turnOverButton.hidden = state !== 0;
    turnOverButton.textContent = showBack ? 'View front ↻' : 'Turn over ↻';

    dots.forEach((dot, index) => dot.classList.toggle('active', index === state));
    gestureHint.innerHTML =
      `<span>${showBack ? '↻' : current.hint.slice(0, 1)}</span>` +
      (showBack ? 'Turn back to the front cover' : current.hint.slice(1));
    gestureHint.style.opacity = state === 2 && !showBack ? '.55' : '1';
  }

  function playFoldSound() {
    if (!soundOn) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(520, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(250, audioContext.currentTime + 0.13);
      gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.035, audioContext.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.17);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.18);
    } catch (_) {
      // Audio is an optional enhancement.
    }
  }

  function setDesktopStage(target) {
    if (target < 0 || target > 2 || target === state) return;
    busy = true;
    showBack = false;
    state = target;
    setMobileView(1, 0);
    playFoldSound();
    update();
    window.setTimeout(() => {
      busy = false;
      update();
    }, reducedMotion() ? 40 : FOLD_MS);
  }

  function setPhoneStage(target) {
    if (target < 0 || target > 2 || target === state) return;

    const from = state;
    const widestSpread = Math.max(from, target);
    const panel = panelSize();
    const panelCount = widestSpread + 1;
    const zoomOut = scaleToFit(widestSpread);
    const zoomShift = (panel.width - panel.width * panelCount * zoomOut) / 2;

    busy = true;
    showBack = false;
    playFoldSound();

    // Pull back far enough to see the whole fold while the paper moves.
    setMobileView(zoomOut, zoomShift);
    state = target;
    update();

    window.setTimeout(() => {
      // Focus the next leaf after the fold:
      // stage 1 -> centre outside panel; stage 2 -> centre inside panel.
      const focusShift = target === 0 ? 0 : -panel.width;
      setMobileView(1, focusShift);

      window.setTimeout(() => {
        busy = false;
        update();
      }, reducedMotion() ? 40 : FOCUS_MS);
    }, reducedMotion() ? 40 : FOLD_MS);
  }

  function setStage(target) {
    if (!loaded || busy || target < 0 || target > 2 || target === state) return;
    if (isPhone()) setPhoneStage(target);
    else setDesktopStage(target);
  }


  function closeEverythingAndTurnOver() {
    if (!loaded || busy || state !== 2) return;

    const phone = isPhone();
    const duration = reducedMotion() ? 40 : FOLD_MS;
    const panel = panelSize();

    busy = true;
    playFoldSound();

    // Pull back to show the complete inside spread before folding the centre flap.
    if (phone) {
      const scale = scaleToFit(2);
      const shift = (panel.width - panel.width * 3 * scale) / 2;
      setMobileView(scale, shift);
    }

    // First fold: 2 | 3 | 4 -> 2 | 5.
    state = 1;
    showBack = false;
    update();

    window.setTimeout(() => {
      // Focus the remaining cover fold, then close 2 | 5 -> 1.
      if (phone) setMobileView(1, 0);
      state = 0;
      update();

      window.setTimeout(() => {
        // The closed sheet now turns over automatically to the real back cover (6).
        if (phone) setMobileView(1, 0);
        showBack = true;
        playFoldSound();
        update();

        window.setTimeout(() => {
          busy = false;
          update();
        }, duration);
      }, duration);
    }, duration);
  }

  function advance() {
    if (showBack) {
      showBack = false;
      update();
      return;
    }
    if (state === 2) {
      closeEverythingAndTurnOver();
      return;
    }
    setStage(state + 1);
  }

  function reverse() {
    if (showBack) {
      showBack = false;
      update();
      return;
    }
    setStage(state - 1);
  }

  async function renderPanelSet(pdf) {
    if (pdf.numPages !== 2) {
      throw new Error(`Expected the two-page invitation PDF, received ${pdf.numPages} page(s).`);
    }

    // Keep each PDF side as ONE continuous image. The panel faces display
    // offsets of that exact image, so the artwork at both fold joints lines up.
    // Outside PDF, left to right: panel 5 | panel 6 | panel 1.
    // Inside PDF, left to right: panel 2 | panel 3 | panel 4.
    const sides = [
      { pageNumber: 1, ids: ['face5', 'face6', 'face1'] },
      { pageNumber: 2, ids: ['face2', 'face3', 'face4'] }
    ];

    for (let sideIndex = 0; sideIndex < sides.length; sideIndex++) {
      const side = sides[sideIndex];
      const page = await pdf.getPage(side.pageNumber);
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { alpha: false });

      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      await page.render({
        canvasContext: context,
        viewport,
        background: '#ffffff'
      }).promise;

      const fullSideImage = canvas.toDataURL('image/webp', 0.94);
      for (let panelIndex = 0; panelIndex < side.ids.length; panelIndex++) {
        const image = $(side.ids[panelIndex]);
        image.style.width = '300%';
        image.style.height = '100%';
        image.style.left = `-${panelIndex * 100}%`;
        image.src = fullSideImage;
        await image.decode();
      }

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
      setLoader(
        'Preparing your invitation',
        `Rendering PDF side ${sideIndex + 1} of 2…`,
        sideIndex === 0 ? 48 : 92
      );
    }
  }

  async function loadPdf(source) {
    if (!window.pdfjsLib) {
      setLoader('PDF renderer unavailable', 'The PDF rendering library did not load. Check your connection and refresh.');
      return;
    }

    try {
      setLoader('Preparing your invitation', 'Opening the two-page A4 landscape invitation PDF…', 8);

      const loadingTask = source instanceof File
        ? pdfjsLib.getDocument({ data: new Uint8Array(await source.arrayBuffer()) })
        : pdfjsLib.getDocument({ url: source });

      const pdf = await loadingTask.promise;
      await renderPanelSet(pdf);

      loaded = true;
      state = 0;
      showBack = false;
      busy = false;
      setMobileView(1, 0);
      hideLoader();
      update();
    } catch (error) {
      console.error('Invitation PDF could not be rendered:', error);
      setLoader(
        'Invitation PDF could not be opened',
        `${error.message || 'The PDF could not be read.'} Choose the two-page invitation PDF to retry.`
      );
    }
  }

  async function autoLoad() {
    if (!window.pdfjsLib) {
      setLoader('PDF renderer unavailable', 'The PDF rendering library did not load. Check your connection and refresh.');
      return;
    }

    try {
      setLoader('Preparing your invitation', 'Loading the invitation PDF…', 4);
      const response = await fetch('Invitation.pdf', { cache: 'force-cache' });
      if (!response.ok) throw new Error('Invitation.pdf was not found in the site root.');
      const bytes = new Uint8Array(await response.arrayBuffer());
      const loadingTask = pdfjsLib.getDocument({ data: bytes });
      const pdf = await loadingTask.promise;
      await renderPanelSet(pdf);

      loaded = true;
      state = 0;
      showBack = false;
      setMobileView(1, 0);
      hideLoader();
      update();
    } catch (error) {
      console.warn('Automatic PDF loading failed:', error);
      setLoader(
        'Your invitation is ready',
        'Choose the supplied two-page A4 invitation PDF. It will be rendered directly and folded in the browser.',
        0
      );
    }
  }

  picker.addEventListener('change', () => {
    const file = picker.files && picker.files[0];
    if (file) loadPdf(file);
  });

  nextButton.addEventListener('click', advance);
  backButton.addEventListener('click', reverse);
  turnOverButton.addEventListener('click', () => {
    if (!loaded || busy || state !== 0) return;
    showBack = !showBack;
    playFoldSound();
    update();
  });

  soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    soundToggle.setAttribute('aria-pressed', String(soundOn));
    soundToggle.querySelector('span:last-child').textContent = soundOn ? 'Sound on' : 'Sound off';
    playFoldSound();
  });

  // On phones the invitation itself is the entire interface: tap to open,
  // swipe left to unfold, swipe right to fold back / inspect the reverse cover.
  windowEl.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') pointerStart = { x: event.clientX, y: event.clientY };
  });

  windowEl.addEventListener('pointerup', event => {
    if (!isPhone() || event.pointerType !== 'touch' || !pointerStart) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;

    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
    suppressClick = true;
    window.setTimeout(() => { suppressClick = false; }, 350);

    if (dx < 0) advance();
    else if (state === 0 && !showBack) {
      showBack = true;
      update();
    } else reverse();
  });

  windowEl.addEventListener('click', () => {
    if (!loaded || busy || suppressClick) return;
    if (showBack) {
      showBack = false;
      update();
      return;
    }
    if (isPhone()) {
      // A tap advances through the folds; swipe right performs the reverse fold.
      if (state < 2) setStage(state + 1);
      else setStage(1);
    } else if (state < 2) {
      setStage(state + 1);
    }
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
      showBack = false;
      if (state === 0) update();
      else setStage(0);
    }
  });

  // Keep the phone focus centred correctly if the user rotates the device.
  window.addEventListener('resize', () => {
    if (!loaded || busy || !isPhone()) return;
    const panel = panelSize();
    setMobileView(1, state === 1 ? -panel.width / 2 : 0);
  });

  update();
  autoLoad();
})();
