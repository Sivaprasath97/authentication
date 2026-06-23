/* ── Client-side validation + form submission ───────────────────────────── */

const form       = document.getElementById('contact-form');
const submitBtn  = document.getElementById('submit-btn');
const formCard   = document.getElementById('form-card');
const successCard= document.getElementById('success-card');
const successMsg = document.getElementById('success-msg');
const resetBtn   = document.getElementById('reset-btn');

// Field refs
const fields = {
  name:   { input: document.getElementById('name'),   error: document.getElementById('error-name')   },
  email:  { input: document.getElementById('email'),  error: document.getElementById('error-email')  },
  number: { input: document.getElementById('number'), error: document.getElementById('error-number') },
};

/* ── Validators ─────────────────────────────────────────────────────────── */
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRe = /^\+?[\d\s\-().]{7,20}$/;

function validateField(key, value) {
  switch (key) {
    case 'name':
      if (!value || value.trim().length < 2) return 'Name must be at least 2 characters.';
      break;
    case 'email':
      if (!value || !emailRe.test(value.trim())) return 'Please enter a valid email address.';
      break;
    case 'number':
      if (!value || !phoneRe.test(value.trim())) return 'Please enter a valid phone number.';
      break;
  }
  return null;
}

/* ── Show / hide inline errors ──────────────────────────────────────────── */
function setError(key, msg) {
  const { input, error } = fields[key];
  if (msg) {
    input.classList.add('is-error');
    error.textContent = msg;
    error.classList.add('visible');
  } else {
    input.classList.remove('is-error');
    error.textContent = '';
    error.classList.remove('visible');
  }
}

/* ── Live validation on blur ─────────────────────────────────────────────── */
Object.entries(fields).forEach(([key, { input }]) => {
  input.addEventListener('blur', () => {
    const err = validateField(key, input.value);
    setError(key, err);
  });

  // Clear error as user types
  input.addEventListener('input', () => {
    if (input.classList.contains('is-error')) {
      const err = validateField(key, input.value);
      if (!err) setError(key, null);
    }
  });
});

/* ── Form submit ─────────────────────────────────────────────────────────── */
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  // Validate all fields
  let hasErrors = false;
  Object.entries(fields).forEach(([key, { input }]) => {
    const err = validateField(key, input.value);
    setError(key, err);
    if (err) hasErrors = true;
  });

  if (hasErrors) return;

  // Set loading state
  submitBtn.disabled = true;
  submitBtn.classList.add('loading');

  const payload = {
    name:   fields.name.input.value.trim(),
    email:  fields.email.input.value.trim(),
    number: fields.number.input.value.trim(),
  };

  try {
    const res  = await fetch('/submit', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });

    const data = await res.json();

    if (res.ok && data.success) {
      // Show success
      successMsg.textContent = data.message || 'Submitted successfully!';
      formCard.hidden   = true;
      successCard.hidden = false;
    } else {
      // Server-side errors
      const errors = data.errors || ['Something went wrong. Please try again.'];
      // Map errors back to fields if possible, else show on first unmatched
      const mapped = { name: null, email: null, number: null };
      errors.forEach(msg => {
        const lower = msg.toLowerCase();
        if (lower.includes('name'))        mapped.name   = msg;
        else if (lower.includes('email'))  mapped.email  = msg;
        else if (lower.includes('phone') || lower.includes('number')) mapped.number = msg;
        else if (!mapped.name)             mapped.name   = msg;
      });
      Object.entries(mapped).forEach(([k, v]) => setError(k, v));
    }
  } catch (err) {
    console.error('Network error:', err);
    setError('name', 'Network error. Please check your connection and try again.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.classList.remove('loading');
  }
});

/* ── Reset button ────────────────────────────────────────────────────────── */
resetBtn.addEventListener('click', () => {
  form.reset();
  Object.keys(fields).forEach(k => setError(k, null));
  successCard.hidden = true;
  formCard.hidden    = false;
});
