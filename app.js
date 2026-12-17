(async () => {
  const $ = (selector) => document.querySelector(selector);
  const supabaseConfig = window.MENU_PULSE_SUPABASE || {};
  const authClient = window.supabase?.createClient && supabaseConfig.url && supabaseConfig.publishableKey
    ? window.supabase.createClient(supabaseConfig.url, supabaseConfig.publishableKey)
    : null;
  const dishes = [];
  let restaurantDetails = {};
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  function toast(message) {
    const status = $('#form-status');
    status.textContent = message;
    window.setTimeout(() => { if (status.textContent === message) status.textContent = ''; }, 6000);
  }

  function showOwnerApp() {
    $('#login-gate').classList.add('hidden');
    $('#site-content').classList.remove('hidden');
  }

  function showLogin() {
    $('#site-content').classList.add('hidden');
    $('#login-gate').classList.remove('hidden');
  }

  let authMode = 'signin';
  $('#switch-auth-mode').onclick = () => {
    authMode = authMode === 'signin' ? 'signup' : 'signin';
    $('#login-title').textContent = authMode === 'signin' ? 'Welcome back' : 'Create your account';
    $('#login-intro').textContent = authMode === 'signin' ? 'Sign in to create and share a beautiful menu for your restaurant.' : 'Create an account to start building your restaurant menu.';
    $('#auth-submit').textContent = authMode === 'signin' ? 'Sign in →' : 'Create account →';
    $('#login-password').autocomplete = authMode === 'signin' ? 'current-password' : 'new-password';
    $('#switch-auth-mode').textContent = authMode === 'signin' ? 'New to Menu Pulse? Create an account' : 'Already have an account? Sign in';
    $('#forgot-password').classList.toggle('hidden', authMode !== 'signin');
  };

  $('#auth-form').onsubmit = async (event) => {
    event.preventDefault();
    const status = $('#login-status');
    status.textContent = '';
    const button = $('#auth-submit');
    button.disabled = true;
    try {
      if (!authClient) throw new Error('Sign-in is not connected. Please try again later.');
      const email = $('#login-email').value.trim();
      const password = $('#login-password').value;
      if (authMode === 'signin') {
        const { error } = await authClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        showOwnerApp();
      } else {
        const { data, error } = await authClient.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (!data.session) {
          status.textContent = 'Check your email to confirm your account, then sign in. If you see an email limit message, wait before requesting another email.';
          return;
        }
        showOwnerApp();
      }
    } catch (error) {
      const code = String(error?.code || '').toLowerCase();
      const message = String(error?.message || '').toLowerCase();
      status.textContent = code.includes('over_email_send_rate_limit') || message.includes('email rate limit exceeded')
        ? 'Supabase has temporarily limited confirmation emails. Wait before trying again.'
        : authMode === 'signin' && (message.includes('invalid login credentials') || code.includes('invalid_credentials'))
          ? 'Email or password is incorrect. Check your details or reset your password.'
          : error.message || 'Could not continue. Check your connection and try again.';
    } finally { button.disabled = false; }
  };

  $('#forgot-password').onclick = async () => {
    const email = $('#login-email').value.trim();
    if (!email) { $('#login-email').focus(); $('#login-status').textContent = 'Enter your email address first.'; return; }
    try {
      const { error } = await authClient.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
      if (error) throw error;
      $('#login-status').textContent = 'If an account exists for that email, a reset link has been sent.';
    } catch (error) { $('#login-status').textContent = error.message || 'Could not send the reset email.'; }
  };
  let passwordRecovery = false;
  if (authClient) authClient.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      passwordRecovery = true;
      $('#auth-form').classList.add('hidden');
      $('#switch-auth-mode').classList.add('hidden');
      $('#forgot-password').classList.add('hidden');
      $('#password-reset-form').classList.remove('hidden');
      $('#login-title').textContent = 'Choose a new password';
      $('#login-intro').textContent = 'Set a new password for your Menu Pulse account.';
      showLogin();
    }
  });
  $('#password-reset-form').onsubmit = async (event) => {
    event.preventDefault();
    const password = $('#new-password').value;
    if (password !== $('#confirm-password').value) { $('#login-status').textContent = 'The passwords do not match.'; return; }
    const { error } = await authClient.auth.updateUser({ password });
    if (error) { $('#login-status').textContent = error.message || 'Could not update your password.'; return; }
    $('#login-status').textContent = 'Password updated. You are signed in.';
    passwordRecovery = false;
    showOwnerApp();
  };
  $('#sign-out').onclick = async () => { if (authClient) await authClient.auth.signOut(); showLogin(); };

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
  dishRow({ name: '', price: '' });
  dishRow({ name: '', price: '' });
  renderMenu({ name: 'Your restaurant', cuisine: 'Our menu', tagline: 'Your delicious menu preview will appear here.', dishes: [] });
  if (sharedMenu) {
    showOwnerApp();
    showPublicMenu(sharedMenu);
  } else if (authClient) {
    const { data: sessionData } = await authClient.auth.getSession();
    if (sessionData.session?.user && !passwordRecovery) showOwnerApp();
    else showLogin();
  } else {
    showLogin();
    $('#login-status').textContent = 'Sign-in is not connected. Refresh the page or contact the site owner.';
  }
})();
