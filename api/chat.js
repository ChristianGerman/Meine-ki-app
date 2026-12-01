export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Nur POST-Anfragen sind erlaubt." });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Der API-Schlüssel fehlt noch. Bitte OPENAI_API_KEY in den Projekteinstellungen hinterlegen." });
  }

  try {
    const incoming = req.body && Array.isArray(req.body.messages) ? req.body.messages : [];
    if (!incoming.length || incoming.length > 40) {
      return res.status(400).json({ error: "Bitte sende einen gültigen Chatverlauf (maximal 40 Nachrichten)." });
    }

    const messages = incoming.map((m) => {
      if (!m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string") {
        throw new Error("Ungültiges Nachrichtenformat.");
      }
      return { role: m.role, content: m.content.slice(0, 12000) };
    });

    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [
          { role: "system", content: "Du bist ein hilfreicher, freundlicher KI-Assistent. Antworte standardmäßig auf Deutsch." },
          ...messages
        ]
      })
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      const message = data && data.error && data.error.message ? data.error.message : "Die OpenAI API hat einen Fehler gemeldet.";
      return res.status(upstream.status).json({ error: message });
    }

    const reply = data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : "";
    return res.status(200).json({ reply });
  } catch (error) {
    return res.status(400).json({ error: error.message || "Anfrage konnte nicht verarbeitet werden." });
  }
}