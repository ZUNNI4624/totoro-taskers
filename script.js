/* =============================================================
  Totoro Taskers booking flow and UI logic
  ============================================================= */

'use strict';

/* Build the feedback modal once and inject its styles dynamically */
function injectFeedbackModal() {
  if (document.getElementById('feedbackModal')) return;
  const style = document.createElement('style');
  style.textContent = `
    .feedback-modal {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(4px);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      visibility: hidden;
      opacity: 0;
      transition: visibility 0.2s, opacity 0.2s;
    }
    .feedback-modal.show { visibility: visible; opacity: 1; }
    .feedback-modal-content {
      background: var(--bg-card, #fffef7);
      border-radius: 22px;
      max-width: 450px;
      width: 90%;
      padding: 2rem;
      text-align: center;
      box-shadow: 0 8px 32px rgba(0,0,0,0.2);
      border: 1px solid var(--border-color, #d4dbc8);
    }
    .feedback-modal-content h3 {
      font-family: var(--font-display, 'Nunito', sans-serif);
      color: var(--green-deep, #3d6b30);
      margin-bottom: 1rem;
    }
    .stars-input {
      display: flex;
      justify-content: center;
      gap: 0.5rem;
      margin: 1rem 0;
      font-size: 2rem;
      cursor: pointer;
    }
    .stars-input span { color: #d4a843; transition: transform 0.1s; }
    .stars-input span:hover, .stars-input span.active { transform: scale(1.2); text-shadow: 0 0 4px #d4a843; }
    .feedback-modal-content textarea {
      width: 100%;
      padding: 0.7rem;
      border-radius: 14px;
      border: 1px solid var(--border-color, #d4dbc8);
      background: var(--bg-input, white);
      font-family: var(--font-body, 'Lora', serif);
      margin: 1rem 0;
      resize: vertical;
    }
    .feedback-buttons { display: flex; gap: 1rem; justify-content: center; }
    .feedback-buttons .totoro-btn { flex: 1; }
    body.dark-mode .feedback-modal-content {
      background: var(--bg-card, #1e2816);
      color: var(--text-primary, #e8f0e0);
    }
    .cancel-booking-btn {
      background: transparent;
      border: 1px solid #c4a47a;
      color: #8b6946;
      border-radius: 40px;
      padding: 0.2rem 0.8rem;
      font-size: 0.7rem;
      cursor: pointer;
      transition: all 0.2s;
    }
    .cancel-booking-btn:hover { background: rgba(139,105,70,0.1); }
    body.dark-mode .cancel-booking-btn {
      border-color: #c4a47a;
      color: #e0c8a0;
    }
    .booking-status-badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 40px;
      font-size: 0.7rem;
      font-weight: bold;
      background: rgba(90,143,76,0.15);
      color: #3d6b30;
    }
    .booking-status-badge.completed { background: rgba(90,143,76,0.25); color: #2c5a2e; }
    .booking-status-badge.pending { background: rgba(212,168,67,0.15); color: #8a6e20; }
  `;
  document.head.appendChild(style);
  const modal = document.createElement('div');
  modal.id = 'feedbackModal';
  modal.className = 'feedback-modal';
  modal.innerHTML = `
    <div class="feedback-modal-content">
      <h3>Rate your service</h3>
      <div class="stars-input" id="feedbackStars">
        <span data-value="1">☆</span><span data-value="2">☆</span><span data-value="3">☆</span>
        <span data-value="4">☆</span><span data-value="5">☆</span>
      </div>
      <textarea id="feedbackComment" placeholder="Any comments? (optional)" rows="3"></textarea>
      <div class="feedback-buttons">
        <button id="submitFeedbackBtn" class="totoro-btn primary">Submit feedback</button>
        <button id="closeFeedbackBtn" class="totoro-btn secondary">Later</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

/* Shared state for booking, filtering, and tracker progress */
let allData           = null;
let filteredProviders = [];
let selectedProvider  = null;
let trackerTimeout    = null;
let trackerIntervals  = [];
let bookedServiceTime = null;
let serviceCompleted  = false;
let currentBookingId  = null;

const citySelect        = document.getElementById('citySelect');
const serviceSelect     = document.getElementById('serviceSelect');
const userLocation      = document.getElementById('userLocation');
const customerName      = document.getElementById('customerName');
const customerPhone     = document.getElementById('customerPhone');
const bookingDateTime   = document.getElementById('bookingDateTime');
const dateHint          = document.getElementById('dateHint');
const providerSearch    = document.getElementById('providerSearch');
const providersList     = document.getElementById('providersList');
const availabilityCount = document.getElementById('availabilityCount');
const bookBtn           = document.getElementById('bookBtn');
const bookingStatus     = document.getElementById('bookingStatus');
const bookingSummary    = document.getElementById('bookingSummary');
const summaryDetails    = document.getElementById('summaryDetails');
const serviceTracker    = document.getElementById('serviceTracker');
const progressBarFill   = document.getElementById('progressBarFill');
const etaDisplay        = document.getElementById('etaDisplay');
const darkModeToggle    = document.getElementById('darkModeToggle');
const statProviderCount = document.getElementById('statProviderCount');
const statAvgRating     = document.getElementById('statAvgRating');
const statCityCount     = document.getElementById('statCityCount');
const statAvailableCount = document.getElementById('statAvailableCount');
let completeServiceBtn  = null;

// Keep legacy markup from showing an inactive cancel button
const oldCancelBtn = document.getElementById('cancelLastBookingBtn');
if (oldCancelBtn) oldCancelBtn.remove();

/* Wire up initial UI state and event handlers */
document.addEventListener('DOMContentLoaded', () => {
  injectFeedbackModal();
  restoreDarkMode();
  initDateTimeInput();
  loadData().then(() => {
    updateStats();
    renderHistory();
    checkAndResumeTracker();
  });

  citySelect.addEventListener('change', onCityChange);
  serviceSelect.addEventListener('change', onServiceChange);
  providerSearch.addEventListener('input', onSearch);
  bookBtn.addEventListener('click', handleBooking);
  if (darkModeToggle) {
    darkModeToggle.addEventListener('click', toggleDarkMode);
  }

  if (!document.getElementById('completeServiceBtn')) {
    const btn = document.createElement('button');
    btn.id = 'completeServiceBtn';
    btn.className = 'totoro-btn primary';
    btn.textContent = 'Service Completed';
    btn.style.marginTop = '1rem';
    btn.style.width = '100%';
    btn.disabled = true;
    btn.addEventListener('click', onServiceCompleted);
    serviceTracker.appendChild(btn);
    completeServiceBtn = btn;
  } else {
    completeServiceBtn = document.getElementById('completeServiceBtn');
  }
});

/* Date input boundaries and basic validation helpers */
function initDateTimeInput() {
  const now = new Date();
  const maxDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const toInputFormat = (d) => {
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  bookingDateTime.min = toInputFormat(now);
  if (dateHint) {
    const opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
    dateHint.textContent = `Book any slot between now and ${maxDate.toLocaleDateString('en-PK', opts)}.`;
  }
}

function validateBookingDate(dateTimeValue) {
  if (!dateTimeValue) return null;
  const chosen = new Date(dateTimeValue);
  const now = new Date();
  const maxDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  if (chosen < now) return 'The selected date and time is in the past.';
  if (chosen > maxDate) {
    const opts = { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' };
    const deadline = maxDate.toLocaleDateString('en-PK', opts);
    return `You can only book within the next 30 days. Before ${deadline}.`;
  }
  return null;
}

/* Data loading and provider rendering */
async function loadData() {
  try {
    const res = await fetch('data.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    allData = data;
    populateCities();
    return true;
  } catch (err) {
    setStatus(`Could not load data: ${err.message}`, 'error');
    return false;
  }
}

function populateCities() {
  allData.cities.forEach(city => {
    const opt = document.createElement('option');
    opt.value = city;
    opt.textContent = city;
    citySelect.appendChild(opt);
  });
}

function onCityChange() {
  const city = citySelect.value;
  serviceSelect.innerHTML = '<option value="">-- choose a service --</option>';
  serviceSelect.disabled = !city;
  clearProviders();
  resetBookingUI();
  selectedProvider = null;
  if (!city) return;
  const cityProviders = allData.providers.filter(p => p.city === city);
  const serviceIds = [...new Set(cityProviders.map(p => p.serviceId))];
  const availableServices = allData.services.filter(s => serviceIds.includes(s.id));
  availableServices.forEach(svc => {
    const opt = document.createElement('option');
    opt.value = svc.id;
    opt.textContent = svc.name;
    serviceSelect.appendChild(opt);
  });
}

function onServiceChange() {
  const city = citySelect.value;
  const serviceId = parseInt(serviceSelect.value, 10);
  selectedProvider = null;
  resetBookingUI();
  if (!city || !serviceId) { clearProviders(); return; }
  filteredProviders = allData.providers.filter(p => p.city === city && p.serviceId === serviceId);
  renderProviders(filteredProviders);
  updateCount(filteredProviders.filter(p => p.available).length);
}

function renderProviders(providers) {
  providersList.innerHTML = '';
  if (!providers.length) {
    providersList.innerHTML = '<div class="empty-message"><i class="fa-regular fa-face-frown"></i> No helpers found.</div>';
    updateCount(0);
    return;
  }
  providers.forEach((p, i) => {
    const card = document.createElement('div');
    card.className = `provider-card${p.available ? '' : ' unavailable'}`;
    card.dataset.id = p.id;
    card.innerHTML = `
      <div class="provider-name">${p.name}</div>
      <div class="provider-rating">${renderStars(p.rating)} ${p.rating.toFixed(1)}</div>
      <div class="provider-meta"><i class="fa-regular fa-calendar"></i> ${p.experience} experience</div>
      <span class="provider-badge ${p.available ? 'available' : 'unavailable'}">
        ${p.available ? '<i class="fa-regular fa-circle-check"></i> Available' : '<i class="fa-regular fa-circle-xmark"></i> Unavailable'}
      </span>
      <p class="provider-bio">${p.bio}</p>
    `;
    if (p.available) card.addEventListener('click', () => selectProvider(p, card));
    providersList.appendChild(card);
  });
}

function renderStars(rating) {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5 ? 1 : 0;
  const empty = 5 - full - half;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(empty);
}

function selectProvider(provider, cardEl) {
  document.querySelectorAll('.provider-card.selected').forEach(c => c.classList.remove('selected'));
  cardEl.classList.add('selected');
  selectedProvider = provider;
  bookBtn.disabled = false;
  setStatus(`"${provider.name}" selected. Fill details and book.`, '');
}

function onSearch() {
  const term = providerSearch.value.trim().toLowerCase();
  if (!filteredProviders.length) return;
  const results = filteredProviders.filter(p => p.name.toLowerCase().includes(term) || p.bio.toLowerCase().includes(term));
  renderProviders(results);
  updateCount(results.filter(p => p.available).length);
  if (selectedProvider) {
    const existingCard = providersList.querySelector(`[data-id="${selectedProvider.id}"]`);
    if (existingCard) existingCard.classList.add('selected');
  }
}

function updateCount(n) { availabilityCount.textContent = n; }

function getServiceIconHtml(service) {
  if (!service || !service.icon) return '<i class="fa-solid fa-screwdriver-wrench" aria-hidden="true"></i>';
  return `<i class="${service.icon}" aria-hidden="true"></i>`;
}

function updateStats() {
  if (!allData) return;
  const providerCount = allData.providers.length;
  const cityCount = allData.cities.length;
  const availableCount = allData.providers.filter(p => p.available).length;
  const avgRating = allData.providers.reduce((sum, p) => sum + p.rating, 0) / providerCount;

  if (statProviderCount) statProviderCount.textContent = providerCount;
  if (statAvgRating) statAvgRating.textContent = `${avgRating.toFixed(1)}★`;
  if (statCityCount) statCityCount.textContent = cityCount;
  if (statAvailableCount) statAvailableCount.textContent = availableCount;
}

/* Booking pipeline */
function checkAvailability(provider) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (Math.random() < 0.30) reject(new Error(`Sorry, ${provider.name} is unavailable.`));
      else resolve(provider);
    }, 800);
  });
}

function processBooking(provider, details) {
  return new Promise(resolve => {
    setTimeout(() => {
      const booking = {
        id: Date.now(),
        provider: provider.name,
        serviceId: provider.serviceId,
        city: provider.city,
        rating: provider.rating,
        customer: details.name,
        phone: details.phone,
        dateTime: details.dateTime,
        rawDateTime: details.rawDateTime.toISOString(),
        location: details.location,
        bookedAt: new Date().toLocaleString('en-PK'),
        feedback: null,
        status: 'pending'
      };
      resolve(booking);
    }, 700);
  });
}

function sendConfirmation(booking) { return new Promise(resolve => setTimeout(() => resolve(booking), 400)); }

async function bookWithAsyncAwait(provider, details) {
  await checkAvailability(provider);
  const booking = await processBooking(provider, details);
  return sendConfirmation(booking);
}

async function handleBooking() {
  if (!selectedProvider) { setStatus('Please select a provider first.', 'error'); return; }
  if (!customerName.value.trim()) { setStatus('Please enter your name.', 'error'); customerName.focus(); return; }
  if (!userLocation.value.trim()) { setStatus('Please enter your home address.', 'error'); userLocation.focus(); return; }
  const dateError = validateBookingDate(bookingDateTime.value);
  if (dateError) { setStatus(dateError, 'error'); bookingDateTime.focus(); return; }
  const serviceDateTime = new Date(bookingDateTime.value);
  if (isNaN(serviceDateTime.getTime())) { setStatus('Invalid date/time.', 'error'); return; }

  const details = {
    name: customerName.value.trim(),
    phone: customerPhone.value.trim(),
    dateTime: serviceDateTime.toLocaleString('en-PK'),
    rawDateTime: serviceDateTime,
    location: userLocation.value.trim(),
  };

  bookBtn.disabled = true;
  bookBtn.textContent = 'Booking...';
  setStatus('Processing...', '');

  try {
    const booking = await bookWithAsyncAwait(selectedProvider, details);
    currentBookingId = booking.id;
    saveToHistory(booking);
    showSummary(booking);
    renderHistory();
    startTracker(serviceDateTime);
    setStatus('Booking confirmed. Tracker will start 1 hour before service.', 'success');
    showToast('Booking successful.');
    bookBtn.textContent = 'Booked';
  } catch (err) {
    setStatus(err.message, 'error');
    showToast(err.message);
    bookBtn.disabled = false;
    bookBtn.textContent = 'Book now';
  }
}

/* Resume pending bookings after refresh and keep tracker stateful */
function checkAndResumeTracker() {
  const history = getHistory();
  if (history.length === 0) return;
  const pendingBookings = history.filter(b => b.status === 'pending');
  if (pendingBookings.length === 0) return;
  // Resume only the latest pending booking
  const lastPending = pendingBookings[pendingBookings.length - 1];
  if (!lastPending.rawDateTime) return;
  const serviceTime = new Date(lastPending.rawDateTime);
  if (isNaN(serviceTime.getTime())) return;
  const now = new Date();
  if (serviceTime > now) {
    currentBookingId = lastPending.id;
    showSummary(lastPending);
    startTracker(serviceTime);
    setStatus('Tracker resumed after refresh.', 'success');
  }
}

function startTracker(serviceTime) {
  clearTracker();
  bookedServiceTime = serviceTime;
  serviceCompleted = false;
  if (completeServiceBtn) completeServiceBtn.disabled = true;

  const now = new Date();
  const msUntilService = serviceTime - now;
  const msOneHour = 60 * 60 * 1000;

  if (msUntilService <= 0) {
    setStatus('Service time passed.', 'error');
    return;
  }

  serviceTracker.classList.remove('hidden');
  const stepIds = ['stepConfirm', 'stepLeave', 'stepEnroute', 'stepArrive', 'stepComplete'];
  stepIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active', 'done');
  });
  if (progressBarFill) progressBarFill.style.width = '0%';

  if (msUntilService < msOneHour) {
    schedulePopups(serviceTime);
  } else {
    const msUntilOneHourBefore = msUntilService - msOneHour;
    setStatus(`Tracker will start in ${Math.floor(msUntilOneHourBefore/60000)} minutes.`, '');
    etaDisplay.textContent = 'Waiting for service time (starts 1 hour before)';
    const waitingMsg = document.createElement('div');
    waitingMsg.id = 'trackerWaitingMsg';
    waitingMsg.className = 'status-message';
    waitingMsg.textContent = `Service scheduled for ${serviceTime.toLocaleString()}. Tracker will appear 1 hour before.`;
    serviceTracker.prepend(waitingMsg);
    trackerTimeout = setTimeout(() => {
      const msgDiv = document.getElementById('trackerWaitingMsg');
      if (msgDiv) msgDiv.remove();
      schedulePopups(serviceTime);
    }, msUntilOneHourBefore);
  }
}

function schedulePopups(serviceTime) {
  const now = new Date();
  const msUntilService = serviceTime - now;
  if (msUntilService <= 0) return;

  const steps = [
    { minutesBefore: 60, toast: '1 hour to go: Provider is preparing your service.' },
    { minutesBefore: 45, toast: 'Provider is leaving for your location.' },
    { minutesBefore: 30, toast: 'Provider is en route to your location.' },
    { minutesBefore: 15, toast: 'Provider is arriving soon.' },
    { minutesBefore: 0,  toast: 'Provider has arrived. Service started.' }
  ];

  trackerIntervals.forEach(t => clearTimeout(t));
  trackerIntervals = [];

  let remainingMinutes = msUntilService / 60000;
  let useCompression = remainingMinutes < 60;

  steps.forEach((step, idx) => {
    let delayMs;
    if (useCompression) {
      let proportion = (step.minutesBefore / 60);
      let delayMinutes = proportion * remainingMinutes;
      delayMs = delayMinutes * 60 * 1000;
      if (delayMs < 0) delayMs = 0;
    } else {
      const msBefore = step.minutesBefore * 60 * 1000;
      delayMs = msUntilService - msBefore;
    }
    if (delayMs >= 0 && delayMs <= msUntilService) {
      const timeout = setTimeout(() => {
        showToast(step.toast);
        const stepIds = ['stepConfirm', 'stepLeave', 'stepEnroute', 'stepArrive', 'stepComplete'];
        if (idx < stepIds.length) {
          for (let i = 0; i <= idx; i++) {
            const el = document.getElementById(stepIds[i]);
            if (el) {
              if (i === idx) el.classList.add('active');
              else el.classList.add('done');
            }
          }
        }
        const percent = (idx / (steps.length - 1)) * 100;
        if (progressBarFill) progressBarFill.style.width = percent + '%';
        if (idx === 4) {
          if (completeServiceBtn) {
            completeServiceBtn.disabled = false;
            showToast("Service is now ongoing. Click 'Service Completed' when done.");
          }
          etaDisplay.textContent = 'Service in progress...';
        } else {
          const minsLeft = Math.max(0, Math.floor((serviceTime - new Date()) / 60000));
          etaDisplay.textContent = `${minsLeft} minutes until service`;
        }
      }, delayMs);
      trackerIntervals.push(timeout);
    }
  });
}

async function onServiceCompleted() {
  if (serviceCompleted) return;
  if (completeServiceBtn) completeServiceBtn.disabled = true;
  serviceCompleted = true;

  // Persist completion status for history and refresh recovery
  const history = getHistory();
  const bookingIndex = history.findIndex(b => b.id === currentBookingId);
  if (bookingIndex !== -1) {
    history[bookingIndex].status = 'completed';
    localStorage.setItem('totoroBookings', JSON.stringify(history));
  }

  showToast('Service completed. Please leave feedback.');
  showFeedbackModal();
}

function showFeedbackModal() {
  const modal = document.getElementById('feedbackModal');
  if (!modal) return;
  modal.classList.add('show');
  const stars = document.querySelectorAll('#feedbackStars span');
  stars.forEach(s => {
    s.classList.remove('active');
    s.textContent = '☆';
  });
  document.getElementById('feedbackComment').value = '';

  stars.forEach(star => {
    star.onclick = () => {
      const val = parseInt(star.dataset.value);
      stars.forEach((s, i) => {
        if (i < val) {
          s.textContent = '★';
          s.classList.add('active');
        } else {
          s.textContent = '☆';
          s.classList.remove('active');
        }
      });
    };
  });

  const submitBtn = document.getElementById('submitFeedbackBtn');
  const laterBtn = document.getElementById('closeFeedbackBtn');
  const newSubmit = submitBtn.cloneNode(true);
  submitBtn.parentNode.replaceChild(newSubmit, submitBtn);
  newSubmit.onclick = () => submitFeedback();
  const newLater = laterBtn.cloneNode(true);
  laterBtn.parentNode.replaceChild(newLater, laterBtn);
  newLater.onclick = () => modal.classList.remove('show');
}

function submitFeedback() {
  const selectedStars = document.querySelectorAll('#feedbackStars span.active').length;
  const comment = document.getElementById('feedbackComment').value;
  if (selectedStars === 0) {
    alert("Please rate the service (1-5 stars)");
    return;
  }
  const history = getHistory();
  const bookingIndex = history.findIndex(b => b.id === currentBookingId);
  if (bookingIndex !== -1) {
    history[bookingIndex].feedback = { rating: selectedStars, comment: comment };
    localStorage.setItem('totoroBookings', JSON.stringify(history));
  }
  document.getElementById('feedbackModal').classList.remove('show');
  showToast(`Thank you! You rated ${selectedStars} stars.`);
  setStatus(`Feedback submitted: ${selectedStars} stars. Thanks!`, 'success');
  renderHistory();
}

/* Local history utilities and booking history rendering */
function getHistory() {
  try { return JSON.parse(localStorage.getItem('totoroBookings') || '[]'); } catch { return []; }
}

function saveToHistory(booking) {
  const history = getHistory();
  history.push(booking);
  localStorage.setItem('totoroBookings', JSON.stringify(history));
}

function cancelBooking(bookingId) {
  const confirmed = confirm("Are you sure you want to cancel this booking?");
  if (!confirmed) return;
  let history = getHistory();
  const newHistory = history.filter(b => b.id !== bookingId);
  if (newHistory.length === history.length) return;
  localStorage.setItem('totoroBookings', JSON.stringify(newHistory));
  renderHistory();
  showToast('Booking cancelled successfully.');
  setStatus("Booking cancelled.", 'cancelled');
  // If this booking is currently tracked, reset tracker and action state
  if (currentBookingId === bookingId) {
    resetBookingUI();
    bookingSummary.classList.add('hidden');
    serviceTracker.classList.add('hidden');
    clearTracker();
    bookBtn.disabled = false;
    bookBtn.textContent = 'Book now';
    currentBookingId = null;
  }
}

function renderHistory() {
  if (!allData) return;
  let historySection = document.getElementById('bookingHistorySection');
  if (!historySection) {
    historySection = document.createElement('section');
    historySection.id = 'bookingHistorySection';
    historySection.className = 'card history-card';
    historySection.innerHTML = `<div class="card-header"><span class="card-icon"><i class="fa-solid fa-book"></i></span><h2>Booking history</h2></div><div id="historyList" class="history-list"></div>`;
    document.querySelector('.app-container').appendChild(historySection);
  }
  const historyList = document.getElementById('historyList');
  const history = getHistory();
  if (!history.length) {
    historyList.innerHTML = '<p class="empty-message"><i class="fa-regular fa-envelope"></i> No past bookings.</p>';
    historySection.classList.add('hidden');
    return;
  }
  historySection.classList.remove('hidden');
  // Newest bookings appear first.
  historyList.innerHTML = [...history].reverse().map((b, i) => {
    const svc = allData.services.find(s => s.id === b.serviceId);
    const feedbackHtml = b.feedback ? `<br><i class="fa-solid fa-star"></i> ${b.feedback.rating} stars ${b.feedback.comment ? `- "${b.feedback.comment}"` : ''}` : '';
    const statusBadge = `<span class="booking-status-badge ${b.status}">${b.status === 'pending' ? '<i class="fa-regular fa-hourglass-half"></i> Pending' : '<i class="fa-regular fa-circle-check"></i> Completed'}</span>`;
    const cancelButton = b.status === 'pending'
      ? `<button class="cancel-booking-btn" data-id="${b.id}"><i class="fa-solid fa-xmark"></i> Cancel</button>`
      : '';
    return `
      <div class="history-item" style="animation-delay:${i*0.05}s" data-id="${b.id}">
        <div class="history-item-header">
          <span class="history-icon">${getServiceIconHtml(svc)}</span>
          <strong>${b.provider}</strong>
          ${statusBadge}
          ${cancelButton}
          <span class="history-date">${b.bookedAt}</span>
        </div>
        <div class="history-item-body">
          <i class="fa-regular fa-user"></i> ${b.customer} | <i class="fa-solid fa-city"></i> ${b.city} | <i class="fa-regular fa-calendar-days"></i> ${b.dateTime}${feedbackHtml}
        </div>
      </div>`;
  }).join('');

  // Rebind cancel actions after each render
  document.querySelectorAll('.cancel-booking-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const bookingId = parseInt(btn.dataset.id);
      cancelBooking(bookingId);
    });
  });
}

function showSummary(booking) {
  if (!allData) return;
  const svc = allData.services.find(s => s.id === booking.serviceId);
  summaryDetails.innerHTML = `<div class="summary-grid">
    <div class="summary-item"><div class="summary-label">City</div><div class="summary-value">${booking.city}</div></div>
    <div class="summary-item"><div class="summary-label">Service</div><div class="summary-value">${svc ? svc.name : '-'}</div></div>
    <div class="summary-item"><div class="summary-label">Provider</div><div class="summary-value">${booking.provider}</div></div>
    <div class="summary-item"><div class="summary-label">Rate</div><div class="summary-value">${booking.rating.toFixed(1)}★</div></div>
    <div class="summary-item"><div class="summary-label">Customer</div><div class="summary-value">${booking.customer}</div></div>
    <div class="summary-item"><div class="summary-label">Phone</div><div class="summary-value">${booking.phone || '-'}</div></div>
    <div class="summary-item"><div class="summary-label">Date/Time</div><div class="summary-value">${booking.dateTime}</div></div>
    <div class="summary-item"><div class="summary-label">Booked at</div><div class="summary-value">${booking.bookedAt}</div></div>
  </div>`;
  bookingSummary.classList.remove('hidden');
}

/* Small reusable UI helpers. */
function setStatus(msg, type) {
  bookingStatus.textContent = msg;
  bookingStatus.className = 'status-message' + (type ? ` ${type}` : '');
}

function clearProviders() {
  providersList.innerHTML = '<div class="empty-message"><i class="fa-regular fa-compass"></i> Select a city and service first</div>';
  updateCount(0);
  filteredProviders = [];
}

function resetBookingUI() {
  setStatus('Waiting for your selection...', '');
  bookBtn.disabled = true;
  bookBtn.textContent = 'Book now';
  bookingSummary.classList.add('hidden');
  serviceTracker.classList.add('hidden');
  clearTracker();
}

function clearTracker() {
  if (trackerTimeout) { clearTimeout(trackerTimeout); trackerTimeout = null; }
  trackerIntervals.forEach(t => clearTimeout(t));
  trackerIntervals = [];
  const waitingMsg = document.getElementById('trackerWaitingMsg');
  if (waitingMsg) waitingMsg.remove();
  if (completeServiceBtn) completeServiceBtn.disabled = true;
}

function showToast(message) {
  let container = document.getElementById('toastContainer');
  if (!container) { container = document.createElement('div'); container.id = 'toastContainer'; document.body.appendChild(container); }
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('toast-visible'));
  setTimeout(() => {
    toast.classList.remove('toast-visible');
    toast.addEventListener('transitionend', () => toast.remove(), { once: true });
  }, 4000);
}

function toggleDarkMode() {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  if (darkModeToggle) {
    darkModeToggle.innerHTML = isDark
      ? '<i class="fa-regular fa-sun"></i> Light'
      : '<i class="fa-regular fa-moon"></i> Dark';
  }
  localStorage.setItem('totoroTheme', isDark ? 'dark' : 'light');
}

function restoreDarkMode() {
  const saved = localStorage.getItem('totoroTheme');
  if (saved === 'dark') {
    document.body.classList.add('dark-mode');
  }
  if (darkModeToggle) {
    const isDark = document.body.classList.contains('dark-mode');
    darkModeToggle.innerHTML = isDark
      ? '<i class="fa-regular fa-sun"></i> Light'
      : '<i class="fa-regular fa-moon"></i> Dark';
  }
}