window.addEventListener('message', (event) => {
  if (event.data?.type === 'PRODUCT_INFO') {
    const { title, price, url } = event.data.data;

    document.getElementById('loader').classList.add('hidden');

    if (!title) {
      document.getElementById('error-box').classList.remove('hidden');
      return;
    }

    document.getElementById('product-box').classList.remove('hidden');
    document.getElementById('product-title').textContent = title;
    document.getElementById('detected-price').textContent = price || 'not detected';

    document.getElementById('results').classList.remove('hidden');
    fetchPrices(title, price, url);
  }
});

async function fetchPrices(title, detectedPrice, url) {
  try {
    const response = await fetch('http://localhost:8000/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, detected_price: detectedPrice, url })
    });
    const data = await response.json();
    renderPrices(data);
  } catch (err) {
    renderOfflineDemo(title, detectedPrice, url);
  }
}

function renderOfflineDemo(title, detectedPrice, url) {
  const cards = [
    { platform: 'Amazon',   price: url.includes('amazon')   ? detectedPrice : null },
    { platform: 'Flipkart', price: url.includes('flipkart') ? detectedPrice : null },
    { platform: 'Myntra',   price: url.includes('myntra')   ? detectedPrice : null },
  ];

  renderPrices({
    prices: cards,
    verdict: 'wait',
    verdict_text: 'Backend not connected',
    reason: 'Start server.py to get live cross-platform prices and AI recommendation.'
  });
}

function renderPrices(data) {
  const container = document.getElementById('price-cards');
  container.innerHTML = '';

  const validPrices = data.prices.filter(p => p.price);
  const cheapest = validPrices.reduce((a, b) => {
    const pa = parseFloat(String(a.price).replace(/[^0-9.]/g, ''));
    const pb = parseFloat(String(b.price).replace(/[^0-9.]/g, ''));
    return pa < pb ? a : b;
  }, validPrices[0]);

  data.prices.forEach(item => {
    const card = document.createElement('div');
    const isBest = cheapest && item.platform === cheapest.platform && item.price;
    card.className = 'price-card' + (isBest ? ' best' : '');

    if (item.price) {
      card.innerHTML = `
        <div>
          <div class="platform-name">${item.platform}</div>
          ${isBest ? '<span class="best-tag">Best price</span>' : ''}
        </div>
        <div class="platform-price">${item.price}</div>
      `;
    } else {
      card.innerHTML = `
        <div class="platform-name">${item.platform}</div>
        <div class="unavailable">Not found</div>
      `;
    }
    container.appendChild(card);
  });

  if (data.verdict) {
    const box = document.getElementById('verdict-box');
    box.classList.remove('hidden', 'buy', 'wait');
    box.classList.add(data.verdict === 'buy' ? 'buy' : 'wait');
    document.getElementById('verdict-text').textContent = data.verdict_text || '';
    document.getElementById('verdict-reason').textContent = data.reason || '';
  }
}

function closeSidebar() {
  window.parent.postMessage({ type: 'BESTDEAL_CLOSE' }, '*');
}