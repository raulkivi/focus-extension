// Chrome's built-in model (Prompt API). `api` is the global `LanguageModel`, or undefined where it does not exist.

/** The same options must go to availability() and create(), or the check says nothing about the session. */
export const MODEL_OPTIONS = Object.freeze({
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
});

const STATES = { downloadable: 'downloadable', downloading: 'downloading', available: 'ready' };

/** @returns {Promise<'unsupported'|'downloadable'|'downloading'|'ready'>} Never starts a download. */
export async function modelState(api) {
  if (!api) return 'unsupported';
  try {
    return STATES[await api.availability(MODEL_OPTIONS)] ?? 'unsupported';
  } catch {
    return 'unsupported';
  }
}

/** Makes Chrome download the model. Call it only from a user's click. */
export async function downloadModel(api, onProgress = () => {}) {
  const session = await api.create({
    ...MODEL_OPTIONS,
    monitor(target) {
      target.addEventListener('downloadprogress', ({ loaded, total }) => onProgress(total ? loaded / total : loaded));
    },
  });
  session.destroy();
}
