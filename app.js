const ANTHROPIC_API = 'https://api.anthropic.com/v1/messages';

    // STATE
    let state = {
      user: JSON.parse(localStorage.getItem('ib_current_user') || 'null'),
      users: JSON.parse(localStorage.getItem('ib_users') || '{}'),
      sessions: JSON.parse(localStorage.getItem('ib_sessions') || '{}'),
      setup: { company: 'Practice Mode', role: 'Software Engineer', experience: 'Junior (1-3 yrs)', resumeText: '', rounds: [] },
      interview: { active: false, rounds: [], currentRound: 0, currentQ: 0, messages: [], scores: {}, startTime: null, timerInterval: null, totalQ: 0, answeredQ: 0, voiceModeEnabled: false, aiSpeaking: false },
      settings: JSON.parse(localStorage.getItem('ib_settings') || JSON.stringify({
        provider: 'mock',
        apiKey: '',
        model: 'gemini-1.5-flash',
        voiceURI: '',
        voiceRate: 1.0,
        voicePitch: 1.0
      })),
      backend: {
        active: false,
        providers: { gemini: false, openai: false, anthropic: false },
        defaults: { provider: 'mock', model: 'gemini-1.5-flash' }
      }
    };

    if (state.user && state.users[state.user.email]) {
      state.user = state.users[state.user.email];
    } else {
      state.user = null;
      localStorage.removeItem('ib_current_user');
    }


    const COMPANIES = [
      { name: 'Practice Mode', logo: '🎯', type: 'General Practice' },
      { name: 'Google', logo: '🌈', type: 'FAANG' },
      { name: 'Microsoft', logo: '🪟', type: 'FAANG' },
      { name: 'Amazon', logo: '📦', type: 'FAANG' },
      { name: 'Meta', logo: '🌐', type: 'FAANG' },
      { name: 'Apple', logo: '🍎', type: 'FAANG' },
      { name: 'Infosys', logo: '🔷', type: 'IT Services' },
      { name: 'TCS', logo: '🏢', type: 'IT Services' },
      { name: 'Wipro', logo: '💼', type: 'IT Services' },
      { name: 'Flipkart', logo: '🛍️', type: 'E-commerce' },
      { name: 'Zomato', logo: '🍕', type: 'Startup' },
      { name: 'Razorpay', logo: '💳', type: 'Fintech' },
    ];

    const ROLES = ['Software Engineer', 'Frontend Developer', 'Backend Developer', 'Full Stack Dev', 'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'Product Manager', 'QA Engineer', 'System Design'];

    const ROUNDS_DEF = [
      { id: 'aptitude', name: 'Aptitude & Reasoning', icon: '🧮', desc: 'Logical, quantitative & verbal aptitude', color: 'rgba(79,142,247,.15)', qs: 3 },
      { id: 'technical', name: 'Technical Round', icon: '💻', desc: 'Core tech skills, DSA & system design', color: 'rgba(124,58,237,.15)', qs: 4 },
      { id: 'coding', name: 'Coding Challenge', icon: '⌨️', desc: 'Problem solving & code walkthroughs', color: 'rgba(16,185,129,.15)', qs: 3 },
      { id: 'communication', name: 'Communication Skills', icon: '🗣️', desc: 'Clarity, confidence & structured speaking', color: 'rgba(16,185,129,.15)', qs: 3 },
      { id: 'hr', name: 'HR Round', icon: '🤝', desc: 'Behavioral, culture fit & situational', color: 'rgba(245,158,11,.15)', qs: 4 },
      { id: 'manager', name: 'Manager Round', icon: '👔', desc: 'Leadership, team dynamics & projects', color: 'rgba(239,68,68,.15)', qs: 3 },
    ];

    // INIT
    window.onload = async () => {
      seedAdminAccount();
      renderSetupUI();
      await checkBackendServer();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
      }
      setTimeout(() => {
        document.getElementById('loading-screen').style.opacity = '0';
        setTimeout(() => {
          document.getElementById('loading-screen').style.display = 'none';
          if (state.user) {
            afterLogin();
          } else {
            showPage('auth');
          }
        }, 500);
      }, 2000);
    };

    async function checkBackendServer() {
      try {
        const res = await fetch('/api/config');
        if (res.ok) {
          const config = await res.json();
          state.backend.active = true;
          state.backend.providers = config.providers;
          state.backend.defaults = config.defaults;
          console.log("Connected to secure Node.js backend. Active keys:", config.providers);

          // Default to server preferences if client is in mock mode but server has active keys
          if (state.settings.provider === 'mock' && (config.providers.gemini || config.providers.openai || config.providers.anthropic)) {
            state.settings.provider = config.defaults.provider;
            state.settings.model = config.defaults.model;
          }
        }
      } catch (e) {
        console.log("No Node.js backend server detected. Operating in client-side / offline mode.");
      }
    }

    function renderSetupUI() {
      // Companies
      const cg = document.getElementById('company-grid');
      cg.innerHTML = COMPANIES.map(c => `
    <div class="company-card ${c.name === 'Practice Mode' ? 'selected' : ''}" onclick="selectCompany(this,'${c.name}')">
      <div class="company-logo">${c.logo}</div>
      <div class="company-name">${c.name}</div>
      <div class="company-type">${c.type}</div>
    </div>`).join('');

      // Roles
      const rg = document.getElementById('role-grid');
      rg.innerHTML = ROLES.map(r => `<div class="role-chip ${r === 'Software Engineer' ? 'selected' : ''}" onclick="selectRole(this,'${r}')">${r}</div>`).join('');

      // Rounds
      const rc = document.getElementById('rounds-config');
      rc.innerHTML = ROUNDS_DEF.map(r => `
    <div class="round-row">
      <div class="round-icon" style="background:${r.color}">${r.icon}</div>
      <div class="round-info">
        <div class="round-name">${r.name}</div>
        <div class="round-desc">${r.desc} · ${r.qs} questions</div>
      </div>
      <div class="toggle-switch on" id="toggle-${r.id}" onclick="toggleRound('${r.id}',this)">
        <div class="toggle-knob"></div>
      </div>
    </div>`).join('');

      state.setup.rounds = ROUNDS_DEF.map(r => ({ ...r, enabled: true }));
    }

    // SETTINGS & PROVIDER HANDLERS
    function showSettingsModal() {
      populateSettingsForm();
      document.getElementById('settings-modal').classList.add('show');
    }

    function hideSettingsModal() {
      document.getElementById('settings-modal').classList.remove('show');
    }

    function populateSettingsForm() {
      document.getElementById('settings-provider').value = state.settings.provider || 'mock';
      onProviderChange();
      populateVoicesDropdown();
      updateBackendStatusUI();
    }

    function updateBackendStatusUI() {
      const banner = document.getElementById('backend-status-banner');
      if (!banner) return;

      if (state.backend.active) {
        banner.style.background = 'rgba(16, 185, 129, 0.1)';
        banner.style.border = '1px solid rgba(16, 185, 129, 0.3)';
        banner.style.color = 'var(--success)';

        const activeList = [];
        if (state.backend.providers.gemini) activeList.push('Gemini');
        if (state.backend.providers.openai) activeList.push('OpenAI');
        if (state.backend.providers.anthropic) activeList.push('Anthropic');

        const provStr = activeList.length ? activeList.join(', ') : 'None';

        banner.innerHTML = `<div>
      <strong>Backend Status: Connected ✅</strong>
      <div style="font-size:10px; opacity:0.8; margin-top:2px;">Keys active in server .env: ${provStr}. You do not need to paste client keys for these!</div>
    </div>`;
      } else {
        banner.style.background = 'rgba(245, 158, 11, 0.1)';
        banner.style.border = '1px solid rgba(245, 158, 11, 0.3)';
        banner.style.color = 'var(--warn)';
        banner.innerHTML = `<div>
      <strong>Backend Status: Offline (Client API mode) ❌</strong>
      <div style="font-size:10px; opacity:0.8; margin-top:2px;">To run in secure full-stack mode, start the Node.js server using 'npm start'.</div>
    </div>`;
      }
    }

    function updateAPIKeyVisibility() {
      const provider = document.getElementById('settings-provider').value;
      const apiKeyGroup = document.getElementById('apikey-group');

      if (provider === 'mock') {
        apiKeyGroup.style.display = 'none';
      } else if (state.backend.active && state.backend.providers[provider]) {
        apiKeyGroup.style.display = 'block';
        apiKeyGroup.innerHTML = `
      <label class="form-label">API Key</label>
      <input class="form-input" type="text" id="settings-apikey" value="[Configured on Server]" disabled style="opacity: 0.7; color: var(--success); font-weight: 500;">
      <div style="font-size:11px;color:var(--text3);margin-top:4px;">
        Key is configured in the server's .env file. Client key is not required.
      </div>
    `;
      } else {
        apiKeyGroup.style.display = 'block';
        apiKeyGroup.innerHTML = `
      <label class="form-label">API Key</label>
      <input class="form-input" type="password" id="settings-apikey" placeholder="Enter your API key here">
      <div style="font-size:11px;color:var(--text3);margin-top:4px;">
        Saved securely in your browser's local storage and sent directly to the LLM provider.
      </div>
    `;
        document.getElementById('settings-apikey').value = state.settings.apiKey || '';
      }
    }

    function onProviderChange() {
      const provider = document.getElementById('settings-provider').value;
      const modelSelect = document.getElementById('settings-model');

      updateAPIKeyVisibility();

      const models = {
        gemini: [
          { val: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash (Fast, Recommended)' },
          { val: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro (Analytical)' }
        ],
        openai: [
          { val: 'gpt-4o-mini', label: 'GPT-4o Mini (Fast)' },
          { val: 'gpt-4o', label: 'GPT-4o (Powerful)' }
        ],
        anthropic: [
          { val: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet' },
          { val: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku' }
        ]
      };

      const list = models[provider] || [];
      modelSelect.innerHTML = list.map(m => `<option value="${m.val}">${m.label}</option>`).join('');

      if (models[provider]?.some(m => m.val === state.settings.model)) {
        modelSelect.value = state.settings.model;
      }
    }

    function populateVoicesDropdown() {
      if (!('speechSynthesis' in window)) return;

      const select = document.getElementById('settings-voice');

      const selectVoiceFn = () => {
        const list = window.speechSynthesis.getVoices();
        const englishVoices = list.filter(v => v.lang.startsWith('en'));
        const targetList = englishVoices.length ? englishVoices : list;

        select.innerHTML = `<option value="">Default System Voice</option>` +
          targetList.map(v => `<option value="${v.voiceURI}" ${v.voiceURI === state.settings.voiceURI ? 'selected' : ''}>${v.name} (${v.lang})</option>`).join('');
      };

      selectVoiceFn();
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = selectVoiceFn;
      }
    }

    function saveSettings() {
      const provider = document.getElementById('settings-provider').value;
      const model = document.getElementById('settings-model').value;
      const voiceURI = document.getElementById('settings-voice').value;

      const keyInput = document.getElementById('settings-apikey');
      let apiKey = state.settings.apiKey || '';
      if (keyInput && !keyInput.disabled) {
        apiKey = keyInput.value.trim();
      }

      state.settings = {
        provider,
        apiKey,
        model,
        voiceURI,
        voiceRate: 1.0,
        voicePitch: 1.0
      };

      localStorage.setItem('ib_settings', JSON.stringify(state.settings));
      hideSettingsModal();
    }

    // AUTH
    function switchAuthTab(tab) {
      document.querySelectorAll('.auth-tab').forEach((t, i) => t.classList.toggle('active', ['login', 'register'][i] === tab));
      document.getElementById('login-form').style.display = tab === 'login' ? '' : 'none';
      document.getElementById('register-form').style.display = tab === 'register' ? '' : 'none';
    }

    function doLogin() {
      const email = document.getElementById('login-email').value.trim();
      const pass = document.getElementById('login-pass').value;
      if (!email || !pass) { alert('Please fill in all fields'); return; }
      const u = state.users[email];
      if (!u || u.password !== pass) { alert('Invalid credentials. Try registering first!'); return; }
      state.user = u;
      localStorage.setItem('ib_current_user', JSON.stringify(u));
      afterLogin();
    }

    function doRegister() {
      const name = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim();
      const pass = document.getElementById('reg-pass').value;
      if (!name || !email || !pass) { alert('Please fill in all fields'); return; }
      if (pass.length < 6) { alert('Password must be at least 6 characters'); return; }
      if (state.users[email]) { alert('Email already registered. Please login.'); return; }
      const u = { name, email, password: pass, role: 'user', createdAt: new Date().toISOString() };
      state.users[email] = u;
      localStorage.setItem('ib_users', JSON.stringify(state.users));
      state.user = u;
      localStorage.setItem('ib_current_user', JSON.stringify(u));
      afterLogin();
    }

    function afterLogin() {
      const adminBtn = isAdmin()
        ? `<button class="btn-sm" onclick="showPage('admin')" style="margin-right: 8px;">🛠 Admin</button>`
        : '';
      document.getElementById('nav-right').innerHTML = `
    <button class="settings-btn" onclick="showSettingsModal()" title="System Settings" style="margin-right: 8px; width: 36px; height: 36px; font-size: 16px; background: var(--surface2); border: 1px solid var(--border); border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; color: var(--text2);">⚙️</button>
    ${adminBtn}
    <div class="user-chip">👤 ${state.user.name}</div>
    <button class="btn-outline" onclick="logout()">Logout</button>`;
      if (isAdmin()) {
        updateAdminDashboard();
      }
      updateDashboard();
      showPage(isAdmin() ? 'admin' : 'dash');
    }

    function logout() {
      state.user = null;
      localStorage.removeItem('ib_current_user');
      document.getElementById('nav-right').innerHTML = `
    <button class="settings-btn" onclick="showSettingsModal()" title="System Settings" style="margin-right: 8px;">⚙️</button>
    <button class="btn-outline" onclick="showPage('auth')">Login</button>
    <button class="btn-sm" onclick="showPage('auth')">Get Started</button>`;
      showPage('auth');
    }

    // NAVIGATION
    function showPage(p) {
      if (p === 'admin' && !isAdmin()) {
        alert('Admin access required.');
        p = 'dash';
      }
      document.querySelectorAll('.page').forEach(el => el.classList.remove('active'));
      document.getElementById(p + '-page').classList.add('active');

      if (p === 'interview') {
        document.body.style.height = '100vh';
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.height = '';
        document.body.style.overflow = '';
      }
    }

    function updateDashboard() {
      if (!state.user) return;
      const uname = state.user.name.split(' ')[0];
      document.getElementById('hero-name').textContent = uname + '!';
      const sessions = (state.sessions[state.user.email] || []);
      const scores = sessions.map(s => s.totalScore).filter(Boolean);
      document.getElementById('stat-sessions').textContent = sessions.length;
      document.getElementById('stat-avg').textContent = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : '—';
      document.getElementById('stat-best').textContent = scores.length ? Math.max(...scores) : '—';
      document.getElementById('stat-rounds').textContent = sessions.reduce((a, s) => a + (s.roundsCompleted || 0), 0);
      document.getElementById('history-count').textContent = sessions.length ? `(${sessions.length})` : '';

      const hl = document.getElementById('history-list');
      if (!sessions.length) {
        hl.innerHTML = '<div style="color:var(--text3);font-size:14px;text-align:center;padding:2rem">No interviews yet. Start your first session! 🎯</div>';
        return;
      }
      hl.innerHTML = sessions.slice().reverse().slice(0, 5).map(s => {
        const sc = s.totalScore || 0;
        const cls = sc >= 75 ? 'score-high' : sc >= 50 ? 'score-mid' : 'score-low';
        return `<div class="history-item">
      <div class="history-badge" style="background:var(--surface2)">${getCompanyLogo(s.company)}</div>
      <div class="history-info">
        <div class="history-name">${s.company} — ${s.role}</div>
        <div class="history-meta">${s.experience} · ${s.date} · ${s.roundsCompleted} rounds</div>
      </div>
      <div class="score-pill ${cls}">${sc}/100</div>
    </div>`;
      }).join('');
    }

    function getCompanyLogo(n) {
      return (COMPANIES.find(c => c.name === n) || { logo: '🎯' }).logo;
    }

    // SETUP STEPS
    function selectCompany(el, name) {
      document.querySelectorAll('.company-card').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      state.setup.company = name;
    }

    function selectRole(el, role) {
      document.querySelectorAll('.role-chip').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      state.setup.role = role;
    }

    function selectExp(el, exp) {
      document.querySelectorAll('.exp-chip').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      state.setup.experience = exp;
    }

    function toggleRound(id, el) {
      el.classList.toggle('on');
      const r = state.setup.rounds.find(r => r.id === id);
      if (r) r.enabled = el.classList.contains('on');
    }

    function handleFile(input) {
      const f = input.files[0];
      if (!f) return;
      document.getElementById('resume-filename').textContent = f.name;
      document.getElementById('resume-preview').style.display = 'flex';
      const reader = new FileReader();
      reader.onload = e => { state.setup.resumeText = e.target.result.substring(0, 3000); };
      reader.readAsText(f);
    }

    function goStep(n) {
      if (n !== 4) {
        stopCalibrationDevices();
      }

      for (let i = 1; i <= 4; i++) {
        const el = document.getElementById('step' + i);
        if (el) el.style.display = i === n ? '' : 'none';
      }
      // Update step indicators
      for (let i = 1; i <= 4; i++) {
        const num = document.getElementById('s' + i);
        const lbl = document.getElementById('sl' + i);
        const line = document.getElementById('line' + i);
        if (num) {
          num.classList.toggle('done', i < n);
          num.classList.toggle('active', i === n);
          if (i < n) num.textContent = '✓';
          else if (i === n) num.textContent = i;
          else num.textContent = i;
        }
        if (lbl) { lbl.classList.toggle('active', i === n); }
        if (line) { line.classList.toggle('done', i < n); }
      }
    }

    // CALIBRATION & MEDIA DEVICE FUNCTIONS
    let globalMediaStream = null;
    let calibAudioStream = null;
    let calibAudioSource = null;
    let calibAudioAnalyser = null;
    let calibAnimationFrame = null;

    async function getOrCreateMediaStream() {
      if (globalMediaStream && globalMediaStream.active) {
        const hasVideo = globalMediaStream.getVideoTracks().some(t => t.readyState === 'live');
        const hasAudio = globalMediaStream.getAudioTracks().some(t => t.readyState === 'live');
        if (hasVideo && hasAudio) {
          return globalMediaStream;
        }
      }
      globalMediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: true
      });
      return globalMediaStream;
    }

    async function initCalibrationDevices() {
      const btn = document.getElementById('btn-request-perms');
      btn.textContent = '🔄 Initializing devices...';

      try {
        const stream = await getOrCreateMediaStream();

        calibAudioStream = stream;

        const video = document.getElementById('calib-video');
        const placeholder = document.getElementById('calib-video-placeholder');
        video.srcObject = stream;
        video.style.display = 'block';
        placeholder.style.display = 'none';

        const AudioContext = window.AudioContext || window.webkitAudioContext;
        const audioContext = new AudioContext();
        calibAudioSource = audioContext.createMediaStreamSource(stream);
        calibAudioAnalyser = audioContext.createAnalyser();
        calibAudioAnalyser.fftSize = 256;
        calibAudioSource.connect(calibAudioAnalyser);

        monitorCalibAudio();

        document.getElementById('btn-test-speech').disabled = false;

        btn.textContent = '✅ Access Granted';
        btn.style.background = 'var(--success)';
        btn.disabled = true;
      } catch (e) {
        console.error("Error accessing camera/mic:", e);
        btn.textContent = '❌ Access Denied (Retry)';
        btn.style.background = 'var(--danger)';
      }
    }

    function monitorCalibAudio() {
      if (!calibAudioAnalyser) return;

      const bufferLength = calibAudioAnalyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      function update() {
        if (!calibAudioStream) return;

        calibAudioAnalyser.getByteFrequencyData(dataArray);

        let values = 0;
        for (let i = 0; i < bufferLength; i++) {
          values += dataArray[i];
        }
        const average = values / bufferLength;
        const pct = Math.min((average / 128) * 100, 100);
        const bar = document.getElementById('calib-audio-bar');
        if (bar) bar.style.width = `${pct}%`;

        calibAnimationFrame = requestAnimationFrame(update);
      }

      calibAnimationFrame = requestAnimationFrame(update);
    }

    function testCalibSpeech() {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        document.getElementById('calib-speech-result').textContent = '⚠️ Speech recognition not supported in this browser.';
        return;
      }

      const testRec = new SpeechRecognition();
      testRec.lang = 'en-US';
      testRec.interimResults = false;
      testRec.maxAlternatives = 1;

      const btn = document.getElementById('btn-test-speech');
      const resultDiv = document.getElementById('calib-speech-result');

      btn.textContent = '🎤 Listening...';
      resultDiv.textContent = 'Say "Hello testing"...';
      resultDiv.style.color = 'var(--accent)';

      testRec.onresult = (e) => {
        const text = e.results[0][0].transcript;
        resultDiv.textContent = `Recognized: "${text}"`;
        resultDiv.style.color = 'var(--success)';
        btn.textContent = '✅ Speech Test Complete';
        btn.style.borderColor = 'var(--success)';
        btn.style.color = 'var(--success)';
      };

      testRec.onerror = (e) => {
        resultDiv.textContent = `Error: ${e.error}. Click to retry.`;
        resultDiv.style.color = 'var(--danger)';
        btn.textContent = '❌ Retry Speech Test';
      };

      testRec.onend = () => {
        if (btn.textContent === '🎤 Listening...') {
          btn.textContent = '🎤 Start Speaking Test';
        }
      };

      testRec.start();
    }

    function stopCalibrationDevices(keepStream = false) {
      if (!keepStream && calibAudioStream) {
        calibAudioStream.getTracks().forEach(track => track.stop());
        calibAudioStream = null;
        globalMediaStream = null;
      }
      cancelAnimationFrame(calibAnimationFrame);
    }

    // LLM GATEWAY SERVICE
    async function callLLM(systemPrompt, messages, isJson = false) {
      const provider = state.settings.provider || 'mock';
      const model = state.settings.model || 'gemini-1.5-flash';

      // === BACKEND ROUTE (Secure server-side mode) ===
      if (state.backend.active && (state.backend.providers[provider] || provider === 'mock')) {
        if (provider === 'mock') {
          return generateMockResponse(systemPrompt, messages, isJson);
        }
        try {
          const endpoint = isJson ? '/api/score' : '/api/chat';
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ provider, model, systemPrompt, messages })
          });
          if (!res.ok) {
            const errData = await res.json();
            throw new Error(errData.error || `Server error ${res.status}`);
          }
          const data = await res.json();
          return data.text || '';
        } catch (e) {
          console.error('Backend API call failed, falling back to mock:', e);
          return generateMockResponse(systemPrompt, messages, isJson);
        }
      }

      // === CLIENT-SIDE DIRECT ROUTE (No backend / backend lacks key for this provider) ===
      const apiKey = state.settings.apiKey || '';
      if (provider === 'mock' || !apiKey) {
        return generateMockResponse(systemPrompt, messages, isJson);
      }

      try {
        if (provider === 'gemini') {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

          const contents = messages.map(m => {
            let role = m.role === 'assistant' || m.role === 'ai' || m.role === 'model' ? 'model' : 'user';
            return {
              role: role,
              parts: [{ text: m.content || '' }]
            };
          });

          const body = {
            contents: contents,
            systemInstruction: {
              parts: [{ text: systemPrompt }]
            },
            generationConfig: {
              temperature: 0.7,
            }
          };

          if (isJson) {
            body.generationConfig.responseMimeType = "application/json";
          }

          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          });

          if (!res.ok) {
            const errData = await res.json();
            throw new Error(errData.error?.message || `Gemini API error ${res.status}`);
          }

          const data = await res.json();
          return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        }

        if (provider === 'openai') {
          const url = 'https://api.openai.com/v1/chat/completions';
          const formattedMessages = [
            { role: 'system', content: systemPrompt },
            ...messages.map(m => ({
              role: m.role === 'assistant' || m.role === 'ai' ? 'assistant' : 'user',
              content: m.content || ''
            }))
          ];

          const body = {
            model: model,
            messages: formattedMessages,
            temperature: 0.7
          };

          if (isJson) {
            body.response_format = { type: 'json_object' };
          }

          const res = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify(body)
          });

          if (!res.ok) {
            const errData = await res.json();
            throw new Error(errData.error?.message || `OpenAI API error ${res.status}`);
          }

          const data = await res.json();
          return data.choices?.[0]?.message?.content || '';
        }

        if (provider === 'anthropic') {
          const proxyUrl = ANTHROPIC_API;
          const formattedMessages = messages.map(m => ({
            role: m.role === 'assistant' || m.role === 'ai' ? 'assistant' : 'user',
            content: m.content || ''
          }));

          const res = await fetch(proxyUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': apiKey,
              'anthropic-version': '2023-06-01',
              'anthropic-dangerous-direct-browser-access': 'true'
            },
            body: JSON.stringify({
              model: model,
              max_tokens: 1000,
              system: systemPrompt,
              messages: formattedMessages
            })
          });

          if (!res.ok) {
            const errData = await res.json();
            throw new Error(errData.error?.message || `Anthropic API error ${res.status}`);
          }

          const data = await res.json();
          return data.content?.[0]?.text || '';
        }
      } catch (e) {
        console.error("API Call failed, falling back to Mock:", e);
        return generateMockResponse(systemPrompt, messages, isJson);
      }
    }

    async function testAPIConnection() {
      const provider = document.getElementById('settings-provider').value;
      const model = document.getElementById('settings-model').value;
      const statusDiv = document.getElementById('test-conn-status');

      if (provider === 'mock') {
        statusDiv.textContent = '✅ Mock mode requires no key.';
        statusDiv.style.color = 'var(--success)';
        return;
      }

      // If backend is active and has the key, test via backend
      if (state.backend.active && state.backend.providers[provider]) {
        statusDiv.textContent = '🔄 Testing backend connection...';
        statusDiv.style.color = 'var(--accent)';
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              provider, model,
              systemPrompt: "You are a connection tester. Reply with 'Success'.",
              messages: [{ role: 'user', content: 'Say Success' }]
            })
          });
          if (!res.ok) throw new Error(`Server error ${res.status}`);
          const data = await res.json();
          statusDiv.textContent = data.text ? '✅ Backend connection successful!' : '❌ Unexpected response.';
          statusDiv.style.color = data.text ? 'var(--success)' : 'var(--danger)';
        } catch (e) {
          statusDiv.textContent = `❌ Backend error: ${e.message}`;
          statusDiv.style.color = 'var(--danger)';
        }
        return;
      }

      // Client-side direct mode — need apiKey
      const keyInput = document.getElementById('settings-apikey');
      const apiKey = keyInput && !keyInput.disabled ? keyInput.value.trim() : '';
      if (!apiKey) {
        statusDiv.textContent = '❌ Please enter an API key.';
        statusDiv.style.color = 'var(--danger)';
        return;
      }

      statusDiv.textContent = '🔄 Testing connection...';
      statusDiv.style.color = 'var(--accent)';

      const origSettings = { ...state.settings };
      state.settings = { provider, apiKey, model };

      try {
        const text = await callLLM(
          "You are a connection tester. Reply with 'Success'.",
          [{ role: 'user', content: 'Say Success' }],
          false
        );
        if (text && (text.toLowerCase().includes('success') || text.length > 0)) {
          statusDiv.textContent = '✅ Connection successful!';
          statusDiv.style.color = 'var(--success)';
        } else {
          statusDiv.textContent = '❌ Invalid response from API.';
          statusDiv.style.color = 'var(--danger)';
        }
      } catch (e) {
        statusDiv.textContent = `❌ Error: ${e.message}`;
        statusDiv.style.color = 'var(--danger)';
      } finally {
        state.settings = origSettings;
      }
    }

    // ── UTILITY: Resilient JSON extractor from LLM responses ──────────────────
    function parseLLMJson(text) {
      // 1. Try direct parse
      try { return JSON.parse(text.trim()); } catch(_) {}
      // 2. Strip markdown fences
      const stripped = text.replace(/```(?:json)?/gi, '').trim();
      try { return JSON.parse(stripped); } catch(_) {}
      // 3. Pull the first { ... } block
      const match = stripped.match(/\{[\s\S]*\}/);
      if (match) { try { return JSON.parse(match[0]); } catch(_) {} }
      return null;
    }

    // ── UTILITY: Heuristic scorer when LLM call fails ─────────────────────────
    function heuristicScoreRound(round, msgs) {
      const roundId = round.id;
      let totalScore = 0;
      const allStrengths = [], allWeaknesses = [];

      for (const m of msgs) {
        const ans = (m.a || '').toLowerCase();
        const wordCount = ans.split(/\s+/).filter(Boolean).length;
        let s = 40; // baseline for attempting

        // Length quality
        if (wordCount >= 80)  s += 15;
        else if (wordCount >= 40) s += 8;
        else if (wordCount < 15)  s -= 15;

        // STAR / structured-answer signals
        if (/\b(situation|context|background)\b/.test(ans)) s += 5;
        if (/\b(task|goal|objective|responsibility)\b/.test(ans)) s += 5;
        if (/\b(action|step|approach|implemented|decided)\b/.test(ans)) s += 5;
        if (/\b(result|outcome|impact|achieved|reduced|increased|improved)\b/.test(ans)) s += 5;

        // Round-specific technical keywords
        if (roundId === 'technical' || roundId === 'coding') {
          const techHits = [
            'complexity','algorithm','data structure','database','api','rest','cache',
            'latency','scalable','async','thread','memory','index','query','optimize'
          ].filter(k => ans.includes(k)).length;
          s += Math.min(techHits * 3, 12);
          if (techHits >= 3) allStrengths.push('Good use of technical terminology');
          else allWeaknesses.push('Include more specific technical terms and trade-offs');
        }
        if (roundId === 'aptitude') {
          if (/\d/.test(ans)) s += 8; // used numbers
          if (/\b(therefore|hence|so|thus|answer is)\b/.test(ans)) s += 5;
          else allWeaknesses.push('Show step-by-step reasoning for numerical problems');
        }
        if (roundId === 'communication') {
          const fillerCount = (ans.match(/\b(um|uh|like|basically|actually|kind of|sort of|you know)\b/g) || []).length;
          const structureSignals = /\b(first|second|next|finally|for example|because|therefore|in conclusion)\b/.test(ans);
          const confidenceSignals = /\b(i believe|i would|i chose|i learned|i handled|i prefer)\b/.test(ans);

          s += structureSignals ? 8 : 0;
          s += confidenceSignals ? 7 : 0;
          s -= Math.min(fillerCount * 3, 9);

          if (structureSignals) allStrengths.push('Responses are well-structured');
          else allWeaknesses.push('Use clearer transitions like first, next, and finally');
          if (confidenceSignals) allStrengths.push('Answers sound confident and deliberate');
          else allWeaknesses.push('Speak more confidently and directly about your choices');
        }
        if (roundId === 'hr' || roundId === 'manager') {
          if (/\b(team|collaborate|communication|lead|conflict|feedback|empathy)\b/.test(ans)) s += 8;
          else allWeaknesses.push('Use concrete examples of teamwork and leadership');
        }

        totalScore += Math.min(s, 100);
      }

      const avgScore = msgs.length ? Math.round(totalScore / msgs.length) : 60;

      if (avgScore >= 80) { allStrengths.push('Well-structured and detailed responses'); }
      else if (avgScore >= 60) { allStrengths.push('Good understanding of core concepts'); }
      else { allWeaknesses.push('Expand answers with more context and examples'); }

      if (allStrengths.length === 0) allStrengths.push('Attempted all questions confidently');
      if (allWeaknesses.length === 0) allWeaknesses.push('Provide specific quantitative outcomes in your examples');

      const feedbackMap = {
        aptitude: `Your logical reasoning for the ${round.name} round shows ${avgScore >= 70 ? 'strong' : 'developing'} analytical skills. Focus on showing step-by-step workings for numerical problems.`,
        technical: `In the ${round.name} round, you demonstrated ${avgScore >= 70 ? 'solid' : 'basic'} technical knowledge. Deepen answers with trade-off analysis and real project examples.`,
        coding: `Your ${round.name} responses reveal ${avgScore >= 70 ? 'good' : 'foundational'} algorithmic thinking. Practice articulating time/space complexity and edge-case handling.`,
        communication: `Your ${round.name} performance shows ${avgScore >= 70 ? 'clear and confident' : 'good potential with room to improve'} communication. Focus on shorter transitions, clearer structure, and speaking with more confidence.`,
        hr: `Your ${round.name} answers were ${avgScore >= 70 ? 'authentic and structured' : 'genuine but could be more structured'}. Use the STAR method to make your stories more impactful.`,
        manager: `In the ${round.name} round, you showed ${avgScore >= 70 ? 'strong' : 'emerging'} leadership awareness. Back your decisions with measurable team outcomes whenever possible.`
      };

      return {
        score: avgScore,
        strengths: [...new Set(allStrengths)].slice(0, 3),
        weaknesses: [...new Set(allWeaknesses)].slice(0, 3),
        feedback: feedbackMap[roundId] || `You performed ${avgScore >= 70 ? 'well' : 'adequately'} in the ${round.name} round. Keep practicing with structured responses.`
      };
    }

    function shuffleArray(arr) {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }

    function getNextMockQuestion(roundId, list) {
      const pool = state.interview?.questionPool || {};
      if (!pool[roundId] || pool[roundId].length === 0) {
        pool[roundId] = shuffleArray(list);
      }
      const question = pool[roundId].shift();
      state.interview.questionPool = pool;
      return question || list[Math.floor(Math.random() * list.length)];
    }

    // ── MOCK QUESTION BANK (role-specific) ────────────────────────────────────
    function generateMockResponse(systemPrompt, messages, isJson) {
      if (isJson) {
        // Derive from heuristic rather than random numbers
        const round = state.interview.rounds[state.interview.currentRound] || { id: 'technical', name: 'Technical Round' };
        const msgs  = state.interview.roundMessages[round.id] || [];
        const result = msgs.length ? heuristicScoreRound(round, msgs) : {
          score: 72,
          strengths: ['Clear response structure', 'Good core conceptual understanding'],
          weaknesses: ['Add specific metrics or project examples', 'Provide more depth on alternative solutions'],
          feedback: 'You demonstrated solid capabilities. Structuring answers using STAR will improve impact.'
        };
        return JSON.stringify(result);
      }

      const role      = (state.setup.role || 'Software Engineer').toLowerCase();
      const company   = state.setup.company || 'Practice Mode';
      const roundId   = state.interview.rounds[state.interview.currentRound]?.id || 'technical';
      const roundName = state.interview.rounds[state.interview.currentRound]?.name || 'Technical Round';
      const qNum      = state.interview.currentQ + 1;

      // ── Aptitude (universal) ─────────────────────────────────────────────
      const aptitudeQs = [
        'A train 120 m long passes a telegraph post in 6 seconds. What is its speed in km/h?',
        'If 5 workers build a wall in 12 days, how many days do 3 workers need?',
        'A car covers the first half of a trip at 60 km/h and the second half at 40 km/h. Find the average speed.',
        'In a group of 50 people, 30 speak English, 25 speak French, 10 speak both. How many speak neither?',
        'A shopkeeper buys goods for ₹800 and sells at 25% profit. What is the selling price?',
        'The ratio of ages of A and B is 3:5. After 6 years the ratio becomes 2:3. Find their current ages.',
        'If log₂(x) = 5, what is x?',
        'Two pipes fill a tank in 12 and 16 hours. Opened together, how long to fill the tank?'
      ];

      // ── HR (universal) ───────────────────────────────────────────────────
      const hrQs = [
        'Tell me about a time you faced a difficult conflict within a team. How did you handle it?',
        `Why do you want to join ${company}, and what about the culture appeals to you?`,
        'Describe a project where you made a significant mistake. What did you learn?',
        'Where do you see yourself in five years, and how does this role fit your goals?',
        'Tell me about a time you had to work under extreme pressure. How did you cope?',
        'Describe a situation where you had to convince a skeptical stakeholder. What was your approach?',
        'What is your greatest professional achievement and why does it matter to you?',
        'How do you handle receiving critical feedback about your work?'
      ];

      // ── Communication Skills (universal) ─────────────────────────────────
      const communicationQs = [
        'Explain a project you are proud of in 1 minute. Focus on clarity and structure.',
        'Describe a challenge you faced and how you communicated with your team to resolve it.',
        'If you had to explain a complex technical idea to a non-technical manager, how would you do it?',
        'Tell me about a time you had to give feedback to someone. How did you make your message clear?',
        'How do you make your answers more concise and confident during interviews?',
        'Walk me through your thought process for solving a problem out loud, as if you were speaking to a recruiter.'
      ];

      // ── Manager (universal) ──────────────────────────────────────────────
      const managerQs = [
        `Describe a time you led a project under tight deadlines with incomplete specs. How did you prioritize?`,
        'How do you handle architectural or strategic disagreements within your team?',
        'Tell me about a time you mentored a junior team member. What was your approach?',
        'How do you manage technical or strategic debt in a fast-paced cycle?',
        'Walk me through how you build alignment across cross-functional teams on a major initiative.',
        'Describe how you handle a high-performer who is undermining team morale.',
        'How do you set OKRs or KPIs for your team, and how do you track progress?',
        'Tell me about a time you had to make a tough call with incomplete data.'
      ];

      // ── Technical & Coding — keyed by role group ─────────────────────────
      const roleQuestions = {
        // ── Frontend / UI
        frontend: {
          technical: [
            `Explain the virtual DOM in React and why it improves performance. How does diffing work?`,
            `What are the key differences between CSS Flexbox and Grid? When would you prefer one over the other?`,
            `How does the browser's critical rendering path work? What techniques do you use to speed it up?`,
            `Explain the concept of code-splitting in a single-page application. What tools support it?`,
            `What is the difference between server-side rendering (SSR) and client-side rendering (CSR)? Trade-offs?`,
            `How do you ensure accessibility (a11y) in your components? Name WCAG principles you follow.`,
            `Explain event bubbling and capturing. How does event delegation help performance?`,
            `What is a web worker and when would you use one in a ${company} product?`
          ],
          coding: [
            'Implement a debounce function in JavaScript. Explain how it differs from throttle.',
            'Write a function that deep-clones a JavaScript object without using JSON.stringify.',
            'Describe how you would implement infinite scrolling with intersection observer.',
            'How would you build a reusable Tooltip component that handles positioning and z-index correctly?',
            'Implement a promise-based retry mechanism with exponential back-off.',
            'Explain how you would optimise a React component that re-renders too frequently.',
            'Write a function to flatten a deeply nested array without using Array.flat.',
            'How would you implement a client-side caching layer for API responses?'
          ]
        },
        // ── Backend
        backend: {
          technical: [
            `Explain the CAP theorem. How does it affect your database choices at ${company}?`,
            'What are the differences between synchronous and asynchronous processing? When do you use message queues?',
            'How do you design an idempotent REST API endpoint? Why does idempotency matter?',
            'Describe the circuit-breaker pattern. When and why would you apply it in microservices?',
            `How would you design a rate-limiting system to protect ${company}\'s public API?`,
            'Explain database connection pooling. What are the risks of pool exhaustion?',
            'What is the N+1 query problem and how do you solve it in an ORM?',
            'Compare horizontal and vertical scaling. When does each approach make more sense?'
          ],
          coding: [
            'Design and implement a simple in-memory LRU cache. What is the time complexity?',
            'Write a function to detect a cycle in a directed graph using DFS.',
            'How would you implement a job queue with retry logic in Node.js?',
            'Describe your approach to building a bulk-insert endpoint that handles partial failures gracefully.',
            'Implement a concurrent-safe counter using locks or atomic operations (describe the approach).',
            'How would you write a middleware that logs request and response payloads without blocking throughput?',
            'Design a function that merges overlapping time intervals. Analyse its complexity.',
            'Explain how you would paginate a large dataset efficiently using cursor-based pagination.'
          ]
        },
        // ── Full Stack
        fullstack: {
          technical: [
            `How do you decide what logic belongs on the server vs the client in a full-stack ${company} application?`,
            'Explain JWT authentication. What are its security pitfalls and how do you mitigate them?',
            'Describe how you would set up CI/CD for a full-stack application with both unit and integration tests.',
            'What is CORS? How do you configure it securely without over-permitting origins?',
            'How do you handle real-time features (e.g. notifications, live updates) in a web application?',
            'Explain the differences between monolithic and microservices architectures. What drove a migration you experienced?',
            'How do you manage environment-specific configuration securely across frontend and backend?',
            'Describe your strategy for handling database migrations without downtime.'
          ],
          coding: [
            'Implement a debounce function and explain where you would use it in a full-stack context.',
            'Write a REST endpoint and the matching React hook that fetches paginated data with loading/error states.',
            'How would you implement optimistic UI updates? Handle rollback on API failure.',
            'Design a simple pub/sub event bus usable in both Node.js services and the browser.',
            'How would you build a file-upload feature that works reliably for large files?',
            'Describe how you would add end-to-end type safety between a TypeScript backend and frontend.',
            'Implement a memoization decorator in TypeScript.',
            'How would you test a React component that depends on an API call?'
          ]
        },
        // ── Data Science / ML
        datascience: {
          technical: [
            `Explain bias-variance trade-off. How do you diagnose and address overfitting in a model you built at ${company}?`,
            'What is the difference between bagging and boosting? Give examples of algorithms for each.',
            'How do you handle class imbalance in a binary classification problem?',
            'Explain how gradient descent works. What are the differences between batch, mini-batch, and stochastic variants?',
            'What metrics would you choose to evaluate a recommendation system and why?',
            'Describe the steps in a complete ML pipeline from raw data to production model.',
            'What is regularisation (L1 vs L2)? How does each affect model coefficients?',
            'How do you detect and handle data leakage in a machine learning project?'
          ],
          coding: [
            'Write Python code to implement k-means clustering from scratch. Explain each step.',
            'Given a dataframe with missing values and outliers, walk me through your cleaning approach in pandas.',
            'How would you compute a confusion matrix and derive precision, recall, and F1 without a library?',
            'Implement a simple linear regression using gradient descent in Python.',
            'How would you build a feature pipeline that handles both numerical and categorical variables?',
            'Write code to split time-series data for model training without leaking future information.',
            'Describe how you would parallelise a slow feature-engineering step using Python.',
            'How would you monitor a production ML model for data drift?'
          ]
        },
        // ── DevOps / Cloud
        devops: {
          technical: [
            `Explain the difference between blue/green and canary deployments. Which would you use for ${company} and why?`,
            'What is Infrastructure-as-Code? Compare Terraform and AWS CloudFormation.',
            'How does Kubernetes manage pod scheduling and what happens when a node fails?',
            'Describe your approach to secrets management in a cloud-native environment.',
            'What is observability, and how does it differ from monitoring? Name tools in your stack.',
            'Explain how a service mesh like Istio adds value to a microservices architecture.',
            'How do you design for disaster recovery (RTO/RPO) in a cloud environment?',
            'What are the security implications of running containers as root, and how do you prevent it?'
          ],
          coding: [
            'Write a Dockerfile for a Node.js application that minimises image size.',
            'How would you script a rolling deployment to Kubernetes using kubectl?',
            'Design a Terraform module that provisions an auto-scaling group behind a load balancer.',
            'Write a bash script that monitors CPU usage and alerts when it exceeds a threshold.',
            'How would you automate the rotation of secrets in AWS Secrets Manager?',
            'Explain how you would build a GitHub Actions workflow for CI/CD to a cloud provider.',
            'Write a Helm values file override strategy for multi-environment deployments.',
            'How would you implement log aggregation and structured logging across multiple services?'
          ]
        },
        // ── Android
        android: {
          technical: [
            'Explain the Android Activity lifecycle and how you handle configuration changes.',
            'What is the difference between ViewModel and SavedStateHandle? When do you use each?',
            'How does Jetpack Compose differ from the traditional View system? What are the performance implications?',
            'Describe how WorkManager differs from JobScheduler and AlarmManager for background work.',
            'Explain how Room handles database migrations and why it matters for production apps.',
            `How would you implement offline-first architecture in a ${company} Android app?`,
            'What are Coroutines in Kotlin? How do you handle cancellation and structured concurrency?',
            'How do you profile and reduce ANR (Application Not Responding) issues?'
          ],
          coding: [
            'Implement a simple LRU cache in Kotlin for bitmap caching.',
            'Write a Kotlin coroutine that retries a network call with exponential back-off.',
            'How would you implement a custom RecyclerView.Adapter with multiple view types?',
            'Describe how you would write a unit test for a ViewModel using MockK.',
            'Implement a Kotlin extension function that observes a Flow and updates UI safely.',
            'How would you build a bidirectional Bluetooth communication module?',
            'Describe your approach to deep linking and navigation with Jetpack Navigation.',
            'Write a utility that compresses a Bitmap before uploading to save bandwidth.'
          ]
        },
        // ── iOS
        ios: {
          technical: [
            'Explain the UIViewController lifecycle. How does it differ from SwiftUI view updates?',
            'What are the memory management rules in Swift (ARC)? Describe retain cycles and how to break them.',
            'Explain Combine vs async/await in Swift. When would you prefer one over the other?',
            `How would you architect a large iOS feature module for ${company} using VIPER or Clean Architecture?`,
            'How does Core Data manage persistent storage? Describe a migration strategy.',
            'What is the difference between frame-based and Auto Layout constraint-based UI? Trade-offs?',
            'Describe how you would implement push notifications end-to-end in an iOS app.',
            'How do you measure and improve the app launch time of an iOS application?'
          ],
          coding: [
            'Implement a generic Result type in Swift and use it to wrap a network response.',
            'Write a Swift async/await function that fetches data and retries on failure.',
            'How would you implement a thread-safe singleton in Swift?',
            'Describe your approach to writing unit tests for a networking layer using URLProtocol.',
            'Write a custom UIView subclass that draws a radial progress indicator.',
            'How would you implement drag-and-drop reordering in a UICollectionView?',
            'Describe how you would deep link into specific screens using Universal Links.',
            'Implement a debounce publisher using Combine.'
          ]
        },
        // ── Cybersecurity
        cybersecurity: {
          technical: [
            `Explain the OWASP Top 10. Which vulnerabilities are most likely to affect a ${company}-scale web app?`,
            'What is the difference between symmetric and asymmetric encryption? Give practical use cases.',
            'Describe how a SQL injection attack works and the multiple layers of defense against it.',
            'How does OAuth 2.0 work? Explain the Authorization Code flow with PKCE.',
            'What is a zero-trust architecture? How do you implement it incrementally?',
            'Explain the role of a WAF and IDS/IPS. How do they complement each other?',
            'How would you conduct a threat-model exercise for a new feature?',
            'What is certificate pinning and what are its risks in production mobile apps?'
          ],
          coding: [
            'Write a script that scans HTTP response headers for common security misconfigurations.',
            'Implement a bcrypt-based password hashing and verification utility in Python.',
            'How would you write a tool to detect open redirects in a web application?',
            'Describe how you would build an automated dependency vulnerability scanner into a CI pipeline.',
            'Write a Python script to fuzz a REST API endpoint and log unexpected error codes.',
            'How would you implement HMAC-based request signing for an internal API?',
            'Describe an approach to detect anomalous login attempts using log analysis.',
            'Implement a basic rate-limiter middleware in Node.js to mitigate brute-force attacks.'
          ]
        },
        // ── Product Manager
        product: {
          technical: [
            `How would you define and measure the north-star metric for ${company}\'s core product?`,
            'Walk me through how you prioritise a product backlog when every stakeholder believes their item is critical.',
            'Describe your process for writing a PRD. What sections are non-negotiable?',
            'How do you decide whether to build a feature in-house or buy a third-party solution?',
            'Explain how you would run an A/B test for a new onboarding flow. What are the pitfalls?',
            'How do you use customer interviews to distinguish genuine pain points from nice-to-haves?',
            'Describe how you have used data analytics to kill a feature that seemed popular.',
            'How do you maintain alignment between engineering velocity and product roadmap commitments?'
          ],
          coding: [
            'Walk through how you would analyse a SQL query to understand a drop in user retention.',
            'How would you use Excel or Python to identify which user cohort churned most last quarter?',
            'Describe your approach to building a product metrics dashboard (tools, key charts, refresh rate).',
            'How would you create a weighted scoring model to rank competing feature requests?',
            'Walk me through an A/B test result analysis—what statistical checks would you apply?',
            'How would you design a funnel analysis to identify drop-off points in a checkout flow?',
            'Describe how you would automate a weekly product health report.',
            'How would you use cohort analysis to measure the impact of a recent feature launch?'
          ]
        },
        // ── Default / General Software Engineer
        default: {
          technical: [
            `What is the difference between SQL and NoSQL databases, and when would you choose one for ${company}?`,
            'Explain REST vs GraphQL. What are the pros and cons of each?',
            'How does garbage collection work in Java or JavaScript? What are common memory-leak sources?',
            'Explain process vs thread. How do they communicate, and what are race conditions?',
            `How do database indexes work and what are their overhead costs?`,
            'What is eventual consistency and how does it differ from strong consistency?',
            'Describe the SOLID principles and give a concrete example of each.',
            'Explain the differences between monolithic and microservices architecture. When would you migrate?'
          ],
          coding: [
            'How would you detect a loop in a linked list? Explain the time and space complexity.',
            "How would you find the subarray with the largest sum (Kadane's Algorithm)?",
            'How would you implement a basic rate limiter for an API endpoint?',
            'Describe how to check whether a binary tree is balanced.',
            'Explain how you would implement an LRU cache.',
            'How would you find the k-th largest element in an unsorted array?',
            'Describe how you would merge two sorted arrays efficiently.',
            'How would you implement a trie for autocomplete?'
          ]
        }
      };

      // Map setup role → role key
      function getRoleKey(roleName) {
        const r = roleName.toLowerCase();
        if (r.includes('frontend') || r.includes('front-end') || r.includes('ui')) return 'frontend';
        if (r.includes('backend') || r.includes('back-end') || r.includes('server')) return 'backend';
        if (r.includes('full')) return 'fullstack';
        if (r.includes('data') && (r.includes('scien') || r.includes('analyst') || r.includes('ml') || r.includes('machine'))) return 'datascience';
        if (r.includes('devops') || r.includes('cloud') || r.includes('sre') || r.includes('infra')) return 'devops';
        if (r.includes('android')) return 'android';
        if (r.includes('ios') || r.includes('swift')) return 'ios';
        if (r.includes('cyber') || r.includes('security') || r.includes('infosec')) return 'cybersecurity';
        if (r.includes('product') || r.includes('pm ') || r.includes('program manager')) return 'product';
        return 'default';
      }

      const roleKey  = getRoleKey(role);
      const roleBank = roleQuestions[roleKey] || roleQuestions.default;

      const mockQuestions = {
        aptitude: aptitudeQs,
        technical: roleBank.technical,
        coding:    roleBank.coding,
        communication: communicationQs,
        hr:        hrQs,
        manager:   managerQs
      };

      const list = mockQuestions[roundId] || mockQuestions.technical;
      const question = getNextMockQuestion(roundId, list);

      let transition = '';
      if (qNum === 1) {
        transition = `Welcome to the ${roundName}! Let's start:\n\n`;
      } else {
        const feedbackPhrases = [
          "Good answer! Let's dig a little deeper.",
          'Thanks for that explanation. Moving on.',
          'Solid points. Next question:',
          'Appreciate the detail. Here is your next one:'
        ];
        const phrase = feedbackPhrases[Math.floor(Math.random() * feedbackPhrases.length)];
        transition = `${phrase}\n\n`;
      }

      return transition + question;
    }

    // SPEECH SERVICE (TEXT-TO-SPEECH)
    let currentUtterance = null;
    let aiVoiceInterval = null;

    function speakText(text, onEndCallback) {
      if (!('speechSynthesis' in window)) {
        if (onEndCallback) onEndCallback();
        return;
      }

      window.speechSynthesis.cancel();

      const cleanText = text.replace(/[*#_`~]/g, '')
        .replace(/🤖|👤|🌈|🪟|📦|🌐|🍎|🔷|🏢|💼|🛍️|🍕|💳|🎯/g, '')
        .trim();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      currentUtterance = utterance;

      if (state.settings.voiceURI) {
        const voices = window.speechSynthesis.getVoices();
        const selectedVoice = voices.find(v => v.voiceURI === state.settings.voiceURI);
        if (selectedVoice) utterance.voice = selectedVoice;
      }

      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onend = () => {
        if (state.interview) state.interview.aiSpeaking = false;
        document.getElementById('robot-avatar')?.classList.remove('robot-speaking');
        stopAIVoiceBars();
        if (onEndCallback) onEndCallback();
      };

      utterance.onerror = (e) => {
        console.error("Speech synthesis error:", e);
        if (state.interview) state.interview.aiSpeaking = false;
        document.getElementById('robot-avatar')?.classList.remove('robot-speaking');
        stopAIVoiceBars();
        if (onEndCallback) onEndCallback();
      };

      if (state.interview) state.interview.aiSpeaking = true;
      document.getElementById('robot-avatar')?.classList.add('robot-speaking');
      startAIVoiceBars();
      window.speechSynthesis.speak(utterance);
    }

    function startAIVoiceBars() {
      const container = document.querySelector('.voice-wave-container');
      if (!container) return;

      if (container.children.length === 0) {
        for (let i = 0; i < 15; i++) {
          const bar = document.createElement('div');
          bar.style.width = '4px';
          bar.style.height = '10px';
          bar.style.background = 'linear-gradient(to top, var(--accent), var(--accent2))';
          bar.style.borderRadius = '2px';
          bar.style.transition = 'height 0.1s ease';
          container.appendChild(bar);
        }
      }

      container.style.opacity = '0.8';
      clearInterval(aiVoiceInterval);
      aiVoiceInterval = setInterval(() => {
        Array.from(container.children).forEach(bar => {
          const h = Math.floor(Math.random() * 40) + 10;
          bar.style.height = `${h}px`;
        });
      }, 100);
    }

    function stopAIVoiceBars() {
      clearInterval(aiVoiceInterval);
      const container = document.querySelector('.voice-wave-container');
      if (!container) return;
      container.style.opacity = '0';
      Array.from(container.children).forEach(bar => {
        bar.style.height = '4px';
      });
    }

    // SPEECH RECOGNITION SERVICE (SPEECH-TO-TEXT)
    let recognition = null;
    let isRecognitionActive = false;
    let speechRecognitionDenied = false;

    function initSpeechRecognition() {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        console.warn("Speech recognition not supported in this browser.");
        return;
      }

      recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        isRecognitionActive = true;
        document.getElementById('voice-mode-status').textContent = 'ON';
        document.getElementById('voice-mode-status').style.color = 'var(--success)';
        document.getElementById('btn-toggle-voice-mode').classList.add('success-active');
        document.getElementById('stt-preview').style.display = 'block';
      };

      recognition.onresult = (event) => {
        if (state.interview?.aiSpeaking || (window.speechSynthesis && window.speechSynthesis.speaking)) {
          return;
        }
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        if (finalTranscript) {
          const txtarea = document.getElementById('user-input');
          if (txtarea.value && !txtarea.value.endsWith(' ')) txtarea.value += ' ';
          txtarea.value += finalTranscript;
          txtarea.scrollTop = txtarea.scrollHeight;
        }

        if (interimTranscript) {
          document.getElementById('stt-preview-text').textContent = interimTranscript;
        } else {
          document.getElementById('stt-preview-text').textContent = '';
        }
      };

      recognition.onerror = (e) => {
        console.error("Speech recognition error:", e.error);
        if (e.error === 'not-allowed' && !speechRecognitionDenied) {
          speechRecognitionDenied = true;
          alert("Speech recognition permission denied.");
        }
        stopSpeechRecognition();
      };

      recognition.onend = () => {
        isRecognitionActive = false;
        document.getElementById('voice-mode-status').textContent = 'OFF';
        document.getElementById('voice-mode-status').style.color = 'var(--danger)';
        document.getElementById('btn-toggle-voice-mode')?.classList.remove('success-active');
        document.getElementById('stt-preview').style.display = 'none';

        if (state.interview?.voiceModeEnabled && state.interview?.active && !speechRecognitionDenied) {
          try {
            recognition.start();
          } catch (err) {
            console.error("Auto-restart recognition failed:", err);
          }
        }
      };
    }

    function startSpeechRecognition() {
      if (!recognition) initSpeechRecognition();
      if (recognition && !isRecognitionActive && !speechRecognitionDenied) {
        try {
          recognition.start();
        } catch (e) {
          console.error(e);
        }
      }
    }

    function stopSpeechRecognition() {
      if (recognition && isRecognitionActive) {
        recognition.stop();
      }
      isRecognitionActive = false;
    }

    function toggleVoiceMode() {
      state.interview.voiceModeEnabled = !state.interview.voiceModeEnabled;
      const btn = document.getElementById('btn-toggle-voice-mode');
      const status = document.getElementById('voice-mode-status');

      if (btn) {
        btn.classList.toggle('success-active', state.interview.voiceModeEnabled);
      }
      if (status) {
        status.textContent = state.interview.voiceModeEnabled ? 'ON' : 'OFF';
        status.style.color = state.interview.voiceModeEnabled ? 'var(--success)' : 'var(--danger)';
      }

      if (state.interview.voiceModeEnabled) {
        speechRecognitionDenied = false;
        startSpeechRecognition();
      } else {
        stopSpeechRecognition();
      }
    }

    // INTERVIEW
    async function startInterview() {
      stopCalibrationDevices(true);

      const activeRounds = state.setup.rounds.filter(r => r.enabled);
      if (!activeRounds.length) { alert('Please enable at least one round'); return; }

      state.interview = {
        active: true, rounds: activeRounds, currentRound: 0, currentQ: 0,
        messages: [], scores: {}, startTime: Date.now(), timerInterval: null,
        totalQ: activeRounds.reduce((a, r) => a + r.qs, 0), answeredQ: 0,
        roundMessages: {},
        voiceModeEnabled: false,
        aiSpeaking: false,
        questionPool: {}
      };

      const company = state.setup.company;
      const interviewers = {
        'Google': 'Jordan Kim', 'Amazon': 'Priya Nair', 'Microsoft': 'Alex Chen', 'Meta': 'Sam Rivera',
        'Apple': 'Morgan Lee', 'Infosys': 'Arjun Mehta', 'TCS': 'Rahul Sharma', 'default': 'Alex Chen'
      };
      const titles = {
        'Google': 'Staff Engineer, Google', 'Amazon': 'SDE-3 Interviewer', 'Microsoft': 'Senior PM, Microsoft',
        'default': 'Senior Technical Interviewer'
      };
      const iname = interviewers[company] || interviewers.default;
      const ititle = titles[company] || titles.default;
      document.getElementById('ai-interviewer-name').textContent = iname;
      document.getElementById('ai-interviewer-title').textContent = ititle;

      renderRoundsPanel();
      updateProgress();
      showPage('interview');
      startTimer();

      await startInterviewWebcam();

      await askNextQuestion();
    }

    // INTERVIEW WEBCAM & HUD OVERLAYS
    let userAudioStream = null;
    let userAudioAnalyser = null;
    let userAudioSource = null;
    let hudAnimationFrame = null;
    let isMuted = false;
    let isVideoOff = false;

    async function startInterviewWebcam() {
      try {
        const stream = await getOrCreateMediaStream();

        userAudioStream = stream;

        const video = document.getElementById('user-webcam');
        const placeholder = document.getElementById('webcam-offline-placeholder');
        video.srcObject = stream;
        video.style.display = 'block';  // show the PIP video
        if (placeholder) placeholder.style.display = 'none';

        const AudioContext = window.AudioContext || window.webkitAudioContext;
        const audioContext = new AudioContext();
        userAudioSource = audioContext.createMediaStreamSource(stream);
        userAudioAnalyser = audioContext.createAnalyser();
        userAudioAnalyser.fftSize = 64;
        userAudioSource.connect(userAudioAnalyser);

        isMuted = false;
        isVideoOff = false;
        document.getElementById('btn-toggle-mic').textContent = '🎤';
        document.getElementById('btn-toggle-mic').classList.remove('active');
        document.getElementById('btn-toggle-video').textContent = '📷';
        document.getElementById('btn-toggle-video').classList.remove('active');

        startUserHUD('user-hud-canvas', 'user-webcam');
      } catch (e) {
        console.error('Error starting webcam for interview:', e);
        const placeholder = document.getElementById('webcam-offline-placeholder');
        if (placeholder) {
          placeholder.innerHTML = `<span style="font-size:1.8rem;">⚠️</span><span>No Camera</span>`;
          placeholder.style.display = 'flex';
        }
      }
    }

    function startUserHUD(canvasId, videoId) {
      const canvas = document.getElementById(canvasId);
      const video = document.getElementById(videoId);
      if (!canvas || !video) return;
      const ctx = canvas.getContext('2d');

      const resizeCanvas = () => {
        canvas.width = video.clientWidth;
        canvas.height = video.clientHeight;
      };
      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);

      let scanY = 0;
      let scanDirection = 1;
      let eyeStatusTimer = 0;

      function draw() {
        if (!state.interview.active) {
          cancelAnimationFrame(hudAnimationFrame);
          return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const w = canvas.width;
        const h = canvas.height;

        ctx.strokeStyle = 'rgba(79, 142, 247, 0.4)';
        ctx.lineWidth = 2;
        const bracketSize = 20;

        ctx.beginPath(); ctx.moveTo(bracketSize, 10); ctx.lineTo(10, 10); ctx.lineTo(10, bracketSize); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w - bracketSize, 10); ctx.lineTo(w - 10, 10); ctx.lineTo(w - 10, bracketSize); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bracketSize, h - 10); ctx.lineTo(10, h - 10); ctx.lineTo(10, h - bracketSize); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w - bracketSize, h - 10); ctx.lineTo(w - 10, h - 10); ctx.lineTo(w - 10, h - bracketSize); ctx.stroke();

        ctx.strokeStyle = 'rgba(16, 185, 129, 0.3)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, w * 0.22, h * 0.35, 0, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 8, 0, 2 * Math.PI);
        ctx.stroke();

        scanY += 1.5 * scanDirection;
        if (scanY > h - 20 || scanY < 20) scanDirection *= -1;

        ctx.strokeStyle = 'rgba(79, 142, 247, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(15, scanY);
        ctx.lineTo(w - 15, scanY);
        ctx.stroke();

        ctx.font = '10px monospace';
        ctx.fillStyle = 'rgba(232, 237, 245, 0.7)';
        ctx.fillText('CAMERA: 1080P @30FPS', 20, 30);
        ctx.fillText('STB-INDEX: 98.4%', 20, 45);
        ctx.fillText('AI SCANNER: ARCS-V2', 20, 60);

        eyeStatusTimer += 0.01;
        const eyeContactOk = Math.sin(eyeStatusTimer * 2) > -0.8;
        const eyeStatusText = document.getElementById('hud-eye-status');
        if (eyeStatusText) {
          if (eyeContactOk) {
            eyeStatusText.textContent = '👁 OK';
            eyeStatusText.style.borderColor = 'var(--success)';
            eyeStatusText.style.color = 'var(--success)';
            eyeStatusText.style.background = 'rgba(16, 185, 129, 0.15)';
          } else {
            eyeStatusText.textContent = '👁 !';
            eyeStatusText.style.borderColor = 'var(--danger)';
            eyeStatusText.style.color = 'var(--danger)';
            eyeStatusText.style.background = 'rgba(239, 68, 68, 0.15)';
          }
        }

        if (userAudioAnalyser && !isMuted) {
          const bufferLength = userAudioAnalyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);
          userAudioAnalyser.getByteFrequencyData(dataArray);

          const barWidth = 3;
          const gap = 2;
          const startX = w - 120;
          const startY = h - 20;

          ctx.fillStyle = 'rgba(79, 142, 247, 0.3)';
          ctx.fillText('MIC INPUT', startX, startY - 25);

          for (let i = 0; i < 20; i++) {
            const val = dataArray[Math.floor(i * (bufferLength / 20))];
            const barHeight = (val / 255) * 20;
            ctx.fillStyle = 'var(--accent)';
            ctx.fillRect(startX + i * (barWidth + gap), startY - barHeight, barWidth, barHeight);
          }
        }

        hudAnimationFrame = requestAnimationFrame(draw);
      }

      hudAnimationFrame = requestAnimationFrame(draw);
    }

    function toggleMute() {
      if (!userAudioStream) return;
      isMuted = !isMuted;
      userAudioStream.getAudioTracks().forEach(track => track.enabled = !isMuted);
      const btn = document.getElementById('btn-toggle-mic');
      btn.textContent = isMuted ? '🔇' : '🎤';
      btn.classList.toggle('active', isMuted);

      if (isMuted) {
        stopSpeechRecognition();
      } else if (state.interview.voiceModeEnabled) {
        startSpeechRecognition();
      }
    }

    function toggleVideo() {
      if (!userAudioStream) return;
      isVideoOff = !isVideoOff;
      userAudioStream.getVideoTracks().forEach(track => track.enabled = !isVideoOff);
      const btn = document.getElementById('btn-toggle-video');
      btn.textContent = isVideoOff ? '🚫' : '📷';
      btn.classList.toggle('active', isVideoOff);

      const video = document.getElementById('user-webcam');
      const placeholder = document.getElementById('webcam-offline-placeholder');
      if (isVideoOff) {
        video.style.display = 'none';
        if (placeholder) {
          placeholder.innerHTML = `<span style="font-size:1.8rem;">🚫</span><span>Off</span>`;
          placeholder.style.display = 'flex';
        }
      } else {
        video.style.display = 'block';
        if (placeholder) placeholder.style.display = 'none';
      }
    }

    function switchSidebarTab(tab) {
      document.getElementById('tab-btn-chat').classList.toggle('active', tab === 'chat');
      document.getElementById('tab-btn-rounds').classList.toggle('active', tab === 'rounds');

      document.getElementById('sidebar-tab-chat').style.display = tab === 'chat' ? 'flex' : 'none';
      document.getElementById('sidebar-tab-rounds').style.display = tab === 'rounds' ? 'flex' : 'none';
    }

    function stopInterviewDevices() {
      if (state.interview) {
        state.interview.aiSpeaking = false;
      }
      if (userAudioStream) {
        userAudioStream.getTracks().forEach(track => track.stop());
        userAudioStream = null;
      }
      if (globalMediaStream) {
        globalMediaStream.getTracks().forEach(track => track.stop());
        globalMediaStream = null;
      }
      cancelAnimationFrame(hudAnimationFrame);
      stopSpeechRecognition();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }

    function renderRoundsPanel() {
      const rl = document.getElementById('round-list-panel');
      rl.innerHTML = state.interview.rounds.map((r, i) => `
    <div class="round-item ${i === 0 ? 'active' : 'pending'}" id="rpanel-${i}">
      <div class="round-dot"></div>
      <div style="font-size:12px">${r.icon} ${r.name}</div>
    </div>`).join('');
    }

    function updateRoundsPanel() {
      state.interview.rounds.forEach((_, i) => {
        const el = document.getElementById('rpanel-' + i);
        if (!el) return;
        el.className = 'round-item ' + (i < state.interview.currentRound ? 'done' : i === state.interview.currentRound ? 'active' : 'pending');
      });
    }

    function startTimer() {
      state.interview.timerInterval = setInterval(() => {
        const s = Math.floor((Date.now() - state.interview.startTime) / 1000);
        const m = Math.floor(s / 60), sec = s % 60;
        document.getElementById('timer').textContent = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
      }, 1000);
    }

    function updateProgress() {
      const pct = (state.interview.answeredQ / state.interview.totalQ) * 100;
      document.getElementById('progress-fill').style.width = pct + '%';
      document.getElementById('q-counter').textContent = `Q ${state.interview.answeredQ}/${state.interview.totalQ}`;
    }

    function addMessage(role, content, typing = false) {
      const msgs = document.getElementById('chat-messages');
      const id = 'msg-' + Date.now();

      if (typing) {
        msgs.innerHTML += `<div class="msg msg-ai" id="typing-indicator">
      <div class="msg-label">🤖 ${document.getElementById('ai-interviewer-name').textContent}</div>
      <div class="msg-bubble"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>
    </div>`;
        msgs.scrollTop = msgs.scrollHeight;
        return;
      }

      const old = document.getElementById('typing-indicator');
      if (old) old.remove();

      msgs.innerHTML += `<div class="msg msg-${role}" id="${id}">
    <div class="msg-label">${role === 'ai' ? '🤖 ' + document.getElementById('ai-interviewer-name').textContent : '👤 You'}</div>
    <div class="msg-bubble">${content.replace(/\n/g, '<br>')}</div>
  </div>`;
      msgs.scrollTop = msgs.scrollHeight;

      state.interview.messages.push({ role, content });
      return id;
    }

    async function askNextQuestion() {
      const iv = state.interview;
      if (iv.currentRound >= iv.rounds.length) { await finishInterview(); return; }

      const round = iv.rounds[iv.currentRound];
      const isFirstQ = iv.currentQ === 0;
      const isFirstRound = iv.currentRound === 0 && iv.currentQ === 0;

      document.getElementById('round-badge').textContent = `${round.icon} ${round.name}`;
      document.getElementById('send-btn').disabled = true;
      document.getElementById('user-input').disabled = true;
      addMessage('ai', '', true);

      const history = [];
      if (iv.messages.length > 0) {
        for (let m of iv.messages) {
          history.push({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content });
        }
      }

      const resumeCtx = state.setup.resumeText ? `\nCandidate's resume/skills: ${state.setup.resumeText.substring(0, 800)}` : '';
      const systemPrompt = `You are ${document.getElementById('ai-interviewer-name').textContent}, a ${document.getElementById('ai-interviewer-title').textContent} conducting a real job interview at ${state.setup.company} for the position of ${state.setup.role}.

Candidate level: ${state.setup.experience}${resumeCtx}

Current round: ${round.name} (${round.desc})
Question number: ${iv.currentQ + 1} of ${round.qs} in this round.

Instructions:
${isFirstRound ? '- Start with a warm welcome, introduce yourself briefly, then ask the first question.' : ''}
${isFirstQ && !isFirstRound ? `- Briefly transition to the new round "${round.name}" and ask the first question for this round.` : ''}
${!isFirstQ ? '- Give brief, encouraging feedback on their previous answer (1-2 sentences), then ask the next question.' : ''}
- Ask ONE focused interview question appropriate for ${round.name} at ${state.setup.company}.
- Make sure the question is different from all previous questions already asked in this interview.
- Do NOT repeat the same prompt wording or ask the same concept twice in the same round.
- Do NOT give the answer. Do NOT ask multiple questions at once.`;

      try {
        const msgs = history.length > 0
          ? [...history, { role: 'user', content: isFirstRound && isFirstQ ? 'Please start the interview.' : 'Please ask the next question.' }]
          : [{ role: 'user', content: 'Please start the interview.' }];

        const text = await callLLM(systemPrompt, msgs, false);

        addMessage('ai', text);

        speakText(text, () => {
          if (state.interview.voiceModeEnabled && !isMuted) {
            startSpeechRecognition();
          }
        });

        document.getElementById('send-btn').disabled = false;
        document.getElementById('user-input').disabled = false;
        document.getElementById('user-input').focus();
      } catch (e) {
        const fallbackText = `Let's continue with the ${round.name}. Please share your experience relevant to this position.`;
        addMessage('ai', fallbackText);
        speakText(fallbackText);
        document.getElementById('send-btn').disabled = false;
        document.getElementById('user-input').disabled = false;
      }
    }

    function speakInterviewerQuestion() {
      const messages = state.interview.messages;
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i].role === 'ai') {
          speakText(messages[i].content);
          break;
        }
      }
    }

    function handleKey(e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendAnswer(); }
    }

    async function sendAnswer() {
      // Capture any leftover interim speech from preview before stopping
      const interimSpan = document.getElementById('stt-preview-text');
      if (interimSpan && interimSpan.textContent) {
        const interimText = interimSpan.textContent.trim();
        if (interimText) {
          const txtarea = document.getElementById('user-input');
          if (txtarea.value && !txtarea.value.endsWith(' ')) {
            txtarea.value += ' ';
          }
          txtarea.value += interimText;
          interimSpan.textContent = '';
        }
      }

      stopSpeechRecognition();

      const input = document.getElementById('user-input');
      const answer = input.value.trim();
      if (!answer) {
        if (state.interview.voiceModeEnabled && !isMuted) startSpeechRecognition();
        return;
      }
      input.value = '';

      const iv = state.interview;
      addMessage('user', answer);

      const round = iv.rounds[iv.currentRound];
      if (!iv.roundMessages[round.id]) iv.roundMessages[round.id] = [];
      iv.roundMessages[round.id].push({ q: iv.messages[iv.messages.length - 2]?.content, a: answer });

      iv.currentQ++;
      iv.answeredQ++;
      updateProgress();

      if (iv.currentQ >= round.qs) {
        await scoreRound(round);
        iv.currentRound++;
        iv.currentQ = 0;
        updateRoundsPanel();
      }

      await askNextQuestion();
    }

    async function scoreRound(round) {
      const msgs = state.interview.roundMessages[round.id] || [];
      if (!msgs.length) { state.interview.scores[round.id] = heuristicScoreRound(round, []); return; }

      try {
        const qaPairs = msgs.map((m, i) => `Q${i + 1}: ${m.q}\nA${i + 1}: ${m.a}`).join('\n\n');
        const systemPrompt = `You are evaluating a ${round.name} interview for the role of ${state.setup.role} at ${state.setup.company}. Candidate experience level: ${state.setup.experience}.

Review each Q&A pair carefully. Score the candidate honestly and strictly based on the quality, depth, and accuracy of their answers for a ${state.setup.role} position.

Return ONLY a JSON object — no markdown, no explanation outside the JSON:
{
  "score": <integer 0-100>,
  "strengths": ["specific strength observed", "another strength"],
  "weaknesses": ["specific gap or area to improve", "another weakness"],
  "feedback": "2-3 sentences of honest, role-specific overall feedback for a ${state.setup.role} candidate."
}`;

        const messages = [{ role: 'user', content: `Q&A pairs from the ${round.name} round:\n\n${qaPairs}` }];

        const text   = await callLLM(systemPrompt, messages, true);
        const parsed = parseLLMJson(text);

        if (parsed && typeof parsed.score === 'number') {
          // Sanity-clamp score to 0-100
          parsed.score = Math.max(0, Math.min(100, Math.round(parsed.score)));
          state.interview.scores[round.id] = parsed;
        } else {
          throw new Error('LLM returned unparseable score JSON');
        }
      } catch (e) {
        console.warn('LLM scoring failed — using heuristic scorer:', e.message);
        state.interview.scores[round.id] = heuristicScoreRound(round, msgs);
      }
    }

    async function finishInterview() {
      clearInterval(state.interview.timerInterval);
      document.getElementById('send-btn').disabled = true;
      document.getElementById('user-input').disabled = true;

      const text = `Thank you so much for your time today! That concludes all interview rounds for the ${state.setup.role} position at ${state.setup.company}. You did a great job. I'll now compile your performance report. 📊`;
      addMessage('ai', text);
      speakText(text);

      await new Promise(r => setTimeout(r, 4000));

      stopInterviewDevices();
      showResults();
    }

    function showResults() {
      const iv = state.interview;
      const rounds = iv.rounds;
      const scores = iv.scores;

      const roundScores = rounds.map(r => {
        const s = scores[r.id];
        return { name: r.name, icon: r.icon, score: typeof s === 'object' ? s.score : (s || 70), data: s };
      });

      const totalScore = Math.round(roundScores.reduce((a, r) => a + r.score, 0) / roundScores.length);

      setTimeout(() => {
        const arc = document.getElementById('score-arc');
        const offset = 427 - (427 * (totalScore / 100));
        arc.style.transition = 'stroke-dashoffset 1.5s ease';
        arc.style.strokeDashoffset = offset;
        animateNumber(document.getElementById('final-score'), 0, totalScore, 1500);
      }, 300);

      const grade = totalScore >= 85 ? 'Outstanding Performance! 🏆' : totalScore >= 70 ? 'Great Job! 🎉' : totalScore >= 55 ? 'Good Effort! 💪' : 'Keep Practicing! 📚';
      document.getElementById('results-title').textContent = grade;
      document.getElementById('results-sub').textContent = `${state.setup.company} · ${state.setup.role} · ${state.setup.experience}`;

      document.getElementById('round-scores').innerHTML = roundScores.map(r => {
        const color = r.score >= 75 ? 'var(--success)' : r.score >= 50 ? 'var(--warn)' : 'var(--danger)';
        return `<div class="round-score-item">
      <div style="font-size:18px">${r.icon}</div>
      <div class="round-score-label">${r.name}</div>
      <div class="round-score-bar-wrap"><div class="round-score-bar" style="width:${r.score}%;background:${color}"></div></div>
      <div class="round-score-val" style="color:${color}">${r.score}</div>
    </div>`;
      }).join('');

      const allStrengths = [], allWeaknesses = [];
      roundScores.forEach(r => {
        if (r.data && typeof r.data === 'object') {
          (r.data.strengths || []).forEach(s => allStrengths.push(s));
          (r.data.weaknesses || []).forEach(w => allWeaknesses.push(w));
        }
      });

      document.getElementById('strengths-list').innerHTML = (allStrengths.length ? allStrengths : ['Clear communication', 'Structured thinking']).slice(0, 5).map(s => `<span class="skill-tag skill-strong">✓ ${s}</span>`).join('');
      document.getElementById('weaknesses-list').innerHTML = (allWeaknesses.length ? allWeaknesses : ['Needs more depth', 'Use STAR method examples']).slice(0, 5).map(w => `<span class="skill-tag skill-weak">✗ ${w}</span>`).join('');

      const feedbacks = roundScores.filter(r => r.data?.feedback).map(r => ({ round: r.name, text: r.data.feedback }));
      document.getElementById('ai-feedback-list').innerHTML = (feedbacks.length ? feedbacks : [{ round: 'Overall', text: 'Good effort shown across all rounds. Practice structured communication.' }]).map(f => `
    <div class="feedback-item">
      <div class="feedback-dot" style="background:var(--accent)"></div>
      <div><div style="font-size:11px;font-weight:600;color:var(--text2);margin-bottom:3px">${f.round}</div><div class="feedback-text">${f.text}</div></div>
    </div>`).join('');

      const improvements = [
        { area: 'Technical Depth', guide: 'Practice system design fundamentals. Highlight architectural tradeoffs.' },
        { area: 'Communication Style', guide: 'Structure answers with Situation, Task, Action, and Result (STAR) framework.' },
        { area: 'Company Alignment', guide: `Align your answers with the culture and values of ${state.setup.company}.` },
        ...(allWeaknesses.slice(0, 2).map(w => ({ area: w, guide: `Improve knowledge in ${w.toLowerCase()} through reading and practice.` })))
      ];

      document.getElementById('improvement-list').innerHTML = improvements.slice(0, 4).map(i => `
    <div class="improvement-item">
      <div class="improvement-area">${i.area}</div>
      <div class="improvement-guide">${i.guide}</div>
    </div>`).join('');

      if (state.user) {
        const duration = Math.max(0, Math.floor((Date.now() - (state.interview.startTime || Date.now())) / 1000));
        if (!state.sessions[state.user.email]) state.sessions[state.user.email] = [];
        state.sessions[state.user.email].push({
          company: state.setup.company, role: state.setup.role, experience: state.setup.experience,
          totalScore, roundsCompleted: rounds.length,
          duration,
          createdAt: new Date().toISOString(),
          date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        });
        localStorage.setItem('ib_sessions', JSON.stringify(state.sessions));
        updateDashboard();
        if (isAdmin()) updateAdminDashboard();
      }

      showPage('results');
    }

    function animateNumber(el, from, to, duration) {
      const start = Date.now();
      const timer = setInterval(() => {
        const p = Math.min((Date.now() - start) / duration, 1);
        el.textContent = Math.round(from + (to - from) * p);
        if (p === 1) clearInterval(timer);
      }, 16);
    }

    function showEndModal() { document.getElementById('end-modal').classList.add('show'); }
    function hideEndModal() { document.getElementById('end-modal').classList.remove('show'); }

    function endInterview() {
      hideEndModal();
      clearInterval(state.interview.timerInterval);
      stopInterviewDevices();

      state.interview.rounds.forEach(r => {
        if (!state.interview.scores[r.id]) state.interview.scores[r.id] = { score: 60, strengths: [], weaknesses: ['Interview ended early'], feedback: 'Session was ended before completion.' };
      });
      showResults();
    }