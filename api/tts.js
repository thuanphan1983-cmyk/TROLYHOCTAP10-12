const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const ALLOWED_VOICES = {
  male: 'vi-VN-NamMinhNeural',
  female: 'vi-VN-HoaiMyNeural'
};

function resolveVoice(reqBodyOrQuery) {
  const rawVoice = String(reqBodyOrQuery?.voice || '').trim();
  const gender = String(reqBodyOrQuery?.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  if (rawVoice === ALLOWED_VOICES.male || rawVoice === ALLOWED_VOICES.female) {
    return rawVoice;
  }
  return ALLOWED_VOICES[gender];
}

function synthesizeEdgeAudio(text, voiceName) {
  return new Promise(async (resolve, reject) => {
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 12000 });
    let closed = false;
    const safeClose = () => {
      if (!closed) {
        closed = true;
        try { tts.close(); } catch (e) {}
      }
    };

    try {
      await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text);
      const chunks = [];
      let settled = false;

      audioStream.on('data', (chunk) => {
        if (Buffer.isBuffer(chunk)) chunks.push(chunk);
        else if (chunk) chunks.push(Buffer.from(chunk));
      });

      audioStream.on('end', () => {
        if (settled) return;
        settled = true;
        safeClose();
        const buf = Buffer.concat(chunks);
        if (buf.length < 100) {
          reject(new Error('EMPTY_AUDIO_STREAM'));
        } else {
          resolve(buf);
        }
      });

      audioStream.on('error', (err) => {
        if (settled) return;
        settled = true;
        safeClose();
        reject(err || new Error('EDGE_STREAM_ERROR'));
      });
    } catch (err) {
      safeClose();
      reject(err);
    }
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  let payload = req.query || {};
  if (req.method === 'POST') {
    if (typeof req.body === 'string') {
      try { payload = JSON.parse(req.body); } catch (e) { payload = {}; }
    } else if (req.body && typeof req.body === 'object') {
      payload = req.body;
    }
  }

  const rawText = String(payload.text || '').replace(/\s+/g, ' ').trim();
  if (!rawText) {
    return res.status(400).json({ error: 'Missing text parameter' });
  }

  const text = rawText.slice(0, 1200);
  const voiceName = resolveVoice(payload);

  try {
    const audioBuffer = await synthesizeEdgeAudio(text, voiceName);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(audioBuffer.length));
    res.setHeader('X-TTS-Voice', voiceName);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    return res.status(200).send(audioBuffer);
  } catch (err) {
    console.warn('[api/tts] Microsoft Edge Neural TTS failed:', err && err.message ? err.message : err);
    return res.status(502).json({
      error: 'EDGE_TTS_UNAVAILABLE',
      detail: err && err.message ? err.message : 'Unknown error'
    });
  }
};
