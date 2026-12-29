(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Smoke (WebGL) ---------- */

  var NOISE = [
    'precision highp float;',
    'uniform vec2 uRes; uniform float uTime;',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);',
    ' return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<4;i++){v+=a*noise(p);p=m*p*2.03+7.1;a*=.5;}return v/.9375;}',
    // thin folded sheets, the way incense smoke curls
    'float wisp(vec2 p,float t){vec2 w=vec2(fbm(p*.9+vec2(0.,t*.5)),fbm(p*.9+vec2(4.7,t*.42)));',
    ' float n=fbm(p*vec2(1.5,.62)+w*2.3+vec2(0.,t*.7));float r=1.-abs(2.*n-1.);return pow(r,7.)*.75+pow(r,2.5)*.22;}'
  ].join('\n');

  var HERO = NOISE + [
    '',
    'uniform sampler2D uTex; uniform vec4 uBox; uniform float uForm; uniform vec3 uMouse;',
    'void main(){',
    ' vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);',
    ' vec2 q=(p-uBox.xy)/uBox.z;',                        // logo space, 1 = logo height
    ' float near=exp(-dot((p-uMouse.xy)/uBox.z,(p-uMouse.xy)/uBox.z)*38.)*uMouse.z;',
    ' vec2 fl=vec2(fbm(q*3.2+vec2(0.,uTime*.22)),fbm(q*3.2+vec2(9.2,uTime*.18)))-.5;',
    ' vec2 fine=vec2(fbm(q*9.+vec2(3.,uTime*.4)),fbm(q*9.+vec2(1.,uTime*.35)))-.5;',
    ' float f=clamp(uForm*2.1-(.5-q.y)*.9-.35+fl.x*.5,0.,1.); f=f*f*(3.-2.*f); if(uForm>.999)f=1.;',
    ' float a=1.-f;',
    ' vec2 d=fl*(a*.62+near*.3)+fine*(a*.16+near*.07)+vec2(0.,a*.2);',
    ' vec2 uv=(q+d)/1.25+.5;',
    ' float m=texture2D(uTex,uv,a*4.5+near*1.6).r;',
    ' float ink=m*mix(.42+.5*fbm(q*6.+uTime*.2),1.,smoothstep(.35,1.,f));',
    // a loose column of smoke leaving the top of the mark
    ' float h=.5-q.y; float spread=.16+.24*smoothstep(-.4,.9,h);',
    ' float col=exp(-pow((q.x+.04+.12*sin(h*3.+uTime*.25))/spread,2.))*smoothstep(-.35,.45,h);',
    ' float s=wisp(q*2.3+vec2(0.,uTime*.05),uTime*.32)*col*(.55+.5*a);',
    ' s*=smoothstep(0.,.12,p.y/uRes.y+.04);',
    ' vec3 paper=vec3(.992,.973,.918), inkc=vec3(.082,.039,.251);',
    ' vec3 c=mix(paper,mix(vec3(.45,.40,.62),inkc,.35),clamp(s*.75,0.,.7));',
    ' c=mix(c,inkc,clamp(ink,0.,1.));',
    ' gl_FragColor=vec4(c,1.);',
    '}'
  ].join('\n');

  var COAL = NOISE + [
    '',
    'void main(){',
    ' vec2 u=gl_FragCoord.xy/uRes; float asp=uRes.y/uRes.x;',
    ' float y=u.y; float sway=(fbm(vec2(y*2.2-uTime*.22,uTime*.07))-.5)*.75*y;',
    ' float x=u.x-.5-sway; float w=.035+.24*y;',
    ' float col=exp(-x*x/(w*w));',
    ' float s=wisp(vec2(x*3.2/(.35+y),y*asp*1.7-uTime*.24),uTime*.25)*col;',
    ' s*=smoothstep(0.,.07,y)*(1.-smoothstep(.45,1.,y));',
    ' s*=smoothstep(0.,.12,u.x)*smoothstep(0.,.12,1.-u.x);',
    ' s=clamp(s*1.15,0.,.8); gl_FragColor=vec4(vec3(1.,.95,.88)*s,s);',
    '}'
  ].join('\n');

  function makeSmoke(canvas, frag, uniforms, scale) {
    var gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return null;
    var prog = gl.createProgram();
    var ok = [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, frag]].every(function (s) {
      var sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(sh)); return false; }
      gl.attachShader(prog, sh); return true;
    });
    if (!ok) return null;
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
    var loc = {};
    uniforms.concat(['uRes', 'uTime']).forEach(function (n) { loc[n] = gl.getUniformLocation(prog, n); });
    var api = {
      gl: gl, loc: loc, dpr: 1, scale: scale,
      size: function () {
        api.dpr = Math.min(window.devicePixelRatio || 1, 1.5) * api.scale;
        var w = Math.round(canvas.clientWidth * api.dpr), h = Math.round(canvas.clientHeight * api.dpr);
        if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        gl.uniform2f(loc.uRes, canvas.width, canvas.height);
      },
      draw: function (t) { gl.uniform1f(loc.uTime, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    };
    return api;
  }

  // Runs a frame callback only while the element is on screen
  function whileVisible(el, frame) {
    var on = false, id = 0;
    function loop(now) { if (!on) return; frame(now / 1000); id = requestAnimationFrame(loop); }
    new IntersectionObserver(function (e) {
      var v = e[e.length - 1].isIntersecting;
      if (v && !on) { on = true; id = requestAnimationFrame(loop); }
      if (!v) { on = false; cancelAnimationFrame(id); }
    }).observe(el);
  }

  var hero = { form: calm ? 1 : 0, scroll: 0 };

  (function heroSmoke() {
    var canvas = $('#smoke'), slot = $('#mark-slot'), section = $('#hero');
    var s = makeSmoke(canvas, HERO, ['uTex', 'uBox', 'uForm', 'uMouse'], 1);
    if (!s) return;
    var gl = s.gl, N = 1024;

    // Draw the logo from its vector path, so this also works opened straight from disk
    var c = document.createElement('canvas'); c.width = c.height = N;
    var x = c.getContext('2d'), k = N / (1570 * 1.25);
    x.fillStyle = '#000'; x.fillRect(0, 0, N, N);
    x.setTransform(k, 0, 0, k, N / 2 - 1000 * k, N / 2 - 1000 * k);
    x.fillStyle = '#fff'; x.fill(new Path2D($('#mark').getAttribute('d')), 'evenodd');
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    document.documentElement.classList.add('has-smoke');

    var m = { x: 0, y: 0, tx: 0, ty: 0, e: 0 };
    function measure() {
      s.size();
      var a = canvas.getBoundingClientRect(), b = slot.getBoundingClientRect(), d = s.dpr;
      gl.uniform4f(s.loc.uBox, (b.left - a.left + b.width / 2) * d, (b.top - a.top + b.height / 2) * d, b.height * d, 0);
    }
    // Slower phones get a lighter canvas; the settled logo stays a sharp vector
    var prev = 0, slow = 0, n = 0;
    function pace(t) {
      var dt = t - prev; prev = t;
      if (dt > .2) return;
      n++; slow += dt;
      if (n < 24) return;
      if (slow / n > 1 / 42 && s.scale > .4) { s.scale *= .72; measure(); }
      n = slow = 0;
    }
    function frame(t) {
      pace(t);
      var form = hero.form * (1 - hero.scroll);
      slot.classList.toggle('is-settled', form > .999 && m.e < .03);
      m.x += (m.tx - m.x) * .12; m.y += (m.ty - m.y) * .12; m.e *= .965;
      gl.uniform3f(s.loc.uMouse, m.x * s.dpr, m.y * s.dpr, m.e);
      gl.uniform1f(s.loc.uForm, form);
      s.draw(t);
    }
    measure();
    new ResizeObserver(function () { measure(); if (calm) frame(8); }).observe(section);
    if (calm) { frame(8); return; }
    section.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect(), nx = e.clientX - r.left, ny = e.clientY - r.top;
      var v = Math.hypot(nx - m.tx, ny - m.ty);
      if (m.e < .02) { m.x = nx; m.y = ny; }
      m.tx = nx; m.ty = ny; m.e = Math.min(1, m.e + v * .006);
    });
    whileVisible(section, frame);
  })();

  (function coalSmoke() {
    var canvas = $('#coal-smoke'), coal = $('#coal'), section = $('#bakhoor');
    if (calm) return;
    var s = makeSmoke(canvas, COAL, [], .6);
    if (!s) return;
    function place() {
      var a = section.getBoundingClientRect(), b = coal.getBoundingClientRect();
      var w = b.width * 1.5, h = Math.min(b.width * 2.3, b.top - a.top + b.height * .5);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      canvas.style.left = b.left - a.left + b.width * .53 - w / 2 + 'px';
      canvas.style.top = b.top - a.top + b.height * .55 - h + 'px';
      s.size();
    }
    place(); new ResizeObserver(place).observe(section);
    whileVisible(canvas, function (t) { s.draw(t); });
  })();

  /* ---------- The list, sent as a WhatsApp message ---------- */

  var list = [];
  function has(n) { return list.indexOf(n) > -1; }
  function paint() {
    $$('[data-item]').forEach(function (b) { b.setAttribute('aria-pressed', has(b.dataset.item)); });
    $('#order').classList.toggle('is-open', list.length > 0);
    document.body.classList.toggle('has-list', list.length > 0);
    if (!list.length) return;
    $('#order-count').textContent = list.length === 1 ? '1 on your list' : list.length + ' on your list';
    $('#order-names').textContent = list.join(', ');
    $('#order-send').href = 'https://wa.me/8801344460349?text=' + encodeURIComponent(
      'Assalamu alaikum Misk BD, I am interested in:\n' + list.map(function (n) { return '- ' + n; }).join('\n') + '\nPlease share sizes and prices.');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-item]');
    if (!b) return;
    var n = b.dataset.item;
    list = has(n) ? list.filter(function (i) { return i !== n; }) : list.concat(n);
    paint();
  });
  $('#order-clear').addEventListener('click', function () { list = []; paint(); });

  /* ---------- Header ---------- */

  var head = $('.site-head'), last = 0;
  addEventListener('scroll', function () {
    var y = scrollY;
    if (Math.abs(y - last) < 6) return;
    head.classList.toggle('is-away', y > last && y > 120);
    head.classList.toggle('is-solid', y > innerHeight * .6);
    last = y;
  }, { passive: true });

  /* ---------- The box ---------- */

  var chest = $('#chest'), pan = $('#chest-pan'), win = $('.chest-window'), spots = $$('.spot');
  var FROM = 640, TO = 1540, current = null;
  function show(sp) {
    if (sp === current) return;
    current = sp;
    spots.forEach(function (o) { o.setAttribute('aria-pressed', o === sp); });
    $('#chest-name').textContent = sp.dataset.name;
    $('#chest-note').textContent = sp.dataset.note;
    var add = $('#chest-add');
    add.dataset.item = sp.dataset.name;
    add.setAttribute('aria-label', sp.dataset.name);
    add.setAttribute('aria-pressed', has(sp.dataset.name));
    add.style.visibility = 'sell' in sp.dataset ? '' : 'hidden';
  }
  function panTo(x) {
    var w = pan.offsetWidth, v = win.clientWidth;
    pan.style.transform = 'translate3d(' + -Math.max(0, Math.min(w - v, x / 2000 * w - v / 2)) + 'px,0,0)';
  }
  show(spots[0]); panTo(FROM);
  spots.forEach(function (sp) {
    sp.addEventListener('click', function () { show(sp); if (calm) panTo(+sp.dataset.x); });
    sp.addEventListener('focus', function () { if (calm) panTo(+sp.dataset.x); });
  });

  /* ---------- Attar photos follow the family being read ---------- */

  var photos = $$('.family-photo'), on = 0;
  function showFamily(i) {
    if (i === on) return;
    photos.forEach(function (p, j) {
      p.classList.toggle('was-on', j === on);
      p.classList.toggle('is-on', j === i);
      p.style.zIndex = j === i ? 2 : j === on ? 1 : 0;
    });
    on = i;
  }
  var fo = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) showFamily(+e.target.dataset.family); });
  }, { rootMargin: '-45% 0px -54% 0px' });
  $$('.family').forEach(function (f) { fo.observe(f); });

  /* ---------- Scroll-linked motion ---------- */

  if (calm || !window.gsap) { chest.style.height = 'auto'; hero.form = 1; return; }
  gsap.registerPlugin(ScrollTrigger);

  gsap.to(hero, { form: 1, duration: 4.2, delay: .3, ease: 'power1.inOut' });
  gsap.to(hero, { scroll: 1, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom 25%', scrub: true } });

  var OPEN = .24;
  ScrollTrigger.create({
    trigger: chest, start: 'top 60%', end: 'bottom bottom', scrub: true,
    onUpdate: function (st) { chestAt(st.progress); }, onRefresh: function (st) { chestAt(st.progress); }
  });
  function chestAt(p) {
    var o = gsap.utils.clamp(0, 1, (p - .06) / OPEN), e = o * o * (3 - 2 * o);
    win.style.setProperty('--lid', 47 * (1 - e) + '%');
    win.style.setProperty('--side', 14 * (1 - e) + '%');
    $('#chest-bar').style.transform = 'translateY(' + (1 - gsap.utils.clamp(0, 1, (o - .7) / .3)) * 101 + '%)';
    var x = gsap.utils.interpolate(FROM, TO, gsap.utils.clamp(0, 1, (p - .06 - OPEN) / .66));
    panTo(x);
    var best = spots.reduce(function (a, b) { return Math.abs(b.dataset.x - x) < Math.abs(a.dataset.x - x) ? b : a; });
    if (best !== chestAt.last) { chestAt.last = best; show(best); }
  }

  gsap.fromTo('.written', { '--w': '0%' }, { '--w': '114%', ease: 'none', scrollTrigger: { trigger: '.written', start: 'top 82%', end: 'center 42%', scrub: .6 } });
  $$('.burner img').forEach(function (im) {
    gsap.fromTo(im, { scale: 1.22 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: im, start: 'top bottom', end: 'bottom 55%', scrub: true } });
  });
  gsap.fromTo('#sticker-ring', { rotation: -70 }, { rotation: 60, ease: 'none', transformOrigin: '50% 50%', scrollTrigger: { trigger: '#contact', start: 'top bottom', end: 'bottom top', scrub: 1 } });
  gsap.fromTo('#paper-print', { y: -60 }, { y: 60, ease: 'none', scrollTrigger: { trigger: '#contact', start: 'top bottom', end: 'bottom top', scrub: true } });
  addEventListener('load', function () { ScrollTrigger.refresh(); });
})();
