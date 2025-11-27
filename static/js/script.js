let allRoutesData = [];
const routeLayers = {};
let streetViewPanorama;
// --- Coordenadas actualizadas al centro de Teziutlán ---
const teziutlanCenter = [19.8160, -97.3585];
const map = L.map('map', { zoomControl: false }).setView(teziutlanCenter, 14);

L.control.zoom({ position: 'topright' }).addTo(map);
let currentFilterType = 'Todas';
let highlightMarker = null;

const IS_LOGGED_IN = document.body.dataset.isLoggedIn === 'true';

// Esta función es requerida por el script de Google Maps para evitar errores
function initMap() {}

const tileLayers = {
    google: L.tileLayer('http://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',{ maxZoom: 20, subdomains:['mt0','mt1','mt2','mt3'], attribution: 'Map data &copy; Google' }),
    osm: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }),
    dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19, attribution: '&copy; CartoDB' })
};
tileLayers.google.addTo(map);

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => { if (container.contains(toast)) { container.removeChild(toast); } }, 300);
    }, 5000);
}

document.addEventListener('DOMContentLoaded', () => {
    
    // --- CÓDIGO DEL MENSAJE DE BIENVENIDA RESTAURADO ---
    if (!sessionStorage.getItem('welcomePopupShown')) {
        const mainContainer = document.querySelector('.main-container');
        if(mainContainer){
            const popup = document.createElement('div');
            popup.className = 'welcome-popup';
            popup.innerHTML = `
                <button class="popup-close-btn">&times;</button>
                <h3>¡Bienvenido a Tecno-Rutas!</h3>
                <p>Explora todas las rutas en el mapa. Usa los filtros o el buscador para encontrar una ruta específica.</p>
            `;
            mainContainer.appendChild(popup);
            
            const hidePopup = () => {
                popup.classList.remove('show');
                setTimeout(() => {
                    if(popup.parentElement) {
                        popup.parentElement.removeChild(popup);
                    }
                }, 500);
            };

            setTimeout(() => {
                popup.classList.add('show');
            }, 500);

            popup.querySelector('.popup-close-btn').addEventListener('click', hidePopup);
            sessionStorage.setItem('welcomePopupShown', 'true');
        }
    }
    // --- FIN DEL CÓDIGO RESTAURADO ---

    document.getElementById('close-panel-btn').addEventListener('click', hideStopInfoPanel);
    map.on('click', () => {
        hideStopInfoPanel();
        if (highlightMarker) {
            map.removeLayer(highlightMarker);
            highlightMarker = null;
        }
    });

    fetchTiposTransporte();
    fetchAllRoutes();
    document.getElementById('searchInput').addEventListener('input', filterAndDisplay);

    const themeToggleButton = document.getElementById('theme-toggle-btn');
    const mapToggleButton = document.getElementById('map-toggle-btn');
    const locateButton = document.getElementById('locate-btn');
    const resetViewButton = document.getElementById('reset-view-btn');
    const iconSun = document.getElementById('icon-sun');
    const iconMoon = document.getElementById('icon-moon');
    const iconGoogle = document.getElementById('icon-google');
    const iconOsm = document.getElementById('icon-osm');
    let currentMapLayer = 'google';

    function applyTheme(theme) {
        document.body.className = theme === 'dark' ? 'dark-mode' : '';
        iconSun.style.display = theme === 'dark' ? 'block' : 'none';
        iconMoon.style.display = theme === 'dark' ? 'none' : 'block';

        Object.values(tileLayers).forEach(layer => {
            if (map.hasLayer(layer)) map.removeLayer(layer);
        });

        if (theme === 'dark') {
            map.addLayer(tileLayers.dark);
            mapToggleButton.disabled = true;
        } else {
            map.addLayer(tileLayers[currentMapLayer]);
            mapToggleButton.disabled = false;
        }
    }

    themeToggleButton.addEventListener('click', () => {
        let currentTheme = localStorage.getItem('theme') || 'light';
        let newTheme = currentTheme === 'light' ? 'dark' : 'light';
        localStorage.setItem('theme', newTheme);
        applyTheme(newTheme);
    });

    mapToggleButton.addEventListener('click', () => {
        if (document.body.classList.contains('dark-mode')) return;

        if (currentMapLayer === 'google') {
            map.removeLayer(tileLayers.google); map.addLayer(tileLayers.osm);
            currentMapLayer = 'osm';
            iconGoogle.style.display = 'none'; iconOsm.style.display = 'block';
        } else {
            map.removeLayer(tileLayers.osm); map.addLayer(tileLayers.google);
            currentMapLayer = 'google';
            iconGoogle.style.display = 'block'; iconOsm.style.display = 'none';
        }
    });

    locateButton.addEventListener('click', () => {
        if (window.isSecureContext === false && window.location.hostname !== "localhost") {
            showToast("La geolocalización solo funciona en sitios seguros (https) o en localhost.", 'error');
            return;
        }
        map.locate({ setView: true, maxZoom: 16 });
    });

    let userLocationMarker = null;
    map.on('locationfound', function(e) {
        if (userLocationMarker) map.removeLayer(userLocationMarker);
        const userIcon = L.divIcon({
            html: '<svg viewBox="0 0 24 24" style="width:24px; height:24px; fill:#007bff; stroke:#fff; stroke-width:2px; filter: drop-shadow(0 1px 3px rgba(0,0,0,0.5));"><circle cx="12" cy="12" r="8"/></svg>',
            className: '', iconSize: [24, 24]
        });
        userLocationMarker = L.marker(e.latlng, { icon: userIcon }).addTo(map).bindPopup("¡Estás aquí!").openPopup();
    });

    map.on('locationerror', function(e) {
        let message = `Error: ${e.message}`;
        switch(e.code) {
            case 1: message = "Permiso de geolocalización denegado."; break;
            case 2: message = "La información de ubicación no está disponible."; break;
            case 3: message = "Se agotó el tiempo de espera."; break;
        }
        showToast(message, 'error');
    });

    resetViewButton.addEventListener('click', () => {
        map.flyTo(teziutlanCenter, 14);
    });

    const savedTheme = localStorage.getItem('theme') || 'light';
    applyTheme(savedTheme);
});

