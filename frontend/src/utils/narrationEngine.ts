import axios from 'axios';

export interface NarrationLanguage {
  code: string;
  label: string;
  name: string;
  langKey: string;
}

export const SUPPORTED_NARRATION_LANGUAGES: NarrationLanguage[] = [
  { code: 'hi-IN', label: 'HI', name: 'Hindi', langKey: 'hi' },
  { code: 'gu-IN', label: 'GU', name: 'Gujarati', langKey: 'gu' },
  { code: 'mr-IN', label: 'MR', name: 'Marathi', langKey: 'mr' },
  { code: 'te-IN', label: 'TE', name: 'Telugu', langKey: 'te' },
  { code: 'ml-IN', label: 'ML', name: 'Malayalam', langKey: 'ml' },
  { code: 'hi-IN', label: 'BH', name: 'Bhojpuri', langKey: 'bh' },
  { code: 'en-IN', label: 'EN', name: 'English', langKey: 'en' },
];

export interface NarrationTargetPlace {
  id: number;
  name: string;
  city: string;
  state: string;
  category: string;
  description: string;
  short_description?: string;
  best_time?: string;
}

export type NarrationPlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface NarrationState {
  selectedLang: NarrationLanguage;
  activePlaceId: number | null;
  activePlaceName: string;
  status: NarrationPlaybackStatus;
  errorMessage: string;
  transcriptText: string;
  currentSegmentIndex: number;
  totalSegments: number;
}

const STORAGE_LANG_KEY = 'yatra_narration_lang';

function loadInitialLanguage(): NarrationLanguage {
  try {
    const savedKey = localStorage.getItem(STORAGE_LANG_KEY);
    const matched = SUPPORTED_NARRATION_LANGUAGES.find((l) => l.langKey === savedKey);
    if (matched) return matched;
  } catch {
    // ignore storage restriction
  }
  return SUPPORTED_NARRATION_LANGUAGES[0];
}

type Listener = (state: NarrationState) => void;

class GlobalNarrationController {
  private state: NarrationState = {
    selectedLang: loadInitialLanguage(),
    activePlaceId: null,
    activePlaceName: '',
    status: 'idle',
    errorMessage: '',
    transcriptText: '',
    currentSegmentIndex: 0,
    totalSegments: 0,
  };

