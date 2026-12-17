(async () => {
  const $ = (selector) => document.querySelector(selector);
  const sections = ['auth', 'reset-password', 'setup', 'dishes', 'result'];
  const config = window.MENU_PULSE_SUPABASE || {};
  const configured = Boolean(window.supabase?.createClient && config.url && config.publishableKey);
  const client = configured ? window.supabase.createClient(config.url, config.publishableKey) : null;
  const photoBucket = 'menu-photos';
  let mode = 'signup';
  let user = null;
  let menu = null;
  let data = {};
  let dishes = [{ name: '', price: '', photo_url: '' }, { name: '', price: '', photo_url: '' }, { name: '', price: '', photo_url: '' }];

  function show(section) {
    sections.forEach((id) => $('#' + id)?.classList.toggle('hidden', id !== section));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function toast(message) {
    const node = $('#toast');
    node.textContent = message;
    node.classList.add('show');
    window.setTimeout(() => node.classList.remove('show'), 3200);
  }

  function authErrorMessage(error) {
    const message = String(error?.message || '').toLowerCase();
    const code = String(error?.code || '').toLowerCase();
    if (code === 'over_email_send_rate_limit' || message.includes('email rate limit exceeded') || message.includes('over_email_send_rate_limit')) {
      return 'Supabase has temporarily limited confirmation and reset emails for this project. Wait before trying again. The project owner can enable custom SMTP to support more emails.';
    }
    if (code === 'email_address_not_authorized' || message.includes('email address not authorized')) {
      return 'Supabase’s built-in email sender only sends to project team addresses. The project owner needs to configure custom SMTP for public sign-ups.';
    }
    return error?.message || 'Could not continue. Check your connection and try again.';
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[character]));
  }

  function setMode() {
    const signup = mode === 'signup';
    $('#auth-title').textContent = signup ? 'Welcome to Menu Pulse' : 'Welcome back';
    $('#auth-intro').textContent = signup
      ? 'Create your free account and give your guests a menu worth scanning.'
      : 'Sign in to keep creating lovely menus for your guests.';
    $('#auth-submit').innerHTML = signup
      ? 'Create my free account <span aria-hidden="true">→</span>'
      : 'Sign in <span aria-hidden="true">→</span>';
    $('#switch-copy').textContent = signup ? 'Already have an account?' : 'New to Menu Pulse?';
    $('#switch-mode').textContent = signup ? 'Sign in' : 'Create account';
    $('#password').autocomplete = signup ? 'new-password' : 'current-password';
    $('#forgot-password').classList.toggle('hidden', signup);
  }

  function showSetupInstructions() {
    $('#connection-notice').innerHTML = '<b>Sign-up is not available yet because Supabase is not connected.</b> That is why this page cannot continue to the restaurant and dishes steps. Create a Supabase project, run <b>supabase-schema.sql</b> in its SQL Editor, then add its Project URL and publishable key to <b>supabase-config.js</b>. Only the public publishable key belongs in this browser app.';
    $('#connection-notice').classList.remove('hidden');
    $('#auth-form').classList.add('hidden');
    document.querySelector('.switch').classList.add('hidden');
  }

  function setRestaurantFields() {
    $('#restaurant').value = data.name || '';
    $('#cuisine').value = data.cuisine || '';
    $('#location').value = data.address || '';
    $('#contact-email').value = data.contact_email || '';
    $('#tagline').value = data.tagline || '';
  }

  async function loadOwnerMenu() {
    const { data: found, error } = await client
      .from('restaurant_menus')
      .select('*')
      .eq('owner_id', user.id)
      .maybeSingle();
    if (error) throw error;
    menu = found;
    data = found ? { ...found } : {};
    dishes = found ? [] : [{ name: '', price: '', photo_url: '' }, { name: '', price: '', photo_url: '' }, { name: '', price: '', photo_url: '' }];
    if (found) {
      const { data: items, error: itemsError } = await client
        .from('menu_items')
        .select('*')
        .eq('menu_id', found.id)
        .order('sort_order', { ascending: true });
      if (itemsError) throw itemsError;
      dishes = (items || []).map((item) => ({ ...item, photoFile: null }));
    }
    setRestaurantFields();
    show('setup');
  }

  $('#switch-mode').onclick = () => {
    mode = mode === 'signup' ? 'signin' : 'signup';
    setMode();
  };

  $('#forgot-password').onclick = async () => {
    const email = $('#email').value.trim();
    if (!email) { $('#email').focus(); toast('Enter your email address first.'); return; }
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}${window.location.pathname}?reset-password=true`
    });
    if (error) toast(authErrorMessage(error));
    else toast('If an account exists for this email, a password reset link is on its way.');
  };

  $('#reset-password-form').onsubmit = async (event) => {
    event.preventDefault();
    const password = $('#new-password').value;
    if (password !== $('#confirm-password').value) { toast('The passwords do not match.'); return; }
    const button = $('#reset-password-submit');
    button.disabled = true;
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      const { data: sessionData } = await client.auth.getSession();
      user = sessionData.session?.user || null;
      history.replaceState({}, document.title, window.location.pathname);
      toast('Password updated. You are signed in.');
      await loadOwnerMenu();
    } catch (error) {
      toast(error.message || 'This reset link is invalid or expired. Request a new one.');
    } finally { button.disabled = false; }
  };

  $('#auth-form').onsubmit = async (event) => {
    event.preventDefault();
    const email = $('#email').value.trim();
    const password = $('#password').value;
    const submit = $('#auth-submit');
    submit.disabled = true;
    try {
      if (mode === 'signup') {
        const { data: result, error } = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin }
        });
        if (error) throw error;
        if (!result.session) {
          toast('Check your email to confirm. If you already have an account, sign in or use Forgot password.');
          mode = 'signin';
          setMode();
          return;
        }
        user = result.user;
      } else {
        const { data: result, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        user = result.user;
      }
      await loadOwnerMenu();
    } catch (error) {
      const message = String(error.message || '').toLowerCase();
      if (mode === 'signin' && (message.includes('invalid login credentials') || message.includes('email not confirmed'))) {
        toast(message.includes('email not confirmed')
          ? 'Confirm your email from the link we sent, then sign in.'
          : 'Email or password is incorrect. Confirm your email or use Forgot password.');
      } else if (mode === 'signup' && (message.includes('already registered') || message.includes('already been registered'))) {
        mode = 'signin'; setMode();
        toast('Try signing in, or use Forgot password if you need to reset it.');
      } else toast(authErrorMessage(error));
    } finally {
      submit.disabled = false;
    }
  };

  async function signOut() {
    if (client) await client.auth.signOut();
    user = null;
    menu = null;
    data = {};
    show('auth');
  }
  $('#sign-out-setup').onclick = signOut;
  $('#sign-out-result').onclick = signOut;

  $('#back-auth').onclick = () => show('auth');
  $('#back-restaurant').onclick = () => show('setup');
  $('#restaurant-form').onsubmit = (event) => {
    event.preventDefault();
    data = {
      ...data,
      name: $('#restaurant').value.trim(),
      cuisine: $('#cuisine').value.trim(),
      address: $('#location').value.trim(),
      contact_email: $('#contact-email').value.trim(),
      tagline: $('#tagline').value.trim()
    };
    if (!dishes.length) dishes = [{ name: '', price: '', photo_url: '' }];
    renderInputs();
    show('dishes');
  };

  function renderInputs() {
    const list = $('#dish-list');
    list.innerHTML = '';
    dishes.forEach((dish, index) => {
      const row = document.createElement('div');
      row.className = 'dish-row';
      row.innerHTML = `<div class="dish-fields"><input class="dish-name" aria-label="Dish ${index + 1} name" placeholder="Dish name" value="${escapeHtml(dish.name)}" required><button type="button" class="image-search">Search photos ↗</button></div><input class="dish-price" aria-label="Dish ${index + 1} price" placeholder="Price" value="${escapeHtml(dish.price)}" required><div class="dish-fields"><input class="dish-file" aria-label="Dish ${index + 1} upload photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif"><div class="image-status">${dish.photoFile || dish.photo_url ? 'Photo selected ✓' : 'Choose a photo to upload'}</div></div><button type="button" class="remove" aria-label="Remove dish">×</button>`;
      const nameInput = row.querySelector('.dish-name');
      const priceInput = row.querySelector('.dish-price');
      nameInput.oninput = (event) => { dish.name = event.target.value; };
      priceInput.oninput = (event) => { dish.price = event.target.value; };
      row.querySelector('.dish-file').onchange = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) { toast('Choose an image file.'); return; }
        dish.photoFile = file;
        row.querySelector('.image-status').textContent = 'Photo selected ✓';
      };
      row.querySelector('.image-search').onclick = () => {
        const term = dish.name.trim();
        if (!term) { nameInput.focus(); toast('Enter a dish name first.'); return; }
        window.open('https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(term + ' food dish'), '_blank', 'noopener');
      };
      row.querySelector('.remove').onclick = () => {
        dishes.splice(index, 1);
        if (!dishes.length) dishes.push({ name: '', price: '', photo_url: '' });
        renderInputs();
      };
      list.append(row);
    });
  }

  $('#add-dish').onclick = () => {
    dishes.push({ name: '', price: '', photo_url: '', photoFile: null });
    renderInputs();
    $('#dish-list').lastElementChild?.querySelector('.dish-name')?.focus();
  };

  function fileExtension(file) {
    const extension = file.name.split('.').pop().toLowerCase();
    return ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(extension) ? extension : 'jpg';
  }

  async function saveMenu() {
    if (!client || !user) throw new Error('Sign in to save your menu.');
    const slug = menu?.slug || `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${crypto.randomUUID().slice(0, 8)}`;
    const record = {
      owner_id: user.id,
      slug,
      name: data.name,
      cuisine: data.cuisine || null,
      address: data.address || null,
      contact_email: data.contact_email || null,
      tagline: data.tagline || null,
      is_public: true
    };
    const { data: savedMenu, error: menuError } = await client
      .from('restaurant_menus')
      .upsert(record, { onConflict: 'owner_id' })
      .select()
      .single();
    if (menuError) throw menuError;
    menu = savedMenu;

    const savedItems = [];
    for (let index = 0; index < dishes.length; index += 1) {
      const dish = dishes[index];
      let photoUrl = dish.photo_url || null;
      if (dish.photoFile) {
        const path = `${user.id}/${menu.id}/${crypto.randomUUID()}.${fileExtension(dish.photoFile)}`;
        const { error: uploadError } = await client.storage.from(photoBucket).upload(path, dish.photoFile, {
          contentType: dish.photoFile.type,
          upsert: false
        });
        if (uploadError) throw uploadError;
        photoUrl = client.storage.from(photoBucket).getPublicUrl(path).data.publicUrl;
      }
      savedItems.push({
        menu_id: menu.id,
        name: dish.name.trim(),
        price: dish.price.trim(),
        photo_url: photoUrl,
        sort_order: index
      });
    }
    const { error: deleteError } = await client.from('menu_items').delete().eq('menu_id', menu.id);
    if (deleteError) throw deleteError;
    if (savedItems.length) {
      const { error: itemsError } = await client.from('menu_items').insert(savedItems);
      if (itemsError) throw itemsError;
    }
    dishes = savedItems.map((item) => ({ ...item, photoFile: null }));
    data = { ...data, ...savedMenu, dishes };
  }

  $('#dish-form').onsubmit = async (event) => {
    event.preventDefault();
    if (dishes.some((dish) => !dish.name.trim() || !dish.price.trim())) {
      toast('Add a name and price for each dish.');
      return;
    }
    const button = $('#dish-form button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Saving your menu…';
    try {
      await saveMenu();
      renderPreview(data, dishes);
      makeQR();
      await loadFeedback();
      show('result');
    } catch (error) {
      toast(error.message || 'Could not save your menu. Check the Supabase setup.');
    } finally {
      button.disabled = false;
      button.innerHTML = 'Make my QR menu <span aria-hidden="true">→</span>';
    }
  };

  function renderPreview(restaurant, items) {
    const dishMarkup = items.map((dish) => `<div class="dish">${dish.photo_url ? `<img class="dish-photo" src="${escapeHtml(dish.photo_url)}" alt="${escapeHtml(dish.name)}" loading="lazy">` : ''}<span style="flex:1"><strong>${escapeHtml(dish.name)}</strong><small>House favorite</small></span><em>${escapeHtml(dish.price)}</em></div>`).join('');
    const address = restaurant.address ? `<p class="address">⌖ ${escapeHtml(restaurant.address)}</p>` : '';
    $('#menu-preview').innerHTML = `<div class="preview-head"><div class="eyebrow">${escapeHtml(restaurant.cuisine || 'Our menu')}</div><h3>${escapeHtml(restaurant.name)}</h3>${address}<p>${escapeHtml(restaurant.tagline || 'Made with love, served with joy.')}</p></div><div class="preview-body"><h4>Today’s favorites</h4>${dishMarkup}</div><form class="feedback" id="feedback-form"><h4>How was your visit?</h4><input name="customer" maxlength="80" placeholder="Your name (optional)"><select name="rating" aria-label="Rating"><option value="5">★★★★★ · Loved it</option><option value="4">★★★★ · Great</option><option value="3">★★★ · Good</option><option value="2">★★ · Could be better</option><option value="1">★ · Needs work</option></select><textarea name="comment" maxlength="2000" placeholder="Share a note with the restaurant…" required></textarea><button class="primary" type="submit">Send feedback</button><small id="feedback-status">Your feedback is saved for the restaurant.</small></form>`;
    $('#feedback-form').onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const status = $('#feedback-status');
      const values = new FormData(form);
      status.textContent = 'Sending…';
      const { error } = await client.from('menu_feedback').insert({
        menu_id: restaurant.id,
        customer_name: String(values.get('customer') || '').trim() || null,
        rating: Number(values.get('rating')),
        comment: String(values.get('comment') || '').trim()
      });
      if (error) { status.textContent = 'Could not save feedback. Please try again.'; return; }
      form.reset();
      status.textContent = 'Thank you! Your feedback was sent to the restaurant.';
    };
  }

  function makeQR() {
    const target = `${location.origin}${location.pathname}#menu=${encodeURIComponent(menu.slug)}`;
    $('#qr-code').innerHTML = '';
    if (window.QRCode) {
      new QRCode($('#qr-code'), { text: target, width: 190, height: 190, colorDark: '#49386d', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.H });
    }
    $('#qr-note').textContent = 'Scan to open the live menu and send feedback.';
    $('#copy-link').dataset.link = target;
  }

  async function loadFeedback() {
    const { data: feedback, error } = await client.from('menu_feedback')
      .select('customer_name,rating,comment,created_at')
      .eq('menu_id', menu.id)
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) { $('#feedback-list').textContent = 'Feedback will appear here after the SQL setup is applied.'; return; }
    $('#feedback-list').innerHTML = feedback.length
      ? feedback.map((item) => `<article><b>${'★'.repeat(item.rating)}${'☆'.repeat(5 - item.rating)}</b> · ${escapeHtml(item.customer_name || 'Guest')}<p>${escapeHtml(item.comment)}</p><small>${new Date(item.created_at).toLocaleString()}</small></article>`).join('')
      : 'No feedback yet. It will appear here after guests send it.';
  }

  async function loadPublicMenu(slug) {
    const card = document.querySelector('.card');
    card.innerHTML = '<section><div class="step-label">A little something delicious</div><p class="intro" id="public-status">Loading menu…</p><div class="preview-shell hidden" id="menu-preview"></div></section>';
    if (!client) { $('#public-status').textContent = 'This menu service is being configured. Please try again later.'; return; }
    const { data: restaurant, error } = await client.from('restaurant_menus')
      .select('*').eq('slug', slug).eq('is_public', true).maybeSingle();
    if (error || !restaurant) { $('#public-status').textContent = 'We couldn’t find this menu. Ask the restaurant for an updated QR code.'; return; }
    const { data: items, error: itemError } = await client.from('menu_items')
      .select('*').eq('menu_id', restaurant.id).order('sort_order', { ascending: true });
    if (itemError) { $('#public-status').textContent = 'This menu is temporarily unavailable.'; return; }
    $('#public-status').remove();
    $('#menu-preview').classList.remove('hidden');
    renderPreview(restaurant, items || []);
  }

  $('#download-qr').onclick = () => {
    const image = $('#qr-code img');
    const canvas = $('#qr-code canvas');
    const url = image?.src || canvas?.toDataURL('image/png');
    if (!url) { toast('QR code is still loading.'); return; }
    const link = document.createElement('a');
    link.href = url;
    link.download = (data.name || 'menu-pulse-menu').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-qr.png';
    link.click();
  };

  $('#copy-link').onclick = async () => {
    const link = $('#copy-link').dataset.link;
    try { await navigator.clipboard.writeText(link); toast('Menu link copied!'); }
    catch { prompt('Copy your menu link:', link); }
  };
  $('#edit-menu').onclick = () => show('setup');

  const requestedSlug = new URLSearchParams(location.hash.slice(1)).get('menu');
  if (requestedSlug) {
    loadPublicMenu(requestedSlug);
    return;
  }
  if (!client) {
    showSetupInstructions();
    return;
  }
  setMode();
  const isPasswordReset = new URLSearchParams(location.search).get('reset-password') === 'true';
  const { data: sessionResult } = await client.auth.getSession();
  if (isPasswordReset) {
    if (sessionResult.session?.user) show('reset-password');
    else { show('auth'); toast('Reset link expired or invalid. Request a new password reset email.'); }
  } else if (sessionResult.session?.user) {
    user = sessionResult.session.user;
    try { await loadOwnerMenu(); }
    catch (error) { toast(error.message || 'Could not load your saved menu.'); }
  } else {
    show('auth');
  }
})();
