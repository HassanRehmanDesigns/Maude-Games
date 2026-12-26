/* Shared navigation and Privacy Choices controls for every public page. */
(() => {
  function initSiteChrome() {
    if (document.documentElement.dataset.siteChromeReady === 'true') return;
    const originalHeader = document.querySelector('[data-site-header="true"]');
    const originalFooter = document.getElementById('mg-site-footer');
    const originalModal = document.getElementById('mg-privacy-modal');
    if (!originalHeader || !originalFooter || !originalModal) return;
    document.documentElement.dataset.siteChromeReady = 'true';

    // Retire legacy per-page listeners and escape transformed WordPress wrappers.
    const header = originalHeader.cloneNode(true);
    const footer = originalFooter.cloneNode(true);
    const modal = originalModal.cloneNode(true);
    originalHeader.replaceWith(header);
    originalFooter.replaceWith(footer);
    originalModal.replaceWith(modal);
    document.body.prepend(header);
    document.body.append(footer, modal);

    const toggle = header.querySelector('#mobile-toggle');
    const nav = header.querySelector('#nav-links');
    function setMenu(open) {
      nav.classList.toggle('open', open);
      toggle.classList.toggle('active', open);
      toggle.setAttribute('aria-expanded', String(open));
    }
    toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
    const desktop = window.matchMedia('(min-width: 1025px)');
    desktop.addEventListener('change', event => { if (event.matches) setMenu(false); });
    let headerScrolled = null;
    let headerFrame = 0;
    const updateHeader = () => {
      headerFrame = 0;
      const scrolled = window.scrollY > 30;
      if (scrolled !== headerScrolled) {
        headerScrolled = scrolled;
        header.classList.toggle('scrolled', scrolled);
      }
    };
    window.addEventListener('scroll', () => {
      if (!headerFrame) headerFrame = requestAnimationFrame(updateHeader);
    }, { passive: true });
    window.addEventListener('pageshow', updateHeader);
    updateHeader();
    const year = footer.querySelector('#year');
    if (year) year.textContent = new Date().getFullYear();

    const stored = key => {
      try { return localStorage.getItem(key); } catch { return null; }
    };
    const store = (key, value) => {
      try { localStorage.setItem(key, value); } catch { /* Storage may be blocked. */ }
    };
    let optedOut = stored('mg_privacy_choice') === 'opted_out' ||
      stored('mg_analytics_optout') === 'true';
    const status = modal.querySelector('#privacy-status-text');
    const statusBox = modal.querySelector('#privacy-status-box');
    const optOut = modal.querySelector('#btn-modal-toggle-optout');
    let returnFocus = null;
    function updatePrivacyUI() {
      status.textContent = optedOut ? 'Status: Opted-Out (Analytics Disabled)' : 'Status: Active (Analytics Allowed)';
      statusBox.classList.toggle('opted-out', optedOut);
      optOut.textContent = optedOut ? 'Re-Enable Analytics' : 'Opt Out (Do Not Sell/Share)';
      optOut.classList.toggle('cookie-btn-primary', optedOut);
      optOut.classList.toggle('cookie-btn-optout', !optedOut);
      window.mg_analytics_opted_out = optedOut;
      window['ga-disable-analytics'] = optedOut;
    }
    function openPrivacy(event) {
      if (event) event.preventDefault();
      if (!modal.classList.contains('open')) returnFocus = document.activeElement;
      updatePrivacyUI();
      modal.style.removeProperty('display');
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
      modal.querySelector('#btn-close-privacy-modal').focus({ preventScroll: true });
    }
    function closePrivacy(event) {
      if (event) event.preventDefault();
      modal.classList.remove('open');
      modal.style.removeProperty('display');
      modal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('modal-open');
      if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
    }
    window.openPrivacyModal = openPrivacy;
    window.closePrivacyModal = closePrivacy;
    modal.setAttribute('aria-hidden', 'true');

    // Capture these shared controls before old page-specific handlers/inline calls.
    document.addEventListener('click', event => {
      if (!(event.target instanceof Element)) return;
      const target = event.target;
      if (target.closest('#mg-site-footer #btn-footer-privacy-choices, #btn-view-privacy-modal')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openPrivacy();
      } else if (target.closest('#mg-privacy-modal #btn-close-privacy-modal, #mg-privacy-modal #btn-save-privacy-modal') || target === modal) {
        event.preventDefault();
        event.stopImmediatePropagation();
        closePrivacy();
      } else if (target.closest('#mg-privacy-modal #btn-modal-toggle-optout')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        optedOut = !optedOut;
        store('mg_analytics_optout', String(optedOut));
        store('mg_privacy_choice', optedOut ? 'opted_out' : 'accepted');
        updatePrivacyUI();
        document.getElementById('mg-cookie-banner')?.classList.remove('show');
      }
    }, true);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        setMenu(false);
        if (modal.classList.contains('open')) {
          event.stopImmediatePropagation();
          closePrivacy();
        }
      }
      if (event.key === 'Tab' && modal.classList.contains('open')) {
        const items = [...modal.querySelectorAll('a[href], button:not([disabled])')];
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        }
      }
    }, true);
    const checkHash = () => {
      const params = new URLSearchParams(location.search);
      if (location.hash === '#privacy-choices' || params.get('privacy') === 'choices' || params.get('policy') === 'choices') openPrivacy();
    };
    window.addEventListener('hashchange', checkHash);
    checkHash();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initSiteChrome);
  else initSiteChrome();
})();
