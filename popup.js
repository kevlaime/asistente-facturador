const montosInput = document.getElementById('montosInput');
const modoPrueba = document.getElementById('modoPrueba');
const estadoBox = document.getElementById('estadoBox');
const listaMontos = document.getElementById('listaMontos');

function renderEstado() {
  chrome.storage.local.get(['colaFacturas', 'indiceActual', 'modoPrueba'], (data) => {
    const cola = data.colaFacturas || [];
    const idx = data.indiceActual || 0;
    modoPrueba.checked = Boolean(data.modoPrueba);

    if (cola.length === 0) {
      estadoBox.style.display = 'none';
      listaMontos.innerHTML = '';
      return;
    }

    estadoBox.style.display = 'block';
    if (idx < cola.length) {
      estadoBox.innerHTML = `Próxima a cargar: <b>Factura #${idx + 1} de ${cola.length}</b> ($${cola[idx]})`;
    } else {
      estadoBox.innerHTML = `<b>¡Cola completada!</b> (${cola.length} facturas cargadas)`;
    }

    listaMontos.innerHTML = cola.map((m, i) => {
      const clase = i < idx ? 'done' : (i === idx ? 'active' : '');
      const tag = i < idx ? '✓' : (i === idx ? '▶ Actual' : '');
      return `<div class="item ${clase}"><span>#${i + 1} — $${m}</span><span>${tag}</span></div>`;
    }).join('');
  });
}

document.getElementById('cargarBtn').addEventListener('click', () => {
  const lineas = montosInput.value
    .split(/\r?\n/)
    .map(l => l.replace(/\$/g, '').replace(/\./g, '').replace(',', '.').trim())
    .filter(l => l !== '' && !isNaN(parseFloat(l)) && parseFloat(l) > 0)
    .map(l => parseFloat(l).toFixed(2));

  if (lineas.length === 0) {
    alert('Pegá al menos un monto numérico válido.');
    return;
  }

  chrome.storage.local.set({
    colaFacturas: lineas,
    indiceActual: 0,
    modoPrueba: modoPrueba.checked
  }, () => {
    renderEstado();
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.url?.includes('fe.afip.gob.ar/rcel')) {
        chrome.tabs.reload(tabs[0].id);
      }
    });
  });
});

modoPrueba.addEventListener('change', () => {
  chrome.storage.local.set({ modoPrueba: modoPrueba.checked });
});

document.getElementById('siguienteBtn').addEventListener('click', () => {
  chrome.storage.local.get(['colaFacturas', 'indiceActual'], (data) => {
    const cola = data.colaFacturas || [];
    const idx = Math.min((data.indiceActual || 0) + 1, cola.length);
    chrome.storage.local.set({ indiceActual: idx }, renderEstado);
  });
});

document.getElementById('limpiarBtn').addEventListener('click', () => {
  chrome.storage.local.remove(['colaFacturas', 'indiceActual'], () => {
    montosInput.value = '';
    renderEstado();
  });
});

renderEstado();