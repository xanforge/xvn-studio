/* Xvn Studio — responsive screen-size detection.
   Detects the real viewport (not just device type) and tags <html> so
   style.css can lay out for phone / tablet / desktop / wide, portrait or
   landscape, short landscape screens, touch vs mouse, and the on-screen
   keyboard. Re-runs on resize, rotation, browser-chrome show/hide and
   keyboard open/close. Pure classifier is exported for tests. */
(function (root) {
  "use strict";

  var BREAKPOINTS = { phoneSmall: 420, phone: 767, tablet: 1100, wide: 1600 };

  function classifyLayout(width, height) {
    width = Math.max(0, Math.round(+width || 0));
    height = Math.max(0, Math.round(+height || 0));
    var layout =
      width <= BREAKPOINTS.phoneSmall ? "phone-small" :
      width <= BREAKPOINTS.phone ? "phone" :
      width <= BREAKPOINTS.tablet ? "tablet" :
      width >= BREAKPOINTS.wide ? "wide" : "desktop";
    var orientation = width >= height ? "landscape" : "portrait";
    return {
      layout: layout,
      // Coarse family used for labels: phone-small counts as phone.
      family: layout === "phone-small" ? "phone" : layout === "wide" ? "desktop" : layout,
      orientation: orientation,
      // Short landscape (phone rotated, split-screen): vertical space is scarce.
      short: orientation === "landscape" && height > 0 && height <= 540,
      width: width,
      height: height
    };
  }

  var LABELS = { "phone-small": "Phone", phone: "Phone", tablet: "Tablet", desktop: "Desktop", wide: "Wide" };

  function apply() {
    if (typeof document === "undefined" || typeof window === "undefined") return null;
    var vv = window.visualViewport;
    var width = Math.round((vv && vv.width) || window.innerWidth || document.documentElement.clientWidth || 0);
    var height = Math.round((vv && vv.height) || window.innerHeight || document.documentElement.clientHeight || 0);
    var info = classifyLayout(width, height);
    var html = document.documentElement;
    var prev = html.getAttribute("data-layout");

    html.setAttribute("data-layout", info.layout);
    html.setAttribute("data-family", info.family);
    html.setAttribute("data-orientation", info.orientation);
    html.toggleAttribute("data-short", info.short);
    if (document.body) {
      document.body.setAttribute("data-layout", info.layout);
      document.body.setAttribute("data-family", info.family);
      document.body.setAttribute("data-orientation", info.orientation);
    }
    // Real visible height (mobile URL bar / keyboard aware) for CSS sizing.
    html.style.setProperty("--app-height", height + "px");
    html.style.setProperty("--vw", width + "px");
    html.style.setProperty("--vh", height + "px");

    // On-screen keyboard: visual viewport much shorter than layout viewport.
    var keyboard = !!(vv && window.innerHeight && vv.height < window.innerHeight * 0.72 &&
      (info.family === "phone" || info.family === "tablet"));
    html.toggleAttribute("data-keyboard", keyboard);

    // Crossing into phone: drawer becomes an overlay — start it closed so it
    // never covers the editor after a resize/rotation. Crossing out: the
    // drawer is a permanent sidebar again, so drop the overlay state.
    if (prev && prev !== info.layout) {
      var drawer = document.getElementById("drawer");
      if (drawer) drawer.classList.remove("open");
    }

    var badge = document.getElementById("layoutBadge");
    if (badge) {
      badge.textContent = LABELS[info.layout] + " · " + width + "px";
      badge.title = "Screen: " + info.layout + " " + info.orientation + " (" + width + "×" + height + ") — layout adjusts automatically";
    }
    root.XvnResponsive.current = info;
    return info;
  }

  var raf = 0;
  function schedule() {
    if (typeof window === "undefined") return;
    if (raf) return;
    raf = window.requestAnimationFrame(function () { raf = 0; apply(); });
  }

  function init() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    apply();
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("orientationchange", function () { setTimeout(apply, 60); }, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", schedule, { passive: true });
      window.visualViewport.addEventListener("scroll", schedule, { passive: true });
    }
    // Also react the moment a breakpoint is crossed (e.g. desktop window drag).
    if (window.matchMedia) {
      ["(max-width:420px)", "(max-width:767px)", "(max-width:1100px)", "(min-width:1600px)",
       "(orientation:landscape)", "(pointer:coarse)"].forEach(function (q) {
        var mq = window.matchMedia(q);
        if (mq.addEventListener) mq.addEventListener("change", schedule);
        else if (mq.addListener) mq.addListener(schedule);
      });
    }
  }

  root.XvnResponsive = { BREAKPOINTS: BREAKPOINTS, classifyLayout: classifyLayout, apply: apply, current: null };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.XvnResponsive;
  } else if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
