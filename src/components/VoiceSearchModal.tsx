import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  X,
  RotateCcw,
  Check,
  Edit3,
  Keyboard,
  ArrowRight,
  AlertCircle,
  Sparkles
} from 'lucide-react';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      length: number;
      [index: number]: {
        transcript: string;
        confidence: number;
      };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

interface VoiceSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmQuery: (query: string, confidence: number) => void;
  contextHint?: string;
}

export const VoiceSearchModal: React.FC<VoiceSearchModalProps> = ({
  isOpen,
  onClose,
  onConfirmQuery,
  contextHint = 'Bengaluru & nearby dining hubs'
}) => {
  const [speechState, setSpeechState] = useState<
    'idle' | 'listening' | 'processing' | 'confirming' | 'error' | 'unsupported'
  >('idle');
  const [transcript, setTranscript] = useState<string>('');
  const [interimText, setInterimText] = useState<string>('');
  const [confidence, setConfidence] = useState<number>(0.95);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isWebSpeechSupported, setIsWebSpeechSupported] = useState<boolean>(true);
  const [audioLevelBars, setAudioLevelBars] = useState<number[]>([40, 65, 30, 85, 50, 75, 45, 90]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const animationIntervalRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const SpeechRecognitionClass =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      setIsWebSpeechSupported(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      cleanupSpeech();
      setSpeechState('idle');
      setTranscript('');
      setInterimText('');
      setErrorMessage('');
      return;
    }

    if (!isWebSpeechSupported) {
      setSpeechState('unsupported');
      setErrorMessage('Your browser does not support the Web Speech API. You can still type your search directly.');
      return;
    }

    startListening();

    return () => {
      cleanupSpeech();
    };
  }, [isOpen, isWebSpeechSupported]);

  useEffect(() => {
    if (speechState === 'listening') {
      animationIntervalRef.current = window.setInterval(() => {
        setAudioLevelBars([
          Math.floor(20 + Math.random() * 80),
          Math.floor(30 + Math.random() * 70),
          Math.floor(40 + Math.random() * 60),
          Math.floor(25 + Math.random() * 75),
          Math.floor(50 + Math.random() * 50),
          Math.floor(35 + Math.random() * 65),
          Math.floor(20 + Math.random() * 80),
          Math.floor(45 + Math.random() * 55)
        ]);
      }, 120);
    } else {
      if (animationIntervalRef.current) {
        clearInterval(animationIntervalRef.current);
        animationIntervalRef.current = null;
      }
    }

    return () => {
      if (animationIntervalRef.current) {
        clearInterval(animationIntervalRef.current);
      }
    };
  }, [speechState]);

  const cleanupSpeech = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    if (animationIntervalRef.current) {
      clearInterval(animationIntervalRef.current);
      animationIntervalRef.current = null;
    }
  };

  const startListening = () => {
    cleanupSpeech();
    setSpeechState('listening');
    setErrorMessage('');
    setInterimText('');

    try {
      const SpeechRecognitionClass =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;

      if (!SpeechRecognitionClass) {
        setSpeechState('unsupported');
        return;
      }

      const recognition = new SpeechRecognitionClass();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-IN';

      recognition.onstart = () => {
        setSpeechState('listening');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let currentInterim = '';
        let currentFinal = '';
        let latestConfidence = 0.95;

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item.isFinal) {
            currentFinal += item[0].transcript;
            if (item[0].confidence > 0) {
              latestConfidence = item[0].confidence;
            }
          } else {
            currentInterim += item[0].transcript;
          }
        }

        if (currentFinal) {
          setTranscript((prev) => (prev ? `${prev} ${currentFinal}` : currentFinal).trim());
          setConfidence(latestConfidence);
          setInterimText('');
        } else {
          setInterimText(currentInterim);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        let message = 'Could not capture speech.';
        switch (event.error) {
          case 'not-allowed':
          case 'permission-denied':
            message = 'Microphone permission was denied. Please allow microphone access in your browser settings to use voice search.';
            break;
          case 'no-speech':
            message = 'No speech was detected. Please click "Try Again" and speak clearly into your microphone.';
            break;
          case 'audio-capture':
            message = 'No microphone device was found. Please ensure a microphone is connected.';
            break;
          case 'network':
            message = 'Speech recognition network error. Please verify your connection or type your query.';
            break;
          case 'aborted':
            return;
          default:
            message = `Speech error: ${event.error || 'Unknown recognition failure'}.`;
        }
        setErrorMessage(message);
        setSpeechState('error');
      };

      recognition.onend = () => {
        setSpeechState((current) => {
          if (current === 'listening') {
            return 'confirming';
          }
          return current;
        });
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: unknown) {
      console.error('Failed to start speech recognition:', err);
      setSpeechState('error');
      setErrorMessage('Could not activate speech recognition service.');
    }
  };

  const handleStopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
    setSpeechState('confirming');
  };

  const handleCancel = () => {
    cleanupSpeech();
    onClose();
  };

  const handleRetry = () => {
    setTranscript('');
    setInterimText('');
    setErrorMessage('');
    startListening();
  };

  const handleClearTranscript = () => {
    setTranscript('');
    setInterimText('');
    textareaRef.current?.focus();
  };

  const handleConfirmAndSubmit = () => {
    const finalQuery = transcript.trim() || interimText.trim();
    if (!finalQuery) {
      setErrorMessage('Please speak or type a restaurant query before searching.');
      setSpeechState('error');
      return;
    }
    cleanupSpeech();
    onConfirmQuery(finalQuery, confidence);
    onClose();
  };

  const handleSampleClick = (sample: string) => {
    setTranscript(sample);
    setConfidence(0.98);
    setSpeechState('confirming');
  };

  if (!isOpen) return null;

  const currentDisplay = transcript || interimText;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-search-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
    >
      <div className="relative w-full max-w-xl bg-stone-900 border border-stone-750 rounded-3xl shadow-2xl p-6 sm:p-8 flex flex-col space-y-6 text-stone-100 overflow-hidden">
        <div className="absolute -top-24 -right-24 w-60 h-60 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-60 h-60 bg-orange-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between relative z-10 border-b border-stone-800 pb-4">
          <div className="flex items-center space-x-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-colors ${
                speechState === 'listening'
                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 animate-pulse'
                  : speechState === 'confirming'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  : 'bg-stone-800 text-stone-300 border border-stone-700'
              }`}
            >
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h2 id="voice-search-title" className="font-serif text-lg sm:text-xl font-bold text-white flex items-center space-x-2">
                <span>SmartDine Voice Search</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-stone-800 text-amber-400 border border-stone-700">
                  Web Speech RAG
                </span>
              </h2>
              <p className="text-xs text-stone-400">
                Natural-language discovery grounded in real catalog facts • {contextHint}
              </p>
            </div>
          </div>
          <button
            onClick={handleCancel}
            aria-label="Close voice search modal"
            className="p-2 rounded-xl bg-stone-850 hover:bg-stone-800 text-stone-400 hover:text-white transition-colors border border-stone-750"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative z-10 space-y-4">
          {speechState === 'listening' && (
            <div className="flex flex-col items-center justify-center py-6 px-4 rounded-2xl bg-stone-950/60 border border-rose-500/30 text-center space-y-5">
              <div className="flex items-end justify-center space-x-1.5 h-16 w-full max-w-xs">
                {audioLevelBars.map((level, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${Math.max(15, level)}%` }}
                    className="w-3 rounded-full bg-gradient-to-t from-rose-600 via-amber-500 to-amber-300 transition-all duration-100 ease-out shadow-sm shadow-rose-500/30"
                  />
                ))}
              </div>

              <div>
                <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold mb-2 animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  <span>Listening... Speak your dining query now</span>
                </div>
                <p className="text-xs text-stone-400 max-w-sm">
                  Mention your preferred cuisine, maximum budget, dietary requirements, or distance.
                </p>
              </div>

              <div className="w-full min-h-[4rem] p-3 rounded-xl bg-stone-900/90 border border-stone-800 text-sm font-medium text-amber-200 text-left">
                {currentDisplay ? (
                  <span>&ldquo;{currentDisplay}&rdquo;</span>
                ) : (
                  <span className="text-stone-500 italic">Listening for speech...</span>
                )}
              </div>

              <div className="flex items-center space-x-3">
                <button
                  onClick={handleStopListening}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors flex items-center space-x-2 shadow-lg shadow-rose-950"
                >
                  <Check className="w-4 h-4" />
                  <span>Done Speaking</span>
                </button>
                <button
                  onClick={handleCancel}
                  className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-300 font-semibold text-xs transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {(speechState === 'confirming' || (speechState === 'idle' && transcript)) && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span className="flex items-center space-x-1.5 text-amber-400 font-semibold">
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Review & Edit Recognized Voice Query:</span>
                </span>
                <span className="font-mono text-[11px] bg-stone-850 px-2 py-0.5 rounded border border-stone-750 text-emerald-400">
                  Speech Confidence: {(confidence * 100).toFixed(0)}%
                </span>
              </div>

              <div className="relative">
                <textarea
                  ref={textareaRef}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  rows={3}
                  placeholder="Review or edit your spoken query..."
                  className="w-full p-3.5 rounded-2xl bg-stone-950 border border-amber-500/40 focus:border-amber-400 text-stone-100 font-medium text-sm sm:text-base focus:outline-none transition-all placeholder-stone-600 shadow-inner"
                />
                {transcript && (
                  <button
                    onClick={handleClearTranscript}
                    title="Clear transcript text"
                    className="absolute right-3 top-3 text-stone-500 hover:text-stone-300 text-xs px-2 py-0.5 rounded bg-stone-850 hover:bg-stone-800 border border-stone-750 transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="p-3 rounded-xl bg-stone-850/60 border border-stone-800 text-stone-300 text-xs flex items-center justify-between gap-3">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-[11px]">
                    This query will execute the 12-stage RAG recommendation pipeline with deterministic constraint verification.
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <button
                  onClick={handleRetry}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-stone-850 hover:bg-stone-800 text-stone-300 hover:text-white text-xs font-semibold border border-stone-750 transition-colors flex items-center justify-center space-x-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Re-record Voice</span>
                </button>
                <div className="flex items-center space-x-2.5 w-full sm:w-auto">
                  <button
                    onClick={handleCancel}
                    className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-300 font-semibold text-xs transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmAndSubmit}
                    disabled={!transcript.trim()}
                    className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold text-xs shadow-lg shadow-amber-950/50 transition-all flex items-center justify-center space-x-2"
                  >
                    <span>Confirm & Search RAG</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {speechState === 'error' && (
            <div className="p-5 rounded-2xl bg-rose-950/30 border border-rose-500/40 text-stone-200 space-y-4">
              <div className="flex items-start space-x-3">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-semibold text-rose-300 text-sm">Voice Recognition Issue</h4>
                  <p className="text-xs text-stone-300 leading-relaxed">{errorMessage}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  onClick={handleRetry}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center space-x-2 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>
                <button
                  onClick={handleCancel}
                  className="px-4 py-2 rounded-xl bg-stone-850 hover:bg-stone-800 text-stone-300 text-xs font-medium border border-stone-750 transition-colors"
                >
                  Close & Use Typed Search
                </button>
              </div>
            </div>
          )}

          {speechState === 'unsupported' && (
            <div className="p-5 rounded-2xl bg-amber-950/30 border border-amber-500/40 text-stone-200 space-y-4">
              <div className="flex items-start space-x-3">
                <Keyboard className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-semibold text-amber-300 text-sm">Browser Speech Recognition Not Supported</h4>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    The native Web Speech API is not available in this browser environment. You can use standard keyboard search or try one of the instant example prompts below.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider block">
                  Select an Instant Dining Prompt:
                </span>
                <div className="space-y-1.5">
                  {[
                    'Find highly rated vegetarian restaurants within five kilometres under 500 rupees.',
                    'Romantic rooftop Italian dinner for two under ₹ 2000 in Koramangala.',
                    'Pure Jain food with zero onion and garlic with top ratings.'
                  ].map((sample, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSampleClick(sample)}
                      className="w-full text-left p-2.5 rounded-xl bg-stone-850 hover:bg-stone-800 border border-stone-750 text-xs text-stone-300 hover:text-amber-300 transition-colors truncate"
                    >
                      &ldquo;{sample}&rdquo;
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-stone-800">
            <span className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider block mb-2">
              Try Speaking or Selecting an Example:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                'Find highly rated vegetarian restaurants within five kilometres under 500 rupees.',
                'Romantic rooftop Italian dinner under ₹ 2000 in Koramangala',
                'Authentic Halal biryani with outdoor seating within 10 km',
                'Pure Jain no-onion-garlic thali spots open now'
              ].map((sample, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSampleClick(sample)}
                  className="text-left p-2.5 rounded-xl bg-stone-850/70 hover:bg-stone-800 border border-stone-800 text-[11px] text-stone-300 hover:text-amber-300 transition-colors flex items-center justify-between group"
                >
                  <span className="truncate pr-2">&ldquo;{sample}&rdquo;</span>
                  <ArrowRight className="w-3 h-3 text-stone-500 group-hover:text-amber-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
