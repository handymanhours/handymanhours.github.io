(function () {
  var PW = 612, PH = 792;
  var FIELDS = [
    { name: 'member_signature', page: 7, rect: [51.8, 548.2, 381.8, 570.2], ph: 'Sign here' },
    { name: 'member_print_name', page: 7, rect: [171.3, 571.2, 292.3, 586.9] },
    { name: 'member_date', page: 7, rect: [335.0, 571.2, 426.0, 586.9] },
    { name: 'cancel_p9_date', page: 8, rect: [65.3, 408.9, 265.3, 428.9] },
    { name: 'cancel_p9_signature', page: 8, rect: [65.3, 440.9, 395.3, 462.9], ph: 'Sign here' },
    { name: 'cancel_p9_print_name', page: 8, rect: [110.1, 482.7, 254.1, 498.4] },
    { name: 'cancel_p9_service_address', page: 8, rect: [308.1, 482.7, 479.1, 498.4] },
    { name: 'cancel_p10_date', page: 9, rect: [65.3, 408.9, 265.3, 428.9] },
    { name: 'cancel_p10_signature', page: 9, rect: [65.3, 440.9, 395.3, 462.9], ph: 'Sign here' },
    { name: 'cancel_p10_print_name', page: 9, rect: [110.1, 482.7, 254.1, 498.4] },
    { name: 'cancel_p10_service_address', page: 9, rect: [308.1, 482.7, 479.1, 498.4] }
  ];
  var container = document.getElementById('pdfPages');
  var scroller = document.getElementById('pdfScroll');
  var dlBtn = document.getElementById('dlSigned');
  if (!container || typeof pdfjsLib === 'undefined') return;
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';

  pdfjsLib.getDocument('membership-agreement.pdf').promise.then(function (pdf) {
    container.innerHTML = '';
    var chain = Promise.resolve();
    for (var p = 1; p <= pdf.numPages; p++) {
      (function (pageNum) {
        chain = chain.then(function () {
          return pdf.getPage(pageNum).then(function (page) { renderPage(page, pageNum); });
        });
      })(p);
    }
    return chain;
  }).catch(function () {
    container.innerHTML = '<p class="pdf-loading">The agreement could not load here. <a href="membership-agreement.pdf" style="color:#fff;text-decoration:underline;">Open the PDF directly.</a></p>';
  });

  function renderPage(page, pageNum) {
    var base = page.getViewport({ scale: 1 });
    var avail = Math.min(scroller.clientWidth - 28, 600);
    var scale = avail / base.width;
    var cssW = Math.round(base.width * scale), cssH = Math.round(base.height * scale);
    var viewport = page.getViewport({ scale: scale * 2 });
    var holder = document.createElement('div');
    holder.className = 'pdf-page';
    holder.style.width = cssW + 'px';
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
