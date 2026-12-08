
// App State â€” STORES_DATA sempre vem do data.js (nunca salvo completo no localStorage)
// Apenas atualizações leves (lastVisit, currentStatus) são persistidas em hr_store_updates
// Fallbacks seguros caso o data.js falhe ao carregar
if (typeof PRODUCTS_DATA === 'undefined') {
    window.PRODUCTS_DATA = [];
    console.warn("PRODUCTS_DATA não encontrado. data.js falhou ao carregar?");
}
if (typeof STORES_DATA === 'undefined') {
    window.STORES_DATA = [];
    console.warn("STORES_DATA não encontrado. data.js falhou ao carregar?");
}

// Debounce utils
let debounceTimeout_renderReportsTable;
window.debouncedRenderReportsTable = function() {
    clearTimeout(debounceTimeout_renderReportsTable);
    debounceTimeout_renderReportsTable = setTimeout(renderReportsTable, 300);
};

let debounceTimeout_renderHistoryViewData;
window.debouncedRenderHistoryViewData = function() {
    clearTimeout(debounceTimeout_renderHistoryViewData);
    debounceTimeout_renderHistoryViewData = setTimeout(renderHistoryViewData, 300);
};

let debounceTimeout_filterRupturesByStore;
window.debouncedFilterRupturesByStore = function() {
    clearTimeout(debounceTimeout_filterRupturesByStore);
    debounceTimeout_filterRupturesByStore = setTimeout(filterRupturesByStore, 300);
};

function generateStableId(network, name) {
    const raw = (network || 'Geral') + '-' + (name || '');
    return String(raw)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
}
function normalizeText(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function loadDataOverrides() {
    try {
        return JSON.parse(localStorage.getItem('hr_data_overrides') || 'null');
    } catch (e) {
        return null;
    }
}

function persistDataOverrides(mergedStores, mergedProducts) {
    try {
        IndexedDBHelper.set('hr_data_overrides', {
            stores: mergedStores,
            products: mergedProducts
        });
    } catch (e) {
        console.warn('Falha ao salvar overrides de dados:', e);
    }
}

function mergeDataCollections(baseProducts, baseStores, incomingProducts, incomingStores) {
    const mergedProducts = Array.isArray(baseProducts) ? [...baseProducts] : [];
    const mergedStores = Array.isArray(baseStores)
        ? baseStores.map(s => ({ ...s, productIds: Array.isArray(s.productIds) ? [...s.productIds] : [] }))
        : [];

    const productIndex = new Map();
    mergedProducts.forEach(product => {
        if (product && product.name) {
            productIndex.set(normalizeText(product.name), product);
        }
    });

    (incomingProducts || []).forEach(product => {
        const key = normalizeText(product.name);
        const existingProduct = productIndex.get(key);

        if (existingProduct) {
            if (product.network && !existingProduct.network) existingProduct.network = product.network;
            if (product.status && !existingProduct.status) existingProduct.status = product.status;
            return;
        }

        const nextId = generateStableId('', product.name);
        const newProduct = {
            id: nextId,
            name: product.name,
            network: product.network || 'Geral',
            status: product.status || 'Ativo'
        };
        mergedProducts.push(newProduct);
        productIndex.set(key, newProduct);
    });

    const storeIndex = new Map();
    mergedStores.forEach(store => {
        if (store && store.name) {
            storeIndex.set(normalizeText(store.name), store);
        }
    });

    (incomingStores || []).forEach(importedStore => {
        const key = normalizeText(importedStore.name);
        let store = storeIndex.get(key);

        if (!store) {
            const nextId = generateStableId(importedStore.network || 'Geral', importedStore.name);
            store = {
                id: nextId,
                name: importedStore.name,
                network: importedStore.network || 'Geral',
                lastVisit: null,
                status: 'pending',
                productIds: []
            };
            mergedStores.push(store);
            storeIndex.set(key, store);
        }

        if (importedStore.network && !store.network) {
            store.network = importedStore.network;
        }

        const productNames = Array.isArray(importedStore.productNames) ? importedStore.productNames : [];
        const productIds = Array.isArray(importedStore.productIds) ? importedStore.productIds : [];

        [...productIds, ...productNames].forEach(item => {
            if (typeof item === 'number') {
                if (!store.productIds.includes(item)) store.productIds.push(item);
                return;
            }

            const product = productIndex.get(normalizeText(item));
            if (product && !store.productIds.includes(product.id)) {
                store.productIds.push(product.id);
            }
        });
    });

    return { products: mergedProducts, stores: mergedStores };
}

const persistedDataOverrides = loadDataOverrides();
const initialData = persistedDataOverrides
    ? mergeDataCollections(PRODUCTS_DATA, STORES_DATA, persistedDataOverrides.products || [], persistedDataOverrides.stores || [])
    : { products: PRODUCTS_DATA, stores: STORES_DATA };

let products = initialData.products;

// Cache de fotos em memória (não persiste no localStorage e evita estouro)
// Mapa: { [visitId]: [base64, base64, ...] }
const photoCache = {};

let visits = [];
let dbLoaded = false;

// Índice loja -> suas visitas (ordenadas da mais recente para a mais antiga).
// Construído sob demanda e reaproveitado entre telas: evita varrer o array
// inteiro de visitas para cada uma das lojas toda vez que uma tela é (re)desenhada.
let _visitsByStoreIndex = null;

function invalidateVisitsIndex() {
    _visitsByStoreIndex = null;
}

function getVisitsByStoreIndex() {
    if (_visitsByStoreIndex) return _visitsByStoreIndex;
    const map = new Map();
    for (const v of visits) {
        let arr = map.get(v.storeId);
        if (!arr) { arr = []; map.set(v.storeId, arr); }
        arr.push(v);
    }
    for (const arr of map.values()) {
        arr.sort((a, b) => new Date(b.date) - new Date(a.date));
    }
    _visitsByStoreIndex = map;
    return map;
}

// Visitas de uma loja, já ordenadas da mais recente para a mais antiga.
function getStoreVisitsIndexed(storeId) {
    return getVisitsByStoreIndex().get(storeId) || [];
}

let validatedRuptures = [];
let dismissedNotifications = [];
let resolvedRupturesHistory = [];
let historyBackfillNotice = '';
let routePlans = []; // planos de rota semanal (aba "Rotas") — sincronizados com o servidor (o promotor vê os dele)
let pedidos = []; // pedidos comerciais (aba "Pedidos") — sincroniza com o servidor

// Funções auxiliares para o padrão de atualizações leves de lojas
async function loadStoreUpdates() {
    return (await IndexedDBHelper.get('hr_store_updates')) || {};
}

async function saveStoreUpdates() {
    const updates = {};
    stores.forEach(s => {
        if (s.lastVisit || s.currentStatus) {
            updates[s.id] = { lastVisit: s.lastVisit || null, currentStatus: s.currentStatus || 'pending' };
        }
    });
    try {
        await IndexedDBHelper.set('hr_store_updates', updates);
    } catch(e) {
        console.warn('Falha ao salvar atualizações de lojas:', e);
    }
}

// Aplica as coordenadas geocodificadas (store-geo.js) sobre um registro de loja,
// seguindo o mesmo padrão de "overlay" já usado para lastVisit/currentStatus.
function applyStoreGeo(store) {
    const geo = (typeof STORE_GEO_DATA !== 'undefined') ? STORE_GEO_DATA[store.id] : null;
    return geo ? { ...store, address: geo.address, lat: geo.lat, lng: geo.lng } : store;
}

async function saveAppStateLocally() {
    await saveStoreUpdates();
    try {
        await IndexedDBHelper.set('hr_visits', visits);
        await IndexedDBHelper.set('hr_validated_ruptures', validatedRuptures);
        await IndexedDBHelper.set('hr_dismissed', dismissedNotifications);
        await IndexedDBHelper.set('hr_resolved_ruptures_history', resolvedRupturesHistory);
        await IndexedDBHelper.set('hr_route_plans', routePlans);
    } catch (e) {
        console.warn('Falha ao salvar estado local:', e);
    }
}

// Persistência dos pedidos — separada do resto do estado (saveAppStateLocally/
// syncAppStateServer) pra não precisar re-sincronizar visitas/rupturas/etc. toda
// vez que um pedido é criado, editado ou excluído.
async function persistPedidos() {
    try {
        await IndexedDBHelper.set('hr_pedidos', pedidos);
    } catch (e) {
        console.warn('Falha ao salvar pedidos localmente:', e);
    }
    await syncWithServer();
}

async function syncAppStateServer() {
    await syncWithServer();
}

// ---------- Sincronização com o servidor (vários usuários ao mesmo tempo) ----------
// O que é compartilhado entre os usuários. Storage.sync() compara isto com o último
// estado recebido do servidor e envia só as diferenças (ver storage.js).
function collectSyncState() {
    const storeUpdates = {};
    stores.forEach(s => {
        if (s.lastVisit || s.currentStatus) {
            storeUpdates[s.id] = { lastVisit: s.lastVisit, currentStatus: s.currentStatus };
        }
    });
    return {
        visits,
        pedidos,
        validated_ruptures: validatedRuptures,
        resolved_history: resolvedRupturesHistory,
        dismissed: dismissedNotifications,
        store_updates: storeUpdates,
        route_plans: routePlans
    };
}

// Fotos por visita vindas do servidor. Devolve true se algo mudou na tela.
function applyPhotoMap(photoMap) {
    let changed = false;
    Object.entries(photoMap || {}).forEach(([visitId, photos]) => {
        if (JSON.stringify(photoCache[visitId] || []) !== JSON.stringify(photos)) changed = true;
        photoCache[visitId] = photos;
    });
    return changed;
}

// Adota o estado devolvido pelo servidor (já com o que os outros usuários gravaram).
function applyServerState(state) {
    visits = state.visits || [];
    invalidateVisitsIndex();
    pedidos = state.pedidos || [];
    validatedRuptures = state.validated_ruptures || [];
    resolvedRupturesHistory = state.resolved_history || [];
    dismissedNotifications = state.dismissed || [];
    if (Array.isArray(state.route_plans)) routePlans = state.route_plans;

    const storeUpdates = state.store_updates || {};
    stores = stores.map(s => {
        const upd = storeUpdates[s.id];
        return upd ? { ...s, lastVisit: upd.lastVisit, currentStatus: upd.currentStatus } : s;
    });
    // Visitas criadas pelo servidor (fotos do promotor) não passam pelo status gravado pelo
    // painel: a última visita de cada loja vem das próprias visitas
    const latestByStore = getVisitsByStoreIndex();
    let storeStatusChanged = false;
    stores.forEach(s => {
        const latest = (latestByStore.get(s.id) || [])[0];
        if (latest && latest.date && (!s.lastVisit || latest.date > s.lastVisit)) {
            s.lastVisit = latest.date;
            s.status = 'visited';
            storeStatusChanged = true;
        }
    });
    if (storeStatusChanged) checkOverdueStores();

    applyPhotoMap(state.photo_map);

    saveAppStateLocally(); // fire and forget
    persistLocalStorageJson('hr_pedidos', pedidos);
}

// ---------- Redesenho agrupado ----------
// Uma gravação pede para redesenhar a tela de vários lugares (a resposta do servidor, o fim
// da gravação, a troca de página). Os pedidos feitos no mesmo instante viram um só, que roda
// logo depois de a tela mostrar o que já mudou (ex.: a janela de visita fechada).
// 'data': só os dados da página (refreshCurrentView); 'page': a página inteira, que já
// inclui os dados.
let pendingViewRender = null; // null | 'data' | 'page'
let viewRenderScheduled = false;

function requestViewRender(kind) {
    if (kind === 'page') pendingViewRender = 'page';
    else if (!pendingViewRender) pendingViewRender = 'data';
    if (viewRenderScheduled) return;
    viewRenderScheduled = true;
    let ran = false;
    const run = () => {
        if (ran) return;
        ran = true;
        clearTimeout(fallback);
        viewRenderScheduled = false;
        const what = pendingViewRender;
        pendingViewRender = null;
        if (what === 'page') renderCurrentPageNow();
        else if (what === 'data') refreshCurrentViewNow();
    };
    // Depois do próximo quadro da tela; com a aba escondida não há quadro, então o tempo limite
    // garante que o redesenho aconteça mesmo assim
    const fallback = setTimeout(run, 150);
    requestAnimationFrame(() => setTimeout(run, 0));
}

// Página inteira de novo (o que a tela fazia logo após gravar uma visita)
function renderCurrentPageNow() {
    renderPage(currentPage || 'dashboard');
    updateStats();
    updateNotifications();
}

// Redesenha só os dados da tela atual, sem mexer nos filtros que o usuário preencheu.
function refreshCurrentView() {
    requestViewRender('data');
}

function refreshCurrentViewNow() {
    // Com visitas marcadas para exclusão, redesenhar a tabela desmarcaria tudo
    if (document.querySelector('.visit-checkbox:checked')) return;

    if (currentPage === 'dashboard') {
        renderDashboard();
        renderAttentionRanking();
        renderCriticalDelays();
        renderPedidoReminder();
    } else if (currentPage === 'reports') {
        renderReportsTable();
    } else if (currentPage === 'history') {
        renderHistoryViewData();
    } else if (currentPage === 'stores') {
        renderStorePageItems();
    } else if (currentPage === 'products') {
        renderProductsTable();
    } else if (currentPage === 'pedidos') {
        renderPedidosTable();
    } else if (currentPage === 'routes') {
        renderRoutePlanList();
    } else if (currentPage === 'myroute') {
        renderMyRouteView();
    }
    updateStats();
    if (currentPage === 'dashboard') filterRupturesByStore(); // respeita a busca por loja do painel de alertas
    updateNotifications();
}

// Envia o que este usuário alterou e traz o que os outros gravaram. É chamada após
// cada gravação, antes de cada alteração (para trabalhar sobre dados atuais) e
// periodicamente (startServerPolling). Retorna true se a tela recebeu novidades.
async function syncWithServer() {
    if (typeof Storage === 'undefined' || !Storage.isServer || safeGetItem('hr_logged_in') !== 'true') return false;
    const result = await Storage.sync(collectSyncState);
    if (!result) return false;
    if (result.changed) {
        applyServerState(result.state);
        refreshCurrentView();
    } else if (result.state && applyPhotoMap(result.state.photo_map)) {
        refreshCurrentView(); // só chegaram fotos novas (ex.: do promotor)
    }
    if (result.pending) await syncWithServer(); // algo foi alterado durante o envio: manda agora
    processPhotoOutbox(); // aproveita que há conexão para reenviar fotos pendentes
    return result.changed;
}

const SERVER_POLL_INTERVAL_MS = 60000;   // com a tela visível, busca novidades a cada minuto
const SERVER_POLL_MIN_GAP_MS = 5000;     // ao voltar para a aba, não repete se acabou de buscar
let serverPollingStarted = false;
let lastServerPollAt = 0;

function startServerPolling() {
    if (serverPollingStarted) return;
    serverPollingStarted = true;

    const poll = () => {
        if (document.visibilityState !== 'visible') return;
        if (Date.now() - lastServerPollAt < SERVER_POLL_MIN_GAP_MS) return;
        lastServerPollAt = Date.now();
        syncWithServer();
    };
    setInterval(poll, SERVER_POLL_INTERVAL_MS);
    document.addEventListener('visibilitychange', poll);
    window.addEventListener('focus', poll);
}

async function persistAppState() {
    saveAppStateLocally(); // fire and forget
    await syncAppStateServer();
}

let stores = [];

async function persistLocalStorageJson(key, value) {
    try {
        await IndexedDBHelper.set(key, value);
        return true;
    } catch (e) {
        return false;
    }
}

async function cleanPersistedDataForRemovedStores() {
    const existingStoreIds = new Set(stores.map(s => s.id));

    // SEGURANÇA: NÃO deletar visitas de lojas removidas para evitar perda de dados.
    // Apenas logar um aviso para auditoria.
    const orphanedVisits = visits.filter(v => !existingStoreIds.has(v.storeId));
    if (orphanedVisits.length > 0) {
        console.warn(`[SEGURANÇA] ${orphanedVisits.length} visitas pertencem a lojas não encontradas no data.js. Os dados foram PRESERVADOS.`);
        console.warn('[SEGURANÇA] IDs de lojas órfãs:', [...new Set(orphanedVisits.map(v => v.storeId))]);
    }

    // Limpar apenas rupturas validadas e resolvidas (dados menos críticos)
    const cleanedValidatedRuptures = validatedRuptures.filter(r => existingStoreIds.has(r.storeId));
    if (cleanedValidatedRuptures.length !== validatedRuptures.length) {
        validatedRuptures = cleanedValidatedRuptures;
        await persistLocalStorageJson('hr_validated_ruptures', validatedRuptures);
    }

    const storeUpdates = await loadStoreUpdates();
    const cleanedUpdates = Object.entries(storeUpdates).reduce((acc, [storeId, value]) => {
        if (existingStoreIds.has(storeId) || existingStoreIds.has(Number(storeId))) {
            acc[storeId] = value;
        }
        return acc;
    }, {});

    if (Object.keys(cleanedUpdates).length !== Object.keys(storeUpdates).length) {
        await persistLocalStorageJson('hr_store_updates', cleanedUpdates);
    }
}

async function initializeAppDatabase() {
    await IndexedDBHelper.init();
    await IndexedDBHelper.migrateFromLocalStorage();
    
    const rawVisits = (await IndexedDBHelper.get('hr_visits')) || [];
    let dirty = false;
    visits = rawVisits.map(v => {
        if (v.photos && v.photos.length > 0) {
            photoCache[v.id] = v.photos;
            dirty = true;
            return { ...v, photos: [] };
        }
        return v;
    });
    invalidateVisitsIndex();
    if (dirty) await persistLocalStorageJson('hr_visits', visits);

    validatedRuptures = (await IndexedDBHelper.get('hr_validated_ruptures')) || [];
    dismissedNotifications = (await IndexedDBHelper.get('hr_dismissed')) || [];
    resolvedRupturesHistory = (await IndexedDBHelper.get('hr_resolved_ruptures_history')) || [];
    routePlans = (await IndexedDBHelper.get('hr_route_plans')) || [];
    pedidos = (await IndexedDBHelper.get('hr_pedidos')) || [];

    const _storeUpdates = await loadStoreUpdates();
    stores = (initialData.stores || []).map(s => applyStoreGeo(
        _storeUpdates[s.id]
            ? { ...s, lastVisit: _storeUpdates[s.id].lastVisit, currentStatus: _storeUpdates[s.id].currentStatus }
            : { ...s }
    ));

    await cleanPersistedDataForRemovedStores();
    dbLoaded = true;
}

function safeGetItem(key, def = null) {
    try { return localStorage.getItem(key) || def; } 
    catch(e) { return def; }
}

function safeSetItem(key, value) {
    try { localStorage.setItem(key, value); return true; } 
    catch(e) { return false; }
}

function safeRemoveItem(key) {
    try { localStorage.removeItem(key); } 
    catch(e) {}
}

// Limpa chave legada hr_stores se existir (libera espaço imediatamente)
if (safeGetItem('hr_stores')) {
    safeRemoveItem('hr_stores');
}
if (safeGetItem('hr_products')) {
    safeRemoveItem('hr_products');
}

// DOM Elements
const dashboardStoreList = document.getElementById('dashboardStoreList');
const activeRupturesCount = document.getElementById('activeRupturesCount');
const contentArea = document.getElementById('content-area');
const navItems = document.querySelectorAll('.nav-item');
const storeSelect = document.getElementById('storeSelect');
const productListChecklist = document.getElementById('productListChecklist');
const visitModal = document.getElementById('visitModal');
const addVisitBtn = document.getElementById('addVisitBtn');
const importBtn = document.getElementById('importBtn');
const spreadsheetInput = document.getElementById('spreadsheetInput');
const productSearch = document.getElementById('productSearch');
const visitForm = document.getElementById('visitForm');
const closeModal = document.querySelector('#visitModal .close-modal');
const globalSearch = document.getElementById('globalSearch');
const filterOverdueBtn = document.getElementById('filterOverdueBtn');
const globalStartDate = document.getElementById('globalStartDate');
const globalEndDate = document.getElementById('globalEndDate');
const globalNetworkSelect = document.getElementById('globalNetworkSelect');

// Funï¿½ï¿½o de Notificaï¿½ï¿½o Visual (Toast)
function showToast(message, type = 'success') {
    let toast = document.getElementById('toast-notification');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast-notification';
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            padding: 12px 24px;
            background: #27ae60;
            color: white;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 9999;
            transition: all 0.3s ease;
            display: flex;
            align-items: center;
            gap: 10px;
            transform: translateY(100px);
            opacity: 0;
        `;
        document.body.appendChild(toast);
    }
    
    toast.style.background = type === 'success' ? '#27ae60' : '#e74c3c';
    toast.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-triangle'}"></i> ${message}`;
    
    // Mostrar
    setTimeout(() => {
        toast.style.transform = 'translateY(0)';
        toast.style.opacity = '1';
    }, 10);
    
    // Esconder
    setTimeout(() => {
        toast.style.transform = 'translateY(100px)';
        toast.style.opacity = '0';
    }, 3000);
}


window.fixEncoding = function(str) {
    if (!str) return str;
    if (str !== '-' && str.length > 0) { var codes = []; for(var i=0;i<str.length;i++) codes.push(str.charCodeAt(i).toString(16)); console.log('fixEncoding input:', str, 'codes:', codes.join(',')); }
    var r = str;
    // Double-encoded UTF-8: prefix is char(0xC3)+char(0x192)+char(0xC2) then last byte
    var dblPfx = String.fromCharCode(0xC3,0x192,0xC2);
    var map = [[0xA3,0xE3],[0xA1,0xE1],[0xA9,0xE9],[0xAD,0xED],[0xB3,0xF3],[0xBA,0xFA],[0xA7,0xE7],[0xB5,0xF5],[0xA2,0xE2],[0xAA,0xEA],[0xB4,0xF4],[0xA0,0xE0]];
    map.forEach(function(m){var s=dblPfx+String.fromCharCode(m[0]);while(r.indexOf(s)!==-1)r=r.replace(s,String.fromCharCode(m[1]));});
    // Single-encoded UTF-8: prefix is char(0xC3) then second byte
    var sglPfx = String.fromCharCode(0xC3);
    map.forEach(function(m){var s=sglPfx+String.fromCharCode(m[0]);while(r.indexOf(s)!==-1)r=r.replace(s,String.fromCharCode(m[1]));});
    return r;
};
let currentGlobalFilter = '';
let showingOnlyOverdue = false;
let globalFilterDateStart = '';
let globalFilterDateEnd = '';
let globalFilterNetworks = []; // Vazio = Todas as Redes
// Redes a excluir da UI (por exemplo lojas removidas do cadastro mestre)
const EXCLUDED_NETWORKS = new Set(['ATACADAO SP']);
let currentPage = 'dashboard';
let reportFilterOnlyRuptures = false; // Filtro "Em Ruptura" na aba de Relatórios
let reportFilterOnlyObservation = false; // Filtro de visitas com observações na aba de Relatórios
let reportFilterOnlyExtraPoints = false; // Filtro de visitas com pontos extras na aba de Relatórios
let reportFilterOnlyExtraVisits = false; // Filtro de Visita Extra na aba de Relatórios
let historyFilterOnlyObservation = false; // Filtro de visitas com observações
let historyFilterOnlyExtraPoints = false; // Filtro de visitas com pontos extras
let historyFilterOnlyExtraVisits = false; // Filtro de Visita Extra
let editingVisitId = null; // null = nova visita | number = ID da visita sendo editada


window.populateGlobalNetworkFilter = function() {
    const container = document.getElementById('globalNetworkOptions');
    const textSpan = document.getElementById('globalSelectedNetworksText');
    if (!container) return;

    const nets = new Set(stores.map(s => s.network).filter(Boolean).filter(net => !EXCLUDED_NETWORKS.has(net)));
    container.innerHTML = '';
    
    Array.from(nets).sort().forEach(net => {
        const isChecked = globalFilterNetworks.includes(net) ? 'checked' : '';
        container.innerHTML += `
            <label style="display: flex; align-items: center; justify-content: flex-start; padding: 6px 4px; cursor: pointer; border-radius: 4px; width: 100%;">
                <input type="checkbox" value="${net}" ${isChecked} onchange="toggleGlobalNetwork('${net}')" style="margin-right: 8px; width: 15px; height: 15px; cursor: pointer; flex-shrink: 0;">
                <span style="text-align: left; color: var(--text-dark); font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${net}</span>
            </label>
        `;
    });
    
    updateGlobalNetworkText(textSpan);
};

window.toggleDropdown = function(id) {
    const el = document.getElementById(id);
    if (el) {
        el.style.display = (el.style.display === 'none' || !el.style.display) ? 'block' : 'none';
    }
};

window.toggleGlobalNetwork = function(net) {
    const idx = globalFilterNetworks.indexOf(net);
    if (idx > -1) {
        globalFilterNetworks.splice(idx, 1);
    } else {
        globalFilterNetworks.push(net);
    }
    
    const textSpan = document.getElementById('globalSelectedNetworksText');
    updateGlobalNetworkText(textSpan);
    refreshGlobalDashboard();
};

function updateGlobalNetworkText(spanEl) {
    if (!spanEl) return;
    if (globalFilterNetworks.length === 0) {
        spanEl.textContent = "Todas as Redes";
    } else if (globalFilterNetworks.length === 1) {
        spanEl.textContent = globalFilterNetworks[0];
    } else {
        spanEl.textContent = globalFilterNetworks.length + " Redes";
    }
}

// Visita do promotor: criada pelo servidor na primeira foto do dia numa loja (Minha Rota).
// Conta como visita para o status da loja, mas não confere rupturas: fica fora de tudo
// que calcula, resolve ou resume rupturas. Quando a equipe registra a visita completa da
// mesma loja e data, ela deixa de ser "só do promotor" (ver handleVisitSubmit).
function isPromoterOnlyVisit(visit) {
    return !!(visit && visit.promoterVisit);
}

function ruptureVisits(list = visits) {
    return list.filter(v => !isPromoterOnlyVisit(v));
}

async function hydrateResolvedHistoryFromVisits() {
    if (!Array.isArray(visits) || visits.length === 0) return false;

    // Rebuild the active rupture map from the latest visits.
    const latestVisitByStore = ruptureVisits().reduce((acc, visit) => {
        if (!visit || !visit.storeId || !visit.date) return acc;
        const current = acc[visit.storeId];
        if (!current || new Date(visit.date) > new Date(current.date)) {
            acc[visit.storeId] = visit;
        }
        return acc;
    }, {});

    const activeKeys = new Set();
    Object.values(latestVisitByStore).forEach(visit => {
        (visit.ruptures || []).forEach(productId => {
            activeKeys.add(`${productId}:${visit.storeId}`);
        });
    });

    const sortedVisits = ruptureVisits()
        .filter(v => Array.isArray(v.ruptures) && v.ruptures.length > 0)
        .sort((a, b) => new Date(a.date) - new Date(b.date));

    let addedToResolved = 0;
    let addedToActive = 0;
    let didCleanup = false;

    // Clean stale validated ruptures that no longer appear in the latest visit
    const validValidatedRuptures = validatedRuptures.filter(r => {
        const key = `${r.productId}:${r.storeId}`;
        const isValid = activeKeys.has(key);
        if (!isValid) didCleanup = true;
        return isValid;
    });
    if (didCleanup) {
        validatedRuptures = validValidatedRuptures;
    }

    sortedVisits.forEach(visit => {
        const store = stores.find(s => s.id === visit.storeId);
        (visit.ruptures || []).forEach(productId => {
            const key = `${productId}:${visit.storeId}`;
            const latestVisit = latestVisitByStore[visit.storeId];
            const latestVisitDate = latestVisit && latestVisit.date ? new Date(latestVisit.date) : null;
            const visitDateObj = visit.date ? new Date(visit.date) : null;
            const latestHasProduct = latestVisit && Array.isArray(latestVisit.ruptures)
                ? latestVisit.ruptures.includes(productId)
                : false;

            if (latestVisitDate && visitDateObj && latestVisitDate.getTime() > visitDateObj.getTime() && !latestHasProduct) {
                const alreadyExists = resolvedRupturesHistory.some(item =>
                    item.visitId === visit.id && item.productId === productId && item.storeId === visit.storeId
                );
                if (alreadyExists) return;

                const product = products.find(p => p.id === productId);
                const resolvedAt = latestVisit.date;
                const resolvedAtTime = new Date(`${resolvedAt}T12:00:00`).toLocaleString('pt-BR');

                resolvedRupturesHistory.unshift({
                    id: `backfill-${visit.id}-${productId}`,
                    productId,
                    productName: product ? product.name : 'Produto',
                    storeId: visit.storeId,
                    storeName: store ? store.name : 'Loja',
                    network: store ? store.network : '',
                    visitId: visit.id,
                    visitDate: visit.date,
                    resolvedAt,
                    resolvedAtTime,
                    timestamp: new Date(`${resolvedAt}T12:00:00`).getTime()
                });
                addedToResolved += 1;
                didCleanup = true;
                return;
            }

            if (!latestVisit || (latestVisitDate && visitDateObj && latestVisitDate.getTime() === visitDateObj.getTime())) {
                // If this is the latest visit, and the rupture is active, ensure it exists.
                if (!activeKeys.has(key)) {
                    const product = products.find(p => p.id === productId);
                    validatedRuptures.push({
                        id: Date.now() + Math.random(),
                        productId,
                        productName: product ? product.name : 'Produto',
                        storeId: visit.storeId,
                        storeName: store ? store.name : 'Loja',
                        network: store ? store.network : '',
                        visitId: visit.id,
                        visitDate: visit.date,
                        timestamp: new Date().getTime()
                    });
                    activeKeys.add(key);
                    addedToActive += 1;
                    didCleanup = true;
                }
            }
        });
    });

    if (addedToResolved > 0 || addedToActive > 0 || didCleanup) {
        if (addedToActive > 0 || didCleanup) {
            saveAppStateLocally(); // fire and forget // Save the updated validated ruptures
        }
        if (addedToResolved > 0) {
            // Sem corte no tamanho: cortar fazia as resolvidas antigas voltarem a cada abertura
            // (e serem reenviadas ao servidor), e podia descartar baixas manuais antigas
            historyBackfillNotice = `Histórico antigo carregado: ${addedToResolved} rupturas enviadas para histórico resolvido.`;
        }
        persistAppState().then(() => {
            if (typeof renderHistoryViewData === 'function') {
                try { renderHistoryViewData(); } catch(e) {}
            }
        }).catch(err => {
            console.warn('[hydrateResolvedHistoryFromVisits] Falha ao persistir estado:', err);
        });
        return true;
    }
    return false;
}

// Initialize App
async function init() {
    applyCurrentUser(readCachedUser()); // antes de qualquer await: a barra lateral já abre com o nome certo
    await initializeAppDatabase();
    setupEventListeners();
    await syncLoginStateWithServer();
    checkLoginStatus();
    populateGlobalNetworkFilter();
    checkLoginStatus();

    // Sincronização com o servidor (se disponível) — só com login válido. Na primeira
    // vez o estado do servidor substitui o local; depois o painel segue buscando novidades.
    if (typeof Storage !== 'undefined' && Storage.isServer && safeGetItem('hr_logged_in') === 'true') {
        const localPlansBeforeSync = routePlans.slice();
        await syncWithServer();
        // Uma única vez: os planos de rota ficavam só neste navegador; envia os que o
        // servidor ainda não conhece para o promotor também enxergá-los
        if (safeGetItem('hr_route_plans_migrated') !== 'true' && hasPerm('routes')) {
            const known = new Set(routePlans.map(p => p.id));
            const missing = localPlansBeforeSync.filter(p => !known.has(p.id));
            if (missing.length > 0) {
                routePlans = routePlans.concat(missing);
                await syncWithServer();
            }
            safeSetItem('hr_route_plans_migrated', 'true');
        }
        startServerPolling();
    }

    cleanPersistedDataForRemovedStores();
    hydrateResolvedHistoryFromVisits();

    checkOverdueStores();
    renderPage('dashboard');
    populateSelects();
    renderChecklist();
    updateStats();
    renderValidatedRuptures();
}

// Quem decide se o login vale é o servidor (cookie de sessão). A flag hr_logged_in
// só serve para o navegador não piscar a tela de login ao abrir a página.
let sessionExpiredDuringUse = false;

async function syncLoginStateWithServer() {
    if (typeof Storage === 'undefined' || !Storage.isServer) return;
    Storage.onUnauthorized(handleSessionExpired);

    const session = await Storage.checkSession();
    if (!session) return; // backend não respondeu: mantém o estado local
    if (session.logged_in) {
        safeSetItem('hr_logged_in', 'true');
        setCurrentUser(session.user);
    } else {
        safeRemoveItem('hr_logged_in');
        setCurrentUser(null);
        if (session.error) showLoginMessage(session.error);
    }
}

// ---------- Usuário logado (nome e cargo na barra lateral e nos PDFs) ----------
// Vem do servidor no login/sessão. A cópia em hr_user só evita a barra lateral
// piscar com outro nome ao abrir a página — não dá acesso a nada.
let currentUser = null; // { username, name, role, admin }

function readCachedUser() {
    try {
        return JSON.parse(safeGetItem('hr_user') || 'null');
    } catch (e) {
        return null;
    }
}

function setCurrentUser(user) {
    if (user) safeSetItem('hr_user', JSON.stringify(user));
    else safeRemoveItem('hr_user');
    applyCurrentUser(user);
}

// "Kenia Laina Souza" -> "KS"
function getUserInitials(name) {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (parts[0][0] + last).toUpperCase();
}

// ---------- Permissões (o que cada usuário pode ver/fazer) ----------
// Definidas pelo administrador na janela "Usuários". O servidor também confere:
// sem a permissão "pedidos" ele nem envia os pedidos para o navegador.
const USER_PERMISSIONS = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'stores', label: 'Lojas' },
    { key: 'products', label: 'Produtos' },
    { key: 'reports', label: 'Histórico de Visitas' },
    { key: 'routes', label: 'Rotas' },
    { key: 'history', label: 'Rupturas' },
    { key: 'pedidos', label: 'Pedidos' },
    { key: 'photos', label: 'Fotos' },
    { key: 'visits', label: 'Registrar e editar visitas' },
    { key: 'myroute', label: 'Minha Rota (promotor)' }
];
const PERMISSION_PRESETS = {
    all: USER_PERMISSIONS.map(p => p.key).filter(key => key !== 'myroute'),
    promotor: ['myroute']
};

// Sem usuário identificado (modo local, sem servidor) tudo fica liberado
function hasPerm(key) {
    // "Minha Rota" é a tela do promotor: só aparece para quem a recebeu explicitamente
    if (key === 'myroute') return !!currentUser && !currentUser.admin && Array.isArray(currentUser.perms) && currentUser.perms.includes(key);
    if (!currentUser || currentUser.admin || !Array.isArray(currentUser.perms)) return true;
    return currentUser.perms.includes(key);
}

// Primeira aba que o usuário pode ver (para onde ele vai ao entrar)
function firstAllowedPage() {
    const page = ['dashboard', 'reports', 'routes', 'stores', 'history', 'products', 'pedidos', 'photos', 'myroute'].find(hasPerm);
    return page || null;
}

function applyPermissionsToLayout() {
    document.querySelectorAll('.nav-item[data-page]').forEach(item => {
        const page = item.getAttribute('data-page');
        if (page === 'audit') return; // controlado pelo perfil de administrador
        item.style.display = hasPerm(page) ? '' : 'none';
    });
    const toggle = (el, visible) => { if (el) el.style.display = visible ? '' : 'none'; };
    toggle(document.getElementById('filterOverdueBtn'), hasPerm('dashboard'));
    toggle(document.querySelector('button[onclick="exportDashboardPDF()"]'), hasPerm('dashboard'));
    // Importar CSV altera o cadastro de lojas e produtos: só administrador
    toggle(document.getElementById('importBtn'), !currentUser || !!currentUser.admin);
    toggle(document.getElementById('addVisitBtn'), hasPerm('visits'));
}

// Celular: abre e fecha o menu lateral (sem argumento, alterna)
window.toggleMobileNav = function(open) {
    const next = typeof open === 'boolean' ? open : !document.body.classList.contains('nav-open');
    document.body.classList.toggle('nav-open', next);
};

// Aviso padrão quando alguém tenta uma ação sem permissão
function requirePerm(key) {
    if (hasPerm(key)) return true;
    alert('Seu usuário não tem permissão para esta ação. Fale com um administrador.');
    return false;
}

function applyCurrentUser(user) {
    currentUser = user || null;
    applyPermissionsToLayout();
    const avatar = document.getElementById('userAvatar');
    const nameEl = document.getElementById('userName');
    const roleEl = document.getElementById('userRole');
    const manageBtn = document.getElementById('manageUsersBtn');
    if (avatar) avatar.textContent = currentUser ? getUserInitials(currentUser.name) : '';
    if (nameEl) nameEl.textContent = currentUser ? currentUser.name : 'Usuário';
    if (roleEl) roleEl.textContent = currentUser ? (currentUser.role || '') : '';
    if (manageBtn) manageBtn.style.display = (currentUser && currentUser.admin) ? 'flex' : 'none';
    const auditNav = document.getElementById('navAudit');
    if (auditNav) auditNav.style.display = (currentUser && currentUser.admin) ? '' : 'none';
}

// Texto do "Responsável" no cabeçalho dos PDFs: quem está logado ao exportar.
function getReportResponsibleLabel() {
    if (!currentUser || !currentUser.name) return 'Trade Marketing';
    return currentUser.role ? `${currentUser.name} - ${currentUser.role}` : currentUser.name;
}

function escapeHtml(text) {
    return String(text == null ? '' : text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// A sessão venceu com o painel aberto: pede o login de novo sem recarregar a página,
// para não perder o que está na tela (as gravações recusadas são reenviadas no login).
function handleSessionExpired() {
    sessionExpiredDuringUse = true;
    safeRemoveItem('hr_logged_in');
    checkLoginStatus();
    showLoginMessage('Sua sessão expirou. Entre novamente para continuar.');
}

function showLoginMessage(message) {
    const errorMsg = document.getElementById('loginError');
    if (!errorMsg) return;
    errorMsg.textContent = message;
    errorMsg.style.display = message ? 'block' : 'none';
}

function checkLoginStatus() {
    const isLoggedIn = safeGetItem('hr_logged_in') === 'true';
    if (isLoggedIn) {
        document.body.classList.add('logged-in');
        document.body.classList.remove('not-logged-in');
    } else {
        document.body.classList.add('not-logged-in');
        document.body.classList.remove('logged-in');
    }
}

function checkOverdueStores() {
    const now = new Date();
    
    // Usar janela de 7 dias corridos (rolling window) ao invés de semana calendário
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    
    const visitsByStore = getVisitsByStoreIndex();

    stores.forEach(store => {
        if (!store.lastVisit) {
            store.currentStatus = 'pending';
            return;
        }

        const freq = store.frequency || 1; // visitas esperadas por semana

        // Contar quantas visitas essa loja teve nos últimos 7 dias
        // (usa o índice pré-agrupado por loja em vez de varrer todas as visitas do sistema)
        const storeVisits = visitsByStore.get(store.id) || [];
        const visitsLast7Days = storeVisits.filter(v => {
            const vDate = new Date(v.date + 'T12:00:00');
            return vDate >= sevenDaysAgo && vDate <= now;
        }).length;

        // Se a loja teve visitas suficientes nos últimos 7 dias → visitada
        if (visitsLast7Days >= freq) {
            store.currentStatus = 'visited';
        } else {
            store.currentStatus = 'overdue';
        }
    });
}

// ===================================================================
// ROTAS — priorização, geometria e montagem de rota (aba "Rotas")
// ===================================================================

const ROUTE_OVERDUE_WEIGHT = 0.6;
const ROUTE_RUPTURE_WEIGHT = 0.4;
const ROUTE_RUPTURE_SATURATION = 5; // a partir daqui o "peso" de ruptura satura em 1.0

const AVG_URBAN_SPEED_KMH = 28;  // velocidade média assumida para estimar deslocamento
const VISIT_BASE_MIN = 30;       // tempo fixo por visita: chegada, cumprimento, conferência inicial
const VISIT_PER_ITEM_MIN = 5;    // tempo adicional por item cadastrado na loja (conferência/reposição)
const DAILY_BUDGET_MIN = 8 * 60; // jornada de trabalho considerada (8h)
const ROUTE_DAY_START_MIN = 8 * 60; // rota do dia começa às 08:00
const ROUTE_SCHEDULING_THRESHOLD = 0.35; // score mínimo pra loja entrar na sugestão automática
const ROUTE_PLAN_LENGTH_DAYS = 6; // quantos dias corridos o plano cobre, a partir da data escolhida

// Nomes dos dias da semana em pt-BR, indexados por Date#getDay() (0=domingo).
// O plano de rota não é mais fixo em "sempre começa numa segunda": os dias são
// calculados a partir da data que o usuário escolher, então o rótulo de cada
// dia precisa ser derivado da data real, não de uma chave fixa mon/tue/wed.
const PT_WEEKDAY_NAMES = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const PT_WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function weekdayLabelPtBR(dateStr) {
    return PT_WEEKDAY_NAMES[new Date(dateStr + 'T12:00:00').getDay()];
}

function weekdayShortLabelPtBR(dateStr) {
    return PT_WEEKDAY_SHORT[new Date(dateStr + 'T12:00:00').getDay()];
}

// Contagem de rupturas ativas por loja, pré-computada em uma única passada
// (mesmo espírito do índice de visitas: evita filtrar validatedRuptures inteiro por loja).
function countActiveRupturesByStore() {
    const map = new Map();
    for (const r of validatedRuptures) {
        map.set(r.storeId, (map.get(r.storeId) || 0) + 1);
    }
    return map;
}

/**
 * Score de prioridade de visita (0..1): combina atraso relativo à frequência
 * esperada com a pressão de rupturas ativas. Quanto maior, mais a loja precisa
 * de uma visita.
 */
function computeStorePriorityScore(store, activeRuptureCount, referenceDate) {
    const freq = store.frequency || 1;
    const idealIntervalDays = 7 / freq;
    const daysSinceLastVisit = store.lastVisit
        ? (referenceDate - new Date(store.lastVisit + 'T12:00:00')) / 86400000
        : idealIntervalDays * 3; // nunca visitada → trata como bem atrasada
    const overdueRatio = Math.min(3, Math.max(0, daysSinceLastVisit / idealIntervalDays)) / 3;
    const rupturePressure = Math.min(1, activeRuptureCount / ROUTE_RUPTURE_SATURATION);
    return ROUTE_OVERDUE_WEIGHT * overdueRatio + ROUTE_RUPTURE_WEIGHT * rupturePressure;
}

// Distância em linha reta entre duas coordenadas (km) — fórmula de Haversine.
function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Tempo estimado de permanência na loja, em minutos: base fixa + tempo por item
// cadastrado (quanto mais itens a conferir/repor, mais tempo o promotor leva).
function estimateVisitDurationMin(store) {
    const itemCount = (store && Array.isArray(store.productIds)) ? store.productIds.length : 0;
    return VISIT_BASE_MIN + itemCount * VISIT_PER_ITEM_MIN;
}

// Tempo estimado de deslocamento entre duas lojas, em minutos (null se alguma não tem coordenada).
function travelTimeMin(storeA, storeB) {
    if (!storeA || !storeB || !storeA.lat || !storeA.lng || !storeB.lat || !storeB.lng) return null;
    const km = haversineKm(storeA.lat, storeA.lng, storeB.lat, storeB.lng);
    return (km / AVG_URBAN_SPEED_KMH) * 60;
}

// Duração total estimada de uma rota já ordenada (minutos): visitas + deslocamentos.
function routeTotalMinutes(orderedStores) {
    let total = orderedStores.reduce((sum, s) => sum + estimateVisitDurationMin(s), 0);
    for (let i = 1; i < orderedStores.length; i++) {
        total += travelTimeMin(orderedStores[i - 1], orderedStores[i]) || 0;
    }
    return total;
}

function routeDistanceKm(orderedStores) {
    let total = 0;
    for (let i = 1; i < orderedStores.length; i++) {
        const a = orderedStores[i - 1], b = orderedStores[i];
        if (a.lat && b.lat) total += haversineKm(a.lat, a.lng, b.lat, b.lng);
    }
    return total;
}

/**
 * Ordena um conjunto de lojas (todas precisam ter lat/lng) pela melhor rota
 * possível sem depender de API externa: constrói uma rota inicial pelo vizinho
 * mais próximo e refina com 2-opt (inverte trechos enquanto encurtar a distância).
 * Heurística — não é ótimo global, mas é suficiente para rotas de 10-20 lojas/dia.
 */
function buildOptimalRoute(storesToVisit, startingPoint = null) {
    const usable = storesToVisit.filter(s => s && s.lat && s.lng);
    if (usable.length <= 2) return usable;

    // 1. Construção inicial: vizinho mais próximo
    const unvisited = new Set(usable);
    let current = startingPoint && startingPoint.lat ? startingPoint : usable[0];
    if (unvisited.has(current)) unvisited.delete(current);
    const route = [current];
    while (unvisited.size > 0) {
        let nearest = null, nearestDist = Infinity;
        for (const s of unvisited) {
            const d = haversineKm(current.lat, current.lng, s.lat, s.lng);
            if (d < nearestDist) { nearestDist = d; nearest = s; }
        }
        route.push(nearest);
        unvisited.delete(nearest);
        current = nearest;
    }

    // 2. Melhoria local 2-opt
    const segDist = (i, j) => haversineKm(route[i].lat, route[i].lng, route[j].lat, route[j].lng);
    let improved = true;
    let iterations = 0;
    while (improved && iterations < 200) {
        improved = false;
        iterations++;
        for (let i = 1; i < route.length - 1; i++) {
            for (let j = i + 1; j < route.length; j++) {
                const before = segDist(i - 1, i) + (j + 1 < route.length ? segDist(j, j + 1) : 0);
                const after = segDist(i - 1, j) + (j + 1 < route.length ? segDist(i, j + 1) : 0);
                if (after < before - 1e-6) {
                    // inverte o trecho [i..j]
                    let lo = i, hi = j;
                    while (lo < hi) { [route[lo], route[hi]] = [route[hi], route[lo]]; lo++; hi--; }
                    improved = true;
                }
            }
        }
    }
    return route;
}

// Monta os "stops" de um dia (com horário estimado de chegada) a partir de uma
// rota já ordenada. scoreByStoreId é opcional (Map storeId -> score, usado no modo automático).
function buildDayStops(orderedStores, scoreByStoreId) {
    let clockMin = ROUTE_DAY_START_MIN;
    return orderedStores.map((store, idx) => {
        const travelFromPrevMin = idx === 0 ? 0 : Math.round(travelTimeMin(orderedStores[idx - 1], store) || 0);
        clockMin += travelFromPrevMin;
        const arrivalEstimateMin = clockMin;
        clockMin += estimateVisitDurationMin(store);
        return {
            storeId: store.id,
            order: idx,
            arrivalEstimateMin,
            travelFromPrevMin,
            priorityScore: scoreByStoreId ? (scoreByStoreId.get(store.id) ?? null) : null
        };
    });
}

function buildDayFromStores(orderedStores, dateStr, scoreByStoreId) {
    const stops = buildDayStops(orderedStores, scoreByStoreId);
    const totalDurationMin = Math.round(routeTotalMinutes(orderedStores));
    return { date: dateStr, stops, totalDurationMin, withinBudget: totalDurationMin <= DAILY_BUDGET_MIN };
}

function formatISODate(d) {
    return d.toISOString().slice(0, 10);
}

function addDays(dateStr, n) {
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return d;
}

/**
 * Gera uma sugestão automática de plano de rota cobrindo ROUTE_PLAN_LENGTH_DAYS
 * dias corridos a partir da data escolhida (qualquer dia da semana), priorizando
 * lojas atrasadas/com ruptura e agrupando geograficamente por dia, respeitando
 * o orçamento diário de tempo. Heurística gulosa — não é um otimizador global.
 */
function generateAutoWeekPlan(weekStartStr, promoterName, eligibleStores) {
    const referenceDate = new Date(weekStartStr + 'T12:00:00');
    const ruptureCounts = countActiveRupturesByStore();

    const scoreByStoreId = new Map();
    eligibleStores.forEach(s => {
        scoreByStoreId.set(s.id, computeStorePriorityScore(s, ruptureCounts.get(s.id) || 0, referenceDate));
    });

    // Quantas vezes cada loja "precisa" ser visitada nessa semana, conforme sua frequência,
    // mas só entra no plano se estiver de fato atrasada/com ruptura (score acima do piso)
    // ou se a frequência exigir mais de uma visita por semana.
    let pool = [];
    eligibleStores.forEach(store => {
        const score = scoreByStoreId.get(store.id);
        const freq = store.frequency || 1;
        if (score >= ROUTE_SCHEDULING_THRESHOLD || freq > 1) {
            const timesThisWeek = Math.max(1, Math.round(freq));
            for (let i = 0; i < timesThisWeek; i++) pool.push(store);
        }
    });
    pool.sort((a, b) => scoreByStoreId.get(b.id) - scoreByStoreId.get(a.id));

    const dayBuckets = Array.from({ length: ROUTE_PLAN_LENGTH_DAYS }, () => []);
    const unscheduled = [];

    pool.forEach(store => {
        let bestDayIdx = -1, bestProximity = Infinity;
        for (let i = 0; i < ROUTE_PLAN_LENGTH_DAYS; i++) {
            const bucket = dayBuckets[i];
            const currentTotal = routeTotalMinutes(bucket);
            const lastStop = bucket[bucket.length - 1];
            const projectedAdd = estimateVisitDurationMin(store) + (lastStop ? (travelTimeMin(lastStop, store) || 0) : 0);
            if (currentTotal + projectedAdd > DAILY_BUDGET_MIN) continue; // sem orçamento sobrando nesse dia
            const proximity = bucket.length
                ? Math.min(...bucket.map(s => haversineKm(s.lat, s.lng, store.lat, store.lng)))
                : 0; // dia vazio: custo zero pra "semear"
            if (proximity < bestProximity) { bestProximity = proximity; bestDayIdx = i; }
        }
        if (bestDayIdx > -1) dayBuckets[bestDayIdx].push(store);
        else unscheduled.push(store);
    });

    const days = dayBuckets.map((bucket, idx) => {
        const ordered = buildOptimalRoute(bucket);
        return buildDayFromStores(ordered, formatISODate(addDays(weekStartStr, idx)), scoreByStoreId);
    });

    return {
        id: 'route-' + Date.now(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        weekStart: weekStartStr,
        promoterName: promoterName || '',
        mode: 'auto',
        days,
        unscheduledStoreIds: unscheduled.map(s => s.id)
    };
}

// URL de rota multi-parada do Google Maps (sem chave de API).
function buildGoogleMapsUrl(orderedStops) {
    const usable = orderedStops.filter(s => s && s.lat && s.lng);
    if (usable.length === 0) return null;
    const coord = s => `${s.lat},${s.lng}`;
    const params = new URLSearchParams({
        api: '1',
        origin: coord(usable[0]),
        destination: coord(usable[usable.length - 1]),
        travelmode: 'driving'
    });
    const waypoints = usable.slice(1, -1).map(coord).join('|');
    if (waypoints) params.set('waypoints', waypoints);
    return `https://www.google.com/maps/dir/?${params.toString()}`;
}

window.openRouteInGoogleMaps = function(planId, dayIndex) {
    const plan = routePlans.find(p => p.id === planId);
    const day = plan && plan.days ? plan.days[dayIndex] : null;
    if (!day || !day.stops || day.stops.length === 0) { alert('Nenhuma parada neste dia.'); return; }
    const orderedStores = [...day.stops]
        .sort((a, b) => a.order - b.order)
        .map(stop => stores.find(st => st.id === stop.storeId))
        .filter(s => s && s.lat && s.lng);
    const url = buildGoogleMapsUrl(orderedStores);
    if (!url) { alert('Nenhuma loja com coordenadas cadastradas neste dia ainda.'); return; }
    window.open(url, '_blank');
};

let selectedPhotos = [];

function setupEventListeners() {
    const loginForm = document.getElementById('loginForm');
    const visitPhotosInput = document.getElementById('visitPhotos');
    const photoPreviewContainer = document.getElementById('photoPreviewContainer');

    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    const changePasswordForm = document.getElementById('changePasswordForm');
    if (changePasswordForm) {
        // onsubmit (e não addEventListener): init() roda de novo após importar CSV e
        // um segundo listener enviaria a troca duas vezes — a segunda já com a senha velha.
        changePasswordForm.onsubmit = handleChangePassword;
    }

    const userForm = document.getElementById('userForm');
    if (userForm) {
        userForm.onsubmit = handleUserFormSubmit;
    }

    if (visitPhotosInput) {
        visitPhotosInput.addEventListener('change', async (e) => {
            const files = Array.from(e.target.files);
            e.target.value = ''; // permite escolher a mesma foto de novo
            for (const file of files) {
                // Fotos do registro de visita (equipe interna): só reduzidas, sem carimbo nem GPS.
                // A loja entra no envio, ao salvar a visita.
                let base64;
                try {
                    base64 = await stampPhoto(file, null);
                } catch (err) {
                    console.error('Erro ao comprimir imagem, usando original:', err);
                    base64 = await convertToBase64(file);
                }
                selectedPhotos.push({ b64: base64, meta: { deviceTime: Date.now(), source: 'visit' } });

                const preview = document.createElement('div');
                preview.className = 'preview-item';
                preview.innerHTML = `<img src="${base64}">`;
                photoPreviewContainer.appendChild(preview);
            }
        });
    }

    function convertToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    }

    importBtn.addEventListener('click', () => {
        if (currentUser && !currentUser.admin) { alert('Somente administradores podem importar CSV.'); return; }
        spreadsheetInput.click();
    });

    // Garante reset do modo ediï¿½ï¿½o ao fechar o modal pelo "X"
    closeModal.addEventListener('click', () => {
        visitModal.style.display = 'none';
        productSearch.value = '';
        renderChecklist();
        _resetEditMode();
    });

    spreadsheetInput.addEventListener('change', handleImport);

    productSearch.addEventListener('input', (e) => {
        const selectedStoreId = storeSelect.value;
        const store = stores.find(s => s.id === selectedStoreId);
        renderChecklist(e.target.value, store ? store.productIds : null);
    });

    storeSelect.addEventListener('change', (e) => {
        const selectedStoreId = e.target.value;
        if (selectedStoreId) {
            const store = stores.find(s => s.id === selectedStoreId);
            renderChecklist(productSearch.value, store.productIds);
        } else {
            renderChecklist(productSearch.value);
        }
    });

    addVisitBtn.addEventListener('click', () => {
        if (!requirePerm('visits')) return;
        _resetEditMode();
        visitModal.style.display = 'flex';
        document.getElementById('visitDate').valueAsDate = new Date();
    });

    globalSearch.addEventListener('input', (e) => {
        currentGlobalFilter = e.target.value.toLowerCase();
        refreshGlobalDashboard();
    });

    globalStartDate?.addEventListener('change', (e) => {
        globalFilterDateStart = e.target.value;
        refreshGlobalDashboard();
    });

    globalEndDate?.addEventListener('change', (e) => {
        globalFilterDateEnd = e.target.value;
        refreshGlobalDashboard();
    });

    window.refreshGlobalDashboard = function() {
        renderDashboard();
        updateStats();
        renderAttentionRanking();
        renderCriticalDelays();
        renderValidatedRuptures();
    };

    window.getGlobalFilteredRuptures = function() {
        const storeById = new Map(stores.map(s => [s.id, s]));
        // Começa excluindo rupturas de redes que não devem aparecer
        let filtered = validatedRuptures.filter(r => {
            const s = storeById.get(r.storeId);
            return s && !EXCLUDED_NETWORKS.has(s.network);
        });

        // Filtra por data: usa a data da última visita é loja como referência
        if (globalFilterDateStart || globalFilterDateEnd) {
            filtered = filtered.filter(r => {
                const store = storeById.get(r.storeId);
                const visitDate = store && store.lastVisit ? store.lastVisit : null;
                if (!visitDate) return false; // sem visita registrada ? não exibe
                if (globalFilterDateStart && visitDate < globalFilterDateStart) return false;
                if (globalFilterDateEnd && visitDate > globalFilterDateEnd) return false;
                return true;
            });
        }

        // Filtra por rede
        if (globalFilterNetworks.length > 0) {
            filtered = filtered.filter(r => {
                const s = storeById.get(r.storeId);
                return s && globalFilterNetworks.includes(s.network);
            });
        }
        return filtered;
    };

    window.getGlobalFilteredVisits = function() {
        const storeById = new Map(stores.map(s => [s.id, s]));
        let filtered = visits;
        if (globalFilterDateStart) {
            filtered = filtered.filter(v => v.date >= globalFilterDateStart);
        }
        if (globalFilterDateEnd) {
            filtered = filtered.filter(v => v.date <= globalFilterDateEnd);
        }
        if (globalFilterNetworks.length > 0) {
            filtered = filtered.filter(v => {
                const s = storeById.get(v.storeId);
                return s && globalFilterNetworks.includes(s.network);
            });
        }
        // Excluir visitas de redes removidas
        filtered = filtered.filter(v => {
            const s = storeById.get(v.storeId);
            return s && !EXCLUDED_NETWORKS.has(s.network);
        });
        return filtered;
    };

    window.getGlobalFilteredStores = function() {
        // Começa excluindo redes que não devem aparecer na UI
        let filtered = stores.filter(s => !EXCLUDED_NETWORKS.has(s.network));
        if (globalFilterNetworks.length > 0) {
            filtered = filtered.filter(s => globalFilterNetworks.includes(s.network));
        }
        if (showingOnlyOverdue) {
            filtered = filtered.filter(s => s.currentStatus === 'overdue');
        }
        if (currentGlobalFilter) {
            filtered = filtered.filter(store => {
                const searchTerm = currentGlobalFilter.toLowerCase();
                const matchesStore = (store.name || '').toLowerCase().includes(searchTerm);
                const matchesNetwork = (store.network || '').toLowerCase().includes(searchTerm);
                const matchesProduct = store.productIds?.some(pId => {
                    const product = products.find(p => p.id === pId);
                    return product && (product.name || '').toLowerCase().includes(searchTerm);
                });
                return matchesStore || matchesNetwork || matchesProduct;
            });
        }
        return filtered;
    };

    filterOverdueBtn.addEventListener('click', () => {
        showingOnlyOverdue = !showingOnlyOverdue;
        filterOverdueBtn.classList.toggle('active');
        filterOverdueBtn.style.backgroundColor = showingOnlyOverdue ? 'var(--primary-red)' : '';
        filterOverdueBtn.style.color = showingOnlyOverdue ? 'white' : '';
        renderDashboard();
    });

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const page = item.getAttribute('data-page');
            renderPage(page);
        });
    });

    const notificationBtn = document.getElementById('notificationBtn');
    const notificationDropdown = document.getElementById('notificationDropdown');
    
    notificationBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        notificationDropdown.classList.toggle('active');
        updateNotifications();
    });

    window.addEventListener('click', () => {
        notificationDropdown.classList.remove('active');
    });

    notificationDropdown.addEventListener('click', (e) => e.stopPropagation());

    window.addEventListener('click', (e) => {
        if (e.target === visitModal) {
            visitModal.style.display = 'none';
            _resetEditMode();
        }
        if (e.target === document.getElementById('productDetailModal')) document.getElementById('productDetailModal').style.display = 'none';
        if (e.target === document.getElementById('reportsModal')) document.getElementById('reportsModal').style.display = 'none';
        if (e.target === document.getElementById('changePasswordModal')) document.getElementById('changePasswordModal').style.display = 'none';
        if (e.target === document.getElementById('usersModal')) document.getElementById('usersModal').style.display = 'none';
        if (e.target === document.getElementById('imageModal')) closeImageModal();
        if (e.target === document.getElementById('syncModal')) closeSyncModal();
        
        // Fechar dropdowns de rede se clicar fora
        const networkDropdown = document.getElementById('networkDropdown');
        if (networkDropdown && !networkDropdown.contains(e.target)) {
            const opts = document.getElementById('networkOptions');
            if (opts) opts.style.display = 'none';
        }
        
        const globalDropdown = document.getElementById('globalNetworkDropdown');
        if (globalDropdown && !globalDropdown.contains(e.target)) {
            const opts = document.getElementById('globalNetworkOptions');
            if (opts) opts.style.display = 'none';
        }
        
        // Fechar dropdowns da Gestão de Lojas
        const storeNetworkDropdown = document.getElementById('storeNetworkDropdownContainer');
        if (storeNetworkDropdown && !storeNetworkDropdown.contains(e.target)) {
            const opts = document.getElementById('storeNetworkOptions');
            if (opts) opts.style.display = 'none';
        }
        
        const storeStatusDropdown = document.getElementById('storeStatusDropdownContainer');
        if (storeStatusDropdown && !storeStatusDropdown.contains(e.target)) {
            const opts = document.getElementById('storeStatusOptions');
            if (opts) opts.style.display = 'none';
        }
    });

    visitForm.addEventListener('submit', handleVisitSubmit);

    // Sidebar navigation is fully handled by the navItems click listener above calling renderPage()
}

function handleImport(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
        const text = event.target.result;
        processCSV(text);
    };
    reader.readAsText(file);
}

function processCSV(csvText) {
    const lines = csvText.split('\n').filter(line => line.trim() !== '');
    if (lines.length === 0) return;

    // Detectar delimitador (vírgula ou ponto e vírgula)
    const firstLine = lines[0];
    const delimiter = firstLine.includes(';') ? ';' : ',';
    
    const headers = firstLine.split(delimiter).map(h => h.trim().toLowerCase());
    
    // Identificar colunas (usando indexof e removendo possíveis acentos/espaços)
    const findCol = (names) => headers.findIndex(h => names.some(n => h.includes(n)));

    const colLoja = findCol(['loja', 'unidade', 'ponto']);
    const colItem = findCol(['item', 'produto', 'descri']);
    const colRede = findCol(['rede', 'bandeira', 'grupo']);
    const colStatus = findCol(['status', 'situa']);

    if (colLoja === -1 || colItem === -1) {
        alert('Não consegui identificar as colunas de "Loja" e "Item". Verifique o cabeçalho do arquivo.');
        return;
    }

    const newStores = [];
    const newProducts = [];
    const storeMap = new Map();
    const productMap = new Map();

    for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(delimiter);
        
        const storeName = cols[colLoja]?.trim();
        const productName = cols[colItem]?.trim();
        const networkName = colRede !== -1 ? cols[colRede]?.trim() : 'Geral';
        const productStatus = colStatus !== -1 ? cols[colStatus]?.trim() : 'Ativo';
        const storeKey = normalizeText(storeName);
        const productKey = normalizeText(productName);

        if (storeName && !storeMap.has(storeKey)) {
            const id = generateStableId(networkName, storeName);
            const storeObj = { id, name: storeName, network: networkName, lastVisit: null, status: 'pending', productNames: [] };
            newStores.push(storeObj);
            storeMap.set(storeKey, storeObj);
        }

        if (productName && !productMap.has(productKey)) {
            const id = generateStableId('', productName);
            const prodObj = { id, name: productName, network: networkName, status: productStatus };
            newProducts.push(prodObj);
            productMap.set(productKey, prodObj);
        }
        
        // Link product to store (case insensitive)
        if (storeName && productName) {
            const sObj = storeMap.get(storeKey);
            const pObj = productMap.get(productKey);
            if (sObj && pObj && !sObj.productNames.includes(productName)) {
                sObj.productNames.push(productName);
            }
        }
    }

    if (newStores.length > 0 || newProducts.length > 0) {
        const mergedData = mergeDataCollections(products, stores, newProducts, newStores);
        products = mergedData.products;
        stores = mergedData.stores.map(s => {
            const updates = loadStoreUpdates();
            const upd = updates[s.id];
            return applyStoreGeo(upd ? { ...s, lastVisit: upd.lastVisit, currentStatus: upd.currentStatus } : { ...s });
        });

        persistDataOverrides(stores, products);
        saveStoreUpdates();
        IndexedDBHelper.set('hr_visits', visits);
        
        
        if (typeof Storage !== 'undefined') Storage.logEvent('csv_import', { stores: newStores.length, products: newProducts.length });
        init();
        showToast(`Importação concluída. ${newStores.length} lojas e ${newProducts.length} produtos adicionados sem apagar o cadastro atual.`, 'success');
    }
}

function renderPage(page) {
    // Aba sem permissão: vai para a primeira permitida
    if (page !== 'audit' && !hasPerm(page)) {
        const allowed = firstAllowedPage();
        if (!allowed) {
            contentArea.innerHTML = '<div class="panel"><p class="empty-state" style="padding: 2rem;">Seu usuário ainda não tem acesso a nenhuma aba. Fale com um administrador.</p></div>';
            return;
        }
        page = allowed;
    }
    currentPage = page;
    // Minha Rota é a tela do celular do promotor: sem a barra de busca e filtros do painel
    document.body.classList.toggle('page-myroute', page === 'myroute');
    // Celular: a aba atual (o CSS mostra a busca e os filtros gerais só no Dashboard),
    // o nome dela na barra do topo, e o menu fecha ao trocar de aba
    document.body.dataset.page = page;
    document.body.classList.remove('nav-open');
    const pageTitle = document.getElementById('mobilePageTitle');
    const navLabel = document.querySelector(`.nav-item[data-page="${page}"] span`);
    if (pageTitle) pageTitle.textContent = navLabel ? navLabel.textContent : '';
    
    window.reportsTableLimit = 50;
    window.historyVisitsLimit = 50;
    window.historyResolvedLimit = 50;
    
    // Reseta o filtro de ruptura ao sair dos relat\u00f3rios
    if (page !== 'reports' && reportFilterOnlyRuptures) {
        reportFilterOnlyRuptures = false;
    }

    // Update Sidebar UI
    navItems.forEach(item => {
        item.classList.toggle('active', item.getAttribute('data-page') === page);
    });

    if (page === 'dashboard') {
        renderDashboardView();
    } else if (page === 'reports') {
        renderReportsView();
    } else if (page === 'history') {
        renderHistoryView();
    } else if (page === 'stores') {
        checkOverdueStores();
        renderStoresListView();
    } else if (page === 'products') {
        renderProductsListView();
    } else if (page === 'routes') {
        checkOverdueStores();
        renderRoutesView();
    } else if (page === 'pedidos') {
        renderPedidosView();
    } else if (page === 'audit') {
        renderAuditView();
    } else if (page === 'photos') {
        renderPhotosView();
    } else if (page === 'myroute') {
        renderMyRouteView();
    }
}

function renderDashboard() {
    const list = document.getElementById('dashboardStoreList');
    if (!list) return;
    
    const filteredStores = getGlobalFilteredStores();

    // Montada como texto e colocada na tela de uma vez
    list.innerHTML = filteredStores.map(store => {
        const eps = typeof getStoreLatestExtraPoints === 'function' ? getStoreLatestExtraPoints(store.id) : [];
        return `<div class="${'store-card' + (eps.length > 0 ? ' has-extra-point' : '')}">
            <div class="status-indicator ${store.currentStatus || store.status}"></div>
            <div class="store-info">
                <p class="store-name">${store.name} <span class="network-tag">${store.network}</span></p>
                <p class="store-date">${store.lastVisit ? 'última visita: ' + formatDate(store.lastVisit) : 'Nunca visitada'}</p>
                ${eps.length > 0 ? `<div style="margin-top: 6px;">${eps.map(ep => `<span class="badge-extra-point">${ep}</span>`).join('')}</div>` : ''}
            </div>
            <div class="store-badge">
                ${renderStatusBadge(store)}
            </div>
            <button class="btn-icon" onclick="openVisitForStore('${store.id}')"><i class="fa-solid fa-chevron-right"></i></button>
        </div>`;
    }).join('');
}

function renderHistoryView() {
    contentArea.innerHTML = `
        <div class="panel">
            <div class="panel-header" style="display: block; margin-bottom: 20px;">
                <h2 style="margin-bottom: 8px;">Histórico Completo</h2>
                <p style="margin: 0 0 12px; color: var(--text-light);">Visitas registradas e rupturas já resolvidas para acompanhamento e compra futura.</p>
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; flex-wrap: wrap;">
                    <div class="header-filters" style="display: flex; gap: 15px; align-items: center; flex-wrap: wrap; flex: 1; min-width: 0;">
                        <div class="search-bar" style="width: 220px;">
                            <i class="fa-solid fa-magnifying-glass"></i>
                            <input type="text" id="historySearch" placeholder="Buscar loja ou item..." oninput="debouncedRenderHistoryViewData()">
                        </div>
                        <div class="filter-select" style="display: flex; gap: 8px; align-items: center; padding: 0 15px; height: 42px; background: white; border: 1px solid #eee; border-radius: 12px;">
                            <i class="fa-regular fa-calendar" style="color: var(--text-light); font-size: 0.9rem;"></i>
                            <input type="date" id="historyStartDate" class="hide-calendar-icon" onchange="renderHistoryViewData()" title="Data Inicial" style="border: none; padding: 0; outline: none; background: transparent; cursor: pointer; color: var(--text-dark); font-family: 'Outfit', sans-serif; font-size: 0.9rem;" onclick="this.showPicker()">
                            <span style="color: var(--text-light); font-size: 0.85rem;">até</span>
                            <input type="date" id="historyEndDate" class="hide-calendar-icon" onchange="renderHistoryViewData()" title="Data Final" style="border: none; padding: 0; outline: none; background: transparent; cursor: pointer; color: var(--text-dark); font-family: 'Outfit', sans-serif; font-size: 0.9rem;" onclick="this.showPicker()">
                        </div>
                        <div class="custom-multiselect" style="position: relative; min-width: 220px;">
                            <button id="historyNetworkFilterBtn" class="filter-select" onclick="toggleDropdown('historyNetworkDropdown')" style="width: 100%; text-align: left; display: flex; justify-content: space-between; align-items: center; background: white; cursor: pointer; height: 42px; padding: 0 15px;">
                                <span id="historyNetworkFilterLabel" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">Todas as Redes</span>
                                <i class="fa-solid fa-chevron-down" style="font-size: 0.8rem; color: var(--text-light); margin-left: 10px;"></i>
                            </button>
                            <div id="historyNetworkDropdown" style="display: none; position: absolute; top: calc(100% + 5px); left: 0; right: 0; background: white; border: 1px solid var(--border); border-radius: 6px; z-index: 100; max-height: 280px; overflow-y: auto; box-shadow: 0 4px 12px rgba(0,0,0,0.15); padding: 8px;">
                                <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-bottom: 1px solid #eee; margin-bottom: 4px;">
                                    <input type="checkbox" id="historySelectAllNetworks" checked onchange="toggleAllHistoryNetworks(this);" style="margin-right: 8px; width: 16px; height: 16px; cursor: pointer;">
                                    <strong style="color: var(--text-dark);">Todas as Redes</strong>
                                </label>
                                ${[...new Set(stores.map(s => s.network).filter(Boolean).filter(net => !EXCLUDED_NETWORKS.has(net)))].sort().map(net => `
                                    <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-radius: 4px;">
                                        <input type="checkbox" class="history-network-checkbox" value="${net}" checked onchange="toggleHistoryNetworkSelection('${net}'); renderHistoryViewData();" style="margin-right: 8px; width: 15px; height: 15px; cursor: pointer;">
                                        <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-dark); font-size: 0.9rem;">${net}</span>
                                    </label>
                                `).join('')}
                            </div>
                        </div>
                        <div class="custom-multiselect" style="position: relative; min-width: 220px;">
                            <button id="historyProductFilterBtn" class="filter-select" onclick="toggleDropdown('historyProductDropdown')" style="width: 100%; text-align: left; display: flex; justify-content: space-between; align-items: center; background: white; cursor: pointer; height: 42px; padding: 0 15px;">
                                <span id="historyProductFilterLabel" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">Todos os Produtos</span>
                                <i class="fa-solid fa-chevron-down" style="font-size: 0.8rem; color: var(--text-light); margin-left: 10px;"></i>
                            </button>
                            <div id="historyProductDropdown" style="display: none; position: absolute; top: calc(100% + 5px); left: 0; right: 0; background: white; border: 1px solid var(--border); border-radius: 6px; z-index: 100; max-height: 280px; overflow-y: auto; box-shadow: 0 4px 12px rgba(0,0,0,0.15); padding: 8px;">
                                <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-bottom: 1px solid #eee; margin-bottom: 4px;">
                                    <input type="checkbox" id="historySelectAllProducts" checked onchange="toggleAllHistoryProducts(this);" style="margin-right: 8px; width: 16px; height: 16px; cursor: pointer;">
                                    <strong style="color: var(--text-dark);">Todos os Produtos</strong>
                                </label>
                                ${products.map(prod => `
                                    <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-radius: 4px;">
                                        <input type="checkbox" class="history-product-checkbox" value="${prod.id}" checked onchange="toggleHistoryProductSelection('${prod.id}'); renderHistoryViewData();" style="margin-right: 8px; width: 15px; height: 15px; cursor: pointer;">
                                        <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-dark); font-size: 0.9rem;">${prod.name}</span>
                                    </label>
                                `).join('')}
                            </div>
                        </div>
                        <button id="historyExtraPointsFilterBtn" onclick="toggleHistoryExtraPointsFilter()" class="filter-select" title="Mostrar apenas visitas com pontos extras" style="height: 42px; padding: 0 15px; display: flex; align-items: center; gap: 8px; cursor: pointer; background: white; border: 1px solid #eee; border-radius: 12px; font-family: 'Outfit', sans-serif; font-size: 0.9rem; color: var(--text-dark); transition: background 0.2s, color 0.2s, border-color 0.2s; white-space: nowrap;">
                            <i class="fa-solid fa-star"></i>
                            <span>Com ponto extra</span>
                        </button>
                        <button id="historyObservationFilterBtn" onclick="toggleHistoryObservationFilter()" class="filter-select" title="Mostrar apenas visitas com observações" style="height: 42px; padding: 0 15px; display: flex; align-items: center; gap: 8px; cursor: pointer; background: white; border: 1px solid #eee; border-radius: 12px; font-family: 'Outfit', sans-serif; font-size: 0.9rem; color: var(--text-dark); transition: background 0.2s, color 0.2s, border-color 0.2s; white-space: nowrap;">
                            <i class="fa-solid fa-comment-dots"></i>
                            <span>Com observação</span>
                        </button>
                        <button id="historyExtraVisitsFilterBtn" onclick="toggleHistoryExtraVisitsFilter()" class="filter-select" title="Mostrar apenas Visitas Extras" style="height: 42px; padding: 0 15px; display: flex; align-items: center; gap: 8px; cursor: pointer; background: white; border: 1px solid #eee; border-radius: 12px; font-family: 'Outfit', sans-serif; font-size: 0.9rem; color: var(--text-dark); transition: background 0.2s, color 0.2s, border-color 0.2s; white-space: nowrap;">
                            <i class="fa-solid fa-award"></i>
                            <span>Somente Visitas Extras</span>
                        </button>
                        <div class="filter-select" style="padding: 0 15px; height: 42px; background: white; border: 1px solid #eee; border-radius: 12px; display: flex; align-items: center; gap: 8px;">
                            <i class="fa-solid fa-filter"></i>
                            <select id="historyStatusFilter" onchange="renderHistoryViewData()" style="border: none; background: transparent; outline: none; cursor: pointer;">
                                <option value="all">Todos</option>
                                <option value="resolved">Só resolvidos</option>
                                <option value="active">Não resolvidos</option>
                            </select>
                        </div>
                    </div>
                    <div class="header-actions" style="display: flex; gap: 15px; align-items: center; flex-shrink: 0; justify-content: flex-end;">
                        <button class="btn btn-secondary" onclick="exportHistoryCSV()"><i class="fa-solid fa-file-csv"></i> Exportar CSV</button>
                        <button class="btn btn-primary" onclick="exportHistoryPDF()"><i class="fa-solid fa-file-pdf"></i> Exportar PDF</button>
                    </div>
                </div>
            </div>
            <div class="reports-container" style="display: grid; gap: 24px;">
                <div id="historyBackfillNotice" style="display: none; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 10px; background: #eefbf2; color: #1f6f3f; border: 1px solid #c8e6c9; font-size: 0.9rem;"></div>
                <div>
                    <h3 style="margin-bottom: 10px;">Histórico de Visitas</h3>
                    <table class="reports-table">
                        <thead>
                            <tr>
                                <th>Data</th>
                                <th>Loja</th>
                                <th>Rede</th>
                                <th>Rupturas</th>
                                <th>Status da visita</th>
                                <th>Pontos Extras</th>
                                <th>Observações</th>
                            </tr>
                        </thead>
                        <tbody id="historyVisitsTableBody"></tbody>
                    </table>
                </div>
                <div>
                    <h3 style="margin-bottom: 10px;">Rupturas Resolvidas</h3>
                    <table class="reports-table">
                        <thead>
                            <tr>
                                <th>Produto</th>
                                <th>Loja</th>
                                <th>Visita</th>
                                <th>Resolvido em</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody id="historyResolvedTableBody"></tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    updateHistoryFilterLabels();
    renderHistoryViewData();
}

function renderReportsView() {
    contentArea.innerHTML = `
        <div class="panel">
            <div class="panel-header" style="display: block; margin-bottom: 20px;">
                <h2 style="margin-bottom: 15px;">Histórico de Visitas (Relatórios)</h2>
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; flex-wrap: wrap;">
                    <div class="header-filters" style="display: flex; gap: 15px; align-items: center; flex-wrap: wrap; flex: 1; min-width: 0;">
                        <div class="search-bar" style="width: 200px;">
                            <i class="fa-solid fa-magnifying-glass"></i>
                            <input type="text" id="reportSearch" placeholder="Buscar loja ou item..." oninput="debouncedRenderReportsTable()">
                        </div>
                        <div class="filter-select" style="display: flex; gap: 8px; align-items: center; padding: 0 15px; height: 42px; background: white; border: 1px solid #eee; border-radius: 12px; font-family: 'Outfit', sans-serif;">
                            <i class="fa-regular fa-calendar" style="color: var(--text-light); font-size: 0.9rem;"></i>
                            <input type="date" id="reportStartDate" class="hide-calendar-icon" onchange="renderReportsTable()" title="Data Inicial" style="border: none; padding: 0; outline: none; background: transparent; cursor: pointer; color: var(--text-dark); font-family: 'Outfit', sans-serif; font-size: 0.9rem;" onclick="this.showPicker()">
                            <span style="color: var(--text-light); font-size: 0.85rem;">até</span>
                            <input type="date" id="reportEndDate" class="hide-calendar-icon" onchange="renderReportsTable()" title="Data Final" style="border: none; padding: 0; outline: none; background: transparent; cursor: pointer; color: var(--text-dark); font-family: 'Outfit', sans-serif; font-size: 0.9rem;" onclick="this.showPicker()">
                        </div>
                        <div class="custom-multiselect" style="position: relative; width: 220px;">
                            <button id="networkFilterBtn" class="filter-select" onclick="toggleNetworkDropdown()" style="width: 100%; text-align: left; display: flex; justify-content: space-between; align-items: center; background: white; cursor: pointer; height: 42px; padding: 0 15px;">
                                <span id="networkFilterLabel" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">Todas as Redes</span>
                                <i class="fa-solid fa-chevron-down" style="font-size: 0.8rem; color: var(--text-light); margin-left: 10px;"></i>
                            </button>
                            <div id="networkDropdown" style="display: none; position: absolute; top: calc(100% + 5px); left: 0; right: 0; background: white; border: 1px solid var(--border); border-radius: 6px; z-index: 100; max-height: 280px; overflow-y: auto; box-shadow: 0 4px 12px rgba(0,0,0,0.15); padding: 8px;">
                                <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-bottom: 1px solid #eee; margin-bottom: 4px;">
                                    <input type="checkbox" id="selectAllNetworks" checked onchange="toggleAllNetworks(this)" style="margin-right: 8px; width: 16px; height: 16px; cursor: pointer;">
                                    <strong style="color: var(--text-dark);">Todas as Redes</strong>
                                </label>
                                ${[...new Set(stores.map(s => s.network).filter(Boolean).filter(net => !EXCLUDED_NETWORKS.has(net)))].sort().map(net => `
                                    <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-radius: 4px;">
                                        <input type="checkbox" class="network-checkbox" value="${net}" checked onchange="updateNetworkFilterLabel()" style="margin-right: 8px; width: 15px; height: 15px; cursor: pointer;">
                                        <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-dark); font-size: 0.9rem;">${net}</span>
                                    </label>
                                `).join('')}
                            </div>
                        </div>
                        <div class="custom-multiselect" style="position: relative; width: 220px;">
                            <button id="reportProductFilterBtn" class="filter-select" onclick="toggleDropdown('reportProductDropdown')" title="Mostrar apenas visitas em que o produto ainda está pendente (em ruptura)" style="width: 100%; text-align: left; display: flex; justify-content: space-between; align-items: center; background: white; cursor: pointer; height: 42px; padding: 0 15px;">
                                <span id="reportProductFilterLabel" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">Todos os Produtos</span>
                                <i class="fa-solid fa-chevron-down" style="font-size: 0.8rem; color: var(--text-light); margin-left: 10px;"></i>
                            </button>
                            <div id="reportProductDropdown" style="display: none; position: absolute; top: calc(100% + 5px); left: 0; right: 0; background: white; border: 1px solid var(--border); border-radius: 6px; z-index: 100; max-height: 280px; overflow-y: auto; box-shadow: 0 4px 12px rgba(0,0,0,0.15); padding: 8px;">
                                <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-bottom: 1px solid #eee; margin-bottom: 4px;">
                                    <input type="checkbox" id="selectAllReportProducts" checked onchange="toggleAllReportProducts(this)" style="margin-right: 8px; width: 16px; height: 16px; cursor: pointer;">
                                    <strong style="color: var(--text-dark);">Todos os Produtos</strong>
                                </label>
                                ${[...products].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt-BR', { numeric: true })).map(prod => `
                                    <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-radius: 4px;">
                                        <input type="checkbox" class="report-product-checkbox" value="${prod.id}" checked onchange="updateReportProductFilterLabel()" style="margin-right: 8px; width: 15px; height: 15px; cursor: pointer;">
                                        <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-dark); font-size: 0.9rem;">${prod.name}</span>
                                    </label>
                                `).join('')}
                            </div>
                        </div>
                        <button id="reportExtraPointsFilterBtn" onclick="toggleReportExtraPointsFilter()" class="filter-select" title="Mostrar apenas visitas com pontos extras" style="height: 42px; padding: 0 15px; display: flex; align-items: center; gap: 8px; cursor: pointer; background: white; border: 1px solid #eee; border-radius: 12px; font-family: 'Outfit', sans-serif; font-size: 0.9rem; color: var(--text-dark); transition: background 0.2s, color 0.2s, border-color 0.2s; white-space: nowrap;">
                            <i class="fa-solid fa-star"></i>
                            <span>Com ponto extra</span>
                        </button>
                        <button id="reportObservationFilterBtn" onclick="toggleReportObservationFilter()" class="filter-select" title="Mostrar apenas visitas com observações" style="height: 42px; padding: 0 15px; display: flex; align-items: center; gap: 8px; cursor: pointer; background: white; border: 1px solid #eee; border-radius: 12px; font-family: 'Outfit', sans-serif; font-size: 0.9rem; color: var(--text-dark); transition: background 0.2s, color 0.2s, border-color 0.2s; white-space: nowrap;">
                            <i class="fa-solid fa-comment-dots"></i>
                            <span>Com observação</span>
                        </button>
                        <button id="reportExtraVisitsFilterBtn" onclick="toggleReportExtraVisitsFilter()" class="filter-select" title="Mostrar apenas Visitas Extras" style="height: 42px; padding: 0 15px; display: flex; align-items: center; gap: 8px; cursor: pointer; background: white; border: 1px solid #eee; border-radius: 12px; font-family: 'Outfit', sans-serif; font-size: 0.9rem; color: var(--text-dark); transition: background 0.2s, color 0.2s, border-color 0.2s; white-space: nowrap;">
                            <i class="fa-solid fa-award"></i>
                            <span>Somente Visitas Extras</span>
                        </button>
                        <button
                            id="reportRuptureFilterBtn"
                            onclick="toggleRuptureFilter()"
                            class="filter-select"
                            title="Mostrar apenas lojas com ruptura nesta visita"
                            style="height: 42px; padding: 0 15px; display: flex; align-items: center; gap: 8px; cursor: pointer; background: white; border: 1px solid #eee; border-radius: 12px; font-family: 'Outfit', sans-serif; font-size: 0.9rem; color: var(--text-dark); transition: background 0.2s, color 0.2s, border-color 0.2s; white-space: nowrap;"
                        >
                            <i class="fa-solid fa-triangle-exclamation" style="font-size: 0.85rem;"></i>
                            Em Ruptura
                        </button>
                    </div>
                    <div class="header-actions" style="display: flex; gap: 15px; align-items: center; flex-shrink: 0; justify-content: flex-end;">
                        <button class="btn btn-secondary" onclick="exportVisitsCSV()">
                            <i class="fa-solid fa-file-csv"></i> Exportar CSV
                        </button>
                        <button class="btn btn-primary" onclick="exportVisitsPDF()">
                            <i class="fa-solid fa-file-pdf"></i> Exportar PDF
                        </button>
                        <button id="bulkDeleteBtn" class="btn btn-danger" style="display: none;" onclick="deleteSelectedVisits()">
                            <i class="fa-solid fa-trash"></i> Excluir Selecionados
                        </button>
                    </div>
                </div>
            </div>
            <div class="reports-container">
                <table class="reports-table">
                    <thead>
                        <tr>
                            <th><input type="checkbox" id="selectAllVisits" onclick="toggleSelectAll(this)"></th>
                            <th>Data</th>
                            <th>Loja</th>
                            <th>Rede</th>
                            <th>Rupturas</th>
                            <th>Fotos</th>
                            <th>Pontos Extras</th>
                            <th>Observações</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody id="reportsTableBody">
                        <!-- Visitas aqui -->
                    </tbody>
                </table>
            </div>
        </div>
    `;
    renderReportsTable();
}

function renderDashboardView() {
    contentArea.innerHTML = `
        <div id="pedidoReminder"></div>
        <div class="dashboard-stats">
            <div class="stat-card">
                <div class="stat-icon red"><i class="fa-solid fa-store"></i></div>
                <div class="stat-details">
                    <h3>Lojas Totais</h3>
                    <p id="totalStores">${stores.length}</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon blue"><i class="fa-solid fa-calendar-check"></i></div>
                <div class="stat-details">
                    <h3>Visitas no Período</h3>
                    <p id="totalVisits">${typeof getGlobalFilteredVisits === 'function' ? getGlobalFilteredVisits().length : visits.length}</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon orange"><i class="fa-solid fa-triangle-exclamation"></i></div>
                <div class="stat-details">
                    <h3>Taxa de Ruptura</h3>
                    <p id="ruptureRate">${calculateRuptureRate()}%</p>
                </div>
            </div>
        </div>

        <div class="dashboard-grid">
            <!-- Linha 1: Operacional -->
            <div class="panel store-status">
                <div class="panel-header">
                    <h2>Status das Lojas</h2>
                </div>
                <div class="store-list" id="dashboardStoreList">
                    <!-- Injected by JS -->
                </div>
            </div>

            <div class="panel rupture-trends">
                <div class="panel-header">
                    <h2>Alerta de Produtos em Ruptura</h2>
                    <span class="badge-count" id="activeRupturesCount">${validatedRuptures.length}</span>
                </div>
                <div class="rupture-search-bar">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <input type="text" id="ruptureStoreSearch" placeholder="Pesquisar por loja..." oninput="debouncedFilterRupturesByStore()">
                </div>
                <div class="rupture-management-list" id="dashboardProductAlerts">
                    <!-- Injected by JS -->
                </div>
            </div>

            <!-- Linha 2: Estratégico (Compacto) -->
            <div class="panel ranking-panel" style="max-height: 300px; overflow-y: auto;">
                <div class="panel-header">
                    <h2>TOP 5: Atenção</h2>
                    <i class="fa-solid fa-ranking-star" style="color: var(--primary-red);"></i>
                </div>
                <div class="ranking-list" id="attentionRanking">
                    <!-- Injected by JS -->
                </div>
            </div>

            <div class="panel critical-delay-panel" style="max-height: 300px; overflow-y: auto;">
                <div class="panel-header">
                    <h2>Atraso Crítico (+14 dias)</h2>
                    <i class="fa-solid fa-triangle-exclamation" style="color: orange;"></i>
                </div>
                <div class="critical-list" id="criticalDelayList">
                    <!-- Injected by JS -->
                </div>
            </div>
        </div>
    `;
    
    // Re-link dynamic elements
    renderDashboard(); 
    renderValidatedRuptures();
    renderAttentionRanking();
    renderCriticalDelays();
    renderPedidoReminder();
}

function renderAttentionRanking() {
    const container = document.getElementById('attentionRanking');
    if (!container) return;
    container.innerHTML = '';

    const fVisits = typeof getGlobalFilteredVisits === 'function' ? getGlobalFilteredVisits() : visits;
    const fRuptures = typeof getGlobalFilteredRuptures === 'function' ? getGlobalFilteredRuptures() : validatedRuptures;

    // Se não houver visitas E não houver rupturas validadas no filtro, não mostra ranking
    if (fVisits.length === 0 && fRuptures.length === 0) {
        container.innerHTML = '<p class="empty-state" style="padding: 10px;">Aguardando dados para gerar ranking...</p>';
        return;
    }

    const now = new Date();
    const fStores = typeof getGlobalFilteredStores === 'function' ? getGlobalFilteredStores() : stores;
    const ranked = fStores.map(store => {
        const lastVisitDate = store.lastVisit ? new Date(store.lastVisit) : null;
        const daysSince = lastVisitDate ? Math.floor((now - lastVisitDate) / (1000 * 60 * 60 * 24)) : 0;
        const ruptureCount = fRuptures.filter(r => r.storeId === store.id).length;
        
        // Só gera score se tiver pelo menos um motivo de atenï¿½ï¿½o
        return {
            ...store,
            score: (ruptureCount * 5) + daysSince
        };
    }).filter(s => s.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);

    if (ranked.length === 0) {
        container.innerHTML = '<p class="empty-state" style="padding: 10px;">Nenhuma loja requer atenï¿½ï¿½o imediata.</p>';
        return;
    }

    ranked.forEach((store, index) => {
        const item = document.createElement('div');
        item.className = 'ranking-item';
        item.innerHTML = `
            <div class="rank-number">${index + 1}</div>
            <div class="rank-info">
                <strong>${store.name}</strong>
                <span>Score de Risco: ${store.score}</span>
            </div>
            <button class="btn-icon" onclick="openVisitForStore('${store.id}')"><i class="fa-solid fa-location-arrow"></i></button>
        `;
        container.appendChild(item);
    });
}

function renderCriticalDelays() {
    const container = document.getElementById('criticalDelayList');
    if (!container) return;
    container.innerHTML = '';

    const now = new Date();
    const fStores = typeof getGlobalFilteredStores === 'function' ? getGlobalFilteredStores() : stores;
    // Só entra no atraso crítico se já tiver sido visitada alguma vez (para ter um parâmetro)
    const critical = fStores.filter(store => {
        if (!store.lastVisit) return false; 
        const lastVisitDate = new Date(store.lastVisit);
        const daysSince = Math.floor((now - lastVisitDate) / (1000 * 60 * 60 * 24));
        return daysSince >= 14;
    }).sort((a, b) => {
        const dateA = new Date(a.lastVisit);
        const dateB = new Date(b.lastVisit);
        return dateA - dateB;
    });

    if (critical.length === 0) {
        container.innerHTML = '<p class="empty-state" style="padding: 10px;">Aguardando histórico de visitas...</p>';
        return;
    }

    critical.forEach(store => {
        const days = store.lastVisit ? Math.floor((now - new Date(store.lastVisit)) / (1000 * 60 * 60 * 24)) : '8';
        const item = document.createElement('div');
        item.className = 'critical-item';
        item.innerHTML = `
            <div class="critical-info">
                <strong>${store.name}</strong>
                <span>Sem visita há ${days} dias</span>
            </div>
            <i class="fa-solid fa-circle-exclamation" style="color: var(--primary-red);"></i>
        `;
        container.appendChild(item);
    });
}

function renderStoresListView() {
    const uniqueNetworks = [...new Set(stores.map(s => s.network))].filter(n => n).sort();
    let networkOptionsHtml = `
        <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-bottom: 1px solid #eee; margin-bottom: 4px;">
            <input type="checkbox" id="storeSelectAllNetworks" checked onchange="toggleAllStoreNetworks(this)" style="margin-right: 8px; width: 16px; height: 16px;"> 
            <span style="font-family: 'Outfit', sans-serif; font-size: 0.85rem;">Todas as Redes</span>
        </label>
    `;
    uniqueNetworks.forEach(net => {
        networkOptionsHtml += `
            <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer;">
                <input type="checkbox" class="store-network-checkbox" value="${net}" checked onchange="updateStoreFilters()" style="margin-right: 8px; width: 16px; height: 16px;">
                <span style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark);">${net}</span>
            </label>
        `;
    });

    contentArea.innerHTML = `
        <div class="panel">
            <div class="panel-header" style="flex-direction: column; align-items: flex-start; gap: 15px;">
                <div style="display: flex; justify-content: space-between; width: 100%; align-items: center; flex-wrap: wrap; gap: 10px;">
                    <h2>Gestão de Lojas (<span id="storePageCount">${stores.length}</span>)</h2>
                    <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                        <button class="btn btn-secondary btn-small" onclick="exportStoresCSV()"><i class="fa-solid fa-file-csv"></i> Exportar CSV</button>
                        <button class="btn btn-primary btn-small" onclick="exportStoresPDF()"><i class="fa-solid fa-file-pdf"></i> Exportar PDF</button>
                        <div class="search-bar" style="width: 250px;">
                            <i class="fa-solid fa-magnifying-glass"></i>
                            <input type="text" id="storePageSearch" placeholder="Buscar loja ou produto..." oninput="updateStoreFilters()">
                        </div>
                    </div>
                </div>
                
                <div class="store-filters" style="display: flex; gap: 15px; width: 100%; align-items: center; background: #f9f9f9; padding: 10px 15px; border-radius: 12px; border: 1px solid #eee; flex-wrap: wrap;">
                    
                    <!-- Network Filter -->
                    <div class="checkbox-dropdown filter-select" id="storeNetworkDropdownContainer" style="height: 40px; background: white; border: 1px solid #eee; border-radius: 8px; min-width: 180px; position: relative;">
                        <div class="dropdown-header" onclick="toggleDropdown('storeNetworkOptions')" style="height: 100%; display: flex; align-items: center; padding: 0 15px; cursor: pointer; justify-content: space-between;">
                            <span id="storeSelectedNetworksText" style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 130px;">Todas as Redes</span>
                            <i class="fa-solid fa-chevron-down" style="color: var(--text-light); font-size: 0.8rem;"></i>
                        </div>
                        <div class="dropdown-options" id="storeNetworkOptions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: white; border: 1px solid #eee; border-radius: 8px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); z-index: 1000; max-height: 250px; overflow-y: auto; padding: 10px;">
                            ${networkOptionsHtml}
                        </div>
                    </div>

                    <!-- Status Filter -->
                    <div class="checkbox-dropdown filter-select" id="storeStatusDropdownContainer" style="height: 40px; background: white; border: 1px solid #eee; border-radius: 8px; min-width: 180px; position: relative;">
                         <div class="dropdown-header" onclick="toggleDropdown('storeStatusOptions')" style="height: 100%; display: flex; align-items: center; padding: 0 15px; cursor: pointer; justify-content: space-between;">
                            <span id="storeSelectedStatusText" style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 130px;">Todos os Status</span>
                            <i class="fa-solid fa-chevron-down" style="color: var(--text-light); font-size: 0.8rem;"></i>
                        </div>
                        <div class="dropdown-options" id="storeStatusOptions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: white; border: 1px solid #eee; border-radius: 8px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); z-index: 1000; padding: 10px;">
                            <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-bottom: 1px solid #eee; margin-bottom: 4px;">
                                <input type="checkbox" id="storeSelectAllStatus" checked onchange="toggleAllStoreStatus(this)" style="margin-right: 8px; width: 16px; height: 16px;"> 
                                <span style="font-family: 'Outfit', sans-serif; font-size: 0.85rem;">Todos</span>
                            </label>
                            <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer;">
                                <input type="checkbox" class="store-status-checkbox" value="visited" checked onchange="updateStoreFilters()" style="margin-right: 8px; width: 16px; height: 16px;"> 
                                <span class="status-indicator visited" style="margin-right: 5px; position: static;"></span> 
                                <span style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark);">Visitada</span>
                            </label>
                            <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer;">
                                <input type="checkbox" class="store-status-checkbox" value="overdue" checked onchange="updateStoreFilters()" style="margin-right: 8px; width: 16px; height: 16px;"> 
                                <span class="status-indicator overdue" style="margin-right: 5px; position: static;"></span> 
                                <span style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark);">Em Atraso</span>
                            </label>
                            <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer;">
                                <input type="checkbox" class="store-status-checkbox" value="pending" checked onchange="updateStoreFilters()" style="margin-right: 8px; width: 16px; height: 16px;"> 
                                <span class="status-indicator pending" style="margin-right: 5px; position: static;"></span> 
                                <span style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark);">Sem Visita/Nunca</span>
                            </label>
                        </div>
                    </div>
                    
                    <!-- Date Filter -->
                    <div style="display: flex; align-items: center; gap: 8px; background: white; border: 1px solid #eee; border-radius: 8px; padding: 0 10px; height: 40px;">
                        <i class="fa-regular fa-calendar" style="color: var(--text-light); font-size: 0.85rem;"></i>
                        <input type="date" id="storeFilterStartDate" onchange="updateStoreFilters()" style="border: none; outline: none; font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark); background: transparent;">
                        <span style="color: var(--text-light); font-size: 0.85rem;">até</span>
                        <input type="date" id="storeFilterEndDate" onchange="updateStoreFilters()" style="border: none; outline: none; font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark); background: transparent;">
                    </div>
                    
                </div>
            </div>
            <div class="store-grid-full" id="storePageList">
                <!-- Injected by JS -->
            </div>
        </div>
    `;
    
    updateStoreFilters();
}

window.toggleAllStoreNetworks = function(master) {
    document.querySelectorAll('.store-network-checkbox').forEach(cb => cb.checked = master.checked);
    updateStoreFilters();
};

window.toggleAllStoreStatus = function(master) {
    document.querySelectorAll('.store-status-checkbox').forEach(cb => cb.checked = master.checked);
    updateStoreFilters();
};

window.updateStoreFilters = function() {
    // 1. Update Labels
    const netBoxes = document.querySelectorAll('.store-network-checkbox');
    const checkedNets = Array.from(netBoxes).filter(cb => cb.checked);
    const netLabel = document.getElementById('storeSelectedNetworksText');
    if (netLabel) {
        if (checkedNets.length === 0) netLabel.textContent = 'Nenhuma rede';
        else if (checkedNets.length === netBoxes.length) netLabel.textContent = 'Todas as Redes';
        else if (checkedNets.length === 1) netLabel.textContent = checkedNets[0].value;
        else netLabel.textContent = `${checkedNets.length} selecionadas`;
        
        const allNetBtn = document.getElementById('storeSelectAllNetworks');
        if (allNetBtn) allNetBtn.checked = (checkedNets.length === netBoxes.length);
    }

    const statusBoxes = document.querySelectorAll('.store-status-checkbox');
    const checkedStatus = Array.from(statusBoxes).filter(cb => cb.checked);
    const statusLabel = document.getElementById('storeSelectedStatusText');
    if (statusLabel) {
        if (checkedStatus.length === 0) statusLabel.textContent = 'Nenhum status';
        else if (checkedStatus.length === statusBoxes.length) statusLabel.textContent = 'Todos os Status';
        else if (checkedStatus.length === 1) statusLabel.textContent = checkedStatus[0].nextElementSibling.nextElementSibling.textContent.trim();
        else statusLabel.textContent = `${checkedStatus.length} selecionados`;

        const allStatusBtn = document.getElementById('storeSelectAllStatus');
        if (allStatusBtn) allStatusBtn.checked = (checkedStatus.length === statusBoxes.length);
    }

    renderStorePageItems();
};

function getStoreLatestExtraPoints(storeId) {
    const storeVisits = getStoreVisitsIndexed(storeId); // já ordenadas: mais recente primeiro
    if (storeVisits.length > 0) {
        return storeVisits[0].extraPoints || [];
    }
    return [];
}

// Período usado para calcular o status das lojas na tela "Gestão de Lojas": se o
// usuário não escolheu datas, usa os últimos 7 dias corridos até hoje (mesma janela
// rolante que checkOverdueStores() já usa pra definir o status "atual" das lojas —
// então sem filtro de data o resultado é idêntico ao status global de sempre). Se só
// uma ponta foi preenchida, a outra usa esse mesmo padrão de 7 dias / hoje.
function getStoreListPeriod() {
    const startDateVal = document.getElementById('storeFilterStartDate')?.value;
    const endDateVal = document.getElementById('storeFilterEndDate')?.value;

    const now = new Date();
    now.setHours(23, 59, 59, 999);
    const periodEnd = endDateVal ? new Date(endDateVal + 'T23:59:59') : now;

    let periodStart;
    if (startDateVal) {
        periodStart = new Date(startDateVal + 'T00:00:00');
    } else {
        periodStart = new Date(periodEnd);
        periodStart.setDate(periodStart.getDate() - 7);
        periodStart.setHours(0, 0, 0, 0);
    }

    return { periodStart, periodEnd };
}

// Status da loja dentro de um período específico (em vez do status global "de hoje"):
// nunca visitada = pending; teve visitas suficientes (>= frequência) dentro do
// período = visited; teve histórico mas não o suficiente nesse período = overdue.
// Mesma lógica de checkOverdueStores(), só que parametrizada pelo período em vez de
// fixa nos últimos 7 dias a partir de agora.
function computeStorePeriodStatus(store, periodStart, periodEnd) {
    if (!store.lastVisit) return 'pending';
    const freq = store.frequency || 1;
    const visitsInPeriod = getStoreVisitsIndexed(store.id).filter(v => {
        const vDate = new Date(v.date + 'T12:00:00');
        return vDate >= periodStart && vDate <= periodEnd;
    }).length;
    return visitsInPeriod >= freq ? 'visited' : 'overdue';
}

function getFilteredStoresList() {
    const searchInput = document.getElementById('storePageSearch');
    const filterText = searchInput ? searchInput.value.toLowerCase() : '';

    const netCheckboxes = document.querySelectorAll('.store-network-checkbox:checked');
    const checkedNets = Array.from(netCheckboxes).map(cb => cb.value);
    const statusCheckboxes = document.querySelectorAll('.store-status-checkbox:checked');
    const checkedStatus = Array.from(statusCheckboxes).map(cb => cb.value);

    const { periodStart, periodEnd } = getStoreListPeriod();

    return stores.filter(s => {
        // Search Filter
        const matchesSearch = (s.name || '').toLowerCase().includes(filterText) || (s.network || '').toLowerCase().includes(filterText);
        if (!matchesSearch) return false;

        // Network Filter
        if (checkedNets.length > 0 && !checkedNets.includes(s.network)) return false;
        if (checkedNets.length === 0) return false;

        // Status Filter — calculado dentro do período selecionado (ou dos últimos
        // 7 dias, se nenhuma data foi escolhida), não mais o status global da loja.
        const sStatus = computeStorePeriodStatus(s, periodStart, periodEnd);
        if (checkedStatus.length > 0 && !checkedStatus.includes(sStatus)) return false;
        if (checkedStatus.length === 0) return false;

        return true;
    });
}

function renderStorePageItems() {
    const container = document.getElementById('storePageList');
    if (!container) return;

    container.innerHTML = '';

    const filtered = getFilteredStoresList();
    const { periodStart, periodEnd } = getStoreListPeriod();

    const storePageCount = document.getElementById('storePageCount');
    if (storePageCount) storePageCount.textContent = filtered.length;

    filtered.forEach(store => {
        const item = document.createElement('div');
        const eps = getStoreLatestExtraPoints(store.id);
        const periodStatus = computeStorePeriodStatus(store, periodStart, periodEnd);
        item.className = 'store-card-full' + (eps.length > 0 ? ' has-extra-point' : '');
        item.innerHTML = `
            <div class="store-main-info">
                <span class="status-indicator ${periodStatus}"></span>
                <strong>${store.name}</strong>
                <span class="network-tag">${store.network}</span>
                ${eps.map(ep => `<span class="badge-extra-point">${ep}</span>`).join('')}
            </div>
            <div class="store-meta">
                <span>Frequência: ${store.frequency || 1}x/sem</span>
                <button class="btn btn-secondary btn-small" onclick="openVisitForStore('${store.id}')">Visitar</button>
            </div>
        `;
        container.appendChild(item);
    });
}

// ===================================================================
// ROTAS — view principal, montagem manual/automática, exportação
// ===================================================================

function formatMinutesAsClock(totalMin) {
    const h = Math.floor(totalMin / 60) % 24;
    const m = Math.round(totalMin % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatDurationHuman(totalMin) {
    const h = Math.floor(totalMin / 60);
    const m = Math.round(totalMin % 60);
    return h > 0 ? `${h}h${m > 0 ? ' ' + m + 'min' : ''}` : `${m}min`;
}

function renderRoutesView() {
    const geoCount = stores.filter(s => s.lat && s.lng).length;

    contentArea.innerHTML = `
        <div class="panel">
            <div class="panel-header" style="flex-wrap: wrap; gap: 12px;">
                <h2>Planejamento de Rotas</h2>
                <div style="display:flex; align-items:center; gap:12px; flex-wrap: wrap;">
                    <span class="route-geo-coverage"><i class="fa-solid fa-location-dot"></i> ${geoCount} de ${stores.length} lojas com coordenadas</span>
                    <button class="btn btn-primary" onclick="openRouteBuilder('auto')"><i class="fa-solid fa-plus"></i> Novo Plano Semanal</button>
                </div>
            </div>
            <div id="routePlanListArea" class="route-plan-list"></div>
        </div>
        <div id="routeWeekViewArea"></div>
    `;

    renderRoutePlanList();
}

function renderRoutePlanList() {
    const area = document.getElementById('routePlanListArea');
    if (!area) return;

    if (!routePlans || routePlans.length === 0) {
        area.innerHTML = `<p class="empty-state">Nenhum plano de rota criado ainda. Clique em "Novo Plano Semanal" para começar.</p>`;
        return;
    }

    const sorted = [...routePlans].sort((a, b) => (b.weekStart || '').localeCompare(a.weekStart || ''));
    area.innerHTML = sorted.map(plan => {
        const storeCount = (plan.days || []).reduce((acc, day) => acc + (day && day.stops ? day.stops.length : 0), 0);
        return `
            <div class="route-plan-card">
                <div>
                    <strong>Semana de ${formatDate(plan.weekStart)}</strong>
                    <div style="color: var(--text-muted); font-size: 0.85rem; margin-top: 2px;">
                        ${plan.promoterName ? `Promotor: ${plan.promoterName} · ` : ''}${storeCount} paradas · ${plan.mode === 'auto' ? 'Sugestão automática' : 'Montagem manual'}
                    </div>
                </div>
                <div style="display:flex; gap:8px; flex-wrap: wrap;">
                    <button class="btn btn-secondary btn-small" onclick="openRoutePlan('${plan.id}')"><i class="fa-solid fa-eye"></i> Abrir</button>
                    <button class="btn btn-secondary btn-small" onclick="exportWeeklyRoutePDF('${plan.id}')"><i class="fa-solid fa-file-pdf"></i> Exportar PDF</button>
                    <button class="btn-icon text-red" title="Excluir plano" onclick="deleteRoutePlan('${plan.id}')"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>
        `;
    }).join('');
}

// ---------- Promotor do plano de rota ----------
// Lista dos usuários com "Minha Rota", buscada a cada abertura do montador (assim um
// promotor recém-cadastrado já aparece). O plano guarda o login (promoterUser), que é o
// que faz a rota aparecer no celular dele, e o nome para exibição.
async function loadPromoters() {
    const result = (typeof Storage !== 'undefined' && Storage.isServer) ? await Storage.listPromoters() : null;
    return (result && result.ok) ? result.promoters : null;
}

// Seletor de promotor; sem promotores cadastrados (ou sem servidor), um campo de texto livre.
function promoterFieldHtml(selectId, textId, currentUser, currentName) {
    setTimeout(async () => {
        const list = await loadPromoters();
        const holder = document.getElementById(selectId + 'Holder');
        if (!holder) return;
        if (!list || list.length === 0) {
            // Sem promotor cadastrado (ou sem resposta do servidor): fica o campo de texto, só para identificar o plano
            holder.insertAdjacentHTML('beforeend', `<p style="font-size: 0.78rem; color: var(--text-muted); margin-top: 6px;">${list
                ? 'Nenhum promotor cadastrado. Para a rota aparecer no celular dele, crie o usuário em <strong>Usuários</strong> com o atalho <strong>Promotor</strong> e abra este plano de novo.'
                : 'Não foi possível carregar a lista de promotores. O nome digitado aqui serve só para identificar o plano.'}</p>`);
            return;
        }
        holder.innerHTML = `
            <select id="${selectId}" onchange="onRoutePromoterChange('${selectId}')">
                <option value="">Sem promotor definido</option>
                ${list.map(p => `<option value="${escapeHtml(p.username)}" ${p.username === currentUser ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}
            </select>
            <p style="font-size: 0.78rem; color: var(--text-muted); margin-top: 6px;">A rota aparece na tela "Minha Rota" do promotor escolhido.</p>`;
    }, 0);
    return `<div id="${selectId}Holder"><input type="text" id="${textId}" value="${escapeHtml(currentName)}" placeholder="Nome do promotor"${textId === 'routeManualPromoterName' ? ' oninput="window._routeManualDraftPlan.promoterName = this.value"' : ''}></div>`;
}

window.onRoutePromoterChange = function(selectId) {
    if (selectId !== 'routeManualPromoterUser' || !window._routeManualDraftPlan) return;
    const select = document.getElementById(selectId);
    window._routeManualDraftPlan.promoterUser = select.value || undefined;
    window._routeManualDraftPlan.promoterName = select.value ? select.selectedOptions[0].textContent.trim() : '';
};

// ---------- Fotos: câmera, localização e carimbo ----------
// A foto só vem da câmera (campo com capture="environment"); junto com ela vão a
// localização do GPS e a hora do celular. O servidor grava a hora oficial e calcula a
// distância até a loja. O carimbo fica desenhado na própria imagem.
const PHOTO_MAX_SIDE = 1280;
const PHOTO_NEAR_STORE_METERS = 300;

function getCurrentLocation() {
    return new Promise(resolve => {
        if (!navigator.geolocation) { resolve(null); return; }
        navigator.geolocation.getCurrentPosition(
            pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy) }),
            () => resolve(null),
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
        );
    });
}

function loadImageFile(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = err => { URL.revokeObjectURL(url); reject(err); };
        img.src = url;
    });
}

// Reduz a foto e desenha o carimbo (loja, data/hora, coordenadas, usuário) no rodapé.
// Sem "info", só reduz.
async function stampPhoto(file, info) {
    const img = await loadImageFile(file);
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(img.width, img.height));
    const width = Math.round(img.width * scale);
    const height = Math.round(img.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    if (!info) return canvas.toDataURL('image/jpeg', 0.72);

    const when = new Date(info.deviceTime);
    const lines = [
        info.storeName,
        `${when.toLocaleDateString('pt-BR')} ${when.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` +
            (info.location ? ` · ${info.location.lat.toFixed(5)}, ${info.location.lng.toFixed(5)} (±${info.location.accuracy} m)` : ' · localização indisponível'),
        info.userName
    ].filter(Boolean);
    const fontSize = Math.max(14, Math.round(width / 42));
    const lineHeight = Math.round(fontSize * 1.3);
    const boxHeight = lineHeight * lines.length + Math.round(fontSize * 0.8);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, height - boxHeight, width, boxHeight);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 ${fontSize}px Arial, sans-serif`;
    ctx.textBaseline = 'top';
    lines.forEach((line, i) => ctx.fillText(line, Math.round(fontSize * 0.6), height - boxHeight + Math.round(fontSize * 0.4) + i * lineHeight, width - fontSize));
    return canvas.toDataURL('image/jpeg', 0.72);
}

// Fotos que não chegaram ao servidor (sem sinal) ficam guardadas neste aparelho e são
// reenviadas na próxima sincronização.
const PHOTO_OUTBOX_KEY = 'hr_photo_outbox';
let photoOutboxRunning = false;

async function uploadVisitPhotos(visitId, items) {
    const urls = [];
    const pending = [];
    for (const item of items) {
        const result = (typeof Storage !== 'undefined' && Storage.isServer) ? await Storage.uploadPhoto(item.b64, visitId, item.meta) : null;
        if (result) urls.push(result.url);
        else pending.push({ visitId, b64: item.b64, meta: item.meta });
    }
    if (pending.length > 0 && typeof Storage !== 'undefined' && Storage.isServer) {
        const outbox = (await IndexedDBHelper.get(PHOTO_OUTBOX_KEY)) || [];
        await IndexedDBHelper.set(PHOTO_OUTBOX_KEY, outbox.concat(pending));
        showToast(`${pending.length} foto(s) sem conexão: serão enviadas automaticamente quando o sinal voltar.`, 'warning');
    }
    photoCache[visitId] = urls.concat(pending.map(p => p.b64));
    return urls;
}

async function processPhotoOutbox() {
    if (photoOutboxRunning || typeof Storage === 'undefined' || !Storage.isServer) return;
    photoOutboxRunning = true;
    try {
        const outbox = (await IndexedDBHelper.get(PHOTO_OUTBOX_KEY)) || [];
        if (outbox.length === 0) return;
        const remaining = [];
        let sent = 0;
        for (const item of outbox) {
            if (remaining.length > 0) { remaining.push(item); continue; } // sem sinal: tenta o resto depois
            const result = await Storage.uploadPhoto(item.b64, item.visitId, item.meta);
            if (result) {
                sent++;
                const list = (photoCache[item.visitId] || []).filter(p => p !== item.b64);
                photoCache[item.visitId] = list.concat(result.url);
            } else {
                remaining.push(item);
            }
        }
        await IndexedDBHelper.set(PHOTO_OUTBOX_KEY, remaining);
        if (sent > 0) {
            showToast(`${sent} foto(s) pendente(s) enviada(s).`, 'success');
            if (outbox.some(item => item.meta && item.meta.source === 'route')) setTimeout(() => syncWithServer(), 0);
        }
    } finally {
        photoOutboxRunning = false;
    }
}

// Os planos de rota ficam só neste navegador; o aviso abaixo é o que os coloca na auditoria.
function logRoutePlanEvent(type, plan) {
    if (!plan || typeof Storage === 'undefined') return;
    Storage.logEvent(type, {
        id: plan.id,
        weekStart: plan.weekStart,
        promoterName: plan.promoterName || '',
        stops: (plan.days || []).reduce((total, day) => total + ((day && day.stops) ? day.stops.length : 0), 0),
        mode: plan.mode === 'auto' ? 'Sugestão automática' : 'Montagem manual'
    });
}

window.deleteRoutePlan = function(planId) {
    if (!confirm('Excluir este plano de rota permanentemente?')) return;
    logRoutePlanEvent('route_delete', routePlans.find(p => p.id === planId));
    routePlans = routePlans.filter(p => p.id !== planId);
    saveAppStateLocally();
    syncWithServer();
    const weekArea = document.getElementById('routeWeekViewArea');
    if (weekArea) weekArea.innerHTML = '';
    renderRoutePlanList();
};

window.openRoutePlan = function(planId) {
    const plan = routePlans.find(p => p.id === planId);
    if (!plan) return;
    const area = document.getElementById('routeWeekViewArea');
    if (!area) return;
    area.innerHTML = renderRouteWeekGridHtml(plan);
};

function renderRouteWeekGridHtml(plan) {
    const unscheduledNote = (plan.unscheduledStoreIds && plan.unscheduledStoreIds.length > 0)
        ? `<p style="color: var(--primary-red); font-size: 0.85rem; margin-top: 10px;"><i class="fa-solid fa-triangle-exclamation"></i> ${plan.unscheduledStoreIds.length} loja(s) não couberam no orçamento de tempo desta semana.</p>`
        : '';

    const dayCards = (plan.days || []).map((day, idx) => {
        if (!day) return '';
        const overBudget = !day.withinBudget;
        const stopsHtml = day.stops.length === 0
            ? `<p style="color: var(--text-muted); font-size: 0.8rem;">Sem paradas.</p>`
            : day.stops.map(stop => {
                const store = stores.find(s => s.id === stop.storeId);
                return `
                    <div class="route-stop">
                        <span class="route-stop-time">${formatMinutesAsClock(stop.arrivalEstimateMin)}</span>
                        <div class="route-stop-name">${store ? store.name : 'Loja removida'}</div>
                        <span class="route-stop-network">${store ? store.network : ''}</span>
                    </div>
                `;
            }).join('');

        return `
            <div class="route-day-card ${overBudget ? 'over-budget' : ''}">
                <div class="route-day-header">
                    <strong>${weekdayLabelPtBR(day.date)}</strong>
                    <span>${formatDate(day.date)}</span>
                </div>
                <div class="route-day-duration">${formatDurationHuman(day.totalDurationMin)} ${overBudget ? '· acima do orçamento' : ''}</div>
                <div>${stopsHtml}</div>
                ${day.stops.length > 0 ? `<button class="btn btn-secondary btn-small" onclick="openRouteInGoogleMaps('${plan.id}', ${idx})"><i class="fa-solid fa-map-location-dot"></i> Abrir no Google Maps</button>` : ''}
            </div>
        `;
    }).join('');

    return `
        <div class="panel" style="margin-top: 20px;">
            <div class="panel-header">
                <h2>Semana de ${formatDate(plan.weekStart)}${plan.promoterName ? ' — ' + plan.promoterName : ''}</h2>
                <button class="btn btn-secondary btn-small" onclick="document.getElementById('routeWeekViewArea').innerHTML=''">Fechar</button>
            </div>
            ${unscheduledNote}
            <div class="route-week-grid">${dayCards}</div>
        </div>
    `;
}

// ---------- Modal: novo plano (automático / manual) ----------

window.openRouteBuilder = function(mode) {
    window._routeManualDraftPlan = window._routeManualDraftPlan || null;
    window._routeManualOrder = [];
    const modal = document.getElementById('routeBuilderModal');
    if (!modal) return;
    modal.style.display = 'flex';
    switchRouteBuilderMode(mode || 'auto');
};

window.switchRouteBuilderMode = function(mode) {
    const body = document.getElementById('routeBuilderBody');
    if (!body) return;
    const toggle = `
        <div class="route-mode-toggle">
            <button class="btn ${mode === 'auto' ? 'btn-primary' : 'btn-secondary'}" onclick="switchRouteBuilderMode('auto')">Sugestão Automática</button>
            <button class="btn ${mode === 'manual' ? 'btn-primary' : 'btn-secondary'}" onclick="switchRouteBuilderMode('manual')">Montagem Manual</button>
        </div>
    `;
    body.innerHTML = toggle + (mode === 'auto' ? renderRouteBuilderAutoHtml() : renderRouteBuilderManualHtml());
};

function nextMondayISO() {
    const d = new Date();
    const day = d.getDay(); // 0=domingo
    const diff = (day === 0) ? 1 : (day === 1 ? 0 : 8 - day);
    d.setDate(d.getDate() + diff);
    return formatISODate(d);
}

function renderRouteBuilderAutoHtml() {
    const geoCount = stores.filter(s => s.lat && s.lng).length;
    const defaultStart = nextMondayISO();

    const uniqueNetworks = [...new Set(stores.map(s => s.network))].filter(n => n).sort();
    const networkOptions = `
        <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-bottom: 1px solid var(--border-color); margin-bottom: 4px;">
            <input type="checkbox" id="routeAutoSelectAllNetworks" checked onchange="toggleAllRouteAutoNetworks(this)" style="margin-right: 8px; width: 16px; height: 16px;">
            <strong style="font-family: 'Outfit', sans-serif; font-size: 0.85rem;">Todas as Redes</strong>
        </label>
    ` + uniqueNetworks.map(net => `
        <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer;">
            <input type="checkbox" class="route-auto-network-checkbox" value="${net}" checked onchange="updateRouteAutoNetworkLabel()" style="margin-right: 8px; width: 16px; height: 16px;">
            <span style="font-family: 'Outfit', sans-serif; font-size: 0.85rem;">${net}</span>
        </label>
    `).join('');

    return `
        <div class="form-group">
            <label>Data de início do plano</label>
            <input type="date" id="routeAutoWeekStart" value="${defaultStart}" oninput="updateRouteAutoWeekdayHint()">
            <p id="routeAutoWeekdayHint" style="font-size: 0.8rem; color: var(--text-muted); margin-top: 6px;">${weekdayLabelPtBR(defaultStart)} — o plano cobre ${ROUTE_PLAN_LENGTH_DAYS} dias corridos a partir desta data.</p>
        </div>
        <div class="form-group">
            <label>Redes incluídas na sugestão</label>
            <div class="checkbox-dropdown filter-select" id="routeAutoNetworkDropdownContainer" style="height: 40px; background: white; border: 1px solid var(--border-color); border-radius: 8px; min-width: 200px; position: relative;">
                <div class="dropdown-header" onclick="toggleDropdown('routeAutoNetworkOptions')" style="height: 100%; display: flex; align-items: center; padding: 0 15px; cursor: pointer; justify-content: space-between;">
                    <span id="routeAutoNetworkFilterLabel" style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 220px;">Todas as Redes</span>
                    <i class="fa-solid fa-chevron-down" style="font-size: 0.8rem;"></i>
                </div>
                <div class="dropdown-options" id="routeAutoNetworkOptions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: white; border: 1px solid var(--border-color); border-radius: 8px; box-shadow: var(--shadow-lg); z-index: 1000; max-height: 220px; overflow-y: auto; padding: 10px;">
                    ${networkOptions}
                </div>
            </div>
        </div>
        <div class="form-group">
            <label>Promotor (opcional)</label>
            ${promoterFieldHtml('routeAutoPromoterUser', 'routeAutoPromoterName', null, '')}
        </div>
        ${geoCount === 0 ? `<p style="color: var(--primary-red); font-size: 0.85rem;">Nenhuma loja tem coordenadas cadastradas ainda — não é possível gerar sugestões.</p>` : ''}
        <div class="form-actions">
            <button class="btn btn-success" ${geoCount === 0 ? 'disabled' : ''} onclick="generateAndSaveAutoPlan()">Gerar e Salvar Plano</button>
        </div>
    `;
}

window.toggleAllRouteAutoNetworks = function(master) {
    document.querySelectorAll('.route-auto-network-checkbox').forEach(cb => cb.checked = master.checked);
    updateRouteAutoNetworkLabel();
};

window.updateRouteAutoNetworkLabel = function() {
    const netBoxes = document.querySelectorAll('.route-auto-network-checkbox');
    const checkedBoxes = Array.from(netBoxes).filter(cb => cb.checked);
    const label = document.getElementById('routeAutoNetworkFilterLabel');
    if (label) {
        if (checkedBoxes.length === 0) label.textContent = 'Nenhuma rede';
        else if (checkedBoxes.length === netBoxes.length) label.textContent = 'Todas as Redes';
        else if (checkedBoxes.length === 1) label.textContent = checkedBoxes[0].value;
        else label.textContent = `${checkedBoxes.length} redes selecionadas`;
    }
    const allBtn = document.getElementById('routeAutoSelectAllNetworks');
    if (allBtn) allBtn.checked = (checkedBoxes.length === netBoxes.length);
};

window.updateRouteAutoWeekdayHint = function() {
    const input = document.getElementById('routeAutoWeekStart');
    const hint = document.getElementById('routeAutoWeekdayHint');
    if (!input || !hint) return;
    if (!input.value) { hint.textContent = ''; return; }
    hint.textContent = `${weekdayLabelPtBR(input.value)} — o plano cobre ${ROUTE_PLAN_LENGTH_DAYS} dias corridos a partir desta data.`;
};

window.updateRouteManualWeekdayHint = function() {
    const input = document.getElementById('routeManualWeekStart');
    const hint = document.getElementById('routeManualWeekdayHint');
    if (!input || !hint) return;
    if (!input.value) { hint.textContent = ''; return; }
    hint.textContent = `${weekdayLabelPtBR(input.value)} — o plano cobre ${ROUTE_PLAN_LENGTH_DAYS} dias corridos a partir desta data.`;
};

window.generateAndSaveAutoPlan = function() {
    const weekStart = document.getElementById('routeAutoWeekStart').value;
    const promoterSelect = document.getElementById('routeAutoPromoterUser');
    const promoterName = (promoterSelect && promoterSelect.value)
        ? promoterSelect.selectedOptions[0].textContent.trim()
        : (document.getElementById('routeAutoPromoterName')?.value.trim() || '');
    if (!weekStart) { alert('Selecione a data de início do plano.'); return; }

    const checkedNets = Array.from(document.querySelectorAll('.route-auto-network-checkbox:checked')).map(cb => cb.value);
    if (checkedNets.length === 0) { alert('Selecione ao menos uma rede.'); return; }

    const eligibleStores = stores.filter(s => s.lat && s.lng && checkedNets.includes(s.network));
    if (eligibleStores.length === 0) { alert('Nenhuma loja com coordenadas cadastradas nas redes selecionadas.'); return; }

    const plan = generateAutoWeekPlan(weekStart, promoterName, eligibleStores);
    const promoterUser = document.getElementById('routeAutoPromoterUser')?.value || '';
    if (promoterUser) plan.promoterUser = promoterUser;
    routePlans.push(plan);
    saveAppStateLocally();
    syncWithServer();
    logRoutePlanEvent('route_create', plan);

    document.getElementById('routeBuilderModal').style.display = 'none';
    renderRoutePlanList();
    window.openRoutePlan(plan.id);
};

function renderRouteBuilderManualHtml() {
    const uniqueNetworks = [...new Set(stores.map(s => s.network))].filter(n => n).sort();
    const networkOptions = `
        <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-bottom: 1px solid var(--border-color); margin-bottom: 4px;">
            <input type="checkbox" id="routeSelectAllNetworks" checked onchange="toggleAllRouteNetworks(this)" style="margin-right: 8px; width: 16px; height: 16px;">
            <strong style="font-family: 'Outfit', sans-serif; font-size: 0.85rem;">Todas as Redes</strong>
        </label>
    ` + uniqueNetworks.map(net => `
        <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer;">
            <input type="checkbox" class="route-network-checkbox" value="${net}" checked onchange="updateRouteStoreChecklist()" style="margin-right: 8px; width: 16px; height: 16px;">
            <span style="font-family: 'Outfit', sans-serif; font-size: 0.85rem;">${net}</span>
        </label>
    `).join('');

    const storeRows = [...stores].sort((a, b) => a.name.localeCompare(b.name)).map(s => {
        const hasCoords = !!(s.lat && s.lng);
        return `
            <div class="route-store-checklist-row checklist-item ${hasCoords ? '' : 'no-coords'}" data-network="${s.network || ''}" data-name="${normalizeText(s.name)}">
                <input type="checkbox" id="routeStoreCb-${s.id}" class="route-store-checkbox" value="${s.id}" ${hasCoords ? '' : 'disabled'}>
                <label for="routeStoreCb-${s.id}">${s.name} <span style="color: var(--text-muted); font-size: 0.75rem;">(${s.network || ''})</span></label>
                ${hasCoords ? '' : '<span style="font-size: 0.7rem; color: var(--text-muted); flex-shrink: 0;" title="Sem coordenadas ainda">sem endereço</span>'}
            </div>
        `;
    }).join('');

    const manualDefaultStart = (window._routeManualDraftPlan && window._routeManualDraftPlan.weekStart) || nextMondayISO();
    const manualStartLocked = !!(window._routeManualDraftPlan && window._routeManualDraftPlan.weekStart);

    return `
        <div class="form-group">
            <label>Data de início do plano</label>
            <input type="date" id="routeManualWeekStart" value="${manualDefaultStart}" oninput="updateRouteManualWeekdayHint()" ${manualStartLocked ? 'disabled' : ''}>
            <p id="routeManualWeekdayHint" style="font-size: 0.8rem; color: var(--text-muted); margin-top: 6px;">${weekdayLabelPtBR(manualDefaultStart)}${manualStartLocked ? ' — já travada, pois este plano já tem dias atribuídos' : ` — o plano cobre ${ROUTE_PLAN_LENGTH_DAYS} dias corridos a partir desta data`}.</p>
        </div>
        <div class="checkbox-dropdown filter-select" id="routeNetworkDropdownContainer" style="height: 40px; background: white; border: 1px solid var(--border-color); border-radius: 8px; min-width: 200px; position: relative; margin-bottom: 10px;">
            <div class="dropdown-header" onclick="toggleDropdown('routeNetworkOptions')" style="height: 100%; display: flex; align-items: center; padding: 0 15px; cursor: pointer; justify-content: space-between;">
                <span id="routeNetworkFilterLabel" style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 220px;">Todas as Redes</span>
                <i class="fa-solid fa-chevron-down" style="font-size: 0.8rem;"></i>
            </div>
            <div class="dropdown-options" id="routeNetworkOptions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: white; border: 1px solid var(--border-color); border-radius: 8px; box-shadow: var(--shadow-lg); z-index: 1000; max-height: 220px; overflow-y: auto; padding: 10px;">
                ${networkOptions}
            </div>
        </div>
        <div class="search-bar" style="margin-bottom: 10px;">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="text" id="routeStoreSearch" placeholder="Buscar loja..." oninput="updateRouteStoreChecklist()">
        </div>
        <div class="product-checklist" id="routeStoreChecklist" style="height: 220px;">
            ${storeRows}
            <p id="routeStoreChecklistEmpty" class="empty-state" style="display:none; padding: 1.5rem 0;">Nenhuma loja encontrada para os filtros atuais.</p>
        </div>
        <div class="form-actions" style="display:flex; gap:10px; margin-top: 10px;">
            <button class="btn btn-secondary" style="flex:1;" onclick="clearRouteStoreSelection()"><i class="fa-solid fa-eraser"></i> Limpar Seleção</button>
            <button class="btn btn-secondary" style="flex:1;" onclick="optimizeManualRoute()"><i class="fa-solid fa-route"></i> Otimizar Ordem</button>
        </div>
        <div id="routeManualResult"></div>
        <div id="routeManualDraftSummary"></div>
    `;
}

window.toggleAllRouteNetworks = function(master) {
    document.querySelectorAll('.route-network-checkbox').forEach(cb => cb.checked = master.checked);
    updateRouteStoreChecklist();
};

window.updateRouteStoreChecklist = function() {
    const netBoxes = document.querySelectorAll('.route-network-checkbox');
    const checkedBoxes = Array.from(netBoxes).filter(cb => cb.checked);
    const checkedNets = checkedBoxes.map(cb => cb.value);
    const search = normalizeText(document.getElementById('routeStoreSearch')?.value || '');

    const label = document.getElementById('routeNetworkFilterLabel');
    if (label) {
        if (checkedBoxes.length === 0) label.textContent = 'Nenhuma rede';
        else if (checkedBoxes.length === netBoxes.length) label.textContent = 'Todas as Redes';
        else if (checkedBoxes.length === 1) label.textContent = checkedNets[0];
        else label.textContent = `${checkedBoxes.length} redes selecionadas`;
    }
    const allBtn = document.getElementById('routeSelectAllNetworks');
    if (allBtn) allBtn.checked = (checkedBoxes.length === netBoxes.length);

    let visibleCount = 0;
    document.querySelectorAll('.route-store-checklist-row').forEach(row => {
        const matchesNet = checkedNets.includes(row.getAttribute('data-network'));
        const matchesSearch = !search || row.getAttribute('data-name').includes(search);
        const visible = matchesNet && matchesSearch;
        row.style.display = visible ? 'flex' : 'none';
        if (visible) visibleCount++;
    });

    const emptyMsg = document.getElementById('routeStoreChecklistEmpty');
    if (emptyMsg) emptyMsg.style.display = visibleCount === 0 ? 'block' : 'none';
};

window.clearRouteStoreSelection = function() {
    document.querySelectorAll('.route-store-checkbox').forEach(cb => { cb.checked = false; });
    window._routeManualOrder = [];
    const resultArea = document.getElementById('routeManualResult');
    if (resultArea) resultArea.innerHTML = '';
};

window.optimizeManualRoute = function() {
    const checkedIds = Array.from(document.querySelectorAll('.route-store-checkbox:checked')).map(cb => cb.value);
    if (checkedIds.length < 1) { alert('Selecione ao menos uma loja.'); return; }
    const selectedStores = checkedIds.map(id => stores.find(s => s.id === id)).filter(Boolean);
    const ordered = buildOptimalRoute(selectedStores);
    window._routeManualOrder = ordered.map(s => s.id);
    renderManualRouteResult();
};

function renderManualRouteResult() {
    const resultArea = document.getElementById('routeManualResult');
    if (!resultArea) return;
    const orderedStores = window._routeManualOrder.map(id => stores.find(s => s.id === id)).filter(Boolean);
    if (orderedStores.length === 0) { resultArea.innerHTML = ''; return; }

    const totalMin = Math.round(routeTotalMinutes(orderedStores));
    const stops = buildDayStops(orderedStores, null);

    const rowsHtml = orderedStores.map((s, idx) => `
        <div class="route-manual-row">
            <div class="route-order-btns">
                <button onclick="moveManualRouteStop(${idx}, -1)" ${idx === 0 ? 'disabled' : ''}><i class="fa-solid fa-caret-up"></i></button>
                <button onclick="moveManualRouteStop(${idx}, 1)" ${idx === orderedStores.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-caret-down"></i></button>
            </div>
            <span class="route-stop-time">${formatMinutesAsClock(stops[idx].arrivalEstimateMin)}</span>
            <div style="flex:1;">
                <div class="route-stop-name">${s.name}</div>
                <div class="route-stop-network">${s.network}</div>
            </div>
        </div>
    `).join('');

    // A data de início pode estar travada (plano já tem dias atribuídos) ou ainda editável;
    // em ambos os casos lemos do campo pra montar as opções de dia com o rótulo real do dia da semana.
    const startInput = document.getElementById('routeManualWeekStart');
    const startDate = (window._routeManualDraftPlan && window._routeManualDraftPlan.weekStart) || (startInput ? startInput.value : nextMondayISO());
    const dayOptions = Array.from({ length: ROUTE_PLAN_LENGTH_DAYS }, (_, i) => {
        const d = formatISODate(addDays(startDate, i));
        return `<option value="${i}">${weekdayLabelPtBR(d)} — ${formatDate(d)}</option>`;
    }).join('');

    const overBudget = totalMin > DAILY_BUDGET_MIN;

    resultArea.innerHTML = `
        <p style="margin-top: 14px; font-weight: 700; color: var(--navy-deep);">Duração total estimada: ${formatDurationHuman(totalMin)} ${overBudget ? '<span style="color: var(--primary-red);">(acima do orçamento diário de 8h)</span>' : ''}</p>
        <div class="route-manual-list">${rowsHtml}</div>
        ${overBudget ? `
        <div style="margin-top: 14px; padding: 12px; background: #fff3f2; border: 1px solid #ffd6d3; border-radius: var(--radius-sm);">
            <p style="font-size: 0.82rem; color: var(--navy-deep); margin: 0 0 8px;">Essa seleção não cabe em um único dia. Em vez de atribuir tudo a um dia só, o sistema pode dividir automaticamente pelos dias seguintes, respeitando o orçamento de 8h/dia e mantendo a ordem já otimizada.</p>
            <button id="splitAcrossDaysBtn" class="btn btn-outline-danger" style="width:100%;" onclick="splitManualRouteAcrossDays()"><i class="fa-solid fa-calendar-week"></i> Dividir Automaticamente pelos Dias</button>
        </div>
        ` : ''}
        <div class="form-group" style="margin-top: 14px;">
            <label>Ou atribuir a rota inteira a um único dia</label>
            <select id="routeManualDaySelect">
                ${dayOptions}
            </select>
        </div>
        <button class="btn btn-secondary" style="width:100%;" onclick="assignManualRouteToDay()"><i class="fa-solid fa-calendar-plus"></i> Adicionar a este dia</button>
    `;
}

// Divide a rota já otimizada (window._routeManualOrder) em blocos que cabem no
// orçamento diário de 8h, sem reordenar nada — só corta a sequência já otimizada
// em pontos de tempo acumulado, preenchendo os dias a partir da data de início do
// plano. Sobras que não couberem nos dias do plano ficam de fora, com aviso.
// O botão funciona como alternância: um segundo clique desfaz, restaurando
// exatamente o estado (dias/travamento da data) de antes do primeiro clique —
// útil caso o usuário tenha clicado sem querer.
window.splitManualRouteAcrossDays = function() {
    const splitBtn = document.getElementById('splitAcrossDaysBtn');

    if (splitBtn && splitBtn.dataset.applied === '1') {
        undoSplitManualRouteAcrossDays();
        return;
    }

    const orderedStores = window._routeManualOrder.map(id => stores.find(s => s.id === id)).filter(Boolean);
    if (orderedStores.length === 0) return;

    const weekStart = (window._routeManualDraftPlan && window._routeManualDraftPlan.weekStart)
        || document.getElementById('routeManualWeekStart')?.value
        || nextMondayISO();

    const dayBuckets = [];
    let current = [];
    let currentMin = 0;
    orderedStores.forEach(store => {
        const lastStore = current[current.length - 1];
        const addMin = estimateVisitDurationMin(store) + (lastStore ? (travelTimeMin(lastStore, store) || 0) : 0);
        if (current.length > 0 && currentMin + addMin > DAILY_BUDGET_MIN) {
            dayBuckets.push(current);
            current = [store];
            currentMin = estimateVisitDurationMin(store);
        } else {
            current.push(store);
            currentMin += addMin;
        }
    });
    if (current.length > 0) dayBuckets.push(current);

    const usableBuckets = dayBuckets.slice(0, ROUTE_PLAN_LENGTH_DAYS);
    const unscheduledCount = dayBuckets.slice(ROUTE_PLAN_LENGTH_DAYS).reduce((sum, b) => sum + b.length, 0);

    // Snapshot de tudo que este clique vai mexer, pra "Desfazer" conseguir voltar
    // exatamente ao estado anterior (inclusive destravar a data, se foi este
    // clique que criou o plano rascunho e travou o campo).
    const planExistedBefore = !!window._routeManualDraftPlan;
    window._routeManualSplitUndo = {
        planExistedBefore,
        daysSnapshotBefore: planExistedBefore ? window._routeManualDraftPlan.days.slice() : null
    };

    if (!window._routeManualDraftPlan) {
        window._routeManualDraftPlan = {
            id: 'route-' + Date.now(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            weekStart,
            promoterName: '',
            mode: 'manual',
            days: new Array(ROUTE_PLAN_LENGTH_DAYS).fill(null)
        };
    }

    usableBuckets.forEach((bucketStores, idx) => {
        const dateStr = formatISODate(addDays(window._routeManualDraftPlan.weekStart, idx));
        window._routeManualDraftPlan.days[idx] = buildDayFromStores(bucketStores, dateStr, null);
    });

    renderManualDraftSummary();
    renderRouteBuilderManualFormOnly();

    // Feedback visual: o botão sai do estilo "contorno" e vira sólido, deixando
    // claro que o clique já surtiu efeito. Clicar de novo desfaz.
    if (splitBtn) {
        splitBtn.dataset.applied = '1';
        splitBtn.classList.remove('btn-outline-danger');
        splitBtn.classList.add('btn-danger');
        splitBtn.title = 'Clique para desfazer a divisão';
        splitBtn.innerHTML = '<i class="fa-solid fa-rotate-left"></i> Dividido pelos Dias';
    }

    if (unscheduledCount > 0) {
        alert(`${unscheduledCount} loja(s) não couberam nos ${ROUTE_PLAN_LENGTH_DAYS} dias deste plano, mesmo dividindo pelo orçamento diário de 8h. Elas ficaram de fora — considere criar um novo plano pra elas a partir da próxima semana.`);
    }
};

function undoSplitManualRouteAcrossDays() {
    const snap = window._routeManualSplitUndo;
    if (!snap) return;

    if (!snap.planExistedBefore) {
        window._routeManualDraftPlan = null;
    } else {
        window._routeManualDraftPlan.days = snap.daysSnapshotBefore;
    }
    window._routeManualSplitUndo = null;

    renderManualDraftSummary();
    renderRouteBuilderManualFormOnly();

    const splitBtn = document.getElementById('splitAcrossDaysBtn');
    if (splitBtn) {
        splitBtn.dataset.applied = '0';
        splitBtn.classList.remove('btn-danger');
        splitBtn.classList.add('btn-outline-danger');
        splitBtn.title = '';
        splitBtn.innerHTML = '<i class="fa-solid fa-calendar-week"></i> Dividir Automaticamente pelos Dias';
    }
}

window.moveManualRouteStop = function(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= window._routeManualOrder.length) return;
    const arr = window._routeManualOrder;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    renderManualRouteResult();
};

window.assignManualRouteToDay = function() {
    const dayIndex = parseInt(document.getElementById('routeManualDaySelect').value, 10);
    const orderedStores = window._routeManualOrder.map(id => stores.find(s => s.id === id)).filter(Boolean);
    if (orderedStores.length === 0) return;

    if (!window._routeManualDraftPlan) {
        const weekStart = document.getElementById('routeManualWeekStart')?.value || nextMondayISO();
        window._routeManualDraftPlan = {
            id: 'route-' + Date.now(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            weekStart,
            promoterName: '',
            mode: 'manual',
            days: new Array(ROUTE_PLAN_LENGTH_DAYS).fill(null)
        };
    }
    const dateStr = formatISODate(addDays(window._routeManualDraftPlan.weekStart, dayIndex));
    window._routeManualDraftPlan.days[dayIndex] = buildDayFromStores(orderedStores, dateStr, null);

    // Essa atribuição manual pode mexer num dia que uma divisão automática anterior
    // também usou — invalida o "desfazer" dela pra nunca apagar por engano algo
    // que o usuário fez depois, e destrava o botão de divisão pra um novo uso.
    window._routeManualSplitUndo = null;
    const splitBtn = document.getElementById('splitAcrossDaysBtn');
    if (splitBtn && splitBtn.dataset.applied === '1') {
        splitBtn.dataset.applied = '0';
        splitBtn.classList.remove('btn-danger');
        splitBtn.classList.add('btn-outline-danger');
        splitBtn.title = '';
        splitBtn.innerHTML = '<i class="fa-solid fa-calendar-week"></i> Dividir Automaticamente pelos Dias';
    }

    renderManualDraftSummary();
    // A data de início trava assim que o primeiro dia é atribuído — reabre o formulário
    // já refletindo isso (campo desabilitado) pra não desalinhar dias já salvos.
    renderRouteBuilderManualFormOnly();
};

// Reaplica só a parte de filtro/checklist do modo manual, preservando o resultado já otimizado
// (evita perder a rota calculada ao travar o campo de data após o primeiro dia ser atribuído).
// Renderiza o campo "Data de início do plano" de acordo com o estado atual —
// travado (somente leitura) se já existe um plano rascunho com dias atribuídos,
// ou editável caso contrário. Chamada tanto ao travar (após atribuir um dia)
// quanto ao destravar (ex: usuário desfez a última atribuição/divisão).
function renderRouteBuilderManualFormOnly() {
    const startGroup = document.getElementById('routeManualWeekStart')?.closest('.form-group');
    if (!startGroup) return;
    const locked = !!window._routeManualDraftPlan;
    const d = locked ? window._routeManualDraftPlan.weekStart : (document.getElementById('routeManualWeekStart')?.value || nextMondayISO());
    startGroup.innerHTML = `
        <label>Data de início do plano</label>
        <input type="date" id="routeManualWeekStart" value="${d}" oninput="updateRouteManualWeekdayHint()" ${locked ? 'disabled' : ''}>
        <p id="routeManualWeekdayHint" style="font-size: 0.8rem; color: var(--text-muted); margin-top: 6px;">${weekdayLabelPtBR(d)}${locked ? ' — já travada, pois este plano já tem dias atribuídos' : ` — o plano cobre ${ROUTE_PLAN_LENGTH_DAYS} dias corridos a partir desta data`}.</p>
    `;
}

function renderManualDraftSummary() {
    const area = document.getElementById('routeManualDraftSummary');
    if (!area) return;
    if (!window._routeManualDraftPlan) { area.innerHTML = ''; return; }
    const plan = window._routeManualDraftPlan;
    const assignedLabels = plan.days
        .map((day, idx) => day ? weekdayLabelPtBR(formatISODate(addDays(plan.weekStart, idx))) : null)
        .filter(Boolean);

    area.innerHTML = `
        <div style="margin-top: 16px; padding: 12px; background: var(--bg-light); border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
            <strong style="font-size: 0.85rem;">Dias já atribuídos neste plano:</strong>
            <p style="font-size: 0.82rem; color: var(--text-muted); margin: 4px 0 10px;">${assignedLabels.join(', ') || 'nenhum ainda'}</p>
            <div class="form-group">
                <label>Promotor (opcional)</label>
                ${promoterFieldHtml('routeManualPromoterUser', 'routeManualPromoterName', plan.promoterUser || null, plan.promoterName || '')}
            </div>
            <button class="btn btn-success" style="width:100%;" onclick="saveManualRoutePlan()">Salvar Plano</button>
        </div>
    `;
}

window.saveManualRoutePlan = function() {
    const plan = window._routeManualDraftPlan;
    if (!plan) return;
    // Preenche dias sem rota atribuída como vazios, pra manter o formato consistente
    for (let idx = 0; idx < ROUTE_PLAN_LENGTH_DAYS; idx++) {
        if (!plan.days[idx]) {
            plan.days[idx] = { date: formatISODate(addDays(plan.weekStart, idx)), stops: [], totalDurationMin: 0, withinBudget: true };
        }
    }
    plan.updatedAt = new Date().toISOString();
    routePlans.push(plan);
    saveAppStateLocally();
    syncWithServer();
    logRoutePlanEvent('route_create', plan);

    window._routeManualDraftPlan = null;
    window._routeManualOrder = [];
    document.getElementById('routeBuilderModal').style.display = 'none';
    renderRoutePlanList();
    window.openRoutePlan(plan.id);
};

// ---------- Exportação em PDF do plano semanal ----------

window.exportWeeklyRoutePDF = function(planId) {
    const plan = routePlans.find(p => p.id === planId);
    if (!plan) return;

    const opt = {
        margin: [10, 10],
        filename: `Rota_Semana_${plan.weekStart}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    const header = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; font-family: 'Outfit', sans-serif; border-bottom: 2px solid #E31E24; padding-bottom: 12px;">
            <div>
                <h1 style="color: #E31E24; margin: 0; font-size: 22px; font-weight: 700;">Hiperroll — Plano de Rota Semanal</h1>
                <h3 style="color: #333; margin: 5px 0 0; font-size: 14px; font-weight: 600;">Semana de ${formatDate(plan.weekStart)}${plan.promoterName ? ' — ' + plan.promoterName : ''}</h3>
            </div>
        </div>
    `;

    const daysHtml = (plan.days || []).map(day => {
        if (!day || day.stops.length === 0) return '';
        const rows = day.stops.map(stop => {
            const store = stores.find(s => s.id === stop.storeId);
            return `
                <tr style="border-bottom: 1px solid #eee;">
                    <td style="padding: 6px 8px; font-size: 12px; color: #333;">${formatMinutesAsClock(stop.arrivalEstimateMin)}</td>
                    <td style="padding: 6px 8px; font-size: 12px; color: #333;">${store ? store.name : 'Loja removida'}</td>
                    <td style="padding: 6px 8px; font-size: 11px; color: #666;">${store ? store.network : ''}</td>
                </tr>
            `;
        }).join('');
        return `
            <div style="margin-bottom: 18px; page-break-inside: avoid;">
                <h3 style="color: #0054A6; font-size: 14px; margin: 0 0 6px;">${weekdayLabelPtBR(day.date)} — ${formatDate(day.date)} · ${formatDurationHuman(day.totalDurationMin)}</h3>
                <table style="width:100%; border-collapse: collapse;">
                    <thead><tr style="background:#f4f6f9;"><th style="padding:6px 8px; text-align:left; font-size:11px;">Horário</th><th style="padding:6px 8px; text-align:left; font-size:11px;">Loja</th><th style="padding:6px 8px; text-align:left; font-size:11px;">Rede</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    }).join('');

    const container = document.createElement('div');
    container.innerHTML = header + (daysHtml || '<p>Nenhuma parada neste plano.</p>');
    container.style.padding = '20px';
    container.style.background = 'white';
    container.style.color = 'black';
    container.style.width = '210mm';
    container.style.boxSizing = 'border-box';
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    document.body.appendChild(container);

    exportHtmlToPdf(container, opt);
};

function renderProductsListView() {
    contentArea.innerHTML = `
        <div class="panel">
            <div class="panel-header">
                <h2>Análise de Produtos e Rupturas</h2>
            </div>
            <div class="reports-container">
                <table class="reports-table">
                    <thead>
                        <tr>
                            <th>Produto</th>
                            <th>Total Rupturas</th>
                            <th>Lojas Afetadas</th>
                            <th>Status</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody id="productsTableBody">
                        <!-- Injected by JS -->
                    </tbody>
                </table>
            </div>
        </div>
        <div id="productDetailModal" class="modal-detail" style="display:none">
            <!-- Modal dinâmico -->
        </div>
    `;
    renderProductsTable();
}

function renderProductsTable() {
    const tbody = document.getElementById('productsTableBody');
    if (!tbody) return;

    const fRuptures = typeof getGlobalFilteredRuptures === 'function' ? getGlobalFilteredRuptures() : validatedRuptures;

    products.forEach(product => {
        // Calcular rupturas para este produto
        const productRuptures = fRuptures.filter(r => r.productId === product.id);
        const storesAffected = [...new Set(productRuptures.map(r => r.storeId))].length;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${product.name}</strong></td>
            <td><span class="badge-rupture">${productRuptures.length}</span></td>
            <td>${storesAffected} lojas</td>
            <td><span class="status-tag ${productRuptures.length > 0 ? 'warning' : 'ok'}">${productRuptures.length > 0 ? 'Com Ruptura' : 'Normal'}</span></td>
            <td>
                <button class="btn btn-secondary btn-small" onclick="showProductDetails('${product.id}')">
                    <i class="fa-solid fa-eye"></i> Detalhes
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

window.showProductDetails = function(productId) {
    const product = products.find(p => p.id === productId);
    const fRuptures = typeof getGlobalFilteredRuptures === 'function' ? getGlobalFilteredRuptures() : validatedRuptures;
    const productRuptures = fRuptures.filter(r => r.productId === productId);
    
    const modal = document.getElementById('productDetailModal');
    modal.style.display = 'flex';
    
    modal.innerHTML = `
        <div class="modal-content small">
            <div class="modal-header">
                <h2>Lojas em Ruptura: ${product.name}</h2>
                <span class="close-modal" onclick="document.getElementById('productDetailModal').style.display='none'">&times;</span>
            </div>
            <div class="modal-body">
                <ul class="detail-list">
                    ${productRuptures.length === 0 ? '<li>Nenhuma ruptura ativa.</li>' : 
                      productRuptures.map(r => `
                        <li>
                            <div class="detail-item">
                                <strong>${r.storeName}</strong>
                                <span class="rupture-time">${getTimeDiff(r.timestamp)}</span>
                            </div>
                        </li>
                    `).join('')}
                </ul>
            </div>
        </div>
    `;
};

function getHistoryFilterState() {
    const searchTerm = document.getElementById('historySearch')?.value.toLowerCase() || '';
    const startDate = document.getElementById('historyStartDate')?.value || '';
    const endDate = document.getElementById('historyEndDate')?.value || '';
    const statusFilter = document.getElementById('historyStatusFilter')?.value || 'all';
    const selectedNetworks = Array.from(document.querySelectorAll('#historyNetworkDropdown .history-network-checkbox:checked')).map(cb => cb.value);
    const selectedProductIds = Array.from(document.querySelectorAll('#historyProductDropdown .history-product-checkbox:checked')).map(cb => cb.value);
    const onlyWithObservation = historyFilterOnlyObservation;

    return {
        searchTerm,
        startDate,
        endDate,
        statusFilter,
        selectedNetworks,
        selectedProductIds,
        onlyWithObservation,
        onlyWithExtraPoints: historyFilterOnlyExtraPoints,
        onlyExtraVisits: historyFilterOnlyExtraVisits
    };
}

function updateHistoryFilterLabels() {
    const networkLabel = document.getElementById('historyNetworkFilterLabel');
    if (networkLabel) {
        const selectedNetworks = Array.from(document.querySelectorAll('#historyNetworkDropdown .history-network-checkbox:checked')).map(cb => cb.value);
        if (selectedNetworks.length === 0) {
            networkLabel.textContent = 'Nenhuma rede';
        } else if (selectedNetworks.length === 1) {
            networkLabel.textContent = selectedNetworks[0];
        } else {
            networkLabel.textContent = `${selectedNetworks.length} redes`;
        }
    }

    const productLabel = document.getElementById('historyProductFilterLabel');
    if (productLabel) {
        const selectedProducts = Array.from(document.querySelectorAll('#historyProductDropdown .history-product-checkbox:checked')).map(cb => cb.value);
        if (selectedProducts.length === 0) {
            productLabel.textContent = 'Nenhum produto';
        } else if (selectedProducts.length === 1) {
            const product = products.find(p => String(p.id) === selectedProducts[0]);
            productLabel.textContent = product ? product.name : '1 produto';
        } else {
            productLabel.textContent = `${selectedProducts.length} produtos`;
        }
    }
}

window.toggleAllHistoryNetworks = function(master) {
    document.querySelectorAll('#historyNetworkDropdown .history-network-checkbox').forEach(cb => cb.checked = master.checked);
    document.getElementById('historySelectAllNetworks').checked = master.checked;
    updateHistoryFilterLabels();
    renderHistoryViewData();
};

window.toggleHistoryExtraVisitsFilter = function() {
    historyFilterOnlyExtraVisits = !historyFilterOnlyExtraVisits;
    const btn = document.getElementById('historyExtraVisitsFilterBtn');
    if (btn) {
        btn.style.background = historyFilterOnlyExtraVisits ? 'var(--primary-red)' : 'white';
        btn.style.color = historyFilterOnlyExtraVisits ? 'white' : 'var(--text-dark)';
        btn.style.borderColor = historyFilterOnlyExtraVisits ? 'var(--primary-red)' : '#eee';
    }
    renderHistoryViewData();
};

window.toggleHistoryNetworkSelection = function(net) {
    const allBoxes = document.querySelectorAll('#historyNetworkDropdown .history-network-checkbox');
    const checkedBoxes = Array.from(allBoxes).filter(cb => cb.checked);
    document.getElementById('historySelectAllNetworks').checked = checkedBoxes.length === allBoxes.length;
    updateHistoryFilterLabels();
    renderHistoryViewData();
};

window.toggleAllHistoryProducts = function(master) {
    document.querySelectorAll('#historyProductDropdown .history-product-checkbox').forEach(cb => cb.checked = master.checked);
    document.getElementById('historySelectAllProducts').checked = master.checked;
    updateHistoryFilterLabels();
    renderHistoryViewData();
};

window.toggleHistoryObservationFilter = function() {
    historyFilterOnlyObservation = !historyFilterOnlyObservation;
    const btn = document.getElementById('historyObservationFilterBtn');
    if (btn) {
        btn.style.background = historyFilterOnlyObservation ? 'var(--primary-red)' : 'white';
        btn.style.color = historyFilterOnlyObservation ? 'white' : 'var(--text-dark)';
        btn.style.borderColor = historyFilterOnlyObservation ? 'var(--primary-red)' : '#eee';
    }
    renderHistoryViewData();
};

window.toggleHistoryExtraPointsFilter = function() {
    historyFilterOnlyExtraPoints = !historyFilterOnlyExtraPoints;
    const btn = document.getElementById('historyExtraPointsFilterBtn');
    if (btn) {
        btn.style.background = historyFilterOnlyExtraPoints ? 'var(--primary-red)' : 'white';
        btn.style.color = historyFilterOnlyExtraPoints ? 'white' : 'var(--text-dark)';
        btn.style.borderColor = historyFilterOnlyExtraPoints ? 'var(--primary-red)' : '#eee';
    }
    renderHistoryViewData();
};

window.toggleHistoryProductSelection = function(productId) {
    const allBoxes = document.querySelectorAll('#historyProductDropdown .history-product-checkbox');
    const checkedBoxes = Array.from(allBoxes).filter(cb => cb.checked);
    document.getElementById('historySelectAllProducts').checked = checkedBoxes.length === allBoxes.length;
    updateHistoryFilterLabels();
    renderHistoryViewData();
};

function getFilteredHistoryData() {
    const filters = getHistoryFilterState();
    const statusFilter = filters.statusFilter;

    const filteredVisits = [...visits].filter(v => {
        const store = stores.find(s => s.id === v.storeId);
        if (!store) return false;

        const matchesText = !filters.searchTerm || (store?.name || '').toLowerCase().includes(filters.searchTerm) || (store?.network || '').toLowerCase().includes(filters.searchTerm) || (v.notes || '').toLowerCase().includes(filters.searchTerm) || (v.ruptures || []).some(r => {
            const p = products.find(prod => prod.id === r);
            return (p?.name || '').toLowerCase().includes(filters.searchTerm);
        });
        const matchesDate = (!filters.startDate || v.date >= filters.startDate) && (!filters.endDate || v.date <= filters.endDate);
        const matchesNetwork = filters.selectedNetworks.length === 0 ? false : filters.selectedNetworks.includes(store.network);
        const matchesProduct = filters.selectedProductIds.length === 0 ? true : (v.ruptures || []).some(r => filters.selectedProductIds.includes(r));
        const matchesObservation = !filters.onlyWithObservation || (v.notes || '').trim().length > 0;
        const matchesExtraPoints = !filters.onlyWithExtraPoints || (v.extraPoints && v.extraPoints.length > 0);
        const matchesExtraVisits = !filters.onlyExtraVisits || !!v.isExtra;
        let includeVisit = statusFilter !== 'resolved';
        if (statusFilter === 'active') {
            const summary = getVisitResolutionSummary(v);
            includeVisit = summary.totalItems > summary.resolvedCount;
        }
        return matchesText && matchesDate && matchesNetwork && matchesProduct && matchesObservation && matchesExtraPoints && matchesExtraVisits && includeVisit;
    });
    filteredVisits.sort((a, b) => b.date.localeCompare(a.date));

    const filteredResolved = statusFilter === 'active' ? [] : [...resolvedRupturesHistory].filter(item => {
        const matchesText = !filters.searchTerm || (item.storeName || '').toLowerCase().includes(filters.searchTerm) || (item.productName || '').toLowerCase().includes(filters.searchTerm);
        const matchesDate = (!filters.startDate || item.resolvedAt >= filters.startDate) && (!filters.endDate || item.resolvedAt <= filters.endDate);
        const matchesProduct = filters.selectedProductIds.length === 0 || filters.selectedProductIds.includes(String(item.productId));
        return matchesText && matchesDate && matchesProduct;
    }).sort((a, b) => (b.resolvedAt || '').localeCompare(a.resolvedAt || ''));

    const pendingRows = statusFilter === 'active' ? getPendingRupturesByStore(filteredVisits, filters.selectedProductIds) : null;
    return { filteredVisits, filteredResolved, pendingRows, statusFilter };
}

// "Não resolvidas": o que ainda está em falta, uma linha por loja. A linha é a última
// visita da loja com item pendente (a mesma que a tela mostra), só com os itens que
// continuam pendentes. Para cada item: desde quando ele aparece seguido nas visitas da
// loja e em quantas visitas. As visitas antigas que citaram o mesmo item não viram linhas
// próprias — antes o PDF listava todas, desde a primeira data em que o item faltou.
function getPendingRupturesByStore(filteredVisits, selectedProductIds = []) {
    const seen = new Set();
    return filteredVisits
        .filter(v => { if (seen.has(v.storeId)) return false; seen.add(v.storeId); return true; })
        .map(visit => {
            const storeVisits = getStoreVisitsIndexed(visit.storeId).filter(v => !isPromoterOnlyVisit(v) && v.date <= visit.date);
            const items = (visit.ruptures || [])
                .filter(pId => selectedProductIds.length === 0 || selectedProductIds.includes(String(pId)))
                .filter(pId => isVisitItemPending(visit, pId))
                .map(pId => {
                    let since = visit.date, count = 0;
                    for (const v of storeVisits) {
                        if (!(v.ruptures || []).includes(pId)) break;
                        since = v.date;
                        count++;
                    }
                    const product = products.find(x => x.id === pId);
                    return { productId: pId, name: product ? product.name : String(pId), since, count: Math.max(count, 1) };
                });
            return { visit, items };
        })
        .filter(row => row.items.length > 0);
}

function pendingItemLabel(item) {
    return `${item.name} (desde ${formatDate(item.since)}${item.count > 1 ? `, ${item.count} visitas seguidas` : ''})`;
}

// Monta o texto da tooltip do badge de rupturas (nomes dos itens, um por linha),
// já escapado para uso seguro dentro do atributo HTML data-tooltip.
function getRuptureTooltipAttr(ruptures) {
    if (!ruptures || ruptures.length === 0) return '';
    const names = ruptures.map(pId => {
        const prod = products.find(p => p.id === pId);
        return prod ? prod.name : 'Produto Desconhecido';
    });
    return names.join('\n')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function renderHistoryViewData() {
    const { filteredVisits, filteredResolved, pendingRows } = getFilteredHistoryData();
    const pendingByVisit = new Map((pendingRows || []).map(row => [row.visit.id, row.items]));

    const noticeEl = document.getElementById('historyBackfillNotice');
    if (noticeEl) {
        noticeEl.style.display = historyBackfillNotice ? 'flex' : 'none';
        noticeEl.innerHTML = `<i class="fa-solid fa-circle-info"></i> <span>${historyBackfillNotice}</span>`;
    }

    const tbodyVisits = document.getElementById('historyVisitsTableBody');
    if (tbodyVisits) {
        if (filteredVisits.length === 0) {
            tbodyVisits.innerHTML = '<tr><td colspan="6" class="empty-state">Nenhuma visita encontrada para os filtros aplicados.</td></tr>';
        } else {
            tbodyVisits.innerHTML = '';
            
            // FILTRO DE UI: Mostrar apenas a visita mais recente por loja na tela
            // (em "Não resolvidos", as mesmas linhas do PDF: só lojas com item pendente)
            const seenStores = new Set();
            const uiVisits = pendingRows ? pendingRows.map(row => row.visit) : filteredVisits.filter(visit => {
                if (seenStores.has(visit.storeId)) return false;
                seenStores.add(visit.storeId);
                return true;
            });

            const limit = window.historyVisitsLimit || 50;
            uiVisits.slice(0, limit).forEach(visit => {
                const store = stores.find(s => s.id === visit.storeId);
                const summary = getVisitResolutionSummary(visit);
                const row = document.createElement('tr');
                row.style.background = summary.totalItems > 0 && summary.resolvedCount === summary.totalItems ? '#f4fff5' : '';
                row.innerHTML = `
                    <td>${formatDate(visit.date)}${authorLineHtml(visit)}</td>
                    <td><strong>${store ? store.name : 'Loja Removida'}${visit.isExtra ? ' <span class="badge-visit-extra">⭐ Visita Extra</span>' : ''}</strong></td>
                    <td>${store ? store.network : '-'}</td>
                    <td>${isPromoterOnlyVisit(visit) ? '<span class="visit-promoter-dash" title="Rupturas não conferidas">—</span>'
                        : pendingByVisit.has(visit.id)
                        ? `<span class="badge-rupture" data-tooltip="${escapeHtml(pendingByVisit.get(visit.id).map(pendingItemLabel).join('\n'))}">${pendingByVisit.get(visit.id).length} pendente(s)</span>`
                        : `<span class="badge-rupture"${(visit.ruptures || []).length > 0 ? ` data-tooltip="${getRuptureTooltipAttr(visit.ruptures)}"` : ''}>${(visit.ruptures || []).length} Itens</span>`}</td>
                    <td>${pendingByVisit.has(visit.id)
                        ? `<span class="status-tag warning">Pendente desde ${formatDate(pendingByVisit.get(visit.id).reduce((min, item) => item.since < min ? item.since : min, visit.date))}</span>`
                        : getVisitResolutionBadge(visit)}</td>
                    <td>${(visit.extraPoints || []).map(ep => `<span class="badge-extra-point">${ep}</span>`).join('') || '-'}</td>
                    <td>${window.fixEncoding(visit.notes) || '-'}</td>
                `;
                tbodyVisits.appendChild(row);
            });
            
            if (uiVisits.length > limit) {
                const loadMore = document.createElement('tr');
                loadMore.innerHTML = `<td colspan="7" style="text-align:center; padding:15px;"><button class="btn btn-secondary" onclick="window.historyVisitsLimit += 50; renderHistoryViewData();">Carregar mais ${Math.min(50, uiVisits.length - limit)} (Restam ${uiVisits.length - limit})</button></td>`;
                tbodyVisits.appendChild(loadMore);
            }
        }
    }

    const tbodyResolved = document.getElementById('historyResolvedTableBody');
    if (tbodyResolved) {
        if (filteredResolved.length === 0) {
            tbodyResolved.innerHTML = '<tr><td colspan="5" class="empty-state">Nenhuma ruptura resolvida encontrada para os filtros aplicados.</td></tr>';
        } else {
            tbodyResolved.innerHTML = '';
            const limitResolved = window.historyResolvedLimit || 50;
            filteredResolved.slice(0, limitResolved).forEach(item => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><strong>${item.productName || 'Produto'}</strong></td>
                    <td>${item.storeName || 'Loja'}</td>
                    <td>${item.visitDate ? formatDate(item.visitDate) : '-'}</td>
                    <td>${item.resolvedAt ? formatDate(item.resolvedAt) : '-'}</td>
                    <td><span class="status-tag ok">Resolvido</span>${(currentUser && currentUser.admin && item.resolvedBy) ? `<div class="row-author">por ${escapeHtml(item.resolvedBy)}</div>` : ''}</td>
                `;
                tbodyResolved.appendChild(row);
            });
            if (filteredResolved.length > limitResolved) {
                const loadMore = document.createElement('tr');
                loadMore.innerHTML = `<td colspan="5" style="text-align:center; padding:15px;"><button class="btn btn-secondary" onclick="window.historyResolvedLimit = (window.historyResolvedLimit || 50) + 50; renderHistoryViewData();">Carregar mais ${Math.min(50, filteredResolved.length - limitResolved)} (Restam ${filteredResolved.length - limitResolved})</button></td>`;
                tbodyResolved.appendChild(loadMore);
            }
        }
    }

    updateHistoryFilterLabels();
}

function renderReportsTable() {
    const tbody = document.getElementById('reportsTableBody');
    const searchTerm = document.getElementById('reportSearch')?.value.toLowerCase() || '';
    const startDate = document.getElementById('reportStartDate')?.value || '';
    const endDate = document.getElementById('reportEndDate')?.value || '';
    const checkboxes = document.querySelectorAll('.network-checkbox');
    const selectedNetworks = checkboxes.length > 0 ? Array.from(checkboxes).filter(cb => cb.checked).map(cb => cb.value) : ['all'];
    const isAllSelected = document.getElementById('selectAllNetworks')?.checked ?? true;
    
    if (!tbody) return;

    if (visits.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-state">Nenhuma visita registrada ainda.</td></tr>';
        return;
    }

    const filteredVisits = getFilteredReportVisits();

    if (filteredVisits.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-state">Nenhum resultado para os filtros aplicados.</td></tr>';
        return;
    }

    // Ordenar por data (mais recente primeiro)
    const sortedVisits = [...filteredVisits].sort((a, b) => new Date(b.date) - new Date(a.date));

    tbody.innerHTML = '';
    const limit = window.reportsTableLimit || 50;
    
    sortedVisits.slice(0, limit).forEach(visit => {
        const store = stores.find(s => s.id === visit.storeId);
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><input type="checkbox" class="visit-checkbox" value="${visit.id}" onchange="updateBulkDeleteButton()"></td>
            <td>
                <div class="editable-date">
                    <span>${formatDate(visit.date)}</span>
                    <button class="btn-edit-small" onclick="editVisitDate(${visit.id})" title="Alterar Data">
                        <i class="fa-solid fa-calendar-day"></i>
                    </button>
                </div>
                ${authorLineHtml(visit)}
            </td>
            <td><strong style="cursor: pointer; color: var(--primary-blue);" onclick="showVisitDetails(${visit.id})" title="Ver detalhes da visita">${store ? store.name : 'Loja Removida'}${visit.isExtra ? ' <span class="badge-visit-extra">⭐ Visita Extra</span>' : ''}</strong></td>
            <td><span class="network-tag">${store ? store.network : '-'}</span></td>
            <td>${isPromoterOnlyVisit(visit) ? '<span class="status-tag promoter" title="Visita registrada pelas fotos do promotor; as rupturas não foram conferidas"><i class="fa-solid fa-camera"></i> Fotos do promotor</span>' : `<span class="badge-rupture"${visit.ruptures.length > 0 ? ` data-tooltip="${getRuptureTooltipAttr(visit.ruptures)}"` : ''}>${visit.ruptures.length} Itens</span>`}</td>
            <td>
                <div class="history-photos">
                    ${(photoCache[visit.id] && photoCache[visit.id].length > 0) ? `<button class="btn btn-secondary btn-small" onclick="viewVisitPhotos('${visit.id}')" style="display:flex; align-items:center; gap:5px;"><i class="fa-solid fa-camera"></i> ${photoCache[visit.id].length} Fotos</button>` : '<span style="color:#ccc; font-size: 0.7rem;">Sem fotos</span>'}
                </div>
            </td>
            <td>${(visit.extraPoints || []).map(ep => `<span class="badge-extra-point">${ep}</span>`).join('') || '-'}</td>
            <td class="notes-cell" title="${visit.notes || ''}">${window.fixEncoding(visit.notes) || '-'}</td>
            <td>
                <div style="display: flex; gap: 8px; flex-wrap: nowrap; align-items: center;">
                    <button class="btn-icon text-blue" onclick="openEditVisit(${visit.id})" title="Editar Visita">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <button class="btn-icon text-red" onclick="deleteVisit(${visit.id})" title="Excluir Visita">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });

    if (sortedVisits.length > limit) {
        const loadMore = document.createElement('tr');
        loadMore.innerHTML = `<td colspan="9" style="text-align:center; padding:15px;"><button class="btn btn-secondary" onclick="window.reportsTableLimit = (window.reportsTableLimit || 50) + 50; renderReportsTable();">Carregar mais ${Math.min(50, sortedVisits.length - limit)} (Restam ${sortedVisits.length - limit})</button></td>`;
        tbody.appendChild(loadMore);
    }
}

window.toggleSelectAll = function(masterCb) {
    const checkboxes = document.querySelectorAll('.visit-checkbox');
    checkboxes.forEach(cb => cb.checked = masterCb.checked);
    updateBulkDeleteButton();
};

window.updateBulkDeleteButton = function() {
    const checkedCount = document.querySelectorAll('.visit-checkbox:checked').length;
    const btn = document.getElementById('bulkDeleteBtn');
    if (btn) {
        btn.style.display = checkedCount > 0 ? 'inline-flex' : 'none';
        btn.innerHTML = `<i class="fa-solid fa-trash"></i> Excluir (${checkedCount})`;
    }
};

window.deleteSelectedVisits = async function() {
    // O valor do checkbox é texto e o id da visita é número: compara sempre como texto
    const selectedIds = new Set(Array.from(document.querySelectorAll('.visit-checkbox:checked'))
                            .map(cb => String(cb.value)));
    const isSelected = v => selectedIds.has(String(v.id));

    if (confirm(`Deseja realmente excluir as ${selectedIds.size} visitas selecionadas?`)) {
        await syncWithServer(); // parte dos dados mais recentes do servidor

        // Captura lojas afetadas antes de remover as visitas
        const affectedStoreIds = new Set(visits.filter(isSelected).map(v => v.storeId));

        // Deleta as fotos de cada visita no servidor (se aplicável)
        if (typeof Storage !== 'undefined' && Storage.isServer) {
            for (const id of selectedIds) {
                await Storage.deleteVisitPhotos(id);
            }
        }

        // Remove visitas
        visits = visits.filter(v => !isSelected(v));
        invalidateVisitsIndex();

        // Recalcula status das lojas afetadas, grava (a exclusão segue na sincronização) e atualiza views
        affectedStoreIds.forEach(id => recomputeStoreStatus(id));
        checkOverdueStores();
        persistAppState();
        renderPage('reports');
        updateStats();
        alert("Visitas selecionadas foram removidas.");
    }
};

window.deleteVisit = async function(id) {
    if (confirm("Deseja realmente excluir esta visita e todas as suas fotos permanentemente?")) {
        await syncWithServer(); // parte dos dados mais recentes do servidor

        // Identifica loja afetada antes de remover
        const visitObj = visits.find(v => v.id === id);
        const storeId = visitObj ? visitObj.storeId : null;

        // Remove a visita do histórico
        visits = visits.filter(v => v.id !== id);
        invalidateVisitsIndex();

        // Recalcula status da loja afetada
        if (storeId) {
            recomputeStoreStatus(storeId);
            checkOverdueStores();
        }
        saveAppStateLocally(); // fire and forget

        // Se tiver Storage server (a exclusão da visita segue na sincronização)
        if (typeof Storage !== 'undefined' && Storage.isServer) {
            await Storage.deleteVisitPhotos(id);
            await syncAppStateServer();
        }

        renderPage('reports'); // Recarregar a view
        updateStats(); // Atualizar contadores
        alert("Visita removida com sucesso.");
    }
};

// Recalcula o lastVisit e o status de uma loja com base no histórico de visits
function recomputeStoreStatus(storeId) {
    const storeIdx = stores.findIndex(s => s.id === storeId);
    if (storeIdx === -1) return;

    // Encontra as visitas restantes dessa loja (mais recente primeiro)
    const storeVisits = visits
        .filter(v => v.storeId === storeId)
        .sort((a, b) => new Date(b.date) - new Date(a.date));

    if (storeVisits.length === 0) {
        stores[storeIdx].lastVisit = null;
        stores[storeIdx].status = null;
        stores[storeIdx].currentStatus = 'pending';
    } else {
        stores[storeIdx].lastVisit = storeVisits[0].date;
        stores[storeIdx].status = 'visited';
        // currentStatus será recalculado por checkOverdueStores()
    }
}

window.editVisitDate = async function(id) {
    await syncWithServer(); // parte dos dados mais recentes do servidor
    const visit = visits.find(v => v.id === id);
    if (!visit) return;

    const newDate = prompt("Digite a nova data (AAAA-MM-DD):", visit.date);
    if (newDate && newDate !== visit.date) {
        // Validação simples de formato AAAA-MM-DD
        if (/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
            visit.date = newDate;
            invalidateVisitsIndex();
            recomputeStoreStatus(visit.storeId);
            saveAppStateLocally(); // fire and forget
            if (typeof Storage !== 'undefined' && Storage.isServer) syncAppStateServer();
            renderPage('reports');
            updateStats();
            alert("Data atualizada!");
        } else {
            alert("Formato de data inválido. Use AAAA-MM-DD.");
        }
    }
};

window.viewPhoto = function(src) {
    const win = window.open();
    win.document.write(`<img src="${src}" style="max-width:100%; height:auto; display:block; margin:auto; border-radius:10px; margin-top:20px;">`);
};

window.viewVisitPhotos = function(visitId) {
    const photos = photoCache[visitId];
    if (!photos || photos.length === 0) return;
    const win = window.open();
    win.document.write(`
        <html style="background:#f4f7f6; font-family:sans-serif;">
        <head><title>Fotos da Visita</title></head>
        <body style="padding: 20px; text-align: center;">
            <h2 style="color:#203a4c; margin-bottom:20px;">Fotos da Visita</h2>
            ${photos.map(p => `<img src="${Storage.photoUrl(p)}" style="max-width:100%; height:auto; display:block; margin:auto; margin-bottom:20px; border-radius:10px; box-shadow: 0 4px 10px rgba(0,0,0,0.1); border:1px solid #ddd;">`).join('')}
        </body>
        </html>
    `);
};

function calculateRuptureRate() {
    const fStores = typeof getGlobalFilteredStores === 'function' ? getGlobalFilteredStores() : stores;
    
    // Calcula o total de produtos esperados nas lojas filtradas
    const totalPossible = fStores.reduce((acc, s) => acc + (s.productIds && s.productIds.length > 0 ? s.productIds.length : products.length), 0);
    if (totalPossible === 0) return "0.0";

    // Pega as rupturas ativas das lojas filtradas
    const activeRups = validatedRuptures.filter(r => fStores.some(s => s.id === r.storeId)).length;
    
    return ((activeRups / totalPossible) * 100).toFixed(1);
}

function updateStats() {
    const totalStoresEl = document.getElementById('totalStores');
    const totalVisitsEl = document.getElementById('totalVisits');
    const ruptureRateEl = document.getElementById('ruptureRate');

    const fStores = typeof getGlobalFilteredStores === 'function' ? getGlobalFilteredStores() : stores;
    const fVisits = typeof getGlobalFilteredVisits === 'function' ? getGlobalFilteredVisits() : visits;

    if (totalStoresEl) totalStoresEl.textContent = fStores.length;
    
    if (totalVisitsEl) {
        totalVisitsEl.textContent = fVisits.length;
    }
    
    if (ruptureRateEl) ruptureRateEl.textContent = calculateRuptureRate() + '%';
    
    // Atualizar alertas de produtos se estiver na dashboard
    const alertsContainer = document.getElementById('dashboardProductAlerts');
    if (alertsContainer) {
        renderValidatedRuptures();
    }
}

function isItemResolvedInHistory(productId, storeId, visitId, visitDate) {
    const visitDateValue = visitDate ? new Date(`${visitDate}T12:00:00`) : null;
    const visitDateMs = visitDateValue ? visitDateValue.getTime() : null;

    const exactMatch = resolvedRupturesHistory.find(r => 
        String(r.productId) === String(productId) &&
        String(r.storeId) === String(storeId) &&
        (visitId ? String(r.visitId) === String(visitId) : false)
    );
    if (exactMatch) return true;

    const laterOrSameMatch = resolvedRupturesHistory.find(r => {
        if (String(r.productId) !== String(productId) || String(r.storeId) !== String(storeId)) {
            return false;
        }
        const resolvedAtValue = r.resolvedAt ? new Date(`${r.resolvedAt}T12:00:00`) : null;
        const resolvedAtMs = resolvedAtValue ? resolvedAtValue.getTime() : null;
        const visitDateCandidate = r.visitDate ? new Date(`${r.visitDate}T12:00:00`) : null;
        const visitDateCandidateMs = visitDateCandidate ? visitDateCandidate.getTime() : null;
        const referenceMs = visitDateMs || visitDateCandidateMs || resolvedAtMs;
        return (resolvedAtMs !== null && referenceMs !== null && resolvedAtMs >= referenceMs) ||
               (visitDateCandidateMs !== null && referenceMs !== null && visitDateCandidateMs >= referenceMs);
    });

    return !!laterOrSameMatch;
}

window.getResolvedItemStatus = function(productId, storeId, visitId, visitDate) {
    const historyMatch = resolvedRupturesHistory.find(r => {
        if (String(r.productId) !== String(productId) || String(r.storeId) !== String(storeId)) {
            return false;
        }
        if (visitId && String(r.visitId) === String(visitId)) {
            return true;
        }
        const resolvedAtValue = r.resolvedAt ? new Date(`${r.resolvedAt}T12:00:00`) : null;
        const resolvedAtMs = resolvedAtValue ? resolvedAtValue.getTime() : null;
        const visitDateValue = visitDate ? new Date(`${visitDate}T12:00:00`) : null;
        const visitDateMs = visitDateValue ? visitDateValue.getTime() : null;
        const referenceMs = visitDateMs || resolvedAtMs;
        return resolvedAtMs !== null && referenceMs !== null && resolvedAtMs >= referenceMs;
    });

    if (historyMatch) {
        return { isResolved: true, resolvedAt: historyMatch.resolvedAt };
    }
    
    const isActive = validatedRuptures.some(r => 
        String(r.productId) === String(productId) && String(r.storeId) === String(storeId)
    );
    
    if (!isActive) {
        const latestResolve = resolvedRupturesHistory.find(r => 
            String(r.productId) === String(productId) && String(r.storeId) === String(storeId)
        );
        return { isResolved: true, resolvedAt: latestResolve ? latestResolve.resolvedAt : null };
    }
    
    return { isResolved: false, resolvedAt: null };
};

window.exportVisitsCSV = function() {
    const filtered = getFilteredReportVisits().sort((a, b) => new Date(b.date) - new Date(a.date));

    if (filtered.length === 0) {
        alert('Não hï¿½ dados filtrados para exportar.');
        return;
    }

    let csvContent = "data:text/csv;charset=utf-8,\uFEFFData;Loja;Rede;Qtd Rupturas;Itens em Ruptura;Pontos Extras;Observações\n";
    
    filtered.forEach(v => {
        const store = stores.find(s => s.id === v.storeId);
        const ruptureNames = (v.ruptures || []).map(id => {
            const p = products.find(prod => prod.id === id);
            return p ? p.name : id;
        }).join(" | ");
        const extraPointsNames = (v.extraPoints || []).join(" | ");
        
        const row = [
            formatDate(v.date),
            store ? store.name : 'N/A',
            store ? store.network : 'N/A',
            (v.ruptures || []).length,
            ruptureNames,
            extraPointsNames,
            v.notes || ''
        ].join(";");
        csvContent += row + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `relatorio_visitas_${new Date().toLocaleDateString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

function getReportFilterSettings() {
    const searchTerm = document.getElementById('reportSearch')?.value.toLowerCase() || '';
    const startDate = document.getElementById('reportStartDate')?.value || '';
    const endDate = document.getElementById('reportEndDate')?.value || '';
    const checkboxes = document.querySelectorAll('.network-checkbox');
    const selectedNetworks = checkboxes.length > 0 ? Array.from(checkboxes).filter(cb => cb.checked).map(cb => cb.value) : ['all'];
    const isAllSelected = document.getElementById('selectAllNetworks')?.checked ?? true;
    const productCheckboxes = Array.from(document.querySelectorAll('.report-product-checkbox'));
    const selectedProductIds = productCheckboxes.filter(cb => cb.checked).map(cb => cb.value);
    const isAllProductsSelected = selectedProductIds.length === productCheckboxes.length;

    return { searchTerm, startDate, endDate, selectedNetworks, isAllSelected, selectedProductIds, isAllProductsSelected };
}

// Item da visita ainda em ruptura — mesmo critério do selo "Pendente" exibido
// no modal Detalhes da Visita (showVisitDetails).
function isVisitItemPending(visit, productId) {
    return !getResolvedItemStatus(productId, visit.storeId, visit.id).isResolved;
}

function getFilteredReportVisits() {
    const { searchTerm, startDate, endDate, selectedNetworks, isAllSelected, selectedProductIds, isAllProductsSelected } = getReportFilterSettings();

    return visits.filter(v => {
        const store = stores.find(s => s.id === v.storeId);
        if (!store) return false;

        const matchesNetwork = isAllSelected || selectedNetworks.includes(store.network);
        const matchesSearch = (store.name || '').toLowerCase().includes(searchTerm) ||
                             (v.notes && v.notes.toLowerCase().includes(searchTerm));
        const matchesDate = (!startDate || v.date >= startDate) && (!endDate || v.date <= endDate);
        const matchesRupture = !reportFilterOnlyRuptures || (v.ruptures && v.ruptures.length > 0);
        const matchesObservation = !reportFilterOnlyObservation || (v.notes && v.notes.trim().length > 0);
        const matchesExtraPoints = !reportFilterOnlyExtraPoints || (v.extraPoints && v.extraPoints.length > 0);
        const matchesExtraVisits = !reportFilterOnlyExtraVisits || !!v.isExtra;
        const matchesProduct = isAllProductsSelected ||
                               (v.ruptures || []).some(pId => selectedProductIds.includes(String(pId)) && isVisitItemPending(v, pId));

            return matchesNetwork && matchesSearch && matchesDate && matchesRupture && matchesObservation && matchesExtraPoints && matchesExtraVisits && matchesProduct;
    });
}

// Retorna os dados dos "Principais Insights" como texto puro (sentences + details),
// para desenho nativo no jsPDF — sem depender de rasterizar HTML (ver drawVisitsReportHeaderNative).
function computeReportInsights(filteredVisits) {
    filteredVisits = ruptureVisits(filteredVisits);
    const storeMap = new Map();
    const networkCounts = {};
    let totalRuptureItems = 0;
    const productRuptureCounts = {};

    filteredVisits.forEach(v => {
        const store = stores.find(s => s.id === v.storeId);
        if (!store) return;
        
        const rupCount = (v.ruptures || []).length;
        totalRuptureItems += rupCount;

        (v.ruptures || []).forEach(pId => {
            productRuptureCounts[pId] = (productRuptureCounts[pId] || 0) + 1;
        });

        const networkName = store.network || 'Não informada';
        networkCounts[networkName] = (networkCounts[networkName] || 0) + 1;

        if (!storeMap.has(store.id)) {
            storeMap.set(store.id, []);
        }
        storeMap.get(store.id).push(v);
    });

    const totalPossibleRuptures = filteredVisits.length * products.length;
    const generalRuptureRate = totalPossibleRuptures > 0 
        ? ((totalRuptureItems / totalPossibleRuptures) * 100).toFixed(1) 
        : "0.0";

    const topProducts = Object.entries(productRuptureCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([pId, count]) => {
            const p = products.find(prod => String(prod.id) === String(pId));
            return { name: p ? p.name : `Prod #${pId}`, count };
        });

    const storeSummaries = [];
    storeMap.forEach((storeVisits, storeId) => {
        const store = stores.find(s => s.id === storeId);
        const visitsSorted = [...storeVisits].sort((a, b) => new Date(a.date) - new Date(b.date));
        const firstCount = (visitsSorted[0].ruptures || []).length;
        const lastCount = (visitsSorted[visitsSorted.length - 1].ruptures || []).length;
        const delta = firstCount - lastCount;
        const percent = firstCount === 0
            ? (lastCount === 0 ? 0 : -100)
            : Math.round((delta / Math.max(firstCount, 1)) * 100);

        storeSummaries.push({
            store,
            firstCount,
            lastCount,
            delta,
            percent,
            visits: visitsSorted.length
        });
    });

    const improvedStores = storeSummaries.filter(s => s.delta > 0).sort((a, b) => b.delta - a.delta);
    const worsenedStores = storeSummaries.filter(s => s.delta < 0).sort((a, b) => a.delta - b.delta);
    const mostVisitedStore = [...storeSummaries].sort((a, b) => b.visits - a.visits)[0] || null;
    const topNetwork = Object.entries(networkCounts).sort((a, b) => b[1] - a[1])[0] || ['Nenhum', 0];

    const improvedText = improvedStores.length > 0
        ? `${improvedStores.length} ${improvedStores.length === 1 ? 'loja' : 'lojas'} reduziram rupturas.`
        : 'Nenhuma loja apresentou redução de rupturas neste período.';
    const worsenedText = worsenedStores.length > 0
        ? `${worsenedStores.length} ${worsenedStores.length === 1 ? 'loja' : 'lojas'} tiveram acréscimo de rupturas.`
        : 'Nenhuma loja apresentou aumento de rupturas neste período.';

    const highlightImprov = improvedStores[0];
    const highlightWorse = worsenedStores[0];

    const sentences = [];
    sentences.push(`Total de visitas no relatório: ${filteredVisits.length}.`);
    sentences.push(`Lojas diferentes no recorte: ${storeMap.size}.`);
    sentences.push(`Rede mais registrada: ${topNetwork[0]} (${topNetwork[1]} visitas).`);
    sentences.push(`Taxa Geral de Ruptura: ${generalRuptureRate}% (Média de ${(totalRuptureItems / Math.max(1, filteredVisits.length)).toFixed(1)} Itens/visita).`);
    sentences.push(improvedText);
    sentences.push(worsenedText);

    const details = [];

    if (topProducts.length > 0) {
        const topList = topProducts.map(p => `${p.name} (${p.count}x)`).join(', ');
        details.push(`Top 5 Produtos Críticos: ${topList}`);
    }

    if (highlightImprov) {
        details.push(`${highlightImprov.store.name} apresentou a maior melhora: de ${highlightImprov.firstCount} para ${highlightImprov.lastCount} Itens (${highlightImprov.percent}% de melhoria).`);
    }
    if (highlightWorse) {
        details.push(`${highlightWorse.store.name} teve a maior piora: de ${highlightWorse.firstCount} para ${highlightWorse.lastCount} Itens.`);
    }
    if (mostVisitedStore) {
        details.push(`${mostVisitedStore.store.name} foi a loja com mais visitas no período (${mostVisitedStore.visits}).`);
    }

    return { sentences, details };
}

// Retorna as linhas da tabela de visitas como um ARRAY (uma string por linha), não uma
// tabela HTML já montada — assim exportVisitsPDF pode dividi-las em lotes menores antes
// de rasterizar (ver exportSectionedTablesToPdf), evitando páginas em branco quando o
// histórico é muito grande (milhares de visitas).
// Texto da célula "Rupturas" nos PDFs: mantém a contagem e acrescenta os nomes
// dos itens entre parênteses, sem precisar de coluna extra (a tabela já quebra
// linha automaticamente em células com texto longo).
function formatRupturesCellText(ruptures) {
    if (!ruptures || ruptures.length === 0) return '0';
    const names = ruptures.map(pId => {
        const prod = products.find(p => p.id === pId);
        return prod ? prod.name : 'Produto Desconhecido';
    });
    return `${ruptures.length} (${names.join(', ')})`;
}

function buildReportTableRows(filteredVisits) {
    return filteredVisits.map(v => {
        const store = stores.find(s => s.id === v.storeId) || { name: 'Loja Removida', network: 'N/A' };
        const extraPts = (v.extraPoints || []).join(', ') || '-';
        return [
            formatDate(v.date),
            store.name,
            store.network,
            formatRupturesCellText(v.ruptures),
            extraPts,
            v.notes || '-'
        ];
    });
}

function generateChartImage(config, width = 500, height = 300) {
    return new Promise(resolve => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.style.position = 'absolute';
        canvas.style.left = '-9999px';
        document.body.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, width, height);

        if (!config.options) config.options = {};
        if (!config.options.animation) config.options.animation = false;
        config.options.responsive = false;

        new Chart(ctx, config);

        setTimeout(() => {
            const dataUrl = canvas.toDataURL('image/png');
            document.body.removeChild(canvas);
            resolve(dataUrl);
        }, 150);
    });
}

function exportHtmlToPdf(container, options) {
    if (!container || !container.innerHTML.trim()) {
        alert('Não há conteúdo para exportar em PDF.');
        return;
    }

    if (typeof window.html2pdf !== 'function') {
        alert('A biblioteca de PDF não está disponível no momento.');
        return;
    }

    const source = container;
    const clone = source.cloneNode(true);
    clone.style.position = 'relative';
    clone.style.left = '0';
    clone.style.top = '0';
    clone.style.width = '1000px';
    clone.style.maxWidth = '1000px';
    clone.style.margin = '0 auto';
    clone.style.padding = '16px';
    clone.style.background = 'white';
    clone.style.boxSizing = 'border-box';
    clone.style.display = 'block';
    clone.style.zIndex = '1';
    clone.style.overflow = 'visible';
    clone.style.fontFamily = 'Outfit, Arial, sans-serif';

    const wrapper = document.createElement('div');
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-9999px';
    wrapper.style.top = '0';
    wrapper.style.width = '1000px';
    wrapper.style.maxWidth = '1000px';
    wrapper.style.background = 'white';
    wrapper.style.zIndex = '-1';
    wrapper.style.overflow = 'visible';
    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);

    const cleanup = () => {
        if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
    };

    const renderPdf = () => {
        const safeOptions = {
            ...options,
            html2canvas: {
                scale: 2,
                useCORS: true,
                allowTaint: true,
                logging: false,
                letterRendering: true,
                scrollX: 0,
                scrollY: 0,
                ...(options?.html2canvas || {})
            },
            pagebreak: {
                mode: ['avoid', 'css', 'legacy'],
                ...(options?.pagebreak || {})
            }
        };

        window.html2pdf()
            .set(safeOptions)
            .from(clone)
            .save()
            .then(() => cleanup())
            .catch(err => {
                console.error('Erro ao gerar PDF:', err);
                cleanup();
                alert('Não foi possível gerar o PDF. Verifique o conteúdo e tente novamente.');
            });
    };

    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
        document.fonts.ready.then(renderPdf).catch(renderPdf);
    } else {
        requestAnimationFrame(() => setTimeout(renderPdf, 250));
    }
}

/**
 * Gera um PDF com cabeçalho/gráficos (via html2pdf — captura única, conteúdo pequeno e
 * seguro) seguido de uma ou mais tabelas potencialmente com milhares de linhas, desenhadas
 * diretamente com o jsPDF (texto vetorial, sem rasterizar linha por linha).
 *
 * Por quê: a abordagem anterior (rasterizar a tabela inteira com html2canvas) capturava
 * todo o conteúdo como UM único canvas gigante — com o histórico real (milhares de
 * linhas) isso ultrapassa o limite de tamanho de canvas do navegador e o resultado sai em
 * branco, gerando um PDF com dezenas de páginas vazias. Tentar rasterizar em lotes
 * menores (chamando html2pdf/html2canvas várias vezes em sequência) evita o canvas
 * gigante, mas mostrou-se instável — várias chamadas seguidas à mesma biblioteca podem
 * derrubar o processo do navegador em exportações grandes. Desenhando o texto da tabela
 * diretamente no jsPDF (sem rasterizar), nenhum desses dois problemas ocorre, e como
 * bônus o PDF fica menor e com texto selecionável/pesquisável.
 *
 * @param {object} params
 * @param {string} [params.headerHtml] - cabeçalho/gráficos como HTML, rasterizado via html2canvas (legado —
 *   preferir headerDraw sempre que possível: rasterizar um cabeçalho pequeno ainda é sujeito ao mesmo tipo
 *   de falha silenciosa que já causou o bug das páginas em branco na tabela grande).
 * @param {function(object, {marginH:number, marginV:number, contentWidthMm:number}): Promise<void>} [params.headerDraw]
 *   - desenha o cabeçalho diretamente no jsPDF (sem rasterizar nada) — forma preferida, 100% confiável
 *     independente do tamanho da página por trás. Recebe a instância do pdf já criada. Se devolver um
 *     número (o Y, em mm, onde o cabeçalho terminou), a primeira tabela começa logo abaixo, na mesma
 *     página — para cabeçalhos curtos, que não ocupam a página inteira.
 * @param {Array<{title:string, columns:Array<{label:string,width:string}>, rows:Array<Array<string|number>>, emptyLabel?:string, groupLineColumns?:[number,number]}>} params.sections
 *   - uma linha pode ser a continuação de um grupo (ex.: o segundo item de um pedido): nesse caso o
 *     array da linha traz a propriedade `groupHead`, apontando para a primeira linha do grupo. Entre as
 *     linhas de um mesmo grupo o traço separador cobre só as colunas de `groupLineColumns`, e se o grupo
 *     for cortado por uma quebra de página, as células vazias da continuação repetem as da primeira linha.
 * @param {object} params.opt - { filename, margin:[v,h], jsPDF:{unit,format,orientation}, image:{quality} }
 */
async function exportSectionedTablesToPdf({ headerHtml, headerDraw, sections, opt }) {
    const marginArr = Array.isArray(opt.margin) ? opt.margin : [opt.margin || 10, opt.margin || 10];
    const marginV = marginArr[0];
    const marginH = marginArr[1] !== undefined ? marginArr[1] : marginArr[0];
    const jsPdfOpts = opt.jsPDF || { unit: 'mm', format: 'a4', orientation: 'portrait' };

    let pdf;
    let headerEndY;
    let cleanup = () => {};

    try {
        if (headerDraw) {
            if (typeof window.html2pdf !== 'function') {
                alert('A biblioteca de PDF não está disponível no momento.');
                return;
            }
            // Caminho nativo: a única rasterização de HTML é a de um elemento trivial de
            // 1 linha, só para obter uma instância válida do jsPDF (o bundle usado aqui
            // não expõe o construtor jsPDF como global). O cabeçalho em si é desenhado
            // depois direto no jsPDF — então não existe captura que possa sair em
            // branco/cortada por causa do tamanho da página real por trás (o bug que
            // afetava a versão anterior, baseada em html2canvas, em produção).
            // html2pdf sempre incorpora o elemento capturado como imagem na página (não existe
            // um jeito de só "pegar uma instância vazia"), então esse elemento precisa ter fundo
            // branco opaco explícito — sem isso, a área transparente vira preto ao converter pra
            // JPEG e essa imagem preta acaba esticada pela página inteira, por trás do conteúdo
            // desenhado nativamente logo em seguida.
            const bootstrapEl = document.createElement('div');
            bootstrapEl.style.position = 'fixed';
            bootstrapEl.style.left = '-9999px';
            bootstrapEl.style.top = '0';
            bootstrapEl.style.width = '10px';
            bootstrapEl.style.height = '10px';
            bootstrapEl.style.background = '#ffffff';
            document.body.appendChild(bootstrapEl);
            try {
                pdf = await window.html2pdf().set({ margin: 0, jsPDF: jsPdfOpts }).from(bootstrapEl).toPdf().get('pdf');
            } finally {
                if (bootstrapEl.parentNode) bootstrapEl.parentNode.removeChild(bootstrapEl);
            }
            const contentWidthMm0 = pdf.internal.pageSize.getWidth() - marginH * 2;
            headerEndY = await headerDraw(pdf, { marginH, marginV, contentWidthMm: contentWidthMm0 });
        } else {
            if (typeof window.html2pdf !== 'function') {
                alert('A biblioteca de PDF não está disponível no momento.');
                return;
            }
            const staging = document.createElement('div');
            staging.style.position = 'fixed';
            staging.style.left = '-9999px';
            staging.style.top = '0';
            staging.innerHTML = `<div style="width:1000px; padding:16px; box-sizing:border-box; background:white; font-family:'Outfit', Arial, sans-serif; color:#24305e;">${headerHtml}</div>`;
            document.body.appendChild(staging);
            cleanup = () => { if (staging.parentNode) staging.parentNode.removeChild(staging); };

            if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }

            // Única chamada ao html2pdf — só para o cabeçalho/gráficos (pequeno e seguro).
            // `.get('pdf')` devolve a instância real do jsPDF, que reaproveitamos abaixo
            // pra desenhar as tabelas nativamente, sem precisar chamar html2pdf de novo.
            pdf = await window.html2pdf()
                .set({
                    margin: marginArr,
                    image: { type: 'jpeg', quality: (opt.image && opt.image.quality) || 0.95 },
                    html2canvas: { scale: 2, useCORS: true, allowTaint: true, logging: false, letterRendering: true },
                    jsPDF: jsPdfOpts,
                    pagebreak: { mode: ['avoid', 'css', 'legacy'] }
                })
                .from(staging.firstElementChild)
                .toPdf()
                .get('pdf');
        }

        const pageWidthMm = pdf.internal.pageSize.getWidth();
        const pageHeightMm = pdf.internal.pageSize.getHeight();
        const contentWidthMm = pageWidthMm - marginH * 2;
        const contentBottomMm = pageHeightMm - marginV;

        const FONT_SIZE = 8.5;
        const LINE_HEIGHT_MM = 4;
        const ROW_PADDING_MM = 1.5;

        // Onde a tabela anterior terminou (null enquanto nenhuma foi desenhada)
        let previousEndY = null;

        sections.forEach((section, sectionIndex) => {
            // A primeira tabela aproveita a página do cabeçalho quando ele é curto, e as
            // seguintes continuam abaixo da anterior — só abre página nova se sobrar pouco espaço.
            let y;
            if (sectionIndex === 0 && typeof headerEndY === 'number' && headerEndY < contentBottomMm - 40) {
                y = headerEndY + 2;
            } else if (previousEndY !== null && previousEndY < contentBottomMm - 40) {
                y = previousEndY + 10;
            } else {
                pdf.addPage();
                y = marginV + 4;
            }

            const colWidths = section.columns.map(c => (contentWidthMm * parseFloat(c.width)) / 100);
            const colX = [];
            let acc = marginH;
            colWidths.forEach(w => { colX.push(acc); acc += w; });

            pdf.setFont(undefined, 'bold');
            pdf.setFontSize(12);
            pdf.setTextColor(0, 71, 171);
            pdf.text(section.title, marginH, y);
            y += 7;

            const drawColumnHeaders = () => {
                pdf.setFillColor(243, 246, 255);
                pdf.rect(marginH, y - 3.5, contentWidthMm, 6, 'F');
                pdf.setFont(undefined, 'bold');
                pdf.setFontSize(FONT_SIZE);
                pdf.setTextColor(43, 58, 85);
                section.columns.forEach((col, i) => pdf.text(String(col.label), colX[i] + 1, y));
                y += 5.5;
                pdf.setFont(undefined, 'normal');
                pdf.setTextColor(50, 50, 50);
                pdf.setFontSize(FONT_SIZE);
            };

            drawColumnHeaders();

            if (!section.rows || section.rows.length === 0) {
                pdf.setTextColor(120, 120, 120);
                pdf.text(section.emptyLabel || 'Nenhum registro', marginH, y);
                previousEndY = y + 4;
                return;
            }

            const linesToMm = lines => Math.max(1, lines) * LINE_HEIGHT_MM + ROW_PADDING_MM;
            const layoutRow = fields => {
                const wrapped = fields.map((field, i) => pdf.splitTextToSize(String(field ?? '-'), Math.max(4, colWidths[i] - 2)));
                return { wrapped, rowHeightMm: linesToMm(Math.max(...wrapped.map(w => w.length))) };
            };

            // Num grupo (pedido com vários itens), os dados da primeira linha podem ser mais altos
            // que o primeiro item (ex.: três datas). Eles "descem" ao lado dos itens seguintes, e
            // groupMinBottom garante que o grupo só termina depois do fim desses dados.
            let groupMinBottom = 0;

            // Altura de um grupo inteiro, a partir da sua primeira linha
            const groupHeightMm = startIndex => {
                const [from, to] = section.groupLineColumns;
                const head = layoutRow(section.rows[startIndex]);
                let itemsHeight = 0;
                for (let i = startIndex; i === startIndex || (section.rows[i] && section.rows[i].groupHead); i++) {
                    const row = i === startIndex ? head : layoutRow(section.rows[i]);
                    itemsHeight += linesToMm(Math.max(...row.wrapped.slice(from, to + 1).map(w => w.length)));
                }
                return Math.max(head.rowHeightMm, itemsHeight);
            };
            const fullPageMm = contentBottomMm - (marginV + 4 + 5.5);

            section.rows.forEach((rowFields, rowIndex) => {
                const nextRow = section.rows[rowIndex + 1];
                const groupContinues = !!(section.groupLineColumns && nextRow && nextRow.groupHead);
                let { wrapped, rowHeightMm } = layoutRow(rowFields);

                // Um grupo que não cabe no resto da página, mas cabe inteiro numa página, começa na
                // seguinte — assim um pedido só é dividido entre páginas quando é maior que uma.
                let neededMm = rowHeightMm;
                if (groupContinues && !rowFields.groupHead) {
                    const whole = groupHeightMm(rowIndex);
                    if (whole <= fullPageMm) neededMm = whole;
                }

                if (y + neededMm > contentBottomMm) {
                    pdf.addPage();
                    y = marginV + 4;
                    groupMinBottom = 0;
                    drawColumnHeaders();
                    // Continuação de um grupo no topo da página nova: repete os dados da primeira linha
                    if (rowFields.groupHead) {
                        ({ wrapped, rowHeightMm } = layoutRow(rowFields.map((field, i) => field === '' ? rowFields.groupHead[i] : field)));
                    }
                }

                wrapped.forEach((lines, i) => {
                    pdf.text(lines, colX[i] + 1, y + LINE_HEIGHT_MM - 1);
                });

                if (groupContinues) {
                    // Avança só a altura do item; o resto da linha continua ao lado dos próximos itens
                    const [from, to] = section.groupLineColumns;
                    groupMinBottom = Math.max(groupMinBottom, y + rowHeightMm);
                    y += linesToMm(Math.max(...wrapped.slice(from, to + 1).map(w => w.length)));
                    pdf.setDrawColor(236, 236, 236);
                    pdf.line(colX[from], y - 1, colX[to] + colWidths[to], y - 1);
                } else {
                    y = Math.max(y + rowHeightMm, groupMinBottom);
                    groupMinBottom = 0;
                    pdf.setDrawColor(section.groupLineColumns ? 200 : 230, section.groupLineColumns ? 200 : 230, section.groupLineColumns ? 200 : 230);
                    pdf.line(marginH, y - 1, marginH + contentWidthMm, y - 1);
                }
            });
            previousEndY = y;
        });

        pdf.save(opt.filename || 'documento.pdf');
    } catch (err) {
        console.error('Erro ao gerar PDF (seccionado):', err);
        alert('Não foi possível gerar o PDF. Tente novamente ou aplique um filtro para reduzir o período.');
    } finally {
        cleanup();
    }
}

window.exportHistoryCSV = function() {
    let { filteredVisits, filteredResolved, pendingRows } = getFilteredHistoryData();
    filteredVisits = [...filteredVisits].sort((a, b) => new Date(b.date) - new Date(a.date));

    if ((pendingRows ? pendingRows.length : filteredVisits.length) === 0 && filteredResolved.length === 0) {
        alert('Não há dados para exportar no histórico com os filtros atuais.');
        return;
    }

    // "Não resolvidos": uma linha por item pendente de cada loja (a mesma regra da tela e do PDF)
    if (pendingRows) {
        let pendingCsv = 'data:text/csv;charset=utf-8,\uFEFFLoja;Rede;Última visita;Item pendente;Pendente desde;Visitas seguidas;Pontos Extras;Observações\n';
        pendingRows.forEach(({ visit, items }) => {
            const store = stores.find(s => s.id === visit.storeId);
            items.forEach(item => {
                pendingCsv += [
                    store ? store.name : 'N/A',
                    store ? store.network : 'N/A',
                    formatDate(visit.date),
                    item.name,
                    formatDate(item.since),
                    item.count,
                    (visit.extraPoints || []).join(' | '),
                    (visit.notes || '').replace(/[;\n\r]+/g, ' ')
                ].join(';') + '\n';
            });
        });
        const pendingLink = document.createElement('a');
        pendingLink.setAttribute('href', encodeURI(pendingCsv));
        pendingLink.setAttribute('download', `rupturas_nao_resolvidas_${new Date().toLocaleDateString()}.csv`);
        document.body.appendChild(pendingLink);
        pendingLink.click();
        document.body.removeChild(pendingLink);
        return;
    }

    let csvContent = 'data:text/csv;charset=utf-8,\uFEFFTipo;Data;Loja;Rede;Produto;Produtos Pendentes;Status;Visita;Pontos Extras;Observações\n';
    filteredVisits.forEach(v => {
        const store = stores.find(s => s.id === v.storeId);
        const ruptureNames = (v.ruptures || []).map(r => {
            const p = products.find(prod => prod.id === r);
            return p ? p.name : String(r);
        }).join(' | ');
        const pendingRuptureNames = (v.ruptures || []).filter(r => {
            const status = getResolvedItemStatus(r, v.storeId, v.id);
            return !status.isResolved;
        }).map(r => {
            const p = products.find(prod => prod.id === r);
            return p ? p.name : String(r);
        }).join(' | ');
        const extraPointsNames = (v.extraPoints || []).join(" | ");
        const summary = getVisitResolutionSummary(v);
        csvContent += [
            'Visita',
            formatDate(v.date),
            store ? store.name : 'N/A',
            store ? store.network : 'N/A',
            ruptureNames,
            pendingRuptureNames,
            summary.label,
            summary.totalItems === 0 ? 'Sem rupturas' : `${summary.resolvedCount}/${summary.totalItems}`,
            extraPointsNames,
            v.notes || ''
        ].join(';') + '\n';
    });

    filteredResolved.forEach(item => {
        csvContent += [
            'Resolvido',
            item.resolvedAt ? formatDate(item.resolvedAt) : '-',
            item.storeName || 'N/A',
            '-',
            item.productName || 'N/A',
            '-',
            'Resolvido',
            item.visitDate ? formatDate(item.visitDate) : '-',
            ''
        ].join(';') + '\n';
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `historico_hiperroll_${new Date().toLocaleDateString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

// Cabeçalho do PDF de Rupturas — mesmo tratamento visual do Relatório de Visitas
// (título/selo + gráficos de Status/Top Produtos + quadro de Principais Insights),
// desenhado nativamente. `data` vem de buildVisitsChartsAndInsights(filteredVisits),
// já calculado em cima do recorte de dados que o usuário tem filtrado na tela.
async function drawHistoryHeaderNative(pdf, { marginH, marginV, contentWidthMm }, data, subtitle = 'Histórico de Rupturas Trade Marketing') {
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const contentBottomMm = pageHeightMm - marginV;

    let y = drawPdfTitleAndBadge(pdf, { marginH, marginV, contentWidthMm, subtitle, subtitleColor: [227, 30, 36] });

    if (data) {
        const maxBottomY = contentBottomMm - measurePdfInsightsBox(pdf, contentWidthMm, data.insights).insightsH;
        y = drawPdfChartsRow(pdf, { marginH, y, contentWidthMm, maxBottomY }, {
            donutChartUrl: data.donutChartUrl,
            donutLegendTitle: 'Composição por Rede (Sem/Com Ruptura)',
            donutLegendLines: [`Sem Ruptura: ${data.strOk}`, `Com Ruptura: ${data.strRup}`],
            barChartUrl: data.barChartUrl,
            barLegendTitle: 'Detalhamento das Faltas (Por Rede)',
            barLegendLines: data.topProductsList.map(p => `${p.name}: ${data.formatProductNetStr(p.networks)}`)
        });

        y = drawPdfInsightsBox(pdf, { marginH, marginV, contentWidthMm, contentBottomMm, y }, data.insights);
    }
    return y + 8;
}

window.exportHistoryPDF = async function() {
    let { filteredVisits, filteredResolved, pendingRows, statusFilter } = getFilteredHistoryData();
    filteredVisits = [...filteredVisits].sort((a, b) => new Date(b.date) - new Date(a.date));

    if ((pendingRows ? pendingRows.length : filteredVisits.length) === 0 && filteredResolved.length === 0) {
        alert('Não há dados para exportar no histórico com os filtros atuais.');
        return;
    }

    // "Não resolvidos": uma linha por loja com os itens ainda pendentes (a mesma regra da tela)
    if (pendingRows) {
        const pendingVisits = pendingRows.map(({ visit, items }) => ({ ...visit, ruptures: items.map(item => item.productId) }));
        const pendingChartsData = await buildVisitsChartsAndInsights(pendingVisits);
        const itemCount = pendingRows.reduce((sum, row) => sum + row.items.length, 0);
        await exportSectionedTablesToPdf({
            headerDraw: (pdf, ctx) => drawHistoryHeaderNative(pdf, ctx, pendingChartsData, 'Rupturas Não Resolvidas'),
            opt: {
                margin: [6, 6],
                filename: `Rupturas_Nao_Resolvidas_${new Date().toLocaleDateString()}.pdf`,
                image: { type: 'jpeg', quality: 0.98 },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
            },
            sections: [{
                title: `Rupturas não resolvidas: ${itemCount} item(ns) em ${pendingRows.length} loja(s)`,
                emptyLabel: 'Nenhuma ruptura pendente no filtro',
                columns: [
                    { label: 'Loja', width: '22%' },
                    { label: 'Rede', width: '10%' },
                    { label: 'Última visita', width: '10%' },
                    { label: 'Itens pendentes (desde quando faltam)', width: '34%' },
                    { label: 'Pontos Extras', width: '10%' },
                    { label: 'Observações', width: '14%' }
                ],
                rows: pendingRows.map(({ visit, items }) => {
                    const store = stores.find(s => s.id === visit.storeId) || { name: 'N/A', network: 'N/A' };
                    return [
                        store.name,
                        store.network,
                        formatDate(visit.date),
                        items.map(pendingItemLabel).join('; '),
                        (visit.extraPoints || []).join(', ') || '-',
                        visit.notes || '-'
                    ];
                })
            }]
        });
        return;
    }

    const opt = {
        margin: [6, 6],
        filename: `Historico_Hiperroll_${new Date().toLocaleDateString()}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };

    const visitsRows = filteredVisits.map(v => {
        const store = stores.find(s => s.id === v.storeId) || { name: 'N/A', network: 'N/A' };
        const summary = getVisitResolutionSummary(v);
        const extraPts = (v.extraPoints || []).join(', ') || '-';
        return [
            formatDate(v.date),
            store.name,
            store.network,
            formatRupturesCellText(v.ruptures),
            summary.label,
            extraPts,
            v.notes || '-'
        ];
    });

    const resolvedRows = filteredResolved.map(item => [
        item.productName || 'Produto',
        item.storeName || 'Loja',
        item.visitDate ? formatDate(item.visitDate) : '-',
        item.resolvedAt ? formatDate(item.resolvedAt) : '-',
        'Resolvido'
    ]);

    const chartsData = await buildVisitsChartsAndInsights(filteredVisits);

    await exportSectionedTablesToPdf({
        headerDraw: (pdf, ctx) => drawHistoryHeaderNative(pdf, ctx, chartsData),
        opt,
        sections: [
            ...(statusFilter === 'resolved' ? [] : [{
                title: 'Visitas',
                emptyLabel: 'Nenhuma visita no filtro',
                columns: [
                    { label: 'Data', width: '11%' },
                    { label: 'Loja', width: '18%' },
                    { label: 'Rede', width: '10%' },
                    { label: 'Rupturas', width: '8%' },
                    { label: 'Status', width: '15%' },
                    { label: 'Pontos Extras', width: '16%' },
                    { label: 'Observações', width: '22%' }
                ],
                rows: visitsRows
            }]),
            {
                title: 'Rupturas resolvidas',
                emptyLabel: 'Nenhuma ruptura resolvida no filtro',
                columns: [
                    { label: 'Produto', width: '22%' },
                    { label: 'Loja', width: '22%' },
                    { label: 'Visita', width: '18%' },
                    { label: 'Resolvido em', width: '18%' },
                    { label: 'Status', width: '20%' }
                ],
                rows: resolvedRows
            }
        ]
    });
};

// ===================================================================
// PEDIDOS — acompanhamento de pedidos comerciais (aba "Pedidos")
// ===================================================================

// Produtos do catálogo comercial (products-hiperroll.js) que casam com o termo
// buscado, por descrição ou código — usado na busca de itens do modal de pedido.
function searchHiperrollProducts(term) {
    const catalog = (typeof HIPERROLL_PRODUCTS_CATALOG !== 'undefined') ? HIPERROLL_PRODUCTS_CATALOG : [];
    const norm = normalizeText(term);
    if (!norm) return [];
    return catalog.filter(p =>
        normalizeText(p.descricao || '').includes(norm) || normalizeText(p.codigo || '').includes(norm)
    ).slice(0, 15);
}

// Destinos possíveis de um pedido: os centros de distribuição (cd-clientes.js) e as lojas.
// Os CDs vêm primeiro para aparecerem já na abertura da lista de sugestões. Fora da aba
// Pedidos o sistema usa só `stores`, então um CD nunca aparece como loja a visitar.
function getPedidoDestinations() {
    const cds = (typeof PEDIDO_CD_DESTINATIONS !== 'undefined') ? PEDIDO_CD_DESTINATIONS : [];
    return [...cds.map(cd => ({ ...cd, isCD: true })), ...stores];
}

function findPedidoDestination(storeId) {
    return getPedidoDestinations().find(s => s.id === storeId);
}

function getFilteredPedidosList() {
    const netCheckboxes = document.querySelectorAll('.pedido-network-checkbox:checked');
    const checkedNets = Array.from(netCheckboxes).map(cb => cb.value);
    const searchTerm = normalizeText(document.getElementById('pedidoClienteSearch')?.value || '');
    const startVal = document.getElementById('pedidoFilterStartDate')?.value;
    const endVal = document.getElementById('pedidoFilterEndDate')?.value;
    const startDate = startVal ? new Date(startVal + 'T00:00:00') : null;
    const endDate = endVal ? new Date(endVal + 'T23:59:59') : null;
    const statusFilter = document.getElementById('pedidoStatusFilter')?.value || '';

    return pedidos.filter(p => {
        if (statusFilter === 'finalizado' && !p.finalizado) return false;
        if (statusFilter === 'andamento' && p.finalizado) return false;
        if (statusFilter === 'incompleto' && getPedidoMissingInfo(p).missing.length === 0) return false;
        const store = findPedidoDestination(p.storeId);
        const network = store ? store.network : '';
        if (checkedNets.length > 0 && !checkedNets.includes(network)) return false;
        if (checkedNets.length === 0) return false;

        if (searchTerm) {
            const haystack = normalizeText(`${p.numeroPedido || ''} ${p.clienteNome || ''} ${p.clienteCodigo || ''}`);
            if (!haystack.includes(searchTerm)) return false;
        }

        if (startDate || endDate) {
            if (!p.dataPedido) return false;
            const d = new Date(p.dataPedido + 'T12:00:00');
            if (startDate && d < startDate) return false;
            if (endDate && d > endDate) return false;
        }

        return true;
    }).sort((a, b) => (b.dataPedido || '').localeCompare(a.dataPedido || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
}

// ---------- Pedidos com informações faltando (aviso do Dashboard e selo da aba Pedidos) ----------
// Cobra só o que já deveria estar preenchido:
// - Nº da NF, data do pedido e agendamento: a partir de 3 dias depois de lançado;
// - entrega: quando a primeira data de agendamento já passou, ou quando o pedido foi
//   finalizado (já entregue) há mais de 3 dias sem a data de entrega.
// Vale também para os pedidos finalizados: o pedido acabou, mas o registro ficou incompleto.
const PEDIDO_REMINDER_DAYS = 3;
const PEDIDO_REMINDER_VISIBLE = 3; // quantos aparecem no Dashboard antes de "+ N pedidos"

// Quando o pedido foi lançado: createdAt (navegador), o carimbo do servidor ou, nos
// pedidos antigos sem nenhum dos dois, a data do pedido. Sem nada disso, null.
function pedidoLaunchDate(p) {
    if (p.createdAt) { const d = new Date(p.createdAt); if (!isNaN(d)) return d; }
    if (p.createdBy && p.createdBy.t) return new Date(p.createdBy.t * 1000);
    if (p.dataPedido) return new Date(p.dataPedido + 'T12:00:00');
    return null;
}

// Campos que faltam no pedido, já pela regra de prazo acima (lista vazia = nada a cobrar)
function getPedidoMissingInfo(p, now = new Date()) {
    const launch = pedidoLaunchDate(p);
    const ageDays = launch ? Math.floor((now - launch) / 86400000) : null;
    const due = ageDays === null || ageDays >= PEDIDO_REMINDER_DAYS; // sem data: pedido antigo
    const today = formatISODate(now);
    const agendamentos = getPedidoDates(p, 'Agendamento').slice().sort();
    const entregas = getPedidoDates(p, 'Entrega');
    const missing = [];
    if (due && !String(p.numeroNF || '').trim()) missing.push({ key: 'nf', label: 'Nº da NF' });
    if (due && !p.dataPedido) missing.push({ key: 'dataPedido', label: 'data do pedido' });
    if (due && agendamentos.length === 0) missing.push({ key: 'agendamento', label: 'agendamento' });
    const agendamentoPassou = agendamentos.length > 0 && agendamentos[0] < today;
    if (entregas.length === 0 && (agendamentoPassou || (p.finalizado && due))) missing.push({ key: 'entrega', label: 'entrega' });
    return { missing, ageDays, agendamentoPassou, firstAgendamento: agendamentos[0] || '' };
}

function getIncompletePedidos() {
    const now = new Date();
    return pedidos
        .map(p => ({ pedido: p, info: getPedidoMissingInfo(p, now) }))
        .filter(x => x.info.missing.length > 0)
        .sort((a, b) => (b.info.ageDays === null ? Infinity : b.info.ageDays) - (a.info.ageDays === null ? Infinity : a.info.ageDays));
}

function pedidoMissingSummary(info) {
    return 'Falta: ' + info.missing.map(m => m.label).join(', ');
}

function pedidoMissingBadgeHtml(p) {
    const info = getPedidoMissingInfo(p);
    if (info.missing.length === 0) return '';
    return `<div><span class="pedido-status-badge missing" title="${escapeHtml(pedidoMissingSummary(info))}"><i class="fa-solid fa-circle-exclamation"></i> Incompleto</span></div>`;
}

// Célula da tabela: o valor, ou "Falta" em destaque quando o campo está sendo cobrado
function pedidoCellHtml(p, info, key, valueHtml) {
    if (valueHtml) return valueHtml;
    return info.missing.some(m => m.key === key) ? '<span class="pedido-missing-cell">Falta</span>' : '-';
}

// "Lembrar amanhã": esconde o aviso até o dia seguinte, só para este usuário e navegador
function pedidoReminderSnoozeKey() {
    return 'hr_pedido_reminder_snooze:' + ((currentUser && currentUser.username) || 'local');
}

function isPedidoReminderSnoozed() {
    try { return localStorage.getItem(pedidoReminderSnoozeKey()) === formatISODate(new Date()); } catch (e) { return false; }
}

window.snoozePedidoReminder = function() {
    try { localStorage.setItem(pedidoReminderSnoozeKey(), formatISODate(new Date())); } catch (e) {}
    const box = document.getElementById('pedidoReminder');
    if (box) box.innerHTML = '';
};

window.openIncompletePedidos = function() {
    renderPage('pedidos');
    const select = document.getElementById('pedidoStatusFilter');
    if (select) { select.value = 'incompleto'; renderPedidosTable(); }
};

function pedidoReminderItemHtml({ pedido: p, info }) {
    const store = findPedidoDestination(p.storeId);
    const title = [`Pedido ${p.numeroPedido || '-'}`, p.clienteNome, store ? store.name : ''].filter(Boolean).map(escapeHtml).join(' · ');
    const meta = [];
    if (info.ageDays !== null) meta.push(info.ageDays === 0 ? 'Lançado hoje' : `Lançado há ${info.ageDays} ${info.ageDays === 1 ? 'dia' : 'dias'}`);
    else meta.push('Lançado antes do controle de datas');
    if (p.createdBy && (p.createdBy.n || p.createdBy.u)) meta[0] += ` por ${escapeHtml(p.createdBy.n || p.createdBy.u)}`;
    if (info.agendamentoPassou && info.missing.some(m => m.key === 'entrega')) meta.push(`agendado para ${formatDate(info.firstAgendamento)}`);
    if (p.finalizado) meta.push('<span class="pedido-reminder-done"><i class="fa-solid fa-circle-check"></i> Finalizado</span>');
    return `
        <li class="pedido-reminder-item">
            <div class="pedido-reminder-main">
                <div class="pedido-reminder-name">${title}</div>
                <div class="pedido-reminder-meta">${meta.join(' · ')}</div>
                <div class="pedido-reminder-missing">
                    <span>Falta:</span>
                    ${info.missing.map(m => `<span class="pedido-reminder-chip">${escapeHtml(m.label)}</span>`).join('')}
                </div>
            </div>
            <button class="btn btn-secondary btn-small" onclick="openPedidoModal('${escapeHtml(String(p.id))}')">
                <i class="fa-solid fa-pen"></i> Completar
            </button>
        </li>`;
}

// Aviso no topo do Dashboard, para quem tem a aba Pedidos. Some sozinho quando não há
// pedido incompleto. É chamado de novo sempre que os pedidos mudam (renderPedidosTable).
function renderPedidoReminder() {
    const box = document.getElementById('pedidoReminder');
    if (!box) return;
    if (!hasPerm('pedidos') || isPedidoReminderSnoozed()) { box.innerHTML = ''; return; }
    const list = getIncompletePedidos();
    if (list.length === 0) { box.innerHTML = ''; return; }

    const rest = list.length - PEDIDO_REMINDER_VISIBLE;
    box.innerHTML = `
        <section class="pedido-reminder" aria-label="Pedidos com informações faltando">
            <div class="pedido-reminder-head">
                <div class="pedido-reminder-icon"><i class="fa-solid fa-clipboard-list"></i></div>
                <div class="pedido-reminder-title">
                    <h3>${list.length} ${list.length === 1 ? 'pedido com informações faltando' : 'pedidos com informações faltando'}</h3>
                    <p>Complete os dados ou cobre o fornecedor pelas datas de agendamento e de entrega.</p>
                </div>
                <div class="pedido-reminder-actions">
                    <button class="btn btn-secondary btn-small" onclick="openIncompletePedidos()"><i class="fa-solid fa-list"></i> Ver todos</button>
                    <button class="pedido-reminder-snooze" onclick="snoozePedidoReminder()" title="Esconder este aviso até amanhã"><i class="fa-regular fa-bell-slash"></i> Lembrar amanhã</button>
                </div>
            </div>
            <ul class="pedido-reminder-list">
                ${list.slice(0, PEDIDO_REMINDER_VISIBLE).map(pedidoReminderItemHtml).join('')}
            </ul>
            ${rest > 0 ? `<button class="pedido-reminder-more" onclick="openIncompletePedidos()">+ ${rest} ${rest === 1 ? 'pedido' : 'pedidos'} na aba Pedidos <i class="fa-solid fa-arrow-right"></i></button>` : ''}
        </section>
    `;
}

function renderPedidosView() {
    const uniqueNetworks = [...new Set(stores.map(s => s.network))].filter(Boolean).sort();
    const networkOptionsHtml = `
        <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer; border-bottom: 1px solid #eee; margin-bottom: 4px;">
            <input type="checkbox" id="pedidoSelectAllNetworks" checked onchange="toggleAllPedidoNetworks(this)" style="margin-right: 8px; width: 16px; height: 16px;">
            <span style="font-family: 'Outfit', sans-serif; font-size: 0.85rem;">Todas as Redes</span>
        </label>
    ` + uniqueNetworks.map(net => `
        <label style="display: flex; align-items: center; padding: 6px 4px; cursor: pointer;">
            <input type="checkbox" class="pedido-network-checkbox" value="${net}" checked onchange="updatePedidoNetworkLabel(); renderPedidosTable();" style="margin-right: 8px; width: 16px; height: 16px;">
            <span style="font-family: 'Outfit', sans-serif; font-size: 0.85rem;">${net}</span>
        </label>
    `).join('');

    contentArea.innerHTML = `
        <div class="panel">
            <div class="panel-header" style="flex-direction: column; align-items: flex-start; gap: 15px;">
                <div style="display: flex; justify-content: space-between; width: 100%; align-items: center; flex-wrap: wrap; gap: 10px;">
                    <h2>Pedidos (<span id="pedidosCount">0</span>)</h2>
                    <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                        <button class="btn btn-secondary btn-small" onclick="exportPedidosCSV()"><i class="fa-solid fa-file-csv"></i> Exportar CSV</button>
                        <button class="btn btn-primary btn-small" onclick="exportPedidosPDF()"><i class="fa-solid fa-file-pdf"></i> Exportar PDF</button>
                        <button class="btn btn-danger" onclick="openPedidoModal()"><i class="fa-solid fa-plus"></i> Novo Pedido</button>
                    </div>
                </div>

                <div class="store-filters" style="display: flex; gap: 15px; width: 100%; align-items: center; background: #f9f9f9; padding: 10px 15px; border-radius: 12px; border: 1px solid #eee; flex-wrap: wrap;">
                    <div class="checkbox-dropdown filter-select" id="pedidoNetworkDropdownContainer" style="height: 40px; background: white; border: 1px solid #eee; border-radius: 8px; min-width: 180px; position: relative;">
                        <div class="dropdown-header" onclick="toggleDropdown('pedidoNetworkOptions')" style="height: 100%; display: flex; align-items: center; padding: 0 15px; cursor: pointer; justify-content: space-between;">
                            <span id="pedidoNetworkFilterLabel" style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px;">Todas as Redes</span>
                            <i class="fa-solid fa-chevron-down" style="color: var(--text-light); font-size: 0.8rem;"></i>
                        </div>
                        <div class="dropdown-options" id="pedidoNetworkOptions" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: white; border: 1px solid #eee; border-radius: 8px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); z-index: 1000; max-height: 250px; overflow-y: auto; padding: 10px;">
                            ${networkOptionsHtml}
                        </div>
                    </div>

                    <div class="search-bar" style="width: 240px;">
                        <i class="fa-solid fa-magnifying-glass"></i>
                        <input type="text" id="pedidoClienteSearch" placeholder="Buscar cliente ou nº pedido..." oninput="renderPedidosTable()">
                    </div>

                    <select id="pedidoStatusFilter" class="filter-select" onchange="renderPedidosTable()" style="height: 40px; width: auto; background: white; border: 1px solid #eee; border-radius: 8px; font-size: 0.85rem;">
                        <option value="">Todos os status</option>
                        <option value="andamento">Em andamento</option>
                        <option value="finalizado">Finalizados</option>
                        <option value="incompleto">Com informações faltando</option>
                    </select>

                    <div style="display: flex; align-items: center; gap: 8px; background: white; border: 1px solid #eee; border-radius: 8px; padding: 0 10px; height: 40px;">
                        <i class="fa-regular fa-calendar" style="color: var(--text-light); font-size: 0.85rem;"></i>
                        <input type="date" id="pedidoFilterStartDate" onchange="renderPedidosTable()" style="border: none; outline: none; font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark); background: transparent;">
                        <span style="color: var(--text-light); font-size: 0.85rem;">até</span>
                        <input type="date" id="pedidoFilterEndDate" onchange="renderPedidosTable()" style="border: none; outline: none; font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: var(--text-dark); background: transparent;">
                    </div>
                </div>
            </div>

            <div style="overflow-x: auto;">
                <table class="reports-table">
                    <thead>
                        <tr>
                            <th>Nº Pedido</th>
                            <th>Cliente</th>
                            <th>Loja</th>
                            <th>Rede</th>
                            <th>NF</th>
                            <th>Data Pedido</th>
                            <th>Agendamento</th>
                            <th>Entrega</th>
                            <th>Itens</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody id="pedidosTableBody"></tbody>
                </table>
            </div>
        </div>
    `;

    renderPedidosTable();
}

window.toggleAllPedidoNetworks = function(master) {
    document.querySelectorAll('.pedido-network-checkbox').forEach(cb => cb.checked = master.checked);
    updatePedidoNetworkLabel();
    renderPedidosTable();
};

window.updatePedidoNetworkLabel = function() {
    const netBoxes = document.querySelectorAll('.pedido-network-checkbox');
    const checkedBoxes = Array.from(netBoxes).filter(cb => cb.checked);
    const label = document.getElementById('pedidoNetworkFilterLabel');
    if (label) {
        if (checkedBoxes.length === 0) label.textContent = 'Nenhuma rede';
        else if (checkedBoxes.length === netBoxes.length) label.textContent = 'Todas as Redes';
        else if (checkedBoxes.length === 1) label.textContent = checkedBoxes[0].value;
        else label.textContent = `${checkedBoxes.length} redes selecionadas`;
    }
    const allBtn = document.getElementById('pedidoSelectAllNetworks');
    if (allBtn) allBtn.checked = (checkedBoxes.length === netBoxes.length);
};

function renderPedidosTable() {
    renderPedidoReminder(); // o aviso do Dashboard acompanha qualquer mudança nos pedidos
    const tbody = document.getElementById('pedidosTableBody');
    if (!tbody) return;

    const filtered = getFilteredPedidosList();
    const countEl = document.getElementById('pedidosCount');
    if (countEl) countEl.textContent = filtered.length;

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" class="empty-state">Nenhum pedido encontrado para os filtros atuais.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(p => {
        const store = findPedidoDestination(p.storeId);
        const itemCount = (p.itens || []).length;
        const info = getPedidoMissingInfo(p);
        return `
            <tr class="${p.finalizado ? 'pedido-finalizado' : ''}">
                <td><strong style="cursor: pointer; color: var(--primary-blue);" onclick="viewPedido('${p.id}')" title="Ver detalhes do pedido">${p.numeroPedido || '-'}</strong>${pedidoStatusBadgeHtml(p)}${pedidoMissingBadgeHtml(p)}${authorLineHtml(p)}</td>
                <td>${p.clienteNome || '-'}${p.clienteCodigo ? ` <span style="color:var(--text-muted); font-size:0.78rem;">(${p.clienteCodigo})</span>` : ''}</td>
                <td>${store ? store.name : '<span style="color:var(--text-muted);">loja removida</span>'}</td>
                <td>${store ? `<span class="network-tag">${store.network}</span>` : '-'}</td>
                <td>${pedidoCellHtml(p, info, 'nf', p.numeroNF || '')}</td>
                <td>${pedidoCellHtml(p, info, 'dataPedido', p.dataPedido ? formatDate(p.dataPedido) : '')}</td>
                <td>${pedidoCellHtml(p, info, 'agendamento', formatPedidoDates(p, 'Agendamento', '<br>'))}</td>
                <td>${pedidoCellHtml(p, info, 'entrega', formatPedidoDates(p, 'Entrega', '<br>'))}</td>
                <td>${itemCount} ${itemCount === 1 ? 'item' : 'itens'}</td>
                <td style="white-space: nowrap;">
                    <button class="btn-edit-small" onclick="viewPedido('${p.id}')" title="Visualizar"><i class="fa-solid fa-eye"></i></button>
                    ${p.finalizado
                        ? `<button class="btn-edit-small" onclick="setPedidoFinalizado('${p.id}', false)" title="Reabrir pedido" style="color: var(--text-muted);"><i class="fa-solid fa-rotate-left"></i></button>`
                        : `<button class="btn-edit-small" onclick="setPedidoFinalizado('${p.id}', true)" title="Finalizar pedido" style="color: #2e7d32;"><i class="fa-solid fa-circle-check"></i></button>`}
                    <button class="btn-edit-small" onclick="openPedidoModal('${p.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn-edit-small" onclick="deletePedido('${p.id}')" title="Excluir" style="color: var(--primary-red);"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

// ---------- Datas de agendamento e de entrega (até 3 de cada por pedido) ----------
// Um pedido grande pode ser agendado e entregue em partes. As listas ficam em
// datasAgendamento / datasEntrega; dataAgendamento / dataEntrega guardam a primeira
// data, para os pedidos antigos (que só tinham uma) continuarem valendo.
const PEDIDO_MAX_DATES = 3;

// kind: 'Agendamento' | 'Entrega'
function getPedidoDates(p, kind) {
    const list = Array.isArray(p['datas' + kind]) ? p['datas' + kind] : [p['data' + kind]];
    return list.filter(Boolean);
}

function formatPedidoDates(p, kind, separator) {
    return getPedidoDates(p, kind).map(formatDate).join(separator);
}

function renderPedidoDateInputs(kind) {
    const container = document.getElementById('pedidoDatas' + kind);
    if (!container) return;
    const dates = window._pedidoDraftDates[kind];
    container.innerHTML = dates.map((value, i) => `
        <div class="pedido-date-row">
            <input type="date" value="${value}" onchange="updatePedidoDate('${kind}', ${i}, this.value)">
            ${dates.length > 1 ? `<button type="button" class="pedido-date-remove" onclick="removePedidoDate('${kind}', ${i})" title="Remover esta data"><i class="fa-solid fa-xmark"></i></button>` : ''}
        </div>
    `).join('') + (dates.length < PEDIDO_MAX_DATES
        ? `<button type="button" class="pedido-date-add" onclick="addPedidoDate('${kind}')"><i class="fa-solid fa-plus"></i> Adicionar outra data</button>`
        : '');
}

window.updatePedidoDate = function(kind, index, value) {
    window._pedidoDraftDates[kind][index] = value;
};

window.addPedidoDate = function(kind) {
    if (window._pedidoDraftDates[kind].length >= PEDIDO_MAX_DATES) return;
    window._pedidoDraftDates[kind].push('');
    renderPedidoDateInputs(kind);
};

window.removePedidoDate = function(kind, index) {
    window._pedidoDraftDates[kind].splice(index, 1);
    renderPedidoDateInputs(kind);
};

// ---------- Finalização do pedido ----------
// Quando o pedido foi concluído com sucesso, o usuário o marca como finalizado. Fica
// visível para todos (selo na lista, quadro na visualização). Quem finalizou e quando
// (finalizedBy) é gravado pelo servidor; reabrir apaga o carimbo.
function formatFinalizedStamp(p) {
    if (!p.finalizedBy) return 'Finalizado';
    const when = new Date(p.finalizedBy.t * 1000);
    return `Finalizado em ${when.toLocaleDateString('pt-BR')} às ${when.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} por ${p.finalizedBy.n || p.finalizedBy.u}`;
}

function pedidoStatusBadgeHtml(p) {
    return p.finalizado
        ? `<div><span class="pedido-status-badge done" title="${escapeHtml(formatFinalizedStamp(p))}"><i class="fa-solid fa-circle-check"></i> Finalizado</span></div>`
        : '';
}

window.setPedidoFinalizado = async function(pedidoId, finalizar) {
    const atual = pedidos.find(x => x.id === pedidoId);
    if (!atual) return;
    const pergunta = finalizar
        ? `Marcar o pedido ${atual.numeroPedido || ''} como finalizado?\nTodos os usuários verão que ele foi concluído.`
        : `Reabrir o pedido ${atual.numeroPedido || ''}?\nEle volta a aparecer como em andamento.`;
    if (!confirm(pergunta)) return;

    await syncWithServer(); // parte dos dados mais recentes do servidor
    const p = pedidos.find(x => x.id === pedidoId);
    if (!p) { alert('Este pedido não existe mais (pode ter sido excluído por outro usuário).'); return; }
    if (finalizar) {
        p.finalizado = true;
        // Carimbo provisório (aparece na hora e no modo local, sem servidor); com o servidor,
        // ele é substituído pelo oficial na sincronização
        p.finalizedBy = {
            t: Math.floor(Date.now() / 1000),
            u: currentUser ? currentUser.username : '',
            n: currentUser ? currentUser.name : 'Usuário'
        };
    } else {
        delete p.finalizado;
        delete p.finalizedBy;
    }
    await persistPedidos(); // a sincronização devolve o carimbo de quem finalizou
    renderPedidosTable();
    const modal = document.getElementById('pedidoModal');
    if (modal && modal.style.display === 'flex' && document.getElementById('pedidoModalBody').dataset.viewing === pedidoId) {
        viewPedido(pedidoId);
    }
    showToast(finalizar ? `Pedido ${p.numeroPedido || ''} finalizado.` : `Pedido ${p.numeroPedido || ''} reaberto.`, 'success');
};

// ---------- Modal: visualizar pedido (somente leitura) ----------
// Usa a mesma janela do cadastro, mas sem campos editáveis: serve para consultar o
// pedido sem risco de alterar algo por engano.
window.viewPedido = function(pedidoId) {
    const p = pedidos.find(x => x.id === pedidoId);
    const body = document.getElementById('pedidoModalBody');
    const modal = document.getElementById('pedidoModal');
    if (!p || !body || !modal) return;
    window._editingPedidoId = null;

    const store = findPedidoDestination(p.storeId);
    const field = (label, value) => `
        <div class="pedido-view-field">
            <span>${label}</span>
            <strong>${value || '-'}</strong>
        </div>`;
    const itens = p.itens || [];

    document.getElementById('pedidoModalTitle').textContent = `Pedido ${p.numeroPedido || ''}`.trim();
    body.dataset.viewing = p.id;
    body.innerHTML = `
        ${p.finalizado ? `<div class="pedido-finalizado-banner"><i class="fa-solid fa-circle-check"></i> ${escapeHtml(formatFinalizedStamp(p))}</div>` : ''}
        ${authorshipHtml(p)}
        <div class="pedido-view-grid">
            ${field('Número do Pedido', escapeHtml(p.numeroPedido))}
            ${field('Número da NF', escapeHtml(p.numeroNF))}
            ${field('Cliente', escapeHtml(p.clienteNome) + (p.clienteCodigo ? ` <span class="pedido-view-muted">(${escapeHtml(p.clienteCodigo)})</span>` : ''))}
            ${field('Loja', store ? `${escapeHtml(store.name)} <span class="pedido-view-muted">(${escapeHtml(store.network)})</span>` : 'Loja removida')}
            ${field('Data do Pedido', p.dataPedido ? formatDate(p.dataPedido) : '')}
            ${field('Datas de Agendamento', formatPedidoDates(p, 'Agendamento', '<br>'))}
            ${field('Datas de Entrega', formatPedidoDates(p, 'Entrega', '<br>'))}
        </div>

        <div class="form-group">
            <label>Itens do Pedido (${itens.length})</label>
            ${itens.length === 0 ? '<p class="empty-state" style="padding: 1rem 0;">Nenhum item neste pedido.</p>' : `
                <table class="reports-table" style="margin-top: 10px;">
                    <thead>
                        <tr><th>Código</th><th>Produto</th><th>Unidade</th><th>Qtd.</th></tr>
                    </thead>
                    <tbody>
                        ${itens.map(it => `
                            <tr>
                                <td>${escapeHtml(it.codigo)}</td>
                                <td>${escapeHtml(it.descricao)}</td>
                                <td>${escapeHtml(it.unidade_venda)}</td>
                                <td><strong>${escapeHtml(it.quantidade)}</strong></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `}
        </div>

        <div class="form-group">
            <label>Observações</label>
            <p class="pedido-view-notes">${p.observacoes ? escapeHtml(p.observacoes) : '-'}</p>
        </div>

        <div class="form-actions" style="display: flex; gap: 10px;">
            <button type="button" class="btn btn-secondary" style="flex: 1; justify-content: center;" onclick="document.getElementById('pedidoModal').style.display='none'">Fechar</button>
            ${p.finalizado
                ? `<button type="button" class="btn btn-secondary" style="flex: 1; justify-content: center;" onclick="setPedidoFinalizado('${p.id}', false)"><i class="fa-solid fa-rotate-left"></i> Reabrir pedido</button>`
                : `<button type="button" class="btn btn-success" style="flex: 1; justify-content: center; width: auto;" onclick="setPedidoFinalizado('${p.id}', true)"><i class="fa-solid fa-circle-check"></i> Finalizar pedido</button>`}
            <button type="button" class="btn btn-primary" style="flex: 1; justify-content: center;" onclick="openPedidoModal('${p.id}')"><i class="fa-solid fa-pen"></i> Editar</button>
        </div>
    `;
    modal.style.display = 'flex';
};

// ---------- Modal: novo/editar pedido ----------

window.openPedidoModal = function(pedidoId) {
    window._editingPedidoId = pedidoId || null;
    const editing = pedidoId ? pedidos.find(p => p.id === pedidoId) : null;
    window._pedidoDraftItems = editing ? (editing.itens || []).map(it => ({ ...it })) : [];
    // Sempre ao menos um campo de data visível em cada coluna
    const draftDates = kind => { const d = editing ? getPedidoDates(editing, kind) : []; return d.length > 0 ? d : ['']; };
    window._pedidoDraftDates = { Agendamento: draftDates('Agendamento'), Entrega: draftDates('Entrega') };

    const titleEl = document.getElementById('pedidoModalTitle');
    if (titleEl) titleEl.textContent = editing ? 'Editar Pedido' : 'Novo Pedido';

    renderPedidoModalBody();
    const modal = document.getElementById('pedidoModal');
    if (modal) modal.style.display = 'flex';
};

function renderPedidoModalBody() {
    const body = document.getElementById('pedidoModalBody');
    if (!body) return;
    const editing = window._editingPedidoId ? pedidos.find(p => p.id === window._editingPedidoId) : null;
    const editingStore = editing ? findPedidoDestination(editing.storeId) : null;
    const editingStoreLabel = editingStore ? `${editingStore.name} (${editingStore.network})` : '';

    body.innerHTML = `
        ${editing ? authorshipHtml(editing) : ''}
        <div class="form-group">
            <label>Número do Pedido</label>
            <input type="text" id="pedidoNumero" value="${editing ? (editing.numeroPedido || '') : ''}" placeholder="Ex: 10234">
        </div>
        <div style="display: flex; gap: 12px; flex-wrap: wrap;">
            <div class="form-group" style="flex: 1; min-width: 200px;">
                <label>Código do Cliente</label>
                <div class="checklist-search" style="position: relative;">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <input type="text" id="pedidoClienteCodigo" value="${editing ? (editing.clienteCodigo || '') : ''}" placeholder="Digite o código do cliente..." oninput="updatePedidoClienteSuggestions()" onfocus="updatePedidoClienteSuggestions()" autocomplete="off">
                    <div id="pedidoClienteSuggestions" class="pedido-product-suggestions" style="display: none;"></div>
                </div>
            </div>
            <div class="form-group" style="flex: 2; min-width: 220px;">
                <label>Nome do Cliente</label>
                <input type="text" id="pedidoClienteNome" value="${editing ? (editing.clienteNome || '') : ''}">
            </div>
        </div>
        <div class="form-group">
            <label>Loja</label>
            <div class="checklist-search" style="position: relative;">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="text" id="pedidoStoreSearch" value="${editingStoreLabel}" placeholder="Buscar loja por nome ou código..." oninput="updatePedidoStoreSuggestions()" onfocus="updatePedidoStoreSuggestions()" autocomplete="off">
                <div id="pedidoStoreSuggestions" class="pedido-product-suggestions" style="display: none;"></div>
            </div>
            <input type="hidden" id="pedidoStoreId" value="${editing ? (editing.storeId || '') : ''}">
        </div>
        <div class="form-group">
            <label>Número da NF</label>
            <input type="text" id="pedidoNumeroNF" value="${editing ? (editing.numeroNF || '') : ''}">
        </div>
        <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-start;">
            <div class="form-group" style="flex: 1; min-width: 150px;">
                <label>Data do Pedido</label>
                <input type="date" id="pedidoDataPedido" value="${editing ? (editing.dataPedido || '') : ''}">
            </div>
            <div class="form-group" style="flex: 1; min-width: 150px;">
                <label>Datas de Agendamento <span style="font-weight: 400; color: var(--text-muted);">(até ${PEDIDO_MAX_DATES})</span></label>
                <div id="pedidoDatasAgendamento"></div>
            </div>
            <div class="form-group" style="flex: 1; min-width: 150px;">
                <label>Datas de Entrega <span style="font-weight: 400; color: var(--text-muted);">(até ${PEDIDO_MAX_DATES})</span></label>
                <div id="pedidoDatasEntrega"></div>
            </div>
        </div>

        <div class="form-group">
            <label>Itens do Pedido</label>
            <div class="checklist-search" style="position: relative;">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="text" id="pedidoProductSearch" placeholder="Buscar produto por nome ou código..." oninput="updatePedidoProductSuggestions()" autocomplete="off">
                <div id="pedidoProductSuggestions" class="pedido-product-suggestions" style="display: none;"></div>
            </div>
            <div id="pedidoItemsList" class="pedido-items-list"></div>
        </div>

        <div class="form-group">
            <label>Observações</label>
            <textarea id="pedidoObservacoes" rows="3" placeholder="Observações adicionais (opcional)">${editing ? (editing.observacoes || '') : ''}</textarea>
        </div>

        <div class="form-actions">
            <button type="button" class="btn btn-success" style="width: 100%;" onclick="savePedido()">${editing ? 'Salvar Alterações' : 'Salvar Pedido'}</button>
        </div>
    `;

    renderPedidoDateInputs('Agendamento');
    renderPedidoDateInputs('Entrega');
    renderPedidoItemsList();
}

// Filtra as lojas disponíveis para o campo "Loja" a partir da(s) rede(s) associada(s)
// ao código de cliente informado, usando o mapeamento em cd-clientes.js (CD_CLIENT_MAP).
// Códigos sem mapeamento (ou o campo vazio) não restringem nada — mostram todas as lojas.
function getAllowedStoresForClient(clienteCodigo) {
    const destinations = getPedidoDestinations();
    if (typeof CD_CLIENT_MAP !== 'undefined' && clienteCodigo && CD_CLIENT_MAP[clienteCodigo]) {
        const networks = CD_CLIENT_MAP[clienteCodigo].networks || [];
        return destinations.filter(s => networks.includes(s.network));
    }
    return destinations;
}

// Busca de código de cliente (mesmo padrão da busca de loja): mostra sugestões de
// CD_CLIENT_MAP por código ou nome do cliente enquanto o usuário digita.
window.updatePedidoClienteSuggestions = function() {
    const input = document.getElementById('pedidoClienteCodigo');
    const box = document.getElementById('pedidoClienteSuggestions');
    if (!input || !box || typeof CD_CLIENT_MAP === 'undefined') return;

    const rawTerm = input.value.trim();
    const normTerm = normalizeText(rawTerm);
    const entries = Object.keys(CD_CLIENT_MAP).map(codigo => ({ codigo, ...CD_CLIENT_MAP[codigo] }));
    const matches = (rawTerm
        ? entries.filter(e => e.codigo.includes(rawTerm) || normalizeText(e.clienteNome).includes(normTerm))
        : entries
    ).slice(0, 20);

    if (matches.length === 0) {
        box.innerHTML = `<div class="pedido-suggestion-empty">Nenhum cliente encontrado.</div>`;
        box.style.display = 'block';
        return;
    }

    box.innerHTML = matches.map(e => `
        <div class="pedido-suggestion-item" onclick="selectPedidoCliente('${e.codigo}')">
            <strong>${e.codigo} — ${e.clienteNome}</strong>
            <span>${(e.networks || []).join(', ')}</span>
        </div>
    `).join('');
    box.style.display = 'block';
};

// Seleciona um cliente da lista de sugestões: preenche código + nome, limpa a loja
// (a rede pode ter mudado) e já reabre a busca de loja com as opções da nova rede.
window.selectPedidoCliente = function(codigo) {
    const info = (typeof CD_CLIENT_MAP !== 'undefined') ? CD_CLIENT_MAP[codigo] : null;
    if (!info) return;

    const codigoInput = document.getElementById('pedidoClienteCodigo');
    const nomeInput = document.getElementById('pedidoClienteNome');
    if (codigoInput) codigoInput.value = codigo;
    if (nomeInput) nomeInput.value = info.clienteNome;

    const box = document.getElementById('pedidoClienteSuggestions');
    if (box) { box.style.display = 'none'; box.innerHTML = ''; }

    const storeSearch = document.getElementById('pedidoStoreSearch');
    const storeId = document.getElementById('pedidoStoreId');
    if (storeSearch) storeSearch.value = '';
    if (storeId) storeId.value = '';
};

window.updatePedidoStoreSuggestions = function() {
    const input = document.getElementById('pedidoStoreSearch');
    const box = document.getElementById('pedidoStoreSuggestions');
    if (!input || !box) return;

    const term = input.value.trim();
    const clienteCodigo = document.getElementById('pedidoClienteCodigo')?.value.trim() || '';
    const norm = normalizeText(term);
    const candidates = getAllowedStoresForClient(clienteCodigo);
    const matches = (norm
        ? candidates.filter(s => normalizeText(s.name).includes(norm) || normalizeText(s.id).includes(norm))
        : candidates
    ).slice(0, 20);

    if (matches.length === 0) {
        box.innerHTML = `<div class="pedido-suggestion-empty">Nenhuma loja encontrada.</div>`;
        box.style.display = 'block';
        return;
    }

    box.innerHTML = matches.map(s => `
        <div class="pedido-suggestion-item" onclick="selectPedidoStore('${s.id}')">
            <strong>${s.name}</strong>
            <span>${s.network}${s.isCD ? ' · Centro de distribuição' : ''}</span>
        </div>
    `).join('');
    box.style.display = 'block';
};

window.selectPedidoStore = function(storeId) {
    const store = findPedidoDestination(storeId);
    if (!store) return;
    const input = document.getElementById('pedidoStoreSearch');
    const hidden = document.getElementById('pedidoStoreId');
    if (input) input.value = `${store.name} (${store.network})`;
    if (hidden) hidden.value = store.id;
    const box = document.getElementById('pedidoStoreSuggestions');
    if (box) { box.style.display = 'none'; box.innerHTML = ''; }
};

window.updatePedidoProductSuggestions = function() {
    const input = document.getElementById('pedidoProductSearch');
    const box = document.getElementById('pedidoProductSuggestions');
    if (!input || !box) return;

    const term = input.value.trim();
    if (!term) { box.style.display = 'none'; box.innerHTML = ''; return; }

    const matches = searchHiperrollProducts(term);
    if (matches.length === 0) {
        box.innerHTML = `<div class="pedido-suggestion-empty">Nenhum produto encontrado.</div>`;
        box.style.display = 'block';
        return;
    }

    box.innerHTML = matches.map(p => `
        <div class="pedido-suggestion-item" onclick="addPedidoItem('${p.codigo}')">
            <strong>${p.descricao}</strong>
            <span>${p.codigo} · ${p.unidade_venda}</span>
        </div>
    `).join('');
    box.style.display = 'block';
};

window.addPedidoItem = function(codigo) {
    const catalog = (typeof HIPERROLL_PRODUCTS_CATALOG !== 'undefined') ? HIPERROLL_PRODUCTS_CATALOG : [];
    const prod = catalog.find(p => p.codigo === codigo);
    if (!prod) return;

    const existing = window._pedidoDraftItems.find(it => it.codigo === codigo);
    if (existing) {
        existing.quantidade = (existing.quantidade || 0) + 1;
    } else {
        window._pedidoDraftItems.push({ codigo: prod.codigo, descricao: prod.descricao, unidade_venda: prod.unidade_venda, quantidade: 1 });
    }

    const searchInput = document.getElementById('pedidoProductSearch');
    if (searchInput) searchInput.value = '';
    const box = document.getElementById('pedidoProductSuggestions');
    if (box) { box.style.display = 'none'; box.innerHTML = ''; }

    renderPedidoItemsList();
};

window.removePedidoItem = function(index) {
    window._pedidoDraftItems.splice(index, 1);
    renderPedidoItemsList();
};

window.updatePedidoItemQty = function(index, value) {
    const qty = Math.max(1, parseInt(value, 10) || 1);
    if (window._pedidoDraftItems[index]) window._pedidoDraftItems[index].quantidade = qty;
};

function renderPedidoItemsList() {
    const area = document.getElementById('pedidoItemsList');
    if (!area) return;
    const items = window._pedidoDraftItems || [];

    if (items.length === 0) {
        area.innerHTML = `<p class="empty-state" style="padding: 1rem 0;">Nenhum item adicionado ainda.</p>`;
        return;
    }

    area.innerHTML = `
        <table class="reports-table" style="margin-top: 10px;">
            <thead>
                <tr><th>Código</th><th>Produto</th><th>Unidade</th><th style="width: 110px;">Qtd.</th><th></th></tr>
            </thead>
            <tbody>
                ${items.map((it, idx) => `
                    <tr>
                        <td>${it.codigo}</td>
                        <td>${it.descricao}</td>
                        <td>${it.unidade_venda}</td>
                        <td><input type="number" min="1" value="${it.quantidade}" style="width: 80px;" onchange="updatePedidoItemQty(${idx}, this.value)"></td>
                        <td><button type="button" class="btn-edit-small" style="color: var(--primary-red);" onclick="removePedidoItem(${idx})" title="Remover"><i class="fa-solid fa-trash"></i></button></td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

// Fecha as listas de sugestões (produto, loja e cliente) ao clicar fora delas.
document.addEventListener('click', function(event) {
    [['pedidoProductSuggestions', 'pedidoProductSearch'], ['pedidoStoreSuggestions', 'pedidoStoreSearch'], ['pedidoClienteSuggestions', 'pedidoClienteCodigo']].forEach(([boxId, inputId]) => {
        const box = document.getElementById(boxId);
        const input = document.getElementById(inputId);
        if (!box || box.style.display === 'none') return;
        if (event.target === input || box.contains(event.target)) return;
        box.style.display = 'none';
    });
});

window.savePedido = async function() {
    const numeroPedido = document.getElementById('pedidoNumero').value.trim();
    const clienteCodigo = document.getElementById('pedidoClienteCodigo').value.trim();
    const clienteNome = document.getElementById('pedidoClienteNome').value.trim();
    const storeId = document.getElementById('pedidoStoreId').value;
    const numeroNF = document.getElementById('pedidoNumeroNF').value.trim();
    const dataPedido = document.getElementById('pedidoDataPedido').value;
    const datasAgendamento = window._pedidoDraftDates.Agendamento.filter(Boolean);
    const datasEntrega = window._pedidoDraftDates.Entrega.filter(Boolean);
    const dataAgendamento = datasAgendamento[0] || '';
    const dataEntrega = datasEntrega[0] || '';
    const observacoes = document.getElementById('pedidoObservacoes').value.trim();
    const itens = window._pedidoDraftItems || [];

    if (!numeroPedido) { alert('Informe o número do pedido.'); return; }
    if (!storeId) { alert('Selecione a loja.'); return; }
    if (itens.length === 0) { alert('Adicione ao menos um item ao pedido.'); return; }

    await syncWithServer(); // parte dos dados mais recentes do servidor

    const editingId = window._editingPedidoId;
    if (editingId) {
        const p = pedidos.find(x => x.id === editingId);
        if (p) {
            Object.assign(p, { numeroPedido, clienteCodigo, clienteNome, storeId, numeroNF, dataPedido, dataAgendamento, dataEntrega, datasAgendamento, datasEntrega, observacoes, itens });
            p.updatedAt = new Date().toISOString();
        }
    } else {
        pedidos.push({
            id: 'pedido-' + Date.now(),
            numeroPedido, clienteCodigo, clienteNome, storeId, numeroNF,
            dataPedido, dataAgendamento, dataEntrega, datasAgendamento, datasEntrega, observacoes, itens,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        });
    }

    persistPedidos();
    const modal = document.getElementById('pedidoModal');
    if (modal) modal.style.display = 'none';
    renderPedidosTable();
};

window.deletePedido = async function(id) {
    if (!confirm('Tem certeza que deseja excluir este pedido?')) return;
    await syncWithServer(); // parte dos dados mais recentes do servidor
    pedidos = pedidos.filter(p => p.id !== id);
    persistPedidos(); // a exclusão segue na sincronização
    renderPedidosTable();
};

// ---------- Exportação CSV ----------

window.exportPedidosCSV = function() {
    const filtered = getFilteredPedidosList();
    if (filtered.length === 0) { alert('Não há pedidos para exportar com os filtros atuais.'); return; }

    let csvContent = 'data:text/csv;charset=utf-8,﻿Nº Pedido;Código Cliente;Nome Cliente;Loja;Rede;Nº NF;Data Pedido;Datas Agendamento;Datas Entrega;Unidade(s);Itens;Observações;Status\n';
    filtered.forEach(p => {
        const store = findPedidoDestination(p.storeId);
        const itensStr = (p.itens || []).map(it => `${it.descricao} (${it.quantidade}x)`).join(' | ');
        const unidadesStr = [...new Set((p.itens || []).map(it => it.unidade_venda).filter(Boolean))].join(', ');
        csvContent += [
            p.numeroPedido || '',
            p.clienteCodigo || '',
            p.clienteNome || '',
            store ? store.name : '',
            store ? store.network : '',
            p.numeroNF || '',
            p.dataPedido ? formatDate(p.dataPedido) : '',
            formatPedidoDates(p, 'Agendamento', ' | '),
            formatPedidoDates(p, 'Entrega', ' | '),
            unidadesStr,
            `"${itensStr.replace(/"/g, '""')}"`,
            `"${(p.observacoes || '').replace(/"/g, '""')}"`,
            p.finalizado ? formatFinalizedStamp(p) : 'Em andamento'
        ].join(';') + '\n';
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Pedidos_Hiperroll_${new Date().toLocaleDateString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

// ---------- Exportação PDF (arquitetura nativa — sem captura de tela) ----------

async function drawPedidosHeaderNative(pdf, { marginH, marginV, contentWidthMm }, data) {
    const y = drawPdfTitleAndBadge(pdf, { marginH, marginV, contentWidthMm, subtitle: 'Relatório de Pedidos', subtitleColor: [227, 30, 36] });
    // Devolve onde o cabeçalho terminou: ele é curto, então a tabela começa na mesma página
    return drawPdfFilterBoxes(pdf, { marginH, y, contentWidthMm }, [
        { label: 'Rede', value: data.redeLabel },
        { label: 'Cliente', value: data.clienteLabel },
        { label: 'Período', value: data.periodoLabel }
    ]);
}

window.exportPedidosPDF = async function() {
    const filtered = getFilteredPedidosList();
    if (filtered.length === 0) { alert('Não há pedidos para exportar com os filtros atuais.'); return; }

    const netBoxes = document.querySelectorAll('.pedido-network-checkbox');
    const checkedNets = Array.from(netBoxes).filter(cb => cb.checked);
    const redeLabel = checkedNets.length === netBoxes.length ? 'Todas as Redes' : (checkedNets.map(cb => cb.value).join(', ') || 'Nenhuma');
    const clienteLabel = document.getElementById('pedidoClienteSearch')?.value || 'Todos';
    const startVal = document.getElementById('pedidoFilterStartDate')?.value;
    const endVal = document.getElementById('pedidoFilterEndDate')?.value;
    const periodoLabel = `${startVal || 'Início'} até ${endVal || 'Fim'}`;

    const opt = {
        margin: [10, 10],
        filename: `Pedidos_Hiperroll_${new Date().toLocaleDateString()}.pdf`,
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };

    // Uma linha por item: os dados do pedido aparecem na primeira e as seguintes trazem só
    // o item e a quantidade (groupHead liga cada continuação à primeira linha do pedido).
    const rows = [];
    filtered.forEach(p => {
        const store = findPedidoDestination(p.storeId);
        const itens = (p.itens && p.itens.length > 0) ? p.itens : [{ descricao: '-', quantidade: '-' }];
        const head = [
            p.numeroPedido || '-',
            p.clienteNome || '-',
            store ? store.name : '-',
            p.numeroNF || '-',
            p.dataPedido ? formatDate(p.dataPedido) : '-',
            formatPedidoDates(p, 'Agendamento', '\n') || '-',
            formatPedidoDates(p, 'Entrega', '\n') || '-',
            itens[0].descricao,
            itens[0].quantidade,
            p.observacoes || '-'
        ];
        rows.push(head);
        itens.slice(1).forEach(item => {
            const row = ['', '', '', '', '', '', '', item.descricao, item.quantidade, ''];
            row.groupHead = head;
            rows.push(row);
        });
    });

    await exportSectionedTablesToPdf({
        headerDraw: (pdf, ctx) => drawPedidosHeaderNative(pdf, ctx, { redeLabel, clienteLabel, periodoLabel }),
        opt,
        sections: [
            {
                title: 'Pedidos',
                emptyLabel: 'Nenhum pedido no filtro',
                columns: [
                    { label: 'Nº Pedido', width: '6.5%' },
                    { label: 'Cliente', width: '11%' },
                    { label: 'Loja', width: '11%' },
                    { label: 'NF', width: '5.5%' },
                    { label: 'Data Pedido', width: '7.5%' },
                    { label: 'Agendamento', width: '8%' },
                    { label: 'Entrega', width: '7%' },
                    { label: 'Item', width: '28%' },
                    { label: 'Qtd.', width: '4.5%' },
                    { label: 'Observação', width: '11%' }
                ],
                groupLineColumns: [7, 8],
                rows
            }
        ]
    });
};

// Desenha uma caixa com borda arredondada, título e linhas de texto (já quebradas
// pra caber em `w`), com altura calculada a partir do conteúdo — nunca corta nada,
// diferente da versão anterior baseada em captura de imagem. Retorna o Y final.
// Linhas já quebradas e altura de uma caixa de legenda de largura `w` (sem desenhar nada).
function measurePdfLegendBox(pdf, w, title, lines) {
    pdf.setFontSize(8.5);
    pdf.setFont(undefined, 'bold');
    const titleLines = pdf.splitTextToSize(title || '', w - 10);
    pdf.setFont(undefined, 'normal');
    const wrapped = lines.map(l => pdf.splitTextToSize(l, w - 10));
    const totalLines = wrapped.reduce((sum, w2) => sum + w2.length, 0);
    const boxH = 8 + (titleLines.length - 1) * 4 + totalLines * 4 + Math.max(0, lines.length - 1) * 1.5 + 5;
    return { titleLines, wrapped, boxH };
}

function drawPdfLegendBox(pdf, x, topY, w, title, lines) {
    const { titleLines, wrapped, boxH } = measurePdfLegendBox(pdf, w, title, lines);

    pdf.setFillColor(249, 249, 249);
    pdf.setDrawColor(238, 238, 238);
    pdf.roundedRect(x, topY, w, boxH, 2, 2, 'FD');

    let ly = topY + 6;
    pdf.setFont(undefined, 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(0, 71, 171);
    pdf.text(titleLines, x + 5, ly);
    ly += 4 * titleLines.length;
    pdf.setDrawColor(224, 224, 224);
    pdf.line(x + 5, ly - 2.5, x + w - 5, ly - 2.5);
    ly += 1.5;

    pdf.setFont(undefined, 'normal');
    pdf.setTextColor(85, 85, 85);
    wrapped.forEach(wLines => {
        pdf.text(wLines, x + 5, ly);
        ly += wLines.length * 4 + 1.5;
    });

    return topY + boxH;
}

// Título "Hiperroll Embalagens" + subtítulo + data + responsável (esquerda) e selo
// HIPERROLL (direita) + linha divisória — comum a todos os cabeçalhos de PDF do
// sistema. Retorna o Y logo abaixo da linha, pronto para o próximo bloco.
function drawPdfTitleAndBadge(pdf, { marginH, marginV, contentWidthMm, subtitle, subtitleColor }) {
    const y = marginV + 8;
    const badgeW = 58, badgeH = 15;

    pdf.setFont(undefined, 'bold');
    pdf.setFontSize(17);
    pdf.setTextColor(0, 71, 171);
    pdf.text('Hiperroll Embalagens', marginH, y);

    pdf.setFontSize(12);
    const [sr, sg, sb] = subtitleColor || [227, 30, 36];
    pdf.setTextColor(sr, sg, sb);
    pdf.text(subtitle, marginH, y + 6.5);

    pdf.setFont(undefined, 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(102, 102, 102);
    pdf.text('Gerado em: ' + new Date().toLocaleString(), marginH, y + 11.5);

    pdf.setFont(undefined, 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(51, 51, 51);
    pdf.text('Responsável: ' + getReportResponsibleLabel(), marginH, y + 16.5);

    const badgeX = marginH + contentWidthMm - badgeW;
    const badgeY = y - 6;
    pdf.setFillColor(0, 71, 171);
    pdf.roundedRect(badgeX, badgeY, badgeW, badgeH, 3, 3, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont(undefined, 'bold');
    pdf.setFontSize(13);
    pdf.text('HIPERROLL', badgeX + badgeW / 2, badgeY + badgeH / 2 + 1.5, { align: 'center' });
    pdf.setTextColor(0, 71, 171);
    pdf.setFontSize(7.5);
    pdf.text('INTELIGÊNCIA EM TRADE', badgeX + badgeW / 2, badgeY + badgeH + 5, { align: 'center' });

    const ruleY = y + 20;
    pdf.setDrawColor(0, 71, 171);
    pdf.setLineWidth(0.6);
    pdf.line(marginH, ruleY, marginH + contentWidthMm, ruleY);
    pdf.setLineWidth(0.2);

    return ruleY + 8;
}

// Caixas de filtro em linha (rótulo + valor) — reflete os filtros que o usuário
// aplicou na tela antes de exportar. Retorna o Y logo abaixo das caixas.
function drawPdfFilterBoxes(pdf, { marginH, y, contentWidthMm }, filters) {
    const boxGap = 5;
    const boxW = (contentWidthMm - boxGap * (filters.length - 1)) / filters.length;
    const boxH = 15;
    filters.forEach((f, i) => {
        const bx = marginH + i * (boxW + boxGap);
        pdf.setDrawColor(225, 233, 255);
        pdf.setFillColor(255, 255, 255);
        pdf.roundedRect(bx, y, boxW, boxH, 2, 2, 'FD');
        pdf.setFont(undefined, 'bold');
        pdf.setFontSize(9);
        pdf.setTextColor(13, 59, 127);
        pdf.text(f.label, bx + 4, y + 6);
        pdf.setFont(undefined, 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(51, 51, 51);
        const valueLines = pdf.splitTextToSize(f.value, boxW - 8).slice(0, 2);
        pdf.text(valueLines, bx + 4, y + 11);
    });
    return y + boxH + 10;
}

// Gráfico de rosca + gráfico de barras lado a lado, cada um com sua legenda (ambos
// opcionais). Retorna o Y logo abaixo do mais alto dos dois.
// Por padrão a legenda fica embaixo de cada gráfico. Se `maxBottomY` for informado e esse
// arranjo passar dele (ou seja, o que vem depois não caberia na página), usa o arranjo
// compacto: gráficos um pouco menores com a legenda ao lado, que ocupa bem menos altura.
function drawPdfChartsRow(pdf, { marginH, y, contentWidthMm, maxBottomY }, { donutChartUrl, donutLegendTitle, donutLegendLines, barChartUrl, barLegendTitle, barLegendLines }) {
    const ROW_GAP_AFTER = 8;
    const donutAspect = 350 / 250;
    const barAspect = 500 / 250;
    const hasDonutLegend = donutLegendLines && donutLegendLines.length > 0;
    const hasBarLegend = barLegendLines && barLegendLines.length > 0;
    const addImage = (url, x, w, h) => { if (url) { try { pdf.addImage(url, 'PNG', x, y, w, h); } catch (e) {} } };

    // Arranjo padrão: legenda embaixo de cada gráfico
    const colGap = 10;
    const colW = (contentWidthMm - colGap) / 2;
    const donutW = Math.min(colW * 0.7, 68);
    const donutH = donutW / donutAspect;
    const barW = Math.min(colW * 0.85, 95);
    const barH = barW / barAspect;
    const legendW1 = colW * 0.9;
    const legendW2 = colW * 0.95;
    const stackedBottom = Math.max(
        y + donutH + 4 + (hasDonutLegend ? measurePdfLegendBox(pdf, legendW1, donutLegendTitle, donutLegendLines).boxH : 0),
        y + barH + 4 + (hasBarLegend ? measurePdfLegendBox(pdf, legendW2, barLegendTitle, barLegendLines).boxH : 0)
    );

    if (typeof maxBottomY !== 'number' || stackedBottom + ROW_GAP_AFTER <= maxBottomY) {
        addImage(donutChartUrl, marginH + (colW - donutW) / 2, donutW, donutH);
        if (hasDonutLegend) drawPdfLegendBox(pdf, marginH + (colW - legendW1) / 2, y + donutH + 4, legendW1, donutLegendTitle, donutLegendLines);

        const barColX = marginH + colW + colGap;
        addImage(barChartUrl, barColX + (colW - barW) / 2, barW, barH);
        if (hasBarLegend) drawPdfLegendBox(pdf, barColX + (colW - legendW2) / 2, y + barH + 4, legendW2, barLegendTitle, barLegendLines);

        return stackedBottom + ROW_GAP_AFTER;
    }

    // Arranjo compacto: [rosca | legenda]   [barras | legenda]. O grupo das barras é mais
    // largo porque as linhas da legenda dele são mais longas.
    const groupGap = 10;
    const innerGap = 4;
    const rightGroupW = contentWidthMm * 0.6;
    const leftGroupW = contentWidthMm - groupGap - rightGroupW;
    const rightGroupX = marginH + leftGroupW + groupGap;

    const cDonutW = Math.min(leftGroupW * 0.455, 46);
    const cDonutH = cDonutW / donutAspect;
    const cBarW = Math.min(rightGroupW * 0.47, 78);
    const cBarH = cBarW / barAspect;
    let bottom = y + Math.max(cDonutH, cBarH);

    if (hasDonutLegend) {
        addImage(donutChartUrl, marginH, cDonutW, cDonutH);
        bottom = Math.max(bottom, drawPdfLegendBox(pdf, marginH + cDonutW + innerGap, y + 2, leftGroupW - cDonutW - innerGap, donutLegendTitle, donutLegendLines));
    } else {
        addImage(donutChartUrl, marginH + (leftGroupW - cDonutW) / 2, cDonutW, cDonutH);
    }

    if (hasBarLegend) {
        addImage(barChartUrl, rightGroupX, cBarW, cBarH);
        bottom = Math.max(bottom, drawPdfLegendBox(pdf, rightGroupX + cBarW + innerGap, y + 2, rightGroupW - cBarW - innerGap, barLegendTitle, barLegendLines));
    } else {
        addImage(barChartUrl, rightGroupX + (rightGroupW - cBarW) / 2, cBarW, cBarH);
    }

    return bottom + ROW_GAP_AFTER;
}

// Quadro "Principais Insights" (largura total): linhas já quebradas e altura, sem desenhar.
function measurePdfInsightsBox(pdf, contentWidthMm, insights) {
    const innerW2 = contentWidthMm - 16;
    pdf.setFontSize(9.5);
    const sentenceLines = insights.sentences.map(s => pdf.splitTextToSize(s, innerW2));
    const detailLines = insights.details.map(d => pdf.splitTextToSize('• ' + d, innerW2 - 4));
    const sentencesTotalLines = sentenceLines.reduce((s, l) => s + l.length, 0);
    const detailsTotalLines = detailLines.reduce((s, l) => s + l.length, 0);
    const insightsH = 10 + sentencesTotalLines * 5 + (insights.details.length > 0 ? (4 + detailsTotalLines * 5) : 0) + 8;
    return { sentenceLines, detailLines, insightsH };
}

function drawPdfInsightsBox(pdf, { marginH, marginV, contentWidthMm, contentBottomMm, y }, insights) {
    const { sentenceLines, detailLines, insightsH } = measurePdfInsightsBox(pdf, contentWidthMm, insights);

    if (y + insightsH > contentBottomMm) {
        pdf.addPage();
        y = marginV + 8;
    }

    pdf.setFillColor(244, 248, 255);
    pdf.setDrawColor(216, 231, 255);
    pdf.roundedRect(marginH, y, contentWidthMm, insightsH, 3, 3, 'FD');

    let iy = y + 9;
    pdf.setFont(undefined, 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(13, 59, 127);
    pdf.text('Principais Insights', marginH + 8, iy);
    iy += 7;

    pdf.setFont(undefined, 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(36, 48, 94);
    sentenceLines.forEach(lines => {
        pdf.text(lines, marginH + 8, iy);
        iy += lines.length * 5;
    });

    if (insights.details.length > 0) {
        iy += 2;
        pdf.setTextColor(45, 63, 105);
        detailLines.forEach(lines => {
            pdf.text(lines, marginH + 12, iy);
            iy += lines.length * 5;
        });
    }

    return y + insightsH;
}

// Monta os dois gráficos (rosca "Status das Visitas" + barras "Top 5 Produtos em
// Ruptura") e o quadro de insights a partir de uma lista de visitas — reaproveitado
// tanto pelo Relatório de Visitas quanto pelo PDF de Rupturas, cada um com seu
// próprio recorte de dados (mas o mesmo tipo de gráfico/insight).
async function buildVisitsChartsAndInsights(filteredVisits) {
    filteredVisits = ruptureVisits(filteredVisits);
    const productRuptureData = {};
    filteredVisits.forEach(v => {
        const store = stores.find(s => s.id === v.storeId);
        const net = store && store.network ? store.network : 'Outros';
        (v.ruptures || []).forEach(pId => {
            if (!productRuptureData[pId]) productRuptureData[pId] = { count: 0, networks: {} };
            productRuptureData[pId].count += 1;
            productRuptureData[pId].networks[net] = (productRuptureData[pId].networks[net] || 0) + 1;
        });
    });

    const topProductsList = Object.entries(productRuptureData)
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 5)
        .map(([pId, data]) => {
            const p = products.find(prod => String(prod.id) === String(pId));
            return { name: p ? p.name : `Produto ${pId}`, count: data.count, networks: data.networks };
        });

    const formatProductNetStr = (netObj) => Object.entries(netObj)
        .sort((a, b) => b[1] - a[1])
        .map(([n, c]) => `${n} (${c}x)`)
        .join(', ');

    const barChartConfig = {
        type: 'bar',
        data: {
            labels: topProductsList.map(p => p.name.length > 15 ? p.name.substring(0, 15) + '...' : p.name),
            datasets: [{ label: 'Faltas Registradas', data: topProductsList.map(p => p.count), backgroundColor: '#0047AB', borderRadius: 4 }]
        },
        options: {
            plugins: { title: { display: true, text: 'Top 5 Produtos em Ruptura', font: { size: 14 } } },
            scales: { y: { beginAtZero: true, ticks: { stepSize: 1 }, title: { display: true, text: 'Lojas Afetadas (Qtd)', font: { size: 11, weight: 'bold' } } } }
        }
    };

    const visitsWithRupture = filteredVisits.filter(v => v.ruptures && v.ruptures.length > 0).length;
    const visitsWithout = filteredVisits.length - visitsWithRupture;

    const okNetworks = {}, rupNetworks = {};
    filteredVisits.forEach(v => {
        const store = stores.find(s => s.id === v.storeId);
        const net = store && store.network ? store.network : 'Outros';
        if (v.ruptures && v.ruptures.length > 0) rupNetworks[net] = (rupNetworks[net] || 0) + 1;
        else okNetworks[net] = (okNetworks[net] || 0) + 1;
    });
    const formatNetStr = (netObj, totalCat) => Object.entries(netObj)
        .sort((a, b) => b[1] - a[1])
        .map(([n, c]) => `${n} (${Math.round((c / totalCat) * 100)}%)`)
        .join(', ');
    const strOk = visitsWithout > 0 ? formatNetStr(okNetworks, visitsWithout) : 'N/A';
    const strRup = visitsWithRupture > 0 ? formatNetStr(rupNetworks, visitsWithRupture) : 'N/A';

    const donutChartConfig = {
        type: 'doughnut',
        data: { labels: ['Com Ruptura', 'Sem Ruptura'], datasets: [{ data: [visitsWithRupture, visitsWithout], backgroundColor: ['#E31E24', '#27ae60'] }] },
        plugins: [{
            id: 'textInside',
            afterDraw: function(chart) {
                const ctx = chart.ctx;
                chart.data.datasets.forEach((dataset, i) => {
                    chart.getDatasetMeta(i).data.forEach((element, index) => {
                        const data = dataset.data[index];
                        if (data > 0) {
                            const total = dataset.data.reduce((a, b) => a + b, 0);
                            const percent = Math.round((data / total) * 100) + '%';
                            ctx.fillStyle = 'white';
                            ctx.font = 'bold 16px sans-serif';
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            const position = element.tooltipPosition();
                            ctx.fillText(percent, position.x, position.y);
                        }
                    });
                });
            }
        }],
        options: { plugins: { title: { display: true, text: 'Status das Visitas', font: { size: 14 } }, legend: { position: 'bottom' } } }
    };

    const barChartUrl = await generateChartImage(barChartConfig, 500, 250);
    const donutChartUrl = await generateChartImage(donutChartConfig, 350, 250);
    const insights = computeReportInsights(filteredVisits);

    return { donutChartUrl, barChartUrl, strOk, strRup, topProductsList, formatProductNetStr, insights };
}

// Desenha o cabeçalho completo do "Relatório de Visitas" (título, badge, filtros,
// os dois gráficos + legendas e o quadro de Principais Insights) direto no jsPDF,
// sem rasterizar nenhum HTML — elimina de vez a classe de bug em que a captura de
// imagem saía em branco/cortada em produção (base grande de dados por trás).
async function drawVisitsReportHeaderNative(pdf, { marginH, marginV, contentWidthMm }, data) {
    const { startDate, endDate, isAllSelected, selectedNetworks, isAllProductsSelected, selectedProductIds, reportFilterOnlyRuptures, insights } = data;
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const contentBottomMm = pageHeightMm - marginV;

    let y = drawPdfTitleAndBadge(pdf, { marginH, marginV, contentWidthMm, subtitle: 'Relatório de Visitas Trade Marketing', subtitleColor: [227, 30, 36] });

    y = drawPdfFilterBoxes(pdf, { marginH, y, contentWidthMm }, [
        { label: 'Período', value: `${startDate || 'Início'} até ${endDate || 'Fim'}` },
        { label: 'Rede', value: isAllSelected ? 'Todas as Redes' : selectedNetworks.join(', ') },
        { label: 'Produto (ruptura pendente)', value: getReportProductFilterText(isAllProductsSelected, selectedProductIds) },
        { label: 'Rupturas', value: reportFilterOnlyRuptures ? 'Somente visitas com ruptura' : 'Todas as visitas' }
    ]);

    // Se os gráficos com a legenda embaixo não deixarem espaço para o quadro de insights
    // nesta página, drawPdfChartsRow usa o arranjo compacto (legenda ao lado).
    const maxBottomY = contentBottomMm - measurePdfInsightsBox(pdf, contentWidthMm, insights).insightsH;
    y = drawPdfChartsRow(pdf, { marginH, y, contentWidthMm, maxBottomY }, {
        donutChartUrl: data.donutChartUrl,
        donutLegendTitle: 'Composição por Rede (Sem/Com Ruptura)',
        donutLegendLines: [`Sem Ruptura: ${data.strOk}`, `Com Ruptura: ${data.strRup}`],
        barChartUrl: data.barChartUrl,
        barLegendTitle: 'Detalhamento das Faltas (Por Rede)',
        barLegendLines: data.topProductsList.map(p => `${p.name}: ${data.formatProductNetStr(p.networks)}`)
    });

    // Devolve onde o cabeçalho terminou: a tabela continua logo abaixo do quadro de insights,
    // em vez de começar numa página nova (ver exportSectionedTablesToPdf).
    return drawPdfInsightsBox(pdf, { marginH, marginV, contentWidthMm, contentBottomMm, y }, insights) + 8;
}

window.exportVisitsPDF = async function() {
    const element = document.querySelector('.reports-container');
    const filteredVisits = getFilteredReportVisits().sort((a, b) => new Date(b.date) - new Date(a.date));
    const { selectedNetworks, isAllSelected, selectedProductIds, isAllProductsSelected, startDate, endDate } = getReportFilterSettings();

    if (filteredVisits.length === 0) {
        alert('Não há dados para exportar. Ajuste os filtros ou registre visitas antes.');
        return;
    }

    const filenameNetwork = !isAllSelected ? selectedNetworks.join('_').substring(0, 40).replace(/\s+/g, '_') : 'Geral';
    const opt = {
        margin:       [10, 10],
        filename:     `Relatorio_Trade_Hiperroll_${filenameNetwork}_${new Date().toLocaleDateString()}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2 },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };

    const chartsData = await buildVisitsChartsAndInsights(filteredVisits);
    const headerData = { startDate, endDate, isAllSelected, selectedNetworks, isAllProductsSelected, selectedProductIds, reportFilterOnlyRuptures, ...chartsData };

    await exportSectionedTablesToPdf({
        headerDraw: (pdf, ctx) => drawVisitsReportHeaderNative(pdf, ctx, headerData),
        opt,
        sections: [
            {
                title: 'Visitas Incluídas no Relatório',
                emptyLabel: 'Nenhuma visita no filtro',
                columns: [
                    { label: 'Data', width: '13%' },
                    { label: 'Loja', width: '22%' },
                    { label: 'Rede', width: '13%' },
                    { label: 'Rupturas', width: '10%' },
                    { label: 'Pontos Extras', width: '20%' },
                    { label: 'Observações', width: '22%' }
                ],
                rows: buildReportTableRows(filteredVisits)
            }
        ]
    });
};

// Dados (texto puro) do resumo executivo de lojas pendentes/em atraso — mesmo
// formato de computeReportInsights, pra reaproveitar drawPdfInsightsBox.
function computePendingStoresInsights(pendingStores) {
    const overdueCounts = pendingStores.filter(s => s.currentStatus === 'overdue').length;
    const pendingCounts = pendingStores.filter(s => s.currentStatus === 'pending' || s.status === 'pending').length;
    const networkMap = {};
    const neverVisited = pendingStores.filter(s => !s.lastVisit).length;

    pendingStores.forEach(s => {
        const net = s.network || 'Não informada';
        networkMap[net] = (networkMap[net] || 0) + 1;
    });

    const topNetwork = Object.entries(networkMap).sort((a, b) => b[1] - a[1])[0] || ['Nenhuma', 0];
    const overduePct = Math.round((overdueCounts / pendingStores.length) * 100);

    return {
        sentences: [
            `Lojas no relatório: ${pendingStores.length}.`,
            `Em atraso: ${overdueCounts} (${overduePct}%).`,
            `Pendentes de visita: ${pendingCounts}.`,
            `Nunca visitadas: ${neverVisited}.`,
            `Rede mais afetada: ${topNetwork[0]} (${topNetwork[1]} lojas).`
        ],
        details: ['Prioridade: agendar visitas para as lojas em atraso o quanto antes.']
    };
}

// Monta o gráfico de rosca (Atrasado/Pendente) e de barras (top redes) para o
// relatório de lojas pendentes, no mesmo espírito de buildVisitsChartsAndInsights.
async function buildPendingStoresCharts(pendingStores) {
    const overdueCounts = pendingStores.filter(s => s.currentStatus === 'overdue').length;
    const pendingCounts = pendingStores.length - overdueCounts;

    const donutChartConfig = {
        type: 'doughnut',
        data: { labels: ['Atrasado', 'Pendente'], datasets: [{ data: [overdueCounts, pendingCounts], backgroundColor: ['#E31E24', '#FFC107'] }] },
        plugins: [{
            id: 'textInside',
            afterDraw: function(chart) {
                const ctx = chart.ctx;
                chart.data.datasets.forEach((dataset, i) => {
                    chart.getDatasetMeta(i).data.forEach((element, index) => {
                        const data = dataset.data[index];
                        if (data > 0) {
                            const total = dataset.data.reduce((a, b) => a + b, 0);
                            const percent = Math.round((data / total) * 100) + '%';
                            ctx.fillStyle = 'white';
                            ctx.font = 'bold 16px sans-serif';
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            const position = element.tooltipPosition();
                            ctx.fillText(percent, position.x, position.y);
                        }
                    });
                });
            }
        }],
        options: { plugins: { title: { display: true, text: 'Status das Lojas', font: { size: 14 } }, legend: { position: 'bottom' } } }
    };

    const networkCounts = {};
    pendingStores.forEach(s => { const n = s.network || 'Não informada'; networkCounts[n] = (networkCounts[n] || 0) + 1; });
    const topNets = Object.entries(networkCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

    const barChartConfig = {
        type: 'bar',
        data: { labels: topNets.map(([n]) => n), datasets: [{ label: 'Lojas Pendentes', data: topNets.map(([, c]) => c), backgroundColor: '#0047AB', borderRadius: 4 }] },
        options: {
            plugins: { title: { display: true, text: 'Top Redes com Mais Lojas Pendentes', font: { size: 14 } } },
            scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
        }
    };

    const donutChartUrl = await generateChartImage(donutChartConfig, 350, 250);
    const barChartUrl = await generateChartImage(barChartConfig, 500, 250);

    const total = pendingStores.length;
    const statusSummary = `Atrasado: ${overdueCounts} (${Math.round((overdueCounts / total) * 100)}%) — Pendente: ${pendingCounts} (${Math.round((pendingCounts / total) * 100)}%)`;

    return { donutChartUrl, barChartUrl, statusSummary, topNets };
}

// Cabeçalho do PDF de Lojas Pendentes/Em Atraso — título/selo + gráficos + insights,
// desenhado nativamente (sem rasterizar tabela nenhuma, ao contrário da versão
// anterior que capturava a lista inteira como uma única imagem e saía em branco).
async function drawPendingStoresHeaderNative(pdf, { marginH, marginV, contentWidthMm }, data) {
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const contentBottomMm = pageHeightMm - marginV;

    let y = drawPdfTitleAndBadge(pdf, { marginH, marginV, contentWidthMm, subtitle: 'Relatório de Lojas Pendentes / Em Atraso', subtitleColor: [227, 30, 36] });

    const maxBottomY = contentBottomMm - measurePdfInsightsBox(pdf, contentWidthMm, data.insights).insightsH;
    y = drawPdfChartsRow(pdf, { marginH, y, contentWidthMm, maxBottomY }, {
        donutChartUrl: data.donutChartUrl,
        donutLegendTitle: 'Resumo por Status',
        donutLegendLines: [data.statusSummary],
        barChartUrl: data.barChartUrl,
        barLegendTitle: 'Top Redes (Lojas Pendentes)',
        barLegendLines: data.topNets.map(([n, c]) => `${n}: ${c} loja(s)`)
    });

    return drawPdfInsightsBox(pdf, { marginH, marginV, contentWidthMm, contentBottomMm, y }, data.insights) + 8;
}

window.exportDashboardPDF = async function() {
    const fStores = typeof getGlobalFilteredStores === 'function' ? getGlobalFilteredStores() : stores;
    const pendingStores = fStores.filter(s => s.currentStatus === 'overdue' || s.currentStatus === 'pending' || s.status === 'pending');

    if (pendingStores.length === 0) {
        alert('Não há lojas pendentes ou em atraso para exportar.');
        return;
    }

    const opt = {
        margin: [10, 10],
        filename: `Relatorio_Lojas_Pendentes_${new Date().toLocaleDateString()}.pdf`,
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };

    const chartsData = await buildPendingStoresCharts(pendingStores);
    const insights = computePendingStoresInsights(pendingStores);
    const headerData = { ...chartsData, insights };

    const rows = pendingStores.map(s => {
        const statusStr = s.currentStatus === 'overdue' ? 'Atrasado' : 'Pendente';
        const lastVisitStr = s.lastVisit ? formatDate(s.lastVisit) : 'Nunca visitada';
        return [s.name, s.network, statusStr, lastVisitStr];
    });

    await exportSectionedTablesToPdf({
        headerDraw: (pdf, ctx) => drawPendingStoresHeaderNative(pdf, ctx, headerData),
        opt,
        sections: [
            {
                title: 'Lojas Pendentes / Em Atraso',
                emptyLabel: 'Nenhuma loja pendente',
                columns: [
                    { label: 'Loja', width: '35%' },
                    { label: 'Rede', width: '20%' },
                    { label: 'Status', width: '20%' },
                    { label: 'Última Visita', width: '25%' }
                ],
                rows
            }
        ]
    });
};

window.toggleRuptureFilter = function() {
    reportFilterOnlyRuptures = !reportFilterOnlyRuptures;
    const btn = document.getElementById('reportRuptureFilterBtn');
    if (btn) {
        if (reportFilterOnlyRuptures) {
            btn.style.background = 'var(--primary-red, #E31E24)';
            btn.style.color = 'white';
            btn.style.borderColor = 'var(--primary-red, #E31E24)';
        } else {
            btn.style.background = 'white';
            btn.style.color = 'var(--text-dark)';
            btn.style.borderColor = '#eee';
        }
    }
    renderReportsTable();
};

window.toggleReportObservationFilter = function() {
    reportFilterOnlyObservation = !reportFilterOnlyObservation;
    const btn = document.getElementById('reportObservationFilterBtn');
    if (btn) {
        if (reportFilterOnlyObservation) {
            btn.style.background = 'var(--primary-red, #E31E24)';
            btn.style.color = 'white';
            btn.style.borderColor = 'var(--primary-red, #E31E24)';
        } else {
            btn.style.background = 'white';
            btn.style.color = 'var(--text-dark)';
            btn.style.borderColor = '#eee';
        }
    }
    renderReportsTable();
};

window.toggleReportExtraVisitsFilter = function() {
    reportFilterOnlyExtraVisits = !reportFilterOnlyExtraVisits;
    const btn = document.getElementById('reportExtraVisitsFilterBtn');
    if (btn) {
        if (reportFilterOnlyExtraVisits) {
            btn.style.background = 'var(--primary-red, #E31E24)';
            btn.style.color = 'white';
            btn.style.borderColor = 'var(--primary-red, #E31E24)';
        } else {
            btn.style.background = 'white';
            btn.style.color = 'var(--text-dark)';
            btn.style.borderColor = '#eee';
        }
    }
    renderReportsTable();
};

window.toggleReportExtraPointsFilter = function() {
    reportFilterOnlyExtraPoints = !reportFilterOnlyExtraPoints;
    const btn = document.getElementById('reportExtraPointsFilterBtn');
    if (btn) {
        if (reportFilterOnlyExtraPoints) {
            btn.style.background = 'var(--primary-red, #E31E24)';
            btn.style.color = 'white';
            btn.style.borderColor = 'var(--primary-red, #E31E24)';
        } else {
            btn.style.background = 'white';
            btn.style.color = 'var(--text-dark)';
            btn.style.borderColor = '#eee';
        }
    }
    renderReportsTable();
};

function updateNotifications() {
    const badge = document.getElementById('notificationBadge');
    const list = document.getElementById('notificationList');
    if (!badge || !list) return;

    const notifications = [];
    // Consultas por chave em vez de percorrer as listas para cada ruptura de cada visita
    // (com milhares de visitas, isso deixava cada gravação lenta no celular)
    const dismissed = new Set(dismissedNotifications);
    const storeById = new Map(stores.map(s => [s.id, s]));
    const productById = new Map(products.map(p => [p.id, p]));
    const validated = new Set(validatedRuptures.map(r => `${r.productId}:${r.storeId}`));

    // 1. Alertas de Atraso Crítico (+14 dias)
    stores.forEach(s => {
        if (s.lastVisit) {
            const last = new Date(s.lastVisit + 'T12:00:00');
            const diff = Math.floor((new Date() - last) / (1000 * 60 * 60 * 24));
            if (diff >= 14) {
                const notifId = `overdue-${s.id}-${s.lastVisit}`;
                if (!dismissed.has(notifId)) {
                    notifications.push({
                        id: notifId,
                        type: 'danger',
                        icon: 'fa-calendar-xmark',
                        title: 'Atraso Crítico',
                        text: `${s.name} sem visita há ${diff} dias.`
                    });
                }
            }
        }
    });

    // 2. Rupturas não validadas (Alertas Recentes)
    visits.forEach(v => {
        if (v.ruptures && v.ruptures.length > 0) {
            v.ruptures.forEach(pId => {
                const store = storeById.get(v.storeId);
                const prod = productById.get(pId);
                const notifId = `rupture-${v.id}-${pId}`;
                
                // Só mostra se não foi validada e não foi "limpa/dismissed"
                const isValidated = validated.has(`${pId}:${v.storeId}`);
                if (!isValidated && !dismissed.has(notifId)) {
                    notifications.push({
                        id: notifId,
                        type: 'warning',
                        icon: 'fa-triangle-exclamation',
                        title: 'Ruptura Detectada',
                        text: `${prod ? prod.name : 'Item'} em falta no ${store ? store.name : 'PDV'}.`
                    });
                }
            });
        }
    });

    // Atualizar Badge
    if (notifications.length > 0) {
        badge.textContent = notifications.length;
        badge.style.display = 'flex';
    } else {
        badge.style.display = 'none';
    }

    // Renderizar Lista
    if (notifications.length === 0) {
        list.innerHTML = '<div class="notif-empty">Nenhuma notificação nova</div>';
    } else {
        list.innerHTML = notifications.map(n => `
            <div class="notification-item">
                <i class="fa-solid ${n.icon} ${n.type === 'danger' ? 'noti-red' : 'noti-orange'}"></i>
                <div class="noti-content">
                    <strong>${n.title}</strong>
                    <p>${n.text}</p>
                </div>
            </div>
        `).join('');
    }
}

window.clearNotifications = async function() {
    await syncWithServer(); // parte dos dados mais recentes do servidor
    const badge = document.getElementById('notificationBadge');
    const list = document.getElementById('notificationList');
    
    const currentNotifs = [];
    stores.forEach(s => {
        if (s.lastVisit) {
            const last = new Date(s.lastVisit + 'T12:00:00');
            const diff = Math.floor((new Date() - last) / (1000 * 60 * 60 * 24));
            if (diff >= 14) currentNotifs.push(`overdue-${s.id}-${s.lastVisit}`);
        }
    });
    visits.forEach(v => {
        if (v.ruptures) {
            v.ruptures.forEach(pId => currentNotifs.push(`rupture-${v.id}-${pId}`));
        }
    });

    dismissedNotifications = [...new Set([...dismissedNotifications, ...currentNotifs])];
    saveAppStateLocally(); // fire and forget
    if (typeof Storage !== 'undefined' && Storage.isServer) syncAppStateServer();

    updateNotifications();
};

// Update badge on init
setTimeout(updateNotifications, 1000);

function renderStatusBadge(store) {
    if (store.currentStatus === 'overdue') return '<span style="color: #e74c3c; font-size: 0.8rem;"><i class="fa-solid fa-triangle-exclamation"></i> Em Atraso</span>';
    if (store.currentStatus === 'visited' || store.status === 'visited') return '<span style="color: #27ae60; font-size: 0.8rem;"><i class="fa-solid fa-circle-check"></i> OK</span>';
    return '<span style="color: #f39c12; font-size: 0.8rem;"><i class="fa-solid fa-clock"></i> Pendente</span>';
}

function populateSelects() {
    storeSelect.innerHTML = '<option value="">Selecione uma loja...</option>';
    stores.forEach(store => {
        const option = document.createElement('option');
        option.value = store.id;
        option.textContent = store.name;
        storeSelect.appendChild(option);
    });
}

function renderChecklist(searchTerm = '', storeProductIds = null) {
    productListChecklist.innerHTML = '';
    const lastRupturesContainer = document.getElementById('lastVisitRuptures');
    if (lastRupturesContainer) lastRupturesContainer.innerHTML = '';
    
    let filteredProducts = products;
    
    // Filtro por termo de busca
    if (searchTerm) {
        filteredProducts = filteredProducts.filter(p => 
            (p.name || '').toLowerCase().includes(searchTerm.toLowerCase())
        );
    }
    
    // Filtro por Loja (Opï¿½ï¿½o 2: Apenas itens daquela loja específica)
    if (storeProductIds) {
        filteredProducts = filteredProducts.filter(p => 
            storeProductIds.includes(p.id)
        );
    }

    if (filteredProducts.length === 0) {
        productListChecklist.innerHTML = `<p style="padding: 10px; color: var(--text-muted);">
            ${storeProductIds ? 'Nenhum item cadastrado para esta loja específica.' : 'Selecione uma loja para ver os produtos.'}
        </p>`;
        return;
    }
    
    // Se houver loja selecionada, exibe dados da ÚLTIMA visita (com ou sem rupturas)
    const selectedStoreId = storeSelect ? storeSelect.value : null;
    if (selectedStoreId && lastRupturesContainer) {
        const lastVisit = ruptureVisits().filter(v => v.storeId === selectedStoreId).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
        if (lastVisit) {
            const formattedDate = lastVisit.date ? formatDate(lastVisit.date) : '';
            if (Array.isArray(lastVisit.ruptures) && lastVisit.ruptures.length > 0) {
                const names = lastVisit.ruptures.map(pid => {
                    const p = products.find(x => x.id === pid);
                    return p ? p.name : pid;
                });
                lastRupturesContainer.innerHTML = `<strong>Rupturas na última visita (${formattedDate}):</strong> <div style="margin-top:6px;">${names.map(n => `<span class="badge-rupture" style="margin-right:6px;">${n}</span>`).join('')}</div>`;
            } else {
                lastRupturesContainer.innerHTML = `<strong>Última visita (${formattedDate}):</strong> <div style="margin-top:6px; color: #27ae60; font-size: 0.9rem;"><i class="fa-solid fa-circle-check"></i> Nenhuma ruptura registrada</div>`;
            }
        }
    }

    filteredProducts.forEach(product => {
        const item = document.createElement('div');
        item.className = 'checklist-item';
        item.innerHTML = `
            <input type="checkbox" id="prod-${product.id}" value="${product.id}" class="rupture-check">
            <label for="prod-${product.id}">${product.name}</label>
        `;
        productListChecklist.appendChild(item);
    });
}

async function handleVisitSubmit(e) {
    e.preventDefault();

    // Trava de segurança contra cliques duplos
    const submitBtn = e.target.querySelector('button[type="submit"]');
    if (submitBtn.disabled) return;

    const originalBtnText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Salvando...';

    const storeId = storeSelect.value;
    const notes     = document.getElementById('visitNotes').value;
    const checkedProducts = Array.from(document.querySelectorAll('.rupture-check:checked'))
                                 .map(cb => cb.value);
    const checkedExtraPoints = Array.from(document.querySelectorAll('.extra-point-check:checked'))
                                    .map(cb => cb.value);
    const visitDate = document.getElementById('visitDate').value;
    const isExtra = !!document.getElementById('visitIsExtra')?.checked;

    // Antes de mexer em rupturas e status, traz o que os outros usuários gravaram
    await syncWithServer();

    // ============================================================
    // MODO EDIï¿½AO: sobrepõe a visita existente, sem criar duplicata
    // ============================================================
    if (editingVisitId !== null) {
        const idx = visits.findIndex(v => v.id === editingVisitId);
        if (idx !== -1) {
            const oldVisit = visits[idx];
            const oldStoreId = oldVisit.storeId;

            // Atualiza os campos editáveis (mantém id e fotos originais)
            visits[idx] = {
                ...oldVisit,
                storeId,
                date: visitDate,
                ruptures: checkedProducts,
                extraPoints: checkedExtraPoints,
                isExtra,
                notes,
            };

            // ----------------------------------------------------------
            // Atualiza rupturas validadas:
            // Remove as antigas vinculadas a esta visita (pela loja antiga)
            // e garante que as novas existam.
            // ----------------------------------------------------------
            const oldRuptureIds = oldVisit.ruptures || [];
            const newRuptureIds = checkedProducts;

            // Remove rupturas que foram DESMARCADAS nesta ediï¿½ï¿½o
            oldRuptureIds.forEach(pId => {
                if (!newRuptureIds.includes(pId)) {
                    // Só remove se nenhuma OUTRA visita da mesma loja também reporta esta ruptura
                    const stillReported = visits.some(
                        (v, i) => i !== idx && v.storeId === storeId && v.ruptures && v.ruptures.includes(pId)
                    );
                    if (!stillReported) {
                        validatedRuptures = validatedRuptures.filter(
                            r => !(r.productId === pId && r.storeId === storeId)
                        );
                    }
                }
            });

            // Adiciona rupturas NOVAS que não existiam antes
            newRuptureIds.forEach(pId => {
                const exists = validatedRuptures.find(r => r.productId === pId && r.storeId === storeId);
                if (!exists) {
                    const product = products.find(p => p.id === pId);
                    const store   = stores.find(s => s.id === storeId);
                    const existingRupture = validatedRuptures.find(r => r.productId === pId && r.storeId === storeId);
                    if (existingRupture) {
                        existingRupture.visitId = editingVisitId;
                        existingRupture.visitDate = visitDate;
                        existingRupture.timestamp = new Date().getTime();
                    } else {
                        validatedRuptures.push({
                            id: Date.now() + Math.random(),
                            productId: pId,
                            productName: product ? product.name : 'Produto',
                            storeId,
                            storeName: store ? store.name : 'Loja',
                            visitId: editingVisitId,
                            visitDate,
                            timestamp: new Date().getTime()
                        });
                    }
                }
            });

            // Recalcula status das lojas envolvidas
            recomputeStoreStatus(storeId);
            if (oldStoreId !== storeId) recomputeStoreStatus(oldStoreId);
            checkOverdueStores(); // o status novo da loja vai na mesma gravação

            try {
                await persistAppState();
                if (selectedPhotos.length > 0) {
                    const added = photoCache[editingVisitId] || [];
                    await uploadVisitPhotos(editingVisitId, selectedPhotos.map(p => ({ ...p, meta: { ...p.meta, storeId } })));
                    photoCache[editingVisitId] = added.concat(photoCache[editingVisitId] || []);
                }
                selectedPhotos = [];
                document.getElementById('photoPreviewContainer').innerHTML = '';
                e.target.reset();
                visitModal.style.display = 'none';
                _resetEditMode();
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnText;
                checkOverdueStores();
                showToast('Visita atualizada com sucesso!');
                // A janela fecha já; a tela é redesenhada logo em seguida, uma vez só
                requestViewRender('page');
            } catch (err) {
                console.error('Erro ao salvar ediï¿½ï¿½o:', err);
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnText;
                alert('Erro ao salvar a ediï¿½ï¿½o. Tente novamente.');
            }
            return; // Encerra aqui é não executa o fluxo de nova visita
        }
    }

    // ============================================================
    // MODO NOVA VISITA (comportamento original)
    // ============================================================
    // Mesma loja e data de uma visita do promotor (só fotos): a equipe completa aquela
    // visita em vez de criar outra. Ela mantém as fotos e passa a valer para rupturas.
    const promoterIdx = visits.findIndex(v => isPromoterOnlyVisit(v) && v.storeId === storeId && v.date === visitDate);
    const promoterVisit = promoterIdx !== -1 ? visits.splice(promoterIdx, 1)[0] : null;
    if (promoterVisit) invalidateVisitsIndex();

    const newVisit = {
        id: promoterVisit ? promoterVisit.id : Date.now(),
        storeId,
        date: visitDate,
        ruptures: checkedProducts,
        extraPoints: checkedExtraPoints,
        isExtra,
        notes,
        photos: [],  // fotos ficam apenas em memória (photoCache), não no localStorage
        ...(promoterVisit ? { promoterUser: promoterVisit.promoterUser, promoterName: promoterVisit.promoterName, createdBy: promoterVisit.createdBy } : {})
    };

    // Fotos: enviadas ao servidor; as que falharem ficam na fila deste aparelho
    if (selectedPhotos.length > 0) {
        const existingPhotos = photoCache[newVisit.id] || [];
        await uploadVisitPhotos(newVisit.id, selectedPhotos.map(p => ({ ...p, meta: { ...p.meta, storeId: newVisit.storeId } })));
        photoCache[newVisit.id] = existingPhotos.concat(photoCache[newVisit.id] || []);
    }
    
    // Atualiza Estado
    visits.push(newVisit);
    invalidateVisitsIndex();

    recomputeStoreStatus(storeId);
    
    let autoResolvedCount = 0;

    // Auto-resolver rupturas validadas: se houver uma ruptura ativa
    // para esta loja que NÃO aparece na nova visita (checkedProducts),
    // e a nova visita tem data igual ou posterior à visita que gerou
    // a ruptura, então consideramos a ruptura resolvida automaticamente.
    (function autoResolveFromNewVisit() {
        const visitDateStr = newVisit.date;
        const newDate = visitDateStr ? new Date(visitDateStr) : new Date();
        const toResolve = [];

        validatedRuptures.forEach(r => {
            if (r.storeId === storeId && !(newVisit.ruptures || []).includes(r.productId)) {
                // compare dates when available
                const rDate = r.visitDate ? new Date(r.visitDate) : null;
                if (!rDate || newDate >= rDate) {
                    toResolve.push(r);
                }
            }
        });

        if (toResolve.length > 0) {
            autoResolvedCount = toResolve.length;
            toResolve.forEach(r => {
                const store = stores.find(s => s.id === r.storeId);
                resolvedRupturesHistory.unshift({
                    ...r,
                    network: store?.network || r.network || '',
                    resolvedAt: visitDateStr,
                    resolvedAtTime: new Date(`${visitDateStr}T12:00:00`).toLocaleString('pt-BR'),
                    visitId: newVisit.id,
                    visitDate: visitDateStr,
                    timestamp: new Date(`${visitDateStr}T12:00:00`).getTime()
                });

                validatedRuptures = validatedRuptures.filter(vr => !(vr.productId === r.productId && vr.storeId === r.storeId));
            });
        }
    })();
    
    // Sugerir rupturas para validaï¿½ï¿½o (em lote para performance)
    newVisit.ruptures.forEach(pId => {
        const exists = validatedRuptures.find(r => r.productId === pId && r.storeId === storeId);
        if (!exists) {
            const product = products.find(p => p.id === pId);
            const store = stores.find(s => s.id === storeId);
            const existingRupture = validatedRuptures.find(r => r.productId === pId && r.storeId === storeId);
            if (existingRupture) {
                existingRupture.visitId = newVisit.id;
                existingRupture.visitDate = visitDate;
                existingRupture.timestamp = new Date().getTime();
            } else {
                validatedRuptures.push({
                    id: Date.now() + Math.random(),
                    productId: pId,
                    productName: product ? product.name : 'Produto',
                    storeId,
                    storeName: store ? store.name : 'Loja',
                    visitId: newVisit.id,
                    visitDate,
                    timestamp: new Date().getTime()
                });
            }
        }
    });

    // O status novo da loja vai na mesma gravação (sem precisar de outra ida ao servidor)
    checkOverdueStores();

    // Feedback e Reset imediato
    try {
        await persistAppState();

        selectedPhotos = [];
        const photoPreview = document.getElementById('photoPreviewContainer');
        if (photoPreview) photoPreview.innerHTML = '';
        e.target.reset();

        visitModal.style.display = 'none';
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnText;

        checkOverdueStores();

        if (autoResolvedCount > 0) {
            showToast(`${autoResolvedCount} rupturas resolvidas automaticamente nesta visita.`,
                      'success');
        } else {
            showToast("Visita registrada com sucesso!");
        }
        // A janela fecha já; a tela é redesenhada logo em seguida, uma vez só
        requestViewRender('page');
    } catch (err) {
        console.error("Erro ao salvar:", err);
        // Libera chaves legadas e tenta salvar novamente automaticamente
        localStorage.removeItem('hr_stores');
        localStorage.removeItem('hr_products');
        // Segunda tentativa após limpar espaço
        try {
            IndexedDBHelper.set('hr_visits', visits);
            saveStoreUpdates();
            IndexedDBHelper.set('hr_validated_ruptures', validatedRuptures);
            showToast("Visita salva após liberar espaço!", 'success');
        } catch(err2) {
            alert("Armazenamento cheio mesmo após limpeza. Exporte o relatério em CSV e limpe o histórico de visitas antigas.");
        }
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnText;
    }
}

function suggestRupture(productId, storeId) {
    // Verifica se já não está validada
    const exists = validatedRuptures.find(r => r.productId === productId && r.storeId === storeId);
    if (!exists) {
        // Por enquanto, vamos validar automaticamente para demonstraï¿½ï¿½o, 
        // ou adicionar a uma lista de "pendentes"
        const product = products.find(p => p.id === productId);
        const store = stores.find(s => s.id === storeId);
        
        // Adicionar botão de validaï¿½ï¿½o na UI ou validar direto se for a chefe
        // Vamos criar a entrada de ruptura validada
        const newRupture = {
            id: Date.now() + Math.random(),
            productId,
            productName: product ? product.name : 'Produto',
            storeId,
            storeName: store ? store.name : 'Loja',
            timestamp: new Date().getTime()
        };
        
        validatedRuptures.push(newRupture);
        IndexedDBHelper.set('hr_validated_ruptures', validatedRuptures);
        renderValidatedRuptures();
    }
}

// A lista de rupturas é pedida por vários pontos da mesma atualização de tela (o painel, os
// indicadores, a busca por loja). Os pedidos feitos de uma vez viram um só desenho, no fim
// dessa atualização; vale o filtro do último pedido.
let ruptureListScheduled = false;
let ruptureListFilter;

function renderValidatedRuptures(storeFilter) {
    ruptureListFilter = storeFilter;
    if (ruptureListScheduled) return;
    ruptureListScheduled = true;
    Promise.resolve().then(() => {
        ruptureListScheduled = false;
        try {
            renderValidatedRupturesNow(ruptureListFilter);
        } catch (err) {
            console.error('Falha ao desenhar a lista de rupturas:', err);
        }
    });
}

function renderValidatedRupturesNow(storeFilter) {
    const container = document.getElementById('dashboardProductAlerts');
    const fRuptures = typeof getGlobalFilteredRuptures === 'function' ? getGlobalFilteredRuptures() : validatedRuptures;
    const countEl = document.getElementById('activeRupturesCount');
    if (countEl) countEl.textContent = fRuptures.length;
    if (!container) return;

    container.innerHTML = '';

    // Se não recebeu filtro, tenta ler do input
    if (storeFilter === undefined) {
        const searchInput = document.getElementById('ruptureStoreSearch');
        storeFilter = searchInput ? searchInput.value : '';
    }

    // Normaliza o filtro (remove acentos e lowercase)
    const normalizeStr = (str) => str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const filterNorm = normalizeStr(storeFilter || '');

    // Filtra rupturas pela loja
    const filtered = filterNorm
        ? fRuptures.filter(r => normalizeStr(r.storeName || '').includes(filterNorm))
        : fRuptures;

    if (fRuptures.length === 0) {
        container.innerHTML = '<p class="empty-state">Nenhuma ruptura ativa para os filtros atuais.</p>';
        return;
    }

    if (filtered.length === 0) {
        container.innerHTML = '<p class="empty-state">Nenhuma ruptura encontrada para esta loja.</p>';
        return;
    }

    // Pré-calcular reincidências: contagem de visitas consecutivas mais recentes
    // reportando o mesmo produto em ruptura na mesma loja
    const recurrenceMap = {};
    fRuptures.forEach(r => {
        const key = `${r.productId}-${r.storeId}`;
        if (!recurrenceMap[key]) {
            const storeVisits = getStoreVisitsIndexed(r.storeId); // já ordenadas: mais recente primeiro
            let streak = 0;
            for (const v of storeVisits) {
                if (isPromoterOnlyVisit(v)) continue;
                if (v.ruptures && v.ruptures.includes(r.productId)) {
                    streak++;
                } else {
                    break;
                }
            }
            recurrenceMap[key] = streak;
        }
    });

    // A lista inteira é montada como texto e entra na tela de uma vez (bem mais rápido
    // que acrescentar os itens um por um)
    const storeById = new Map(stores.map(s => [s.id, s]));
    container.innerHTML = filtered.map(rupture => {
        // Encontra a loja para pegar a data da última visita
        const store = storeById.get(rupture.storeId);
        
        let referenceTime = rupture.timestamp;
        if (store && store.lastVisit) {
            // lastVisit é uma string "YYYY-MM-DD"; converter para timestamp
            const parsed = new Date(store.lastVisit + 'T12:00:00').getTime();
            if (!isNaN(parsed)) referenceTime = parsed;
        }
        
        const timeDiff = getTimeDiff(referenceTime);
        const key = `${rupture.productId}-${rupture.storeId}`;
        const visitCount = recurrenceMap[key] || 0;
        const isRecurrent = visitCount >= 2;

        return `<div class="${'rupture-item' + (isRecurrent ? ' rupture-recurrent' : '')}">
            <div class="rupture-item-header">
                <span class="rupture-product">${rupture.productName}</span>
                <span class="rupture-time">${timeDiff}</span>
            </div>
            <div class="rupture-store-row">
                <span class="rupture-store">${rupture.storeName}</span>
                ${isRecurrent ? `
                    <span class="rupture-recurrence-badge" title="Produto em ruptura em ${visitCount} visitas é mesma loja">
                        <i class="fa-solid fa-fire"></i> ${visitCount}ª visita sem resolver
                    </span>
                ` : ''}
            </div>
            <div class="rupture-actions">
                <button class="btn btn-secondary btn-small" onclick="resolveRupture(${rupture.id})">
                    <i class="fa-solid fa-check"></i> Resolvido
                </button>
            </div>
        </div>`;
    }).join('');
}

// Funï¿½ï¿½o chamada pelo input de busca por loja no painel de rupturas
window.filterRupturesByStore = function() {
    const searchInput = document.getElementById('ruptureStoreSearch');
    renderValidatedRuptures(searchInput ? searchInput.value : '');
};

function getTimeDiff(timestamp) {
    const now = new Date().getTime();
    const diff = now - timestamp;
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60) ;
    const days = Math.floor(hours / 24);

    if (days > 0) return `Há ${days}d`;
    if (hours > 0) return `Há ${hours}h`;
    return `Há ${minutes}min`;
}

window.resolveRupture = async function(id) {
    await syncWithServer(); // parte dos dados mais recentes do servidor
    const rupture = validatedRuptures.find(r => r.id === id);
    if (rupture) {
        const store = stores.find(s => s.id === rupture.storeId);
        resolvedRupturesHistory = [{
            ...rupture,
            network: store?.network || rupture.network || '',
            resolvedAt: new Date().toISOString().slice(0, 10),
            resolvedAtTime: new Date().toLocaleString('pt-BR'),
            resolvedManually: true, // baixa feita à mão: é o que a auditoria registra como "resolveu"
            visitId: rupture.visitId || null,
            visitDate: rupture.visitDate || null
        }, ...resolvedRupturesHistory].slice(0, 300);
    }

    validatedRuptures = validatedRuptures.filter(r => r.id !== id);
    saveAppStateLocally(); // fire and forget
    if (typeof Storage !== 'undefined' && Storage.isServer) syncAppStateServer();
    if (currentPage === 'dashboard') {
        renderValidatedRuptures();
        renderProductAlerts();
    } else if (currentPage === 'history') {
        renderHistoryViewData();
    } else {
        renderValidatedRuptures();
    }
    updateStats();
};

// (updateStats unificado)

function renderProductAlerts() {
    const alertsContainer = document.getElementById('dashboardProductAlerts');
    alertsContainer.innerHTML = '';
    
    // Contar quantas vezes cada produto entrou em ruptura
    const ruptureCounts = {};
    visits.forEach(v => {
        v.ruptures.forEach(pId => {
            ruptureCounts[pId] = (ruptureCounts[pId] || 0) + 1;
        });
    });
    
    // Criar lista ordenada por maior ruptura
    const sortedAlerts = Object.entries(ruptureCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
        
    if (sortedAlerts.length === 0) {
        alertsContainer.innerHTML = '<p style="color: var(--text-muted); font-size: 0.9rem;">Nenhuma ruptura registrada ainda.</p>';
        return;
    }

    sortedAlerts.forEach(([pId, count]) => {
        const product = products.find(p => p.id == pId);
        const item = document.createElement('div');
        item.style.marginBottom = '12px';
        item.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-weight: 500;">${product ? product.name : 'Desconhecido'}</span>
                <span class="badge" style="position: static; background: var(--primary-red);">${count}x</span>
            </div>
            <div style="height: 6px; background: #eee; border-radius: 3px; margin-top: 5px;">
                <div style="width: ${(count/visits.length)*100}%; height: 100%; background: var(--primary-red); border-radius: 3px;"></div>
            </div>
        `;
        alertsContainer.appendChild(item);
    });
}

function formatDate(dateStr) {
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
}

async function handleLogin(e) {
    e.preventDefault();
    const user = document.getElementById('username').value;
    const passInput = document.getElementById('password');
    const submitBtn = e.target.querySelector('button[type="submit"]');

    // Usuário e senha são conferidos no servidor (backend/api.php) — nada fica no código.
    showLoginMessage('');
    if (submitBtn) submitBtn.disabled = true;
    const result = await Storage.login(user, passInput.value);
    if (submitBtn) submitBtn.disabled = false;

    if (!result.ok) {
        showLoginMessage(result.error);
        return;
    }

    passInput.value = '';
    safeSetItem('hr_logged_in', 'true');
    // Sem backend (modo local) não há cadastro: usa o que foi digitado só para exibição
    setCurrentUser(result.user || { username: user, name: user, role: 'Modo local', admin: false });

    if (result.local || sessionExpiredDuringUse) {
        // Sem backend (desenvolvimento) ou sessão renovada com o painel aberto: segue de onde parou
        sessionExpiredDuringUse = false;
        checkLoginStatus();
        updateNotifications(); // Atualizar alertas após login
        updateStats(); // Garantir que as estatísticas carreguem no login
        syncWithServer(); // envia o que ficou sem gravar enquanto a sessão estava vencida
    } else {
        // Login novo: recarrega para buscar os dados do servidor já autenticado
        location.reload();
    }
}

window.openChangePasswordModal = function() {
    const form = document.getElementById('changePasswordForm');
    const errorMsg = document.getElementById('changePasswordError');
    if (form) form.reset();
    if (errorMsg) errorMsg.style.display = 'none';
    document.getElementById('changePasswordModal').style.display = 'flex';
    document.getElementById('currentPassword').focus();
};

async function handleChangePassword(e) {
    e.preventDefault();
    const current = document.getElementById('currentPassword').value;
    const next = document.getElementById('newPassword').value;
    const confirmation = document.getElementById('confirmNewPassword').value;
    const errorMsg = document.getElementById('changePasswordError');
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const showError = (message) => {
        errorMsg.textContent = message;
        errorMsg.style.display = 'block';
    };

    if (next !== confirmation) {
        showError('A nova senha e a confirmação não são iguais.');
        return;
    }

    // A senha atual é conferida no servidor, que também grava a nova (backend/api.php)
    errorMsg.style.display = 'none';
    if (submitBtn) submitBtn.disabled = true;
    const result = await Storage.changePassword(current, next);
    if (submitBtn) submitBtn.disabled = false;

    if (!result.ok) {
        showError(result.error);
        return;
    }

    e.target.reset();
    document.getElementById('changePasswordModal').style.display = 'none';
    showToast('Senha alterada. Outros aparelhos conectados precisarão entrar de novo.', 'success');
}

// ---------- Janela "Usuários" (somente administradores) ----------
// O servidor é quem confere a permissão; aqui é só a tela.
let managedUsers = [];

window.openUsersModal = async function() {
    document.getElementById('usersModal').style.display = 'flex';
    resetUserForm();
    document.getElementById('usersList').innerHTML = '<p class="empty-state">Carregando usuários...</p>';
    const result = await Storage.listUsers();
    if (!result.ok) {
        document.getElementById('usersList').innerHTML = `<p class="empty-state">${escapeHtml(result.error)}</p>`;
        return;
    }
    managedUsers = result.users;
    renderUsersList();
};

function renderUsersList() {
    const list = document.getElementById('usersList');
    if (!list) return;
    list.innerHTML = managedUsers.map(u => {
        const isMe = currentUser && u.username === currentUser.username;
        return `
            <div class="users-list-item">
                <div class="avatar">${escapeHtml(getUserInitials(u.name))}</div>
                <div class="users-list-info">
                    <strong>${escapeHtml(u.name)}${isMe ? ' <span>(você)</span>' : ''}</strong>
                    <span>${escapeHtml(u.username)}${u.role ? ' · ' + escapeHtml(u.role) : ''}</span>
                    ${u.admin ? '' : `<span class="users-perms">Vê: ${escapeHtml(describePerms(u.perms))}</span>`}
                </div>
                ${u.admin ? '<span class="users-admin-tag">Administrador</span>' : ''}
                <button class="btn-edit-small" onclick="editUser('${escapeHtml(u.username)}')" title="Editar"><i class="fa-solid fa-pen"></i></button>
                ${isMe ? '' : `<button class="btn-edit-small" onclick="removeUser('${escapeHtml(u.username)}')" title="Excluir" style="color: var(--primary-red);"><i class="fa-solid fa-trash"></i></button>`}
            </div>
        `;
    }).join('');
}

function describePerms(perms) {
    const list = Array.isArray(perms) ? perms : PERMISSION_PRESETS.all;
    if (PERMISSION_PRESETS.all.every(key => list.includes(key))) return list.includes('myroute') ? 'tudo, inclusive Minha Rota' : 'tudo';
    if (list.length === 0) return 'nada';
    return USER_PERMISSIONS.filter(p => list.includes(p.key)).map(p => p.label).join(', ');
}

function renderPermissionCheckboxes(selected) {
    const box = document.getElementById('userFormPerms');
    if (!box) return;
    box.innerHTML = USER_PERMISSIONS.map(p => `
        <label class="user-perm-option">
            <input type="checkbox" class="user-perm-checkbox" value="${p.key}" ${selected.includes(p.key) ? 'checked' : ''}>
            <span>${p.label}</span>
        </label>
    `).join('');
    updatePermissionsAvailability();
}

window.applyPermissionPreset = function(preset) {
    document.querySelectorAll('.user-perm-checkbox').forEach(cb => { cb.checked = PERMISSION_PRESETS[preset].includes(cb.value); });
};

// Administrador vê tudo: as caixas ficam travadas enquanto a opção estiver marcada
window.updatePermissionsAvailability = function() {
    const isAdmin = document.getElementById('userFormAdmin').checked;
    document.getElementById('userFormPermsBlock').classList.toggle('is-disabled', isAdmin);
    document.querySelectorAll('.user-perm-checkbox, .user-perm-preset').forEach(el => { el.disabled = isAdmin; });
};

function showUserFormError(message) {
    const errorMsg = document.getElementById('userFormError');
    errorMsg.textContent = message;
    errorMsg.style.display = message ? 'block' : 'none';
}

// Volta o formulário para "Novo usuário"
window.resetUserForm = function() {
    document.getElementById('userForm').reset();
    document.getElementById('userFormOriginal').value = '';
    document.getElementById('userFormUsername').disabled = false;
    document.getElementById('userFormPassword').required = true;
    document.getElementById('userFormTitle').textContent = 'Novo usuário';
    document.getElementById('userFormPasswordLabel').textContent = 'Senha inicial (mínimo 10 caracteres)';
    document.getElementById('userFormSubmit').textContent = 'Criar usuário';
    document.getElementById('userFormCancel').style.display = 'none';
    renderPermissionCheckboxes(PERMISSION_PRESETS.all);
    showUserFormError('');
};

window.editUser = function(username) {
    const user = managedUsers.find(u => u.username === username);
    if (!user) return;
    resetUserForm();
    document.getElementById('userFormOriginal').value = user.username;
    document.getElementById('userFormUsername').value = user.username;
    document.getElementById('userFormUsername').disabled = true; // o login não muda depois de criado
    document.getElementById('userFormName').value = user.name;
    document.getElementById('userFormRole').value = user.role || '';
    document.getElementById('userFormAdmin').checked = !!user.admin;
    renderPermissionCheckboxes(Array.isArray(user.perms) ? user.perms : PERMISSION_PRESETS.all);
    document.getElementById('userFormPassword').required = false;
    document.getElementById('userFormTitle').textContent = `Editar ${user.name}`;
    document.getElementById('userFormPasswordLabel').textContent = 'Nova senha (em branco mantém a atual)';
    document.getElementById('userFormSubmit').textContent = 'Salvar alterações';
    document.getElementById('userFormCancel').style.display = 'inline-flex';
    document.getElementById('userFormName').focus();
};

window.removeUser = async function(username) {
    const user = managedUsers.find(u => u.username === username);
    if (!user || !confirm(`Excluir o usuário ${user.name}? Ele perde o acesso imediatamente.`)) return;
    const result = await Storage.deleteUser(username);
    if (!result.ok) {
        showUserFormError(result.error);
        return;
    }
    managedUsers = result.users;
    renderUsersList();
    resetUserForm();
    showToast(`Usuário ${user.name} excluído.`, 'success');
};

async function handleUserFormSubmit(e) {
    e.preventDefault();
    const original = document.getElementById('userFormOriginal').value;
    const submitBtn = document.getElementById('userFormSubmit');
    const payload = {
        original,
        username: document.getElementById('userFormUsername').value.trim(),
        name: document.getElementById('userFormName').value.trim(),
        role: document.getElementById('userFormRole').value.trim(),
        admin: document.getElementById('userFormAdmin').checked,
        perms: Array.from(document.querySelectorAll('.user-perm-checkbox:checked')).map(cb => cb.value),
        password: document.getElementById('userFormPassword').value
    };

    showUserFormError('');
    submitBtn.disabled = true;
    const result = await Storage.saveUser(payload);
    submitBtn.disabled = false;

    if (!result.ok) {
        showUserFormError(result.error);
        return;
    }

    managedUsers = result.users;
    if (result.user) setCurrentUser(result.user); // o próprio administrador pode ter mudado nome ou cargo
    renderUsersList();
    resetUserForm();
    showToast(original ? 'Usuário atualizado.' : `Usuário ${payload.name} criado.`, 'success');
}

// ---------- Aba "Minha Rota" (tela do promotor, pensada para o celular) ----------
// Mostra as lojas do dia dos planos de rota atribuídos a este usuário (promoterUser).
// O promotor não registra visita nem rupturas: só tira as fotos de cada loja. A primeira
// foto do dia numa loja vira a visita dela (criada pelo servidor, ver isPromoterOnlyVisit).
function myRouteDays() {
    const me = currentUser ? currentUser.username : '';
    const days = [];
    routePlans.filter(plan => plan.promoterUser === me).forEach(plan => {
        (plan.days || []).forEach(day => {
            if (day && day.date && (day.stops || []).length > 0) days.push(day);
        });
    });
    return days.sort((a, b) => a.date.localeCompare(b.date));
}

function localTodayISO() {
    const now = new Date();
    return formatISODate(new Date(now.getTime() - now.getTimezoneOffset() * 60000));
}

// Grupo das fotos de uma loja num dia, ex.: "rota-20261016-k3f9a1" (só letras, números e
// hífen). É o que vai na fila sem sinal; no envio, o servidor troca pela visita da loja.
function routePhotoKey(storeId, date) {
    let hash = 0;
    for (const ch of storeId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return `rota-${date.replace(/-/g, '')}-${hash.toString(36)}`;
}

let routePhotoStoreId = null;
let routePhotoBusy = false;

window.takeRoutePhotos = function(storeId) {
    if (!storeId) { alert('Escolha a loja antes de tirar as fotos.'); return; }
    if (routePhotoBusy) return;
    routePhotoStoreId = storeId;
    const input = document.getElementById('routePhotoInput');
    input.value = '';
    input.click();
};

function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function handleRoutePhotos(files) {
    const store = stores.find(s => s.id === routePhotoStoreId);
    if (!store || files.length === 0) return;
    routePhotoBusy = true;
    const status = document.getElementById('myRouteStatus');
    const setStatus = text => { if (status) { status.textContent = text; status.style.display = text ? '' : 'none'; } };
    try {
        setStatus('Obtendo localização...');
        const location = await getCurrentLocation();
        setStatus(`Enviando ${files.length} foto(s)...`);
        const items = [];
        for (const file of files) {
            const meta = { storeId: store.id, deviceTime: Date.now(), source: 'route', ...(location || {}) };
            let b64;
            try {
                b64 = await stampPhoto(file, { storeName: store.name, deviceTime: meta.deviceTime, location, userName: currentUser ? currentUser.name : '' });
            } catch (err) {
                console.error('Erro ao processar a foto, usando a original:', err);
                b64 = await fileToDataUrl(file);
            }
            items.push({ b64, meta });
        }
        // O servidor junta as fotos na visita da loja nesse dia (e a cria na primeira foto)
        const urls = await uploadVisitPhotos(routePhotoKey(store.id, localTodayISO()), items);
        if (urls.length > 0) {
            await syncWithServer(); // traz a visita criada e o mapa de fotos
            showToast(`${urls.length} foto(s) enviada(s) — ${store.name}`, 'success');
        }
        if (!location) setTimeout(() => showToast('Foto sem localização: ative o GPS e permita a localização para este site.', 'warning'), 3500);
    } finally {
        routePhotoBusy = false;
        setStatus('');
        if (currentPage === 'myroute') renderMyRouteView();
    }
}

async function renderMyRouteView() {
    const today = localTodayISO();
    const days = myRouteDays();
    const todayStops = days.filter(day => day.date === today)
        .flatMap(day => day.stops)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
    const nextDays = days.filter(day => day.date > today).slice(0, 6);
    const outbox = (typeof Storage !== 'undefined' && Storage.isServer) ? ((await IndexedDBHelper.get(PHOTO_OUTBOX_KEY)) || []) : [];
    if (currentPage !== 'myroute') return;

    const input = document.getElementById('routePhotoInput');
    if (input) input.onchange = e => handleRoutePhotos(Array.from(e.target.files));

    // Fotos de hoje por loja: as já enviadas (da visita da loja hoje) e as que aguardam sinal (fila)
    const photosToday = storeId => {
        const visit = visits.find(v => v.storeId === storeId && v.date === today);
        const sent = visit ? (photoCache[visit.id] || []).filter(p => String(p).startsWith('uploads/')) : [];
        const waiting = outbox.filter(item => item.visitId === routePhotoKey(storeId, today)).length;
        return { sent, total: sent.length + waiting };
    };
    const doneCount = todayStops.filter(stop => photosToday(stop.storeId).total > 0).length;

    const stopHtml = (stop, index) => {
        const store = stores.find(s => s.id === stop.storeId);
        if (!store) return '';
        const photos = photosToday(store.id);
        const mapsUrl = (store.lat && store.lng)
            ? `https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`
            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address || store.name)}`;
        const arrival = typeof stop.arrivalEstimateMin === 'number'
            ? `${String(Math.floor(stop.arrivalEstimateMin / 60)).padStart(2, '0')}:${String(stop.arrivalEstimateMin % 60).padStart(2, '0')}` : '';
        return `
            <div class="myroute-stop ${photos.total > 0 ? 'done' : ''}">
                <div class="myroute-stop-number">${photos.total > 0 ? '<i class="fa-solid fa-check"></i>' : index + 1}</div>
                <div class="myroute-stop-body">
                    <strong>${escapeHtml(store.name)}</strong>
                    ${store.address ? `<div class="myroute-stop-address">${escapeHtml(store.address)}</div>` : ''}
                    <div class="myroute-stop-meta">
                        ${arrival ? `<span><i class="fa-regular fa-clock"></i> chegada prevista ${arrival}</span>` : ''}
                        ${photos.total > 0 ? `<span class="myroute-done-label"><i class="fa-solid fa-circle-check"></i> ${photos.total} foto(s) hoje</span>` : ''}
                    </div>
                    ${photos.sent.length > 0 ? `<div class="myroute-thumbs">${photos.sent.slice(-4).map(p => `<img src="${Storage.photoUrl(p)}" alt="Foto enviada" loading="lazy">`).join('')}</div>` : ''}
                    <div class="myroute-stop-actions">
                        <a class="btn btn-secondary" href="${mapsUrl}" target="_blank" rel="noopener"><i class="fa-solid fa-diamond-turn-right"></i> Mapa</a>
                        <button class="btn ${photos.total > 0 ? 'btn-secondary' : 'btn-primary'}" onclick="takeRoutePhotos('${store.id}')"><i class="fa-solid fa-camera"></i> ${photos.total > 0 ? 'Mais fotos' : 'Tirar fotos'}</button>
                    </div>
                </div>
            </div>`;
    };

    const otherStores = [...stores].sort((a, b) => a.name.localeCompare(b.name));
    contentArea.innerHTML = `
        <div class="myroute">
            <div class="panel myroute-header">
                <div>
                    <h2>Olá, ${escapeHtml(currentUser ? currentUser.name.split(' ')[0] : '')}</h2>
                    <p>${weekdayLabelPtBR(today)}, ${formatDate(today)}</p>
                </div>
                <div class="myroute-header-side">
                    ${todayStops.length > 0 ? `<div class="myroute-progress"><strong>${doneCount}/${todayStops.length}</strong><span>lojas</span></div>` : ''}
                    <div class="myroute-account">
                        <button class="btn-icon" onclick="openChangePasswordModal()" title="Trocar senha"><i class="fa-solid fa-key"></i></button>
                        <button class="btn-icon" onclick="logout()" title="Sair do sistema"><i class="fa-solid fa-right-from-bracket"></i></button>
                    </div>
                </div>
            </div>
            <div id="myRouteStatus" class="panel myroute-status" style="display: none;"></div>
            ${outbox.length > 0 ? `
                <div class="panel myroute-pending">
                    <span><i class="fa-solid fa-cloud-arrow-up"></i> ${outbox.length} foto(s) aguardando sinal para envio</span>
                    <button class="btn btn-secondary btn-small" onclick="processPhotoOutbox().then(() => renderMyRouteView())">Enviar agora</button>
                </div>` : ''}
            <div class="panel">
                <h3 class="myroute-title">Rota de hoje</h3>
                ${todayStops.length > 0
                    ? todayStops.map(stopHtml).join('')
                    : '<p class="empty-state">Nenhuma loja programada para hoje.</p>'}
            </div>
            <div class="panel">
                <h3 class="myroute-title">Fotos de outra loja</h3>
                <div class="myroute-other">
                    <select id="myRouteOtherStore">
                        <option value="">Escolha a loja...</option>
                        ${otherStores.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}
                    </select>
                    <button class="btn btn-secondary" onclick="takeRoutePhotos(document.getElementById('myRouteOtherStore').value)"><i class="fa-solid fa-camera"></i> Tirar fotos</button>
                </div>
            </div>
            ${nextDays.length > 0 ? `
                <div class="panel">
                    <h3 class="myroute-title">Próximos dias</h3>
                    ${nextDays.map(day => `
                        <div class="myroute-next-day">
                            <strong>${weekdayLabelPtBR(day.date)}, ${formatDate(day.date)}</strong>
                            <span>${day.stops.map(stop => escapeHtml((stores.find(s => s.id === stop.storeId) || {}).name || '')).filter(Boolean).join(' · ')}</span>
                        </div>`).join('')}
                </div>` : ''}
        </div>
    `;
}

// ---------- Aba "Fotos" ----------
// Todas as fotos enviadas, com data e hora do servidor, quem tirou e a distância até a
// loja (calculada pelo servidor a partir do GPS do celular). Dá para baixar um período
// em .zip e o administrador pode apagar as fotos antigas para liberar espaço.
const PHOTOS_PAGE_SIZE = 120;
let photosData = { photos: [], zip: false };
let photosLimit = PHOTOS_PAGE_SIZE;

function photoStoreId(photo) {
    if (photo.storeId) return photo.storeId;
    const visit = visits.find(v => String(v.id) === String(photo.visitId));
    return visit ? visit.storeId : '';
}

// Fotos do registro de visita (equipe interna) não levam GPS: não entram no alerta de local
function photoWithoutGpsByDesign(photo) {
    return photo.legacy || (photo.src === 'visit' && typeof photo.lat !== 'number');
}

function photoDistanceBadge(photo) {
    if (photo.legacy) return '<span class="photo-badge neutral" title="Foto anterior ao registro de localização">sem dados</span>';
    if (photoWithoutGpsByDesign(photo)) return '<span class="photo-badge neutral" title="Enviada pelo registro de visita, sem localização">pela visita</span>';
    if (typeof photo.dist === 'number') {
        if (photo.dist <= PHOTO_NEAR_STORE_METERS) return `<span class="photo-badge ok" title="Distância até a loja"><i class="fa-solid fa-location-dot"></i> na loja (${photo.dist} m)</span>`;
        const label = photo.dist >= 1000 ? `${(photo.dist / 1000).toFixed(1).replace('.', ',')} km` : `${photo.dist} m`;
        return `<span class="photo-badge warn" title="A foto foi tirada longe do endereço cadastrado da loja"><i class="fa-solid fa-triangle-exclamation"></i> a ${label} da loja</span>`;
    }
    if (typeof photo.lat === 'number') return '<span class="photo-badge neutral"><i class="fa-solid fa-location-dot"></i> loja sem coordenadas</span>';
    return '<span class="photo-badge warn"><i class="fa-solid fa-location-crosshairs"></i> sem localização</span>';
}

function renderPhotosView() {
    const monthAgo = new Date();
    monthAgo.setDate(monthAgo.getDate() - 30);
    photosLimit = PHOTOS_PAGE_SIZE;
    contentArea.innerHTML = `
        <div class="panel">
            <div class="panel-header" style="display: block; margin-bottom: 20px;">
                <h2 style="margin-bottom: 8px;">Fotos das visitas</h2>
                <p style="margin: 0 0 12px; color: var(--text-muted);">Data e hora registradas pelo servidor no envio. A distância compara o GPS do celular com o endereço cadastrado da loja.</p>
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; flex-wrap: wrap;">
                    <div class="header-filters" style="display: flex; gap: 15px; align-items: center; flex-wrap: wrap; flex: 1; min-width: 0;">
                        <div class="search-bar" style="width: 220px;">
                            <i class="fa-solid fa-magnifying-glass"></i>
                            <input type="text" id="photosSearch" placeholder="Buscar loja..." oninput="photosLimit = PHOTOS_PAGE_SIZE; renderPhotosGrid()">
                        </div>
                        <input type="date" id="photosFrom" class="filter-select" style="height: 42px; width: auto;" value="${formatISODate(monthAgo)}" onchange="renderPhotosGrid()" title="De">
                        <input type="date" id="photosTo" class="filter-select" style="height: 42px; width: auto;" onchange="renderPhotosGrid()" title="Até">
                        <select id="photosUser" class="filter-select" style="height: 42px; width: auto;" onchange="renderPhotosGrid()"><option value="">Todos os usuários</option></select>
                        <select id="photosPlace" class="filter-select" style="height: 42px; width: auto;" onchange="renderPhotosGrid()">
                            <option value="">Qualquer local</option>
                            <option value="ok">Na loja</option>
                            <option value="warn">Longe da loja ou sem localização</option>
                        </select>
                    </div>
                    <div class="header-actions" style="display: flex; gap: 15px; align-items: center; flex-shrink: 0; flex-wrap: wrap;">
                        <button class="btn btn-secondary" onclick="loadPhotosData()"><i class="fa-solid fa-rotate"></i> Atualizar</button>
                        <button class="btn btn-secondary" id="photosZipBtn" onclick="downloadPhotosZip()"><i class="fa-solid fa-file-zipper"></i> Baixar .zip</button>
                        ${currentUser && currentUser.admin ? '<button class="btn btn-danger" onclick="openPhotosCleanup()"><i class="fa-solid fa-trash-can"></i> Apagar antigas</button>' : ''}
                    </div>
                </div>
                <div id="photosCleanupBox" class="photos-cleanup" style="display: none;"></div>
            </div>
            <div id="photosSummary" class="photos-summary"></div>
            <div id="photosGrid" class="photo-grid"><p class="empty-state">Carregando fotos...</p></div>
        </div>
    `;
    loadPhotosData();
}

window.loadPhotosData = async function() {
    const result = (typeof Storage !== 'undefined' && Storage.isServer) ? await Storage.listPhotos() : { ok: false, error: 'As fotos ficam no servidor: abra o sistema publicado para vê-las.' };
    if (!document.getElementById('photosGrid')) return;
    if (!result.ok) {
        photosData = { photos: [], zip: false };
        document.getElementById('photosGrid').innerHTML = `<p class="empty-state">${escapeHtml(result.error)}</p>`;
        return;
    }
    photosData = { photos: result.photos.sort((a, b) => b.t - a.t), zip: result.zip };
    const users = new Map(photosData.photos.filter(p => p.u).map(p => [p.u, p.n || p.u]));
    const userSelect = document.getElementById('photosUser');
    const selected = userSelect.value;
    userSelect.innerHTML = '<option value="">Todos os usuários</option>' +
        [...users].sort((a, b) => a[1].localeCompare(b[1])).map(([u, n]) => `<option value="${escapeHtml(u)}" ${u === selected ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('');
    renderPhotosGrid();
};

function filteredPhotos() {
    const from = document.getElementById('photosFrom').value;
    const to = document.getElementById('photosTo').value;
    const user = document.getElementById('photosUser').value;
    const place = document.getElementById('photosPlace').value;
    const search = document.getElementById('photosSearch').value.trim().toLowerCase();
    return photosData.photos.filter(photo => {
        const day = formatISODate(new Date(photo.t * 1000 - new Date(photo.t * 1000).getTimezoneOffset() * 60000));
        if (from && day < from) return false;
        if (to && day > to) return false;
        if (user && photo.u !== user) return false;
        const near = typeof photo.dist === 'number' && photo.dist <= PHOTO_NEAR_STORE_METERS;
        if (place === 'ok' && !near) return false;
        if (place === 'warn' && (near || photoWithoutGpsByDesign(photo))) return false;
        if (search) {
            const store = stores.find(s => s.id === photoStoreId(photo));
            if (!store || !store.name.toLowerCase().includes(search)) return false;
        }
        return true;
    });
}

window.renderPhotosGrid = function() {
    const grid = document.getElementById('photosGrid');
    if (!grid) return;
    const list = filteredPhotos();
    const zipBtn = document.getElementById('photosZipBtn');
    if (zipBtn) zipBtn.disabled = !photosData.zip || list.length === 0;
    if (zipBtn) zipBtn.title = photosData.zip ? 'Baixa as fotos do período e do usuário escolhidos, com uma planilha (fotos.csv)' : 'O servidor não tem suporte a .zip';
    const far = list.filter(p => !photoWithoutGpsByDesign(p) && !(typeof p.dist === 'number' && p.dist <= PHOTO_NEAR_STORE_METERS)).length;
    document.getElementById('photosSummary').innerHTML = `<strong>${list.length}</strong> foto(s) no filtro${far > 0 ? ` · <span class="photo-badge warn">${far} longe da loja ou sem localização</span>` : ''}`;

    if (list.length === 0) {
        grid.innerHTML = '<p class="empty-state">Nenhuma foto encontrada com esses filtros.</p>';
        return;
    }
    grid.innerHTML = list.slice(0, photosLimit).map(photo => {
        const store = stores.find(s => s.id === photoStoreId(photo));
        const url = Storage.photoUrl(photo.file);
        const when = new Date(photo.t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        const mapLink = typeof photo.lat === 'number'
            ? `<a href="https://www.google.com/maps/search/?api=1&query=${photo.lat},${photo.lng}" target="_blank" rel="noopener" title="Ver no mapa onde a foto foi tirada"><i class="fa-solid fa-map-location-dot"></i></a>` : '';
        return `
            <div class="photo-card">
                <a href="${url}" target="_blank" rel="noopener"><img src="${url}" loading="lazy" alt="Foto da visita"></a>
                <div class="photo-card-info">
                    <strong title="${escapeHtml(store ? store.name : '')}">${escapeHtml(store ? store.name : 'Loja não identificada')}</strong>
                    <span>${when}${photo.n ? ' · ' + escapeHtml(photo.n) : ''}</span>
                    <div class="photo-card-footer">${photoDistanceBadge(photo)}${mapLink}</div>
                </div>
            </div>`;
    }).join('') + (list.length > photosLimit
        ? `<div class="photo-grid-more"><button class="btn btn-secondary" onclick="photosLimit += PHOTOS_PAGE_SIZE; renderPhotosGrid()">Mostrar mais (${list.length - photosLimit} restantes)</button></div>` : '');
};

window.downloadPhotosZip = function() {
    const from = document.getElementById('photosFrom').value;
    const to = document.getElementById('photosTo').value;
    const user = document.getElementById('photosUser').value;
    window.location.href = Storage.photosZipUrl({ from, to, user });
};

window.openPhotosCleanup = function() {
    const box = document.getElementById('photosCleanupBox');
    if (!box) return;
    if (box.style.display !== 'none') { box.style.display = 'none'; return; }
    const limit = new Date();
    limit.setMonth(limit.getMonth() - 6);
    box.style.display = 'flex';
    box.innerHTML = `
        <span><i class="fa-solid fa-triangle-exclamation"></i> Apagar do servidor todas as fotos tiradas antes de</span>
        <input type="date" id="photosCleanupDate" class="filter-select" style="height: 38px; width: auto;" value="${formatISODate(limit)}">
        <button class="btn btn-danger btn-small" onclick="confirmPhotosCleanup()">Apagar</button>
        <span class="photos-cleanup-hint">Baixe o .zip do período antes, se quiser guardar uma cópia. Não dá para desfazer.</span>`;
};

window.confirmPhotosCleanup = async function() {
    const before = document.getElementById('photosCleanupDate').value;
    if (!before) return;
    const count = photosData.photos.filter(p => p.t * 1000 < new Date(before + 'T00:00:00').getTime()).length;
    if (count === 0) { alert(`Não há fotos anteriores a ${formatDate(before)}.`); return; }
    if (!confirm(`Apagar ${count} foto(s) tiradas antes de ${formatDate(before)}?\n\nAs fotos somem do servidor e das visitas. Não dá para desfazer.`)) return;
    const result = await Storage.deletePhotosBefore(before);
    if (!result.ok) { alert(result.error); return; }
    Object.keys(photoCache).forEach(visitId => {
        photoCache[visitId] = (photoCache[visitId] || []).filter(p => !photosData.photos.some(photo => photo.file === p && photo.t * 1000 < new Date(before + 'T00:00:00').getTime()));
    });
    showToast(`${result.deleted} foto(s) apagada(s).`, 'success');
    document.getElementById('photosCleanupBox').style.display = 'none';
    loadPhotosData();
};

// ---------- Aba "Auditoria" (somente administradores) ----------
// O servidor registra quem adicionou, editou ou excluiu cada coisa (backend/api.php,
// "Auditoria"). Aqui é só a consulta: o registro guarda ids, e os nomes de loja e de
// produto são resolvidos nesta tela.
const AUDIT_PAGE_SIZE = 100;
let auditEntries = [];

const AUDIT_AREAS = {
    visit: 'Visitas', pedido: 'Pedidos', rupture: 'Rupturas', route: 'Rotas',
    import: 'Importação', notifications: 'Notificações', user: 'Usuários', session: 'Acesso', photos: 'Fotos'
};

const AUDIT_ACTIONS = {
    create: { label: 'Adicionou', tone: 'create' },
    update: { label: 'Editou', tone: 'update' },
    delete: { label: 'Excluiu', tone: 'delete' },
    resolve: { label: 'Resolveu', tone: 'create' },
    finalize: { label: 'Finalizou', tone: 'create' },
    reopen: { label: 'Reabriu', tone: 'update' },
    clear: { label: 'Limpou', tone: 'update' },
    csv: { label: 'Importou', tone: 'update' },
    password: { label: 'Trocou a senha', tone: 'update' },
    login: { label: 'Entrou', tone: 'neutral' }
};

const auditText = value => (value === null || value === undefined || value === '') ? '—' : String(value);
const auditDate = value => value ? formatDate(value) : '—';
const auditYesNo = value => value ? 'sim' : 'não';

function auditStoreName(storeId) {
    if (!storeId) return '—';
    const store = findPedidoDestination(storeId);
    return store ? store.name : 'Loja removida';
}

// Produtos que saíram do catálogo mas aparecem em registros antigos da auditoria
// (o REFORCADO 50L virou BRAMIL REFORCADO 50L em 11/2026; os dados foram migrados no servidor)
const RETIRED_PRODUCT_NAMES = { 'reforcado-50l': 'REFORCADO 50L' };

function auditProductNames(ids) {
    return (ids || []).map(id => {
        const product = products.find(p => p.id === id);
        return product ? product.name : (RETIRED_PRODUCT_NAMES[id] || id);
    }).join(', ') || 'nenhum';
}

// Rótulo e formatação de cada campo que pode aparecer num registro
const AUDIT_FIELDS = {
    storeId: ['Loja', auditStoreName],
    date: ['Data', auditDate],
    ruptures: ['Itens em ruptura', auditProductNames],
    extraPoints: ['Pontos extras', value => (value || []).join(', ') || 'nenhum'],
    isExtra: ['Visita extra', auditYesNo],
    notes: ['Observações', auditText],
    numeroPedido: ['Nº do pedido', auditText],
    clienteCodigo: ['Código do cliente', auditText],
    clienteNome: ['Cliente', auditText],
    numeroNF: ['Nº da NF', auditText],
    dataPedido: ['Data do pedido', auditDate],
    datasAgendamento: ['Datas de agendamento', value => (value || []).map(formatDate).join(', ') || '—'],
    datasEntrega: ['Datas de entrega', value => (value || []).map(formatDate).join(', ') || '—'],
    observacoes: ['Observações', auditText],
    itens: ['Itens', value => (value || []).map(item => `${item.descricao} (${item.quantidade}x)`).join('; ') || '—'],
    finalizado: ['Status', value => value ? 'Finalizado' : 'Em andamento'],
    name: ['Nome', auditText],
    role: ['Cargo', auditText],
    admin: ['Administrador', auditYesNo],
    perms: ['Pode ver', value => describePerms(value)],
    promoterVisit: ['Só fotos do promotor (rupturas não conferidas)', auditYesNo]
};

function auditFieldLine(field, ...values) {
    const [label, format] = AUDIT_FIELDS[field] || [field, auditText];
    return `${label}: ${values.map(format).join(' → ')}`;
}

// "Campo: antes → depois" para cada campo alterado
function auditChangeLines(changes) {
    return Object.entries(changes || {}).map(([field, [before, after]]) => auditFieldLine(field, before, after));
}

// "Campo: valor" para os campos preenchidos de um item adicionado ou excluído
function auditSnapshotLines(details, fields) {
    return fields.filter(field => details[field] !== null && details[field] !== undefined)
                 .map(field => auditFieldLine(field, details[field]));
}

// Transforma um registro em { subject: "sobre o quê", lines: [detalhes] }
function describeAuditEntry(entry) {
    const d = entry.d || {};
    const isUpdate = entry.a === 'update';

    if (entry.e === 'visit') {
        return {
            subject: `Visita de ${auditDate(d.date)} — ${auditStoreName(d.storeId)}`,
            lines: isUpdate
                ? auditChangeLines(d.changes)
                : d.promoter
                ? ['Visita do promotor, criada pela primeira foto do dia na loja (rupturas não conferidas)']
                : [auditFieldLine('ruptures', d.ruptures), ...auditSnapshotLines(d, ['extraPoints', 'isExtra', 'notes'])]
        };
    }
    if (entry.e === 'pedido') {
        return {
            subject: `Pedido ${auditText(d.numeroPedido)}${d.clienteNome ? ' — ' + d.clienteNome : ''} — ${auditStoreName(d.storeId)}`,
            lines: entry.a === 'finalize' ? ['Pedido marcado como finalizado']
                : entry.a === 'reopen' ? ['Pedido reaberto (voltou para em andamento)']
                : isUpdate
                ? auditChangeLines(d.changes)
                : auditSnapshotLines(d, ['numeroNF', 'dataPedido', 'datasAgendamento', 'datasEntrega', 'itens', 'observacoes'])
        };
    }
    if (entry.e === 'rupture') {
        return {
            subject: `Ruptura de ${d.productName || auditProductNames([d.productId])} — ${d.storeName || auditStoreName(d.storeId)}`,
            lines: ['Marcada como resolvida manualmente']
        };
    }
    if (entry.e === 'route') {
        return {
            subject: `Plano de rota da semana de ${auditDate(d.weekStart)}`,
            lines: [d.promoterName ? `Promotor: ${d.promoterName}` : '', `${auditText(d.stops)} paradas`, auditText(d.mode)].filter(Boolean)
        };
    }
    if (entry.e === 'import') {
        return { subject: 'Importação de CSV', lines: [`${auditText(d.stores)} lojas e ${auditText(d.products)} produtos adicionados`] };
    }
    if (entry.e === 'notifications') {
        return { subject: 'Notificações', lines: [`${auditText(d.count)} notificações dispensadas`] };
    }
    if (entry.e === 'user') {
        const subject = `Usuário ${d.name || entry.id}${entry.id ? ' (' + entry.id + ')' : ''}`;
        if (entry.a === 'password') return { subject, lines: ['Trocou a própria senha'] };
        if (isUpdate) return { subject, lines: [...auditChangeLines(d.changes), d.passwordReset ? 'Senha redefinida' : ''].filter(Boolean) };
        return { subject, lines: auditSnapshotLines(d, ['role', 'admin']) };
    }
    if (entry.e === 'session') return { subject: 'Entrada no sistema', lines: [] };
    if (entry.e === 'photos') {
        return { subject: 'Fotos das visitas', lines: [`${auditText(d.count)} foto(s) anteriores a ${auditDate(d.before)} apagadas`] };
    }
    return { subject: auditText(entry.e), lines: [] };
}

// Autoria de uma visita ou pedido (item.createdBy / item.lastChange, gravados pelo
// servidor a cada criação ou edição). Só o administrador vê.
function formatAuthorStamp(stamp, actionLabel) {
    const when = new Date(stamp.t * 1000);
    const date = when.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const time = when.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `${date} às ${time} - Usuário: ${stamp.n || stamp.u} - ${actionLabel}`;
}

// Quadro dos modais: quem adicionou e, se houve, quem editou por último
function authorshipHtml(item) {
    if (!currentUser || !currentUser.admin || !item) return '';
    const lines = [];
    if (item.createdBy) lines.push(`<i class="fa-solid fa-plus"></i> ${escapeHtml(formatAuthorStamp(item.createdBy, 'Adicionou'))}`);
    if (item.lastChange && item.lastChange.a === 'update') lines.push(`<i class="fa-solid fa-pen"></i> ${escapeHtml(formatAuthorStamp(item.lastChange, 'Editou'))}`);
    if (lines.length === 0) lines.push('<i class="fa-solid fa-clock-rotate-left"></i> Sem registro de autoria (anterior à auditoria)');
    return `<div class="authorship">${lines.map(line => `<div>${line}</div>`).join('')}</div>`;
}

// Linha curta das tabelas: "por Fulano" (quem adicionou). A edição, se houve, aparece ao
// passar o mouse e no quadro do modal — na tabela ela alargaria demais a coluna.
function authorLineHtml(item) {
    if (!currentUser || !currentUser.admin || !item || !item.createdBy) return '';
    const edited = item.lastChange && item.lastChange.a === 'update';
    const title = [formatAuthorStamp(item.createdBy, 'Adicionou'), edited ? formatAuthorStamp(item.lastChange, 'Editou') : '']
        .filter(Boolean).join('\n');
    return `<div class="row-author" title="${escapeHtml(title)}">por ${escapeHtml(item.createdBy.n || item.createdBy.u)}</div>`;
}

function formatAuditTime(entry) {
    return new Date(entry.t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatAuditMonth(month) {
    const [year, monthNumber] = month.split('-').map(Number);
    const label = new Date(year, monthNumber - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
}

function renderAuditView() {
    contentArea.innerHTML = `
        ${storagePanelHtml()}
        <div class="panel">
            <div class="panel-header" style="display: block; margin-bottom: 20px;">
                <h2 style="margin-bottom: 8px;">Auditoria</h2>
                <p style="margin: 0 0 12px; color: var(--text-light);">Quem adicionou, editou ou excluiu cada coisa no sistema. Os registros não podem ser alterados nem apagados pelo painel.</p>
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; flex-wrap: wrap;">
                    <div class="header-filters" style="display: flex; gap: 15px; align-items: center; flex-wrap: wrap; flex: 1; min-width: 0;">
                        <div class="search-bar" style="width: 240px;">
                            <i class="fa-solid fa-magnifying-glass"></i>
                            <input type="text" id="auditSearch" placeholder="Buscar loja, pedido, usuário..." oninput="renderAuditTable()">
                        </div>
                        <select id="auditMonth" class="filter-select" style="height: 42px; width: auto;" onchange="loadAuditEntries(this.value)"></select>
                        <select id="auditUser" class="filter-select" style="height: 42px; width: auto;" onchange="renderAuditTable()"></select>
                        <select id="auditArea" class="filter-select" style="height: 42px; width: auto;" onchange="renderAuditTable()">
                            <option value="">Todas as abas</option>
                            ${Object.entries(AUDIT_AREAS).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
                        </select>
                    </div>
                    <div class="header-actions" style="display: flex; gap: 15px; align-items: center; flex-shrink: 0;">
                        <button class="btn btn-secondary" onclick="loadAuditEntries(document.getElementById('auditMonth').value)">
                            <i class="fa-solid fa-rotate"></i> Atualizar
                        </button>
                        <button class="btn btn-secondary" onclick="exportAuditCSV()">
                            <i class="fa-solid fa-file-csv"></i> Exportar CSV
                        </button>
                    </div>
                </div>
            </div>
            <div class="reports-container">
                <table class="reports-table">
                    <thead>
                        <tr>
                            <th>Data e hora</th>
                            <th>Usuário</th>
                            <th>Aba</th>
                            <th>Ação</th>
                            <th>O quê</th>
                            <th>Detalhes</th>
                        </tr>
                    </thead>
                    <tbody id="auditTableBody"></tbody>
                </table>
            </div>
        </div>
    `;
    loadAuditEntries();
    loadStorageStats();
}

// ── Espaço usado no servidor (quadro do topo da Auditoria, só administradores) ──
const STORAGE_LIMIT_BYTES = 10 * 1024 * 1024; // acima disso vale arquivar dados antigos
const STORAGE_WARN_BYTES = 5 * 1024 * 1024;
const STORAGE_FILE_LABELS = {
    'visits.json': 'Visitas',
    'resolved_history.json': 'Rupturas resolvidas',
    'ruptures.json': 'Rupturas em aberto',
    'pedidos.json': 'Pedidos',
    'route_plans.json': 'Planos de rota',
    'photo_map.json': 'Fotos ligadas às visitas',
    'store_updates.json': 'Alterações de lojas',
    'dismissed.json': 'Avisos dispensados',
    'photos.json': 'Índice das fotos'
};

function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return `${value} B`;
    const units = ['KB', 'MB', 'GB', 'TB'];
    let size = value / 1024, unit = 0;
    while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit++; }
    const digits = size >= 100 ? 0 : 1;
    return `${size.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${units[unit]}`;
}

function storagePanelHtml() {
    return `
        <div class="panel storage-panel">
            <div class="storage-header">
                <div>
                    <h2><i class="fa-solid fa-hard-drive"></i> Espaço usado no servidor</h2>
                    <p>Quanto os dados do sistema ocupam na hospedagem. Só administradores veem este quadro.</p>
                </div>
                <div class="storage-header-actions">
                    <span id="storageUpdated" class="storage-updated"></span>
                    <button class="btn btn-secondary storage-refresh" onclick="loadStorageStats()" title="Recalcular" aria-label="Recalcular espaço usado">
                        <i class="fa-solid fa-rotate"></i>
                    </button>
                </div>
            </div>
            <div id="storageBody">
                <div class="storage-loading"><i class="fa-solid fa-spinner fa-spin"></i> Calculando espaço usado...</div>
            </div>
        </div>
    `;
}

function storageLevel(bytes) {
    if (bytes >= STORAGE_LIMIT_BYTES) return { tone: 'high', label: 'Hora de arquivar', hint: 'Os dados passaram do tamanho recomendado. Vale arquivar o histórico antigo para o sistema continuar abrindo rápido.' };
    if (bytes >= STORAGE_WARN_BYTES) return { tone: 'warn', label: 'Atenção', hint: 'Acima da metade do recomendado. Ainda sem impacto, mas vale acompanhar.' };
    return { tone: 'ok', label: 'Tranquilo', hint: 'Bem abaixo do recomendado. O sistema abre rápido, inclusive no celular.' };
}

// Média por mês desde a primeira visita e, no ritmo atual, quando chegaria aos 10 MB
function storageGrowthText(stateBytes, firstVisit) {
    if (!firstVisit) return '';
    const start = new Date(firstVisit + 'T12:00:00');
    const months = (Date.now() - start.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
    if (!(months >= 1)) return '';
    const perMonth = stateBytes / months;
    const since = start.toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' });
    let text = `Crescimento médio de <strong>${formatBytes(perMonth)} por mês</strong> desde ${since}`;
    if (stateBytes < STORAGE_LIMIT_BYTES && perMonth > 0) {
        const monthsLeft = (STORAGE_LIMIT_BYTES - stateBytes) / perMonth;
        const when = monthsLeft >= 24 ? `cerca de ${Math.floor(monthsLeft / 12)} anos`
            : monthsLeft >= 2 ? `cerca de ${Math.round(monthsLeft)} meses` : 'menos de 2 meses';
        text += `. No ritmo atual, os 10 MB seriam atingidos em <strong>${when}</strong>.`;
    } else {
        text += '.';
    }
    return text;
}

function storageFileRow(file, stateBytes, largest) {
    const bytes = Number(file.bytes) || 0;
    const share = file.onLoad
        ? `<div class="storage-share"><span style="width: ${Math.max(2, (bytes / largest) * 100).toFixed(1)}%"></span></div><small>${stateBytes ? Math.round((bytes / stateBytes) * 100) : 0}%</small>`
        : '<small class="storage-muted">não entra na abertura</small>';
    return `
        <tr>
            <td><strong>${escapeHtml(STORAGE_FILE_LABELS[file.file] || file.file)}</strong>${file.onLoad ? '' : ' <span class="storage-tag">só na aba Fotos</span>'}</td>
            <td class="storage-num">${(Number(file.records) || 0).toLocaleString('pt-BR')}</td>
            <td class="storage-num">${formatBytes(bytes)}</td>
            <td><div class="storage-share-cell">${share}</div></td>
        </tr>`;
}

window.loadStorageStats = async function() {
    const body = document.getElementById('storageBody');
    if (!body) return;
    const updated = document.getElementById('storageUpdated');
    if (updated) updated.textContent = 'Calculando...';

    const result = await Storage.loadStorageStats();
    if (!document.getElementById('storageBody')) return; // o usuário mudou de aba enquanto carregava
    if (!result.ok) {
        if (updated) updated.textContent = '';
        body.innerHTML = `<div class="storage-loading">${escapeHtml(result.error)}</div>`;
        return;
    }

    const files = Array.isArray(result.files) ? result.files : [];
    const onLoad = files.filter(f => f.onLoad).sort((a, b) => b.bytes - a.bytes);
    const others = files.filter(f => !f.onLoad);
    const stateBytes = onLoad.reduce((sum, f) => sum + (Number(f.bytes) || 0), 0);
    const level = storageLevel(stateBytes);
    const percent = Math.min(100, (stateBytes / STORAGE_LIMIT_BYTES) * 100);
    const photos = result.photos || { bytes: 0, count: 0 };
    const audit = result.audit || { bytes: 0, months: 0 };
    const growth = storageGrowthText(stateBytes, result.firstVisit);
    const largest = Math.max(1, ...onLoad.map(f => Number(f.bytes) || 0));
    const wasOpen = body.querySelector('.storage-details')?.open;

    body.innerHTML = `
        <div class="storage-tiles">
            <div class="storage-tile storage-tile-main">
                <div class="storage-tile-top">
                    <div class="stat-icon blue"><i class="fa-solid fa-database"></i></div>
                    <div class="storage-tile-info">
                        <h3>Dados do sistema</h3>
                        <p>${formatBytes(stateBytes)}</p>
                    </div>
                    <span class="storage-level ${level.tone}">${level.label}</span>
                </div>
                <div class="storage-meter ${level.tone}" role="progressbar" aria-label="Uso em relação aos 10 MB recomendados" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(percent)}">
                    <span style="width: ${Math.max(1, percent).toFixed(1)}%"></span>
                </div>
                <div class="storage-meter-legend">
                    <span>${percent < 1 ? 'Menos de 1' : Math.round(percent)}% dos 10 MB recomendados</span>
                    <span>baixados ao abrir o sistema</span>
                </div>
                <p class="storage-hint">${level.hint}</p>
            </div>
            <div class="storage-tile">
                <div class="storage-tile-top">
                    <div class="stat-icon red"><i class="fa-solid fa-camera"></i></div>
                    <div class="storage-tile-info">
                        <h3>Fotos</h3>
                        <p>${formatBytes(photos.bytes)}</p>
                    </div>
                </div>
                <p class="storage-hint">${(Number(photos.count) || 0).toLocaleString('pt-BR')} foto(s) guardadas. Não pesam ao abrir o sistema, mas ocupam disco na hospedagem. Para liberar espaço, use "Apagar antigas" na aba Fotos.</p>
            </div>
            <div class="storage-tile">
                <div class="storage-tile-top">
                    <div class="stat-icon orange"><i class="fa-solid fa-clipboard-list"></i></div>
                    <div class="storage-tile-info">
                        <h3>Histórico de auditoria</h3>
                        <p>${formatBytes(audit.bytes)}</p>
                    </div>
                </div>
                <p class="storage-hint">${Number(audit.months) || 0} mês(es) de registros. Lidos só nesta tela, um mês por vez.</p>
            </div>
        </div>
        ${growth ? `<div class="storage-growth"><i class="fa-solid fa-chart-line"></i><span>${growth}</span></div>` : ''}
        <details class="storage-details"${wasOpen ? ' open' : ''}>
            <summary><i class="fa-solid fa-chevron-right"></i> Detalhe por tipo de dado</summary>
            <div class="reports-container">
                <table class="reports-table storage-table">
                    <thead>
                        <tr>
                            <th>Tipo de dado</th>
                            <th class="storage-num">Registros</th>
                            <th class="storage-num">Tamanho</th>
                            <th>Participação</th>
                        </tr>
                    </thead>
                    <tbody>${[...onLoad, ...others].map(f => storageFileRow(f, stateBytes, largest)).join('')}</tbody>
                </table>
            </div>
        </details>
    `;
    if (updated) {
        const at = new Date((Number(result.generatedAt) || Date.now() / 1000) * 1000);
        updated.textContent = `Atualizado às ${at.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    }
};

window.loadAuditEntries = async function(month) {
    const tbody = document.getElementById('auditTableBody');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Carregando registros...</td></tr>';

    const result = await Storage.loadAuditLog(month);
    if (!document.getElementById('auditTableBody')) return; // o usuário mudou de aba enquanto carregava
    if (!result.ok) {
        auditEntries = [];
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state">${escapeHtml(result.error)}</td></tr>`;
        return;
    }
    auditEntries = result.entries;

    const months = result.months.includes(result.month) ? result.months : [result.month, ...result.months];
    document.getElementById('auditMonth').innerHTML = months
        .map(m => `<option value="${m}" ${m === result.month ? 'selected' : ''}>${formatAuditMonth(m)}</option>`).join('');

    const usersInLog = new Map(auditEntries.map(entry => [entry.u, entry.n || entry.u]));
    document.getElementById('auditUser').innerHTML = '<option value="">Todos os usuários</option>'
        + [...usersInLog].map(([login, name]) => `<option value="${escapeHtml(login)}">${escapeHtml(name)}</option>`).join('');

    window.auditTableLimit = AUDIT_PAGE_SIZE;
    renderAuditTable();
};

function getFilteredAuditEntries() {
    const term = normalizeText(document.getElementById('auditSearch')?.value || '');
    const user = document.getElementById('auditUser')?.value || '';
    const area = document.getElementById('auditArea')?.value || '';

    return auditEntries.filter(entry => {
        if (user && entry.u !== user) return false;
        if (area && entry.e !== area) return false;
        if (!term) return true;
        const description = describeAuditEntry(entry);
        return normalizeText(`${entry.n} ${entry.u} ${description.subject} ${description.lines.join(' ')}`).includes(term);
    });
}

window.renderAuditTable = function() {
    const tbody = document.getElementById('auditTableBody');
    if (!tbody) return;
    const filtered = getFilteredAuditEntries();
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Nenhum registro para os filtros atuais.</td></tr>';
        return;
    }

    const limit = window.auditTableLimit || AUDIT_PAGE_SIZE;
    tbody.innerHTML = filtered.slice(0, limit).map(entry => {
        const action = AUDIT_ACTIONS[entry.a] || { label: entry.a, tone: 'neutral' };
        const description = describeAuditEntry(entry);
        return `
            <tr>
                <td style="white-space: nowrap;">${formatAuditTime(entry)}</td>
                <td style="white-space: nowrap;"><strong>${escapeHtml(entry.n || entry.u)}</strong></td>
                <td>${escapeHtml(AUDIT_AREAS[entry.e] || entry.e)}</td>
                <td><span class="audit-action ${action.tone}">${escapeHtml(action.label)}</span></td>
                <td>${escapeHtml(description.subject)}</td>
                <td class="audit-details">${description.lines.map(line => `<div>${escapeHtml(line)}</div>`).join('') || '-'}</td>
            </tr>
        `;
    }).join('') + (filtered.length > limit
        ? `<tr><td colspan="6" style="text-align:center; padding:15px;"><button class="btn btn-secondary" onclick="window.auditTableLimit = (window.auditTableLimit || ${AUDIT_PAGE_SIZE}) + ${AUDIT_PAGE_SIZE}; renderAuditTable();">Carregar mais ${Math.min(AUDIT_PAGE_SIZE, filtered.length - limit)} (Restam ${filtered.length - limit})</button></td></tr>`
        : '');
};

window.exportAuditCSV = function() {
    const filtered = getFilteredAuditEntries();
    if (filtered.length === 0) { alert('Não há registros para exportar com os filtros atuais.'); return; }

    const quote = text => `"${String(text).replace(/"/g, '""')}"`;
    let csvContent = 'data:text/csv;charset=utf-8,﻿Data e hora;Usuário;Login;Aba;Ação;O quê;Detalhes\n';
    filtered.forEach(entry => {
        const action = AUDIT_ACTIONS[entry.a] || { label: entry.a };
        const description = describeAuditEntry(entry);
        csvContent += [
            formatAuditTime(entry),
            quote(entry.n || entry.u),
            quote(entry.u),
            AUDIT_AREAS[entry.e] || entry.e,
            action.label,
            quote(description.subject),
            quote(description.lines.join(' | '))
        ].join(';') + '\n';
    });

    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Auditoria_Hiperroll_${document.getElementById('auditMonth')?.value || ''}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

window.logout = async function() {
    if (typeof Storage !== 'undefined') await Storage.logout();
    safeRemoveItem('hr_logged_in');
    safeRemoveItem('hr_user');
    location.reload();
};

window.openVisitForStore = function(storeId) {
    if (!requirePerm('visits')) return;
    _resetEditMode();
    visitModal.style.display = 'flex';
    storeSelect.value = storeId;
    document.getElementById('visitDate').valueAsDate = new Date();
    const store = stores.find(s => s.id === storeId);
    renderChecklist('', store ? store.productIds : null);
};

// Restaura o modal para o estado padrão de "Nova Visita"
function _resetEditMode() {
    editingVisitId = null;
    // Desbloqueia o select de loja (pode ter sido travado em modo ediï¿½ï¿½o)
    if (storeSelect) storeSelect.disabled = false;
    const modalTitle = document.querySelector('#visitModal .modal-header h2');
    if (modalTitle) modalTitle.textContent = 'Registrar Visita';
    const submitBtn = document.querySelector('#visitForm button[type="submit"]');
    if (submitBtn) {
        submitBtn.innerHTML = 'Salvar Visita';
        submitBtn.className = 'btn btn-success';
    }
    // Remove banner de modo ediï¿½ï¿½o se existir
    const editBanner = document.getElementById('editModeBanner');
    if (editBanner) editBanner.remove();
    // limpar checkbox de Visita Extra
    const extraCb = document.getElementById('visitIsExtra');
    if (extraCb) extraCb.checked = false;
}

// Abre o modal prï¿½-populado com os dados da visita para ediï¿½ï¿½o
window.openEditVisit = function(visitId) {
    if (!requirePerm('visits')) return;
    const visit = visits.find(v => v.id === visitId);
    if (!visit) { alert('Visita não encontrada.'); return; }
    // Visita só com as fotos do promotor: abre o registro normal da loja nessa data, que
    // completa a mesma visita (com rupturas, pontos extras e observações)
    if (isPromoterOnlyVisit(visit)) {
        openVisitForStore(visit.storeId);
        document.getElementById('visitDate').value = visit.date;
        return;
    }

    const store = stores.find(s => s.id === visit.storeId);

    // Define o ID em ediï¿½ï¿½o ANTES de qualquer renderizaï¿½ï¿½o
    editingVisitId = visitId;

    // Abre o modal
    visitModal.style.display = 'flex';

    // Ajusta título e botão para indicar modo ediï¿½ï¿½o
    const modalTitle = document.querySelector('#visitModal .modal-header h2');
    if (modalTitle) modalTitle.textContent = 'Editar Visita';

    const submitBtn = document.querySelector('#visitForm button[type="submit"]');
    if (submitBtn) {
        submitBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Salvar Alterações';
        submitBtn.className = 'btn btn-primary';
    }

    // Adiciona banner visual de aviso (se não existir ainda)
    if (!document.getElementById('editModeBanner')) {
        const form = document.getElementById('visitForm');
        const banner = document.createElement('div');
        banner.id = 'editModeBanner';
        banner.style.cssText = `
            background: #fff3cd; border: 1px solid #ffc107; border-radius: 8px;
            padding: 10px 14px; margin-bottom: 14px; font-size: 0.85rem;
            color: #856404; display: flex; align-items: center; gap: 8px;
        `;
        banner.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i>
            <span>Você está <strong>editando</strong> uma visita existente. As alterações substituirão os dados anteriores.</span>`;
        form.insertBefore(banner, form.firstChild);
    }

    // Pré-preenche a loja
    storeSelect.value = visit.storeId;
    // Bloqueia troca de loja durante ediï¿½ï¿½o para evitar inconsistência
    storeSelect.disabled = true;

    // Pré-preenche a data
    document.getElementById('visitDate').value = visit.date;

    // Pré-preenche observaï¿½ï¿½es
    document.getElementById('visitNotes').value = window.fixEncoding(visit.notes) || '';

    // Renderiza checklist da loja e depois marca os produtos em ruptura
    renderChecklist('', store ? store.productIds : null);

    // Aguarda o DOM da checklist ser montado antes de marcar os checkboxes
    requestAnimationFrame(() => {
        const checkboxes = document.querySelectorAll('.rupture-check');
        checkboxes.forEach(cb => {
            cb.checked = visit.ruptures && visit.ruptures.includes(cb.value);
        });
        const extraCheckboxes = document.querySelectorAll('.extra-point-check');
        extraCheckboxes.forEach(cb => {
            cb.checked = visit.extraPoints && visit.extraPoints.includes(cb.value);
        });
        const isExtraCb = document.getElementById('visitIsExtra');
        if (isExtraCb) isExtraCb.checked = !!visit.isExtra;
    });

    // Garante que ao fechar o modal (pelo X ou fundo) a loja seja desbloqueada
    const unlockStore = () => { storeSelect.disabled = false; };
    visitModal.addEventListener('click', function onBgClick(e) {
        if (e.target === visitModal) { unlockStore(); visitModal.removeEventListener('click', onBgClick); }
    }, { once: true });
    const xBtn = document.querySelector('#visitModal .close-modal');
    if (xBtn) xBtn.addEventListener('click', unlockStore, { once: true });
};

window.toggleNetworkDropdown = function() {
    const dropdown = document.getElementById('networkDropdown');
    if (dropdown) dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
};

window.toggleAllNetworks = function(selectAllCheckbox) {
    const checkboxes = document.querySelectorAll('.network-checkbox');
    checkboxes.forEach(cb => cb.checked = selectAllCheckbox.checked);
    updateNetworkFilterLabel();
};

window.updateNetworkFilterLabel = function() {
    const checkboxes = document.querySelectorAll('.network-checkbox');
    const allChecked = Array.from(checkboxes).every(cb => cb.checked);
    const someChecked = Array.from(checkboxes).some(cb => cb.checked);
    
    const selectAllCb = document.getElementById('selectAllNetworks');
    if (selectAllCb) selectAllCb.checked = allChecked;
    
    const label = document.getElementById('networkFilterLabel');
    if (label) {
        if (allChecked || checkboxes.length === 0) {
            label.textContent = "Todas as Redes";
        } else if (someChecked) {
            const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;
            label.textContent = `${checkedCount} rede(s) selecionada(s)`;
        } else {
            label.textContent = "Nenhuma rede";
        }
    }
    renderReportsTable();
};

window.toggleAllReportProducts = function(selectAllCheckbox) {
    document.querySelectorAll('.report-product-checkbox').forEach(cb => cb.checked = selectAllCheckbox.checked);
    updateReportProductFilterLabel();
};

// Texto do filtro de produto (rótulo do botão e caixa de filtros do PDF).
function getReportProductFilterText(isAllProductsSelected, selectedProductIds) {
    if (isAllProductsSelected) return 'Todos os Produtos';
    if (selectedProductIds.length === 0) return 'Nenhum produto';
    if (selectedProductIds.length > 3) return `${selectedProductIds.length} produtos selecionados`;
    return selectedProductIds.map(id => {
        const prod = products.find(p => String(p.id) === id);
        return prod ? prod.name : id;
    }).join(', ');
}

window.updateReportProductFilterLabel = function() {
    const { selectedProductIds, isAllProductsSelected } = getReportFilterSettings();

    const selectAllCb = document.getElementById('selectAllReportProducts');
    if (selectAllCb) selectAllCb.checked = isAllProductsSelected;

    const label = document.getElementById('reportProductFilterLabel');
    if (label) label.textContent = getReportProductFilterText(isAllProductsSelected, selectedProductIds);

    renderReportsTable();
};

document.addEventListener('click', function(event) {
    ['networkDropdown', 'reportProductDropdown'].forEach(id => {
        const dropdown = document.getElementById(id);
        if (dropdown && !dropdown.parentElement.contains(event.target)) dropdown.style.display = 'none';
    });
});

// Start the app
window.addEventListener('unhandledrejection', function(event) {
    alert("Erro assíncrono detectado: " + event.reason);
});
init().catch(err => {
    alert("Erro crítico ao inicializar o painel: " + err.message);
    console.error(err);
});

window.showVisitDetails = function(visitId) {
    const visit = visits.find(v => v.id === visitId);
    if (!visit) return;
    const store = stores.find(s => s.id === visit.storeId);
    const modal = document.getElementById('visitDetailsModal');
    const body = document.getElementById('visitDetailsBody');
    
    if (!modal || !body) return;
    
    const ruptureNames = visit.ruptures.map(pId => {
        const prod = products.find(p => p.id === pId);
        return prod ? prod.name : 'Produto Desconhecido';
    });

    const itemDetailsHtml = (visit.ruptures || []).map(pId => {
        const prod = products.find(p => p.id === pId);
        const name = prod ? prod.name : 'Produto Desconhecido';
        const status = getResolvedItemStatus(pId, visit.storeId, visit.id);
        const resolvedLabel = status.isResolved
            ? `<span style="font-size: 0.72rem; background: #e8f5e9; color: #2e7d32; padding: 3px 6px; border-radius: 999px; font-weight: 700;"><i class="fa-solid fa-check"></i> Resolvido${status.resolvedAt ? ` · ${formatDate(status.resolvedAt)}` : ''}</span>`
            : `<span style="font-size: 0.72rem; background: #ffebee; color: var(--primary-red); padding: 3px 6px; border-radius: 999px; font-weight: 700;"><i class="fa-solid fa-triangle-exclamation"></i> Pendente</span>`;
        return `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:8px; padding:8px 10px; background:#f8fafc; border:1px solid #e5e7eb; border-radius:8px;">
                <span style="font-weight:600; color: var(--text-dark);">${name}</span>
                ${resolvedLabel}
            </div>`;
    }).join('');
    
    // Busca outras visitas para a mesma loja
    const otherVisits = visits.filter(v => v.storeId === visit.storeId && v.id !== visitId)
                              .sort((a, b) => new Date(b.date) - new Date(a.date));

    let historyHtml = '';
    if (otherVisits.length > 0) {
        historyHtml = `
            <div style="margin-top: 20px; padding-top: 15px; border-top: 2px dashed var(--border-color);">
                <h3 style="font-size: 1rem; margin-bottom: 12px; color: var(--primary-blue);">
                    <i class="fa-solid fa-clock-rotate-left"></i> Outras Visitas é ${store ? store.name : 'Loja'}
                </h3>
                <ul style="list-style: none; padding: 0; font-size: 0.85rem;">
        `;
        otherVisits.forEach(v => {
            let itemsHtml = '';
            
            if (isPromoterOnlyVisit(v)) {
                itemsHtml = `<span style="color: var(--text-muted); display: block; margin-top: 8px;"><i class="fa-solid fa-camera"></i> Fotos do promotor${v.promoterName ? ' (' + escapeHtml(v.promoterName) + ')' : ''} · rupturas não conferidas</span>`;
            } else if (v.ruptures && v.ruptures.length > 0) {
                const itemsList = v.ruptures.map(pId => {
                    const prod = products.find(p => p.id === pId);
                    const name = prod ? prod.name : 'Produto Desconhecido';
                    
                    // Verifica se já foi resolvido (se o produto Nï¿½O está mais na lista de rupturas validadas/ativas para esta loja)
                    const isResolved = !validatedRuptures.some(r => r.productId === pId && r.storeId === v.storeId);
                    
                    if (isResolved) {
                        return `<div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px; padding-bottom: 4px; border-bottom: 1px solid #e0e0e0;">
                                    <span style="color: var(--text-muted); text-decoration: line-through;">${name}</span>
                                    <span style="font-size: 0.65rem; background: #e8f5e9; color: #2e7d32; padding: 3px 6px; border-radius: 4px; font-weight: bold;"><i class="fa-solid fa-check"></i> Resolvido</span>
                                </div>`;
                    } else {
                        return `<div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px; padding-bottom: 4px; border-bottom: 1px solid #e0e0e0;">
                                    <span style="color: var(--text-dark); font-weight: 500;">${name}</span>
                                    <span style="font-size: 0.65rem; background: #ffebee; color: var(--primary-red); padding: 3px 6px; border-radius: 4px; font-weight: bold;"><i class="fa-solid fa-triangle-exclamation"></i> Pendente</span>
                                </div>`;
                    }
                }).join('');
                
                itemsHtml = `<div style="margin-top: 8px;">${itemsList}</div>`;
            } else {
                itemsHtml = `<span style="color: #27ae60; font-weight: 500; display: block; margin-top: 8px;">Tudo Ok (Sem rupturas)</span>`;
            }
            
            historyHtml += `
                    <li style="margin-bottom: 12px; padding: 12px; background: var(--bg-light); border-radius: 8px; border-left: 3px solid ${(v.ruptures && v.ruptures.length > 0) ? 'var(--primary-red)' : '#27ae60'}">
                        <strong style="display: block; margin-bottom: 4px; color: var(--primary-blue); border-bottom: 1px solid #ddd; padding-bottom: 6px;">
                            <i class="fa-solid fa-calendar-day"></i> ${formatDate(v.date)}
                        </strong>
                        ${itemsHtml}
                    </li>
            `;
        });
        historyHtml += `
                </ul>
            </div>
        `;
    }

    const summary = getVisitResolutionSummary(visit);
    const resolvedCount = summary.resolvedCount;
    const pendingCount = Math.max(0, summary.totalItems - resolvedCount);

    body.innerHTML = `
        <div style="margin-bottom: 15px;">
            <strong style="font-size: 1.1rem; color: var(--primary-blue);">${store ? store.name : 'Removida'}</strong><br>
            <span style="color: var(--text-muted); font-size: 0.9rem;">Data da Visita: ${formatDate(visit.date)}</span>
        </div>
        ${authorshipHtml(visit)}
        ${isPromoterOnlyVisit(visit) ? `
            <div class="visit-promoter-note">
                <i class="fa-solid fa-camera"></i>
                <div><strong>Visita registrada pelas fotos do promotor${visit.promoterName ? ' ' + escapeHtml(visit.promoterName) : ''}.</strong>
                Conta para o status da loja, mas as rupturas não foram conferidas. Ao registrar a visita desta loja nesta data, a equipe completa esta mesma visita.</div>
            </div>` : (visit.promoterName ? `<div class="visit-promoter-note subtle"><i class="fa-solid fa-camera"></i><div>Fotos do promotor ${escapeHtml(visit.promoterName)}; rupturas conferidas pela equipe.</div></div>` : '')}
        <div style="margin-bottom: 14px; padding: 10px 12px; border-radius: 10px; background: ${summary.totalItems > 0 && resolvedCount === summary.totalItems ? '#f4fff5' : '#f8fafc'}; border: 1px solid ${summary.totalItems > 0 && resolvedCount === summary.totalItems ? '#c8e6c9' : '#e5e7eb'};">
            <strong style="display:block; margin-bottom: 4px; color: var(--primary-blue);">Progresso de resolução</strong>
            <span style="font-size: 0.92rem; color: var(--text-muted);">${summary.label}</span>
        </div>
        <h3 style="font-size: 1rem; margin-bottom: 10px; color: var(--primary-red);">Evolução dos Itens</h3>
        ${ruptureNames.length > 0
            ? `<div style="display:grid; gap:8px;">${itemDetailsHtml}</div>`
            : '<p class="empty-state">Nenhuma ruptura registrada nesta visita.</p>'}
        <div style="margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--border-color); display:grid; gap:8px;">
            <div style="font-size: 0.9rem; color: #2e7d32;"><i class="fa-solid fa-check"></i> Resolvidos: ${resolvedCount}</div>
            <div style="font-size: 0.9rem; color: var(--primary-red);"><i class="fa-solid fa-triangle-exclamation"></i> Pendentes: ${pendingCount}</div>
        </div>
        ${visit.notes ? `
            <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid var(--border-color);">
                <strong>Observações:</strong>
                <p style="margin-top: 5px; font-size: 0.9rem; color: var(--text-muted);">${window.fixEncoding(visit.notes)}</p>
            </div>
        ` : ''}
        ${(visit.extraPoints && visit.extraPoints.length > 0) ? `
            <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid var(--border-color);">
                <strong style="color: #8e44ad;"><i class="fa-solid fa-star"></i> Pontos Extras:</strong>
                <div style="margin-top: 8px;">
                    ${visit.extraPoints.map(ep => `<span class="badge-extra-point">${ep}</span>`).join('')}
                </div>
            </div>
        ` : ''}
        ${historyHtml}
    `;
    
    modal.style.display = 'flex';
};











function getVisitResolutionSummary(visit) {
    if (isPromoterOnlyVisit(visit)) return { totalItems: 0, resolvedCount: 0, label: 'Fotos do promotor (rupturas não conferidas)', promoterOnly: true };
    if (!visit || !visit.ruptures || visit.ruptures.length === 0) return { totalItems: 0, resolvedCount: 0, label: 'Sem rupturas' };
    const totalItems = visit.ruptures.length;
    let resolvedCount = 0;

    visit.ruptures.forEach(productId => {
        const isResolved = window.getResolvedItemStatus
            ? window.getResolvedItemStatus(productId, visit.storeId, visit.id, visit.date).isResolved
            : resolvedRupturesHistory.some(r => r.visitId === visit.id && String(r.productId) === String(productId));
        if (isResolved) {
            resolvedCount++;
        }
    });

    const label = resolvedCount === totalItems ? 'Todos resolvidos' : `${resolvedCount}/${totalItems} resolvidos`;
    return { totalItems, resolvedCount, label };
}

function getVisitResolutionBadge(visit) {
    const summary = getVisitResolutionSummary(visit);
    if (summary.promoterOnly) return '<span class="status-tag promoter" title="Visita registrada pelas fotos do promotor; as rupturas não foram conferidas"><i class="fa-solid fa-camera"></i> Fotos do promotor</span>';
    if (summary.totalItems === 0) return '<span class="status-tag ok">Sem Rupturas</span>';
    if (summary.resolvedCount === 0) return '<span class="status-tag error">Pendente</span>';
    if (summary.resolvedCount < summary.totalItems) return `<span class="status-tag warning">Parcial (${summary.resolvedCount}/${summary.totalItems})</span>`;
    return '<span class="status-tag ok">Resolvido</span>';
}

window.exportStoresCSV = function() {
    const fStores = getFilteredStoresList();
    if (fStores.length === 0) {
        alert('Não há dados para exportar com os filtros atuais.');
        return;
    }
    
    let csvContent = 'data:text/csv;charset=utf-8,\uFEFFLoja;Rede;Status Atual;Última Visita;Frequência;Rupturas (última visita)\n';
    
    const { periodStart, periodEnd } = getStoreListPeriod();
    fStores.forEach(s => {
        const periodStatus = computeStorePeriodStatus(s, periodStart, periodEnd);
        let statusStr = "Sem Visita";
        if (periodStatus === 'overdue') statusStr = "Em Atraso";
        if (periodStatus === 'visited') statusStr = "Visitada";

        let ruptureText = "Sem registro";
        const lastVisit = getStoreVisitsIndexed(s.id)[0];
        if (lastVisit) {
            if (Array.isArray(lastVisit.ruptures) && lastVisit.ruptures.length > 0) {
                ruptureText = lastVisit.ruptures.map(pid => {
                    const p = products.find(x => x.id === pid);
                    return p ? p.name : pid;
                }).join(', ');
            } else {
                ruptureText = "Nenhuma ruptura";
            }
        }
        
        csvContent += [
            s.name,
            s.network || '',
            statusStr,
            s.lastVisit ? formatDate(s.lastVisit) : 'Nunca',
            s.frequency || 1,
            `"${ruptureText}"`
        ].join(';') + '\n';
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Lojas_Hiperroll_${new Date().toLocaleDateString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

window.exportStoresPDF = function() {
    const fStores = getFilteredStoresList();
    if (fStores.length === 0) {
        alert('Não há dados para exportar com os filtros atuais.');
        return;
    }
    
    const opt = {
        margin:       [10, 10],
        filename:     `Lojas_Hiperroll_${new Date().toLocaleDateString()}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2 },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };
    
    const header = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 30px; font-family: 'Outfit', sans-serif; border-bottom: 2px solid #0047AB; padding-bottom: 15px; width: 100%; box-sizing: border-box;">
            <div style="text-align: left; flex: 1; padding-right: 20px;">
                <h1 style="color: #0047AB; margin: 0; font-size: 24px; font-weight: 700;">Hiperroll Embalagens</h1>
                <h3 style="color: #333; margin: 5px 0 0; font-size: 16px; font-weight: 600;">Relatório de Gestão de Lojas</h3>
                <p style="font-size: 11px; color: #666; margin: 6px 0 0; font-weight: 400;">Gerado em: ${new Date().toLocaleString()}</p>
            </div>
            <div style="text-align: right;">
                <div style="background: #f8f9fa; border: 1px solid #e0e0e0; padding: 10px 15px; border-radius: 6px; display: inline-block;">
                    <div style="font-size: 20px; font-weight: 700; color: #0047AB;">${fStores.length}</div>
                    <div style="font-size: 11px; color: #555; text-transform: uppercase; margin-top: 3px;">Lojas Encontradas</div>
                </div>
            </div>
        </div>
    `;
    
    let tableRows = '';
    const { periodStart, periodEnd } = getStoreListPeriod();
    fStores.forEach(s => {
        const periodStatus = computeStorePeriodStatus(s, periodStart, periodEnd);
        let statusStr = "Sem Visita";
        let statusColor = "#f39c12"; // yellow
        if (periodStatus === 'overdue') { statusStr = "Em Atraso"; statusColor = "#e74c3c"; }
        if (periodStatus === 'visited') { statusStr = "Visitada"; statusColor = "#27ae60"; }

        let ruptureText = "<span style='color:#999; font-style:italic;'>Sem registro</span>";
        const lastVisit = getStoreVisitsIndexed(s.id)[0];
        if (lastVisit) {
            if (Array.isArray(lastVisit.ruptures) && lastVisit.ruptures.length > 0) {
                const names = lastVisit.ruptures.map(pid => {
                    const p = products.find(x => x.id === pid);
                    return p ? p.name : pid;
                }).join(', ');
                ruptureText = `<span style='color:#e74c3c;'>${names}</span>`;
            } else {
                ruptureText = "<span style='color:#27ae60;'>Nenhuma ruptura</span>";
            }
        }
        
        tableRows += `
            <tr style="border-bottom: 1px solid #eee;">
                <td style="padding: 10px 8px; font-size: 12px; color: #333;"><strong>${s.name}</strong></td>
                <td style="padding: 10px 8px; font-size: 12px; color: #555;">${s.network || '-'}</td>
                <td style="padding: 10px 8px; font-size: 12px;"><span style="color: ${statusColor}; font-weight: 600;">${statusStr}</span></td>
                <td style="padding: 10px 8px; font-size: 12px; color: #555;">${s.lastVisit ? formatDate(s.lastVisit) : '-'}</td>
                <td style="padding: 10px 8px; font-size: 11px; color: #333;">${ruptureText}</td>
                <td style="padding: 10px 8px; font-size: 12px; color: #555; text-align: center;">${s.frequency || 1}x/sem</td>
            </tr>
        `;
    });
    
    const tableHtml = `
        <table style="width: 100%; border-collapse: collapse; font-family: 'Outfit', sans-serif;">
            <thead>
                <tr style="background: #f4f6f9; border-bottom: 2px solid #ddd;">
                    <th style="padding: 12px 8px; text-align: left; font-size: 12px; color: #333; text-transform: uppercase; width: 25%;">Loja</th>
                    <th style="padding: 12px 8px; text-align: left; font-size: 12px; color: #333; text-transform: uppercase; width: 15%;">Rede</th>
                    <th style="padding: 12px 8px; text-align: left; font-size: 12px; color: #333; text-transform: uppercase; width: 10%;">Status</th>
                    <th style="padding: 12px 8px; text-align: left; font-size: 12px; color: #333; text-transform: uppercase; width: 10%;">Última Visita</th>
                    <th style="padding: 12px 8px; text-align: left; font-size: 12px; color: #333; text-transform: uppercase; width: 30%;">Rupturas (Última Visita)</th>
                    <th style="padding: 12px 8px; text-align: center; font-size: 12px; color: #333; text-transform: uppercase; width: 10%;">Frequência</th>
                </tr>
            </thead>
            <tbody>
                ${tableRows}
            </tbody>
        </table>
    `;
    
    const container = document.createElement('div');
    container.innerHTML = header + tableHtml;
    container.style.padding = '20px';
    container.style.background = 'white';
    container.style.color = 'black';
    container.style.width = '297mm'; // A4 Landscape
    container.style.boxSizing = 'border-box';
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    document.body.appendChild(container);
    
    exportHtmlToPdf(container, opt);
};




