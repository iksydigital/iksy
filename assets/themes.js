/* IKSY Digital — Dynamic Occasion & Festival Theme Engine */
(function (w) {
  'use strict';

  var FONT_MAP = {
    cormorant: { family: "'Cormorant Garamond',Garamond,Georgia,serif", gf: '' },
    playfair: { family: "'Playfair Display',Georgia,serif", gf: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;1,500&display=swap' },
    rozha: { family: "'Rozha One','Cormorant Garamond',Georgia,serif", gf: 'https://fonts.googleapis.com/css2?family=Rozha+One&display=swap' },
    cinzel: { family: "'Cinzel Decorative','Cormorant Garamond',Georgia,serif", gf: 'https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@400;700&display=swap' },
    poppins: { family: "'Poppins','Plus Jakarta Sans',system-ui,sans-serif", gf: 'https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700&display=swap' }
  };

  var DECOR_SVGS = {
    none: '',
    toran:
      '<svg class="dec-top dec-sway" viewBox="0 0 1200 120" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' +
      '<path d="M0 10 Q150 68 300 10 Q450 68 600 10 Q750 68 900 10 Q1050 68 1200 10" fill="none" stroke="#F5B73B" stroke-width="3" stroke-dasharray="6 4"/>' +
      '<g fill="#FF8C1A"><circle cx="75" cy="28" r="10"/><circle cx="150" cy="40" r="12" fill="#F5B73B"/><circle cx="225" cy="28" r="10"/>' +
      '<circle cx="375" cy="28" r="10"/><circle cx="450" cy="40" r="12" fill="#F5B73B"/><circle cx="525" cy="28" r="10"/>' +
      '<circle cx="675" cy="28" r="10"/><circle cx="750" cy="40" r="12" fill="#F5B73B"/><circle cx="825" cy="28" r="10"/>' +
      '<circle cx="975" cy="28" r="10"/><circle cx="1050" cy="40" r="12" fill="#F5B73B"/><circle cx="1125" cy="28" r="10"/></g>' +
      '<g fill="#FFE082"><circle cx="150" cy="70" r="5"/><circle cx="450" cy="70" r="5"/><circle cx="750" cy="70" r="5"/><circle cx="1050" cy="70" r="5"/></g>' +
      '<g stroke="#F5B73B" stroke-width="1.5"><line x1="150" y1="52" x2="150" y2="66"/><line x1="450" y1="52" x2="450" y2="66"/><line x1="750" y1="52" x2="750" y2="66"/><line x1="1050" y1="52" x2="1050" y2="66"/></g>' +
      '</svg>' +
      '<svg class="dec-center dec-spin" viewBox="0 0 300 300" aria-hidden="true">' +
      '<g fill="none" stroke="#F5B73B" stroke-width="1.2">' +
      '<circle cx="150" cy="150" r="120"/><circle cx="150" cy="150" r="88" stroke-dasharray="6 8"/><circle cx="150" cy="150" r="54"/>' +
      '<polygon points="150,30 180,120 270,150 180,180 150,270 120,180 30,150 120,120"/>' +
      '<polygon points="65,65 150,108 235,65 192,150 235,235 150,192 65,235 108,150"/>' +
      '</g></svg>',
    splash:
      '<svg class="dec-tl" viewBox="0 0 260 260" aria-hidden="true">' +
      '<circle cx="60" cy="70" r="58" fill="#D81B60" opacity=".26"/>' +
      '<circle cx="120" cy="120" r="42" fill="#FFB300" opacity=".32"/>' +
      '<circle cx="48" cy="150" r="26" fill="#00897B" opacity=".32"/>' +
      '<circle cx="165" cy="52" r="14" fill="#6A1B9A" opacity=".35"/>' +
      '<circle cx="178" cy="158" r="9" fill="#D81B60" opacity=".4"/>' +
      '</svg>' +
      '<svg class="dec-br" viewBox="0 0 260 260" aria-hidden="true">' +
      '<circle cx="195" cy="190" r="64" fill="#00897B" opacity=".28"/>' +
      '<circle cx="135" cy="145" r="44" fill="#D81B60" opacity=".24"/>' +
      '<circle cx="215" cy="110" r="28" fill="#FFB300" opacity=".35"/>' +
      '<circle cx="95" cy="210" r="16" fill="#6A1B9A" opacity=".32"/>' +
      '</svg>',
    mandala:
      '<svg class="dec-center dec-spin" viewBox="0 0 300 300" aria-hidden="true">' +
      '<g fill="none" stroke="#0D254F" stroke-width="2">' +
      '<circle cx="150" cy="150" r="126"/><circle cx="150" cy="150" r="110" stroke="#E8721C" stroke-dasharray="4 10"/>' +
      '<circle cx="150" cy="150" r="80" stroke="#137A42" stroke-width="1.5"/>' +
      '<path d="M150 24V276M24 150H276M61 61L239 239M239 61L61 239M92 38L208 262M208 38L92 262M38 92L262 208M262 92L38 208" opacity=".45"/>' +
      '<circle cx="150" cy="150" r="18"/></g></svg>' +
      '<svg class="dec-top" viewBox="0 0 1200 12" preserveAspectRatio="none" aria-hidden="true">' +
      '<rect x="0" y="0" width="400" height="8" fill="#E8721C"/><rect x="400" y="0" width="400" height="8" fill="#FFFFFF"/><rect x="800" y="0" width="400" height="8" fill="#137A42"/>' +
      '</svg>',
    pine:
      '<svg class="dec-top dec-sway" viewBox="0 0 1200 110" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' +
      '<path d="M0 6 Q200 54 400 8 Q600 54 800 8 Q1000 54 1200 8" fill="none" stroke="#E0BC74" stroke-width="2"/>' +
      '<g fill="#E0BC74"><circle cx="200" cy="36" r="9"/><circle cx="600" cy="36" r="11" fill="#C94A53"/><circle cx="1000" cy="36" r="9"/></g>' +
      '<g fill="#FAF8F4"><circle cx="100" cy="24" r="4"/><circle cx="300" cy="24" r="4"/><circle cx="500" cy="26" r="4"/><circle cx="700" cy="26" r="4"/><circle cx="900" cy="24" r="4"/><circle cx="1100" cy="24" r="4"/></g>' +
      '</svg>' +
      '<svg class="dec-br" viewBox="0 0 240 240" aria-hidden="true">' +
      '<g fill="none" stroke="#E0BC74" stroke-width="1.5" opacity=".7">' +
      '<polygon points="150,40 164,88 212,88 173,116 188,164 150,134 112,164 127,116 88,88 136,88"/>' +
      '<circle cx="65" cy="180" r="24" fill="#8B1E2D" stroke="#E0BC74"/></g></svg>',
    lotus:
      '<svg class="dec-center dec-spin" viewBox="0 0 300 300" aria-hidden="true">' +
      '<g fill="none" stroke="#F7941D" stroke-width="1.6">' +
      '<circle cx="150" cy="150" r="124"/><circle cx="150" cy="150" r="90" stroke="#E5BE67"/>' +
      '<polygon points="150,28 190,110 272,150 190,190 150,272 110,190 28,150 110,110"/>' +
      '<polygon points="62,62 150,96 238,62 204,150 238,238 150,204 62,238 96,150" stroke="#E5BE67"/></g></svg>' +
      '<svg class="dec-top dec-sway" viewBox="0 0 1200 100" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' +
      '<path d="M0 10 Q150 56 300 10 Q450 56 600 10 Q750 56 900 10 Q1050 56 1200 10" fill="none" stroke="#E5BE67" stroke-width="2.5"/>' +
      '<g fill="#F7941D"><circle cx="150" cy="38" r="10"/><circle cx="450" cy="38" r="10"/><circle cx="750" cy="38" r="10"/><circle cx="1050" cy="38" r="10"/></g></svg>',
    hearts:
      '<svg class="dec-tl" viewBox="0 0 220 220" aria-hidden="true">' +
      '<path d="M70 110 C20 65 40 20 70 50 C100 20 120 65 70 110Z" fill="#D84B78" opacity=".22"/>' +
      '<path d="M150 150 C120 122 132 95 150 112 C168 95 180 122 150 150Z" fill="#D6A468" opacity=".28"/></svg>' +
      '<svg class="dec-br" viewBox="0 0 220 220" aria-hidden="true">' +
      '<path d="M150 190 C90 135 110 80 150 118 C190 80 210 135 150 190Z" fill="#D84B78" opacity=".2"/>' +
      '<path d="M75 130 C52 108 62 84 75 99 C88 84 98 108 75 130Z" fill="#D6A468" opacity=".26"/></svg>'
  };

  function ensureFont(key) {
    var cfg = FONT_MAP[key] || FONT_MAP.cormorant;
    var existing = document.getElementById('iksy-theme-font-link');
    if (cfg.gf) {
      if (!existing) {
        existing = document.createElement('link');
        existing.id = 'iksy-theme-font-link';
        existing.rel = 'stylesheet';
        document.head.appendChild(existing);
      }
      if (existing.href !== cfg.gf) existing.href = cfg.gf;
    } else if (existing) {
      existing.remove();
    }
    return cfg.family;
  }

  function isInSchedule(t, today) {
    if (!t.startDate && !t.endDate) return false;
    if (t.startDate && today < t.startDate) return false;
    if (t.endDate && today > t.endDate) return false;
    return true;
  }

  function pickActiveTheme(data) {
    var list = Array.isArray(data.themes) ? data.themes : [];
    if (!list.length) return null;
    if (data.autoThemeByDate) {
      var today = new Date().toISOString().slice(0, 10);
      var scheduled = list.find(function (t) { return t.id !== 'default' && isInSchedule(t, today); });
      if (scheduled) return scheduled;
    }
    var id = data.activeThemeId || 'default';
    return list.find(function (t) { return t.id === id; }) || list[0];
  }

  function clearLayers() {
    var b = document.getElementById('iksy-theme-banner'); if (b) b.remove();
    var p = document.getElementById('iksy-theme-particles'); if (p) p.remove();
    var m = document.getElementById('iksy-hero-media'); if (m) m.remove();
    var d = document.getElementById('iksy-hero-decor'); if (d) d.remove();
    var hb = document.getElementById('iksy-hero-badge'); if (hb) hb.remove();
    var sb = document.getElementById('iksy-scroll-bar'); if (sb) sb.remove();
    document.body.classList.remove('has-theme-banner', 'theme-custom', 'theme-dark-hero', 'theme-dark-page', 'theme-accent-bar');
    document.body.removeAttribute('data-scroll-fx');
    document.documentElement.style.removeProperty('--theme-banner-h');
  }

  function buildParticles(type, density) {
    if (!type || type === 'none') return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var count = density === 'festive' ? 28 : density === 'subtle' ? 10 : 18;
    var layer = document.createElement('div');
    layer.id = 'iksy-theme-particles';
    layer.className = 'theme-float-layer';
    layer.setAttribute('aria-hidden', 'true');

    var sets = {
      diyas: { chars: ['🪔', '✨', '✦'], colors: ['#F5B73B', '#FF8C1A', '#FFE082'], up: true, orb: false },
      sparkles: { chars: ['✦', '✧', '•'], colors: ['#F5B73B', '#E9D7B8', '#FFF3C4'], up: false, orb: false },
      petals: { chars: ['🌸', '🌼', '✿'], colors: ['#F7941D', '#FF7A18', '#FFD166'], up: false, orb: false },
      confetti: { chars: ['●', '◆', '▲'], colors: ['#D81B60', '#FFB300', '#00897B', '#6A1B9A', '#FF5722'], up: false, orb: false },
      snow: { chars: ['❄', '❅', '•'], colors: ['#FFFFFF', '#E9F4FF', '#E0BC74'], up: false, orb: false },
      hearts: { chars: ['❤', '♥', '✦'], colors: ['#D84B78', '#F28AA8', '#D6A468'], up: true, orb: false },
      tricolor: { chars: ['●', '◆', '✿'], colors: ['#E8721C', '#FFFFFF', '#137A42'], up: false, orb: false }
    };
    var cfg = sets[type] || sets.sparkles;

    for (var i = 0; i < count; i++) {
      var el = document.createElement('span');
      el.className = 'tf-part' + (cfg.up ? ' rise-up' : '');
      var useOrb = (type === 'diyas' || type === 'sparkles') && i % 3 === 0;
      if (useOrb) {
        el.classList.add('glow-orb');
        var sz = 6 + Math.random() * 8;
        el.style.width = sz + 'px';
        el.style.height = sz + 'px';
        el.style.background = cfg.colors[i % cfg.colors.length];
        el.style.color = cfg.colors[i % cfg.colors.length];
      } else {
        el.textContent = cfg.chars[i % cfg.chars.length];
        el.style.fontSize = (12 + Math.random() * 14) + 'px';
        el.style.color = cfg.colors[i % cfg.colors.length];
      }
      el.style.left = (Math.random() * 100).toFixed(1) + '%';
      el.style.setProperty('--dur', (10 + Math.random() * 12).toFixed(1) + 's');
      el.style.setProperty('--del', (-Math.random() * 14).toFixed(1) + 's');
      el.style.setProperty('--drift', ((Math.random() - 0.5) * 90).toFixed(0) + 'px');
      el.style.setProperty('--op', (0.45 + Math.random() * 0.42).toFixed(2));
      layer.appendChild(el);
    }
    document.body.appendChild(layer);
  }

  function buildScrollBar() {
    var bar = document.createElement('div');
    bar.id = 'iksy-scroll-bar';
    bar.className = 'theme-scroll-bar';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    function upd() {
      var h = document.documentElement.scrollHeight - innerHeight;
      bar.style.width = h > 0 ? Math.min(100, (scrollY / h) * 100) + '%' : '0%';
    }
    w.removeEventListener('scroll', w.__iksyThemeBarUpd || function () {});
    w.__iksyThemeBarUpd = upd;
    w.addEventListener('scroll', upd, { passive: true });
    upd();
  }

  var applyGen = 0;

  function applyTheme(t) {
    var gen = ++applyGen;
    clearLayers();
    if (!t || t.id === 'default') {
      ensureFont('cormorant');
      var root = document.documentElement.style;
      ['--forest','--dark','--darkest','--sand','--gold','--cream','--theme-font','--theme-hero-grad','--theme-page-grad','--theme-banner-bg','--theme-accent-bar','--theme-scrim','--theme-hero-ink'].forEach(function (v) { root.removeProperty(v); });
      return;
    }

    var S = w.IKSY_STORE;
    var rootStyle = document.documentElement.style;
    var colors = t.colors || {};
    if (colors.primary) rootStyle.setProperty('--forest', colors.primary);
    if (colors.dark) rootStyle.setProperty('--dark', colors.dark);
    if (colors.gold || colors.accent) rootStyle.setProperty('--gold', colors.gold || colors.accent);
    if (colors.sand) rootStyle.setProperty('--sand', colors.sand);
    if (colors.cream) rootStyle.setProperty('--cream', colors.cream);
    if (t.heroGradient) rootStyle.setProperty('--theme-hero-grad', t.heroGradient);
    if (t.pageGradient) rootStyle.setProperty('--theme-page-grad', t.pageGradient);
    if (t.bannerBg) rootStyle.setProperty('--theme-banner-bg', t.bannerBg);
    if (t.accentBar) {
      rootStyle.setProperty('--theme-accent-bar', t.accentBar);
      document.body.classList.add('theme-accent-bar');
    }

    var fontFam = ensureFont(t.font || 'cormorant');
    rootStyle.setProperty('--theme-font', fontFam);
    document.body.classList.add('theme-custom');
    if (t.darkHero) {
      document.body.classList.add('theme-dark-hero');
      rootStyle.setProperty('--theme-hero-ink', colors.heroInk || '#FCF9F2');
    }
    if (t.darkPageHero) document.body.classList.add('theme-dark-page');
    if (t.scrollEffect && t.scrollEffect !== 'rise') {
      document.body.setAttribute('data-scroll-fx', t.scrollEffect);
    }

    /* Special top announcement banner */
    var dismissKey = 'iksy_banner_closed_' + t.id;
    var dismissed = false;
    try { dismissed = sessionStorage.getItem(dismissKey) === '1'; } catch (e) {}
    if (t.bannerEnabled && t.bannerText && !dismissed) {
      var bn = document.createElement('div');
      bn.id = 'iksy-theme-banner';
      bn.className = 'theme-banner';
      var rawCta = t.bannerCtaUrl === '#contact' ? 'contact.html' : t.bannerCtaUrl;
      var ctaUrl = S && S.safeUrl ? (S.safeUrl(rawCta) || (rawCta && rawCta.charAt(0) === '#' ? rawCta : '')) : '';
      bn.innerHTML =
        (t.emoji ? '<span>' + S.esc(t.emoji) + '</span>' : '') +
        '<span><strong>' + S.esc(t.name) + ':</strong> ' + S.esc(t.bannerText) + '</span>' +
        (t.bannerCtaText && ctaUrl ? '<a href="' + S.esc(ctaUrl) + '">' + S.esc(t.bannerCtaText) + '</a>' : '') +
        '<button type="button" class="theme-banner-close" aria-label="Dismiss banner">×</button>';
      document.body.appendChild(bn);
      document.body.classList.add('has-theme-banner');
      requestAnimationFrame(function () {
        rootStyle.setProperty('--theme-banner-h', bn.offsetHeight + 'px');
      });
      bn.querySelector('.theme-banner-close').addEventListener('click', function () {
        try { sessionStorage.setItem(dismissKey, '1'); } catch (e) {}
        bn.remove();
        document.body.classList.remove('has-theme-banner');
        rootStyle.removeProperty('--theme-banner-h');
      });
    }

    /* Hero section visual transformation (image, video, SVG illustration, occasion badge) */
    var hero = document.querySelector('.hero');
    if (hero) {
      var rawImg = t.heroImageUrl ? (S && S.safeUrl ? S.safeUrl(t.heroImageUrl) : t.heroImageUrl) : '';
      var rawVid = t.videoUrl ? (S && S.safeUrl ? S.safeUrl(t.videoUrl) : t.videoUrl) : '';
      var M = w.IKSY_MEDIA;
      if (rawImg || rawVid) {
        var media = document.createElement('div');
        media.id = 'iksy-hero-media';
        media.className = 'theme-hero-media';
        var op = Math.max(0.15, Math.min(1, Number(t.mediaOpacity == null ? 0.85 : t.mediaOpacity)));
        var vEl = null, imEl = null;
        if (rawVid) {
          vEl = document.createElement('video');
          vEl.autoplay = true;
          vEl.muted = true;
          vEl.loop = true;
          vEl.playsInline = true;
          vEl.style.opacity = String(op);
          media.appendChild(vEl);
        } else if (rawImg) {
          imEl = document.createElement('img');
          imEl.alt = '';
          imEl.className = 'ken-burns';
          imEl.style.opacity = String(op);
          media.appendChild(imEl);
        }
        var scrim = document.createElement('div');
        scrim.className = 'theme-media-scrim';
        var scrimCol = t.darkHero ? 'rgba(14,8,24,.38)' : 'rgba(255,250,244,.32)';
        rootStyle.setProperty('--theme-scrim', 'linear-gradient(180deg,' + scrimCol + ',' + scrimCol + ')');
        media.appendChild(scrim);
        hero.insertBefore(media, hero.firstChild);

        var resolve = function (ref) {
          return M && M.isIdb(ref) ? M.resolveUrl(ref) : Promise.resolve(ref);
        };
        if (vEl) {
          resolve(rawVid).then(function (u) {
            if (gen !== applyGen || !u) return;
            vEl.src = u;
            var playP = vEl.play();
            if (playP && typeof playP.catch === 'function') playP.catch(function () {});
          });
          if (rawImg) {
            resolve(rawImg).then(function (u) {
              if (gen !== applyGen || !u) return;
              vEl.poster = u;
            });
          }
        } else if (imEl) {
          resolve(rawImg).then(function (u) {
            if (gen !== applyGen || !u) return;
            imEl.src = u;
          });
        }
      }

      if (t.decorSvg && t.decorSvg !== 'none' && DECOR_SVGS[t.decorSvg]) {
        var decor = document.createElement('div');
        decor.id = 'iksy-hero-decor';
        decor.className = 'theme-decor';
        decor.innerHTML = DECOR_SVGS[t.decorSvg];
        hero.insertBefore(decor, hero.firstChild);
      }

      var heroCenter = hero.querySelector('.hero-center');
      if (heroCenter && (t.heroBadge || t.bannerText)) {
        var badge = document.createElement('div');
        badge.id = 'iksy-hero-badge';
        badge.className = 'theme-hero-badge';
        badge.textContent = (t.emoji ? t.emoji + ' ' : '') + (t.heroBadge || t.name);
        heroCenter.insertBefore(badge, heroCenter.firstChild);
      }
    }

    /* Decorative SVG on sub-page heroes too */
    var pageHero = document.querySelector('.page-hero');
    if (pageHero && t.decorSvg && t.decorSvg !== 'none' && DECOR_SVGS[t.decorSvg]) {
      var pDecor = document.createElement('div');
      pDecor.id = 'iksy-hero-decor';
      pDecor.className = 'theme-decor';
      pDecor.innerHTML = DECOR_SVGS[t.decorSvg];
      pageHero.insertBefore(pDecor, pageHero.firstChild);
    }

    /* Floating animated occasion particles */
    buildParticles(t.particles, t.particleDensity || 'medium');

    /* Scroll progress ribbon */
    if (t.scrollBar !== false) buildScrollBar();
  }

  function run() {
    if (!w.IKSY_STORE) return;
    var data = w.IKSY_STORE.load();
    applyTheme(pickActiveTheme(data));
  }

  w.IKSY_THEMES = {
    FONT_MAP: FONT_MAP,
    DECOR_SVGS: DECOR_SVGS,
    apply: applyTheme,
    pickActive: pickActiveTheme,
    run: run
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  w.addEventListener('iksy:json-loaded', run);
  w.addEventListener('iksy:store-updated', run);
})(window);
