(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const windowEl = $('window');
  const viewer = document.querySelector('.viewer');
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
  const guestModal = $('guestModal');
  const guestForm = $('guestDetailsForm');
  const guestCloseButton = $('guestCloseButton');
  const guestAutocloseNote = $('guestAutocloseNote');
  const guestInputs = [
    $('guestNameInput'),
    $('guestAddressInput1'),
    $('guestAddressInput2')
  ];
  const guestOutputLines = [
    $('guestNameLine'),
    $('guestAddressLine1'),
    $('guestAddressLine2')
  ];

  const FOLD_MS = 1050;
  const PANEL_IDS = ['face1', 'face2', 'face3', 'face4', 'face5', 'face6'];

  let state = 0;
  let busy = false;
  let loaded = false;
  let showBack = false;
  let guestModalTimer = null;
  let guestModalShown = false;
  let guestModalInteracted = false;
  // Phone-only reading sequence: front, panel 2, panel 3, panel 4, panel 5, back cover.
  let phoneStep = 0;
  let phoneView = { type: 'panel', index: 0 };
  let pointerStart = null;
  let suppressClick = false;

  const stages = [
    { label: 'CLOSED', copy: 'Panel 1', action: 'Open' },
    { label: 'FIRST FOLD', copy: 'Panels 2 | 5', action: 'Unfold' },
    { label: 'FULLY OPEN', copy: 'Panels 2 | 3 | 4', action: 'Close' }
  ];

  // The stepped zoom sequence is for touch-first phone-sized devices only.
  // A narrow desktop browser must continue using the simple desktop fold sequence.
  // Only real mobile phones use the multi-step zoom tour.
  // Do not classify touch-enabled laptops, desktops, or narrow browser windows as phones.
  const isPhone = () => {
    const mobileUA = navigator.userAgentData?.mobile === true ||
      /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|Opera Mini/i.test(navigator.userAgent);
    return mobileUA;
  };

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

  function updateGuestPreview() {
    guestInputs.forEach((input, index) => {
      guestOutputLines[index].textContent = input.value.trim();
    });
  }

  function markGuestInteraction() {
    if (!guestModalShown || guestModal.hidden || guestModalInteracted) return;
    guestModalInteracted = true;
    if (guestModalTimer) window.clearTimeout(guestModalTimer);
    guestModalTimer = null;
    guestModal.classList.add('is-engaged');
    guestAutocloseNote.textContent = 'Take your time · ನಿಮ್ಮ ಸಮಯ ತೆಗೆದುಕೊಳ್ಳಿ';
  }

  function dismissGuestModal() {
    if (guestModalTimer) window.clearTimeout(guestModalTimer);
    guestModalTimer = null;
    updateGuestPreview();
    guestModal.hidden = true;
    guestModal.setAttribute('aria-hidden', 'true');
  }

  function showGuestModal() {
    if (guestModalShown) return;
    guestModalShown = true;
    guestModalInteracted = false;
    guestModal.classList.remove('is-engaged');
    guestAutocloseNote.textContent = 'This window closes in 5 seconds if untouched.';
    guestModal.hidden = false;
    guestModal.setAttribute('aria-hidden', 'false');
    updateGuestPreview();
    guestModalTimer = window.setTimeout(dismissGuestModal, 5000);
  }

  function setMobileView(scale = 1, shift = 0) {
    windowEl.style.setProperty('--mobile-scale', String(scale));
    windowEl.style.setProperty('--mobile-shift', `${shift}px`);
  }

  function phoneShowSpread(panelCount) {
    const { width } = panelSize();
    const scale = scaleToFit(panelCount);
    phoneView = { type: 'spread', count: panelCount };
    setMobileView(scale, -width * scale * (panelCount - 1) / 2);
  }

  function phoneZoomPanel(panelIndex) {
    const { width } = panelSize();
    phoneView = { type: 'panel', index: panelIndex };
    setMobileView(1, -width * panelIndex);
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

  async function foldPanel5OntoPanel2AndReveal6() {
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

    // Change hinge while the flap is flat, then start the actual paper rotation.
    sheet.classList.add('closing-back-prepare');
    void sheet.offsetWidth;
    await new Promise(resolve => requestAnimationFrame(resolve));

    // Panel 5 folds left over panel 2; panel 6 is its visible reverse face.
    sheet.classList.add('closing-back');
    await wait(FOLD_MS);

    // Reveal the stationary panel-6 crop only after the flap has landed.
    sheet.classList.remove('closing-back', 'closing-back-prepare');
    showBack = true;
    if (isPhone()) phoneZoomPanel(0);
    update();
    await wait(220);
  }

  async function closeEverythingAndTurnOver() {
    if (!loaded || busy || state !== 2 || showBack) return;

    busy = true;

    // Desktop reverse fold 1: panel 4 folds back over panel 3 to reveal 2 | 5.
    state = 1;
    update();
    await wait(FOLD_MS);
    await wait(420);

    await foldPanel5OntoPanel2AndReveal6();

    busy = false;
    update();
  }

  async function advancePhone() {
    if (!loaded || busy) return;

    busy = true;
    try {
      if (phoneStep === 0) {
        // Open panel 1 to the 2 | 5 spread, then automatically zoom into panel 2.
        phoneShowSpread(2);
        state = 1;
        update();
        await wait(FOLD_MS);
        phoneZoomPanel(0);
        await wait(FOLD_MS);
        phoneStep = 1;
      } else if (phoneStep === 1) {
        // Pull back to show 2 | 5, then unfold the full 2 | 3 | 4 inside.
        phoneShowSpread(2);
        await wait(FOLD_MS);
        await wait(220);
        phoneShowSpread(3);
        state = 2;
        update();
        await wait(FOLD_MS);
        // Centre the camera on panel 3 once the three-panel spread is open.
        phoneZoomPanel(1);
        await wait(FOLD_MS);
        phoneStep = 2;
      } else if (phoneStep === 2) {
        // Show the complete inside spread, then zoom into panel 4.
        phoneShowSpread(3);
        await wait(FOLD_MS);
        phoneZoomPanel(2);
        await wait(FOLD_MS);
        phoneStep = 3;
      } else if (phoneStep === 3) {
        // Pull back, fold panel 4 over panel 3, reveal panel 5, then zoom into it.
        phoneShowSpread(3);
        await wait(FOLD_MS);
        state = 1;
        update();
        await wait(FOLD_MS);
        phoneZoomPanel(1);
        await wait(FOLD_MS);
        phoneStep = 4;
      } else if (phoneStep === 4) {
        // Pull back to 2 | 5 before folding panel 5 over panel 2 to reveal panel 6.
        phoneShowSpread(2);
        await wait(FOLD_MS);
        await wait(220);
        await foldPanel5OntoPanel2AndReveal6();
        phoneStep = 5;
      } else if (phoneStep === 5 && showBack) {
        await turnBackToFront();
      }
    } finally {
      busy = false;
      update();
    }
  }

  async function retreatPhone() {
    if (!loaded || busy || showBack || phoneStep === 0) return;

    busy = true;
    try {
      if (phoneStep === 1) {
        // Return from panel 2 to the front cover.
        state = 0;
        update();
        phoneZoomPanel(0);
        await wait(FOLD_MS);
        phoneStep = 0;
      } else if (phoneStep === 2) {
        // Return from panel 3 to panel 2 by folding the right flap closed.
        phoneShowSpread(3);
        await wait(FOLD_MS);
        state = 1;
        update();
        await wait(FOLD_MS);
        phoneZoomPanel(0);
        await wait(FOLD_MS);
        phoneStep = 1;
      } else if (phoneStep === 3) {
        // Move from panel 4 back to the centre panel 3.
        phoneZoomPanel(1);
        await wait(FOLD_MS);
        phoneStep = 2;
      } else if (phoneStep === 4) {
        // Reopen panel 4 and return the camera to it.
        phoneShowSpread(3);
        state = 2;
        update();
        await wait(FOLD_MS);
        phoneZoomPanel(2);
        await wait(FOLD_MS);
        phoneStep = 3;
      }
    } finally {
      busy = false;
      update();
    }
  }

  async function turnBackToFront() {
    if (!loaded || busy || !showBack) return;
    busy = true;

    // Put panel 1 on the reverse of the visible panel-6 leaf before it starts moving.
    const returnFace1 = $('returnFace1');
    const panel1Image = $('face1');
    returnFace1.src = panel1Image.currentSrc || panel1Image.src;
    try {
      await returnFace1.decode();
    } catch (error) {
      console.warn('Panel 1 return-face preload failed:', error);
    }

    // Keep panel 6 visible, then turn that same leaf from right to left.
    // Panel 1 is its reverse face, so it appears naturally as the page finishes turning.
    sheet.classList.remove('closing-back', 'closing-back-prepare');
    sheet.classList.add('return-turning');
    if (isPhone()) phoneZoomPanel(0);
    void sheet.offsetWidth;
    await new Promise(resolve => requestAnimationFrame(resolve));
    await wait(FOLD_MS);

    // The 6-to-1 turn is complete. Swap to the regular front-cover artwork
    // in the exact same centred position, with transitions disabled for this frame.
    // There is no second flip and no slide from the side.
    sheet.classList.add('finish-return');
    sheet.classList.remove('return-turning', 'returned-front');
    showBack = false;
    state = 0;
    phoneStep = 0;
    update();

    await new Promise(resolve => requestAnimationFrame(resolve));
    sheet.classList.remove('finish-return');

    busy = false;
    update();
  }

  function advance() {
    if (!loaded || busy) return;

    if (showBack) {
      void turnBackToFront();
      return;
    }

    // First tap after returning continues from the settled panel-1 face.
    sheet.classList.remove('returned-front');

    if (isPhone()) {
      void advancePhone();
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
    } else if (isPhone()) {
      void retreatPhone();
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
    phoneStep = 0;
    phoneZoomPanel(0);
    hideLoader();
    update();
    showGuestModal();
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
      if (firstPaint) showGuestModal();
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
      phoneStep = 0;
      busy = false;
      phoneZoomPanel(0);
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

  // Touch/swipe anywhere in the viewer. Horizontal swipes keep their existing
  // direction-based navigation; a normal tap is handled by the screen-side rule below.
  viewer.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      pointerStart = { x: event.clientX, y: event.clientY };
      try {
        viewer.setPointerCapture(event.pointerId);
      } catch (_) {
        // Pointer capture is optional; normal pointer events still work without it.
      }
    }
  });

  viewer.addEventListener('pointerup', event => {
    if (!pointerStart) return;

    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;

    // A clear horizontal swipe takes priority over tap navigation.
    const horizontalSwipe =
      Math.abs(dx) >= 48 && Math.abs(dx) >= Math.abs(dy) * 1.15;

    if (horizontalSwipe) {
      suppressClick = true;
      window.setTimeout(() => { suppressClick = false; }, 500);

      if (dx < 0) advance();
      else reverse();
      return;
    }

    // Mobile browsers can retarget or omit the synthetic click after pointer
    // capture. Handle a stationary touch/pen tap here so both screen halves work.
    const tapMovement = Math.max(Math.abs(dx), Math.abs(dy));
    if (tapMovement <= 24) {
      suppressClick = true;
      window.setTimeout(() => { suppressClick = false; }, 500);

      if (event.clientX >= window.innerWidth / 2) advance();
      else reverse();
    }
    // Larger non-horizontal movement is a vertical gesture, not navigation.
  });

  viewer.addEventListener('pointercancel', () => {
    pointerStart = null;
  });

  viewer.addEventListener('click', event => {
    if (suppressClick) return;

    // Use the full screen midpoint, not the invitation's changing panel bounds:
    // right half advances, left half reverses on both desktop and phone.
    if (event.clientX >= window.innerWidth / 2) advance();
    else reverse();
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
      phoneStep = 0;
      phoneZoomPanel(0);
      sheet.classList.remove('closing-back', 'closing-back-prepare', 'return-turning', 'returned-front');
      update();
    }
  });

  window.addEventListener('resize', () => {
    if (!loaded || busy || !isPhone()) return;
    if (phoneView.type === 'spread') {
      phoneShowSpread(phoneView.count);
    } else {
      phoneZoomPanel(showBack ? 0 : phoneView.index);
    }
  });

  guestModal.addEventListener('pointerdown', markGuestInteraction);
  guestModal.addEventListener('focusin', markGuestInteraction);
  guestModal.addEventListener('keydown', markGuestInteraction);
  guestInputs.forEach(input => {
    input.addEventListener('input', () => {
      markGuestInteraction();
      updateGuestPreview();
    });
  });
  guestForm.addEventListener('submit', event => {
    event.preventDefault();
    markGuestInteraction();
    updateGuestPreview();
    dismissGuestModal();
  });
  guestCloseButton.addEventListener('click', () => {
    markGuestInteraction();
    dismissGuestModal();
  });

  update();
  void autoLoad();
})();