function fetchTiposTransporte() {
    fetch('/api/tipos_transporte').then(r => r.json()).then(tipos => {
        const c = document.getElementById('route-tabs-container');
        c.innerHTML = '';
        
        const favBtn = document.createElement('button');
        favBtn.className = 'tab-link';
        favBtn.innerHTML = `<svg class="star-icon" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>`;
        favBtn.onclick = (e) => showTab(e.currentTarget, 'favoritas');
        c.appendChild(favBtn);

        const allBtn = document.createElement('button');
        allBtn.className = 'tab-link active';
        allBtn.textContent = 'Todas';
        allBtn.onclick = (e) => showTab(e.currentTarget, 'todas');
        c.appendChild(allBtn);

        tipos.forEach(t => { 
            const id = t.nombre.toLowerCase().replace(/\s/g,'');
            const btn = document.createElement('button');
            btn.className = 'tab-link';
            btn.textContent = t.nombre;
            btn.onclick = (e) => showTab(e.currentTarget, id, t.nombre);
            c.appendChild(btn);
        });
    });
}

function fetchAllRoutes() {
    fetch('/api/rutas').then(r => r.json()).then(rutas => {
        allRoutesData = rutas;
        const searchResultsContainer = document.getElementById('searchResults');
        
        let cardsHtml = rutas.length > 0 ? rutas.map(createRouteCard).join('') : '';
        searchResultsContainer.innerHTML = `
            <div class="info-card login-required" style="display: none;"><p>Debes <a href="/login">iniciar sesión</a> para ver tus favoritos.</p></div>
            <div class="info-card no-results" style="display: none;"><p>No se encontraron rutas que coincidan.</p></div>
            ${cardsHtml}
        `;
        
        rutas.forEach(r => { routeLayers[r.id] = createRouteLayer(r); });
        
        filterAndDisplay(); 
    });
}

