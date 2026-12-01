(() => {
  // Subtle header border on scroll (matches LTX navbar behavior)
  const header = document.getElementById("site-header");
  if (header) {
    const syncHeader = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    syncHeader();
    window.addEventListener("scroll", syncHeader, { passive: true });
  }

  // Lazy-load media helpers
  const ensureVideoLoaded = (video) => {
    if (!video || video.getAttribute("src")) return;
    const src = video.dataset.src;
    if (!src) return;
    video.src = src;
    video.load();
  };

  const ensureImageLoaded = (image) => {
    if (!image || image.dataset.loaded === "true") return;
    const src = image.dataset.src;
    if (!src) return;
    image.src = src;
    image.dataset.loaded = "true";
  };

  const autoVideos = Array.from(document.querySelectorAll("video[data-src]"));
  if ("IntersectionObserver" in window && autoVideos.length > 0) {
    const videoObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = entry.target;
          if (!(video instanceof HTMLVideoElement)) return;
          if (entry.isIntersecting) {
            ensureVideoLoaded(video);
            video.play().catch(() => {});
          } else if (!video.paused) {
            video.pause();
          }
        });
      },
      { threshold: 0.3, rootMargin: "140px 0px" }
    );
    autoVideos.forEach((v) => videoObserver.observe(v));
  } else {
    autoVideos.forEach(ensureVideoLoaded);
  }

  const autoImages = Array.from(document.querySelectorAll("img[data-src]"));
  if ("IntersectionObserver" in window && autoImages.length > 0) {
    const imageObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.target instanceof HTMLImageElement) {
            ensureImageLoaded(entry.target);
            imageObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: "240px 0px" }
    );
    autoImages.forEach((img) => imageObserver.observe(img));
  } else {
    autoImages.forEach(ensureImageLoaded);
  }

  // Segmented Pill Switcher for Benchmark Comparisons (EgoEval / EgoCross / EgoWild) with Auto-Cycle
  const compSection = document.getElementById("comparisons");
  const compPillBar = document.getElementById("comp-pill-bar");
  if (compPillBar) {
    const tabs = Array.from(compPillBar.querySelectorAll(".pill-tab"));
    const panels = Array.from(document.querySelectorAll(".comp-panel"));
    const AUTO_SWITCH_MS = 6200; // ~2 full loops of each 3.01s comparison GIF
    let compIndex = 0;
    let compTimer = null;
    let compVisible = false;
    let compHovered = false;

    const activateComp = (index) => {
      const total = tabs.length;
      if (total === 0) return;
      compIndex = ((index % total) + total) % total;
      const activeTab = tabs[compIndex];
      const targetId = activeTab.dataset.target;

      tabs.forEach((t, idx) => {
        const active = idx === compIndex;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });

      panels.forEach((panel) => {
        const active = panel.id === targetId;
        panel.classList.toggle("is-active", active);
        if (active) {
          const img = panel.querySelector("img[data-src]");
          if (img) ensureImageLoaded(img);
        }
      });
    };

    const preloadAllCompGifs = () => {
      panels.forEach((panel) => {
        const img = panel.querySelector("img[data-src]");
        if (img) ensureImageLoaded(img);
      });
    };

    const stopCompTimer = () => {
      if (compTimer) {
        clearInterval(compTimer);
        compTimer = null;
      }
    };

    const syncCompTimer = () => {
      stopCompTimer();
      if (compVisible && !compHovered) {
        compTimer = setInterval(() => {
          activateComp(compIndex + 1);
        }, AUTO_SWITCH_MS);
      }
    };

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => {
        activateComp(idx);
        syncCompTimer();
      });
    });

    if (compSection) {
      const compStage = compSection.querySelector(".comp-panels");
      [compPillBar, compStage].forEach((el) => {
        if (!el) return;
        el.addEventListener("mouseenter", () => {
          compHovered = true;
          stopCompTimer();
        });
        el.addEventListener("mouseleave", () => {
          compHovered = false;
          syncCompTimer();
        });
      });

      if ("IntersectionObserver" in window) {
        const compObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              compVisible = entry.isIntersecting;
              if (compVisible) {
                preloadAllCompGifs();
              }
              syncCompTimer();
            });
          },
          { threshold: 0.2 }
        );
        compObserver.observe(compSection);
      } else {
        compVisible = true;
        preloadAllCompGifs();
        syncCompTimer();
      }
    }
  }

  // Interactive EgoWild Gallery Switcher with Seamless Auto-Play & Auto-Advance
  const moreResultsVideo = document.getElementById("more-results-video");
  const moreResultsSwitcher = document.getElementById("more-results-switcher");
  const prevBtn = document.getElementById("prev-result-btn");
  const nextBtn = document.getElementById("next-result-btn");
  const clipCounter = document.getElementById("clip-counter");

  if (moreResultsVideo && moreResultsSwitcher) {
    const buttons = Array.from(moreResultsSwitcher.querySelectorAll(".pill-tab"));
    let activeIndex = 0;
    let wantAutoPlay = true;

    const pad2 = (n) => String(n).padStart(2, "0");

    // Preload next clip silently for instant zero-lag transitions
    const preloaded = new Set();
    const preloadIndex = (idx) => {
      const total = buttons.length;
      if (!total) return;
      const src = buttons[((idx % total) + total) % total].dataset.video;
      if (!src || preloaded.has(src)) return;
      preloaded.add(src);
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.as = "video";
      link.href = src;
      document.head.appendChild(link);
    };

    const tryPlay = () => {
      moreResultsVideo.muted = true;
      const playPromise = moreResultsVideo.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {});
      }
    };

    const setActiveVideo = (index, shouldPlay = true) => {
      const total = buttons.length;
      if (total === 0) return;
      wantAutoPlay = shouldPlay;
      activeIndex = ((index % total) + total) % total;

      const nextSrc = buttons[activeIndex].dataset.video;
      buttons.forEach((btn, idx) => {
        btn.classList.toggle("is-active", idx === activeIndex);
      });

      if (clipCounter) {
        clipCounter.textContent = `${pad2(activeIndex + 1)} / ${pad2(total)}`;
      }

      if (moreResultsVideo.getAttribute("src") !== nextSrc) {
        moreResultsVideo.src = nextSrc;
        moreResultsVideo.load();
      } else {
        moreResultsVideo.currentTime = 0;
      }

      preloadIndex(activeIndex + 1);

      if (shouldPlay) {
        tryPlay();
      }
    };

    // Start playback as soon as media buffers (works reliably on slow & fast networks)
    moreResultsVideo.addEventListener("canplay", () => {
      if (wantAutoPlay && moreResultsVideo.paused) {
        tryPlay();
      }
    });

    moreResultsVideo.addEventListener("ended", () => {
      setActiveVideo(activeIndex + 1, true);
    });

    // Preserve all manual buttons (01..07 pills + prev/next arrows)
    buttons.forEach((btn, idx) => {
      btn.addEventListener("click", () => setActiveVideo(idx, true));
    });
    if (prevBtn) prevBtn.addEventListener("click", () => setActiveVideo(activeIndex - 1, true));
    if (nextBtn) nextBtn.addEventListener("click", () => setActiveVideo(activeIndex + 1, true));

    // Auto-start playback & preload clip 02 when gallery is visible (or immediately on load)
    preloadIndex(1);
    if ("IntersectionObserver" in window) {
      const galleryObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              tryPlay();
            } else if (!moreResultsVideo.paused) {
              moreResultsVideo.pause();
            }
          });
        },
        { threshold: 0.25 }
      );
      galleryObserver.observe(moreResultsVideo);
    } else {
      tryPlay();
    }
  }

  // One-Click BibTeX Copy
  const copyBtn = document.getElementById("copy-bibtex-btn");
  const copyLabel = document.getElementById("copy-bibtex-label");
  const bibtexEl = document.getElementById("bibtex-content");

  if (copyBtn && copyLabel && bibtexEl) {
    let resetTimer = null;

    const markCopied = () => {
      copyBtn.classList.add("is-copied");
      copyLabel.textContent = "Copied";
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        copyBtn.classList.remove("is-copied");
        copyLabel.textContent = "Copy";
      }, 1800);
    };

    copyBtn.addEventListener("click", async () => {
      const text = bibtexEl.textContent || "";
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
          markCopied();
          return;
        }
      } catch (_) {}

      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        markCopied();
      } finally {
        document.body.removeChild(textarea);
      }
    });
  }
})();
