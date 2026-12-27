import { edition } from "./data.js";
import { word } from "./languages.js";

const kannada = {
  Waiting: "ನಿರೀಕ್ಷೆ",
  You: "ನೀವು",
  Connected: "ಸಂಪರ್ಕಿಸಲಾಗಿದೆ",
  Connecting: "ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ",
  Reconnecting: "ಮರುಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ",
  Retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
  Camera: "ಕ್ಯಾಮೆರಾ",
  Mic: "ಮೈಕ್",
  "Copy room code": "ಕೊಠಡಿಯ ಕೋಡ್ ನಕಲಿಸಿ",
  "Room code copied": "ಕೋಡ್ ನಕಲಿಸಲಾಗಿದೆ",
  "End room": "ಕೊಠಡಿ ಮುಚ್ಚಿ",
  "Reconnect call": "ಮತ್ತೆ ಸಂಪರ್ಕಿಸಿ",
  "Stop video and voice": "ವೀಡಿಯೊ ಮತ್ತು ಧ್ವನಿ ನಿಲ್ಲಿಸಿ",
  "Choose camera": "ಕ್ಯಾಮೆರಾ ಆಯ್ಕೆಮಾಡಿ",
  "Mute call": "ಕರೆ ಧ್ವನಿ ಆಫ್ ಮಾಡಿ",
  "Play call audio": "ಕರೆ ಧ್ವನಿ ಆನ್ ಮಾಡಿ",
  "Tap for sound": "ಧ್ವನಿಗಾಗಿ ಟ್ಯಾಪ್ ಮಾಡಿ",
  "Room chat": "ಚಾಟ್",
  "Message everyone": "ಎಲ್ಲರಿಗೂ ಸಂದೇಶ ಕಳುಹಿಸಿ",
  Send: "ಕಳುಹಿಸಿ",
  "Room music": "ಸಂಗೀತ",
  "Song or link": "ಹಾಡು ಅಥವಾ ಲಿಂಕ್",
  "Song or YouTube link": "ಹಾಡು ಅಥವಾ YouTube ಲಿಂಕ್",
  "Search on YouTube, then paste a link to play for everyone.":
    "YouTube ನಲ್ಲಿ ಹುಡುಕಿ, ಎಲ್ಲರಿಗೂ ಕೇಳಿಸಲು ಲಿಂಕ್ ಇಲ್ಲಿ ಅಂಟಿಸಿ.",
  Search: "ಹುಡುಕಿ",
  Play: "ಪ್ಲೇ ಮಾಡಿ",
  Playing: "ಪ್ಲೇ ಆಗುತ್ತಿದೆ",
  Pause: "ವಿರಾಮ",
  Paused: "ವಿರಾಮದಲ್ಲಿದೆ",
  Replay: "ಮತ್ತೆ ಪ್ಲೇ ಮಾಡಿ",
  Replace: "ಬದಲಿಸಿ",
  Remove: "ತೆಗೆದುಹಾಕಿ",
  "My volume": "ನನ್ನ ಧ್ವನಿಮಟ್ಟ",
  "My music volume": "ನನ್ನ ಸಂಗೀತದ ಧ್ವನಿಮಟ್ಟ",
  "Back 10 seconds": "10 ಸೆಕೆಂಡು ಹಿಂದೆ",
  "Forward 10 seconds": "10 ಸೆಕೆಂಡು ಮುಂದೆ",
  "Seek for everyone": "ಎಲ್ಲರಿಗೂ ವೀಡಿಯೊ ಸಮಯ ಬದಲಿಸಿ",
  "Tap to listen on this device": "ಈ ಸಾಧನದಲ್ಲಿ ಕೇಳಲು ಟ್ಯಾಪ್ ಮಾಡಿ",
  "Connecting to YouTube…": "YouTube ಗೆ ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ…",
  "Retry on this device": "ಈ ಸಾಧನದಲ್ಲಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
  "Paste a valid YouTube video link.": "ಸರಿಯಾದ YouTube ವೀಡಿಯೊ ಲಿಂಕ್ ಅಂಟಿಸಿ.",
  "Unable to play. Check your connection or try another video.":
    "ಪ್ಲೇ ಮಾಡಲು ಆಗಿಲ್ಲ. ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಇನ್ನೊಂದು ವೀಡಿಯೊ ಪ್ರಯತ್ನಿಸಿ.",
};

function localLabel(mr, en) {
  const lang = edition?.lang ?? "mr";
  if (lang === "mr") return mr;
  if (lang === "kn" && Object.hasOwn(kannada, en)) return kannada[en];
  return word(lang, en);
}

// Call controls and input attributes need plain text, not HTML.
export function roomText(mr, en, separator = " · ") {
  const local = localLabel(mr, en);
  return local === en ? en : local + separator + en;
}

export function roomHTML(mr, en) {
  const local = localLabel(mr, en);
  return local === en ? `<span>${en}</span>` : `<span>${local}<small>${en}</small></span>`;
}