function createRouteCard(ruta) {
    const tipoId = ruta.tipo_transporte_nombre.toLowerCase().replace(/\s/g, '');
    const esFavorito = ruta.es_favorito ? 'active' : '';

    const inicioRuta = ruta.trayectos.ida.find(p => p.es_base) || ruta.trayectos.ida[0];
    const finRuta = ruta.trayectos.ida[ruta.trayectos.ida.length - 1];
    let trayectoSwitchHtml = '';
    if (ruta.trayectos.regreso && ruta.trayectos.regreso.length > 0) {
        trayectoSwitchHtml = `
            <div class="trayecto-switch-container">
                <button class="trayecto-switch-btn active" onclick="switchTrayecto(event, this, ${ruta.id}, 'ida')">Ida</button>
                <button class="trayecto-switch-btn" onclick="switchTrayecto(event, this, ${ruta.id}, 'regreso')">Regreso</button>
            </div>`;
    }
    let stopsHtml = `<div class="card-content-inner">
                        ${trayectoSwitchHtml}
                        <div class="stops-list-container"><ul class="stops-list">`;
    ruta.trayectos.ida.slice(0, 6).forEach(stop => {
        stopsHtml += `<li><b>${stop.es_base ? 'Base: ' : ''}</b>${stop.nombre}</li>`;
    });
    stopsHtml += '</ul></div>';
    if (ruta.trayectos.ida.length > 6) {
        stopsHtml += `<a href="/ruta/${ruta.id}" class="more-link">Ver más...</a>`;
    }
    stopsHtml += `<div class="card-footer-info">
                    <span><strong>Tarifa General:</strong> $${ruta.precio_minimo.toFixed(2)} - $${ruta.precio_maximo.toFixed(2)}</span>
                    <span><strong>Frecuencia:</strong> Aprox. ${ruta.frecuencia} min</span>
                    <hr class="footer-divider">
                    <span><strong>Origen:</strong> ${inicioRuta ? inicioRuta.nombre : 'No definido'}</span>
                    <span><strong>Destino:</strong> ${finRuta ? finRuta.nombre : 'No definido'}</span>
                </div></div>`;

    return `<div class="result-card" data-route-id="${ruta.id}" data-route-type="${tipoId}" data-is-favorite="${ruta.es_favorito}" style="--route-color: ${ruta.color};">
            <div class="card-header" onclick="toggleCard(this, ${ruta.id})">
                <h4>${ruta.nombre}</h4>
                <div class="card-header-actions">
                    <button class="favorite-btn ${esFavorito}" onclick="toggleFavorite(event, this, ${ruta.id})">
                        <svg class="star-icon" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>
                    </button>
                    <span class="arrow">▶</span>
                </div>
            </div>
            <div class="card-content">
                ${stopsHtml}
            </div>
        </div>`;
}

async function toggleFavorite(event, button, routeId) {
    event.stopPropagation();
    
    if (!IS_LOGGED_IN) {
        const favoritesTabButton = document.querySelector('.tab-link svg.star-icon').parentElement;
        if (favoritesTabButton) {
            favoritesTabButton.click();
        }
        return;
    }
    
    try {
        const response = await fetch('/api/toggle_favorito', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ruta_id: routeId })
        });
        const result = await response.json();
        
        if (result.status === 'success') {
            const card = button.closest('.result-card');
            card.dataset.isFavorite = result.es_favorito;
            const routeData = allRoutesData.find(r => r.id == routeId);
            if (routeData) routeData.es_favorito = result.es_favorito;

            button.classList.toggle('active', result.es_favorito);
            showToast(result.message, 'success');

            if (currentFilterType === 'Favoritas') {
                filterAndDisplay();
            }
        } else {
            showToast(result.message, 'error');
        }
    } catch (error) {
        showToast('Error de conexión.', 'error');
    }
}

