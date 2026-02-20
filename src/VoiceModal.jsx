import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useDialKit } from 'dialkit';
import useAudio from './useAudio';
import useOrb from './useOrb';

const RESPONSE_TEXT =
  'I started time tracking for oil change, anything else?';

const TYPE_SPEED_MS = 18;

const SUGGESTIONS = [
  '\u201CStart time tracking for oil change\u201D',
  '\u201CAdd a service task for engine repair\u201D',
  '\u201CAdd a closing note\u201D',
  '\u201CMark oil change as complete\u201D',
];

function playAudioClip(audioElRef, { onStart, onEnd } = {}) {
  const el = new Audio('/agent-response.m4a');
  audioElRef.current = el;
  el.onplay = () => onStart?.();
  el.onended = () => onEnd?.();
  el.onerror = () => onEnd?.();
  el.play().catch(() => onEnd?.());
}

export default function VoiceModal({ open, onClose }) {
  const audio = useAudio();
  const [phase, setPhase] = useState('listening');
  const [displayedText, setDisplayedText] = useState('');
  const [thinking, setThinking] = useState(false);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const [suggestionAnimPhase, setSuggestionAnimPhase] = useState('enter');
  const [suggestionVisible, setSuggestionVisible] = useState(true);
  const [typewriterText, setTypewriterText] = useState('');
  const phaseRef = useRef('listening');
  const audioElRef = useRef(null);

  const p = useDialKit('Orb', {
    Shape: {
      shape: {
        type: 'select',
        options: ['Oval', 'Circle', 'Squircle', 'Blob', 'Diamond', 'Pill', 'Owl', 'Voice Line', 'Voice Owl 01', 'Voice Owl 01b', 'Voice Owl 02'],
        default: 'Owl',
      },
      size: [0.71, 0.3, 2.5],
    },
    Voice: {
      orbReactsTo: {
        type: 'select',
        options: ['User', 'Agent', 'Both'],
        default: 'Both',
      },
      respondColor: {
        type: 'select',
        options: ['Keep Color', 'Blue'],
        default: 'Keep Color',
      },
      voiceBounce: [0.4, 0.0, 3.0],
      voiceSmoothing: [0.5, 0.5, 0.98],
    },
    Suggestions: {
      animation: {
        type: 'select',
        options: ['Typewriter', 'Flip Up', 'Dissolve', 'Slide Left', 'Scale Pop', 'Sheen'],
        default: 'Dissolve',
      },
      displayDuration: [3.0, 1.0, 8.0],
      sheenSpeed: [4.0, 1.0, 10.0],
      thinkingText: { type: 'select', options: ['On', 'Off'], default: 'On' },
    },
    Motion: {
      floatSpeed: [0.0, 0.0, 3.0],
      floatRange: [0.0, 0.0, 10.0],
      breatheSpeed: [1.0, 0.1, 4.0],
      breatheAmount: [0.04, 0.0, 0.15],
      rotation: [0.0, -2.0, 2.0],
    },
    Color: {
      palette: {
        type: 'select',
        options: ['Ocean', 'Sunset', 'Aurora', 'Amethyst', 'Ember', 'Mint', 'Rose Gold'],
        default: 'Ocean',
      },
      blendSpeed: [0.6, 0.0, 3.0],
      blendRange: [10, 0, 40],
      saturation: [0, -30, 30],
      luminance: [0.0, -0.3, 0.3],
    },
    Blob: {
      blobPoints: [8, 4, 16],
      blobWobble: [0.08, 0.0, 0.25],
      blobSpeed: [1.5, 0.2, 5.0],
    },
    Glow: {
      glowIntensity: [1.0, 0.0, 3.0],
      glowSize: [1.35, 0.5, 2.5],
      innerLight: [1.0, 0.0, 3.0],
    },
    Layout: {
      modalHeight: [390, 250, 600],
      modalY: [0, -100, 100],
      orbY: [22, -40, 40],
      textboxY: [4, -30, 30],
    },
  });

  const orbParams = useMemo(
    () => ({
      floatSpeed: p.Motion?.floatSpeed,
      floatRange: p.Motion?.floatRange,
      breatheSpeed: p.Motion?.breatheSpeed,
      breatheAmount: p.Motion?.breatheAmount,
      rotation: p.Motion?.rotation,
      palette: p.Color?.palette,
      blendSpeed: p.Color?.blendSpeed,
      blendRange: p.Color?.blendRange,
      saturation: p.Color?.saturation,
      luminance: p.Color?.luminance,
      shape: p.Shape?.shape,
      size: p.Shape?.size,
      blobPoints: p.Blob?.blobPoints,
      blobWobble: p.Blob?.blobWobble,
      blobSpeed: p.Blob?.blobSpeed,
      voiceBounce: p.Voice?.voiceBounce,
      voiceSmoothing: p.Voice?.voiceSmoothing,
      glowIntensity: p.Glow?.glowIntensity,
      glowSize: p.Glow?.glowSize,
      innerLight: p.Glow?.innerLight,
      thinking,
      respondColor: p.Voice?.respondColor,
      phase,
    }),
    [
      p.Motion?.floatSpeed, p.Motion?.floatRange,
      p.Motion?.breatheSpeed, p.Motion?.breatheAmount, p.Motion?.rotation,
      p.Color?.palette, p.Color?.blendSpeed, p.Color?.blendRange,
      p.Color?.saturation, p.Color?.luminance,
      p.Shape?.shape, p.Shape?.size,
      p.Blob?.blobPoints, p.Blob?.blobWobble, p.Blob?.blobSpeed,
      p.Voice?.voiceBounce, p.Voice?.voiceSmoothing,
      p.Glow?.glowIntensity, p.Glow?.glowSize, p.Glow?.innerLight,
      thinking,
      p.Voice?.respondColor, phase,
    ]
  );

  const orbReactsToRef = useRef('User');
  orbReactsToRef.current = p.Voice?.orbReactsTo ?? 'User';

  const getBlendedAmplitude = useCallback((elapsed) => {
    const mic = audio.getAmplitude(elapsed);
    const tts = audio.getTtsAmplitude();
    const reactsTo = orbReactsToRef.current;
    if (reactsTo === 'User') return audio.isTtsSpeaking() ? 0 : mic;
    if (reactsTo === 'Agent') return tts;
    return Math.max(mic, tts);
  }, [audio.getAmplitude, audio.getTtsAmplitude, audio.isTtsSpeaking]);

  const { canvasRef } = useOrb({
    active: open,
    getAmplitude: getBlendedAmplitude,
    isTtsSpeaking: audio.isTtsSpeaking,
    params: orbParams,
  });

  // Preserve dialkit panel scroll position when a dropdown opens
  // (our CSS sets overflow:visible which resets scroll)
  useEffect(() => {
    const panel = document.querySelector('.dialkit-panel-inner');
    if (!panel) return;
    let savedTop = panel.scrollTop;
    const onScroll = () => { savedTop = panel.scrollTop; };
    const observer = new MutationObserver(() => {
      if (panel.querySelector('.dialkit-select-dropdown')) {
        requestAnimationFrame(() => { panel.scrollTop = savedTop; });
      }
    });
    panel.addEventListener('scroll', onScroll, { passive: true });
    observer.observe(panel, { childList: true, subtree: true });
    return () => {
      panel.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (open) {
      audio.start().catch(() => {});
      audio.resetSilence();
      setPhase('listening');
      setDisplayedText('');
      phaseRef.current = 'listening';
    } else {
      if (audioElRef.current) { audioElRef.current.pause(); audioElRef.current = null; }
      audio.setTtsSpeaking(false);
      audio.stop();
      setPhase('listening');
      setDisplayedText('');
      phaseRef.current = 'listening';
    }
    return () => {
      audio.stop();
      audio.setTtsSpeaking(false);
      if (audioElRef.current) { audioElRef.current.pause(); audioElRef.current = null; }
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps


  // Typing animation + TTS when entering responding phase
  useEffect(() => {
    if (phase !== 'responding') return;

    audio.setTtsSpeaking(true);
    playAudioClip(audioElRef, {
      onEnd: () => audio.setTtsSpeaking(false),
    });

    let charIndex = 0;
    setDisplayedText('');

    const id = setInterval(() => {
      charIndex++;
      if (charIndex >= RESPONSE_TEXT.length) {
        setDisplayedText(RESPONSE_TEXT);
        clearInterval(id);
        phaseRef.current = 'done';
        setPhase('done');
        return;
      }
      setDisplayedText(RESPONSE_TEXT.slice(0, charIndex));
    }, TYPE_SPEED_MS);

    return () => clearInterval(id);
  }, [phase]);

  const handleClose = useCallback((e) => {
    e.stopPropagation();
    if (audioElRef.current) { audioElRef.current.pause(); audioElRef.current = null; }
    onClose();
  }, [onClose]);

  const handleSend = useCallback((e) => {
    e.stopPropagation();
    if (audioElRef.current) { audioElRef.current.pause(); audioElRef.current = null; }
    audio.setTtsSpeaking(false);
    setThinking(false);
    setDisplayedText('');
    phaseRef.current = 'listening';
    setPhase('listening');
    requestAnimationFrame(() => {
      phaseRef.current = 'responding';
      setPhase('responding');
    });
  }, [audio, thinking]);

  const handleThinkingToggle = useCallback((e) => {
    e.stopPropagation();
    const willBeThinking = !thinking;
    if (willBeThinking && (phaseRef.current === 'responding' || phaseRef.current === 'done')) {
      if (audioElRef.current) { audioElRef.current.pause(); audioElRef.current = null; }
      audio.setTtsSpeaking(false);
      setDisplayedText('');
      phaseRef.current = 'listening';
      setPhase('listening');
    }
    setThinking(willBeThinking);
  }, [thinking, audio]);

  // Suggestion cycling
  const suggAnimation = p.Suggestions?.animation ?? 'Typewriter';
  const suggDuration = (p.Suggestions?.displayDuration ?? 3.0) * 1000;
  const ANIM_TRANSITION_MS = 400;

  useEffect(() => {
    if (phase !== 'listening' || !open || suggAnimation === 'Sheen') return;
    setSuggestionAnimPhase('enter');

    const totalCycle = suggDuration + ANIM_TRANSITION_MS * 2;
    const timer = setInterval(() => {
      setSuggestionAnimPhase('exit');
      setTimeout(() => {
        setSuggestionIndex((prev) => (prev + 1) % SUGGESTIONS.length);
        setSuggestionAnimPhase('enter');
      }, ANIM_TRANSITION_MS);
    }, totalCycle);

    return () => clearInterval(timer);
  }, [phase, suggDuration, open, suggAnimation]);

  // Sheen-specific cycling: sweep then dissolve out, then next suggestion
  const sheenSpeed = p.Suggestions?.sheenSpeed ?? 4.0;
  const thinkingText = (p.Suggestions?.thinkingText ?? 'On') === 'On';
  const SHEEN_SWEEP_MS = sheenSpeed * 1000;
  useEffect(() => {
    if (phase !== 'listening' || !open || suggAnimation !== 'Sheen') return;
    setSuggestionAnimPhase('enter');

    const sweepTimer = setTimeout(() => {
      setSuggestionAnimPhase('exit');
      setTimeout(() => {
        setSuggestionIndex((prev) => (prev + 1) % SUGGESTIONS.length);
        setSuggestionAnimPhase('enter');
      }, ANIM_TRANSITION_MS);
    }, SHEEN_SWEEP_MS);

    return () => clearTimeout(sweepTimer);
  }, [phase, open, suggAnimation, suggestionIndex, SHEEN_SWEEP_MS]);

  // Reset suggestion index when modal opens
  useEffect(() => {
    if (open) {
      setSuggestionIndex(0);
      setSuggestionAnimPhase('enter');
      setSuggestionVisible(true);
      setTypewriterText('');
    }
  }, [open]);

  // Hide suggestions with dissolve when thinking activates
  useEffect(() => {
    if (thinking) {
      setSuggestionAnimPhase('exit');
      if (!thinkingText) {
        const t = setTimeout(() => setSuggestionVisible(false), ANIM_TRANSITION_MS);
        return () => clearTimeout(t);
      }
    }
  }, [thinking, thinkingText]);

  // Typewriter effect for suggestions
  useEffect(() => {
    if (phase !== 'listening' || suggAnimation !== 'Typewriter') {
      setTypewriterText(SUGGESTIONS[suggestionIndex]);
      return;
    }

    const fullText = SUGGESTIONS[suggestionIndex];

    if (suggestionAnimPhase === 'enter') {
      let charIdx = 0;
      setTypewriterText('');
      const id = setInterval(() => {
        charIdx++;
        if (charIdx >= fullText.length) {
          setTypewriterText(fullText);
          clearInterval(id);
          return;
        }
        setTypewriterText(fullText.slice(0, charIdx));
      }, 30);
      return () => clearInterval(id);
    } else if (suggestionAnimPhase === 'exit') {
      setTypewriterText('');
    }
  }, [phase, suggAnimation, suggestionIndex, suggestionAnimPhase]);

  const isVoiceLine = p.Shape?.shape === 'Voice Line';
  const showBubble = phase === 'responding' || phase === 'done';
  const showCheckmark = phase === 'responding' || phase === 'done';

  let canvasClass = 'orb-canvas';
  if (isVoiceLine) canvasClass += ' orb-canvas--wide';

  const layoutModalHeight = p.Layout?.modalHeight ?? 400;
  const layoutModalY = p.Layout?.modalY ?? 0;
  const layoutOrbY = p.Layout?.orbY ?? 0;
  const layoutTextboxY = p.Layout?.textboxY ?? 0;

  return (
    <div
      className={`voice-modal${open ? ' active' : ''}`}
      style={{
        maxHeight: `${layoutModalHeight}px`,
        bottom: layoutModalY !== 0 ? `${layoutModalY}px` : undefined,
      }}
      onTouchMove={(e) => e.preventDefault()}
    >
      <div className="modal-bg" />
      <div className="modal-handle" />
      <div className="modal-content">
        <canvas
          ref={canvasRef}
          className={canvasClass}
          style={layoutOrbY !== 0 ? { marginTop: `${layoutOrbY}px` } : undefined}
        />

        <div
          className="response-area"
          style={layoutTextboxY !== 0 ? { marginTop: `${layoutTextboxY}px` } : undefined}
        >
          {phase === 'listening' && (
            <>
              {thinking && thinkingText ? (
                <p
                  className="suggestion-text suggestion-sheen-enter"
                  style={{ animationDuration: `${sheenSpeed}s`, animationIterationCount: 'infinite' }}
                >
                  Thinking...
                </p>
              ) : (
                suggestionVisible && (
                  <p
                    className={`suggestion-text${
                      suggAnimation === 'Typewriter' ? '' :
                      suggAnimation === 'Sheen'
                        ? ` suggestion-sheen-${suggestionAnimPhase === 'exit' ? 'exit' : 'enter'}`
                        : ` suggestion-${suggestionAnimPhase === 'exit' && thinking ? 'dissolve' : suggAnimation.toLowerCase().replace(' ', '')}-${suggestionAnimPhase}`
                    }`}
                    key={`${suggestionIndex}-${suggestionAnimPhase}`}
                    style={suggAnimation === 'Sheen' && suggestionAnimPhase !== 'exit' ? { animationDuration: `${sheenSpeed}s` } : undefined}
                  >
                    {suggAnimation === 'Typewriter' ? typewriterText : SUGGESTIONS[suggestionIndex]}
                  </p>
                )
              )}
            </>
          )}
          {showBubble && (
            <div className={`response-bubble${phase === 'done' ? ' done' : ''}`}>
              <p className="response-text">{displayedText}</p>
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button
            className={`thinking-btn${thinking ? ' active' : ''}`}
            onClick={handleThinkingToggle}
            aria-label="Toggle thinking"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="white" strokeWidth="2.5" />
            </svg>
          </button>
          <button
            className={`close-btn${showCheckmark ? ' checkmark' : ''}`}
            onClick={handleClose}
            aria-label={showCheckmark ? 'Done' : 'Close voice assistant'}
          >
            {showCheckmark ? (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path
                  d="M6 12.5L10 16.5L18 8.5"
                  stroke="white"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path
                  d="M18 6L6 18"
                  stroke="white"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M6 6L18 18"
                  stroke="white"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </button>
          <button
            className="send-btn"
            onClick={handleSend}
            aria-label="Send to agent"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 19V5M12 5L6 11M12 5L18 11"
                stroke="white"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
