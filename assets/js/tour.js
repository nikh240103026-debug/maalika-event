/* 360° decoration tour: drag to look around, pinch / scroll / buttons to zoom. */
(function () {
  "use strict";
  var stage = document.querySelector("[data-tour]");
  if (!stage) return;
  var canvas = stage.querySelector("canvas");
  var status = stage.querySelector("[data-tour-status]");
  var spots = Array.prototype.slice.call(stage.querySelectorAll("[data-spot]"));
  var fullBtn = stage.querySelector("[data-tour-full]");
  var gl = canvas.getContext("webgl");
  if (!gl) { stage.classList.add("is-flat"); return; }

  var vertex = "attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}";
  var fragment = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH", "precision highp float;", "#else", "precision mediump float;", "#endif",
    "varying vec2 v;uniform sampler2D t;uniform float yaw,pitch,tanV,asp;",
    "void main(){vec3 d=normalize(vec3(v.x*tanV*asp,v.y*tanV,1.));",
    "float cp=cos(pitch),sp=sin(pitch),cy=cos(yaw),sy=sin(yaw);",
    "d=vec3(d.x,d.y*cp+d.z*sp,d.z*cp-d.y*sp);d=vec3(d.x*cy+d.z*sy,d.y,d.z*cy-d.x*sy);",
    "gl_FragColor=texture2D(t,vec2(atan(d.x,d.z)/6.2831853+.5,.5-asin(clamp(d.y,-1.,1.))/3.14159265));}"
  ].join("\n");

  var program = gl.createProgram();
  [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(function (s) {
    var shader = gl.createShader(s[0]);
    gl.shaderSource(shader, s[1]);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { stage.classList.add("is-flat"); return; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var p = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  var uniform = {};
  ["yaw", "pitch", "tanV", "asp"].forEach(function (n) { uniform[n] = gl.getUniformLocation(program, n); });

  var texture = gl.createTexture();
  var yaw = 0, pitch = 0.1, zoom = 1, ready = false, wanted = "";

  function draw() {
    if (!ready) return;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    var asp = w / h;
    // Tall phone screens get a taller view, so the gate still fits across.
    var base = Math.min(Math.max(0.78, 1.0 / asp), 1.45);
    gl.viewport(0, 0, w, h);
    gl.uniform1f(uniform.yaw, yaw);
    gl.uniform1f(uniform.pitch, pitch);
    gl.uniform1f(uniform.tanV, base * zoom);
    gl.uniform1f(uniform.asp, asp);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function show(button) {
    var src = button.getAttribute("data-src");
    wanted = src;
    spots.forEach(function (b) { b.setAttribute("aria-pressed", String(b === button)); });
    status.textContent = "Loading view…";
    status.hidden = false;
    var img = new Image();
    img.onload = function () {
      if (wanted !== src) return;
      var max = gl.getParameter(gl.MAX_TEXTURE_SIZE), source = img;
      if (img.width > max) {
        source = document.createElement("canvas");
        source.width = max;
        source.height = max / 2;
        source.getContext("2d").drawImage(img, 0, 0, max, max / 2);
      }
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      yaw = 0; pitch = 0.1; zoom = 1; ready = true;
      status.hidden = true;
      draw();
    };
    img.onerror = function () { status.textContent = "This view could not be loaded. Please try again."; };
    img.src = src;
  }

  function zoomBy(k) { zoom = Math.min(1.25, Math.max(0.3, zoom * k)); draw(); }
  function turn(dx, dy) {
    yaw += dx;
    pitch = Math.min(1.3, Math.max(-1.3, pitch + dy));
    draw();
  }

  var pointers = {}, gap = 0;
  function list() { return Object.keys(pointers).map(function (k) { return pointers[k]; }); }
  canvas.addEventListener("pointerdown", function (e) {
    canvas.setPointerCapture(e.pointerId);
    pointers[e.pointerId] = [e.clientX, e.clientY];
    gap = 0;
  });
  ["pointerup", "pointercancel"].forEach(function (type) {
    canvas.addEventListener(type, function (e) { delete pointers[e.pointerId]; gap = 0; });
  });
  canvas.addEventListener("pointermove", function (e) {
    var old = pointers[e.pointerId];
    if (!old) return;
    pointers[e.pointerId] = [e.clientX, e.clientY];
    var all = list();
    if (all.length === 2) {
      var g = Math.hypot(all[0][0] - all[1][0], all[0][1] - all[1][1]);
      if (gap && g) zoomBy(gap / g);
      gap = g;
      return;
    }
    var k = 1.6 * zoom / canvas.clientHeight;
    turn(-(e.clientX - old[0]) * k, (e.clientY - old[1]) * k);
  });
  // Plain scrolling must still move the page; zoom needs Ctrl or full screen.
  canvas.addEventListener("wheel", function (e) {
    if (!e.ctrlKey && !stage.classList.contains("is-full")) return;
    e.preventDefault();
    zoomBy(e.deltaY > 0 ? 1.1 : 1 / 1.1);
  }, { passive: false });
  canvas.addEventListener("keydown", function (e) {
    var moves = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] };
    if (moves[e.key]) { e.preventDefault(); turn(moves[e.key][0], moves[e.key][1]); }
    if (e.key === "+" || e.key === "=") zoomBy(1 / 1.15);
    if (e.key === "-") zoomBy(1.15);
  });
  stage.querySelector("[data-tour-in]").addEventListener("click", function () { zoomBy(1 / 1.25); });
  stage.querySelector("[data-tour-out]").addEventListener("click", function () { zoomBy(1.25); });

  // Full screen by CSS, so it also works on iPhones.
  function setFull(on) {
    stage.classList.toggle("is-full", on);
    document.documentElement.classList.toggle("tour-locked", on);
    fullBtn.textContent = on ? "Close" : "Full screen";
    draw();
  }
  fullBtn.addEventListener("click", function () { setFull(!stage.classList.contains("is-full")); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && stage.classList.contains("is-full")) setFull(false);
  });
  window.addEventListener("resize", draw);
  spots.forEach(function (b) { b.addEventListener("click", function () { show(b); }); });
  show(spots[0]);
})();
