/*
 * Catalogue admin. There is no server: changes are saved as one commit to the
 * website's GitHub repository, using the owner's own access key.
 */
(function () {
  "use strict";
  var REPO = "nikh240103026-debug/maalika-event";
  var BRANCH = "main";
  var DATA = "assets/js/catalogue-data.js";
  var DIR = "assets/catalogue/";
  var KEY = "maalika-admin-key";

  var $ = function (id) { return document.getElementById(id); };
  var token = "", data = null, head = "", dirty = false, busy = false;
  var added = {};   // file name -> { base64, url } not yet published
  var removed = {}; // file name -> true, to delete on publish

  function say(text) { $("status").textContent = text; }

  function api(path, options) {
    options = options || {};
    return fetch("https://api.github.com/repos/" + REPO + path, {
      method: options.method || "GET",
      cache: "no-store",
      headers: {
        Authorization: "Bearer " + token,
        Accept: options.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json"
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    }).then(function (res) {
      if (!res.ok) {
        var err = new Error(res.status === 401 ? "That access key was not accepted." :
          res.status === 403 || res.status === 404 ? "This key cannot change the website. Check its repository and Contents permission." :
          "GitHub returned error " + res.status + ". Please try again.");
        err.status = res.status;
        throw err;
      }
      return options.raw ? res.text() : res.json();
    });
  }

  function headSha() { return api("/git/ref/heads/" + BRANCH).then(function (r) { return r.object.sha; }); }

  function load() {
    return headSha().then(function (sha) {
      head = sha;
      return api("/contents/" + DATA + "?ref=" + sha, { raw: true });
    }).then(function (text) {
      data = JSON.parse(text.slice(text.indexOf("=", text.indexOf("window.CATALOGUE")) + 1).trim().replace(/;$/, ""));
    });
  }

  /* ---------- drawing the editor ---------- */

  function el(tag, props, children) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) { n[k] = props[k]; });
    (children || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function field(label, value, placeholder, onChange) {
    var input = el("input", { type: "text", value: value || "", placeholder: placeholder || "", maxLength: 60 });
    input.addEventListener("input", function () { onChange(input.value.trim()); changed(); });
    return el("label", {}, [document.createTextNode(label), input]);
  }

  function button(text, cls, action) {
    var b = el("button", { type: "button", className: cls || "", textContent: text });
    b.addEventListener("click", action);
    return b;
  }

  function upload(text, multiple, onFiles) {
    var input = el("input", { type: "file", accept: "image/*", multiple: multiple });
    input.addEventListener("change", function () {
      var files = Array.prototype.slice.call(input.files);
      input.value = "";
      onFiles(files);
    });
    return el("label", { className: "button upload" }, [document.createTextNode(text), input]);
  }

  function changed() {
    dirty = true;
    $("publish").disabled = busy;
    say("You have changes that are not published yet.");
  }

  function move(list, i, step) {
    var j = i + step;
    if (j < 0 || j >= list.length) return;
    list.splice(j, 0, list.splice(i, 1)[0]);
    changed();
    render();
  }

  function dropImage(name) {
    if (added[name]) delete added[name]; else removed[name] = true;
  }

  /* Show "15000" as "Starting ₹15,000"; keep any other wording as typed. */
  function formatPrice(text) {
    var digits = text.replace(/[₹,\s]/g, "");
    return /^\d+$/.test(digits) ? "Starting ₹" + Number(digits).toLocaleString("en-IN") : text;
  }

  function designCard(section, item, i) {
    var img = el("img", { alt: item.name, loading: "lazy", src: added[item.img] ? added[item.img].url : DIR + item.img });
    var price = field("Price", item.price, "e.g. 15000", function (v) { item.price = v; });
    var input = price.querySelector("input");
    input.addEventListener("change", function () { item.price = input.value = formatPrice(input.value.trim()); });
    return el("div", { className: "design" }, [
      img,
      el("span", { className: "code", textContent: item.code }),
      field("Name", item.name, "Design name", function (v) { item.name = v; }),
      price,
      el("div", { className: "tools" }, [
        button("←", "", function () { move(section.items, i, -1); }),
        button("→", "", function () { move(section.items, i, 1); }),
        upload("Change photo", false, function (files) {
          prepare(files[0], true).then(function (photo) {
            dropImage(item.img);
            item.img = item.code.toLowerCase() + "-" + Date.now() + ".jpg";
            added[item.img] = photo;
            changed();
            render();
          }).catch(photoError);
        }),
        button("Remove", "danger", function () {
          if (!confirm("Remove " + item.code + " " + item.name + " from the catalogue?")) return;
          dropImage(item.img);
          section.items.splice(i, 1);
          changed();
          render();
        })
      ])
    ]);
  }

  function addPhotos(section, files, watermark) {
    say("Preparing photos…");
    files.reduce(function (chain, file) {
      return chain.then(function () {
        return prepare(file, watermark).then(function (photo) {
          var n = data.next[section.prefix] || 1;
          data.next[section.prefix] = n + 1; // codes are never reused
          var code = section.prefix + "-" + String(n).padStart(2, "0");
          var name = code.toLowerCase() + "-" + Date.now() + ".jpg";
          added[name] = photo;
          section.items.push({ code: code, name: "New design", price: "", img: name });
          changed();
        });
      });
    }, Promise.resolve()).then(render).catch(function (e) { render(); photoError(e); });
  }

  function render() {
    var box = $("sections");
    box.textContent = "";
    data.sections.forEach(function (section, s) {
      var mark = el("input", { type: "checkbox", checked: true });
      box.appendChild(el("section", { className: "card" }, [
        el("h2", { textContent: section.title + " (" + section.items.length + ")" }),
        el("div", { className: "row" }, [
          field("Section name", section.title, "", function (v) { section.title = v; }),
          field("Hindi name", section.hi, "", function (v) { section.hi = v; })
        ]),
        el("div", { className: "tools" }, [
          button("Move up", "", function () { move(data.sections, s, -1); }),
          button("Move down", "", function () { move(data.sections, s, 1); }),
          button("Delete section", "danger", function () {
            if (!confirm("Delete the section \"" + section.title + "\" and its " + section.items.length + " designs?")) return;
            section.items.forEach(function (item) { dropImage(item.img); });
            data.sections.splice(s, 1);
            changed();
            render();
          })
        ]),
        el("div", { className: "designs" }, section.items.map(function (item, i) { return designCard(section, item, i); })),
        el("div", { className: "tools" }, [
          upload("+ Upload photos", true, function (files) { addPhotos(section, files, mark.checked); }),
          el("label", { className: "check" }, [mark, document.createTextNode("Add @maalikaevent watermark")])
        ])
      ]));
    });
  }

  /* ---------- photos ---------- */

  function photoError() { say("That file could not be read. Use a JPG, PNG or WebP photo."); }

  /* Resize to 900px wide without cropping, and add the watermark. */
  function prepare(file, watermark) {
    var fonts = document.fonts ? document.fonts.load("900 50px Poppins", "@maalikaevent").catch(function () {}) : Promise.resolve();
    return Promise.all([createImageBitmap(file), fonts]).then(function (r) {
      var bmp = r[0];
      var w = Math.min(900, bmp.width), h = Math.round(bmp.height * w / bmp.width);
      var canvas = el("canvas", { width: w, height: h });
      var g = canvas.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, w, h);
      g.drawImage(bmp, 0, 0, w, h);
      if (watermark) {
        var mark = el("canvas", { width: w, height: h });
        var m = mark.getContext("2d");
        m.font = "900 " + w * 0.056 + "px Poppins, 'Segoe UI Black', sans-serif";
        m.textAlign = "center";
        m.textBaseline = "top";
        m.fillStyle = m.strokeStyle = "#fff";
        m.lineWidth = w * 0.0022;
        m.lineJoin = "round";
        m.fillText("@maalikaevent", w / 2, h * 0.69);
        m.strokeText("@maalikaevent", w / 2, h * 0.69);
        g.globalAlpha = 0.55;
        g.drawImage(mark, 0, 0);
      }
      var url = canvas.toDataURL("image/jpeg", 0.86);
      return { url: url, base64: url.split(",")[1] };
    });
  }

  /* ---------- publishing ---------- */

  function publish() {
    var names = {};
    for (var s = 0; s < data.sections.length; s++) {
      if (!data.sections[s].title) return say("Every section needs a name.");
      for (var i = 0; i < data.sections[s].items.length; i++) {
        var item = data.sections[s].items[i];
        if (!item.name) return say(item.code + " needs a name.");
        names[item.img] = true;
      }
    }
    busy = true;
    $("publish").disabled = true;
    $("editor").inert = true;
    say("Publishing… please keep this page open.");

    var tree = [], baseTree = "";
    headSha().then(function (sha) {
      if (sha !== head) throw new Error("The website changed somewhere else since you signed in. Reload this page and make your changes again.");
      return api("/git/commits/" + sha);
    }).then(function (commit) {
      baseTree = commit.tree.sha;
      return api("/git/trees/" + baseTree + "?recursive=1");
    }).then(function (current) {
      var exists = {};
      current.tree.forEach(function (t) { exists[t.path] = true; });
      Object.keys(removed).forEach(function (name) {
        if (!names[name] && exists[DIR + name]) tree.push({ path: DIR + name, mode: "100644", type: "blob", sha: null });
      });
      return Object.keys(added).reduce(function (chain, name) {
        return chain.then(function () {
          return api("/git/blobs", { method: "POST", body: { content: added[name].base64, encoding: "base64" } })
            .then(function (blob) { tree.push({ path: DIR + name, mode: "100644", type: "blob", sha: blob.sha }); });
        });
      }, Promise.resolve());
    }).then(function () {
      tree.push({
        path: DATA, mode: "100644", type: "blob",
        content: "/* The one list behind the catalogue page and the PDF. Edit it from admin.html. */\nwindow.CATALOGUE = " + JSON.stringify(data, null, 2) + ";\n"
      });
      return api("/git/trees", { method: "POST", body: { base_tree: baseTree, tree: tree } });
    }).then(function (made) {
      return api("/git/commits", { method: "POST", body: { message: "Update design catalogue", tree: made.sha, parents: [head] } });
    }).then(function (commit) {
      return api("/git/refs/heads/" + BRANCH, { method: "PATCH", body: { sha: commit.sha } }).then(function () { head = commit.sha; });
    }).then(function () {
      dirty = false;
      removed = {};
      // keep "added" so new photos still preview while the website updates
      Object.keys(added).forEach(function (name) { added[name].base64 = null; });
      var keep = added;
      added = {};
      Object.keys(keep).forEach(function (name) { published[name] = keep[name].url; });
      say("Published. The website and PDF will update in about 2–3 minutes.");
    }).catch(function (e) {
      say("Not published. " + e.message);
      $("publish").disabled = false;
    }).then(function () {
      busy = false;
      $("editor").inert = false;
    });
  }

  var published = {}; // previews for photos the live site may not have yet

  /* ---------- sign in ---------- */

  function start(key, remember) {
    token = key;
    return load().then(function () {
      (remember ? localStorage : sessionStorage).setItem(KEY, key);
      $("signin").hidden = true;
      $("editor").hidden = $("publish-bar").hidden = $("signout").hidden = false;
      render();
      say("No changes yet.");
    });
  }

  $("signin").addEventListener("submit", function (e) {
    e.preventDefault();
    var input = $("token");
    start(input.value.trim(), $("remember").checked).then(function () { input.value = ""; })
      .catch(function (err) { alert(err.message); });
  });

  $("signout").addEventListener("click", function () {
    if (dirty && !confirm("Unpublished changes will be lost. Sign out?")) return;
    dirty = false;
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
    location.reload();
  });

  $("new-section").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target.elements;
    var title = f.title.value.trim(), prefix = f.prefix.value.trim().toUpperCase();
    if (!title || !/^[A-Z]$/.test(prefix)) return;
    var id = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
    while (data.sections.some(function (s) { return s.id === id; })) id += "-2";
    data.sections.push({ id: id, title: title, hi: f.hi.value.trim(), prefix: prefix, items: [] });
    e.target.reset();
    changed();
    render();
  });

  $("publish").addEventListener("click", publish);
  window.addEventListener("beforeunload", function (e) { if (dirty) e.preventDefault(); });

  var saved = sessionStorage.getItem(KEY) || localStorage.getItem(KEY);
  if (saved) start(saved, !!localStorage.getItem(KEY)).catch(function (err) { alert(err.message); });
})();
