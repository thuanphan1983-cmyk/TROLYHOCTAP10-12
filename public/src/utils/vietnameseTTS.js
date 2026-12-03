/**
 * vietnameseTTS.js
 * Bo doc Tieng Viet giong Nam (Thay giao) / Nu (Co giao) qua HTML5 <audio> va Cloud TTS,
 * kem bo loc Web Speech API nghiem ngat chi cho phep giong vi-VN (tuyet doi khong doc tieng Anh)
 * va bo phien am ky hieu Toan hoc / LaTeX sang Tieng Viet thuan tuy.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else if (!root.VietnameseTTS || !root.VietnameseTTS.__isVietnameseTTS) {
    root.VietnameseTTS = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var VOICE_PROFILES = {
    male: {
      id: 'male',
      label: 'Giọng Thầy Giáo (Nam)',
      shortLabel: 'Thầy (Nam)',
      edgeVoice: 'vi-VN-NamMinhNeural',
      fptVoice: 'leminh', // leminh (Nam mien Trung) / minhquang (Nam mien Bac)
      fptFallbackVoice: 'minhquang'
    },
    female: {
      id: 'female',
      label: 'Giọng Cô Giáo (Nữ)',
      shortLabel: 'Cô (Nữ)',
      edgeVoice: 'vi-VN-HoaiMyNeural',
      fptVoice: 'banmai',
      fptFallbackVoice: 'linhsan'
    }
  };

  var MAX_CHUNK_LEN = 165;
  var STORAGE_GENDER_KEY = 'troly_tts_gender';
  var STORAGE_FPT_KEY = 'FPT_TTS_API_KEY';

  var audioCache = new Map(); // cacheKey -> objectUrl | remoteUrl
  var state = {
    gender: 'male',
    rate: 1,
    muted: false,
    isSpeaking: false,
    isPaused: false,
    activeProvider: null, // 'fpt-ai' | 'edge-neural' | 'google-tts' | 'web-speech-vi' | 'silent'
    activeVoiceName: '',
    missingViVoice: false,
    lastRequest: null
  };

  // Load saved gender safely
  try {
    if (root && root.localStorage) {
      var savedGender = root.localStorage.getItem(STORAGE_GENDER_KEY);
      if (savedGender === 'male' || savedGender === 'female') {
        state.gender = savedGender;
      }
    }
  } catch (e) {}

  var playbackToken = 0;
  var activeAudio = null;
  var activeUtterance = null;
  var activePlaybackCancel = null;
  var edgeApiStatus = 'unknown'; // 'unknown' | 'available' | 'unavailable'

  /**
   * Thay the lenh LaTeX co dau ngoac nhon long nhau (\frac{a}{b}, \sqrt{x}, \sqrt[n]{x})
   */
  function findMatchingBrace(str, openIdx) {
    if (str[openIdx] !== '{') return -1;
    var depth = 0;
    for (var i = openIdx; i < str.length; i++) {
      if (str[i] === '{') depth++;
      else if (str[i] === '}') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function replaceLatexFractionsAndRoots(input) {
    var s = String(input || '');
    var guard = 0;

    // \frac{num}{den}, \dfrac{num}{den}, \tfrac{num}{den}
    while (guard++ < 30) {
      var fracMatch = /\\(?:d|t)?frac\s*\{/.exec(s);
      if (!fracMatch) break;
      var numStart = fracMatch.index + fracMatch[0].length - 1;
      var numEnd = findMatchingBrace(s, numStart);
      if (numEnd === -1) break;
      var afterNum = s.slice(numEnd + 1);
      var wsMatch = /^\s*\{/.exec(afterNum);
      if (!wsMatch) break;
      var denStart = numEnd + 1 + wsMatch[0].length - 1;
      var denEnd = findMatchingBrace(s, denStart);
      if (denEnd === -1) break;

      var num = s.slice(numStart + 1, numEnd).trim();
      var den = s.slice(denStart + 1, denEnd).trim();
      var replacement = ' ' + num + ' phần ' + den + ' ';
      s = s.slice(0, fracMatch.index) + replacement + s.slice(denEnd + 1);
    }

    guard = 0;
    // \sqrt[n]{x} and \sqrt{x}
    while (guard++ < 30) {
      var sqrtMatch = /\\sqrt(?:\s*\[([^\]]+)\])?\s*\{/.exec(s);
      if (!sqrtMatch) break;
      var rootOrder = sqrtMatch[1] ? sqrtMatch[1].trim() : '';
      var bodyStart = sqrtMatch.index + sqrtMatch[0].length - 1;
      var bodyEnd = findMatchingBrace(s, bodyStart);
      if (bodyEnd === -1) break;
      var body = s.slice(bodyStart + 1, bodyEnd).trim();
      var prefix = rootOrder ? ('căn bậc ' + rootOrder + ' của ') : 'căn bậc hai của ';
      s = s.slice(0, sqrtMatch.index) + ' ' + prefix + body + ' ' + s.slice(bodyEnd + 1);
    }

    return s;
  }

  /**
   * Chuyen doi van ban co chua ky hieu Toan hoc / LaTeX sang Tieng Viet tu nhien 100%
   */
  function mathToVietnameseSpeech(rawText) {
    if (rawText == null) return '';
    var text = String(rawText);

    // Loai bo the HTML an toan neu co va giai ma thuc the HTML co ban
    text = text
      .replace(/<\/?(?:div|span|p|br|b|strong|i|em|u|ul|ol|li|table|thead|tbody|tr|td|th|sub|sup|code|pre|h[1-6]|small)\b[^>]*>/gi, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, ' và ')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, ' ')
      .replace(/&#39;/gi, "'")
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}↗↘]/gu, ' ')
      .replace(/\*\*|\*|`+/g, ' ');

    // Bo dau phan cach LaTeX $...$, $$...$$, \(...\), \[...\]
    text = text
      .replace(/\$\$/g, ' ')
      .replace(/\$/g, ' ')
      .replace(/\\\[|\\\]|\\\(|\\\)/g, ' ')
      .replace(/\\(?:left|right|big|Big|bigg|Bigg|displaystyle|limits)\b/g, ' ')
      .replace(/\\(?:quad|qquad)\b|\\[,;:!]/g, ' ');

    // Chuyen \text{...}, \mathrm{...}, \mathbf{...}, \overline{...}
    text = text.replace(/\\(?:text|mbox|mathrm|mathbf|mathit|operatorname)\s*\{([^}]*)\}/g, ' $1 ');

    // Xu ly phan so & can thuc
    text = replaceLatexFractionsAndRoots(text);

    // Cac tap hop so & ky hieu logic
    text = text
      .replace(/\\mathbb\s*\{?R\}?/g, 'R')
      .replace(/\\mathbb\s*\{?N\}?/g, 'N')
      .replace(/\\mathbb\s*\{?Z\}?/g, 'Z')
      .replace(/\\mathbb\s*\{?Q\}?/g, 'Q')
      .replace(/\\mathbb\s*\{?C\}?/g, 'C')
      .replace(/\bℝ\b|ℝ/g, 'R')
      .replace(/\bℕ\b|ℕ/g, 'N')
      .replace(/\bℤ\b|ℤ/g, 'Z');

    // Vo cuc & khoang vo cuc
    text = text
      .replace(/\+\s*\\infty|\+\s*∞/g, ' dương vô cực ')
      .replace(/-\s*\\infty|-\s*∞/g, ' âm vô cực ')
      .replace(/\\infty|∞/g, ' vô cực ');

    // Dao ham & ham so thuong gap (f'(x), f''(x), y', y'', f(x))
    text = text
      .replace(/([a-zA-Z])''\s*\(\s*([^)]+?)\s*\)/g, '$1 hai phẩy $2')
      .replace(/([a-zA-Z])'\s*\(\s*([^)]+?)\s*\)/g, '$1 phẩy $2')
      .replace(/([a-zA-Z])''/g, '$1 hai phẩy')
      .replace(/([a-zA-Z])'/g, '$1 phẩy')
      .replace(/\b([fghuvFGH])\s*\(\s*([a-zA-Z0-9_]+)\s*\)/g, '$1 $2');

    // Ky hieu logic, tap hop, mui ten
    text = text
      .replace(/\\forall|∀/g, ' với mọi ')
      .replace(/\\exists|∃/g, ' tồn tại ')
      .replace(/\\notin|∉/g, ' không thuộc ')
      .replace(/\\in\b|∈/g, ' thuộc ')
      .replace(/\\subseteq|\\subset|⊂|⊆/g, ' là tập con của ')
      .replace(/\\cup|∪/g, ' hợp ')
      .replace(/\\cap|∩/g, ' giao ')
      .replace(/\\setminus/g, ' hiệu ')
      .replace(/\\emptyset|\\varnothing|∅/g, ' tập rỗng ')
      .replace(/\\Leftrightarrow|\\iff|⇔|<=>/g, ' khi và chỉ khi ')
      .replace(/\\Rightarrow|\\implies|⇒|=>/g, ' suy ra ')
      .replace(/\\leftrightarrow|↔/g, ' tương đương ')
      .replace(/\\rightarrow|\\to|→/g, ' tiến tới ');

    // So sanh (truoc khi xu ly so am/duong)
    text = text
      .replace(/\\geqslant|\\geq|\\ge|≥|>=/g, ' lớn hơn hoặc bằng ')
      .replace(/\\leqslant|\\leq|\\le|≤|<=/g, ' nhỏ hơn hoặc bằng ')
      .replace(/\\neq|\\ne|≠|!=/g, ' khác ')
      .replace(/\\approx|≈/g, ' xấp xỉ ')
      .replace(/\\equiv|≡/g, ' đồng nhất với ')
      .replace(/>/g, ' lớn hơn ')
      .replace(/</g, ' nhỏ hơn ')
      .replace(/=/g, ' bằng ');

    // Luy thua & chi so duoi
    text = text
      .replace(/²/g, ' bình phương')
      .replace(/³/g, ' lập phương')
      .replace(/\^\s*\{?\s*2\s*\}?/g, ' bình phương')
      .replace(/\^\s*\{?\s*3\s*\}?/g, ' lập phương')
      .replace(/\^\s*\{([^}]+)\}/g, ' mũ $1')
      .replace(/\^\s*(-?[a-zA-Z0-9]+)/g, ' mũ $1')
      .replace(/_\s*\{([^}]+)\}/g, ' $1')
      .replace(/_\s*([a-zA-Z0-9]+)/g, ' $1');

    // Ham luong giac, mu, logarit, gioi han, tich phan
    text = text
      .replace(/\\lim\b/g, ' giới hạn ')
      .replace(/\\ln\b/g, ' lô ga rít tự nhiên ')
      .replace(/\\log\b/g, ' lô ga rít ')
      .replace(/\\sin\b/g, ' sin ')
      .replace(/\\cos\b/g, ' cốt ')
      .replace(/\\tan\b/g, ' tang ')
      .replace(/\\cot\b/g, ' cô tang ')
      .replace(/\\int\b|∫/g, ' tích phân ')
      .replace(/\\sum\b|∑/g, ' tổng ');

    // Chu Hy Lap
    text = text
      .replace(/\\Delta|Δ/g, ' đen ta ')
      .replace(/\\delta|δ/g, ' đen ta ')
      .replace(/\\alpha|α/g, ' an pha ')
      .replace(/\\beta|β/g, ' bê ta ')
      .replace(/\\gamma|γ/g, ' gam ma ')
      .replace(/\\pi|π/g, ' pi ')
      .replace(/\\varphi|\\phi|φ|ϕ/g, ' phi ')
      .replace(/\\omega|ω/g, ' ô mê ga ')
      .replace(/\\theta|θ/g, ' thê ta ')
      .replace(/\\lambda|λ/g, ' lam đa ');

    // Phep tinh
    text = text
      .replace(/\\pm|±/g, ' cộng trừ ')
      .replace(/\\cdot|\\times|×|·/g, ' nhân ')
      .replace(/\\div|÷/g, ' chia ')
      .replace(/\s+\+\s+/g, ' cộng ')
      .replace(/(\w|\))\s*\+\s*(\w|\()/g, '$1 cộng $2')
      .replace(/(\w|\))\s*-\s*(\w|\()/g, '$1 trừ $2')
      .replace(/\s-\s(?=\d|[a-zA-Z])/g, ' trừ ');

    // Don dep ky tu LaTeX con sot
    text = text
      .replace(/\\([{}%$&_#])/g, ' $1 ')
      .replace(/\\[a-zA-Z]+/g, ' ')
      .replace(/[\\{}|]/g, ' ')
      .replace(/\(\s*([^;()]+)\s*;\s*([^;()]+)\s*\)/g, 'khoảng $1 đến $2')
      .replace(/\[\s*([^;\[\]]+)\s*;\s*([^;\[\]]+)\s*\]/g, 'đoạn $1 đến $2')
      .replace(/\s+/g, ' ')
      .trim();

    return text;
  }

  /**
   * Cat van ban thanh tung doan <= maxLen ky tu de tuong thich Google TTS & doc muot ma
   */
  function chunkTextForTTS(rawText, maxLen) {
    var limit = typeof maxLen === 'number' && maxLen > 20 ? maxLen : MAX_CHUNK_LEN;
    var cleaned = String(rawText || '').replace(/\s+/g, ' ').trim();
    if (!cleaned) return [];
    if (cleaned.length <= limit) return [cleaned];

    var rawSentences = cleaned
      .split(/(?<=[.!?;:\n])\s+/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);

    var chunks = [];
    var current = '';

    function pushSegment(seg) {
      if (!seg) return;
      if (!current) {
        current = seg;
      } else if (current.length + 1 + seg.length <= limit) {
        current += ' ' + seg;
      } else {
        chunks.push(current);
        current = seg;
      }
    }

    for (var i = 0; i < rawSentences.length; i++) {
      var sentence = rawSentences[i];
      if (sentence.length <= limit) {
        pushSegment(sentence);
      } else {
        // Tach theo dau phay truoc
        var clauses = sentence.split(/,\s+/).map(function (c) { return c.trim(); }).filter(Boolean);
        for (var j = 0; j < clauses.length; j++) {
          var clause = clauses[j];
          if (clause.length <= limit) {
            pushSegment(clause);
          } else {
            // Cat theo tu neu menh de van qua dai
            if (current) {
              chunks.push(current);
              current = '';
            }
            var words = clause.split(/\s+/);
            var buf = '';
            for (var k = 0; k < words.length; k++) {
              var w = words[k];
              if (w.length > limit) {
                if (buf) { chunks.push(buf); buf = ''; }
                for (var p = 0; p < w.length; p += limit) {
                  chunks.push(w.slice(p, p + limit));
                }
              } else if (!buf) {
                buf = w;
              } else if (buf.length + 1 + w.length <= limit) {
                buf += ' ' + w;
              } else {
                chunks.push(buf);
                buf = w;
              }
            }
            if (buf) pushSegment(buf);
          }
        }
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  /**
   * Bo loc NGHIEM NGAT giong doc Tieng Viet trong Web Speech API.
   * Tra ve null neu may KHONG co bat ky giong vi-VN nao -> TUYET DOI KHONG fallback tieng Anh.
   */
  function isVietnameseVoice(voice) {
    if (!voice) return false;
    var lang = String(voice.lang || '').toLowerCase().trim();
    var name = String(voice.name || '').toLowerCase();
    if (/^vi([-_]|$)/.test(lang)) return true;
    if (
      name.indexOf('vietnam') !== -1 ||
      name.indexOf('tiếng việt') !== -1 ||
      name.indexOf('tieng viet') !== -1 ||
      name.indexOf('namminh') !== -1 ||
      name.indexOf('hoaimy') !== -1 ||
      name.indexOf('minhquang') !== -1 ||
      name.indexOf('leminh') !== -1
    ) {
      return true;
    }
    return false;
  }

  function scoreVietnameseVoice(voice, gender) {
    var name = String(voice.name || '').toLowerCase();
    var lang = String(voice.lang || '').toLowerCase();
    var score = 0;

    if (lang === 'vi-vn' || lang === 'vi_vn') score += 20;
    if (name.indexOf('natural') !== -1 || name.indexOf('neural') !== -1 || name.indexOf('online') !== -1) {
      score += 25;
    }

    if (gender === 'female') {
      if (name.indexOf('hoaimy') !== -1) score += 120;
      if (name.indexOf('banmai') !== -1) score += 110;
      if (name.indexOf('linh') !== -1 || name.indexOf('mai') !== -1 || name.indexOf('lan') !== -1) score += 80;
      if (name.indexOf('female') !== -1 || name.indexOf('nữ') !== -1 || name.indexOf('nu') !== -1) score += 70;
      if (name.indexOf('namminh') !== -1 || /\bmale\b/.test(name)) score -= 30;
    } else {
      // Mac dinh: uu tien giong Nam Tieng Viet
      if (name.indexOf('namminh') !== -1) score += 130;
      if (name.indexOf('minhquang') !== -1 || name.indexOf('leminh') !== -1) score += 115;
      if (/\ban\b/.test(name) || name.indexOf('microsoft an') !== -1) score += 95;
      if (/\bminh\b/.test(name)) score += 90;
      if (/\bmale\b/.test(name) || /\bnam\b/.test(name)) score += 75;
      if (name.indexOf('hoaimy') !== -1 || /\bfemale\b/.test(name) || name.indexOf('nữ') !== -1) score -= 25;
    }

    return score;
  }

  function pickStrictVietnameseWebVoice(voicesList, gender) {
    var list = Array.isArray(voicesList) ? voicesList : [];
    var viVoices = list.filter(isVietnameseVoice);
    if (!viVoices.length) return null;

    var targetGender = gender === 'female' ? 'female' : 'male';
    viVoices.sort(function (a, b) {
      return scoreVietnameseVoice(b, targetGender) - scoreVietnameseVoice(a, targetGender);
    });
    return viVoices[0];
  }

  function waitForVietnameseWebVoice(gender) {
    return new Promise(function (resolve) {
      if (!root || !root.speechSynthesis || typeof root.speechSynthesis.getVoices !== 'function') {
        resolve(null);
        return;
      }
      var synth = root.speechSynthesis;
      var immediate = pickStrictVietnameseWebVoice(synth.getVoices(), gender);
      if (immediate) {
        resolve(immediate);
        return;
      }

      var settled = false;
      var finish = function () {
        if (settled) return;
        settled = true;
        if (typeof synth.removeEventListener === 'function') {
          try { synth.removeEventListener('voiceschanged', onVoices); } catch (e) {}
        }
        resolve(pickStrictVietnameseWebVoice(synth.getVoices(), gender));
      };
      var onVoices = function () { finish(); };

      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', onVoices);
      }
      setTimeout(finish, 350);
    });
  }

  function getConfiguredFptKey() {
    if (root && typeof root.FPT_AI_TTS_KEY === 'string' && root.FPT_AI_TTS_KEY.trim()) {
      return root.FPT_AI_TTS_KEY.trim();
    }
    try {
      if (root && root.localStorage) {
        var k = root.localStorage.getItem(STORAGE_FPT_KEY);
        if (k && k.trim()) return k.trim();
      }
    } catch (e) {}
    return '';
  }

  function canUseEdgeApiEndpoint() {
    if (edgeApiStatus === 'unavailable') return false;
    try {
      if (root && root.location && root.location.protocol) {
        return root.location.protocol === 'http:' || root.location.protocol === 'https:';
      }
    } catch (e) {}
    return false;
  }

  function clampRate(r) {
    var num = parseFloat(r);
    if (!isFinite(num) || num <= 0) return 1;
    return Math.min(2, Math.max(0.5, num));
  }

  /**
   * Phat mot nguon am thanh (Blob URL hoac HTTP URL) qua HTML5 <audio> duy nhat
   */
  function playHtml5AudioUrl(url, token, rate) {
    return new Promise(function (resolve, reject) {
      if (token !== playbackToken) {
        reject(new Error('CANCELLED'));
        return;
      }
      var AudioCtor = root && (root.Audio || (root.window && root.window.Audio));
      if (typeof AudioCtor !== 'function') {
        reject(new Error('NO_HTML5_AUDIO'));
        return;
      }

      var audio = new AudioCtor();
      activeAudio = audio;
      var settled = false;
      var startTimer = null;
      var myCancel = null;

      try { audio.crossOrigin = 'anonymous'; } catch (e) {}
      try { audio.setAttribute && audio.setAttribute('referrerpolicy', 'no-referrer'); } catch (e) {}
      audio.preload = 'auto';
      audio.playbackRate = clampRate(rate);

      function cleanupListeners() {
        if (startTimer) {
          clearTimeout(startTimer);
          startTimer = null;
        }
        audio.onplaying = null;
        audio.onended = null;
        audio.onerror = null;
        if (activeAudio === audio) {
          activeAudio = null;
        }
        if (activePlaybackCancel === myCancel) {
          activePlaybackCancel = null;
        }
      }

      function fail(err) {
        if (settled) return;
        settled = true;
        cleanupListeners();
        try { audio.pause(); } catch (e) {}
        reject(err || new Error('AUDIO_ERROR'));
      }

      myCancel = function () {
        fail(new Error('CANCELLED'));
      };
      activePlaybackCancel = myCancel;

      function succeed() {
        if (settled) return;
        settled = true;
        cleanupListeners();
        resolve();
      }

      startTimer = setTimeout(function () {
        if (!settled && !state.isPaused && audio.paused && audio.currentTime === 0) {
          fail(new Error('AUDIO_LOAD_TIMEOUT'));
        }
      }, 6500);

      audio.onplaying = function () {
        if (startTimer) {
          clearTimeout(startTimer);
          startTimer = null;
        }
        if (token !== playbackToken) {
          fail(new Error('CANCELLED'));
          return;
        }
        audio.playbackRate = clampRate(state.rate);
      };

      audio.onended = function () {
        succeed();
      };

      audio.onerror = function () {
        fail(new Error('AUDIO_DECODE_OR_NETWORK_ERROR'));
      };

      audio.src = url;
      var playPromise;
      try {
        playPromise = audio.play();
      } catch (err) {
        fail(err);
        return;
      }

      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(function () {
          if (token !== playbackToken) {
            fail(new Error('CANCELLED'));
          } else {
            audio.playbackRate = clampRate(state.rate);
          }
        }).catch(function (err) {
          fail(err);
        });
      }
    });
  }

  /**
   * Provider 1: FPT.AI TTS (neu giao vien/he thong cau hinh API Key)
   */
  async function trySpeakViaFptAI(speechText, gender, token) {
    var apiKey = getConfiguredFptKey();
    if (!apiKey || typeof root.fetch !== 'function') return false;

    var profile = VOICE_PROFILES[gender] || VOICE_PROFILES.male;
    var chunks = chunkTextForTTS(speechText, 450);

    for (var i = 0; i < chunks.length; i++) {
      if (token !== playbackToken) return true;
      var chunk = chunks[i];
      var cacheKey = 'fpt:' + profile.fptVoice + ':' + chunk;
      var playableUrl = audioCache.get(cacheKey);

      if (!playableUrl) {
        var resp = await root.fetch('https://api.fpt.ai/hmi/tts/v5', {
          method: 'POST',
          headers: {
            'api-key': apiKey,
            'voice': profile.fptVoice,
            'format': 'mp3',
            'Cache-Control': 'no-cache'
          },
          body: chunk
        });
        if (token !== playbackToken) throw new Error('CANCELLED');
        if (!resp.ok) throw new Error('FPT_HTTP_' + resp.status);
        var json = await resp.json();
        if (token !== playbackToken) throw new Error('CANCELLED');
        if (!json || !json.async) throw new Error('FPT_NO_ASYNC_URL');
        playableUrl = json.async;
        audioCache.set(cacheKey, playableUrl);
      }

      if (token !== playbackToken) throw new Error('CANCELLED');
      state.activeProvider = 'fpt-ai';
      state.activeVoiceName = 'FPT.AI (' + profile.fptVoice + ')';
      await playHtml5AudioUrl(playableUrl, token, state.rate);
    }
    return true;
  }

  /**
   * Provider 2: Microsoft Edge Neural TTS qua Vercel API Route (/api/tts)
   */
  async function trySpeakViaEdgeApi(speechText, gender, token) {
    if (!canUseEdgeApiEndpoint() || typeof root.fetch !== 'function') return false;

    var profile = VOICE_PROFILES[gender] || VOICE_PROFILES.male;
    var chunks = chunkTextForTTS(speechText, 380);

    for (var i = 0; i < chunks.length; i++) {
      if (token !== playbackToken) return true;
      var chunk = chunks[i];
      var cacheKey = 'edge:' + profile.edgeVoice + ':' + chunk;
      var objectUrl = audioCache.get(cacheKey);

      if (!objectUrl) {
        var resp = await root.fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: chunk,
            voice: profile.edgeVoice,
            gender: profile.id
          })
        });
        if (token !== playbackToken) throw new Error('CANCELLED');

        var ct = String((resp.headers && resp.headers.get && resp.headers.get('content-type')) || '').toLowerCase();
        if (resp.status === 404 || resp.status === 405 || (ct.indexOf('text/html') !== -1)) {
          edgeApiStatus = 'unavailable';
          throw new Error('EDGE_ENDPOINT_UNAVAILABLE');
        }
        if (!resp.ok || ct.indexOf('audio') === -1) {
          throw new Error('EDGE_API_ERROR_' + resp.status);
        }

        var blob = await resp.blob();
        if (token !== playbackToken) throw new Error('CANCELLED');
        if (!blob || blob.size < 100) {
          throw new Error('EDGE_EMPTY_AUDIO');
        }
        edgeApiStatus = 'available';
        objectUrl = root.URL.createObjectURL(blob);
        audioCache.set(cacheKey, objectUrl);
      }

      if (token !== playbackToken) throw new Error('CANCELLED');
      state.activeProvider = 'edge-neural';
      state.activeVoiceName = profile.edgeVoice;
      await playHtml5AudioUrl(objectUrl, token, state.rate);
    }
    return true;
  }

  /**
   * Provider 3: Google Translate TTS (HTML5 <audio>, chunk <= 165 ky tu, tl=vi)
   */
  function buildGoogleTtsUrl(chunkText) {
    return 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q=' + encodeURIComponent(chunkText);
  }

  async function trySpeakViaGoogleTts(speechText, token) {
    var isOnline = (root && root.navigator && root.navigator.onLine === false) ? false : true;
    if (!isOnline) throw new Error('OFFLINE');

    var chunks = chunkTextForTTS(speechText, MAX_CHUNK_LEN);
    for (var i = 0; i < chunks.length; i++) {
      if (token !== playbackToken) return true;
      var url = buildGoogleTtsUrl(chunks[i]);
      state.activeProvider = 'google-tts';
      state.activeVoiceName = 'Google Cloud Tiếng Việt (vi-VN)';
      await playHtml5AudioUrl(url, token, state.rate);
    }
    return true;
  }

  /**
   * Provider 4 (Offline Fallback): Web Speech API VOI BO LOC NGHIEM NGAT vi-VN.
   * Neu khong co giong vi-VN -> KHONG doc tieng Anh, bao loi cho UI hien toast.
   */
  async function trySpeakViaStrictWebSpeech(speechText, gender, token) {
    if (!root || !root.speechSynthesis || typeof root.SpeechSynthesisUtterance !== 'function') {
      return { ok: false, reason: 'NO_SPEECH_SYNTHESIS' };
    }

    var viVoice = await waitForVietnameseWebVoice(gender);
    if (token !== playbackToken) return { ok: true, cancelled: true };

    if (!viVoice) {
      return { ok: false, reason: 'NO_VI_VOICE' };
    }

    state.activeProvider = 'web-speech-vi';
    state.activeVoiceName = viVoice.name || 'Web Speech (vi-VN)';
    state.missingViVoice = false;

    await new Promise(function (resolve) {
      var synth = root.speechSynthesis;
      try { synth.cancel(); } catch (e) {}

      var utt = new root.SpeechSynthesisUtterance(speechText);
      activeUtterance = utt;
      utt.voice = viVoice;
      utt.lang = viVoice.lang || 'vi-VN';
      utt.rate = clampRate(state.rate);
      utt.pitch = gender === 'male' ? 0.96 : 1.05;

      var settled = false;
      var myCancel = null;
      function done() {
        if (settled) return;
        settled = true;
        if (activeUtterance === utt) activeUtterance = null;
        if (activePlaybackCancel === myCancel) activePlaybackCancel = null;
        resolve();
      }
      myCancel = done;
      activePlaybackCancel = myCancel;
      utt.onend = done;
      utt.onerror = done;

      try {
        synth.speak(utt);
      } catch (e) {
        done();
      }
    });

    return { ok: true };
  }

  function abortCurrentMedia() {
    var cancelCb = activePlaybackCancel;
    activePlaybackCancel = null;

    if (activeAudio) {
      try {
        activeAudio.onplaying = null;
        activeAudio.onended = null;
        activeAudio.onerror = null;
        activeAudio.pause();
        activeAudio.src = '';
      } catch (e) {}
      activeAudio = null;
    }

    if (root && root.speechSynthesis) {
      try { root.speechSynthesis.cancel(); } catch (e) {}
    }
    activeUtterance = null;

    if (typeof cancelCb === 'function') {
      try { cancelCb(); } catch (e) {}
    }
  }

  /**
   * Dung toan bo am thanh ngay lap tuc (chong chong giong 100%)
   */
  function stop() {
    playbackToken++;
    state.isSpeaking = false;
    state.isPaused = false;
    abortCurrentMedia();
  }

  function pause() {
    state.isPaused = true;
    if (activeAudio) {
      try { activeAudio.pause(); } catch (e) {}
    }
    if (root && root.speechSynthesis) {
      try { root.speechSynthesis.pause(); } catch (e) {}
    }
  }

  function resume() {
    state.isPaused = false;
    if (activeAudio) {
      try { activeAudio.play(); } catch (e) {}
    }
    if (root && root.speechSynthesis) {
      try { root.speechSynthesis.resume(); } catch (e) {}
    }
  }

  function setRate(newRate) {
    state.rate = clampRate(newRate);
    if (activeAudio) {
      try { activeAudio.playbackRate = state.rate; } catch (e) {}
    }
  }

  function setGender(newGender) {
    var normalized = newGender === 'female' ? 'female' : 'male';
    state.gender = normalized;
    try {
      if (root && root.localStorage) {
        root.localStorage.setItem(STORAGE_GENDER_KEY, normalized);
      }
    } catch (e) {}
    return normalized;
  }

  function setMuted(isMuted) {
    state.muted = Boolean(isMuted);
    if (state.muted) {
      stop();
    }
  }

  function resetProviderHints() {
    edgeApiStatus = 'unknown';
    state.missingViVoice = false;
  }

  /**
   * Phat giong giang Tieng Viet voi pipeline:
   *   FPT.AI (neu co key) -> /api/tts (Microsoft Edge Neural vi-VN-NamMinhNeural / vi-VN-HoaiMyNeural)
   *   -> Google Translate TTS (HTML5 <audio> tl=vi) -> Web Speech vi-VN nghiem ngat (NO English)
   */
  async function speak(rawText, options) {
    var opts = options || {};
    var myToken = ++playbackToken;

    // Stop previous audio without bumping token again
    abortCurrentMedia();

    var gender = opts.gender === 'female' ? 'female' : (opts.gender === 'male' ? 'male' : state.gender);
    if (typeof opts.rate === 'number') state.rate = clampRate(opts.rate);

    state.lastRequest = { rawText: rawText, options: opts };

    var speechText = opts.alreadyVietnameseSpeech ? String(rawText || '').trim() : mathToVietnameseSpeech(rawText);
    if (!speechText || state.muted) {
      state.isSpeaking = false;
      state.activeProvider = 'silent';
      if (typeof opts.onEnd === 'function') opts.onEnd({ provider: 'silent', reason: state.muted ? 'MUTED' : 'EMPTY' });
      return { ok: true, provider: 'silent' };
    }

    state.isSpeaking = true;
    state.isPaused = false;
    state.missingViVoice = false;

    if (typeof opts.onStart === 'function') {
      try { opts.onStart({ gender: gender, speechText: speechText }); } catch (e) {}
    }

    var completed = false;
    var providerUsed = null;

    // 1. FPT.AI
    if (!completed && myToken === playbackToken) {
      try {
        if (await trySpeakViaFptAI(speechText, gender, myToken)) {
          completed = true;
          providerUsed = 'fpt-ai';
        }
      } catch (e) {
        if ((e && e.message === 'CANCELLED') || myToken !== playbackToken) return { ok: false, cancelled: true };
      }
    }

    // 2. Microsoft Edge Neural TTS via /api/tts
    if (!completed && myToken === playbackToken) {
      try {
        if (await trySpeakViaEdgeApi(speechText, gender, myToken)) {
          completed = true;
          providerUsed = 'edge-neural';
        }
      } catch (e) {
        if ((e && e.message === 'CANCELLED') || myToken !== playbackToken) return { ok: false, cancelled: true };
      }
    }

    // 3. Google Translate TTS (<audio> tl=vi)
    if (!completed && myToken === playbackToken) {
      try {
        if (await trySpeakViaGoogleTts(speechText, myToken)) {
          completed = true;
          providerUsed = 'google-tts';
        }
      } catch (e) {
        if ((e && e.message === 'CANCELLED') || myToken !== playbackToken) return { ok: false, cancelled: true };
      }
    }

    // 4. Web Speech API voi bo loc NGHIEM NGAT vi-VN (khong doc tieng Anh)
    if (!completed && myToken === playbackToken) {
      var wsRes = await trySpeakViaStrictWebSpeech(speechText, gender, myToken);
      if (wsRes.cancelled || myToken !== playbackToken) {
        return { ok: false, cancelled: true };
      }
      if (wsRes.ok) {
        completed = true;
        providerUsed = 'web-speech-vi';
      } else {
        state.missingViVoice = true;
        state.activeProvider = 'silent';
        state.isSpeaking = false;
        if (typeof opts.onMissingVoice === 'function') {
          try {
            opts.onMissingVoice({
              reason: wsRes.reason || 'NO_VI_VOICE',
              message: 'Thiết bị chưa cài giọng Tiếng Việt offline và không thể tải âm thanh trực tuyến.'
            });
          } catch (e) {}
        }
        if (typeof opts.onEnd === 'function') {
          try { opts.onEnd({ provider: 'silent', missingViVoice: true }); } catch (e) {}
        }
        return { ok: false, missingViVoice: true, provider: 'silent' };
      }
    }

    if (myToken !== playbackToken) {
      return { ok: false, cancelled: true };
    }

    state.isSpeaking = false;
    state.isPaused = false;
    if (typeof opts.onEnd === 'function') {
      try { opts.onEnd({ provider: providerUsed || state.activeProvider, speechText: speechText }); } catch (e) {}
    }
    return { ok: true, provider: providerUsed || state.activeProvider };
  }

  function retryLast() {
    resetProviderHints();
    if (state.lastRequest) {
      return speak(state.lastRequest.rawText, state.lastRequest.options);
    }
    return Promise.resolve({ ok: false, reason: 'NO_LAST_REQUEST' });
  }

  function getState() {
    return {
      gender: state.gender,
      rate: state.rate,
      muted: state.muted,
      isSpeaking: state.isSpeaking,
      isPaused: state.isPaused,
      activeProvider: state.activeProvider,
      activeVoiceName: state.activeVoiceName,
      missingViVoice: state.missingViVoice,
      voiceLabel: (VOICE_PROFILES[state.gender] || VOICE_PROFILES.male).label,
      edgeApiStatus: edgeApiStatus
    };
  }

  return {
    __isVietnameseTTS: true,
    VOICE_PROFILES: VOICE_PROFILES,
    MAX_CHUNK_LEN: MAX_CHUNK_LEN,
    mathToVietnameseSpeech: mathToVietnameseSpeech,
    chunkTextForTTS: chunkTextForTTS,
    isVietnameseVoice: isVietnameseVoice,
    pickStrictVietnameseWebVoice: pickStrictVietnameseWebVoice,
    speak: speak,
    stop: stop,
    pause: pause,
    resume: resume,
    setRate: setRate,
    setGender: setGender,
    setMuted: setMuted,
    resetProviderHints: resetProviderHints,
    retryLast: retryLast,
    getState: getState
  };
});
