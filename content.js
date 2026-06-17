(function () {
  if (window.__bestdealLoaded) return;
  window.__bestdealLoaded = true;

  function getProductInfo() {
    let title = '';
    let price = '';
    const url = window.location.href;

    if (url.includes('amazon.in')) {
      title = document.getElementById('productTitle')?.innerText?.trim() || '';
      price = document.querySelector('.a-price-whole')?.innerText?.trim() || '';
    } else if (url.includes('flipkart.com')) {
      title = document.querySelector('.B_NuCI')?.innerText?.trim()
           || document.querySelector('h1.yhB1nd')?.innerText?.trim() || '';
      price = document.querySelector('._30jeq3')?.innerText?.trim() || '';
    } else if (url.includes('myntra.com')) {
      title = document.querySelector('h1.pdp-title')?.innerText?.trim()
           || document.querySelector('.pdp-name')?.innerText?.trim() || '';
      price = document.querySelector('.pdp-price strong')?.innerText?.trim()
           || document.querySelector('span.pdp-mrp')?.innerText?.trim() || '';
    }

    return { title, price, url };
  }

  function injectSidebar() {
    if (document.getElementById('bestdeal-sidebar')) return;
    const iframe = document.createElement('iframe');
    iframe.id = 'bestdeal-sidebar';
    iframe.src = chrome.runtime.getURL('sidebar.html');
    iframe.style.cssText = `
      position: fixed;
      top: 0;
      right: -420px;
      width: 400px;
      height: 100vh;
      border: none;
      z-index: 2147483647;
      transition: right 0.3s ease;
      box-shadow: -4px 0 24px rgba(0,0,0,0.2);
    `;
    document.body.appendChild(iframe);

    setTimeout(() => {
      iframe.style.right = '0px';
    }, 100);

    iframe.addEventListener('load', () => {
      const info = getProductInfo();
      iframe.contentWindow.postMessage({ type: 'PRODUCT_INFO', data: info }, '*');
    });
  }

  window.addEventListener('bestdeal-open', injectSidebar);

  const info = getProductInfo();
  if (info.title) {
    setTimeout(injectSidebar, 1500);
  }
})();