(function () {
  var PW = 612, PH = 792;
  var SHOW_PAGES = 8; // The Notice of Cancellation copies (pages 9-10) are only in the downloadable PDF.
  var FIELDS = [
    { name: 'init_key_terms', page: 0, rect: [401.6, 512.6, 451.1, 529.1], ph: 'Initial' },
    { name: 'init_s12_1', page: 7, rect: [52.1, 366.4, 101.6, 382.9], ph: 'Initial' },
    { name: 'init_s12_2', page: 7, rect: [52.1, 389.6, 101.6, 405.4], ph: 'Initial' },
    { name: 'init_s12_3', page: 7, rect: [52.1, 426.4, 101.6, 442.9], ph: 'Initial' },
    { name: 'init_s12_4', page: 7, rect: [52.1, 463.1, 101.6, 479.6], ph: 'Initial' },
    { name: 'member_signature', page: 7, rect: [51.8, 548.2, 381.8, 570.2], ph: 'Sign here' },
    { name: 'member_print_name', page: 7, rect: [171.3, 571.2, 292.3, 586.9] },
    { name: 'member_date', page: 7, rect: [335.0, 571.2, 426.0, 586.9] }
  ];
  var container = document.getElementById('pdfPages');
  var scroller = document.getElementById('pdfScroll');
  var dlBtn = document.getElementById('dlSigned');
  if (!container || typeof pdfjsLib === 'undefined') return;
  if (window.innerWidth < 860) return; // Phones use the downloadable PDF instead of the viewer.
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';

  var pdfDoc = null;
  var zoomMode = (window.innerWidth < 560) ? 'big' : 'fit';

  pdfjsLib.getDocument('membership-agreement.pdf').promise.then(function (pdf) {
    pdfDoc = pdf;
    markZoomButtons();
    renderAll();
  }).catch(function () {
    container.innerHTML = '<p class="pdf-loading">The agreement could not load here. <a href="membership-agreement.pdf">Open the PDF directly.</a></p>';
  });

  function markZoomButtons() {
    var f = document.getElementById('zoomFit'), b = document.getElementById('zoomBig');
    if (f) f.classList.toggle('on', zoomMode === 'fit');
    if (b) b.classList.toggle('on', zoomMode === 'big');
  }

  function renderAll() {
    if (!pdfDoc) return;
    var saved = {};
    document.querySelectorAll('.pdf-field').forEach(function (inp) { saved[inp.dataset.field] = inp.value; });
    container.innerHTML = '';
    var zf = (zoomMode === 'big') ? 1.75 : 1;
    var chain = Promise.resolve();
    var last = Math.min(SHOW_PAGES, pdfDoc.numPages);
    for (var p = 1; p <= last; p++) {
      (function (pageNum) {
        chain = chain.then(function () {
          return pdfDoc.getPage(pageNum).then(function (page) { renderPage(page, pageNum, zf); });
        });
      })(p);
    }
    chain.then(function () {
      document.querySelectorAll('.pdf-field').forEach(function (inp) {
        if (saved[inp.dataset.field]) inp.value = saved[inp.dataset.field];
      });
      refreshDl();
    });
  }

  var zfBtn = document.getElementById('zoomFit'), zbBtn = document.getElementById('zoomBig');
  if (zfBtn) zfBtn.addEventListener('click', function () { zoomMode = 'fit'; markZoomButtons(); renderAll(); });
  if (zbBtn) zbBtn.addEventListener('click', function () { zoomMode = 'big'; markZoomButtons(); renderAll(); });

  function renderPage(page, pageNum, zf) {
    var base = page.getViewport({ scale: 1 });
    var avail = Math.min(scroller.clientWidth - 28, 600) * (zf || 1);
    var scale = avail / base.width;
    var cssW = Math.round(base.width * scale), cssH = Math.round(base.height * scale);
    var viewport = page.getViewport({ scale: scale * 2 });
    var holder = document.createElement('div');
    holder.className = 'pdf-page';
    holder.style.width = cssW + 'px';
    holder.style.margin = (cssW <= scroller.clientWidth - 28) ? '0 auto 14px' : '0 0 14px';
    holder.style.height = cssH + 'px';
    var canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    holder.appendChild(canvas);
    container.appendChild(holder);
    page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport });
    FIELDS.forEach(function (f) {
      if (f.page !== pageNum - 1) return;
      var inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'pdf-field';
      inp.dataset.field = f.name;
      if (f.ph) inp.placeholder = f.ph;
      inp.style.left = (f.rect[0] / PW * 100) + '%';
      inp.style.top = (f.rect[1] / PH * 100) + '%';
      inp.style.width = ((f.rect[2] - f.rect[0]) / PW * 100) + '%';
      inp.style.height = ((f.rect[3] - f.rect[1]) / PH * 100) + '%';
      holder.appendChild(inp);
    });
  }

  function sigInput() { return document.querySelector('[data-field="member_signature"]'); }
  function refreshDl() {
    var s = sigInput();
    if (dlBtn) dlBtn.disabled = !(s && s.value.trim());
  }
  document.addEventListener('input', function (e) {
    if (e.target.classList && e.target.classList.contains('pdf-field')) {
      if (e.target.dataset.field === 'member_signature') {
        var pn = document.querySelector('[data-field="member_print_name"]');
        if (pn && !pn.value) pn.value = e.target.value;
      }
      refreshDl();
    }
    if (e.target.id === 'sig-name') {
      var s = sigInput();
      if (s && !s.value) { s.value = e.target.value; refreshDl(); }
    }
  });

  if (dlBtn) dlBtn.addEventListener('click', function () {
    dlBtn.disabled = true;
    dlBtn.textContent = 'Preparing your copy...';
    fetch('membership-agreement.pdf').then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
      return PDFLib.PDFDocument.load(buf).then(function (doc) {
        var form = doc.getForm();
        document.querySelectorAll('.pdf-field').forEach(function (inp) {
          if (!inp.value) return;
          try { form.getTextField(inp.dataset.field).setText(inp.value); } catch (err) {}
        });
        return doc.save();
      });
    }).then(function (bytes) {
      var blob = new Blob([bytes], { type: 'application/pdf' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'handyman-hours-membership-agreement-signed.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      dlBtn.textContent = 'Download Signed Copy (PDF)';
      refreshDl();
    }).catch(function () {
      dlBtn.textContent = 'Download Signed Copy (PDF)';
      refreshDl();
    });
  });
})();
