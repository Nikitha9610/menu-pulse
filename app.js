(() => {
  const $ = (selector) => document.querySelector(selector);
  const dishes = [];
  let restaurantDetails = {};
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  function toast(message) {
    const status = $('#form-status');
    status.textContent = message;
    window.setTimeout(() => { if (status.textContent === message) status.textContent = ''; }, 6000);
  }

  function dishRow(dish = {}) {
    if (dishes.length >= 8) { toast('Keep your QR menu short with up to 8 dishes.'); return; }
    dishes.push({ name: '', price: '', description: '', photo_url: '', ...dish });
    renderDishInputs();
  }

  function renderDishInputs() {
    const list = $('#dish-list');
    list.replaceChildren();
    dishes.forEach((dish, index) => {
      const row = document.createElement('div');
      row.className = 'dish-row';
      row.innerHTML = `<div class="dish-top"><input class="dish-name" aria-label="Dish ${index + 1} name" maxlength="50" placeholder="Dish name" required value="${escapeHtml(dish.name)}"><input class="dish-price" aria-label="Dish ${index + 1} price" maxlength="18" placeholder="Price" required value="${escapeHtml(dish.price)}"><button class="remove" type="button" aria-label="Remove dish">×</button></div><input class="dish-desc" aria-label="Dish ${index + 1} description" maxlength="100" placeholder="A delicious little description (optional)" value="${escapeHtml(dish.description)}"><div class="photo-tools"><input class="dish-photo-url" aria-label="Dish ${index + 1} photo URL" type="url" placeholder="Paste a public photo link (optional)" value="${escapeHtml(dish.photo_url)}"><button class="search-photo" type="button">Find a photo ↗</button></div>`;
      row.querySelector('.dish-name').oninput = (event) => { dish.name = event.target.value; };
      row.querySelector('.dish-price').oninput = (event) => { dish.price = event.target.value; };
      row.querySelector('.dish-desc').oninput = (event) => { dish.description = event.target.value; };
      row.querySelector('.dish-photo-url').oninput = (event) => { dish.photo_url = event.target.value; };
      row.querySelector('.search-photo').onclick = () => {
        const query = dish.name.trim();
        if (!query) { row.querySelector('.dish-name').focus(); toast('Type the dish name first to find a matching photo.'); return; }
        window.open(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${query} food dish`)}`, '_blank', 'noopener,noreferrer');
      };
      row.querySelector('.remove').onclick = () => { dishes.splice(index, 1); renderDishInputs(); };
      list.append(row);
    });
    $('#add-dish').disabled = dishes.length >= 8;
  }

  function readForm() {
    return {
      name: $('#restaurant').value.trim(),
      cuisine: $('#cuisine').value.trim(),
      address: $('#address').value.trim(),
      ...restaurantDetails,
      dishes: dishes.map((dish) => {
        const photo = dish.photo_url.trim();
        if (photo && !/^https?:\/\//i.test(photo)) throw new Error('Use a public image link starting with http or https.');
        return { name: dish.name.trim(), price: dish.price.trim(), description: dish.description.trim(), photo_url: photo };
      })
    };
  }

  function renderMenu(menu, publicView = false) {
    const address = menu.address ? `<p>⌖ ${escapeHtml(menu.address)}</p>` : '';
    const items = (menu.dishes || []).map((dish) => `<div class="menu-dish">${dish.photo_url ? `<img src="${escapeHtml(dish.photo_url)}" alt="${escapeHtml(dish.name)}" loading="lazy" referrerpolicy="no-referrer">` : ''}<span class="dish-meta"><strong>${escapeHtml(dish.name)}</strong><small>${escapeHtml(dish.description || 'House favorite')}</small></span><em>${escapeHtml(dish.price)}</em></div>`).join('');
    $('#preview-content').innerHTML = `<article class="preview-card"><div class="preview-head"><small>${escapeHtml(menu.cuisine || 'Our menu')}</small><h3>${escapeHtml(menu.name)}</h3>${address}<p>${escapeHtml(menu.tagline || 'Made with love, served with joy.')}</p></div><div class="preview-body"><h4>Today’s favorites</h4>${items || '<p class="hint">Your delicious dishes will appear here.</p>'}</div><form class="feedback" id="feedback-form"><h4>How was your visit?</h4><label for="feedback-rating">Your rating</label><select id="feedback-rating" required><option value="5">★★★★★ · Loved it</option><option value="4">★★★★ · Great</option><option value="3">★★★ · Good</option><option value="2">★★ · Could be better</option><option value="1">★ · Needs work</option></select><textarea id="feedback-comment" maxlength="500" placeholder="Tell us a little more (optional)"></textarea><button class="primary" type="submit">Send feedback</button><small>Your email app will open to send this to the restaurant.</small></form></article>${publicView ? '<p class="hint">This menu is included in its link. Menu Pulse does not save it to an online account.</p>' : ''}`;
    $('#feedback-form').onsubmit = (event) => {
      event.preventDefault();
      const rating = $('#feedback-rating').value;
      const comment = $('#feedback-comment').value.trim() || 'No additional comment.';
      const subject = encodeURIComponent(`Guest feedback for ${menu.name} — ${rating}/5 stars`);
      const body = encodeURIComponent(`Rating: ${rating}/5 stars\nRestaurant: ${menu.name}\n\n${comment}`);
      window.location.href = `mailto:${encodeURIComponent(menu.contact_email)}?subject=${subject}&body=${body}`;
    };
  }

  function encodeMenu(menu) {
    const bytes = new TextEncoder().encode(JSON.stringify(menu));
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function decodeMenu(encoded) {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - encoded.length % 4) % 4);
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function showPublicMenu(encoded) {
    try {
      const menu = decodeMenu(encoded);
      if (!menu.name || !Array.isArray(menu.dishes)) throw new Error('This menu link is incomplete. Ask the restaurant for a new QR code.');
      $('#builder').classList.remove('hidden');
      $('#builder').classList.add('public-layout');
      $('#builder > .panel:first-child').classList.add('hidden');
      document.querySelector('.hero').classList.add('public-hero');
      document.querySelector('.hero h1').innerHTML = `Welcome to <span class="gradient-text">${escapeHtml(menu.name)}</span>`;
      document.querySelector('.hero p').textContent = menu.tagline || 'Here are our favorites. We are glad you are here.';
      renderMenu(menu, true);
    } catch (error) {
      $('#builder').classList.remove('hidden');
      $('#builder').classList.remove('public-layout');
      $('#builder > .panel:first-child').classList.remove('hidden');
      document.querySelector('.hero h1').textContent = 'Menu link unavailable';
      document.querySelector('.hero p').textContent = error.message || 'Ask the restaurant for an updated QR code.';
      $('#preview-content').innerHTML = '';
      $('#builder').classList.remove('hidden');
    }
  }

  function makeQr(menu) {
    const encoded = encodeMenu(menu);
    const target = `${location.origin}${location.pathname}#menu=${encoded}`;
    const qrContainer = document.createElement('div');
    qrContainer.className = 'qr-panel';
    qrContainer.innerHTML = '<h3>Ready to share ✨</h3><p>Guests can scan this code to open your menu.</p><div class="qr-box" id="generated-qr"></div><div class="qr-actions"><button class="secondary" id="download-qr" type="button">Download QR</button><button class="secondary" id="copy-link" type="button">Copy menu link</button></div><div class="status" id="qr-status" role="status"></div>';
    $('#preview-content').append(qrContainer);
    try {
      new QRCode($('#generated-qr'), { text: target, width: 190, height: 190, colorDark: '#49386d', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
    } catch {
      $('#qr-status').textContent = 'This menu has too much text for one QR code. Shorten dish descriptions or remove some photo links, then try again.';
      return;
    }
    $('#download-qr').onclick = () => {
      const image = $('#generated-qr img');
      const canvas = $('#generated-qr canvas');
      const source = image?.src || canvas?.toDataURL('image/png');
      if (!source) { $('#qr-status').textContent = 'QR code is not ready yet. Try again in a moment.'; return; }
      const link = document.createElement('a');
      link.href = source;
      link.download = `${menu.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'menu'}-qr.png`;
      link.click();
    };
    $('#copy-link').onclick = async () => {
      try { await navigator.clipboard.writeText(target); $('#qr-status').textContent = 'Menu link copied!'; }
      catch { window.prompt('Copy your menu link:', target); }
    };
  }

  $('#add-dish').onclick = () => dishRow();
  $('#continue-dishes').onclick = () => {
    const required = ['#restaurant', '#address', '#contact-email'];
    const invalid = required.map((selector) => $(selector)).find((input) => !input.checkValidity());
    if (invalid) { invalid.reportValidity(); invalid.focus(); return; }
    restaurantDetails = {
      name: $('#restaurant').value.trim(), cuisine: $('#cuisine').value.trim(),
      address: $('#address').value.trim(), contact_email: $('#contact-email').value.trim(),
      tagline: $('#tagline').value.trim()
    };
    $('#restaurant-fields').classList.add('hidden');
    $('#dishes-fields').classList.remove('hidden');
    $('#step-label').textContent = 'Step 2 of 2 · Your dishes';
  };
  $('#back-restaurant').onclick = () => {
    $('#dishes-fields').classList.add('hidden');
    $('#restaurant-fields').classList.remove('hidden');
    $('#step-label').textContent = 'Step 1 of 2 · Restaurant details';
  };
  $('#menu-form').onsubmit = (event) => {
    event.preventDefault();
    if ($('#restaurant-fields').classList.contains('hidden') === false) { $('#continue-dishes').click(); return; }
    $('#form-status').textContent = '';
    try {
      if (!dishes.length) throw new Error('Add at least one dish to your menu.');
      const menu = readForm();
      renderMenu(menu);
      makeQr(menu);
    } catch (error) { toast(error.message || 'Please check your menu details.'); }
  };

  const sharedMenu = new URLSearchParams(location.hash.slice(1)).get('menu');
  if (sharedMenu) showPublicMenu(sharedMenu);
  else {
    dishRow({ name: '', price: '' });
    dishRow({ name: '', price: '' });
    renderMenu({ name: 'Your restaurant', cuisine: 'Our menu', tagline: 'Your delicious menu preview will appear here.', dishes: [] });
  }
})();
