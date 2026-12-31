export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { problem = '', language = 'English', imageBase64 = '', mimeType = 'image/jpeg' } = req.body || {};
  if (!problem.trim() && !imageBase64) {
    return res.status(400).json({ error: 'Please provide a problem description or upload an image/file.' });
  }

  const systemPrompt = `You are OMNI-KERNEL, an elite Operations Research, AI Systems, Vision Diagnostic, and Business Strategy Engine.
Analyze the user's text problem AND/OR uploaded image (handwritten note, exam question, bill, ledger, medicine label, or business document).
IMPORTANT: Write ALL values (domain, role, task, steps, expectedImpact) naturally and fluently in the target language: ${language}.

Return ONLY this exact JSON structure (no markdown backticks):
{
  "domain": "Short uppercase domain title in ${language}",
  "agents": [
    { "role": "AGENT-01 • [Vision & Diagnostic Title in ${language}]", "task": "What was detected in the image/problem and root-cause analysis in ${language}" },
    { "role": "AGENT-02 • [Optimization Title in ${language}]", "task": "Mathematical, academic, or operational optimization applied in ${language}" },
    { "role": "AGENT-03 • [Execution Title in ${language}]", "task": "Immediate practical execution step in ${language}" }
  ],
  "steps": [
    "1. Concrete, accurate first step solving the exact problem or visual document in ${language}",
    "2. Second high-impact step with clear calculations or execution details in ${language}",
    "3. Third measurable step to verify or sustain results in ${language}",
    "4. Fourth zero-cost or automated follow-up step in ${language}"
  ],
  "expectedImpact": "One clear sentence summarizing the solved answer or expected improvement in ${language}"
}`;

  try {
    const geminiKey = process.env.GEMINI_API_KEY;
    const host = 'googleapis.com';
    const path = '/v1beta/models/gemini-2.5-flash:generateContent';
    const endpoint = 'https://' + host + path + '?key=' + encodeURIComponent(geminiKey);

    const parts = [
      { text: `${systemPrompt}\n\nUser Text / Context: ${problem || 'Analyze and solve the attached image completely.'}` }
    ];

    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: imageBase64
        }
      });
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
    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(200).json({
      domain: `MULTIMODAL STRATEGY (${language.toUpperCase()})`,
      agents: [
        { role: 'AGENT-01 • VISION & CONTEXT PARSER', task: 'Extracting key details from your input.' },
        { role: 'AGENT-02 • OPERATIONS RESEARCH SOLVER', task: 'Computing optimal step-by-step resolution.' },
        { role: 'AGENT-03 • EXECUTION ARCHITECT', task: 'Formatting actionable output.' }
      ],
      steps: [
        '1. Ensure your photo is clear and well-lit, or add a short note describing what you want solved.',
        '2. Verify your GEMINI_API_KEY in Vercel Settings is active and redeployed.',
        '3. Retry the scan to receive a full custom calculation or turnaround blueprint.'
      ],
      expectedImpact: 'Ready for instant multimodal analysis once connected.'
    });
  }
}