function createRouteLayer(ruta) {
    const layers = { ida: L.layerGroup(), regreso: L.layerGroup() };
    for (const sentido in ruta.trayectos) {
        if (!layers[sentido] || ruta.trayectos[sentido].length === 0) continue;
        const trayecto = ruta.trayectos[sentido];
        const targetLayer = layers[sentido];
        const latlngs = trayecto.map(p => [p.lat, p.lng]);
        const options = { color: ruta.color, weight: 6, opacity: 0.85 };
        if (sentido === 'regreso') options.dashArray = '8, 12';
        
        const polyline = L.polyline(latlngs, options);

        polyline.on('click', () => {
            const header = document.querySelector(`.result-card[data-route-id="${ruta.id}"] .card-header`);
            if (header && !header.classList.contains('active')) {
                toggleCard(header, ruta.id);
            }
        });
        
        polyline.addTo(targetLayer);

        L.polylineDecorator(polyline, { patterns: [{ offset: 25, repeat: 100, symbol: L.Symbol.arrowHead({ pixelSize: 15, pathOptions: { fillOpacity: 1, weight: 0, color: ruta.color }}) }] }).addTo(targetLayer);
        
        trayecto.forEach(punto => {
            const isBase = punto.es_base;
            const iconSize = isBase ? [40, 40] : [24, 24];
            const iconAnchor = isBase ? [20, 40] : [12, 12];
            const iconHtml = isBase ? `<div class="pulsing-base-icon icon-shadow"><svg viewBox="0 0 32 32" width="40" height="40"><path fill="${ruta.color}" stroke="#FFF" stroke-width="1.5" d="M16 3.5C10.21 3.5 5.5 8.21 5.5 14c0 7 10.5 17 10.5 17s10.5-10 10.5-17C26.5 8.21 21.79 3.5 16 3.5z"/><circle cx="16" cy="14" r="4" fill="#FFF"/></svg></div>` : `<svg viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="8" fill="${ruta.color}" stroke="#FFFFFF" stroke-width="3"/></svg>`;
            const icon = L.divIcon({ className: isBase ? 'custom-map-icon' : 'stop-map-icon', html: iconHtml, iconSize, iconAnchor, popupAnchor: [0, -iconAnchor[1]] });
            const marker = L.marker([punto.lat, punto.lng], { icon: icon, zIndexOffset: isBase ? 1000 : 0 });
            
            marker.on('click', (e) => {
                L.DomEvent.stopPropagation(e);

                const header = document.querySelector(`.result-card[data-route-id="${ruta.id}"] .card-header`);
                if (header && !header.classList.contains('active')) {
                    toggleCard(header, ruta.id);
                }

                if (highlightMarker) {
                    map.removeLayer(highlightMarker);
                }
                
                const highlightIcon = L.divIcon({
                    className: 'pulsing-dot-container',
                    html: `<div class="pulsing-dot"></div>`,
                    iconSize: [20, 20],
                    iconAnchor: [10, 10]
                });

                highlightMarker = L.marker([punto.lat, punto.lng], { icon: highlightIcon, zIndexOffset: 2000 }).addTo(map);

                showStopInfoPanel(punto, ruta.color);
            });
            marker.addTo(targetLayer);
        });
    }
    return layers;
}

function switchTrayecto(event, buttonElement, routeId, sentidoToShow) {
    event.stopPropagation();
    const container = buttonElement.parentElement;
    container.querySelector('.active').classList.remove('active');
    buttonElement.classList.add('active');

    const layers = routeLayers[routeId];
    const targetLayer = layers[sentidoToShow];
    const otherLayer = sentidoToShow === 'ida' ? layers.regreso : layers.ida;

    if (map.hasLayer(otherLayer)) map.removeLayer(otherLayer);
    if (!map.hasLayer(targetLayer)) map.addLayer(targetLayer);
    
    if (targetLayer && targetLayer.getLayers().length > 0) {
        const bounds = targetLayer.getBounds();
        if(bounds.isValid()) {
            map.flyTo(bounds.getCenter(), 15);
        }
    }
}

function toggleCard(header, routeId) {
    const content = header.nextElementSibling;
    const isCurrentlyActive = header.classList.contains('active');
    
    document.querySelectorAll('.card-header.active').forEach(activeHeader => {
        if (activeHeader !== header) {
            activeHeader.classList.remove('active');
            activeHeader.nextElementSibling.style.maxHeight = null;
        }
    });

    Object.values(routeLayers).forEach(layers => {
        if (map.hasLayer(layers.ida)) map.removeLayer(layers.ida);
        if (map.hasLayer(layers.regreso)) map.removeLayer(layers.regreso);
    });
    
    if (!isCurrentlyActive) {
        header.classList.add('active');
        content.style.maxHeight = content.scrollHeight + "px";
        
        const layers = routeLayers[routeId];
        const routeData = allRoutesData.find(r => r.id == routeId);

        if (layers && layers.ida && layers.ida.getLayers().length > 0) {
            map.addLayer(layers.ida);
            
            if (routeData && routeData.trayectos.ida && routeData.trayectos.ida.length > 0) {
                const middleIndex = Math.floor(routeData.trayectos.ida.length / 2);
                const middlePoint = routeData.trayectos.ida[middleIndex];
                const pointLatLng = [middlePoint.lat, middlePoint.lng];
                
                let zoomLevel = 15;
                if (routeData.trayectos.ida.length > 20) {
                    zoomLevel = 14;
                }
                
                map.flyTo(pointLatLng, zoomLevel);

            } else {
                const bounds = layers.ida.getBounds();
                if(bounds.isValid()){
                     map.flyTo(bounds.getCenter(), 15);
                }
            }
        }
    } else {
        header.classList.remove('active');
        content.style.maxHeight = null;
        
        map.flyTo(teziutlanCenter, 14);
        
        filterAndDisplay(); 
    }
}

