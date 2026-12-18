/* Lynx Fire — speech-to-text dictation.
   Desktop apps: local Whisper-class engine (MLX on macOS / faster-whisper-class
   on Windows/Linux) via the packaged runtime — see window.LYNX_FIRE_* hooks.
   Web fallback: browser Web Speech API (Chrome/Edge). Same cleanup pipeline. */
window.LYNX = window.LYNX || {};

const FILLERS = /\b(um+|uh+|erm+|ahh?|mhm+|you know|like,?\s+(?=(?:the|a|an|i|you|we|it|this|that)\b)|basically,?\s+|actually,?\s+|literally,?\s+|so,?\s+(?=[a-z]))/gi;

LYNX.fireClean = function(text){
  let t = String(text || "");
  t = t.replace(/[.!?]\s+(?:basically|actually|literally|like|you know)\s+(?=[a-z])/gi, (m) => m.charAt(0) + " ");
  t = t.replace(/\s+(?:basically|actually|literally|you know)\s*[.!?]*$/i, "");
  t = t.replace(/([.!?])\s+(.)/g, (m, p, c) => p + " " + c.toUpperCase());
  t = t.replace(FILLERS, " ");
  t = t.replace(/\s+/g, " ").replace(/\s+([,.!?;:])/g, "$1").trim();
  t = t.replace(/\b(\w+)\s+\1\b/gi, "$1"); // stutter collapse
  if (t) t = t.charAt(0).toUpperCase() + t.slice(1);
  return t;
};

LYNX.fireSupported = function(){
  return !!(window.LYNX_FIRE_NATIVE || window.SpeechRecognition || window.webkitSpeechRecognition);
};
LYNX.fireMode = function(){
  if (window.LYNX_FIRE_NATIVE) return "desktop";
  if (window.SpeechRecognition || window.webkitSpeechRecognition) return "web";
  return "none";
};

/* Generic dictation session: onPartial(text), onFinal(text), onState(state, err?) */
LYNX.fireSession = function(opts){
  const { onPartial, onFinal, onState } = opts || {};
  let rec = null, stopped = false;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  function cleanupMsg(err){
    if (!err) return null;
    if (err === "not-allowed" || err === "service-not-allowed") return "Microphone permission denied — allow mic access to use Fire.";
    if (err === "audio-capture") return "No microphone found on this device.";
    if (err === "network") return "Speech service unreachable (web fallback needs a network connection).";
    return "Dictation error: " + err;
  }

  return {
    start(){
      stopped = false;
      // Desktop native engine (injected by packaged builds via window hooks)
      if (window.LYNX_FIRE_NATIVE && typeof window.LYNX_FIRE_NATIVE.start === "function") {
        onState && onState("listening");
        window.LYNX_FIRE_NATIVE.start({
          onPartial: (t) => onPartial && onPartial(t),
          onFinal: (t) => { onFinal && onFinal(LYNX.fireClean(t)); onState && onState("stopped"); },
          onError: (e) => onState && onState("error", cleanupMsg(e) || String(e))
        });
        return true;
      }
      if (!SR) { onState && onState("error", "Speech recognition isn't available in this browser. Use the Lynx desktop app for Fire."); return false; }
      try {
        rec = new SR();
        rec.lang = (navigator.language || "en-US");
        rec.interimResults = true;
        rec.continuous = true;
        rec.maxAlternatives = 1;
        rec.onresult = (ev) => {
          let interim = "", finalText = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const r = ev.results[i];
            if (r.isFinal) finalText += r[0].transcript;
            else interim += r[0].transcript;
          }
          if (interim.trim()) onPartial && onPartial(interim);
          if (finalText.trim()) onFinal && onFinal(finalText);
        };
        rec.onerror = (ev) => { onState && onState("error", cleanupMsg(ev.error)); };
        rec.onend = () => { if (!stopped) { try { rec.start(); } catch (e) {} } };
        rec.start();
        onState && onState("listening");
        return true;
      } catch (e) {
        onState && onState("error", "Could not start dictation: " + e.message);
        return false;
      }
    },
    stop(){
      stopped = true;
      if (window.LYNX_FIRE_NATIVE && typeof window.LYNX_FIRE_NATIVE.stop === "function") window.LYNX_FIRE_NATIVE.stop();
      if (rec) { try { rec.stop(); } catch (e) {} rec = null; }
      onState && onState("stopped");
    }
  };
};