  private listeners = new Set<Listener>();
  private sessionToken = 0;
  private pauseTimeoutId: number | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private currentSegments: string[] = [];

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): NarrationState {
    return { ...this.state };
  }

  private emit(partial: Partial<NarrationState>) {
    this.state = { ...this.state, ...partial };
    const snapshot = { ...this.state };
    this.listeners.forEach((cb) => cb(snapshot));
  }

  private clearPendingTimer() {
    if (this.pauseTimeoutId !== null) {
      window.clearTimeout(this.pauseTimeoutId);
      this.pauseTimeoutId = null;
    }
  }

  private teardownAudio() {
    if (this.currentAudio) {
      try {
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch {
        // ignore cleanup error
      }
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  stop() {
    this.sessionToken += 1;
    this.clearPendingTimer();
    this.teardownAudio();
    this.currentSegments = [];
    this.emit({
      activePlaceId: null,
      activePlaceName: '',
      status: 'idle',
      errorMessage: '',
      currentSegmentIndex: 0,
      totalSegments: 0,
    });
  }

  pause() {
    if (this.state.status === 'playing' && this.currentAudio) {
      this.currentAudio.pause();
      this.emit({ status: 'paused' });
    }
  }

  async resume() {
    if (this.state.status === 'paused' && this.currentAudio) {
      try {
        await this.currentAudio.play();
        this.emit({ status: 'playing' });
      } catch {
        this.emit({
          status: 'error',
          errorMessage: `Unable to resume ${this.state.selectedLang.name} audio playback.`,
        });
      }
    }
  }

  async setLanguage(lang: NarrationLanguage, activePlace?: NarrationTargetPlace | null) {
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang.langKey);
    } catch {
      // ignore storage errors
    }

    const wasActivePlaceId = this.state.activePlaceId;
    const shouldRestart =
      wasActivePlaceId !== null &&
      (this.state.status === 'playing' ||
        this.state.status === 'paused' ||
        this.state.status === 'loading');

    this.stop();
    this.emit({ selectedLang: lang, errorMessage: '' });

    if (shouldRestart && activePlace && activePlace.id === wasActivePlaceId) {
      await this.startNarration(activePlace, lang);
    }
  }

  private buildAudioUrl(text: string, langKey: string): string {
    const params = new URLSearchParams({ lang: langKey, text });
    return `/api/narration/audio/?${params.toString()}`;
  }

  private prefetchSegment(text: string, langKey: string) {
    if (!text) return;
    fetch(this.buildAudioUrl(text, langKey), { method: 'GET' }).catch(() => {
      // prefetch is best-effort
    });
  }

  async startNarration(place: NarrationTargetPlace, overrideLang?: NarrationLanguage) {
    const targetLang = overrideLang || this.state.selectedLang;

    // Cancel any existing session strictly before starting a new narration
    this.sessionToken += 1;
    const myToken = this.sessionToken;
    this.clearPendingTimer();
    this.teardownAudio();

    this.emit({
      activePlaceId: place.id,
      activePlaceName: place.name,
      status: 'loading',
      errorMessage: '',
      transcriptText: '',
      currentSegmentIndex: 0,
      totalSegments: 0,
    });

    try {
      // 1. Obtain 100% pure target-language script & sentence chunks from Django backend
      const res = await axios.post('/api/narration/', {
        place_id: place.id,
        place_name: place.name,
        city: place.city,
        state: place.state,
        category: place.category,
        description: place.description || place.short_description || '',
        best_time: place.best_time || '',
        language: targetLang.langKey,
      });

      if (myToken !== this.sessionToken) return;

      const segments: string[] =
        Array.isArray(res.data?.segments) && res.data.segments.length > 0
          ? res.data.segments
          : [res.data?.text || ''];
      const fullText: string = res.data?.text || segments.join(' ');

      if (!fullText.trim()) {
        this.emit({
          status: 'error',
          errorMessage: `Unable to generate narration in ${targetLang.name}.`,
        });
        return;
      }

      this.currentSegments = segments;
      this.emit({
        status: 'playing',
        transcriptText: fullText,
        currentSegmentIndex: 0,
        totalSegments: segments.length,
      });

      // 2. Play native MP3 chunks sequentially via server-verified TTS (never silently falls back to English)
      const playSegment = async (idx: number) => {
        if (myToken !== this.sessionToken) return;
        if (idx >= this.currentSegments.length) {
          this.teardownAudio();
          this.emit({
            status: 'idle',
            activePlaceId: null,
            activePlaceName: '',
            currentSegmentIndex: 0,
          });
          return;
        }

        const chunk = this.currentSegments[idx];
        if (idx + 1 < this.currentSegments.length) {
          this.prefetchSegment(this.currentSegments[idx + 1], targetLang.langKey);
        }

        const audio = new Audio(this.buildAudioUrl(chunk, targetLang.langKey));
        audio.playbackRate = 0.96;
        audio.volume = 1.0;
        this.currentAudio = audio;
        this.emit({ currentSegmentIndex: idx });

        audio.onended = () => {
          if (myToken !== this.sessionToken) return;
          this.pauseTimeoutId = window.setTimeout(() => {
            playSegment(idx + 1);
          }, 260);
        };

        audio.onerror = () => {
          if (myToken !== this.sessionToken) return;
          this.teardownAudio();
          this.emit({
            status: 'error',
            errorMessage: `${targetLang.name} audio could not be generated right now. Native text is shown above instead of falling back to English.`,
          });
        };

        try {
          await audio.play();
        } catch {
          if (myToken !== this.sessionToken) return;
          this.teardownAudio();
          this.emit({
            status: 'error',
            errorMessage: `${targetLang.name} audio playback failed or was blocked by browser autoplay.`,
          });
        }
      };

      await playSegment(0);
    } catch (err) {
      if (myToken !== this.sessionToken) return;
      console.error('Narration request failed:', err);
      this.emit({
        status: 'error',
        errorMessage: `Unable to load ${targetLang.name} narration right now.`,
      });
    }
  }
}

export const narrationManager = new GlobalNarrationController();
