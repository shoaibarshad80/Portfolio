import { waNumber } from "../utils/whatsapp";
import { useState, useEffect } from "react";
import { BotMessageSquare, X } from "lucide-react";
import ChatBot from "./ChatBot";
import { BrandWhatsApp } from "./icons/BrandIcons";
import { usePortfolio } from "../hooks/usePortfolio";
import "../styles/ChatButton.css";

/* Floating action dock — WhatsApp + AI assistant, always visible.
   Enters once after the preloader lifts, then stays put while scrolling.
   Hover/focus slides out a label; the chat button morphs into a close
   control while the panel is open. */
export default function ChatButton() {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [seen, setSeen] = useState(false); // hides the "new" dot after first open
  const { personal } = usePortfolio();

  const toggleChat = () => {
    setIsChatOpen((open) => !open);
    setSeen(true);
  };

  // "Ask the AI assistant" from the command palette
  useEffect(() => {
    const openChat = () => {
      setIsChatOpen(true);
      setSeen(true);
    };
    window.addEventListener("toggle-chatbot", openChat);
    return () => window.removeEventListener("toggle-chatbot", openChat);
  }, []);

  const phoneDigits = waNumber(personal.phone);
  const firstName = personal.name.split(" ")[0];
  const waHref = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hi ${firstName}! I'd like to talk.`)}`;

  return (
    <>
      <div className={`fab-stack ${isChatOpen ? "is-chat-open" : ""}`}>
        <button
          type="button"
          className={`fab fab-chat ${isChatOpen ? "is-active" : ""}`}
          onClick={toggleChat}
          aria-label={isChatOpen ? "Close portfolio assistant" : "Open portfolio assistant"}
          aria-expanded={isChatOpen}
          style={{ "--i": 0 }}
        >
          <span className="fab-label" aria-hidden="true">{isChatOpen ? "Close chat" : "Ask my AI assistant"}</span>
          <span className="fab-icon">
            <BotMessageSquare className="fab-glyph fab-glyph-open" size={24} strokeWidth={1.9} aria-hidden="true" />
            <X className="fab-glyph fab-glyph-close" size={22} strokeWidth={2.2} aria-hidden="true" />
          </span>
          {!seen && <span className="fab-dot" aria-hidden="true" />}
        </button>

        {phoneDigits && (
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="fab fab-wa"
            aria-label="Chat on WhatsApp"
            style={{ "--i": 1 }}
          >
            <span className="fab-label" aria-hidden="true">Chat on WhatsApp</span>
            <span className="fab-icon">
              <BrandWhatsApp size={26} className="fab-glyph" />
            </span>
          </a>
        )}
      </div>

      <ChatBot isOpen={isChatOpen} onClose={toggleChat} />
    </>
  );
}
