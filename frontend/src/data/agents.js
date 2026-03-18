export const AGENT_TYPES = [
  {
    id: "input",
    name: "Input",
    icon: "📥",
    color: "#38b2f8",
    badge: "IN",
    desc: "Entry point",
    defaultPrompt:
      "You are a data ingestion agent. Clean and structure the input text for downstream processing. Remove special characters, normalize whitespace, and output the cleaned text ready for analysis.",
  },
  {
    id: "preproc",
    name: "Preprocess",
    icon: "⚙️",
    color: "#7c5cfc",
    badge: "PRE",
    desc: "Clean & normalize",
    defaultPrompt:
      "You are a text preprocessing agent. Normalize the input: fix grammar, remove noise, extract key sentences, and output clean structured text suitable for NLP analysis.",
  },
  {
    id: "sentiment",
    name: "Sentiment",
    icon: "💡",
    color: "#f472b6",
    badge: "NLP",
    desc: "Emotion detection",
    defaultPrompt:
      'You are a sentiment analysis agent. Analyze the text and respond ONLY in this exact JSON format with no extra text:\n{"sentiment":"Positive/Negative/Neutral","confidence":0-100,"emotions":["list","of","emotions"],"key_phrases":["important","phrases"]}',
  },
  {
    id: "summary",
    name: "Summary",
    icon: "📝",
    color: "#10d97a",
    badge: "LLM",
    desc: "Summarize text",
    defaultPrompt:
      "You are a summarization agent. Produce a concise 2-3 sentence summary of the key points. Be objective, clear, and capture the most important information.",
  },
  {
    id: "keywords",
    name: "Keywords",
    icon: "🔑",
    color: "#f5a623",
    badge: "NLP",
    desc: "Extract keywords",
    defaultPrompt:
      'You are a keyword extraction agent. Extract the 5-8 most important keywords or topics from the text. Output ONLY JSON: {"keywords":["keyword1","keyword2","keyword3","keyword4","keyword5"]}',
  },
  {
    id: "decision",
    name: "Decision",
    icon: "⚡",
    color: "#ff5566",
    badge: "AI",
    desc: "Action suggester",
    defaultPrompt:
      "You are a decision-making agent. Based on the analysis provided, suggest a concrete, actionable recommendation. Format your response as:\nACTION: [specific action to take]\nREASON: [brief justification]\nPRIORITY: High/Medium/Low\nTIMEFRAME: [suggested timeline]\nCorrectness: yes/no",
  },
  {
    id: "classify",
    name: "Classifier",
    icon: "🏷️",
    color: "#2dd4bf",
    badge: "ML",
    desc: "Categorize input",
    defaultPrompt:
      'You are a text classification agent. Classify the input into the most appropriate category from: Technical Issue, Billing, Feature Request, Complaint, Praise, General Inquiry, Bug Report, Other. Output ONLY JSON: {"category":"...","confidence":0-100,"subcategory":"...","tags":["tag1","tag2"]}',
  },
  {
    id: "output",
    name: "Output",
    icon: "📤",
    color: "#a78bfa",
    badge: "OUT",
    desc: "Final formatter",
    defaultPrompt:
      "You are a professional report formatting agent. Take all previous analysis results and format a clean, structured final report with these sections:\n## Summary\n## Sentiment Analysis\n## Key Points\n## Keywords\n## Recommended Actions\n\nBe professional, clear, and actionable.",
  },
];
