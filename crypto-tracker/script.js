/**
 * The Ledger — a small crypto price tracker built on the free CoinGecko API.
 *
 * Features:
 *  - Headline cards for Bitcoin & Ethereum (price, 24h change, market cap, 24h hi/lo)
 *  - A market ledger table of the top coins, filterable by name/symbol
 *  - INR / USD currency switching, applied everywhere at once
 *  - A favourites watchlist persisted in localStorage
 *  - A scrolling ticker tape headline strip
 *  - Auto-refresh every 60s (CoinGecko free tier is rate-limited, so we
 *    poll gently rather than on every interaction)
 */

const API_BASE = 'https://api.coingecko.com/api/v3';
const HEADLINE_IDS = ['bitcoin', 'ethereum'];
const MARKET_COUNT = 50; // top N coins shown in the ledger table
const REFRESH_MS = 60_000;
const FAVOURITES_KEY = 'ledger:favourites';
const CURRENCY_KEY = 'ledger:currency';

const state = {
  currency: localStorage.getItem(CURRENCY_KEY) || 'usd',
  favourites: loadFavourites(),
  markets: [],       // full list from /coins/markets
  searchTerm: '',
  refreshTimer: null,
};

const el = {
  currencyButtons: document.querySelectorAll('.cur-btn'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  headlineGrid: document.getElementById('headlineGrid'),
  favGrid: document.getElementById('favGrid'),
  favEmpty: document.getElementById('favEmpty'),
  favCount: document.getElementById('favCount'),
  ledgerBody: document.getElementById('ledgerBody'),
  searchInput: document.getElementById('searchInput'),
  tapeTrack: document.getElementById('tapeTrack'),
  headlineCardTemplate: document.getElementById('headlineCardTemplate'),
};

const currencySymbol = () => (state.currency === 'inr' ? '₹' : '$');

function loadFavourites() {
  try {
    const raw = localStorage.getItem(FAVOURITES_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set(['bitcoin', 'ethereum']);
  } catch {
    return new Set(['bitcoin', 'ethereum']);
  }
}

function saveFavourites() {
  localStorage.setItem(FAVOURITES_KEY, JSON.stringify([...state.favourites]));
}

function toggleFavourite(id) {
  if (state.favourites.has(id)) {
    state.favourites.delete(id);
  } else {
    state.favourites.add(id);
  }
  saveFavourites();
  renderAll();
}

function formatPrice(value) {
  if (value == null) return '—';
  const opts = value < 1
    ? { minimumFractionDigits: 4, maximumFractionDigits: 6 }
    : { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return currencySymbol() + Number(value).toLocaleString('en-US', opts);
}

function formatCompact(value) {
  if (value == null) return '—';
  return currencySymbol() + Number(value).toLocaleString('en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
  });
}

function formatChange(value) {
  if (value == null) return { text: '—', cls: '' };
  const rounded = value.toFixed(2);
  const sign = value > 0 ? '▲ +' : value < 0 ? '▼ ' : '· ';
  return {
    text: `${sign}${rounded}%`,
    cls: value > 0 ? 'up' : value < 0 ? 'down' : '',
  };
}

function setStatus(mode, text) {
  el.statusDot.className = 'dot' + (mode === 'live' ? ' live' : mode === 'error' ? ' error' : '');
  el.statusText.textContent = text;
}

async function fetchMarkets() {
  const url = `${API_BASE}/coins/markets?vs_currency=${state.currency}&order=market_cap_desc&per_page=${MARKET_COUNT}&page=1&price_change_percentage=24h&sparkline=false`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`CoinGecko responded ${res.status}`);
  return res.json();
}

async function refresh() {
  setStatus('loading', 'Refreshing…');
  try {
    const markets = await fetchMarkets();
    state.markets = markets;
    setStatus('live', `Live · updated ${new Date().toLocaleTimeString()}`);
    renderAll();
  } catch (err) {
    console.error(err);
    setStatus('error', 'Could not reach CoinGecko — retrying shortly');
    el.ledgerBody.innerHTML = `<tr><td colspan="6" class="error-row">Failed to load market data. Check your connection — this page will retry automatically.</td></tr>`;
  }
}

function renderAll() {
  renderTape();
  renderHeadline();
  renderFavourites();
  renderLedger();
}

function renderTape() {
  if (!state.markets.length) return;
  const items = state.markets.slice(0, 15).map((c) => {
    const chg = formatChange(c.price_change_percentage_24h);
    const cls = chg.cls === 'up' ? 'up' : chg.cls === 'down' ? 'down' : '';
    return `<span class="tape-item">${c.symbol.toUpperCase()} ${formatPrice(c.current_price)} <span class="${cls}">${chg.text}</span></span>`;
  });
  // duplicate the list so the CSS animation (translateX -50%) loops seamlessly
  el.tapeTrack.innerHTML = items.join('') + items.join('');
}

function renderHeadline() {
  const coins = state.markets.filter((c) => HEADLINE_IDS.includes(c.id));
  el.headlineGrid.innerHTML = '';
  if (!coins.length) return;

  coins.sort((a, b) => HEADLINE_IDS.indexOf(a.id) - HEADLINE_IDS.indexOf(b.id));

  coins.forEach((c) => {
    const node = el.headlineCardTemplate.content.cloneNode(true);
    const card = node.querySelector('.headline-card');
    card.querySelector('.coin-icon').src = c.image;
    card.querySelector('.coin-icon').alt = c.name;
    card.querySelector('.coin-name').textContent = c.name;
    card.querySelector('.coin-symbol').textContent = c.symbol.toUpperCase();
    card.querySelector('.coin-price').textContent = formatPrice(c.current_price);

    const chg = formatChange(c.price_change_percentage_24h);
    const chgEl = card.querySelector('.coin-change');
    chgEl.textContent = chg.text + ' past 24h';
    chgEl.className = 'coin-change ' + chg.cls;

    card.querySelector('.coin-cap').textContent = formatCompact(c.market_cap);
    card.querySelector('.coin-hilo').textContent =
      `${formatPrice(c.high_24h)} / ${formatPrice(c.low_24h)}`;

    const starBtn = card.querySelector('.star-btn');
    const isFav = state.favourites.has(c.id);
    starBtn.textContent = isFav ? '★' : '☆';
    starBtn.setAttribute('aria-pressed', String(isFav));
    starBtn.addEventListener('click', () => toggleFavourite(c.id));

    el.headlineGrid.appendChild(node);
  });
}

function renderFavourites() {
  const favCoins = state.markets.filter((c) => state.favourites.has(c.id));
  el.favCount.textContent = `${state.favourites.size} pinned`;
  el.favGrid.innerHTML = '';

  if (!favCoins.length) {
    el.favGrid.appendChild(el.favEmpty);
    return;
  }

  favCoins.forEach((c) => {
    const card = document.createElement('article');
    card.className = 'fav-card';
    const chg = formatChange(c.price_change_percentage_24h);
    card.innerHTML = `
      <div class="headline-card-top">
        <img class="coin-icon" src="${c.image}" alt="" width="28" height="28">
        <div>
          <h3 class="coin-name">${c.name}</h3>
          <span class="coin-symbol">${c.symbol.toUpperCase()}</span>
        </div>
        <button class="star-btn" type="button" aria-pressed="true" title="Remove from watchlist">★</button>
      </div>
      <p class="coin-price">${formatPrice(c.current_price)}</p>
      <p class="coin-change ${chg.cls}">${chg.text} past 24h</p>
      <dl class="coin-meta">
        <div><dt>Market Cap</dt><dd>${formatCompact(c.market_cap)}</dd></div>
        <div><dt>Rank</dt><dd>#${c.market_cap_rank ?? '—'}</dd></div>
      </dl>
    `;
    card.querySelector('.star-btn').addEventListener('click', () => toggleFavourite(c.id));
    el.favGrid.appendChild(card);
  });
}

function renderLedger() {
  const term = state.searchTerm.trim().toLowerCase();
  const rows = state.markets.filter((c) =>
    !term || c.name.toLowerCase().includes(term) || c.symbol.toLowerCase().includes(term)
  );

  if (!rows.length) {
    el.ledgerBody.innerHTML = `<tr><td colspan="6" class="loading-row">No coins match "${state.searchTerm}".</td></tr>`;
    return;
  }

  el.ledgerBody.innerHTML = rows.map((c) => {
    const chg = formatChange(c.price_change_percentage_24h);
    const chgClass = chg.cls === 'up' ? 'change-up' : chg.cls === 'down' ? 'change-down' : '';
    const isFav = state.favourites.has(c.id);
    return `
      <tr>
        <td class="col-star"><button class="row-star" data-id="${c.id}" aria-pressed="${isFav}" title="Toggle watchlist">${isFav ? '★' : '☆'}</button></td>
        <td class="col-rank">${c.market_cap_rank ?? '—'}</td>
        <td class="col-name">
          <div class="name-cell">
            <img src="${c.image}" alt="" width="20" height="20">
            <span>${c.name}</span>
            <span class="sym">${c.symbol.toUpperCase()}</span>
          </div>
        </td>
        <td class="col-price">${formatPrice(c.current_price)}</td>
        <td class="col-change ${chgClass}">${chg.text}</td>
        <td class="col-cap">${formatCompact(c.market_cap)}</td>
      </tr>
    `;
  }).join('');

  el.ledgerBody.querySelectorAll('.row-star').forEach((btn) => {
    btn.addEventListener('click', () => toggleFavourite(btn.dataset.id));
  });
}

function bindEvents() {
  el.currencyButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const currency = btn.dataset.currency;
      if (currency === state.currency) return;
      state.currency = currency;
      localStorage.setItem(CURRENCY_KEY, currency);
      el.currencyButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
      refresh();
    });
  });

  let debounceTimer;
  el.searchInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.searchTerm = e.target.value;
      renderLedger();
    }, 150);
  });
}

function startAutoRefresh() {
  if (state.refreshTimer) clearInterval(state.refreshTimer);
  state.refreshTimer = setInterval(refresh, REFRESH_MS);
}

function init() {
  el.currencyButtons.forEach((b) => b.classList.toggle('is-active', b.dataset.currency === state.currency));
  bindEvents();
  refresh();
  startAutoRefresh();
}

init();
