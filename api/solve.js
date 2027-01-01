export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const {
    mode = 'solve',
    problem = '',
    language = 'English',
    imageBase64 = '',
    mimeType = 'image/jpeg',
    utr = '',
    course = 'MBA / Engineering / Degree',
    university = 'Kakatiya / Osmania / Autonomous University'
  } = req.body || {};

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY;

  async function saveToSupabase(table, payload) {
    if (!supabaseUrl || !supabaseKey) return;
    try {
      await fetch(`${supabaseUrl}/rest/v1/${table}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          Prefer: 'return=minimal'
        },
        body: JSON.stringify(payload)
      });
    } catch (_) {}
  }

  // Mode 1: Record UPI Pro Payment UTR
  if (mode === 'payment') {
    if (!utr || utr.trim().length < 10) {
      return res.status(400).json({ error: 'Invalid UTR number' });
    }
    await saveToSupabase('omni_payments', { utr_number: utr.trim(), amount: 99 });
    return res.status(200).json({ ok: true });
  }

  // Mode 2: Fetch Recent Cloud Solutions from Supabase
  if (mode === 'history') {
    if (!supabaseUrl || !supabaseKey) {
      return res.status(200).json({ items: [] });
    }
    try {
      const hRes = await fetch(
        `${supabaseUrl}/rest/v1/omni_solutions?select=id,created_at,language,domain,problem,steps,expected_impact&order=created_at.desc&limit=12`,
        {
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`
          }
        }
      );
      const items = await hRes.json();
      return res.status(200).json({ items: Array.isArray(items) ? items : [] });
    } catch (_) {
      return res.status(200).json({ items: [] });
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  const host = 'googleapis.com';
  const path = '/v1beta/models/gemini-2.5-flash:generateContent';
  const endpoint = 'https://' + host + path + '?key=' + encodeURIComponent(geminiKey);

  // Mode 3: Generate 5 Interactive Practice MCQs
  if (mode === 'quiz') {
    const quizPrompt = `You are an expert professor and exam setter. Based on the topic/problem below, create 5 high-quality multiple-choice questions (MCQs) to test deep understanding.
IMPORTANT: Write all questions, options, and explanations fluently in: ${language}.
Return ONLY valid JSON:
{
  "questions": [
    {
      "q": "Question text in ${language}",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answerIndex": 0,
      "explanation": "Clear explanation in ${language}"
    }
  ]
}`;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${quizPrompt}\n\nTopic / Problem: ${problem}` }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      });
      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = JSON.parse(rawText.replace(/```json|```/g, '').trim());
      return res.status(200).json(parsed);
    } catch (err) {
      return res.status(500).json({ error: 'Could not generate quiz right now.' });
    }
  }

  // Mode 4: Complete University Project Report Generator
  if (mode === 'report') {
    if (!problem.trim()) {
      return res.status(400).json({ error: 'Please enter a project topic.' });
    }

    const reportPrompt = `You are an academic research supervisor and university thesis architect. Generate a comprehensive, publication-grade Project Report structure and detailed chapter content for:
Topic: "${problem}"
Course/Program: "${course}"
University: "${university}"
Language: ${language}

Return ONLY valid JSON in this exact format:
{
  "title": "Formal Academic Project Title in ${language}",
  "abstract": "Detailed 150-word academic abstract covering background, methodology, key findings, and conclusion in ${language}",
  "chapters": [
    { "heading": "Chapter 1: Introduction & Problem Statement", "content": "Detailed multi-paragraph academic content (200+ words) including objectives and scope in ${language}" },
    { "heading": "Chapter 2: Literature Review & Theoretical Framework", "content": "Detailed review of existing models, theories, and research gaps (200+ words) in ${language}" },
    { "heading": "Chapter 3: Research Methodology & System Design", "content": "Detailed sampling, data collection, Operations Research/statistical tools, or architecture (200+ words) in ${language}" },
    { "heading": "Chapter 4: Data Analysis, Findings & Interpretation", "content": "Detailed analytical findings, key metrics, and practical implications (200+ words) in ${language}" },
    { "heading": "Chapter 5: Conclusion, Recommendations & Future Scope", "content": "Actionable recommendations, limitations, and future scope + sample bibliography (200+ words) in ${language}" }
  ]
}`;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: reportPrompt }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      });
      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = JSON.parse(rawText.replace(/```json|```/g, '').trim());

      await saveToSupabase('omni_solutions', {
        language,
        domain: `PROJECT REPORT (${course})`,
        problem,
        steps: (parsed.chapters || []).map(c => `${c.heading}: ${c.content.slice(0, 180)}...`),
        expected_impact: parsed.abstract || ''
      });

      return res.status(200).json(parsed);
    } catch (err) {
      return res.status(500).json({ error: 'Failed to generate project report. Check GEMINI_API_KEY.' });
    }
  }

  // Mode 5: Universal Multimodal Problem Solver + Interactive Checklist + Calculator Parameters
  if (!problem.trim() && !imageBase64) {
    return res.status(400).json({ error: 'Please enter a problem or upload an image.' });
  }

  const systemPrompt = `You are OMNI-KERNEL v4.0, an all-in-one Operations Research, Academic Subject Tutor, Vision Diagnostic, and Business Execution OS.
Analyze the user's text problem AND/OR uploaded image (handwritten exam question, math/science problem, shop register, bill, or document).
IMPORTANT: Write ALL text values naturally and fluently in: ${language}.

Return ONLY valid JSON:
{
  "domain": "Short uppercase domain or academic subject title in ${language}",
  "agents": [
    { "role": "AGENT-01 • [Diagnostic & Vision Title in ${language}]", "task": "Specific findings from image/text in ${language}" },
    { "role": "AGENT-02 • [Formula / Optimization Title in ${language}]", "task": "Exact formula, concept, or optimization model applied in ${language}" },
    { "role": "AGENT-03 • [Execution & Answer Title in ${language}]", "task": "Final answer or practical strategy summary in ${language}" }
  ],
  "steps": [
    "1. Detailed first step solving the exact question or problem in ${language}",
    "2. Detailed second step with calculations, formulas, or execution details in ${language}",
    "3. Detailed third step with verification or practical action in ${language}",
    "4. Fourth step with long-term mastery or zero-cost growth tip in ${language}"
  ],
  "checklist": [
    "Immediate action task 1 the user can tick off today in ${language}",
    "Immediate action task 2 in ${language}",
    "Immediate action task 3 in ${language}"
  ],
  "expectedImpact": "One clear sentence summarizing the final solved answer or measurable impact in ${language}"
}`;

  try {
    const parts = [
      { text: `${systemPrompt}\n\nUser Input: ${problem || 'Analyze and solve the attached image completely.'}` }
    ];
    if (imageBase64) {
      parts.push({ inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } });
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText.replace(/```json|```/g, '').trim());

    await saveToSupabase('omni_solutions', {
      language,
      domain: parsed.domain || '',
      problem: problem || '[Uploaded Image/Document]',
      steps: parsed.steps || [],
      expected_impact: parsed.expectedImpact || ''
    });

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(200).json({
      domain: `UNIVERSAL SOLVER (${language.toUpperCase()})`,
      agents: [
        { role: 'AGENT-01 • DIAGNOSTIC PARSER', task: 'Analyzing input context.' },
        { role: 'AGENT-02 • OPERATIONS RESEARCH CORE', task: 'Computing optimal resolution.' },
        { role: 'AGENT-03 • EXECUTION ARCHITECT', task: 'Preparing downloadable blueprint.' }
      ],
      steps: [
        '1. Verify your GEMINI_API_KEY in Vercel Settings is active and redeployed.',
        '2. Ensure uploaded photos of handwritten notes or bills are clear and well-lit.',
        '3. Retry to generate your custom step-by-step solution and Word report.'
      ],
      checklist: ['Check internet connection', 'Verify API key in Vercel', 'Re-run query'],
      expectedImpact: 'Ready for instant multimodal execution.'
    });
  }
}
