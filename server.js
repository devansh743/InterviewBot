const express = require('express');
const cors = require('cors');
const path = require('path');
const fetch = require('node-fetch');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static frontend files
app.use(express.static(__dirname));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'ai_interview_platform.html'));
});

// Config Endpoint - reports which keys are set
app.get('/api/config', (req, res) => {
  res.json({
    status: 'online',
    providers: {
      gemini: !!process.env.GEMINI_API_KEY,
      openai: !!process.env.OPENAI_API_KEY,
      anthropic: !!process.env.ANTHROPIC_API_KEY
    },
    defaults: {
      provider: process.env.PREFERRED_PROVIDER || 'mock',
      model: process.env.PREFERRED_MODEL || 'gemini-1.5-flash'
    }
  });
});

// Helper function to call APIs
async function callProviderLLM(provider, model, systemPrompt, messages, isJson) {
  if (provider === 'gemini') {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('Gemini API key is not configured on the server.');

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

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || `Gemini API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  if (provider === 'openai') {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error('OpenAI API key is not configured on the server.');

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

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || `OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  }

  if (provider === 'anthropic') {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error('Anthropic API key is not configured on the server.');

    const url = 'https://api.anthropic.com/v1/messages';
    const formattedMessages = messages.map(m => ({
      role: m.role === 'assistant' || m.role === 'ai' ? 'assistant' : 'user',
      content: m.content || ''
    }));

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: model,
        max_tokens: 1000,
        system: systemPrompt,
        messages: formattedMessages
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || `Anthropic API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.content?.[0]?.text || '';
  }

  throw new Error(`Unsupported provider: ${provider}`);
}

// Chat Endpoint
app.post('/api/chat', async (req, res) => {
  const { provider, model, systemPrompt, messages } = req.body;
  
  try {
    const responseText = await callProviderLLM(provider, model, systemPrompt, messages, false);
    res.json({ text: responseText });
  } catch(e) {
    console.error("Chat API error:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// Scoring Endpoint
app.post('/api/score', async (req, res) => {
  const { provider, model, systemPrompt, messages } = req.body;
  
  try {
    const responseText = await callProviderLLM(provider, model, systemPrompt, messages, true);
    res.json({ text: responseText });
  } catch(e) {
    console.error("Score API error:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`===================================================`);
  console.log(` 🤖 InterviewBot Secure Server running at:`);
  console.log(` 🔗 http://localhost:${PORT}`);
  console.log(`===================================================`);
  console.log(` Active Keys Configured:`);
  console.log(` - Gemini:      ${process.env.GEMINI_API_KEY ? '✅ Configured' : '❌ Missing'}`);
  console.log(` - OpenAI:      ${process.env.OPENAI_API_KEY ? '✅ Configured' : '❌ Missing'}`);
  console.log(` - Anthropic:   ${process.env.ANTHROPIC_API_KEY ? '✅ Configured' : '❌ Missing'}`);
  console.log(`===================================================`);
});
