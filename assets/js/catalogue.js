/* Draws the catalogue page from catalogue-data.js. Must run before main.js. */
(function () {
  "use strict";
  var data = ((window.CATALOGUE || {}).sections || []).filter(function (s) { return s.items.length; });
  var list = document.querySelector("[data-catalogue]");
  var tabs = document.querySelector("[data-catalogue-tabs]");
  if (!list || !tabs) return;

  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };

  data.forEach(function (section) {
    var tab = el("a", "cat-tab", section.title);
    tab.href = "#" + section.id;
    tabs.appendChild(tab);

    var block = el("section", "cat-section");
    block.id = section.id;
    var head = el("header", "cat-head reveal");
    head.appendChild(el("h2", "display", section.title));
    var hi = el("p", "cat-hi", section.hi);
    hi.lang = "hi";
    head.appendChild(hi);
    head.appendChild(el("span", "cat-divider"));
    block.appendChild(head);

    var grid = el("ul", "cat-grid cat-grid--" + Math.min(section.items.length, 4));
    section.items.forEach(function (item) {
      var code = item.code, name = item.name;
      var price = item.price || "Price on request";
      var src = "assets/catalogue/" + item.img;
      var card = el("li", "cat-card reveal");

      var frame = el("a", "cat-frame");
      frame.href = src;
      frame.setAttribute("data-lightbox", "");
      frame.setAttribute("data-category", code + " · " + section.title);
      frame.setAttribute("data-title", name + " · " + price);
      var img = el("img");
      img.src = src;
      img.alt = name + " — decoration design concept";
      img.width = 900;
      img.height = 1125;
      img.loading = "lazy";
      img.decoding = "async";
      frame.appendChild(img);
      card.appendChild(frame);

      card.appendChild(el("p", "cat-price" + (item.price ? "" : " cat-price--ask"), price));

      var title = el("h3", "cat-name");
      title.appendChild(el("span", "cat-code", code));
      title.appendChild(document.createTextNode(name));
      card.appendChild(title);

      var ask = el("a", "cat-ask", "Enquire on WhatsApp");
      ask.href = "https://wa.me/916202540010?text=" + encodeURIComponent(
        "Hello Maalika Event! I am interested in design " + code + " (" + name + ")" + (item.price ? ", listed at " + item.price : ". Please share the price") + ".");
      ask.target = "_blank";
      ask.rel = "noopener";
      card.appendChild(ask);
      grid.appendChild(card);
    });
    block.appendChild(grid);
    list.appendChild(block);
  });

  /* Highlight the section being read and keep its tab in view. */
  if ("IntersectionObserver" in window) {
    var links = Array.prototype.slice.call(tabs.children);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) {
          var on = a.getAttribute("href") === "#" + e.target.id;
          a.classList.toggle("is-active", on);
          if (on) tabs.scrollTo({ left: a.offsetLeft - tabs.clientWidth / 2 + a.clientWidth / 2, behavior: "smooth" });
        });
      });
    }, { rootMargin: "-35% 0px -60% 0px" });
    Array.prototype.forEach.call(list.children, function (s) { io.observe(s); });
  }

  /* The page is built by script, so jump to a linked section afterwards. */
  if (location.hash) {
    var target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
})();