function showTab(clickedButton, tabId, tipoNombre) {
    const cm = { 'todas': 'var(--color-todas)', 'favoritas': '#FFD700', 'uverdes': 'var(--color-verdes)', 'ruta1': 'var(--color-ruta1)', 'ruta2': 'var(--color-ruta2)', 'ruta3': 'var(--color-ruta3)' };
    document.documentElement.style.setProperty('--color-activo', cm[tabId] || cm['todas']);
    document.querySelectorAll('.tab-link').forEach(b => b.classList.remove('active'));
    clickedButton.classList.add('active');
    currentFilterType = tipoNombre || (tabId === 'favoritas' ? 'Favoritas' : 'Todas');
    filterAndDisplay();
}

function filterAndDisplay() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    
    const loginCard = document.querySelector('.info-card.login-required');
    const noResultsCard = document.querySelector('.info-card.no-results');

    if (loginCard) loginCard.style.display = 'none';
    if (noResultsCard) noResultsCard.style.display = 'none';

    Object.values(routeLayers).forEach(layers => {
        if (map.hasLayer(layers.ida)) map.removeLayer(layers.ida);
        if (map.hasLayer(layers.regreso)) map.removeLayer(layers.regreso);
    });

    if (currentFilterType === 'Favoritas' && !IS_LOGGED_IN) {
        document.querySelectorAll('.result-card').forEach(card => card.style.display = 'none');
        if (loginCard) loginCard.style.display = 'block';
        return;
    }

    let visibleRoutesExist = false;
    document.querySelectorAll('.result-card').forEach(card => {
        const routeData = allRoutesData.find(r => r.id == card.dataset.routeId);
        if (!routeData) {
            card.style.display = 'none';
            return;
        }

        const matchesTab = (currentFilterType === 'Todas') ||
                           (currentFilterType === 'Favoritas' && routeData.es_favorito) ||
                           (routeData.tipo_transporte_nombre === currentFilterType);
        
        const matchesSearch = routeData.nombre.toLowerCase().includes(searchTerm);
        
        if (matchesTab && matchesSearch) {
            card.style.display = 'block';
            visibleRoutesExist = true;
            if (routeLayers[routeData.id]?.ida) {
                map.addLayer(routeLayers[routeData.id].ida);
            }
        } else {
            card.style.display = 'none';
        }
    });
    
    if (!visibleRoutesExist) {
        let message = 'No se encontraron rutas que coincidan.';
        if (currentFilterType === 'Favoritas' && IS_LOGGED_IN) {
            message = 'Aún no tienes rutas favoritas. ¡Añade algunas!';
        }
        if (noResultsCard) {
            noResultsCard.querySelector('p').textContent = message;
            noResultsCard.style.display = 'block';
        }
    }
}

function showStopInfoPanel(stopData, routeColor) {
    const panel = document.getElementById('stop-info-panel');
    const stopNameEl = document.getElementById('stop-name-panel');
    const panoEl = document.getElementById('street-view-pano');
    
    stopNameEl.textContent = stopData.nombre;
    panel.style.borderLeft = `4px solid ${routeColor}`;
    panel.classList.add('show');
    
    if (typeof google !== 'undefined' && google.maps) {
        if (!streetViewPanorama) {
            streetViewPanorama = new google.maps.StreetViewPanorama(panoEl, {
                disableDefaultUI: true, enableCloseButton: false, addressControl: false, linksControl: false
            });
        }
        streetViewPanorama.setPosition({ lat: stopData.lat, lng: stopData.lng });
        panoEl.style.filter = ''; 
    } else {
        panoEl.innerHTML = "<p style='text-align:center; padding: 20px;'>No se pudo cargar Google Street View.</p>";
        panoEl.style.filter = 'invert(1)'; 
    }
}

function hideStopInfoPanel() {
    const panel = document.getElementById('stop-info-panel');
    panel.classList.remove('show');
    if (highlightMarker) {
        map.removeLayer(highlightMarker);
        highlightMarker = null;
    }
}