(function () {
    const url = window.location.href;
  
    function seleccionarOpcion(selectEl, valorPreferido, textoParcial) {
      if (!selectEl) return false;
      // 1. Intentar por valor exacto
      for (const opt of selectEl.options) {
        if (valorPreferido && opt.value === valorPreferido) {
          selectEl.value = opt.value;
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }
      }
      // 2. Intentar por texto visible
      if (textoParcial) {
        const buscado = textoParcial.toLowerCase();
        for (const opt of selectEl.options) {
          if (opt.text.toLowerCase().includes(buscado)) {
            selectEl.value = opt.value;
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          }
        }
      }
      return false;
    }
  
    function mostrarBanner(texto, color = '#0284c7') {
      let banner = document.getElementById('arca-helper-banner');
      if (!banner) {
        banner = document.createElement('div');
        banner.id = 'arca-helper-banner';
        banner.style.cssText = `position:fixed;bottom:16px;right:16px;z-index:99999;background:${color};color:#fff;padding:12px 16px;border-radius:8px;font-family:sans-serif;font-size:13px;box-shadow:0 4px 12px rgba(0,0,0,0.25);max-width:340px;`;
        document.body.appendChild(banner);
      }
      banner.style.background = color;
      banner.innerHTML = texto;
    }
  
    chrome.storage.local.get(['colaFacturas', 'indiceActual', 'modoPrueba'], (data) => {
      const cola = data.colaFacturas || [];
      const idx = data.indiceActual || 0;
      const modoPrueba = Boolean(data.modoPrueba);
  
      if (cola.length === 0 || idx >= cola.length) return;
      const montoActual = cola[idx];
  
      // PANTALLA 0: Puntos de Venta y Tipo de Comprobante
      if (url.includes('buscarPtosVtas.do')) {
        const selPto = document.getElementById('puntodeventa');
        const selTipo = document.getElementById('universocomprobante');
  
        if (selPto && selPto.value !== '1') {
          seleccionarOpcion(selPto, '1', '00001');
        }
  
        // Esperamos 600ms por si ARCA recarga el combo de Tipo de Comprobante vía AJAX
        setTimeout(() => {
          seleccionarOpcion(selTipo, '2', 'Factura C');
          mostrarBanner(`<b>Factura #${idx + 1}/${cola.length} ($${montoActual})</b><br>Punto de venta y Factura C seleccionados. Revisá y apretá <b>Continuar &gt;</b>.`);
        }, 600);
      }
  
      // PASO 1: Datos de Emisión
      if (url.includes('genComDatosEmisor.do')) {
        const selConcepto = document.getElementById('idconcepto');
        // En ARCA: val "2" suele ser "Servicios" y val "3" "Productos y Servicios"
        seleccionarOpcion(selConcepto, '2', 'Servicios');
        mostrarBanner(`<b>Paso 1/4 — Factura #${idx + 1}/${cola.length} ($${montoActual})</b><br>Concepto "Servicios" seleccionado. Revisá fechas y apretá <b>Continuar &gt;</b>.`);
      }
  
      // PASO 2: Datos del Receptor
      if (url.includes('genComDatosReceptor.do')) {
        const selIva = document.getElementById('idivareceptor');
        seleccionarOpcion(selIva, '5', 'Consumidor Final');
  
        setTimeout(() => {
          const chkCtaCte = document.getElementById('formadepago4');
          if (chkCtaCte && !chkCtaCte.checked) {
            chkCtaCte.click();
          }
          mostrarBanner(`<b>Paso 2/4 — Factura #${idx + 1}/${cola.length} ($${montoActual})</b><br>Consumidor Final + Cuenta Corriente marcados. Apretá <b>Continuar &gt;</b>.`);
        }, 400);
      }
  
      // PASO 3: Datos de la Operación
      if (url.includes('genComDatosOperacion.do')) {
        const desc = document.getElementById('detalle_descripcion1');
        const medida = document.getElementById('detalle_medida1');
        const precio = document.getElementById('detalle_precio1');
        const bonif = document.getElementById('detalle_importe_bonificacion1');
  
        if (desc) {
          desc.value = 'Servicios';
          desc.dispatchEvent(new Event('change', { bubbles: true }));
        }
  
        seleccionarOpcion(medida, '98', 'otras unidades');
  
        if (precio) {
          precio.value = montoActual;
          precio.dispatchEvent(new Event('change', { bubbles: true }));
          precio.dispatchEvent(new Event('blur', { bubbles: true }));
        }
  
        if (bonif && modoPrueba) {
          bonif.value = montoActual;
          bonif.dispatchEvent(new Event('change', { bubbles: true }));
          bonif.dispatchEvent(new Event('blur', { bubbles: true }));
        }
  
        mostrarBanner(`<b>Paso 3/4 — Factura #${idx + 1}/${cola.length} ($${montoActual})</b><br>Datos cargados${modoPrueba ? ' (MODO SIMULACIÓN $0)' : ''}. Revisá el subtotal y apretá <b>Continuar &gt;</b>.`);
      }
  
      // PASO 4: Resumen de Datos (FRENO MANUAL OBLIGATORIO)
      if (url.includes('genComResumenDatos.do')) {
        mostrarBanner(
          `<b>⚠️ Paso 4/4 — Revisión Final (${idx + 1}/${cola.length})</b><br>Verificá los datos en pantalla y apretá <b>Confirmar Datos...</b> manualmente.<br><small>La cola avanzará automáticamente a la factura #${idx + 2} al confirmar.</small>`,
          '#b45309'
        );
  
        // Cuando ella haga clic manual en "Confirmar Datos...", marcamos esta factura como completada
        const btnConfirmar = document.getElementById('btngenerar');
        if (btnConfirmar) {
          btnConfirmar.addEventListener('click', () => {
            chrome.storage.local.set({ indiceActual: idx + 1 });
          });
        }
      }
    });
  })();