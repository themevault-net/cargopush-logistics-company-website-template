/*
Template Name: CargoPush
File Name: main.js
Author Name: ThemeVault
Author URI: https://www.themevault.net/
Version: 2.0

Dependency-free. Bootstrap's own bundle drives the navbar, dropdown and tabs;
everything below replaces what jQuery, Owl Carousel, counterUp and waypoints
used to do.
*/
(function () {
    "use strict";

    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* Back to top — fades in past 100px, returns to the top */
    var toTop = document.getElementById("back-to-top");
    if (toTop) {
        var toggleToTop = function () { toTop.classList.toggle("is-visible", window.scrollY > 100); };
        toggleToTop();
        window.addEventListener("scroll", toggleToTop, { passive: true });
        toTop.addEventListener("click", function (e) {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
        });
    }

    /* The fixed navbar picks up `.tv-top-nav-collapse` once the page has
       scrolled 100px — custom.js did this with jQuery; the template styles the
       class. v1 tested `$(".navbar").offset().top`, which for a fixed element
       is the scroll position. */
    var fixedNav = document.querySelector(".navbar-fixed-top");
    if (fixedNav) {
        var toggleNav = function () { fixedNav.classList.toggle("tv-top-nav-collapse", window.scrollY > 100); };
        toggleNav();
        window.addEventListener("scroll", toggleNav, { passive: true });
    }

    /* Tapping a link in the collapsed menu closes it. The dropdown-toggle
       exclusion matters: without it, opening the "Pages" submenu retracts the
       whole menu the moment it is tapped. */
    var collapse = document.querySelector(".navbar-collapse");
    if (collapse) {
        collapse.addEventListener("click", function (e) {
            var link = e.target.closest("a.nav-link, a.dropdown-item");
            if (!link || link.classList.contains("dropdown-toggle")) return;
            if (!collapse.classList.contains("show")) return;
            var inst = window.bootstrap && bootstrap.Collapse.getInstance(collapse);
            if (inst) inst.hide();
        });
    }

    /* Counters — replaces counterUp + waypoints. */
    var counters = document.querySelectorAll(".counter");
    if (counters.length) {
        var runCounter = function (el) {
            var raw = String(el.dataset.target || el.textContent);
            var target = parseInt(raw.replace(/\D/g, ""), 10);
            if (!isFinite(target)) return;
            if (reduceMotion) { el.textContent = raw; return; }
            var suffix = raw.replace(/^[\d,.\s]+/, "");
            el.textContent = "0" + suffix;
            var started = null;
            var step = function (ts) {
                if (!started) started = ts;
                var p = Math.min(1, (ts - started) / 1000);
                el.textContent = Math.round(target * p).toLocaleString() + suffix;
                if (p < 1) requestAnimationFrame(step); else el.textContent = raw;
            };
            requestAnimationFrame(step);
        };
        if ("IntersectionObserver" in window) {
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (en) {
                    if (!en.isIntersecting) return;
                    io.unobserve(en.target);
                    runCounter(en.target);
                });
            }, { threshold: 0.4 });
            counters.forEach(function (c) { c.dataset.target = c.textContent.trim(); io.observe(c); });
        } else counters.forEach(runCounter);
    }

    /* A static template posts nowhere, so rather than pretend, validate and
       say so plainly. Applies to every form that carries a note element. */
    document.querySelectorAll("form").forEach(function (form) {
        form.addEventListener("submit", function (e) {
            e.preventDefault();
            if (!form.checkValidity()) { form.classList.add("was-validated"); return; }
            var note = form.querySelector(".tv-form-note");
            if (note) { note.hidden = false; note.focus(); }
            form.reset(); form.classList.remove("was-validated");
        });
    });

    /* Carousels — replaces Owl Carousel 2.2.1 (and jQuery with it). v1 configured seven Owl instances from inline <script> blocks on index.html. So this builds the same DOM, and those ported rules apply exactly as they did. Owl set this inline from navSpeed (2000 on most of these) or its 250 default autoplay interval in ms; A fade would have looked smoother and been wrong. */
    document.querySelectorAll("[data-owl]").forEach(function (root) {
        var cfg;
        try { cfg = JSON.parse(root.getAttribute("data-owl")); } catch (e) { return; }
        var slides = Array.prototype.filter.call(root.children, function (c) { return c.nodeType === 1; });
        if (!slides.length) return;
        var speed = reduceMotion ? 0 : (cfg.speed || 250);
        var loop = !!cfg.loop && slides.length > 1;

        var stage = document.createElement("div");
        stage.className = "owl-stage";
        var outer = document.createElement("div");
        outer.className = "owl-stage-outer";
        outer.appendChild(stage);

        var wrap = function (el, cloned) {
            var item = document.createElement("div");
            item.className = "owl-item" + (cloned ? " cloned" : "");
            if (cloned) item.setAttribute("aria-hidden", "true");
            item.appendChild(el);
            return item;
        };
        if (loop) slides.forEach(function (el) { stage.appendChild(wrap(el.cloneNode(true), true)); });
        slides.forEach(function (el) { stage.appendChild(wrap(el, false)); });
        if (loop) slides.forEach(function (el) { stage.appendChild(wrap(el.cloneNode(true), true)); });

        root.textContent = "";
        root.appendChild(outer);
        root.classList.add("owl-loaded", "owl-drag");

        var items = Array.prototype.slice.call(stage.children);
        var count = slides.length;
        var index = loop ? count : 0;   // position in `items`
        var timer = null, animating = false;

        /* owl renders the nav container even when nav:false — it just marks it
           disabled — and the template styles `.owl-nav.disabled` and
           `.owl-nav.disabled + .owl-dots`, so the element has to exist. */
        var nav = document.createElement("div");
        nav.className = "owl-nav" + (cfg.nav ? "" : " disabled");
        ["prev", "next"].forEach(function (dir) {
            var b = document.createElement("button");
            b.type = "button";
            b.className = "owl-" + dir;
            b.setAttribute("aria-label", dir === "prev" ? "Previous" : "Next");
            b.innerHTML = '<i class="fas fa-angle-' + (dir === "prev" ? "left" : "right") + '" aria-hidden="true"></i>';
            b.addEventListener("click", function () { go(dir === "next" ? 1 : -1); restartAutoplay(); });
            nav.appendChild(b);
        });
        root.appendChild(nav);

        var dots = document.createElement("div");
        dots.className = "owl-dots" + (cfg.dots ? "" : " disabled");
        root.appendChild(dots);

        var perView = function () {
            var w = window.innerWidth, n = cfg.items || 1;
            Object.keys(cfg.responsive || {})
                .map(Number).sort(function (a, b) { return a - b; })
                .forEach(function (bp) { if (w >= bp) n = cfg.responsive[bp]; });
            return Math.max(1, Math.min(n, count));
        };
        var itemWidth = function () {
            var n = perView(), gap = cfg.margin || 0;
            return (root.clientWidth - gap * (n - 1)) / n;
        };
        /* Non-loop sliders step a page at a time (Owl's default); a loop
           slider steps one item so the clones line up. */
        var step = function () { return loop ? 1 : perView(); };
        var lastIndex = function () { return loop ? items.length - 1 : Math.max(0, count - perView()); };

        var setTransform = function (withTransition) {
            var gap = cfg.margin || 0;
            stage.style.transition = withTransition && speed ? "transform " + speed + "ms ease" : "none";
            stage.style.transform = "translateX(" + (-index * (itemWidth() + gap)) + "px)";
            var real = loop ? ((index - count) % count + count) % count : index;
            Array.prototype.forEach.call(dots.children, function (d, i) {
                d.classList.toggle("active", i === Math.floor(real / step()));
            });
            items.forEach(function (it, i) { it.classList.toggle("active", i >= index && i < index + perView()); });
        };

        var guard = null;
        var go = function (d) {
            if (animating) return;
            var target = index + d * step();
            if (!loop) target = Math.max(0, Math.min(lastIndex(), target));
            /* A no-op move — prev on the first slide of a non-loop slider —
               produces no transition and therefore no transitionend. The
               first version set the guard anyway and waited for an event
               that never came: one prev click on the services strip and it
               was dead to every click after. */
            if (target === index) return;
            index = target;
            animating = speed > 0;
            setTransform(true);
            if (!animating) { settleLoop(); return; }
            /* and a belt for the braces: if transitionend is lost (a tab
               hidden mid-slide, say) the guard still clears */
            clearTimeout(guard);
            guard = setTimeout(settleLoop, speed + 100);
        };
        /* After sliding onto a clone, jump silently to the real slide it
           copies — that is the whole trick of a cloned loop. */
        var settleLoop = function () {
            clearTimeout(guard);
            animating = false;
            if (!loop) return;
            if (index >= 2 * count) { index -= count; setTransform(false); }
            else if (index < count) { index += count; setTransform(false); }
        };
        stage.addEventListener("transitionend", function (e) { if (e.target === stage) settleLoop(); });

        var layout = function () {
            /* Laid out while hidden — inside an inactive tab pane, say — the
               width is 0 and every item would be 0 wide. Wait for a real
               size; the ResizeObserver below calls again when it arrives. */
            if (!root.clientWidth) return;
            var width = itemWidth(), gap = cfg.margin || 0;
            items.forEach(function (it) {
                it.style.width = width + "px";
                it.style.marginRight = gap + "px";
            });
            stage.style.width = (width + gap) * items.length + "px";
            if (!loop && index > lastIndex()) index = lastIndex();
            /* Dots are rebuilt on resize because the page count changes with
               how many items fit. The dot is a BUTTON WRAPPING A SPAN, because
               that is Owl's shape and the template styles `.owl-dot span`. */
            dots.textContent = "";
            var pages = Math.max(1, Math.ceil(count / step()));
            for (var i = 0; i < pages; i++) {
                (function (i) {
                    var d = document.createElement("button");
                    d.type = "button";
                    d.className = "owl-dot";
                    d.setAttribute("aria-label", "Go to slide " + (i + 1));
                    d.appendChild(document.createElement("span"));
                    d.addEventListener("click", function () { index = (loop ? count : 0) + i * step(); setTransform(true); restartAutoplay(); });
                    dots.appendChild(d);
                })(i);
            }
            setTransform(false);
        };

        /* Autoplay: paused while the pointer is over the slider, off entirely
           when the visitor asked for reduced motion. */
        var restartAutoplay = function () {
            if (!cfg.autoplay || reduceMotion) return;
            clearInterval(timer);
            timer = setInterval(function () { go(1); }, cfg.autoplay);
        };
        root.addEventListener("mouseenter", function () { clearInterval(timer); });
        root.addEventListener("mouseleave", restartAutoplay);
        restartAutoplay();

        /* Drag and swipe: owl-drag was in the class list, so the slider was
           expected to follow a finger. */
        var startX = null;
        var onDown = function (x) { startX = x; };
        var onUp = function (x) {
            if (startX === null) return;
            var dx = x - startX;
            startX = null;
            if (Math.abs(dx) < 40) return;
            go(dx < 0 ? 1 : -1);
            restartAutoplay();
        };
        root.addEventListener("touchstart", function (e) { onDown(e.touches[0].clientX); }, { passive: true });
        root.addEventListener("touchend", function (e) { onUp(e.changedTouches[0].clientX); }, { passive: true });
        root.addEventListener("mousedown", function (e) { onDown(e.clientX); });
        root.addEventListener("mouseup", function (e) { onUp(e.clientX); });

        layout();
        /* Re-lay out whenever the slider's own box changes size: the window
           resizing, and — the case that bit here — a tab pane being shown,
           which takes the slider from 0px wide to its real width. Owl handled
           the first with a resize handler and left the second to whoever
           called refresh; a ResizeObserver covers both without being told. */
        if ("ResizeObserver" in window) {
            var lastW = root.clientWidth;
            new ResizeObserver(function () {
                if (root.clientWidth === lastW) return;
                lastW = root.clientWidth;
                layout();
            }).observe(root);
        } else {
            var t;
            window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(layout, 150); }, { passive: true });
        }
    });

})();
