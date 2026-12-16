const montosInput = document.getElementById('montosInput');
const modoPrueba = document.getElementById('modoPrueba');
const estadoBox = document.getElementById('estadoBox');
const listaMontos = document.getElementById('listaMontos');
const conceptoSelect = document.getElementById('conceptoSelect');
const nuevoConceptoBox = document.getElementById('nuevoConceptoBox');
const nuevoConceptoInput = document.getElementById('nuevoConceptoInput');

const CONCEPTOS_DEFAULT = ['Servicios'];

// Detecta formato EE.UU. ($450,000.00), argentino ($450.000,00) o plano (450000)
function normalizarMonto(raw) {
  let s = raw.replace(/[^\d.,]/g, '').trim();
  if (!s) return NaN;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');

  if (lastDot > -1 && lastComma > -1) {
    // El separador decimal es el que aparece más a la derecha
    if (lastDot > lastComma) {
      s = s.replace(/,/g, ''); // Formato US: 450,000.00 -> 450000.00
    } else {
      s = s.replace(/\./g, '').replace(',', '.'); // Formato AR: 450.000,00 -> 450000.00
    }
  } else if (lastComma > -1) {
    // Solo hay comas: si tiene 2 dígitos después es decimal, sino es separador de miles
    const partes = s.split(',');
    if (partes.length === 2 && partes[1].length <= 2) {
      s = s.replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (lastDot > -1) {
    // Solo hay puntos: si tiene más de un punto o 3 dígitos al final, es separador de miles
    const partes = s.split('.');
    if (partes.length > 2 || (partes.length === 2 && partes[1].length === 3)) {
      s = s.replace(/\./g, '');
    }
  }

  return parseFloat(s);
}

function renderConceptos(lista, seleccionado) {
  const conceptos = (lista && lista.length > 0) ? lista : CONCEPTOS_DEFAULT;
  conceptoSelect.innerHTML = conceptos
    .map(c => `<option value="${c}" ${c === seleccionado ? 'selected' : ''}>${c}</option>`)
    .join('');
}

function renderEstado() {
  chrome.storage.local.get(['colaFacturas', 'indiceActual', 'modoPrueba', 'listaConceptos', 'conceptoActivo'], (data) => {
    const cola = data.colaFacturas || [];
    const idx = data.indiceActual || 0;
    modoPrueba.checked = Boolean(data.modoPrueba);
    renderConceptos(data.listaConceptos, data.conceptoActivo || 'Servicios');

    if (cola.length === 0) {
      estadoBox.style.display = 'none';
      listaMontos.innerHTML = '';
      return;
    }

    estadoBox.style.display = 'block';
    if (idx < cola.length) {
      estadoBox.innerHTML = `Próxima: <b>Factura #${idx + 1} de ${cola.length}</b> ($${cola[idx]})<br><small>Concepto: ${conceptoSelect.value}</small>`;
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

// Gestión de conceptos personalizados
document.getElementById('toggleNuevoBtn').addEventListener('click', () => {
  nuevoConceptoBox.style.display = nuevoConceptoBox.style.display === 'flex' ? 'none' : 'flex';
  nuevoConceptoInput.focus();
});

document.getElementById('guardarConceptoBtn').addEventListener('click', () => {
  const nuevo = nuevoConceptoInput.value.trim();
  if (!nuevo) return;
  chrome.storage.local.get(['listaConceptos'], (data) => {
    const lista = data.listaConceptos || [...CONCEPTOS_DEFAULT];
    if (!lista.includes(nuevo)) lista.push(nuevo);
    chrome.storage.local.set({ listaConceptos: lista, conceptoActivo: nuevo }, () => {
      nuevoConceptoInput.value = '';
      nuevoConceptoBox.style.display = 'none';
      renderEstado();
    });
  });
});

document.getElementById('borrarConceptoBtn').addEventListener('click', () => {
  const actual = conceptoSelect.value;
  if (actual === 'Servicios') return; // Mantiene el base
  chrome.storage.local.get(['listaConceptos'], (data) => {
    const lista = (data.listaConceptos || [...CONCEPTOS_DEFAULT]).filter(c => c !== actual);
    chrome.storage.local.set({ listaConceptos: lista, conceptoActivo: lista[0] || 'Servicios' }, renderEstado);
  });
});

conceptoSelect.addEventListener('change', () => {
  chrome.storage.local.set({ conceptoActivo: conceptoSelect.value }, renderEstado);
});

document.getElementById('cargarBtn').addEventListener('click', () => {
  const lineas = montosInput.value
    .split(/\r?\n/)
    .map(normalizarMonto)
    .filter(n => !isNaN(n) && n > 0)
    .map(n => n.toFixed(2));

  if (lineas.length === 0) {
    alert('Pegá al menos un monto numérico válido.');
    return;
  }

  chrome.storage.local.set({
    colaFacturas: lineas,
    indiceActual: 0,
    modoPrueba: modoPrueba.checked,
    conceptoActivo: conceptoSelect.value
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
