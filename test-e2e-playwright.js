async (page) => {
  const results = {
    startedAt: new Date().toISOString(),
    steps: [],
    passed: 0,
    failed: 0,
  };

  function logStep(name, success, details = '') {
    results.steps.push({ name, success, details, time: new Date().toISOString() });
    if (success) {
      results.passed++;
      console.log(`[PASS] ${name}${details ? ' — ' + details : ''}`);
    } else {
      results.failed++;
      console.error(`[FAIL] ${name}${details ? ' — ' + details : ''}`);
    }
  }

  try {
    // 1. Desktop Viewport & Login Screen
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);

    const title = await page.title();
    logStep('1. Login Screen & Brand Identity', title.includes('Safir Transport'), title);
    await page.screenshot({ path: 'screenshots-e2e/01-login-light.png' });

    // 2. Dark Mode & Light Mode
    const themeBtn = page.locator('button[aria-label*="thème"], button[aria-label*="theme"]').first();
    await themeBtn.click();
    await page.waitForTimeout(350);
    const isDark = await page.evaluate(
      () => document.documentElement.getAttribute('data-theme') === 'dark',
    );
    logStep('2. Dark Mode Theme Switch', isDark, 'data-theme="dark" active');
    await page.screenshot({ path: 'screenshots-e2e/02-login-dark.png' });

    await themeBtn.click();
    await page.waitForTimeout(300);

    // 3. Language Toggle FR -> EN -> FR
    const langBtn = page.locator('button[aria-label*="langue"], button[aria-label*="language"]').first();
    await langBtn.click();
    await page.waitForTimeout(300);
    const enBody = await page.textContent('body');
    logStep('3. Localization Toggle (EN)', enBody.includes('From origin sea port'), 'EN active');
    await langBtn.click();
    await page.waitForTimeout(300);

    // 4. PERSONA 1: DSI_ADMIN (Mohamed DICKO)
    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(1400);
    const dsiBody = await page.textContent('body');
    logStep(
      '4. DSI Control Tower & SAP BTP Live Pill',
      dsiBody.includes('Tour de contrôle multi-vectorielle') && dsiBody.includes('SAP BTP Live'),
      'Mohamed DICKO cockpit rendered',
    );
    await page.screenshot({ path: 'screenshots-e2e/03-dsi-cockpit.png' });

    // 5. SAP Integration Suite Monitor, JSON Payload & Unitary DSI Replay
    await page.locator('button:has-text("Console SAP & Event Mesh")').first().click();
    await page.waitForTimeout(700);
    const firstLogRow = page.locator('text=CreatePurchaseOrder_Out').first();
    await firstLogRow.click();
    await page.waitForTimeout(300);
    const replayBtn = page.locator('button:has-text("Rejouer")').first();
    await replayBtn.click();
    await page.waitForTimeout(700);
    const sapBody = await page.textContent('body');
    logStep(
      '5. SAP Integration Suite Replay & JSON Trace',
      sapBody.includes('rejoué avec succès') && sapBody.includes('Request Payload'),
      'Idempotent DSI Replay #1 verified',
    );
    await page.screenshot({ path: 'screenshots-e2e/04-sap-monitor-replay.png' });

    // 6. PERSONA 2: ARMATEUR_FLOTTE via Topbar Fast-Switcher
    const switcher = page.locator('select[aria-label="Basculer de profil utilisateur"]');
    await switcher.selectOption('exploitation@sogetra-mali.ml');
    await page.waitForTimeout(1100);
    const armBody = await page.textContent('body');
    logStep(
      '6. Carrier Portal Isolation (ARMATEUR_FLOTTE)',
      armBody.includes('Bourse de Fret B2B'),
      'Amadou COULIBALY marketplace loaded',
    );
    await page.screenshot({ path: 'screenshots-e2e/05-armateur-marketplace.png' });

    // 7. PERSONA 3: DONNEUR_ORDRE + Create Mission Modal (ISO 6346 & UEMOA Reg 14)
    await switcher.selectOption('f.keita@totalenergies.ml');
    await page.waitForTimeout(1100);
    await page.locator('button:has-text("Publier un ordre de fret")').first().click();
    await page.waitForTimeout(600);
    const modalBody = await page.textContent('body');
    logStep(
      '7. Shipper Create Modal (ISO 6346 + Règlement 14 UEMOA)',
      modalBody.includes('ISO 6346') && modalBody.includes('Règlement 14 UEMOA'),
      'Unified Tandem modal & live validators active',
    );
    await page.screenshot({ path: 'screenshots-e2e/06-shipper-create-modal.png' });
    await page.locator('button:has-text("Annuler")').first().click();
    await page.waitForTimeout(300);

    // 8. PERSONA 4: AGENT_TERRAIN (QR HMAC-SHA256 Anti-Fraud + Offline Zone Blanche)
    await switcher.selectOption('poste.kidira@safir-transport.ml');
    await page.waitForTimeout(1100);

    // 8a. Authentic QR verification
    await page.locator('button:has-text("Contrôler Signature HMAC-SHA256")').click();
    await page.waitForTimeout(700);
    const qrAuthBody = await page.textContent('body');
    logStep(
      '8a. Authentic HMAC-SHA256 Waybill QR Verification',
      qrAuthBody.includes('AUTHENTICITÉ CERTIFIÉE'),
      'Signature verified & corridor milestone updated',
    );

    // 8b. Forged QR rejection
    await page.locator('button:has-text("Simuler falsification QR")').click();
    await page.waitForTimeout(250);
    await page.locator('button:has-text("Contrôler Signature HMAC-SHA256")').click();
    await page.waitForTimeout(600);
    const qrFraudBody = await page.textContent('body');
    logStep(
      '8b. Anti-Fraud Tampered QR Block',
      qrFraudBody.includes('BLOCAGE SÉCURITÉ POSTE CORRIDOR'),
      'Tampered HMAC-SHA256 rejected',
    );
    await page.screenshot({ path: 'screenshots-e2e/07-corridor-qr-anti-fraud.png' });

    // 8c. Offline Zone Blanche Queue & Sync
    await page.locator('button:has-text("Restaurer QR officiel")').click();
    await page.locator('button:has-text("Réseau 4G/Starlink Connecté")').click();
    await page.waitForTimeout(250);
    await page.locator('button:has-text("Contrôler Signature HMAC-SHA256")').click();
    await page.waitForTimeout(400);
    const syncBtn = page.locator('button:has-text("Synchroniser file")');
    const queuedOk = await syncBtn.isVisible();
    if (queuedOk) {
      await syncBtn.click();
      await page.waitForTimeout(700);
    }
    logStep('8c. Offline Zone Blanche Queue & Idempotent Flush', queuedOk, 'Offline queue flushed');

    // 9. Mobile Driver PWA (/chauffeur at 390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://localhost:3000/chauffeur', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const pwaBody = await page.textContent('body');
    logStep(
      '9. Mobile Chauffeur PWA (390px) & Salaried Driver RBAC',
      pwaBody.includes('SAFIR CHAUFFEUR PWA') && pwaBody.includes('Tarification commerciale réservée'),
      'Commercial freight rate hidden from salaried fleet driver',
    );
    await page.screenshot({ path: 'screenshots-e2e/08-mobile-chauffeur-pwa.png' });
  } catch (err) {
    logStep('Unhandled E2E Error', false, err.message);
  }

  results.completedAt = new Date().toISOString();
  return results;
}
